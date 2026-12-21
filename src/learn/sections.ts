// Sections and progress for Play along: Falling notes. Pure and tested
// (sections.test.ts). Measures are performed-order indices (LearnSong.measures).
//
// Sections come from the file's markers ("Intro", "Chorus") when it has
// them, else chunks of 2, 4 or 8 measures. Every section can be renamed,
// resized, split and merged; edits are saved per song (Work.practice.learn).
//
// Progress is kept per selection (first–last measure) and hands. A pass that
// reaches the target accuracy counts toward the tempo ladder: after
// `repsToAdvance` such passes in a row at the current tempo, the tempo rises
// by `stepPercent` (to 100). A pass at 100% at or above target is mastery.

import type { LearnSong } from "./song";
import { MOTIF_DEFAULTS, motifSections, type MotifOptions } from "./phrases";

export interface Section {
  id: string;
  name: string;
  first: number;
  last: number;
}

export interface Selection {
  first: number;
  last: number;
}

let counter = 0;
const newId = () => `s${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Chunks of `size` measures, named "Measures 1–4"… */
export function chunkSections(song: LearnSong, size: number): Section[] {
  const out: Section[] = [];
  const n = song.measures.length;
  for (let first = 0; first < n; first += size) {
    const last = Math.min(n - 1, first + size - 1);
    out.push({ id: `auto-${first}`, name: rangeName(song, first, last), first, last });
  }
  return out;
}

/** Sections from the song's markers (each runs to the next), or null when it has none. */
export function markerSections(song: LearnSong): Section[] | null {
  const marks = [...song.markers].sort((a, b) => a.measure - b.measure);
  if (marks.length === 0) return null;
  const out: Section[] = [];
  if (marks[0].measure > 0) out.push({ id: "mk-pre", name: "Pickup", first: 0, last: marks[0].measure - 1 });
  marks.forEach((m, i) => {
    const last = (marks[i + 1]?.measure ?? song.measures.length) - 1;
    if (last >= m.measure) out.push({ id: `mk-${m.measure}`, name: m.name, first: m.measure, last });
  });
  return out;
}

export type SectionMode = "motifs" | "measures";

/**
 * Starting sections: by motif (phrases.ts: repeats, rests, long notes,
 * cadences; within each marked part when there are markers), or the marked
 * parts / equal chunks of `chunk` measures.
 */
export function defaultSections(song: LearnSong, chunk: number, useMarkers: boolean, mode: SectionMode = "measures", motif?: Partial<MotifOptions>): Section[] {
  if (mode === "motifs") {
    const s = motifSections(song, useMarkers, { ...MOTIF_DEFAULTS, ...motif });
    if (s.length) return s;
  }
  return (useMarkers && markerSections(song)) || chunkSections(song, chunk);
}

export function rangeName(song: LearnSong | null, first: number, last: number): string {
  const label = (i: number) => song?.measures[i]?.label ?? String(i + 1);
  return first === last ? `Measure ${label(first)}` : `Measures ${label(first)}–${label(last)}`;
}

export function renameSection(list: Section[], id: string, name: string): Section[] {
  return list.map((s) => (s.id === id ? { ...s, name: name.trim() || s.name } : s));
}

/** Split a section before measure `at` (first < at ≤ last). */
export function splitSection(list: Section[], id: string, at: number, song: LearnSong | null = null): Section[] {
  return list.flatMap((s) => {
    if (s.id !== id || at <= s.first || at > s.last) return [s];
    return [
      { ...s, last: at - 1 },
      { id: newId(), name: rangeName(song, at, s.last), first: at, last: s.last },
    ];
  });
}

/** Merge a section with the one after it. */
export function mergeWithNext(list: Section[], id: string): Section[] {
  const sorted = [...list].sort((a, b) => a.first - b.first);
  const i = sorted.findIndex((s) => s.id === id);
  if (i < 0 || i + 1 >= sorted.length) return list;
  const merged = { ...sorted[i], last: sorted[i + 1].last };
  return [...sorted.slice(0, i), merged, ...sorted.slice(i + 2)];
}

/** Move a section's bounds; neighbours give way so sections never overlap. */
export function resizeSection(list: Section[], id: string, first: number, last: number, measures: number): Section[] {
  const f = Math.max(0, Math.min(first, last));
  const l = Math.min(measures - 1, Math.max(first, last));
  return list
    .map((s) => {
      if (s.id === id) return { ...s, first: f, last: l };
      if (s.last < f || s.first > l) return s;
      // Overlap: keep the part outside the resized section.
      if (s.first < f) return { ...s, last: f - 1 };
      if (s.last > l) return { ...s, first: l + 1 };
      return null;
    })
    .filter((s): s is Section => s !== null)
    .sort((a, b) => a.first - b.first);
}

export function addSection(list: Section[], sel: Selection, name: string, measures: number): Section[] {
  const id = newId();
  return resizeSection([...list, { id, name, first: sel.first, last: sel.last }], id, sel.first, sel.last, measures);
}

/** The section containing measure m. */
export const sectionAt = (list: readonly Section[], m: number): Section | null => list.find((s) => s.first <= m && m <= s.last) ?? null;

/** Next (+1) or previous (−1) section from the selection's start. */
export function stepSection(list: readonly Section[], sel: Selection, dir: 1 | -1): Section | null {
  const sorted = [...list].sort((a, b) => a.first - b.first);
  if (dir > 0) return sorted.find((s) => s.first > sel.first) ?? null;
  return [...sorted].reverse().find((s) => s.first < sel.first) ?? null;
}

/** Progressive chaining: extend the selection through the next section. */
export function chainNext(list: readonly Section[], sel: Selection): Selection {
  const next = [...list].sort((a, b) => a.first - b.first).find((s) => s.first > sel.last);
  return next ? { first: sel.first, last: next.last } : sel;
}

/** Undo Add next: drop the last section from a selection of two or more (null when it is one section or less). */
export function unchainLast(list: readonly Section[], sel: Selection): Selection | null {
  const inside = [...list].sort((a, b) => a.first - b.first).filter((s) => s.first > sel.first && s.first <= sel.last);
  const last = inside[inside.length - 1];
  if (last) return { first: sel.first, last: last.first - 1 };
  return sel.last > sel.first ? { first: sel.first, last: sel.last - 1 } : null;
}

/**
 * Shift-click on measure m: outside the selection extends it; on a selected
 * measure it unselects that measure and everything after it (the first
 * measure always stays).
 */
export function trimOrExtend(sel: Selection, m: number): Selection {
  if (m < sel.first || m > sel.last) return { first: Math.min(sel.first, m), last: Math.max(sel.last, m) };
  return { first: sel.first, last: Math.max(sel.first, m - 1) };
}

/** Add `count` measures after the selection (to the end of the song). */
export function extendBy(sel: Selection, count: number, measures: number): Selection {
  return { first: sel.first, last: Math.max(sel.first, Math.min(measures - 1, sel.last + Math.max(1, count))) };
}

/** Move the selection forward by its own length (the last part may be shorter); null at the end. */
export function shiftForward(sel: Selection, measures: number): Selection | null {
  const len = sel.last - sel.first + 1;
  const first = sel.first + len;
  if (first > measures - 1) return null;
  return { first, last: Math.min(measures - 1, sel.last + len) };
}

/** Song seconds of a selection. */
export function selectionTimes(song: LearnSong, sel: Selection): { start: number; end: number } {
  const first = song.measures[Math.max(0, Math.min(sel.first, song.measures.length - 1))];
  const last = song.measures[Math.max(0, Math.min(sel.last, song.measures.length - 1))];
  return { start: first?.start ?? 0, end: last?.end ?? song.duration };
}

// ---- Progress ----------------------------------------------------------------------------

export type HandsChoice = "left" | "right" | "both";

export interface SectionProgress {
  reps: number;
  /** Passes at or above target in a row at the current tempo. */
  streak: number;
  /** Percent of score tempo. */
  tempo: number;
  bestTempo: number;
  lastAccuracy: number | null;
  bestAccuracy: number | null;
  lastTiming: number | null;
  mastered: boolean;
  /** Measure order → misses + wrong keys there, summed over passes. */
  trouble: Record<string, number>;
  seconds: number;
  lastMs: number;
}

export interface SessionEntry {
  ms: number;
  key: string;
  tempo: number;
  accuracy: number;
  timing: number | null;
  mode: string;
}

/** Saved per song in Work.practice.learn. */
export interface LearnPrefs {
  version: 1;
  sections: Section[] | null;
  selection: Selection | null;
  hands: HandsChoice;
  mode: "listen" | "wait" | "play";
  tempo: number;
  progress: Record<string, SectionProgress>;
  sessions: SessionEntry[];
}

export const emptyPrefs = (): LearnPrefs => ({ version: 1, sections: null, selection: null, hands: "both", mode: "wait", tempo: 100, progress: {}, sessions: [] });

export function readPrefs(practice: unknown): LearnPrefs {
  const p = (practice as { learn?: Partial<LearnPrefs> } | null)?.learn;
  if (!p || p.version !== 1) return emptyPrefs();
  return { ...emptyPrefs(), ...p };
}

export const progressKey = (sel: Selection, hands: HandsChoice) => `${sel.first}-${sel.last}:${hands}`;

export const newProgress = (tempo: number): SectionProgress => ({
  reps: 0,
  streak: 0,
  tempo,
  bestTempo: 0,
  lastAccuracy: null,
  bestAccuracy: null,
  lastTiming: null,
  mastered: false,
  trouble: {},
  seconds: 0,
  lastMs: 0,
});

export interface LadderRule {
  enabled: boolean;
  targetAccuracy: number;
  repsToAdvance: number;
  stepPercent: number;
  maxPercent: number;
}

export interface PassOutcome {
  accuracy: number;
  timing: number | null;
  tempo: number;
  seconds: number;
  /** Measure order → problems in this pass. */
  trouble: Record<number, number>;
}

/** Record a finished pass. Returns the new progress and the tempo to use next. */
export function recordPass(prev: SectionProgress | undefined, pass: PassOutcome, rule: LadderRule, nowMs: number): { progress: SectionProgress; nextTempo: number } {
  const p = { ...(prev ?? newProgress(pass.tempo)), trouble: { ...(prev?.trouble ?? {}) } };
  const success = pass.accuracy >= rule.targetAccuracy;
  p.reps += 1;
  p.lastAccuracy = pass.accuracy;
  p.lastTiming = pass.timing;
  p.bestAccuracy = Math.max(p.bestAccuracy ?? 0, pass.accuracy);
  p.seconds += pass.seconds;
  p.lastMs = nowMs;
  for (const [m, n] of Object.entries(pass.trouble)) p.trouble[m] = (p.trouble[m] ?? 0) + n;
  p.streak = success ? (p.tempo === pass.tempo ? p.streak + 1 : 1) : 0;
  p.tempo = pass.tempo;
  if (success) p.bestTempo = Math.max(p.bestTempo, pass.tempo);
  if (success && pass.tempo >= 100) p.mastered = true;
  let nextTempo = pass.tempo;
  if (rule.enabled && success && p.streak >= rule.repsToAdvance && pass.tempo < rule.maxPercent) {
    nextTempo = Math.min(rule.maxPercent, pass.tempo + rule.stepPercent);
    p.streak = 0;
    p.tempo = nextTempo;
  }
  return { progress: p, nextTempo };
}

/** Measures with the most trouble, worst first. */
export function troubleMeasures(p: SectionProgress | undefined, count = 3): number[] {
  if (!p) return [];
  return Object.entries(p.trouble)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([m]) => Number(m));
}
