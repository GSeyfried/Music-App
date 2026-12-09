import { SCALE_INTERVALS, scaleNotes } from "../practice/scales";
import { shuffle } from "../lib/shuffle";
import { THEORY_SCALE_PRESETS } from "../library/scales";
import type { ScaleKind } from "../practice/types";
import { NOTE_NAMES } from "../lib/tuner";
import { spellScaleFromPc, type SpelledPitch } from "../music/spelling";

export type TheoryMode = "noteMatch" | "chordInversions" | "scalePractice" | "scaleIdentify" | "intervalIdentify" | "noteConstruct";

export const THEORY_MODES: { value: TheoryMode; label: string }[] = [
  { value: "noteMatch", label: "Match notes" },
  { value: "chordInversions", label: "Chords & inversions" },
  { value: "scalePractice", label: "Scale presets" },
  { value: "scaleIdentify", label: "Identify scales" },
  { value: "intervalIdentify", label: "Identify intervals" },
  { value: "noteConstruct", label: "Construct notes" },
];

/** Theory's display names: deliberately the shared common spelling (C♯ F♯, E♭ A♭ B♭). */
export const PITCH_CLASS_NAMES = NOTE_NAMES;
export const INTERVAL_NAMES = ["Perfect unison", "Minor 2nd", "Major 2nd", "Minor 3rd", "Major 3rd", "Perfect 4th", "Tritone", "Perfect 5th", "Minor 6th", "Major 6th", "Minor 7th", "Major 7th", "Perfect octave"] as const;

export interface ScalePreset {
  tonic: number;
  kind: ScaleKind;
  label: string;
}
/** A compact, useful starting library; all other tonic/kind combinations remain available in Practice scales. Defined in src/library/scales.ts. */
export const SCALE_PRESETS: ScalePreset[] = THEORY_SCALE_PRESETS;

export const pitchClass = (midi: number) => ((midi % 12) + 12) % 12;
export const sameNotes = (a: number[], b: number[]) => a.length === b.length && [...a].sort((x, y) => x - y).every((n, i) => n === [...b].sort((x, y) => x - y)[i]);

export function randomNote(low: number, high: number, previous: number | null, random = Math.random): number {
  const lo = Math.min(low, high);
  const hi = Math.max(low, high);
  if (lo === hi) return lo;
  let note = lo + Math.floor(random() * (hi - lo + 1));
  if (note === previous) note = note === hi ? lo : note + 1;
  return note;
}

export function scaleMidi(p: ScalePreset, octave = 4): number[] {
  return scaleNotes(p.tonic, p.kind, octave, "up");
}

/** The preset written with one letter per degree (B major shows A♯, not B♭). Chromatic uses sharps. */
export function scaleSpelled(p: ScalePreset, octave = 4): SpelledPitch[] {
  return spellScaleFromPc(12 * (octave + 1) + p.tonic, p.kind, SCALE_INTERVALS[p.kind]);
}

export function scalePitchClasses(p: ScalePreset): number[] {
  return SCALE_INTERVALS[p.kind].map((step) => (p.tonic + step) % 12);
}

export function choicesAround<T>(items: readonly T[], answer: T, count: number, random = Math.random): T[] {
  const rest = items.filter((item) => item !== answer);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  const out = [answer, ...rest.slice(0, Math.max(0, count - 1))];
  return shuffle(out, random);
}
