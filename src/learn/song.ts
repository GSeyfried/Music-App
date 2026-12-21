// The song timeline for Play along: Falling notes ("Learn a song"): every
// performed note with its own start, end, hand and measure, in seconds at
// 100% tempo. Built from the canonical score (MusicXML or MIDI import) and
// the performed measure order the engine already computes (score_expected →
// occurrences; repeats and endings expanded). Pure and tested (song.test.ts).
//
// Why not ExpectedEvent: expected events merge every voice and staff into
// onsets with one duration, so a held left-hand note under right-hand
// eighths would get the wrong bar length, and hands would be lost.
//
// Hands: staff 1 = right, staff 2+ = left (the MIDI importer writes hands as
// staves). A single-staff part is all right hand.

import { DEFAULT_QPM, pitchMidi, TICKS_PER_QUARTER, transposeSemitones, type MeasureOccurrence, type Score } from "../score/types";

export type Hand = "left" | "right";

export interface SongNote {
  /** Index in LearnSong.notes (sorted by start, then pitch). */
  index: number;
  midi: number;
  /** Seconds at 100% tempo from the start of the song. */
  start: number;
  end: number;
  hand: Hand;
  /** 1–127. */
  velocity: number;
  /** Index into LearnSong.measures (performed order). */
  measure: number;
  /** Notated length in quarter notes (tied pieces summed). */
  beats: number;
  /** Key-aware written name supplied by generated exercises. */
  label?: string;
  /** Moved by octaves to fit the keyboard (see fitToKeyboard). */
  shifted?: number;
}

export interface SongMeasure {
  /** Performed order (0-based). */
  order: number;
  /** Written measure index (Score.measures). */
  measure: number;
  /** Printed number ("12"). */
  label: string;
  start: number;
  end: number;
  /** Beat times (seconds), first = start. */
  beats: number[];
  time: { beats: number; beatType: number };
  keyFifths: number;
  keyMinor: boolean;
}

export interface SongPedal {
  time: number;
  down: boolean;
}

export interface LearnSong {
  title: string;
  notes: SongNote[];
  measures: SongMeasure[];
  pedals: SongPedal[];
  /** Named points as measure orders ("Intro" at measure 0). */
  markers: { measure: number; name: string }[];
  duration: number;
  /** Quarter notes per minute at the start. */
  qpm: number;
  low: number | null;
  high: number | null;
  /** Chord chart labels (generated progressions): seconds, name ("Am") and number ("vi"). */
  chords?: SongChord[];
}

export interface SongChord {
  time: number;
  end: number;
  name: string;
  numeral: string;
}

interface Segment {
  /** Performed tick range and the seconds at its start. */
  t0: number;
  t1: number;
  sec0: number;
  qpm: number;
}

/** Choose the part to learn: a two-staff part (piano) if there is one, else the first. */
export function pianoPart(score: Score, partId?: string | null) {
  return score.parts.find((p) => p.id === partId) ?? score.parts.find((p) => p.staves >= 2) ?? score.parts[0] ?? null;
}

/** Performed-tick → seconds map that honours tempo marks inside each occurrence. */
export function tempoSegments(score: Score, occurrences: readonly MeasureOccurrence[]): Segment[] {
  const marks = [...score.tempo].sort((a, b) => a.tick - b.tick);
  const qpmAt = (written: number) => {
    let q = marks[0]?.qpm ?? DEFAULT_QPM;
    for (const m of marks) if (m.tick <= written) q = m.qpm;
    return q;
  };
  const segs: Segment[] = [];
  let sec = 0;
  for (const o of occurrences) {
    const wStart = score.measures[o.measure]?.start ?? 0;
    const cuts = [0, ...marks.map((m) => m.tick - wStart).filter((d) => d > 0 && d < o.duration), o.duration];
    for (let i = 0; i + 1 < cuts.length; i++) {
      const qpm = qpmAt(wStart + cuts[i]);
      const t0 = o.start + cuts[i];
      const t1 = o.start + cuts[i + 1];
      segs.push({ t0, t1, sec0: sec, qpm });
      sec += ((t1 - t0) / TICKS_PER_QUARTER) * (60 / qpm);
    }
  }
  return segs;
}

export function secondsAt(segs: readonly Segment[], tick: number): number {
  if (segs.length === 0) return (tick / TICKS_PER_QUARTER) * (60 / DEFAULT_QPM);
  let lo = 0;
  let hi = segs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (segs[mid].t0 <= tick) lo = mid;
    else hi = mid - 1;
  }
  const s = segs[lo];
  return s.sec0 + ((tick - s.t0) / TICKS_PER_QUARTER) * (60 / s.qpm);
}

