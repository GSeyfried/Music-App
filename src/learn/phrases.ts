// Motif / phrase sections for Play along: Falling notes: split a song where
// the music itself breathes, instead of every N measures. Pure and tested
// (phrases.test.ts). Boundaries are measure starts; a section is whole
// measures (sub-measure motifs are PENDING).
//
//   1. Measure fingerprints: right-hand (onset beat, pitch) pairs, the same
//      relative to the measure's first note (finds a motif repeated on another
//      step), right-hand rhythm alone (half credit), and left-hand (onset
//      beat, pitch class).
//   2. Self-similarity: runs of similar measures along a diagonal are a
//      repeated passage; its start and end are strong boundaries (motifs
//      begin where repeats begin).
//   3. Local cues at each barline (after Cambouropoulos' boundary model): a
//      rest or breath in the melody, a long note ending the measure, a big
//      leap across the barline, the bass arriving on the key's tonic.
//   4. Dynamic programming: choose boundaries maximising cue strength minus
//      a per-section cost and a penalty for lengths far from the preferred
//      length (at most `maxMeasures`).
//   5. Labels: sections that sound alike share a letter (A, A′ for a varied
//      repeat, then B…), so the chips read like the song's form.
//
// With named markers (Intro, Verse…) each marked part is split on its own
// and the names combine ("Verse · A").

import type { Section } from "./sections";
import type { LearnSong, SongMeasure, SongNote } from "./song";

export interface MotifOptions {
  /** Shortest section, measures (a part shorter than this stays whole). */
  minMeasures: number;
  /** Longest section, measures. */
  maxMeasures: number;
  /** Most natural section length, measures. */
  preferMeasures: number;
  /** Cost of each extra section (higher = fewer, longer sections). */
  sectionCost: number;
  /** Weight of the length penalty. */
  lengthWeight: number;
  /** Measures at least this similar count as a repeat (0–1). */
  repeatSimilarity: number;
}

export const MOTIF_DEFAULTS: MotifOptions = { minMeasures: 2, maxMeasures: 8, preferMeasures: 4, sectionCost: 0.6, lengthWeight: 0.7, repeatSimilarity: 0.72 };

interface Fingerprint {
  rh: Set<string>;
  rhRel: Set<string>;
  /** Right-hand rhythm only: (onset beat, length in quarter beats). */
  rhythm: Set<string>;
  lh: Set<string>;
  empty: boolean;
}

const beatOf = (m: SongMeasure, t: number) => {
  const len = m.beats.length > 1 ? m.beats[1] - m.beats[0] : (m.end - m.start) / Math.max(1, m.beats.length);
  return Math.round(((t - m.start) / Math.max(1e-6, len)) * 4) / 4; // quarter-beat bins
};

function fingerprints(song: LearnSong): Fingerprint[] {
  const per: SongNote[][] = song.measures.map(() => []);
  for (const n of song.notes) per[n.measure]?.push(n);
  return per.map((notes, i) => {
    const m = song.measures[i];
    const rhNotes = notes.filter((n) => n.hand === "right");
    const first = rhNotes[0]?.midi ?? 0;
    return {
      rh: new Set(rhNotes.map((n) => `${beatOf(m, n.start)}:${n.midi}`)),
      rhRel: new Set(rhNotes.map((n) => `${beatOf(m, n.start)}:${n.midi - first}`)),
      rhythm: new Set(rhNotes.map((n) => `${beatOf(m, n.start)}:${beatOf(m, m.start + n.end - n.start)}`)),
      lh: new Set(notes.filter((n) => n.hand === "left").map((n) => `${beatOf(m, n.start)}:${n.midi % 12}`)),
      empty: notes.length === 0,
    };
  });
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter);
}

