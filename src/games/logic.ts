// Pure logic for the Games workspace: the Range Finder's note capture and the
// Pitch Glider simulation. No DOM or canvas here, so all of it is unit-tested
// (logic.test.ts); the components only feed in pitch frames and draw state.
//
// Pitch Glider world: the play field is 1 unit tall (y = 0 bottom, 1 top) and
// `width` units wide (the canvas aspect ratio), so collisions use one scale.

import type { PitchFrame } from "../engine/protocol";
import {
  GAME_DIFFICULTY_TOLERANCE_CENTS,
  GAME_DIFFICULTY_STABILITY_CENTS,
  GAME_CRAFT_RADIUS,
  GAME_FIRST_GATE_DELAY,
  GAME_FREE_INTERVAL_PATTERNS,
  GAME_GATE_EDGE_MARGIN,
  GAME_GATE_WIDTHS,
  GAME_GATE_SPACING,
  GAME_PITCH_WARP_EXPONENT,
  GAME_PIPE_DISTANCE_SEMITONES,
  GAME_DIFFICULTY_COURSE_FACTORS,
  GAME_REST_BEATS,
  GAME_REST_EVERY_NOTES,
  GAME_SPEEDS,
  type GameCoursePacing,
  type GameDifficulty,
  type GameFreeTargetMode,
  type GameSpeed,
} from "../settings/registry";

// Range types and helpers live in practice/voiceRange.ts.
import type { CourseNote } from "../library/types";
import type { MidiRange } from "../practice/voiceRange";

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

// ---- Range Finder -------------------------------------------------------------

export interface CaptureConfig {
  minClarity: number;
  maxStabilityCents: number;
  holdMs: number;
}

/** A confident, steady pitch: pitched, clear enough, and with a known, small wobble. */
export function isSteadyPitch(frame: PitchFrame | null, cfg: Pick<CaptureConfig, "minClarity" | "maxStabilityCents">): boolean {
  if (!frame || frame.midi === null || frame.hz === null) return false;
  if (frame.clarity < cfg.minClarity) return false;
  return frame.stabilityCents !== null && frame.stabilityCents <= cfg.maxStabilityCents;
}

/** A note being held: the semitone and when holding it started. */
export interface Hold {
  note: number;
  sinceMs: number;
}

/**
 * Advance the hold with one reading. A steady pitch on the same semitone keeps
 * the hold; a different semitone starts a new one; anything else drops it.
 */
export function stepHold(hold: Hold | null, frame: PitchFrame | null, nowMs: number, cfg: CaptureConfig): Hold | null {
  if (!isSteadyPitch(frame, cfg)) return null;
  const note = Math.round(frame!.midi!);
  if (hold && hold.note === note) return hold;
  return { note, sinceMs: nowMs };
}

/** 0..1 progress toward capturing the held note. */
export function holdProgress(hold: Hold | null, nowMs: number, holdMs: number): number {
  if (!hold) return 0;
  return holdMs <= 0 ? 1 : clamp((nowMs - hold.sinceMs) / holdMs, 0, 1);
}

export type RangePhase = "low" | "high";

/**
 * Keep the most extreme captured note for the phase: the lowest while finding
 * the bottom, the highest while finding the top.
 */
export function updateExtreme(phase: RangePhase, current: number | null, captured: number): number {
  if (current === null) return captured;
  return phase === "low" ? Math.min(current, captured) : Math.max(current, captured);
}

// ---- Pitch Glider: input ------------------------------------------------------

/**
 * Height (0 bottom .. 1 top) for a sung MIDI pitch across the game range.
 * Cents close to a semitone are magnified with a continuous, monotonic curve,
 * making a 10–25¢ wobble visible without changing note ordering or endpoints.
 */
export function pitchToHeight(midi: number, range: MidiRange): number {
  const span = range.high - range.low;
  if (span <= 0) return 0.5;
  const bounded = clamp(midi, range.low, range.high);
  const nearest = Math.round(bounded);
  const centsFromNearest = bounded - nearest;
  const warpedOffset = Math.sign(centsFromNearest) * 0.5 * (Math.abs(centsFromNearest) / 0.5) ** GAME_PITCH_WARP_EXPONENT;
  return clamp((nearest + warpedOffset - range.low) / span, 0, 1);
}

