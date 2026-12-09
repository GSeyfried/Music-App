// Pure logic behind the explainer visuals, so each picture is testable
// without a DOM. Everything reuses the app's own rules (games/logic,
// session/hold, the shared difficulty table, scoreBand) instead of restating them.

import { smoothToward } from "../../games/logic";
import { gradeBeat, hitTone } from "../../games/beatLabLogic";
import { HOLD_IDLE as DETECTOR_IDLE, stepHold, type HoldConfig, type HoldState as DetectorState } from "../../session/hold";
import { scoreBand, type ScoreBand, type ScoreBands } from "../../lib/scoreBand";
import { PITCH_MATCH_DIFFICULTY, settingById, type GameDifficulty } from "../registry";
import type { VoiceFrame } from "./demoSignals";

// ---- E1 cents meter ---------------------------------------------------------

/** One dial: the accepted band (±cents), an optional "close" band, an optional steadiness limit. */
export interface Dial {
  id: string;
  label: string;
  /** ± cents counted as on target / in tune. */
  goodCents: number;
  /** ± cents counted as close (Practice's wrong-note limit); absent = no close band. */
  closeCents?: number;
  /** Wobble (stability std dev, cents) above which the reading doesn't count. */
  stabilityLimit?: number;
}

export type Verdict = "in" | "close" | "out" | "wobbly";

/** How a reading of `cents` off target with `stability` wobble counts on `dial`. */
export function centsVerdict(cents: number, stability: number | null, dial: Dial): Verdict {
  const a = Math.abs(cents);
  if (a <= dial.goodCents) {
    if (dial.stabilityLimit !== undefined && stability !== null && stability > dial.stabilityLimit) return "wobbly";
    return "in";
  }
  if (dial.closeCents !== undefined && a <= dial.closeCents) return "close";
  return "out";
}

/** An option's label from the registry entry of `settingId`. */
function label(settingId: string, v: string): string {
  const def = settingById(settingId as never);
  return (def && def.kind === "choice" ? def.options.find((o) => o.value === v)?.label : undefined) ?? v;
}

const LEVELS = Object.keys(PITCH_MATCH_DIFFICULTY) as GameDifficulty[];

/** Pitch Glider: pipe opening ±N¢ and wobble threshold per difficulty (the shared PITCH_MATCH_DIFFICULTY table). */
export function gameDials(): Dial[] {
  return LEVELS.map((d) => ({
    id: d,
    label: label("games.difficulty", d),
    goodCents: PITCH_MATCH_DIFFICULTY[d].glider.toleranceCents,
    stabilityLimit: PITCH_MATCH_DIFFICULTY[d].glider.stabilityCents,
  }));
}

/** Practice scoring: in-tune and wrong-note bands per difficulty (the same table). */
export function practiceDials(): Dial[] {
  return LEVELS.map((d) => ({
    id: d,
    label: label("practice.difficulty", d),
    goodCents: PITCH_MATCH_DIFFICULTY[d].practice.notePitchThresholdCents,
    closeCents: PITCH_MATCH_DIFFICULTY[d].practice.wrongNoteCents,
  }));
}

/** How a tone tuned to A = 440 reads against reference `a4` Hz, in cents (440 vs 432 → +32). */
export function referenceOffsetCents(a4: number, toneA4 = 440): number {
  return 1200 * Math.log2(toneA4 / a4);
}

/** A dial's zoom: the smallest of ±50 / ±150 / ±300 that shows all of its bands. */
export function dialRange(dials: Dial[]): number {
  const widest = Math.max(...dials.map((d) => Math.max(d.goodCents, d.closeCents ?? 0)));
  return widest <= 45 ? 50 : widest <= 140 ? 150 : 300;
}

/** Share of recent readings that counted ("in"), over a rolling window of frames. */
export class OnTargetShare {
  private hits: boolean[] = [];
  constructor(private readonly size = 300) {}
  push(counted: boolean): number {
    this.hits.push(counted);
    if (this.hits.length > this.size) this.hits.shift();
    return this.share();
  }
  share(): number {
    return this.hits.length ? this.hits.filter(Boolean).length / this.hits.length : 0;
  }
}

