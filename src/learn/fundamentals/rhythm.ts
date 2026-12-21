// Reusable rhythm cells, independent of pitch. A cell is one onset inside a
// measure: offset and duration in quarter-note beats. `rest` cells keep the
// count but sound nothing. Durations that cross a beat are written ties.
// Patterns are measure-aware so 3/4 and 6/8 can reuse them (beatsPerMeasure).

import type { FundamentalsSubdivision } from "./types";

export interface RhythmCell {
  offset: number;
  duration: number;
  rest?: boolean;
  accent?: boolean;
}

export const subdivisionBeats = (value: FundamentalsSubdivision): number =>
  ({ whole: 4, half: 2, quarter: 1, eighth: 0.5, triplet: 1 / 3, sixteenth: 0.25, swing: 0.5 })[value];

/** Even pulses filling a measure (swing: long–short pairs of 2/3 + 1/3). */
export function pulse(value: FundamentalsSubdivision, beats = 4): RhythmCell[] {
  if (value === "swing") {
    const out: RhythmCell[] = [];
    for (let b = 0; b < beats; b++) out.push({ offset: b, duration: 2 / 3, accent: b === 0 }, { offset: b + 2 / 3, duration: 1 / 3 });
    return out;
  }
  const step = Math.min(subdivisionBeats(value), beats);
  return Array.from({ length: Math.max(1, Math.round(beats / step)) }, (_, i) => ({ offset: i * step, duration: step, accent: i === 0 }));
}

/** Named source cells. `measureCells` repeats/trims these to the requested bar length. */
const PATTERNS: Record<string, (measure: number) => RhythmCell[]> = {
  whole: () => [{ offset: 0, duration: 4, accent: true }],
  half: () => pulse("half"),
  wholeHalf: (m) => (m % 2 === 0 ? PATTERNS.whole(m) : PATTERNS.half(m)),
  quarter: () => pulse("quarter"),
  eighth: () => pulse("eighth"),
  triplet: () => pulse("triplet"),
  sixteenth: () => pulse("sixteenth"),
  swing: () => pulse("swing"),
  quarterEighth: (m) =>
    m % 2 === 0
      ? [{ offset: 0, duration: 1, accent: true }, { offset: 1, duration: 0.5 }, { offset: 1.5, duration: 0.5 }, { offset: 2, duration: 1 }, { offset: 3, duration: 0.5 }, { offset: 3.5, duration: 0.5 }]
      : [{ offset: 0, duration: 0.5, accent: true }, { offset: 0.5, duration: 0.5 }, { offset: 1, duration: 1 }, { offset: 2, duration: 0.5 }, { offset: 2.5, duration: 0.5 }, { offset: 3, duration: 1 }],
  rests: (m) =>
    m % 2 === 0
      ? [{ offset: 0, duration: 1, accent: true }, { offset: 1, duration: 1, rest: true }, { offset: 2, duration: 0.5 }, { offset: 2.5, duration: 0.5, rest: true }, { offset: 3, duration: 1 }]
      : [{ offset: 0, duration: 0.5, accent: true }, { offset: 0.5, duration: 0.5, rest: true }, { offset: 1, duration: 1 }, { offset: 2, duration: 1, rest: true }, { offset: 3, duration: 1 }],
  offbeat: () => [0, 1, 2, 3].flatMap((b) => [{ offset: b, duration: 0.5, rest: true }, { offset: b + 0.5, duration: 0.5 }]),
  dotted: () => [{ offset: 0, duration: 1.5, accent: true }, { offset: 1.5, duration: 0.5 }, { offset: 2, duration: 1.5 }, { offset: 3.5, duration: 0.5 }],
  /** Charleston-style syncopation with a tie across beat 3. */
  syncopated: (m) =>
    m % 2 === 0
      ? [{ offset: 0, duration: 1.5, accent: true }, { offset: 1.5, duration: 1.5 }, { offset: 3, duration: 1 }]
      : [{ offset: 0, duration: 1, accent: true }, { offset: 1, duration: 0.5 }, { offset: 1.5, duration: 1 }, { offset: 2.5, duration: 1.5 }],
  /** Chords on the & of 1 and the & of 3. */
  andOneThree: () => [{ offset: 0, duration: 0.5, rest: true }, { offset: 0.5, duration: 1.5 }, { offset: 2, duration: 0.5, rest: true }, { offset: 2.5, duration: 1.5 }],
  /** Comping: beat 1, the & of 2 (anticipating 3), beat 4. */
  comp: (m) => (m % 2 === 0 ? [{ offset: 0, duration: 1.5, accent: true }, { offset: 1.5, duration: 2.5 }] : [{ offset: 0, duration: 0.5, rest: true }, { offset: 0.5, duration: 1 }, { offset: 1.5, duration: 1, rest: true }, { offset: 2.5, duration: 1.5 }]),
  /** Two-bar independent figure for the LH against a steady RH. */
  dottedHalfQuarter: () => [{ offset: 0, duration: 3, accent: true }, { offset: 3, duration: 1 }],
  /** Compound-meter main beats (two in 6/8, three in 9/8, four in 12/8). */
  dottedQuarterPulse: () => [{ offset: 0, duration: 1.5, accent: true }],
  /** Three eighth notes inside every dotted-quarter beat. */
  compoundEighths: () => [{ offset: 0, duration: 0.5, accent: true }, { offset: 0.5, duration: 0.5 }, { offset: 1, duration: 0.5 }],
  /** Siciliano long-short cell: quarter then eighth. */
  siciliano: () => [{ offset: 0, duration: 1, accent: true }, { offset: 1, duration: 0.5 }],
  /** Two bars alternate three quarter-note pulses with two dotted-quarter pulses. */
  hemiola: (m) => m % 2 === 0 ? [{ offset: 0, duration: 1, accent: true }] : [{ offset: 0, duration: 1.5, accent: true }],
  /** 5/4 as 3+2 quarter notes. */
  groupedFive: () => [{ offset: 0, duration: 3, accent: true }, { offset: 3, duration: 2, accent: true }],
  /** 7/8 as 2+2+3 eighths. */
  groupedSeven: () => [{ offset: 0, duration: 1, accent: true }, { offset: 1, duration: 1, accent: true }, { offset: 2, duration: 1.5, accent: true }],
};

export const RHYTHM_PATTERNS = Object.keys(PATTERNS);

export function measureCells(pattern: string, measure: number, subdivision: FundamentalsSubdivision = "quarter", beats = 4): RhythmCell[] {
  const p = PATTERNS[pattern];
  if (!p) return pulse(subdivision, beats);
  const source = p(measure);
  const width = source.reduce((end, cell) => Math.max(end, cell.offset + cell.duration), 0);
  if (!(width > 0)) return pulse(subdivision, beats);
  const out: RhythmCell[] = [];
  for (let base = 0; base < beats - 1e-9; base += width) {
    for (const cell of source) {
      const offset = base + cell.offset;
      if (offset >= beats - 1e-9) continue;
      out.push({ ...cell, offset, duration: Math.min(cell.duration, beats - offset), accent: cell.accent || offset === 0 });
    }
  }
  return out;
}

/** Sounding cells only. */
export const onsets = (cells: readonly RhythmCell[]) => cells.filter((c) => !c.rest);

/** Total sounding beats inside a measure (for tests: rests + notes fill the bar). */
export const filled = (cells: readonly RhythmCell[]) => cells.reduce((s, c) => s + c.duration, 0);