/** Linear coordinate conversion for labels; pitchToHeight deliberately warps live pitch around notes. */
export function heightToPitch(y: number, range: MidiRange): number {
  return range.low + clamp(y, 0, 1) * (range.high - range.low);
}

/** A zoomed, clamped pitch viewport inside the complete eligible voice range. */
export function pitchViewport(fullRange: MidiRange, centerMidi: number, semitones: number): MidiRange {
  const span = fullRange.high - fullRange.low;
  const size = clamp(semitones, 1, span);
  const low = clamp(centerMidi - size / 2, fullRange.low, fullRange.high - size);
  return { low, high: low + size };
}

/** Exponential smoothing toward `target` with time constant `tauMs` (0 = no smoothing). */
export function smoothToward(current: number, target: number, dtMs: number, tauMs: number): number {
  if (tauMs <= 0 || dtMs <= 0) return tauMs <= 0 ? target : current;
  return current + (target - current) * (1 - Math.exp(-dtMs / tauMs));
}

export interface VoiceStartState {
  sinceMs: number | null;
  progress: number;
  ready: boolean;
}

export const VOICE_START_IDLE: VoiceStartState = { sinceMs: null, progress: 0, ready: false };

/** Pick a randomized note name (pitch class); octave-specific starts are intentionally deferred. */
export function randomStartPitchClass(rand01: number): number {
  return Math.min(11, Math.floor(clamp(rand01, 0, 0.999999) * 12));
}

/** Hold the prompted pitch class steadily; any octave currently qualifies. */
export function stepVoiceStart(
  state: VoiceStartState,
  sungMidi: number | null,
  targetPitchClass: number,
  nowMs: number,
  holdMs: number,
  toleranceCents: number,
): VoiceStartState {
  if (state.ready) return state;
  if (sungMidi === null) return VOICE_START_IDLE;
  const nearest = Math.round(sungMidi);
  const pitchClass = ((nearest % 12) + 12) % 12;
  const inTune = Math.abs(sungMidi - nearest) * 100 <= toleranceCents;
  if (pitchClass !== targetPitchClass || !inTune) return VOICE_START_IDLE;
  const sinceMs = state.sinceMs ?? nowMs;
  const progress = holdMs <= 0 ? 1 : Math.min(1, (nowMs - sinceMs) / holdMs);
  return { sinceMs, progress, ready: progress >= 1 };
}

// ---- Pitch Glider: world ------------------------------------------------------

export const CRAFT_X = 0.45;
export const CRAFT_RADIUS = GAME_CRAFT_RADIUS;

/** Pitch accuracy required to clear a gate at each difficulty. */
export function openingToleranceCentsFor(difficulty: GameDifficulty): number {
  return GAME_DIFFICULTY_TOLERANCE_CENTS[difficulty];
}

export function stabilityToleranceCentsFor(difficulty: GameDifficulty): number {
  return GAME_DIFFICULTY_STABILITY_CENTS[difficulty];
}

export function speedFor(speed: GameSpeed): number {
  return GAME_SPEEDS[speed];
}

export interface Gate {
  /** Left edge of the gate. */
  x: number;
  /** Exact semitone the player must sing at the gate. */
  targetMidi: number;
  /** Visual pipe geometry, derived from targetMidi and its cents tolerance. */
  width: number;
  /** Base vertical craft radius in world coordinates at this target's viewport. */
  craftRadius: number;
  gapBottom: number;
  gapTop: number;
  gapY: number;
  gapSize: number;
  passed: boolean;
  /** Encoded course duration; 1 for generated free-flight gates. */
  beats?: number;
  /** Zero-based course position, absent in free flight. */
  courseIndex?: number;
  /** A visible, non-scoring breath window rather than a collision gate. */
  rest?: true;
}

export type GamePhase = "ready" | "playing" | "paused" | "over" | "won";

