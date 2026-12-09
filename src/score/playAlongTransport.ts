// Play along transport rules (REQUESTS #5 follow-ups): tempo per loop pass,
// moving the playback start by measures, and which staff (hand) each
// expected pitch comes from. Pure and tested (playAlongTransport.test.ts).

import { pitchMidi, transposeSemitones, type ExpectedEvent, type Score } from "./types";

/**
 * Tempo (percent of the score's) for loop pass `pass` (0 = first): the base
 * tempo less `stepPercent` points per completed pass, never below
 * `floorPercent` (and never above the base: a base already under the floor stays).
 */
export function loopPassPercent(base: number, pass: number, stepPercent: number, floorPercent: number): number {
  if (stepPercent <= 0 || pass <= 0) return base;
  return Math.max(Math.min(base, floorPercent), base - stepPercent * pass);
}

/** First index of the run of events sharing `index`'s measure (and occurrence). */
function groupStart(expected: readonly ExpectedEvent[], index: number): number {
  const i = Math.max(0, Math.min(index, expected.length - 1));
  const same = (a: ExpectedEvent, b: ExpectedEvent) => a.measure === b.measure && a.occurrence === b.occurrence;
  let s = i;
  while (s > 0 && same(expected[s - 1], expected[i])) s--;
  return s;
}

/**
 * Back (-1) / Forward (+1) one measure from `index`: Back goes to the start
 * of the previous measure (from anywhere in the current one), Forward to the
 * start of the next one. Stays put at the ends.
 */
export function stepMeasure(expected: readonly ExpectedEvent[], index: number, dir: -1 | 1): number {
  if (expected.length === 0) return 0;
  const s = groupStart(expected, index);
  if (dir < 0) return s > 0 ? groupStart(expected, s - 1) : 0;
  let e = s;
  while (e < expected.length && groupStart(expected, e) === s) e++;
  return e < expected.length ? e : s;
}

/**
 * The staff (1 = upper / right hand, 2 = lower / left hand, …) of every
 * pitch of every expected event, in `pitches` order, from the score's own
 * events (sounding pitch = written + part transposition). Null when the part
 * has a single staff or a pitch cannot be traced.
 */
export function eventStaves(expected: readonly ExpectedEvent[], score: Score | null, partId: string): (number | null)[][] {
  const part = score?.parts.find((p) => p.id === partId);
  if (!part || part.staves < 2) return expected.map((e) => e.pitches.map(() => null));
  const shift = transposeSemitones(part.transpose);
  const byId = new Map<string, { staff: number; pitches: number[] }>();
  for (const m of part.measures) for (const ev of m.events) byId.set(ev.id, { staff: ev.staff, pitches: ev.notes.map((n) => pitchMidi(n.pitch) + shift) });
  return expected.map((e) => {
    const sources = e.eventIds.map((id) => byId.get(id)).filter((x): x is { staff: number; pitches: number[] } => !!x);
    return e.pitches.map((p) => sources.find((s) => s.pitches.includes(p))?.staff ?? (sources.length && sources.every((s) => s.staff === sources[0].staff) ? sources[0].staff : null));
  });
}