/** Build the learnable timeline of one part. */
export function buildSong(score: Score, occurrences: readonly MeasureOccurrence[], partId?: string | null): LearnSong {
  const part = pianoPart(score, partId);
  const segs = tempoSegments(score, occurrences);
  const sec = (t: number) => secondsAt(segs, t);
  const measures: SongMeasure[] = occurrences.map((o, order) => {
    const info = score.measures[o.measure];
    const time = info?.time ?? { beats: 4, beatType: 4 };
    const beatTicks = (TICKS_PER_QUARTER * 4) / Math.max(1, time.beatType);
    // Compound meters (6/8, 9/8, 12/8) count dotted-quarter beats.
    const compound = time.beatType === 8 && time.beats % 3 === 0 && time.beats > 3;
    const step = compound ? beatTicks * 3 : beatTicks;
    const beats: number[] = [];
    for (let t = 0; t < o.duration - 1; t += step) beats.push(sec(o.start + t));
    return {
      order,
      measure: o.measure,
      label: info?.number ?? String(o.measure + 1),
      start: sec(o.start),
      end: sec(o.start + o.duration),
      beats,
      time: { beats: time.beats, beatType: time.beatType },
      keyFifths: info?.key.fifths ?? 0,
      keyMinor: info?.key.mode === "minor",
    };
  });

  // Note pieces in performed order, then ties merged.
  interface Piece {
    midi: number;
    t0: number;
    t1: number;
    tieStart: boolean;
    tieStop: boolean;
    hand: Hand;
    velocity: number;
    order: number;
  }
  const pieces: Piece[] = [];
  const pedals: SongPedal[] = [];
  if (part) {
    const shift = transposeSemitones(part.transpose);
    occurrences.forEach((o, order) => {
      const pm = part.measures[o.measure];
      if (!pm) return;
      for (const ev of pm.events) {
        if (ev.kind !== "note" || ev.grace || ev.cue) continue;
        for (const n of ev.notes) {
          pieces.push({
            midi: pitchMidi(n.pitch) + shift,
            t0: o.start + ev.tick,
            t1: o.start + ev.tick + ev.duration,
            tieStart: n.tieStart,
            tieStop: n.tieStop,
            hand: part.staves >= 2 && ev.staff >= 2 ? "left" : "right",
            velocity: n.velocity ?? 80,
            order,
          });
        }
      }
      for (const d of pm.directions) {
        if (d.kind.type === "pedal") pedals.push({ time: sec(o.start + d.tick), down: d.kind.value === "down" });
      }
    });
  }
  pieces.sort((a, b) => a.t0 - b.t0 || a.midi - b.midi);
  const merged: (Omit<SongNote, "index" | "start" | "end" | "beats"> & { t0: number; t1: number })[] = [];
  const open = new Map<string, number>(); // `${hand}:${midi}` → merged index awaiting a tie
  for (const p of pieces) {
    const key = `${p.hand}:${p.midi}`;
    const at = open.get(key);
    if (p.tieStop && at !== undefined && merged[at].t1 >= p.t0) {
      merged[at].t1 = Math.max(merged[at].t1, p.t1);
    } else {
      merged.push({ midi: p.midi, t0: p.t0, t1: p.t1, hand: p.hand, velocity: p.velocity, measure: p.order });
    }
    if (p.tieStart) open.set(key, p.tieStop && at !== undefined ? at : merged.length - 1);
    else open.delete(key);
  }
  const notes: SongNote[] = merged
    .map((m) => ({
      index: 0,
      midi: m.midi,
      start: sec(m.t0),
      end: sec(m.t1),
      hand: m.hand,
      velocity: m.velocity,
      measure: m.measure,
      beats: (m.t1 - m.t0) / TICKS_PER_QUARTER,
    }))
    .sort((a, b) => a.start - b.start || a.midi - b.midi);
  notes.forEach((n, i) => (n.index = i));

  const markers: LearnSong["markers"] = [];
  for (const mk of score.markers ?? []) {
    const order = occurrences.findIndex((o) => {
      const info = score.measures[o.measure];
      return info && mk.tick >= info.start && mk.tick < info.start + info.duration;
    });
    if (order >= 0 && !markers.some((x) => x.measure === order)) markers.push({ measure: order, name: mk.text });
  }
  const pitches = notes.map((n) => n.midi);
  return {
    title: score.metadata.title,
    notes,
    measures,
    pedals: pedals.sort((a, b) => a.time - b.time),
    markers,
    duration: measures.length ? measures[measures.length - 1].end : 0,
    qpm: segs[0]?.qpm ?? DEFAULT_QPM,
    low: pitches.length ? Math.min(...pitches) : null,
    high: pitches.length ? Math.max(...pitches) : null,
  };
}

// ---- Keyboard range ------------------------------------------------------------------

export type OutOfRangeMode = "shift" | "fold" | "show";

