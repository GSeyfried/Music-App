// Composable musical parts shared by the generators: chord progressions in
// several textures and voicings, melodies over a harmony, motif-based phrases,
// walking bass. Every part writes into a SongBuilder from a start beat and
// returns where it ended, so exercises are assembled from parts rather than
// hand-written note lists.

import type { ScaleKind } from "../../practice/types";
import type { Hand } from "../song";
import type { SongBuilder } from "./builders";
import type { SeededRandom } from "./random";
import { measureCells, onsets, pulse, type RhythmCell } from "./rhythm";
import { degreeMidi, nameIn, pc, render, symbolOf, type Key, type KeyChord } from "./theory";
import type { FundamentalsConfig, FundamentalsSubdivision, ProgressionTexture } from "./types";
import { closest, down, inversionOf, place, split, type SplitStyle, type Voiced } from "./voicing";

export const RH: [number, number] = [55, 81];
export const LH: [number, number] = [36, 60];

export interface Ctx {
  c: FundamentalsConfig;
  key: Key;
  rng: SeededRandom;
  b: SongBuilder;
  /** Target length in measures. */
  measures: number;
  beats: number;
}

// ---- Chords ------------------------------------------------------------------------------

export interface RealizeOptions {
  texture: ProgressionTexture;
  voicing: "root" | "prescribed" | "closest";
  beatsPerChord: number;
  top?: "up" | "down";
  alternateVoicings?: boolean;
  movingBass?: boolean;
  numeralsOnly?: boolean;
  /** Key used for naming notes (transposed progressions pass their own). */
  key?: Key;
  /** Write chord-name/numeral labels (default true). */
  labels?: boolean;
}

interface VoiceState {
  rh: number[] | null;
  bass: number | null;
  key: Key;
}

const bassNear = (pitchClass: number, previous: number | null, low = 36, high = 55) => {
  // The first bass sits in C2–B2…C3; later ones move to the nearest octave of the line.
  let best = low + pc(pitchClass - low);
  if (previous === null && best < 43) best += 12;
  if (previous !== null) {
    for (let m = best; m <= high; m += 12) if (Math.abs(m - previous) < Math.abs(best - previous)) best = m;
  }
  return best;
};

/** Voices a chord for the RH according to the voicing policy. */
export function rhVoicing(chord: KeyChord, previous: number[] | null, voicing: RealizeOptions["voicing"], top?: "up" | "down", avoid?: number[]): Voiced {
  const opts = { low: RH[0], high: RH[1] - 2, top, avoid };
  if (voicing === "closest") return closest(chord.ref, previous, opts);
  return closest(chord.ref, previous, { ...opts, inversion: voicing === "prescribed" ? chord.ref.inversion : 0 });
}

/** Display symbol for what is actually played: slash chord when the bass is not the root. */
function displaySymbol(chord: KeyChord, bassPc: number): string {
  const tones = render({ ...chord.ref, inversion: 0 }).tones;
  const inv = tones.findIndex((t) => pc(t.midi) === bassPc);
  return symbolOf({ ...chord.ref, inversion: inv < 0 ? 0 : inv });
}

/**
 * Write a chord progression. Both hands are always written (LH bass, RH chords or
 * melody) so the player can practise either hand while the other is accompanied.
 */