// ---- E2 pitch trace ---------------------------------------------------------

/** The followed path the Glider draws: raw pitch smoothed with time constant `tauMs` (gaps hold). */
export function followPath(frames: { t: number; midi: number | null }[], tauMs: number): (number | null)[] {
  const out: (number | null)[] = [];
  let cur: number | null = null;
  let last = frames[0]?.t ?? 0;
  for (const f of frames) {
    if (f.midi !== null) cur = cur === null ? f.midi : smoothToward(cur, f.midi, f.t - last, tauMs);
    out.push(f.midi === null ? null : cur);
    last = f.t;
  }
  return out;
}

/** Root-mean-square distance (cents) between two paths where both have values. */
export function rmsCents(a: (number | null)[], b: (number | null)[]): number {
  let sum = 0;
  let n = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const x = a[i];
    const y = b[i];
    if (x === null || y === null) continue;
    sum += ((x - y) * 100) ** 2;
    n++;
  }
  return n ? Math.sqrt(sum / n) : 0;
}

// ---- E3 hold ring -----------------------------------------------------------

/**
 * What the tool holds against, configured exactly like the tool configures
 * the shared detector (session/hold.ts): the demo voice's note, its pitch
 * class in any octave (Glider voice start), or any note (Range Finder).
 */
export interface HoldRules {
  cfg: HoldConfig;
  target: "note" | "pitchClass" | "any";
}

export interface HoldState {
  hold: DetectorState;
  /** When the ring last filled (it shows "Got it" briefly, then starts over). */
  doneAt: number | null;
}

export const HOLD_IDLE: HoldState = { hold: DETECTOR_IDLE, doneAt: null };
/** How long the full ring stays before it starts over. */
export const HOLD_DONE_SHOW_MS = 700;

/** One frame of hold progress under `rules`; returns the next state and 0..1 progress. */
export function stepHoldRing(state: HoldState, f: VoiceFrame, rules: HoldRules): { state: HoldState; progress: number; steady: boolean } {
  if (state.doneAt !== null) {
    if (f.t - state.doneAt < HOLD_DONE_SHOW_MS) return { state, progress: 1, steady: true };
    state = HOLD_IDLE;
  }
  const target =
    rules.target === "any" || f.target === null ? null : rules.target === "note" ? { midi: f.target } : { pitchClass: ((f.target % 12) + 12) % 12 };
  const hold = stepHold(state.hold, { midi: f.smoothed, clarity: f.clarity, stabilityCents: f.stabilityCents }, f.t, rules.cfg, target);
  if (hold.status === "held") return { state: { hold: DETECTOR_IDLE, doneAt: f.t }, progress: 1, steady: true };
  return { state: { hold, doneAt: null }, progress: hold.progress, steady: hold.status === "tracking" };
}

// ---- E5 beat grid -----------------------------------------------------------

export interface GridHit {
  expectedMs: number;
  /** When the hit arrived. */
  atMs: number;
  /** After latency compensation (what is graded). */
  gradedMs: number;
  tone: "great" | "early" | "late" | "missed";
}

/**
 * Grades one demo bar exactly as Beat Lab does (gradeBeat: subtract the
 * latency offset, match within ±toleranceMs, Great within ±greatMs).
 */
export function gradeDemoBar(
  hits: { beat: number; expectedMs: number; atMs: number }[],
  bpm: number,
  toleranceMs: number,
  offsetMs: number,
  greatMs: number,
  beats: number,
): { hits: GridHit[]; score: number } {
  const pattern = { id: "demo", name: "Demo", beats, hits: hits.map((h) => ({ beat: h.beat, lane: "hat" as const })) };
  const graded = gradeBeat(pattern, hits.map((h) => ({ atMs: h.atMs, lane: "hat" as const })), bpm, toleranceMs, false, offsetMs, null);
  return {
    score: graded.score.score,
    hits: graded.score.hits.map((s, i) => ({
      expectedMs: hits[i].expectedMs,
      atMs: hits[i].atMs,
      gradedMs: hits[i].atMs - offsetMs,
      tone: hitTone(s.errorMs, greatMs),
    })),
  };
}

// ---- E6 bar mode (score bands) ----------------------------------------------