export interface GameState {
  phase: GamePhase;
  craftY: number;
  /** True while the craft is following a confident pitch this frame. */
  voiced: boolean;
  /** Base drawn vertical radius in world coordinates for the active viewport. */
  craftRadius: number;
  /** Drawn and collided vertical radius, including live pitch wobble. */
  envelopeRadius: number;
  gates: Gate[];
  score: number;
  /** Distance travelled, for the scrolling backdrop. */
  distance: number;
  /** Next deterministic course note to spawn. */
  nextCourseIndex: number;
  /** Sung targets spawned since the most recent breath rest. */
  notesSinceRest: number;
  /** Current queued interval phrase and next step for Varied free flight. */
  freePatternIndex: number;
  freePatternStep: number;
}

export interface GameConfig {
  width: number;
  range: MidiRange;
  toleranceCents: number;
  stabilityToleranceCents: number;
  pipeWidth: number;
  viewportSemitones: number;
  /** Play-field heights per second. */
  speed: number;
  /** Sink rate with no confident pitch, heights per second. */
  gravity: number;
  smoothingMs: number;
  spacing: number;
  /** Requested melodic interval between consecutive pipe targets. */
  pipeDistanceSemitones: number;
  freeTargetMode: GameFreeTargetMode;
  freeNotePitchClasses: readonly number[];
  restEveryNotes: number;
  restBeats: number;
  /** Omitted for endless, procedurally generated free flight. */
  courseNotes?: readonly CourseNote[];
  /** Written tempo of the selected course. */
  courseBpm: number;
  /** 1 follows the written tempo; 2 is twice as fast. */
  courseSpeedFactor: number;
}

export function newGame(): GameState {
  return {
    phase: "ready",
    craftY: 0.5,
    voiced: false,
    craftRadius: CRAFT_RADIUS,
    envelopeRadius: CRAFT_RADIUS,
    gates: [],
    score: 0,
    distance: 0,
    nextCourseIndex: 0,
    notesSinceRest: 0,
    freePatternIndex: -1,
    freePatternStep: 0,
  };
}

export function gameConfig(
  width: number,
  difficulty: GameDifficulty,
  range: MidiRange,
  speed: GameSpeed,
  gravity: number,
  smoothingMs: number,
  viewportSemitones = 12,
  pipeDistanceSemitones = GAME_PIPE_DISTANCE_SEMITONES,
  courseNotes?: readonly CourseNote[],
  courseBpm = 80,
  courseSpeedFactor = 1,
  freeTargetMode: GameFreeTargetMode = "varied",
  freeNotePitchClasses: readonly number[] = Array.from({ length: 12 }, (_, index) => index),
  restEveryNotes = GAME_REST_EVERY_NOTES,
  restBeats = GAME_REST_BEATS,
): GameConfig {
  return {
    width,
    range,
    toleranceCents: openingToleranceCentsFor(difficulty),
    stabilityToleranceCents: stabilityToleranceCentsFor(difficulty),
    pipeWidth: GAME_GATE_WIDTHS[difficulty],
    viewportSemitones,
    // A course's tempo factor changes how fast the pipes come, not how far
    // apart they are: the scroll speed scales and a beat keeps its width.
    speed: speedFor(speed) * (courseNotes ? clamp(courseSpeedFactor, 0.05, 12) : 1),
    gravity,
    smoothingMs,
    spacing: GAME_GATE_SPACING,
    pipeDistanceSemitones,
    freeTargetMode,
    freeNotePitchClasses,
    restEveryNotes,
    restBeats,
    courseNotes,
    courseBpm,
    courseSpeedFactor,
  };
}

/** Effective course speed after the optional beginner-friendly difficulty slowdown. */
export function courseSpeedFactorFor(
  difficulty: GameDifficulty,
  pacing: GameCoursePacing,
  userFactor: number,
): number {
  return clamp(userFactor * (pacing === "difficulty" ? GAME_DIFFICULTY_COURSE_FACTORS[difficulty] : 1), 0.01, 12);
}

/**
 * World distance of one written course beat. The tempo factor is already in
 * `cfg.speed`, so this is the same at every factor (faster = scrolls faster).
 */