export function realize(ctx: Ctx, chords: readonly KeyChord[], start: number, opts: RealizeOptions): number {
  const { b } = ctx;
  const key = opts.key ?? ctx.key;
  const state: VoiceState = { rh: null, bass: null, key };
  const per = opts.beatsPerChord;
  let beat = start;
  // Melody textures plan the melody over the whole progression first.
  const melody = opts.texture === "lhChordsRhMelody" || opts.texture === "offbeatLh" ? melodyOver(ctx, chords, start, per, opts.texture === "offbeatLh" ? "quarter" : ctx.c.melodyComplexity === "simple" ? "quarter" : "quarterEighth", { key }) : null;
  chords.forEach((chord, i) => {
    const next = chords[i + 1] ?? null;
    const rendered = render({ ...chord.ref, inversion: 0 });
    const rootPc = pc(rendered.midis[0]);
    const bassPc = opts.voicing === "prescribed" ? pc(render(chord.ref).midis[0]) : rootPc;
    const bass = bassNear(bassPc, state.bass);
    const name = (m: number) => nameIn(key, m);
    const rh = rhVoicing(chord, state.rh, opts.voicing, opts.top, opts.alternateVoicings && i % 2 === 1 && state.rh ? state.rh : undefined);
    const bassNames = [chordToneName(chord, bass) || name(bass)];
    const lhRoot = (dur: number, at = beat) => b.add({ midi: bass, beat: at, duration: dur, hand: "left", label: bassNames[0] });
    switch (opts.texture) {
      case "block":
        b.chord(rh.midis, beat, per, "right", rh.names);
        lhRoot(per);
        break;
      case "quarters":
        for (let q = 0; q < per; q++) b.chord(rh.midis, beat + q, 1, "right", rh.names, q === 0 ? 88 : 74);
        for (let h = 0; h < per; h += 2) lhRoot(Math.min(2, per - h), beat + h);
        break;
      case "broken": {
        // Low – high – middle – high (an Alberti-style figure) in the chosen subdivision.
        const order = rh.midis.length >= 3 ? [0, rh.midis.length - 1, 1, rh.midis.length - 1] : [0, 1];
        writeFigure(ctx, rh, order, beat, per, "right");
        lhRoot(per);
        break;
      }
      case "arpeggio": {
        const order = [...rh.midis.map((_, k) => k), rh.midis.length, ...rh.midis.map((_, k) => rh.midis.length - 1 - k).slice(0, -1)];
        const ext = { ...rh, midis: [...rh.midis, rh.midis[0] + 12], names: [...rh.names, rh.names[0]] };
        writeFigure(ctx, ext, order.slice(0, Math.max(2, order.length)), beat, per, "right");
        lhRoot(per);
        break;
      }
      case "lhRootsRhChords":
        for (let q = 0; q < per; q++) b.add({ midi: bass, beat: beat + q, duration: 1, hand: "left", label: bassNames[0], velocity: q === 0 ? 88 : 72 });
        for (let h = 0; h < per; h += 2) b.chord(rh.midis, beat + h, Math.min(2, per - h), "right", rh.names);
        break;
      case "lhChordsRhMelody":
      case "offbeatLh": {
        const lh = closest(chord.ref, state.rh ? down(state.rh) : null, { low: LH[0] + 7, high: LH[1] + 4, inversion: opts.voicing === "prescribed" ? chord.ref.inversion : undefined });
        if (opts.texture === "offbeatLh") for (const cell of onsets(measureCells("andOneThree", 0, ctx.c.subdivision, Math.min(ctx.beats, per)))) {
          for (let m = 0; m < per; m += ctx.beats) b.chord(lh.midis, beat + m + cell.offset, Math.min(cell.duration, per - m - cell.offset), "left", lh.names);
        }
        else b.chord(lh.midis, beat, per, "left", lh.names);
        rh.midis = lh.midis.map((m) => m + 12);
        break;
      }
      case "shell":
      case "split":
      case "rootless": {
        const style: SplitStyle = opts.texture === "shell" ? "shell" : opts.texture === "rootless" ? "rootless" : render(chord.ref).midis.length >= 5 ? "noFifth" : "root";
        const v = split(chord.ref, style, state.rh, bassPc);
        b.chord(v.right, beat, per, "right", v.rightNames);
        const lhBass = v.left.map((m) => m - v.left[0] + bass);
        b.chord(lhBass, beat, per, "left", lhBass.map(name));
        rh.midis = v.right;
        break;
      }
      case "guideTones": {
        // Third and seventh only, each moving to the nearest guide tone of the next chord.
        const v = split(chord.ref, "shell", state.rh, bassPc);
        b.chord(v.right, beat, per, "right", v.rightNames);
        lhRoot(per);
        rh.midis = v.right;
        break;
      }
      case "comp": {
        const v = split(chord.ref, render(chord.ref).midis.length >= 4 ? "rootless" : "root", state.rh, bassPc);
        for (let m = 0; m < per; m += ctx.beats) for (const cell of onsets(measureCells("comp", (beat + m) / ctx.beats, ctx.c.subdivision, Math.min(ctx.beats, per - m)))) b.chord(v.right, beat + m + cell.offset, Math.min(cell.duration, per - m - cell.offset), "right", v.rightNames);
        lhRoot(per);
        rh.midis = v.right;
        break;
      }
      case "walking": {
        const v = split(chord.ref, render(chord.ref).midis.length >= 4 ? "rootless" : "root", state.rh, bassPc);
        for (let m = 0; m < per; m += ctx.beats) for (const cell of onsets(measureCells("comp", 1, ctx.c.subdivision, Math.min(ctx.beats, per - m)))) b.chord(v.right, beat + m + cell.offset, Math.min(cell.duration, per - m - cell.offset), "right", v.rightNames);
        walkingBass(ctx, chord, next, bass, beat, per, key);
        rh.midis = v.right;
        break;
      }
    }
    if (opts.movingBass && opts.texture !== "walking") {
      // Replace the held bass with a stepwise line: chord bass then a passing note toward the next bass.
      removeLeft(ctx, beat, per);
      const nextBass = next ? bassNear(opts.voicing === "prescribed" ? pc(render(next.ref).midis[0]) : pc(render({ ...next.ref, inversion: 0 }).midis[0]), bass) : bass;
      const mid = stepToward(key, bass, nextBass);
      b.add({ midi: bass, beat, duration: per / 2, hand: "left", label: name(bass) });
      b.add({ midi: mid, beat: beat + per / 2, duration: per / 2, hand: "left", label: name(mid) });
    }
    if (opts.labels !== false) {
      const symbol = displaySymbol(chord, opts.texture === "lhChordsRhMelody" ? rootPc : bassPc);
      b.label(beat, per, opts.numeralsOnly ? chord.numeral : symbol, opts.numeralsOnly ? "" : chord.numeral);
    }
    state.rh = rh.midis;
    state.bass = bass;
    beat += per;
  });
  if (melody) for (const n of melody) b.add({ ...n, hand: "right" });
  return beat;
}

