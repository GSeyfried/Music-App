// Pure phrasing and mapping for sheet music practice (unit-tested).

import { formatName, formatPitch, spellMidi, transposeFifths } from "../music/spelling";
import type { NoteMark } from "./ScoreView";
import type { EventOutcome, ExpectedEvent, LiveMark, MeasureInfo, MeasureResult, PerformedNote, Score } from "./types";

/**
 * Name of a sounding MIDI note, spelled like the rest of the app
 * (music/spelling): in a key, the key's spelling (B♭ in F, A♯ in B); without
 * one, the common spelling the tuner uses (C♯, E♭, F♯, A♭, B♭).
 */
export function pitchLabel(midi: number, opts: { keyFifths?: number; octave?: boolean } = {}): string {
  const p = spellMidi(Math.round(midi), { keyFifths: opts.keyFifths });
  return opts.octave === false ? formatName(p) : formatPitch(p);
}

export const chordLabel = (pitches: number[], keyFifths?: number): string => pitches.map((p) => pitchLabel(p, { keyFifths })).join("–") || "—";

/**
 * Key signature (fifths) of the *sounding* pitches at a measure: the written
 * key moved by the part's transposition (a B♭ clarinet in D sounds in C).
 */
export function soundingKeyFifths(score: Score | null, measure: number, partId?: string): number | undefined {
  const info = score?.measures[measure] ?? score?.measures[0];
  if (!info) return undefined;
  const part = score?.parts.find((p) => p.id === partId) ?? score?.parts[0];
  return transposeFifths(info.key.fifths, part?.transpose.chromatic ?? 0);
}

/** Note heads to color from live marks. The cursor's notes are "current". */
export function liveNoteMarks(expected: ExpectedEvent[] | null, marks: LiveMark[], cursor: number | null, colors: boolean): Record<string, NoteMark> {
  const out: Record<string, NoteMark> = {};
  if (!expected) return out;
  if (colors) {
    marks.forEach((m, i) => {
      const ev = expected[i];
      if (!ev || m === "pending") return;
      const mark: NoteMark = m === "correct" ? "correct" : m === "wrong" ? "wrong" : "skipped";
      for (const id of ev.noteIds) out[id] = mark;
    });
  }
  if (cursor !== null && expected[cursor]) for (const id of expected[cursor].noteIds) out[id] = "current";
  return out;
}

/** Note heads to color from a finished session's outcomes. */
export function resultNoteMarks(expected: ExpectedEvent[] | null, outcomes: EventOutcome[]): Record<string, NoteMark> {
  const out: Record<string, NoteMark> = {};
  if (!expected) return out;
  for (const o of outcomes) {
    const ev = expected[o.index];
    if (!ev) continue;
    const mark: NoteMark | null =
      o.result === "correct" ? "correct" : o.result === "wrongPitch" || o.result === "corrected" ? "wrong" : o.result === "missed" ? "missed" : null;
    if (mark) for (const id of ev.noteIds) out[id] = mark;
  }
  return out;
}

/** One-line verdict for the note just played. */
export function verdictText(played: PerformedNote | null, expected: ExpectedEvent[] | null, keyFifths?: number): string | null {
  if (!played) return null;
  const exp = played.expected !== null && expected ? expected[played.expected] : null;
  const chordName = (pitches: number[]) => chordLabel(pitches, keyFifths);
  switch (played.live) {
    case "correct":
      return `On track: ${chordName(played.pitches)}`;
    case "wrong":
      return exp ? `Try ${chordName(exp.pitches)} — heard ${chordName(played.pitches)}. Keep playing.` : `Heard ${chordName(played.pitches)} — keep playing.`;
    case "extra":
      return `Heard ${chordName(played.pitches)} between score notes — keep playing.`;
    case "ignored":
      return "Unclear note (ignored)";
  }
}

/** Printed number of a written measure. */
export function measureLabel(score: Score | null, index: number): string {
  const m: MeasureInfo | undefined = score?.measures[index];
  return m ? m.number : String(index + 1);
}

export function rangeLabel(score: Score | null, range: { first: number; last: number }): string {
  const a = measureLabel(score, range.first);
  const b = measureLabel(score, range.last);
  return a === b ? `m. ${a}` : `mm. ${a}–${b}`;
}

/** Measures with the lowest accuracy (at least one mistake), worst first. */
export function weakestMeasures(measures: MeasureResult[], n = 3): MeasureResult[] {
  return measures
    .filter((m) => m.wrong + m.missed + m.extra + m.wrongTries > 0)
    .sort((a, b) => (a.noteAccuracy ?? 100) - (b.noteAccuracy ?? 100) || b.wrongTries - a.wrongTries)
    .slice(0, n);
}

const LIMITATIONS: Record<string, string> = {
  monophonic: "Single microphone notes use monophonic pitch tracking. Written chords use a conservative multi-note estimate and may miss quiet or dense tones.",
  noIntonation: "No tuning data: pitch is only measured from the microphone.",
  timingRelativeToOwnTempo: "Timing is measured against your own steady tempo, not the metronome, so expressive timing shows as deviation rather than as a mistake.",
  noTimingInWaitMode: "Wait mode does not judge timing.",
  uncertainNotesIgnored: "Some notes were too unclear to judge and were left out.",
};

export function limitationText(code: string): string {
  return LIMITATIONS[code] ?? code;
}

export const pct = (v: number | null): string => (v === null ? "—" : `${Math.round(v)}%`);
export const signed = (v: number, unit: string): string => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v))} ${unit}`;

/** "2:05" from seconds. */
export function duration(s: number): string {
  const t = Math.max(0, Math.round(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
}
