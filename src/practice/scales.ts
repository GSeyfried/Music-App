// Preset scale exercises (docs/projects/practice-lab/NEXT.md). A scale becomes
// an ordinary Practice reference: a synthetic Take (notes, an exact pitch
// curve, a start-aligned metronome grid) imported with
// `practice_import_library` (replace: false). No engine change is needed, and
// attempts against it are recorded and scored like any other reference.
//
// Intervals match crates/voiceloop-analysis/src/theory.rs (ScaleKind::intervals).

import { getAppSetting } from "../settings/appSettings";

/** Split a MIDI note into the scale card's tonic (0 = C) and octave (C4 = MIDI 60 → 4). */
export function tonicAndOctave(midi: number): { tonic: number; octave: number } {
  return { tonic: ((midi % 12) + 12) % 12, octave: Math.floor(midi / 12) - 1 };
}
import { NOTE_NAMES } from "../lib/tuner";
import type { ScaleDirection } from "../settings/registry";
import type { NoteEvent } from "../engine/protocol";
import type { PitchPoint, Reference, ScaleKind, Take } from "./types";
import type { GlideShape } from "../models/domain";
import { CONTOUR_HOP_MS, targetFromSteps } from "../session/contour";
import { scaleGlideFromSettings } from "./contourScoring";