/** 0–1: how alike two measures sound (a transposed repeat counts a little less). */
export function measureSimilarity(a: Fingerprint, b: Fingerprint): number {
  if (a.empty || b.empty) return a.empty && b.empty ? 1 : 0;
  // A transposed repeat needs a shape (two or more notes); one held note matches any other.
  const rel = a.rhRel.size >= 2 && b.rhRel.size >= 2 ? 0.85 * jaccard(a.rhRel, b.rhRel) : 0;
  // Same rhythm, other notes: partly alike (never enough on its own to count as a repeat).
  const rhy = 0.5 * jaccard(a.rhythm, b.rhythm);
  const rh = Math.max(jaccard(a.rh, b.rh), rel, rhy);
  const hasRh = a.rh.size + b.rh.size > 0;
  const hasLh = a.lh.size + b.lh.size > 0;
  if (!hasLh) return rh;
  if (!hasRh) return jaccard(a.lh, b.lh);
  return 0.7 * rh + 0.3 * jaccard(a.lh, b.lh);
}

/** Boundary strength before each measure (index 0..n; 0 and n are the song's ends). */
export function boundaryStrengths(song: LearnSong, opts: MotifOptions = MOTIF_DEFAULTS): number[] {
  const n = song.measures.length;
  const s = new Array<number>(n + 1).fill(0);
  if (n === 0) return s;
  const fp = fingerprints(song);
  // Repeats: diagonal runs of similar measures.
  for (let lag = 1; lag < n; lag++) {
    let i = 0;
    while (i + lag < n) {
      if (measureSimilarity(fp[i], fp[i + lag]) < opts.repeatSimilarity || fp[i].empty) {
        i++;
        continue;
      }
      let len = 0;
      while (i + len + lag < n && len < lag && measureSimilarity(fp[i + len], fp[i + len + lag]) >= opts.repeatSimilarity) len++;
      if (len >= 1) {
        const w = 0.5 + 0.5 * Math.min(1, len / opts.preferMeasures);
        for (const b of [i, i + len, i + lag, i + lag + len]) if (b > 0 && b < n) s[b] += w;
      }
      i += Math.max(1, len);
    }
  }
  // Local cues at each barline.
  const rh = song.notes.filter((x) => x.hand === "right");
  const melody = rh.length ? rh : song.notes;
  const iois: number[] = [];
  for (let k = 1; k < melody.length; k++) if (melody[k].start > melody[k - 1].start + 1e-6) iois.push(melody[k].start - melody[k - 1].start);
  iois.sort((a, b) => a - b);
  const medianIoi = iois[iois.length >> 1] ?? 0.5;
  const tonic = (((song.measures[0]?.keyFifths ?? 0) * 7 + (song.measures[0]?.keyMinor ? 9 : 0)) % 12 + 12) % 12;
  for (let b = 1; b < n; b++) {
    const t = song.measures[b].start;
    const beat = song.measures[b].beats.length > 1 ? song.measures[b].beats[1] - song.measures[b].beats[0] : medianIoi;
    const before = melody.filter((x) => x.start < t - 1e-6);
    const after = melody.find((x) => x.start >= t - 1e-6);
    const last = before[before.length - 1];
    if (last) {
      const lastEnd = Math.max(...before.slice(-4).map((x) => x.end));
      // Rest / breath before the next phrase.
      if (after) s[b] += 0.8 * Math.min(1, Math.max(0, after.start - lastEnd) / beat);
      // A long note closing the measure.
      const lastLen = last.end - last.start;
      if (lastLen >= 1.75 * medianIoi) s[b] += 0.6 * Math.min(1, lastLen / (2 * beat));
      // A big leap into the next measure.
      if (after && Math.abs(after.midi - last.midi) >= 7) s[b] += 0.3;
    }
    // Bass on the tonic at the end of the measure (a cadence).
    const prev = song.measures[b - 1];
    const bassEnd = song.notes.filter((x) => x.hand === "left" && x.start < t - 1e-6 && x.start >= prev.start - 1e-6).sort((x, y) => y.start - x.start || x.midi - y.midi)[0];
    if (bassEnd && bassEnd.midi % 12 === tonic) s[b] += 0.25;
  }
  return s;
}

