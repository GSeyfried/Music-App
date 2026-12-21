// Chord voicings for generated exercises: placed inversions, closest-voicing
// search with common-tone preservation, practical split-hand / shell /
// rootless voicings, and hand-span checks. Pure.

import type { ChordRef } from "../../library/types";
import { render } from "./theory";

export interface Voiced {
  ref: ChordRef;
  midis: number[];
  /** Spelled names aligned with `midis` (from the chord's own spelling). */
  names: string[];
}

/** One-hand comfortable span (semitones): a ninth. */
export const HAND_SPAN = 14;

export const span = (midis: readonly number[]) => (midis.length ? Math.max(...midis) - Math.min(...midis) : 0);

function tonesOf(ref: ChordRef) {
  const r = render(ref, 4);
  return r.tones.map((t) => ({ midi: t.midi, name: t.label.replace(/-?\d+$/, ""), degree: t.degree }));
}

const nameFor = (ref: ChordRef) => {
  const tones = tonesOf({ ...ref, inversion: 0 });
  return (midi: number) => tones.find((t) => (((t.midi - midi) % 12) + 12) % 12 === 0)?.name ?? "";
};

/** The chord's close-position voicing with its lowest note nearest `bass` (inversion respected). */
export function place(ref: ChordRef, bass: number): Voiced {
  const tones = tonesOf(ref);
  const low = tones[0].midi;
  const shift = Math.round((bass - low) / 12) * 12;
  const midis = tones.map((t) => t.midi + shift);
  return { ref, midis, names: tones.map((t) => t.name) };
}

/** Pitch classes of a chord. */
export const pitchClasses = (ref: ChordRef) => new Set(tonesOf(ref).map((t) => t.midi % 12));

export interface ClosestOptions {
  low?: number;
  high?: number;
  /** Keep this inversion (prescribed); otherwise any. */
  inversion?: number;
  /** Prefer the top voice to move this way. */
  top?: "up" | "down";
  /** Exclude this exact voicing (alternate voicings). */
  avoid?: readonly number[];
}

/**
 * The voicing of `ref` nearest `previous`: close-position candidates in every inversion
 * (or the prescribed one) and octave inside [low, high], scored by total voice motion
 * with common tones held in place rewarded.
 */
export function closest(ref: ChordRef, previous: readonly number[] | null, opts: ClosestOptions = {}): Voiced {
  const low = opts.low ?? 53;
  const high = opts.high ?? 81;
  const count = tonesOf({ ...ref, inversion: 0 }).length;
  const name = nameFor(ref);
  const candidates: number[][] = [];
  for (let inv = 0; inv < count; inv++) {
    if (opts.inversion !== undefined && inv !== opts.inversion) continue;
    const base = tonesOf({ ...ref, inversion: inv }).map((t) => t.midi);
    for (let shift = -36; shift <= 36; shift += 12) {
      const midis = base.map((m) => m + shift);
      if (midis[0] >= low && midis[midis.length - 1] <= high) candidates.push(midis);
    }
  }
  if (!candidates.length) {
    const fallback = place({ ...ref, inversion: opts.inversion ?? 0 }, Math.round((low + high) / 2) - 6);
    return fallback;
  }
  const center = (low + high) / 2;
  const avoid = opts.avoid ? opts.avoid.join(",") : null;
  const cost = (c: number[]) => {
    let score = 0;
    if (previous?.length) {
      const prev = [...previous].sort((a, b) => a - b);
      // Pair voices in order when sizes match; otherwise nearest-note distance both ways.
      if (prev.length === c.length) score += c.reduce((s, m, i) => s + Math.abs(m - prev[i]), 0);
      else score += c.reduce((s, m) => s + Math.min(...prev.map((p) => Math.abs(p - m))), 0) + prev.reduce((s, p) => s + Math.min(...c.map((m) => Math.abs(p - m))), 0) / 2;
      score -= 2 * c.filter((m) => prev.includes(m)).length;
      if (opts.top) {
        const d = c[c.length - 1] - prev[prev.length - 1];
        if ((opts.top === "up" && d <= 0) || (opts.top === "down" && d >= 0)) score += 30;
      }
    } else score += Math.abs((c[0] + c[c.length - 1]) / 2 - center) / 4;
    if (avoid && c.join(",") === avoid) score += 1000;
    return score;
  };
  const best = candidates.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  return { ref: { ...ref, inversion: inversionOf(ref, best) }, midis: best, names: best.map(name) };
}

