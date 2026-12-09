// The singer's range and fitting exercises to it. One home for what used to be
// split across games/RangeFinder.tsx (useVoiceRange/saveVoiceRange),
// games/logic.ts (MidiRange/normalizeRange/nudgeRange), practice/range.ts
// (octaveForRange/octavesToFit) and games/courses.ts (fitCourseToRange).
// The range is saved as voice.rangeLowMidi / voice.rangeHighMidi by the Range
// Finder in Practice › Voice check (practice/VoiceCheck.tsx). Everything except the hook is pure and tested.

import type { CourseNote } from "../library/types";
import { setAppSetting, useAppSetting } from "../settings/appSettings";

/** Lowest and highest MIDI notes a range may reach (the 88-key piano). */
export const MIN_MIDI = 21;
export const MAX_MIDI = 108;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

export interface MidiRange {
  low: number;
  high: number;
}

/** Order the ends, keep them on the keyboard and at least one semitone apart. */
export function normalizeRange(a: number, b: number): MidiRange {
  let low = clamp(Math.round(Math.min(a, b)), MIN_MIDI, MAX_MIDI - 1);
  let high = clamp(Math.round(Math.max(a, b)), MIN_MIDI + 1, MAX_MIDI);
  if (high <= low) {
    if (low < MAX_MIDI) high = low + 1;
    else low = high - 1;
  }
  return { low, high };
}

/** Move one end by `delta` semitones; it never crosses the other end. */
export function nudgeRange(range: MidiRange, end: "low" | "high", delta: number): MidiRange {
  if (end === "low") return { low: clamp(range.low + delta, MIN_MIDI, range.high - 1), high: range.high };
  return { low: range.low, high: clamp(range.high + delta, range.low + 1, MAX_MIDI) };
}

/** The saved singer's range (voice.rangeLowMidi / voice.rangeHighMidi), normalised. */
/** Which end the Range Finder is capturing. */
export type RangePhase = "low" | "high";

/**
 * Keep the most extreme captured note for the phase: the lowest while finding
 * the bottom, the highest while finding the top.
 */
export function updateExtreme(phase: RangePhase, current: number | null, captured: number): number {
  if (current === null) return captured;
  return phase === "low" ? Math.min(current, captured) : Math.max(current, captured);
}

export function useVoiceRange(): MidiRange {
  const low = useAppSetting("voice.rangeLowMidi");
  const high = useAppSetting("voice.rangeHighMidi");
  return normalizeRange(low, high);
}

export function saveVoiceRange(r: MidiRange) {
  const n = normalizeRange(r.low, r.high);
  setAppSetting("voice.rangeLowMidi", n.low);
  setAppSetting("voice.rangeHighMidi", n.high);
}

/**
 * The octave (C4 = 4) for a scale on `tonic` (0 = C) spanning `span` semitones
 * that best fits [low, high]: entirely inside if possible, otherwise the one
 * whose middle is closest to the middle of the range.
 */
export function octaveForRange(tonic: number, span: number, low: number, high: number): number {
  const mid = (low + high) / 2;
  let best = 4;
  let bestScore = Infinity;
  for (let octave = 1; octave <= 6; octave++) {
    const start = 12 * (octave + 1) + tonic;
    const end = start + span;
    const outside = Math.max(0, low - start) + Math.max(0, end - high);
    const score = outside * 100 + Math.abs((start + end) / 2 - mid);
    if (score < bestScore) {
      bestScore = score;
      best = octave;
    }
  }
  return best;
}

/**
 * Which point of a note set is moved toward the range centre: "median" (the
 * middle note, Practice's choice, robust to one outlying note) or "midpoint"
 * (halfway between lowest and highest, Pitch Glider's choice, which keeps the
 * whole span as central as possible). PENDING: a registry setting if users
 * should pick; for now each caller keeps its original behaviour.
 */
export type FitAnchor = "median" | "midpoint";

/** Whole octaves (semitones, multiple of 12) to move notes so their anchor (median by default) sits nearest the middle of [low, high]. */
export function octavesToFit(midis: number[], low: number, high: number, anchor: FitAnchor = "median"): number {
  if (midis.length === 0) return 0;
  const sorted = [...midis].sort((a, b) => a - b);
  const centre = anchor === "median" ? sorted[Math.floor(sorted.length / 2)] : (sorted[0] + sorted[sorted.length - 1]) / 2;
  const mid = (low + high) / 2;
  return 12 * Math.round((mid - centre) / 12);
}

/**
 * Shift anything with notes (a Glider course, a library item) by whole octaves
 * toward the range via `octavesToFit`. Intervals and rhythm are unchanged;
 * with no notes it is returned as is. Defaults to "midpoint" (Glider's
 * original fitCourseToRange behaviour).
 */
export function fitNotesToRange<T extends { notes: CourseNote[] }>(item: T, range: MidiRange, anchor: FitAnchor = "midpoint"): T {
  if (item.notes.length === 0) return item;
  const shift = octavesToFit(
    item.notes.map((note) => note.midi),
    range.low,
    range.high,
    anchor,
  );
  return { ...item, notes: item.notes.map((note) => ({ ...note, midi: note.midi + shift })) };
}
