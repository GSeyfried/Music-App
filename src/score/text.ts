// Pure phrasing and mapping for sheet music practice (unit-tested).

import type { NoteMark } from "./ScoreView";
import type { EventOutcome, ExpectedEvent, LiveMark, MeasureInfo, MeasureResult, PerformedNote, Score } from "./types";

const SHARP_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

/** "F♯4" style name of a MIDI note. */
export function noteName(midi: number, octave = true): string {
  const m = Math.round(midi);
  const name = SHARP_NAMES[((m % 12) + 12) % 12];
  return octave ? `${name}${Math.floor(m / 12) - 1}` : name;
}

export const chordName = (pitches: number[]): string => pitches.map((p) => noteName(p)).join("–") || "—";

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
export function verdictText(played: PerformedNote | null, expected: ExpectedEvent[] | null): string | null {
  if (!played) return null;
  const exp = played.expected !== null && expected ? expected[played.expected] : null;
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