export function courseBeatSpacing(cfg: Pick<GameConfig, "speed" | "courseBpm" | "courseSpeedFactor">): number {
  return (cfg.speed * 60) / Math.max(1, cfg.courseBpm) / clamp(cfg.courseSpeedFactor, 0.05, 12);
}

/** World-coordinate radius that renders as the configured screen-height radius in a zoomed viewport. */
export function craftRadiusFor(targetMidi: number, cfg: Pick<GameConfig, "range" | "viewportSemitones">): number {
  const view = pitchViewport(cfg.range, targetMidi, cfg.viewportSemitones);
  const span = pitchToHeight(view.high, cfg.range) - pitchToHeight(view.low, cfg.range);
  return CRAFT_RADIUS * Math.max(span, 0.0001);
}

/** Exact visible opening for a target note: cents clearance plus the drawn craft radius. */
export function gateGeometry(
  targetMidi: number,
  toleranceCents: number,
  range: MidiRange,
  craftRadius = CRAFT_RADIUS,
): Pick<Gate, "gapBottom" | "gapTop" | "gapY" | "gapSize"> {
  const bottom = pitchToHeight(targetMidi - toleranceCents / 100, range) - craftRadius;
  const top = pitchToHeight(targetMidi + toleranceCents / 100, range) + craftRadius;
  return { gapBottom: bottom, gapTop: top, gapY: (bottom + top) / 2, gapSize: top - bottom };
}

/** The visible wobble envelope reaches a pipe edge at the stability threshold. */
export function envelopeRadiusFor(
  stabilityCents: number | null,
  cfg: Pick<GameConfig, "range" | "toleranceCents" | "stabilityToleranceCents" | "viewportSemitones">,
  targetMidi: number,
): number {
  const craftRadius = craftRadiusFor(targetMidi, cfg);
  if (stabilityCents === null || stabilityCents <= 0) return craftRadius;
  const displayCents = (stabilityCents * cfg.toleranceCents) / cfg.stabilityToleranceCents;
  const centre = pitchToHeight(targetMidi, cfg.range);
  return craftRadius + Math.abs(pitchToHeight(targetMidi + displayCents / 100, cfg.range) - centre);
}

export interface TargetCue {
  y: number;
  direction: "up" | "down" | "level";
  clamped: boolean;
}

/** Position and point an approaching-pipe cue without letting it leave the visible band. */
export function targetCueFor(gate: Pick<Gate, "gapY">, craftY: number, usableBottom = GAME_GATE_EDGE_MARGIN, usableTop = 1 - GAME_GATE_EDGE_MARGIN): TargetCue {
  const y = clamp(gate.gapY, usableBottom, usableTop);
  return {
    y,
    direction: gate.gapY > craftY ? "up" : gate.gapY < craftY ? "down" : "level",
    clamped: y !== gate.gapY,
  };
}