export const SCALE_INTERVALS: Record<ScaleKind, readonly number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  naturalMinor: [0, 2, 3, 5, 7, 8, 10],
  harmonicMinor: [0, 2, 3, 5, 7, 8, 11],
  melodicMinor: [0, 2, 3, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
  minorPentatonic: [0, 3, 5, 7, 10],
  blues: [0, 3, 5, 6, 7, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

/**
 * Notes on the way down. Melodic minor descends as natural minor in the classical form,
 * or the same both ways in the jazz form (`practice.scale.melodicDescent`).
 */
export function descendingIntervals(kind: ScaleKind): readonly number[] {
  if (kind === "melodicMinor" && getAppSetting("practice.scale.melodicDescent") === "classical") return SCALE_INTERVALS.naturalMinor;
  return SCALE_INTERVALS[kind];
}

export const SCALE_LABELS: Record<ScaleKind, string> = {
  major: "Major",
  naturalMinor: "Natural minor",
  harmonicMinor: "Harmonic minor",
  melodicMinor: "Melodic minor",
  dorian: "Dorian",
  phrygian: "Phrygian",
  lydian: "Lydian",
  mixolydian: "Mixolydian",
  locrian: "Locrian",
  majorPentatonic: "Major pentatonic",
  minorPentatonic: "Minor pentatonic",
  blues: "Blues",
  chromatic: "Chromatic",
};

/** Picker order: the four first-class exercises, then the rest. */
export const SCALE_KINDS = Object.keys(SCALE_LABELS) as ScaleKind[];

/** Tonic names; the shared table from lib/tuner.ts. */
export const TONIC_NAMES = NOTE_NAMES;

export interface ScaleOptions {
  /** Pitch class 0..11, C = 0. */
  tonic: number;
  kind: ScaleKind;
  /** Octave of the tonic (scientific pitch: C4 = MIDI 60). */
  octave: number;
  direction: ScaleDirection;
  /** Beats per note. */
  noteBeats: number;
  bpm: number;
  beatsPerBar: number;
  beatUnit: number;
  /** Fraction of each slot the note sounds. */
  noteGate: number;
  /**
   * Glide between notes (`practice.scale.glide*`). When set, the take carries
   * it as its contour target and its pitch curve follows the glides; without
   * it the curve is exact steps.
   */
  glide?: GlideShape | null;
}

/** Named defaults, from the settings registry (`practice.scale.*`). */
export function scaleDefaults(): Pick<ScaleOptions, "octave" | "direction" | "noteBeats" | "bpm" | "noteGate" | "glide"> {
  return {
    glide: scaleGlideFromSettings(),
    octave: getAppSetting("practice.scale.octave"),
    direction: getAppSetting("practice.scale.direction"),
    noteBeats: getAppSetting("practice.scale.noteBeats"),
    bpm: getAppSetting("practice.scale.defaultBpm"),
    noteGate: getAppSetting("practice.scale.noteGate"),
  };
}

/** MIDI notes of one octave of the scale, tonic to tonic, in the chosen direction. */
export function scaleNotes(tonic: number, kind: ScaleKind, octave: number, direction: ScaleDirection): number[] {
  const base = 12 * (octave + 1) + (((tonic % 12) + 12) % 12);
  const up = [...SCALE_INTERVALS[kind].map((i) => base + i), base + 12];
  if (direction === "up") return up;
  const downIntervals = descendingIntervals(kind);
  const down = [...downIntervals].reverse().map((i) => base + i);
  return [...up, ...down];
}

export function scaleName(tonic: number, kind: ScaleKind): string {
  return `${TONIC_NAMES[((tonic % 12) + 12) % 12]} ${SCALE_LABELS[kind].toLowerCase()} scale`;
}

/** Sample rate of generated takes; the engine resamples to the attempt's rate. */
export const SCALE_SAMPLE_RATE = 48_000;
/** Pitch-curve spacing of generated takes (the live tracker's 10 ms hop). */
export const SCALE_PITCH_HOP = 480;

/** A Take holding the scale exactly: on the grid, in tune, fully clear. */
export function scaleTake(opts: ScaleOptions): Take {
  return notesTake(scaleNotes(opts.tonic, opts.kind, opts.octave, opts.direction), opts);
}

/**
 * A Take holding any note sequence exactly (scales, chord arpeggios …): one note per slot,
 * on the grid, in tune, fully clear.
 */
export function notesTake(midis: readonly number[], opts: Pick<ScaleOptions, "bpm" | "noteBeats" | "noteGate" | "beatsPerBar" | "beatUnit" | "glide">): Take {
  const sr = SCALE_SAMPLE_RATE;
  const beatFrames = (sr * 60) / opts.bpm;
  const slot = beatFrames * opts.noteBeats;
  const notes: NoteEvent[] = [];
  let pitch: PitchPoint[] = [];
  midis.forEach((midi, i) => {
    const startFrame = Math.round(i * slot);
    const endFrame = Math.round(i * slot + slot * opts.noteGate);
    let frames = 0;
    for (let f = Math.ceil(startFrame / SCALE_PITCH_HOP) * SCALE_PITCH_HOP; f < endFrame; f += SCALE_PITCH_HOP) {
      pitch.push({ frame: f, midi, clarity: 1 });
      frames += 1;
    }
    notes.push({ startFrame, endFrame, note: midi, midi, cents: 0, stabilityCents: 0, clarity: 1, frames });
  });
  const glide = opts.glide ?? null;
  if (glide) pitch = glidedPitch(notes, glide, sr);
  return {
    ...(glide ? { target: { glide } } : {}),
    sampleRate: sr,
    durationFrames: Math.round(midis.length * slot),
    notes,
    pitch,
    onsets: [],
    grid: { bpm: opts.bpm, beatsPerBar: opts.beatsPerBar, beatUnit: opts.beatUnit, beatFrames, originFrame: 0, startAligned: true },
    // Exact by construction: a mapped clock with no uncertainty or latency, so
    // "With click" attempts line up with it bar by bar.
    timing: {
      inputStartFrame: 0,
      transportStartFrame: null,
      transportRatio: null,
      clock: "mapped",
      clockUncertaintyMs: 0,
      latencyCompensationMs: 0,
      analysisDroppedFrames: 0,
    },
  };
}

/** The pitch curve of exact `notes` joined by `glide` on the 10 ms hop; updates each note's frame count. */
function glidedPitch(notes: NoteEvent[], glide: GlideShape, sr: number): PitchPoint[] {
  const ms = (f: number) => (f * 1000) / sr;
  const target = targetFromSteps(
    notes.map((n) => ({ startMs: ms(n.startFrame), endMs: ms(n.endFrame), midi: n.midi })),
    glide,
    CONTOUR_HOP_MS,
    0,
  );
  const hop = (sr * CONTOUR_HOP_MS) / 1000;
  const pitch = target.points.flatMap((m, k) => (m === null ? [] : [{ frame: Math.round(k * hop), midi: m, clarity: 1 }]));
  for (const n of notes) n.frames = pitch.filter((p) => p.frame >= n.startFrame && p.frame < n.endFrame).length;
  return pitch;
}

/** Generated exercises (scales, arpeggios): exact takes whose curve can be rebuilt from their notes. */
export function isGeneratedReference(ref: { id: string; take: Take }): boolean {
  return ref.take.target !== undefined || ref.id.startsWith("scale-") || ref.id.startsWith("arpeggio-");
}

/** The glide a generated take is scored against (none = exact steps). */
export function takeGlide(take: Take): GlideShape | null {
  return take.target?.glide ?? null;
}

/** True when a generated take already follows `glide` (a step curve matches a take without one). */
export function sameGlide(a: GlideShape | null, b: GlideShape): boolean {
  if (!a) return b.curve === "step";
  if (a.curve === "step" && b.curve === "step") return true;
  return (Object.keys(b) as (keyof GlideShape)[]).every((k) => a[k] === b[k]);
}

/**
 * A generated take rebuilt with another glide: same notes, grid and timing;
 * the pitch curve and the contour target follow `glide`.
 */
export function reglideTake(take: Take, glide: GlideShape): Take {
  const notes = take.notes.map((n) => ({ ...n }));
  return { ...take, target: { glide }, notes, pitch: glidedPitch(notes, glide, take.sampleRate || SCALE_SAMPLE_RATE) };
}

export function scaleReference(opts: ScaleOptions, now: number = Date.now()): Reference {
  const rand = Math.floor(Math.random() * 0xffffff).toString(16);
  return {
    id: `scale-${now.toString(36)}-${rand}`,
    name: scaleName(opts.tonic, opts.kind),
    createdAtMs: now,
    take: scaleTake(opts),
    attempts: [],
    nextAttemptNumber: 1,
  };
}