export interface RangeFit {
  song: LearnSong;
  /** Octaves the whole song moved (shift mode), e.g. +1. */
  octaves: number;
  /** Notes still outside after the whole-song shift, moved by octaves each. */
  folded: number;
  /** Notes outside the keyboard in the original. */
  outside: number;
}

/** A hand moves as a whole only when more than this share of its notes is outside. */
export const HAND_SHIFT_SHARE = 0.5;

/**
 * Fit a song onto a keyboard [lo, hi], hand by hand so the hands keep their
 * written places and never pile onto each other.
 *
 * "shift": a hand moves by octaves only when most of its notes
 * (> HAND_SHIFT_SHARE) are outside, by the smallest move that fits it best;
 * otherwise only its outside notes fold by octaves (a few low bass notes go
 * up one octave; the rest stays where written). "fold": only outside notes
 * fold. "show": nothing changes (the caller widens the keyboard). Moved notes
 * keep `shifted` = semitones, drawn dashed. `octaves` reports the right
 * hand's move (or the left's when only it moved).
 */
export function fitToKeyboard(song: LearnSong, lo: number, hi: number, mode: OutOfRangeMode): RangeFit {
  const out = (m: number) => m < lo || m > hi;
  const outside = song.notes.filter((n) => out(n.midi)).length;
  if (mode === "show" || outside === 0) return { song, octaves: 0, folded: 0, outside };
  const shiftOf: Record<Hand, number> = { left: 0, right: 0 };
  if (mode === "shift") {
    for (const hand of ["left", "right"] as const) {
      const mine = song.notes.filter((n) => n.hand === hand);
      const outsideHere = mine.filter((n) => out(n.midi)).length;
      if (mine.length === 0 || outsideHere <= mine.length * HAND_SHIFT_SHARE) continue;
      let best = outsideHere;
      for (const o of [1, -1, 2, -2, 3, -3]) {
        const c = mine.filter((n) => out(n.midi + o * 12)).length;
        if (c < best) {
          best = c;
          shiftOf[hand] = o;
        }
      }
    }
  }
  let folded = 0;
  const notes = song.notes.map((n) => {
    const base = n.midi + shiftOf[n.hand] * 12;
    let m = base;
    while (m < lo) m += 12;
    while (m > hi) m -= 12;
    if (m !== base) folded++;
    return m === n.midi ? n : { ...n, midi: m, shifted: m - n.midi };
  });
  const octaves = shiftOf.right || shiftOf.left;
  const pitches = notes.map((n) => n.midi);
  return {
    song: { ...song, notes, low: pitches.length ? Math.min(...pitches) : null, high: pitches.length ? Math.max(...pitches) : null },
    octaves,
    folded,
    outside,
  };
}

// ---- Lookups ---------------------------------------------------------------------------

/** First note index with start ≥ t (binary search). */
export function firstNoteAtOrAfter(notes: readonly SongNote[], t: number): number {
  let lo = 0;
  let hi = notes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (notes[mid].start < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Measure order containing time t (clamped). */
export function measureAt(song: LearnSong, t: number): number {
  const ms = song.measures;
  if (ms.length === 0) return 0;
  let lo = 0;
  let hi = ms.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ms[mid].start <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Notes sounding at time t. */
export function soundingAt(song: LearnSong, t: number): SongNote[] {
  const out: SongNote[] = [];
  const end = firstNoteAtOrAfter(song.notes, t + 1e-6);
  // Notes are sorted by start; long notes can start well before t. 16 s back is plenty.
  for (let i = firstNoteAtOrAfter(song.notes, t - 16); i < end; i++) {
    const n = song.notes[i];
    if (n.start <= t + 1e-6 && n.end > t) out.push(n);
  }
  return out;
}

/**
 * The beat `beats` beats before the beat that contains `t` (clamped to the
 * song start). A note on beat 3 goes back to beat 2 for one beat; a note on
 * beat 2½ goes back to beat 1, so there is always at least a beat of run-up.
 */
export function beatBefore(song: LearnSong, t: number, beats: number): number {
  const grid: number[] = [];
  for (const m of song.measures) for (const b of m.beats.length ? m.beats : [m.start]) grid.push(b);
  if (grid.length === 0) return 0;
  let k = 0;
  while (k + 1 < grid.length && grid[k + 1] <= t + 1e-6) k++;
  return grid[Math.max(0, k - Math.max(0, Math.round(beats)))];
}

export type BackTo = "beats" | "measure" | "start";

/**
 * Where "back on mistake" goes from the awaited note at `t`: `beats` beats
 * back (beatBefore), the start of its measure, or the start of the selection
 * (`selStart`). Never before the selection.
 */
export function backTarget(song: LearnSong, t: number, selStart: number, to: BackTo, beats: number): number {
  const target = to === "start" ? selStart : to === "measure" ? (song.measures[measureAt(song, t + 1e-6)]?.start ?? selStart) : beatBefore(song, t, beats);
  return Math.max(selStart, target);
}