/** A gate targets one exact MIDI semitone that leaves its visual opening on screen. */
export function makeGate(
  x: number,
  cfg: GameConfig,
  rand01: number,
  previousTarget?: number,
  courseNote?: CourseNote,
  courseIndex?: number,
  queuedInterval?: number,
): Gate {
  const allCandidates = Array.from({ length: cfg.range.high - cfg.range.low + 1 }, (_, i) => cfg.range.low + i).filter((m) => {
    const geometry = gateGeometry(m, cfg.toleranceCents, cfg.range, craftRadiusFor(m, cfg));
    return geometry.gapBottom >= GAME_GATE_EDGE_MARGIN && geometry.gapTop <= 1 - GAME_GATE_EDGE_MARGIN;
  });
  const included = new Set(cfg.freeNotePitchClasses.map((pitchClass) => ((pitchClass % 12) + 12) % 12));
  const filteredCandidates = courseNote ? allCandidates : allCandidates.filter((m) => included.has(((m % 12) + 12) % 12));
  let notes = filteredCandidates.length > 0 ? filteredCandidates : allCandidates.length > 0 ? allCandidates : [Math.round((cfg.range.low + cfg.range.high) / 2)];
  if (previousTarget !== undefined && notes.length > 1) {
    const withoutRepeat = notes.filter((note) => note !== previousTarget);
    if (withoutRepeat.length > 0) notes = withoutRepeat;
    const requested = Math.max(1, Math.round(cfg.pipeDistanceSemitones));
    if (cfg.freeTargetMode === "fixed") {
      const closestDistance = Math.min(...notes.map((note) => Math.abs(Math.abs(note - previousTarget) - requested)));
      notes = notes.filter((note) => Math.abs(Math.abs(note - previousTarget) - requested) === closestDistance);
    } else {
      const withinJump = notes.filter((note) => Math.abs(note - previousTarget) <= requested);
      if (withinJump.length > 0) notes = withinJump;
      if (queuedInterval !== undefined) {
        const desired = previousTarget + Math.sign(queuedInterval) * Math.min(Math.abs(queuedInterval), requested);
        const closest = Math.min(...notes.map((note) => Math.abs(note - desired)));
        notes = notes.filter((note) => Math.abs(note - desired) === closest);
      }
    }
  }
  const targetMidi = courseNote?.midi ?? notes[Math.min(notes.length - 1, Math.floor(clamp(rand01, 0, 0.999999) * notes.length))];
  const craftRadius = craftRadiusFor(targetMidi, cfg);
  const geometry = gateGeometry(targetMidi, cfg.toleranceCents, cfg.range, craftRadius);
  // At extreme course factors, preserve a visible gap between consecutive
  // pipes. Otherwise their solid walls overlap and make the course impossible.
  const width = cfg.courseNotes ? Math.min(cfg.pipeWidth, courseBeatSpacing(cfg) * 0.65) : cfg.pipeWidth;
  return {
    x,
    targetMidi,
    width,
    craftRadius,
    ...geometry,
    passed: false,
    beats: courseNote?.beats ?? 1,
    courseIndex,
  };
}

/** A score-style rest marks silence and never collides with the glider. */
export function makeRest(x: number, cfg: GameConfig, previousTarget?: number): Gate {
  const targetMidi = previousTarget ?? Math.round((cfg.range.low + cfg.range.high) / 2);
  return {
    x,
    targetMidi,
    width: Math.min(cfg.pipeWidth, 0.14),
    craftRadius: 0,
    gapBottom: 0,
    gapTop: 1,
    gapY: 0.5,
    gapSize: 1,
    passed: false,
    beats: cfg.restBeats,
    rest: true,
  };
}

/** True if the drawn craft circle visibly touches a solid part of the drawn pipe. */
export function hitsGate(craftY: number, gate: Gate, verticalRadius = gate.craftRadius, horizontalRadius = CRAFT_RADIUS): boolean {
  if (gate.rest) return false;
  const overlapsX = CRAFT_X + horizontalRadius > gate.x && CRAFT_X - horizontalRadius < gate.x + gate.width;
  return overlapsX && (craftY - verticalRadius < gate.gapBottom || craftY + verticalRadius > gate.gapTop);
}

/** True once the craft is wholly past the pipe's right edge. */
export function hasPassed(gate: Gate, radius = CRAFT_RADIUS): boolean {
  return gate.x + gate.width < CRAFT_X - radius;
}

/**
 * Advance the game by `dtMs`. Deaths use only the same smoothed craft circle
 * and pipe geometry the canvas draws; there is no hidden pitch verdict.
 */