export interface Zone {
  band: ScoreBand;
  from: number;
  to: number;
}

/**
 * The 0–100 bar split into Work / Fair / Good / Great zones as scoreBand()
 * reads them. Thresholds out of order collapse a zone to zero width (that
 * band can never be reached), which the picture then shows.
 */
export function bandZones(bands: ScoreBands): Zone[] {
  const out: Zone[] = [];
  for (let s = 0; s <= 100; s++) {
    const b = scoreBand(s, bands);
    const last = out[out.length - 1];
    if (last && last.band === b) last.to = s + 1;
    else out.push({ band: b, from: s, to: s + 1 });
  }
  return out.map((z) => ({ ...z, to: Math.min(100, z.to) }));
}

/** Bands that no score can reach with these thresholds (the "Good > Great" mistake). */
export function unreachableBands(bands: ScoreBands): ScoreBand[] {
  const seen = new Set(bandZones(bands).map((z) => z.band));
  return (["great", "good", "fair", "work"] as ScoreBand[]).filter((b) => !seen.has(b));
}

// ---- E8 keyboard range ------------------------------------------------------

const isBlack = (m: number) => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);

/** Keys to draw around a range: a margin each side, starting and ending on white keys. */
export function keyboardWindow(low: number, high: number, margin = 3): { low: number; high: number } {
  let a = Math.min(low, high) - margin;
  let b = Math.max(low, high) + margin;
  while (isBlack(a)) a--;
  while (isBlack(b)) b++;
  return { low: Math.max(0, a), high: Math.min(127, b) };
}

/** Every MIDI note from low to high inclusive. */
export const span = (low: number, high: number) => Array.from({ length: Math.max(0, high - low + 1) }, (_, i) => low + i);

// ---- E4 metronome -----------------------------------------------------------

export type MetroSection = "countIn" | "play" | "silent";
/** Click on every beat ("on"), only in the count-in, or never. */
export type MetroClicks = "on" | "countIn" | "off";

export interface MetroTick {
  /** Beats from the start of the plan. */
  beat: number;
  kind: "accent" | "beat" | "sub";
  section: MetroSection;
  /** Sounds (false: shown as a pulse only). */
  audible: boolean;
}

export interface MetroPlan {
  bars: { section: MetroSection; startBeat: number }[];
  ticks: MetroTick[];
  totalBeats: number;
}

/**
 * The beats of count-in bars, played bars and silent bars, with subdivision
 * ticks and the downbeat accent, and which of them click. Matches
 * scheduleBeatAttempt: the count-in clicks unless the metronome is off, the
 * played bars click only when it is on, and silent bars never click.
 */
export function metronomePlan(o: {
  beatsPerBar: number;
  countInBars: number;
  playBars: number;
  silentBars?: number;
  /** Ticks per beat (1 = beats only). */
  subdivision?: number;
  clicks: MetroClicks;
  accentDownbeat?: boolean;
}): MetroPlan {
  const bpb = Math.max(1, Math.round(o.beatsPerBar));
  const sub = Math.max(1, Math.round(o.subdivision ?? 1));
  const sections: MetroSection[] = [
    ...Array<MetroSection>(Math.max(0, Math.round(o.countInBars))).fill("countIn"),
    ...Array<MetroSection>(Math.max(0, Math.round(o.playBars))).fill("play"),
    ...Array<MetroSection>(Math.max(0, Math.round(o.silentBars ?? 0))).fill("silent"),
  ];
  const bars = sections.map((section, i) => ({ section, startBeat: i * bpb }));
  const ticks: MetroTick[] = [];
  for (const bar of bars) {
    const audible = bar.section === "countIn" ? o.clicks !== "off" : bar.section === "play" ? o.clicks === "on" : false;
    for (let b = 0; b < bpb; b++) {
      for (let s = 0; s < sub; s++) {
        const kind = s > 0 ? "sub" : b === 0 && o.accentDownbeat !== false ? "accent" : "beat";
        ticks.push({ beat: bar.startBeat + b + s / sub, kind, section: bar.section, audible });
      }
    }
  }
  return { bars, ticks, totalBeats: bars.length * bpb };
}