function chordToneName(chord: KeyChord, midi: number): string {
  const t = render({ ...chord.ref, inversion: 0 }).tones.find((x) => pc(x.midi) === pc(midi));
  return t ? t.label.replace(/-?\d+$/, "") : "";
}

function removeLeft(ctx: Ctx, beat: number, per: number) {
  const keep = ctx.b.notes.filter((n) => !(n.hand === "left" && n.beat >= beat - 1e-9 && n.beat < beat + per - 1e-9));
  ctx.b.notes.splice(0, ctx.b.notes.length, ...keep);
}

/** A scale step from `from` toward `to` (a passing note); the same note when they meet. */
export function stepToward(key: Key, from: number, to: number): number {
  if (from === to) return from;
  const dir = to > from ? 1 : -1;
  for (let m = from + dir; m !== to; m += dir) if (inScale(key, m)) return m;
  return from + dir;
}

export const inScale = (key: Key, midi: number) => key.names.some((n) => pc(midi) === pc(60 + (({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const)[n.letter] + n.alter)));

/** Repeating broken-chord figure (indices into the voicing) through `per` beats. */
function writeFigure(ctx: Ctx, v: Voiced, order: number[], beat: number, per: number, hand: Hand) {
  const cells = cellsFor(ctx.c.subdivision === "whole" || ctx.c.subdivision === "half" ? "quarter" : ctx.c.subdivision, per);
  cells.forEach((cell, k) => {
    const i = order[k % order.length];
    ctx.b.add({ midi: v.midis[i], beat: beat + cell.offset, duration: cell.duration, hand, label: v.names[i], velocity: cell.accent ? 88 : 76 });
  });
}

/** Even cells through `beats` beats in a subdivision. */
export function cellsFor(subdivision: FundamentalsSubdivision, beats: number): RhythmCell[] {
  return pulse(subdivision, beats);
}

/** Walking bass: root, chord tone, chord/scale tone, chromatic approach to the next root. */
export function walkingBass(ctx: Ctx, chord: KeyChord, next: KeyChord | null, root: number, beat: number, per: number, key: Key) {
  const tones = render({ ...chord.ref, inversion: 0 }).midis.map(pc);
  const target = next ? bassNear(pc(render({ ...next.ref, inversion: 0 }).midis[0]), root) : root;
  for (let m = 0; m < per; m += ctx.beats) {
    const third = root + ((tones[1] - pc(root) + 12) % 12);
    const fifth = root + ((tones[2] - pc(root) + 12) % 12);
    const line = [root, ctx.rng.next() < 0.5 ? third : fifth, ctx.rng.next() < 0.5 ? fifth : third + (third > root + 2 ? 0 : 12)];
    const count = Math.max(1, Math.ceil(Math.min(ctx.beats, per - m)));
    const last = m + ctx.beats >= per ? target + (target > line[2] ? -1 : 1) : fifth;
    [...line, last].slice(0, count).forEach((midi, k) => ctx.b.add({ midi, beat: beat + m + k, duration: Math.min(1, per - m - k), hand: "left", label: nameIn(key, midi), velocity: k === 0 ? 86 : 74 }));
  }
}

// ---- Melodies ------------------------------------------------------------------------------

export interface MelodyNote {
  midi: number;
  beat: number;
  duration: number;
  label?: string;
}

export interface MelodyOptions {
  key?: Key;
  low?: number;
  high?: number;
  /** Scale melody notes come from (default the key's scale, falling back to its parent). */
  scale?: ScaleKind;
  /** Only chord tones (no passing notes). */
  chordTonesOnly?: boolean;
  /** Insert a chromatic approach before strong beats. */
  approach?: boolean;
  chromaticPassing?: boolean;
}

/**
 * A melody over a harmony: chord tones on strong beats chosen for smooth motion,
 * scale steps between, an arch contour, and the last note on the tonic.
 */
export function melodyOver(ctx: Ctx, chords: readonly KeyChord[], start: number, per: number, rhythm: string, opts: MelodyOptions = {}): MelodyNote[] {
  const key = opts.key ?? ctx.key;
  const low = opts.low ?? 62;
  const high = opts.high ?? 79;
  const scale = opts.scale ?? key.scale;
  const pool: number[] = [];
  for (let m = low; m <= high; m++) if (scaleHas(key, scale, m)) pool.push(m);
  const out: MelodyNote[] = [];
  let prev = nearestIn(pool, 67);
  const total = chords.length;
  chords.forEach((chord, ci) => {
    const pcs = new Set(render({ ...chord.ref, inversion: 0 }).midis.map(pc));
    const chordPool = [...pcs].flatMap((p) => range(low, high).filter((m) => pc(m) === p));
    for (let m = 0; m < per; m += ctx.beats) {
      const cells = onsets(measureCells(rhythm, ci + m / ctx.beats, ctx.c.subdivision, Math.min(ctx.beats, per - m)));
      const lastMeasure = ci === total - 1 && m + ctx.beats >= per;
      // Contour: rise through the first half, fall through the second.
      const progress = (ci + m / per) / Math.max(1, total);
      const goal = low + (high - low) * (progress < 0.5 ? 0.35 + progress : 1.35 - progress) * 0.8;
      cells.forEach((cell, k) => {
        const strong = Math.abs(cell.offset % 2) < 1e-9;
        let midi: number;
        if (lastMeasure && k === cells.length - 1) midi = nearestIn(range(low, high).filter((x) => pc(x) === key.tonic), prev);
        else if (strong || opts.chordTonesOnly) {
          const candidates = chordPool.filter((x) => Math.abs(x - prev) <= 7 && x !== prev);
          midi = candidates.length ? candidates.reduce((a, b2) => (score(b2) < score(a) ? b2 : a)) : nearestIn(chordPool, prev);
        } else {
          const i = pool.indexOf(nearestIn(pool, prev));
          const dir = prev < goal ? 1 : -1;
          const step = ctx.rng.next() < 0.75 ? dir : -dir;
          midi = pool[Math.max(0, Math.min(pool.length - 1, i + step))];
        }
        out.push({ midi, beat: start + ci * per + m + cell.offset, duration: cell.duration, label: nameIn(key, midi) });
        prev = midi;
      });
    }
    function score(x: number) {
      return Math.abs(x - prev) + Math.abs(x - goalNow()) / 3 + (ctx.rng.next() * 2);
    }
    function goalNow() {
      const progress = ci / Math.max(1, total);
      return low + (high - low) * (progress < 0.5 ? 0.35 + progress : 1.35 - progress) * 0.8;
    }
  });
  if (opts.approach) applyApproach(out, key, ctx.beats);
  if (opts.chromaticPassing) applyChromaticPassing(out, key);
  return out;
}

const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const nearestIn = (pool: readonly number[], target: number) => pool.reduce((a, b) => (Math.abs(b - target) < Math.abs(a - target) ? b : a), pool[0] ?? target);

export function scaleHas(key: Key, kind: ScaleKind, midi: number): boolean {
  const steps = kind === key.scale ? key.names.map((n) => pc(({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 } as const)[n.letter] + n.alter)) : null;
  if (steps) return steps.includes(pc(midi));
  return range(0, 11).some((s) => pc(degreeMidi(key, key.tonic, s, kind)) === pc(midi));
}

/** Notes before a strong beat become a half step below (or a scale step above) the target. */
export function applyApproach(notes: MelodyNote[], key: Key, beatsPerMeasure = 4) {
  for (let i = 1; i < notes.length; i++) {
    const strong = Math.abs((notes[i].beat % beatsPerMeasure) % 2) < 1e-9;
    if (!strong || notes[i - 1].duration > 1) continue;
    const t = notes[i].midi;
    const from = i % 2 === 0 ? t - 1 : t + 1;
    notes[i - 1] = { ...notes[i - 1], midi: from, label: nameIn(key, from) };
  }
}

/** Fill whole steps between quarter notes with a chromatic passing eighth. */
export function applyChromaticPassing(notes: MelodyNote[], key: Key) {
  for (let i = notes.length - 2; i >= 0; i--) {
    const a = notes[i];
    const b = notes[i + 1];
    if (Math.abs(b.midi - a.midi) !== 2 || a.duration < 1 || Math.abs(a.beat + a.duration - b.beat) > 1e-9) continue;
    const mid = (a.midi + b.midi) / 2;
    const half = a.duration / 2;
    notes.splice(i, 1, { ...a, duration: half }, { midi: mid, beat: a.beat + half, duration: half, label: nameIn(key, mid) });
  }
}

// ---- Motif-based phrases (scale-degree space) -------------------------------------------

export interface PhraseOptions {
  /** Number of notes. */
  length: number;
  /** Allowed moves in scale steps (absolute). */
  moves: number[];
  shape: "free" | "repeat" | "vary" | "qa";
  /** Degree index bounds (0 = tonic). */
  low: number;
  high: number;
  /** Notes per motif. */
  motif: number;
}

/**
 * A phrase in scale-degree indices. "free" walks with an arch contour; "repeat" states a
 * motif and sequences it; "vary" alters it (inversion, changed ending); "qa" is a question
 * ending away from home and an answer that starts the same and ends on the tonic.
 */
export function phrase(rng: SeededRandom, o: PhraseOptions): number[] {
  const clamp = (d: number) => Math.max(o.low, Math.min(o.high, d));
  const walk = (from: number, n: number, rising: boolean) => {
    const out: number[] = [];
    let d = from;
    for (let i = 0; i < n; i++) {
      const size = o.moves[rng.int(o.moves.length)];
      const dir = rng.next() < 0.7 ? (rising ? 1 : -1) : rising ? -1 : 1;
      let next = clamp(d + dir * size);
      if (next === d) next = clamp(d - dir * size);
      out.push(next);
      d = next;
    }
    return out;
  };
  const cadence = (from: number, n: number) => {
    // Approach the tonic stepwise at the end.
    const out: number[] = [];
    for (let i = n - 1; i >= 0; i--) out.push(i === 0 ? 0 : clamp(Math.sign(from || 1) * Math.min(Math.abs(from), i)));
    return out;
  };
  if (o.shape === "free") {
    const half = Math.ceil(o.length / 2);
    const up = [0, ...walk(0, half - 1, true)];
    const downPart = walk(up[up.length - 1], o.length - half - 2, false);
    return [...up, ...downPart, ...cadence(downPart[downPart.length - 1] ?? up[up.length - 1], 2)].slice(0, o.length);
  }
  const motif = [0, ...walk(0, o.motif - 1, true)].map((d) => clamp(d + (o.shape === "qa" ? 0 : 0)));
  if (o.shape === "repeat") {
    const out: number[] = [];
    let shift = 0;
    while (out.length < o.length - o.motif) {
      out.push(...motif.map((d) => clamp(d + shift)));
      shift += 1;
    }
    return [...out, ...cadence(out[out.length - 1], o.length - out.length)].slice(0, o.length);
  }
  if (o.shape === "vary") {
    const inverted = motif.map((d) => clamp(2 * motif[0] - d + 4));
    const changedEnd = [...motif.slice(0, -1), clamp(motif[motif.length - 1] + 2)];
    const parts = [motif, changedEnd, inverted];
    const out: number[] = [];
    let k = 0;
    while (out.length < o.length - o.motif) out.push(...parts[k++ % parts.length]);
    return [...out, ...cadence(out[out.length - 1], o.length - out.length)].slice(0, o.length);
  }
  // Question and answer.
  const half = Math.floor(o.length / 2);
  const q = [...motif, ...walk(motif[motif.length - 1], Math.max(0, half - motif.length - 1), true)];
  q.push(rng.next() < 0.5 ? 4 : 1); // ends on 5̂ or 2̂: unresolved
  const a = [...motif, ...walk(motif[motif.length - 1], Math.max(0, o.length - half - motif.length - 2), false)];
  a.push(...cadence(a[a.length - 1], 2));
  return [...q.slice(0, half), ...a].slice(0, o.length).map(clamp);
}

/** Rhythm for melody exercises by complexity. */
export function melodyRhythm(complexity: FundamentalsConfig["melodyComplexity"], subdivision: FundamentalsSubdivision): string {
  if (complexity === "complex") return "syncopated";
  if (complexity === "moderate") return "quarterEighth";
  return subdivision === "half" ? "half" : "quarter";
}

/** Voice the chord in LH register near the previous LH chord. */
export const lhChord = (chord: KeyChord, prev: number[] | null, inversion?: number) =>
  closest(chord.ref, prev, { low: 43, high: 62, inversion });

export { inversionOf, place };