/** Best boundaries (measure starts, including 0 and n) by dynamic programming. */
export function motifBoundaries(strength: readonly number[], opts: MotifOptions = MOTIF_DEFAULTS): number[] {
  const n = strength.length - 1;
  if (n <= 0) return [0];
  const lenScore = (len: number) => -opts.lengthWeight * Math.log2(len / opts.preferMeasures) ** 2 - opts.sectionCost;
  const best = new Array<number>(n + 1).fill(-Infinity);
  const from = new Array<number>(n + 1).fill(-1);
  best[0] = 0;
  for (let k = 1; k <= n; k++) {
    for (let len = 1; len <= Math.min(Math.max(opts.maxMeasures, opts.minMeasures), k); len++) {
      const j = k - len;
      if (best[j] === -Infinity) continue;
      if (len < opts.minMeasures && !(j === 0 && k === n)) continue;
      const v = best[j] + lenScore(len) + (k < n ? strength[k] : 0);
      if (v > best[k]) {
        best[k] = v;
        from[k] = j;
      }
    }
  }
  if (best[n] === -Infinity) return [0, n];
  const out = [n];
  for (let k = n; k > 0; k = from[k]) out.push(from[k]);
  return [...new Set(out)].sort((a, b) => a - b);
}

/** Letters for segments by similarity: A, A′ (varied), B… */
export function motifLetters(song: LearnSong, bounds: readonly number[], opts: MotifOptions = MOTIF_DEFAULTS): string[] {
  const fp = fingerprints(song);
  const segs = bounds.slice(0, -1).map((b, i) => [b, bounds[i + 1]] as const);
  const sim = (a: readonly [number, number], b: readonly [number, number]) => {
    const len = Math.min(a[1] - a[0], b[1] - b[0]);
    if (len <= 0) return 0;
    let total = 0;
    for (let k = 0; k < len; k++) total += measureSimilarity(fp[a[0] + k], fp[b[0] + k]);
    return (total / len) * (len / Math.max(a[1] - a[0], b[1] - b[0]));
  };
  const letters: string[] = [];
  const firsts: number[] = []; // segment index that introduced each letter
  segs.forEach((seg, i) => {
    let bestL = -1;
    let bestS = 0;
    firsts.forEach((fi, li) => {
      const v = sim(segs[fi], seg);
      if (v > bestS) {
        bestS = v;
        bestL = li;
      }
    });
    if (bestL >= 0 && bestS >= opts.repeatSimilarity) letters.push(String.fromCharCode(65 + bestL));
    else if (bestL >= 0 && bestS >= opts.repeatSimilarity * 0.6) letters.push(`${String.fromCharCode(65 + bestL)}′`);
    else {
      firsts.push(i);
      letters.push(String.fromCharCode(65 + Math.min(25, firsts.length - 1)));
    }
  });
  return letters;
}

/** Sections by motif (each marked part split on its own when the song has markers). */
export function motifSections(song: LearnSong, useMarkers: boolean, opts: MotifOptions = MOTIF_DEFAULTS): Section[] {
  const n = song.measures.length;
  if (n === 0) return [];
  const strength = boundaryStrengths(song, opts);
  const marks = useMarkers ? [...song.markers].sort((a, b) => a.measure - b.measure).filter((m) => m.measure < n) : [];
  const parts: { first: number; last: number; name: string | null }[] = [];
  if (marks.length === 0) parts.push({ first: 0, last: n - 1, name: null });
  else {
    if (marks[0].measure > 0) parts.push({ first: 0, last: marks[0].measure - 1, name: "Pickup" });
    marks.forEach((m, i) => parts.push({ first: m.measure, last: (marks[i + 1]?.measure ?? n) - 1, name: m.name }));
  }
  const out: Section[] = [];
  const label = (i: number) => song.measures[i]?.label ?? String(i + 1);
  for (const p of parts) {
    if (p.last < p.first) continue;
    const local = strength.slice(p.first, p.last + 2).map((v, i, a) => (i === 0 || i === a.length - 1 ? 0 : v));
    const bounds = motifBoundaries(local, opts).map((b) => b + p.first);
    const letters = motifLetters(song, bounds, opts);
    bounds.slice(0, -1).forEach((b, i) => {
      const last = bounds[i + 1] - 1;
      const range = b === last ? `m.${label(b)}` : `m.${label(b)}–${label(last)}`;
      const motif = bounds.length > 2 ? letters[i] : null;
      const name = [p.name, motif].filter(Boolean).join(" · ") || "Phrase";
      out.push({ id: `motif-${b}`, name: `${name} (${range})`, first: b, last });
    });
  }
  return out;
}
