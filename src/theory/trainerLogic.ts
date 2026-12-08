import { SCALE_LABELS, SCALE_INTERVALS, scaleNotes, TONIC_NAMES } from "../practice/scales";
import type { ScaleKind } from "../practice/types";
import { NOTE_NAMES } from "../lib/tuner";

export type TheoryMode = "noteMatch" | "chordInversions" | "scalePractice" | "scaleIdentify" | "intervalIdentify" | "noteConstruct";

export const THEORY_MODES: { value: TheoryMode; label: string }[] = [
  { value: "noteMatch", label: "Match notes" },
  { value: "chordInversions", label: "Chord inversions" },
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
const preset = (tonic: number, kind: ScaleKind): ScalePreset => ({ tonic, kind, label: `${TONIC_NAMES[tonic]} ${SCALE_LABELS[kind]}` });

/** A compact, useful starting library; all other tonic/kind combinations remain available in Practice scales. */
export const SCALE_PRESETS: ScalePreset[] = [
  preset(0, "major"),
  preset(7, "major"),
  preset(5, "major"),
  preset(2, "major"),
  preset(9, "naturalMinor"),
  preset(4, "naturalMinor"),
  preset(0, "harmonicMinor"),
  preset(9, "harmonicMinor"),
  preset(0, "melodicMinor"),
  preset(2, "dorian"),
  preset(7, "mixolydian"),
  preset(0, "majorPentatonic"),
  preset(9, "minorPentatonic"),
  preset(0, "blues"),
];

export interface ChordInversionPreset {
  label: string;
  midis: number[];
}

export const CHORD_INVERSIONS: ChordInversionPreset[] = [
  ["C major · root position", [60, 64, 67]],
  ["C major · 1st inversion", [64, 67, 72]],
  ["C major · 2nd inversion", [67, 72, 76]],
  ["G major · root position", [55, 59, 62]],
  ["G major · 1st inversion", [59, 62, 67]],
  ["G major · 2nd inversion", [62, 67, 71]],
  ["F major · root position", [53, 57, 60]],
  ["F major · 1st inversion", [57, 60, 65]],
  ["F major · 2nd inversion", [60, 65, 69]],
  ["A minor · root position", [57, 60, 64]],
  ["A minor · 1st inversion", [60, 64, 69]],
  ["A minor · 2nd inversion", [64, 69, 72]],
  ["E minor · root position", [52, 55, 59]],
  ["E minor · 1st inversion", [55, 59, 64]],
  ["E minor · 2nd inversion", [59, 64, 67]],
].map(([label, midis]) => ({ label: label as string, midis: midis as number[] }));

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
  return out.sort(() => random() - 0.5);
}