export function stepGame(
  state: GameState,
  cfg: GameConfig,
  dtMs: number,
  sungMidi: number | null,
  stabilityCents: number | null,
  rand: () => number,
): GameState {
  if (state.phase !== "playing" || dtMs <= 0) return state;
  // Long frame gaps (tab hidden, debugger) would teleport everything: cap them.
  const dt = Math.min(dtMs, 100);
  const voiced = sungMidi !== null;
  const targetY = sungMidi === null ? null : pitchToHeight(sungMidi, cfg.range);
  const craftY = targetY !== null
    ? smoothToward(state.craftY, targetY, dt, cfg.smoothingMs)
    : clamp(state.craftY - (cfg.gravity * dt) / 1000, 0, 1);
  const dx = (cfg.speed * dt) / 1000;
  const activeTarget = state.gates.find((gate) => !gate.passed)?.targetMidi ?? sungMidi ?? (cfg.range.low + cfg.range.high) / 2;
  const craftRadius = craftRadiusFor(activeTarget, cfg);
  const envelopeRadius = envelopeRadiusFor(stabilityCents, cfg, activeTarget);
  let score = state.score;
  let nextCourseIndex = state.nextCourseIndex;
  let notesSinceRest = state.notesSinceRest;
  let freePatternIndex = state.freePatternIndex;
  let freePatternStep = state.freePatternStep;
  const gates: Gate[] = [];
  for (const g of state.gates) {
    const moved = { ...g, x: g.x - dx };
    if (moved.x + moved.width < -0.1) continue;
    if (!moved.passed && hasPassed(moved)) {
      moved.passed = true;
      if (!moved.rest) score++;
    }
    gates.push(moved);
  }
  const last = gates[gates.length - 1];
  const courseSpacing = courseBeatSpacing(cfg);
  const beatSpacing = cfg.courseNotes ? courseSpacing : cfg.spacing;
  const nextX = last ? last.x + beatSpacing * Math.max(0.25, last.beats ?? 1) : cfg.width + GAME_FIRST_GATE_DELAY;
  if (nextX < cfg.width + cfg.spacing) {
    const courseNote = cfg.courseNotes?.[nextCourseIndex];
    if (!cfg.courseNotes || courseNote) {
      const insertRest = cfg.restEveryNotes > 0 && notesSinceRest >= Math.round(cfg.restEveryNotes);
      if (insertRest) {
        gates.push(makeRest(Math.max(nextX, cfg.width), cfg, [...gates].reverse().find((gate) => !gate.rest)?.targetMidi));
        notesSinceRest = 0;
      } else {
        const previousTarget = [...gates].reverse().find((gate) => !gate.rest)?.targetMidi;
        let queuedInterval: number | undefined;
        if (!cfg.courseNotes && cfg.freeTargetMode === "varied" && previousTarget !== undefined) {
          const currentPattern = GAME_FREE_INTERVAL_PATTERNS[freePatternIndex];
          if (!currentPattern || freePatternStep >= currentPattern.length) {
            freePatternIndex = Math.min(GAME_FREE_INTERVAL_PATTERNS.length - 1, Math.floor(clamp(rand(), 0, 0.999999) * GAME_FREE_INTERVAL_PATTERNS.length));
            freePatternStep = 0;
          }
          queuedInterval = GAME_FREE_INTERVAL_PATTERNS[freePatternIndex][freePatternStep];
          freePatternStep += 1;
        }
        gates.push(makeGate(
          Math.max(nextX, cfg.width),
          cfg,
          rand(),
          previousTarget,
          courseNote,
          cfg.courseNotes ? nextCourseIndex : undefined,
          queuedInterval,
        ));
        notesSinceRest += 1;
        if (courseNote) nextCourseIndex += 1;
      }
    }
  }
  const crashed = gates.some((gate) => hitsGate(craftY, gate, envelopeRadius));
  const completed = Boolean(cfg.courseNotes && nextCourseIndex >= cfg.courseNotes.length && score >= cfg.courseNotes.length);
  return {
    phase: crashed ? "over" : completed ? "won" : "playing",
    craftY,
    voiced,
    craftRadius,
    envelopeRadius,
    gates,
    score,
    distance: state.distance + dx,
    nextCourseIndex,
    notesSinceRest,
    freePatternIndex,
    freePatternStep,
  };
}

/** Space-bar / button behaviour: start, pause, resume, or restart after a game over. */
export function togglePlay(state: GameState): GameState {
  switch (state.phase) {
    case "ready":
      return { ...state, phase: "playing" };
    case "playing":
      return { ...state, phase: "paused" };
    case "paused":
      return { ...state, phase: "playing" };
    case "over":
    case "won":
      return { ...newGame(), phase: "playing" };
  }
}

/** Confident pitch for steering: pitched and clear enough. */
export function steeringPitch(frame: PitchFrame | null, ageMs: number, minClarity: number, staleMs: number): number | null {
  if (!frame || frame.midi === null || frame.hz === null || ageMs > staleMs) return null;
  return frame.clarity >= minClarity ? frame.midi : null;
}