/** Which inversion a voicing is in (index of its bass among the root-position tones). */
export function inversionOf(ref: ChordRef, midis: readonly number[]): number {
  const tones = tonesOf({ ...ref, inversion: 0 });
  const bass = Math.min(...midis) % 12;
  const i = tones.findIndex((t) => t.midi % 12 === bass);
  return Math.max(0, i);
}

export interface SplitVoicing {
  left: number[];
  right: number[];
  leftNames: string[];
  rightNames: string[];
}

export type SplitStyle = "root" | "rootFifth" | "shell" | "rootless" | "noFifth" | "full";

/**
 * Two-hand voicing: LH bass (root, root+5th or root+7th) in C2–G3, RH upper structure
 * in roughly E3–C6. Ninth chords never put five notes in one hand: the RH takes at most
 * four within a ninth. `previousRight` keeps the RH moving smoothly.
 */
export function split(ref: ChordRef, style: SplitStyle = "root", previousRight: readonly number[] | null = null, bassOverride?: number): SplitVoicing {
  const tones = tonesOf({ ...ref, inversion: 0 });
  const name = nameFor(ref);
  const rootPc = tones[0].midi % 12;
  const bassPc = bassOverride ?? tonesOf(ref)[0].midi % 12;
  let bass = 36 + ((bassPc - 36) % 12 + 12) % 12;
  if (bass < 40) bass += 12;
  const deg = (d: string) => tones.find((t) => t.degree.replace(/^[b#]+/, "") === d);
  const seventh = deg("7");
  const fifth = deg("5");
  const left = [bass];
  if (style === "rootFifth" && fifth) left.push(bass + (((fifth.midi - rootPc) % 12) + 12) % 12);
  if (style === "shell" && seventh) left.push(bass + (((seventh.midi - rootPc) % 12) + 12) % 12);
  let upper = tones.filter((t) => t.degree !== "1");
  if (style === "full" || style === "root" || style === "rootFifth") upper = tones.length > 3 ? tones.filter((t) => t.degree !== "1") : tones;
  if (style === "noFifth" || (tones.length >= 5 && style !== "rootless")) upper = upper.filter((t) => t.degree.replace(/^[b#]+/, "") !== "5");
  if (style === "shell") upper = tones.filter((t) => /^(b?3|4)$/.test(t.degree) || (!seventh && t.degree === "5"));
  if (style === "rootless") upper = tones.filter((t) => t.degree !== "1").slice(0, 4);
  if (upper.length > 4) upper = upper.filter((t) => t.degree.replace(/^[b#]+/, "") !== "5").slice(0, 4);
  const pcs = upper.map((t) => t.midi % 12);
  // Close stack of the upper pitch classes, choosing the rotation/octave nearest the previous RH.
  const candidates: number[][] = [];
  for (let rot = 0; rot < pcs.length; rot++) {
    const order = [...pcs.slice(rot), ...pcs.slice(0, rot)];
    for (let start = 52; start <= 72; start++) {
      if (start % 12 !== order[0]) continue;
      const stack = [start];
      for (const p of order.slice(1)) {
        let m = stack[stack.length - 1] + 1;
        while (m % 12 !== p) m++;
        stack.push(m);
      }
      if (span(stack) <= HAND_SPAN && stack[0] > Math.max(...left) && stack[stack.length - 1] <= 84) candidates.push(stack);
    }
  }
  const center = 64;
  const cost = (c: number[]) => {
    if (previousRight?.length) {
      const prev = [...previousRight].sort((a, b) => a - b);
      return c.reduce((s, m) => s + Math.min(...prev.map((p) => Math.abs(p - m))), 0) - 2 * c.filter((m) => prev.includes(m)).length;
    }
    return Math.abs((c[0] + c[c.length - 1]) / 2 - center);
  };
  const right = candidates.length ? candidates.reduce((a, b) => (cost(b) < cost(a) ? b : a)) : upper.map((t) => t.midi);
  return { left, right, leftNames: left.map(name), rightNames: right.map(name) };
}

/** The same voicing an octave lower for the left hand when it fits. */
export const down = (midis: readonly number[], semis = 12) => midis.map((m) => m - semis);
