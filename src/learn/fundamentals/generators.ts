// One generator per exercise family. Each composes parts.ts / theory.ts /
// voicing.ts / rhythm.ts into a SongBuilder; no generator holds MIDI lists.

import { formatName, scaleTonicName, spellAbove, spelledInterval, withOctave } from "../../music/spelling";
import { SCALE_INTERVALS, SCALE_LABELS } from "../../practice/scales";
import type { ScaleKind } from "../../practice/types";
import type { Hand } from "../song";
import { SongBuilder } from "./builders";
import { arpeggioFingering, scaleFingering } from "./fingering";
import { learnContent } from "./learnContent";
import { applyChromaticPassing, cellsFor, LH, lhChord, melodyOver, melodyRhythm, phrase, realize, rhVoicing, type Ctx } from "./parts";
import { SeededRandom } from "./random";
import { measureCells, onsets, subdivisionBeats } from "./rhythm";
import { meterDefinition } from "./meter";
import {
  chordRoot,
  diatonicChord,
  degreeMidi,
  intervalInfo,
  intervalLabel,
  keyName,
  makeKey,
  nameIn,
  parseNumeral,
  pc,
  render,
  scaleTones,
  spellIn,
  stackedIntervals,
  symbolOf,
  transposeKey,
  numeralFor,
  type Key,
  type KeyChord,
} from "./theory";
import type {
  ArpeggioSpec,
  ChordSetSpec,
  CreativeSpec,
  DiatonicSpec,
  DyadSpec,
  FundamentalsConfig,
  FundamentalsDefinition,
  GeneratedFundamental,
  IndependenceSpec,
  IntervalSpec,
  MelodySpec,
  ProgressionSpec,
  RhythmSpec,
  ScaleSpec,
  TendencySpec,
} from "./types";
import { closest, place, split } from "./voicing";

const rhBase = (key: Key) => 60 + key.tonic - (key.tonic > 7 ? 12 : 0);
const baseFor = (key: Key, hand: Hand) => rhBase(key) - (hand === "left" ? 12 : 0);
const bars = (beat: number, bar: number) => Math.ceil(beat / bar - 1e-9) * bar;

function numeralsIn(key: Key, numerals: readonly string[]): KeyChord[] {
  return numerals.map((n) => parseNumeral(n, key));
}

/** Repeat a list until it reaches `count` items. */
const cycle = <T>(items: readonly T[], count: number) => Array.from({ length: Math.max(count, 1) }, (_, i) => items[i % items.length]);

/** Repeat whole progressions to approximately fill the target length. */
function fillProgression(chords: readonly KeyChord[], measures: number, perChordBars: number): KeyChord[] {
  const reps = Math.max(1, Math.round(measures / (chords.length * perChordBars)));
  return Array.from({ length: reps }, () => chords).flat();
}

// ---- Intervals ---------------------------------------------------------------------------

/** Letter distance for an interval size (tritone written as an augmented 4th). */
const LETTERS_FOR = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7];

function intervalPair(key: Key, root: number, semis: number): { low: number; high: number; names: [string, string]; short: string; name: string } {
  const lo = withOctave(spellIn(key, root), root);
  const hi = spellAbove(lo, LETTERS_FOR[semis], semis);
  const info = intervalInfo(semis);
  const written = semis === 12 ? null : spelledInterval(lo, hi);
  return { low: root, high: root + semis, names: [formatName(lo), formatName(hi)], short: written?.short ?? info.short, name: info.name };
}

function intervals(ctx: Ctx, spec: IntervalSpec) {
  const { c, key, rng, b } = ctx;
  const hand: Hand = c.hands === "left" ? "left" : "right";
  const base = baseFor(key, hand);
  const style = spec.style === "config" ? c.direction : spec.style;
  const roots = spec.roots === "byDifficulty" ? (["fixed", "scale", "progressive", "random"] as const)[c.difficulty - 1] : spec.roots;
  const perBar = c.difficulty >= 2 ? 2 : 1;
  const count = ctx.measures * perBar;
  const span = ctx.beats / perBar;
  const sizes = spec.semitones.length ? spec.semitones : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const allowed = c.allowedDegrees.length ? c.allowedDegrees : [1, 2, 3, 4, 5, 6, 7];
  for (let i = 0; i < count; i++) {
    const beat = i * span;
    let low: number;
    let high: number;
    let names: [string, string];
    let short: string;
    let full: string;
    if (spec.diatonic) {
      const n = SCALE_INTERVALS[key.parent].length;
      const steps = spec.diatonic.steps[i % spec.diatonic.steps.length];
      const d = c.ordering === "random" ? allowed[rng.int(allowed.length)] - 1 : (allowed[i % allowed.length] - 1) % n;
      low = degreeMidi(key, base, d, key.parent);
      high = degreeMidi(key, base, d + steps, key.parent);
      names = [nameIn(key, low), nameIn(key, high)];
      ({ short, name: full } = intervalLabel(key, low, high));
    } else {
      const semis = c.ordering === "random" || roots === "random" ? sizes[rng.int(sizes.length)] : sizes[i % sizes.length];
      const randomRoot = roots === "random" || (roots === "progressive" && i >= count / 2);
      const root = roots === "fixed" || (roots === "progressive" && !randomRoot)
        ? base
        : roots === "scale"
          ? degreeMidi(key, base, i % 7, key.parent)
          : base - 5 + rng.int(12);
      ({ low, high, names, short, name: full } = intervalPair(key, root, semis));
    }
    const dir = style === "both" ? (i % 2 === 0 ? "up" : "down") : style;
    const shown = short;
    const nm = { name: full };
    if (dir === "harmonic") b.chord([low, high], beat, span, hand, spec.recall ? [names[0], ""] : names);
    else {
      const [first, second] = dir === "down" ? [high, low] : [low, high];
      const [n1, n2] = dir === "down" ? [names[1], names[0]] : names;
      b.add({ midi: first, beat, duration: span / 2, hand, label: n1 });
      b.add({ midi: second, beat: beat + span / 2, duration: span / 2, hand, label: spec.recall ? undefined : n2 });
    }
    b.label(beat, span, spec.recall ? `${shown} ${dir === "down" ? "below" : "above"} ${dir === "down" ? names[1] : names[0]}` : shown, nm.name);
  }
  accompany(ctx, 0, ctx.measures);
}

// ---- Scales -----------------------------------------------------------------------------

function patternIndices(pattern: ScaleSpec["pattern"], top: number, direction: FundamentalsConfig["direction"]): number[] {
  const up = (() => {
    switch (pattern) {
      case "thirds": return Array.from({ length: top - 1 }, (_, i) => [i, i + 2]).flat();
      case "sixths": return Array.from({ length: Math.max(1, top - 4) }, (_, i) => [i, i + 5]).flat();
      case "seq3": return Array.from({ length: top - 1 }, (_, i) => [i, i + 1, i + 2]).flat();
      case "seq4":
      case "seqReturn": return Array.from({ length: top - 2 }, (_, i) => [i, i + 1, i + 2, i + 3]).flat();
      default: return Array.from({ length: top + 1 }, (_, i) => i);
    }
  })();
  const mirror = up.map((i) => top - i);
  if (pattern === "seqReturn") return [...up, ...Array.from({ length: top + 1 }, (_, i) => top - i).slice(1)];
  if (direction === "up") return [...up, ...(up[up.length - 1] === top ? [] : [top])];
  if (direction === "down") return [...mirror, ...(mirror[mirror.length - 1] === 0 ? [] : [0])];
  const tail = pattern === "straight" ? mirror.slice(1) : mirror;
  return [...up, ...tail, ...(tail[tail.length - 1] === 0 ? [] : [0])];
}

function scales(ctx: Ctx, spec: ScaleSpec) {
  const { c, key, b, rng } = ctx;
  const octaves = spec.octaves ?? c.octaves;
  const runs: { key: Key; kind: ScaleKind }[] = (() => {
    switch (spec.compare) {
      case "relative": return key.mode === "major"
        ? [{ key, kind: "major" as ScaleKind }, { key: makeKey(key.tonic + 9, "naturalMinor"), kind: "naturalMinor" as ScaleKind }]
        : [{ key: makeKey(key.tonic + 3, "major"), kind: "major" as ScaleKind }, { key, kind: "naturalMinor" as ScaleKind }];
      case "parallel": return [{ key: makeKey(key.tonic, "major"), kind: "major" }, { key: makeKey(key.tonic, "naturalMinor"), kind: "naturalMinor" }];
      case "naturalHarmonic": return [{ key: makeKey(key.tonic, "naturalMinor"), kind: "naturalMinor" }, { key: makeKey(key.tonic, "harmonicMinor"), kind: "harmonicMinor" }];
      case "pentatonicBlues": return (["majorPentatonic", "minorPentatonic", "blues"] as ScaleKind[]).map((kind) => ({ key: makeKey(key.tonic, kind), kind }));
      default: return [{ key, kind: key.scale }];
    }
  })();
  const motion = spec.motion === "config" ? (c.hands === "both" ? "parallel" : "single") : spec.motion;
  const step = Math.min(1, subdivisionBeats(c.subdivision === "swing" ? "eighth" : c.subdivision));
  let beat = 0;
  const writeRun = (k: Key, kind: ScaleKind, hand: Hand, indices: number[], at: number, mirrorFrom?: number, labelRun = true) => {
    const n = SCALE_INTERVALS[kind].length;
    const base = baseFor(k, hand);
    const tones = scaleTones(k, base - 24, kind, 6, true);
    const zero = tones.findIndex((t) => t.midi === base);
    // Fingering: straight runs of one or two octaves with a table entry. A contrary-motion LH
    // descends from the tonic, so it reads its ascending fingering backwards from the top.
    const fing = c.fingerings && spec.pattern === "straight" && octaves <= 2 ? scaleFingering(k, kind, hand, octaves) : null;
    const top = n * octaves;
    indices.forEach((idx, i) => {
      const t = tones[zero + (mirrorFrom !== undefined ? -idx : idx)];
      if (!t) return;
      const descending = i > 0 && idx < indices[i - 1];
      const finger = !fing ? null : mirrorFrom !== undefined ? fing.up[top - idx] : descending && fing.down ? fing.down[top - idx] : fing.up[idx];
      const swingOffset = c.subdivision === "swing" ? (i % 2 ? 2 / 3 : 0) + Math.floor(i / 2) - i * step : 0;
      const dur = c.subdivision === "swing" ? (i % 2 ? 1 / 3 : 2 / 3) : step;
      b.add({ midi: t.midi, beat: at + i * step + swingOffset, duration: i === indices.length - 1 ? Math.max(dur, bars(at + (i + 1) * step, ctx.beats) - (at + i * step)) : dur, hand, label: finger ? `${t.name} ${finger}` : t.name });
    });
    if (labelRun) b.label(at, Math.max(step * indices.length, ctx.beats), `${formatName(k.tonicName)} ${SCALE_LABELS[kind].toLowerCase()}`, n === 7 ? "" : `${n} notes`);
    return at + indices.length * step;
  };
  const one = () => {
    for (const run of runs) {
      const n = SCALE_INTERVALS[run.kind].length;
      const indices = patternIndices(spec.pattern, n * octaves, spec.pattern === "seqReturn" ? "up" : c.direction);
      b.mark(beat, SCALE_LABELS[run.kind]);
      if (motion === "separate") {
        beat = bars(writeRun(run.key, run.kind, "right", indices, beat), ctx.beats);
        beat = bars(writeRun(run.key, run.kind, "left", indices, beat, undefined, false), ctx.beats);
      } else if (motion === "parallel") {
        writeRun(run.key, run.kind, "left", indices, beat, undefined, false);
        beat = bars(writeRun(run.key, run.kind, "right", indices, beat), ctx.beats);
      } else if (motion === "contrary") {
        writeRun(run.key, run.kind, "left", indices, beat, 0, false);
        beat = bars(writeRun(run.key, run.kind, "right", indices, beat), ctx.beats);
      } else beat = bars(writeRun(run.key, run.kind, c.hands === "left" ? "left" : "right", indices, beat), ctx.beats);
    }
  };
  if (spec.pattern === "randomDegree") {
    const hand: Hand = c.hands === "left" ? "left" : "right";
    const tones = scaleTones(key, baseFor(key, hand), key.scale, 1, true);
    const allowed = c.allowedDegrees.filter((d) => d <= tones.length - 1);
    const pool = allowed.length ? allowed : [1, 2, 3, 4, 5];
    for (let i = 0; i < ctx.measures * 2; i++) {
      const d = pool[rng.int(pool.length)];
      const t = tones[d - 1];
      b.add({ midi: t.midi, beat: i * 2, duration: 2, hand, label: c.difficulty >= 3 ? undefined : t.name });
      b.label(i * 2, 2, `${d}̂`, `degree ${d}`);
    }
    return;
  }
  // Repeat the set of runs to fill the requested length.
  while (beat < ctx.measures * ctx.beats - 1e-9) {
    const before = beat;
    one();
    if (beat === before) break;
  }
}

// ---- Chords ----------------------------------------------------------------------------

function chordSet(ctx: Ctx, spec: ChordSetSpec) {
  const { c, key, rng, b } = ctx;
  const qualities = (spec.qualities === "config" ? c.chordQualities : spec.qualities).filter((q) => !!render0(q));
  const quals = qualities.length ? qualities : ["major"];
  const allowed = c.allowedDegrees.length ? c.allowedDegrees : [1, 2, 3, 4, 5, 6, 7];
  const random = spec.order === "random" || c.ordering === "random";
  const perChord = spec.texture === "buildUp" ? 2 : 1;
  const count = Math.max(1, Math.floor(ctx.measures / perChord));
  // Diatonic roots take the key's own chord on that degree (iii is minor, vii° diminished),
  // as a triad or seventh to match the requested qualities' size.
  let diatonicDegree = -1;
  const rootName = (i: number) => {
    diatonicDegree = -1;
    if (spec.roots === "fixed") return chordRoot(key.tonicName, key.fifths < 0);
    if (spec.roots === "diatonic") {
      const d = random ? allowed[rng.int(allowed.length)] : allowed[Math.floor(i / (spec.perRoot ?? 1)) % allowed.length];
      diatonicDegree = (d - 1) % 7;
      return chordRoot(key.parentNames[diatonicDegree], key.fifths < 0);
    }
    const p = random ? rng.int(12) : (key.tonic + 7 * Math.floor(i / (spec.perRoot ?? 1))) % 12;
    return chordRoot(scaleTonicName(p, "major"), [5, 10, 3, 8, 1].includes(p));
  };
  const items: { root: string; quality: string; inversion: number; octave: number; dir?: 1 | -1 }[] = [];
  for (let i = 0; items.length < count; i++) {
    let quality = random && spec.order !== "alternate" ? quals[rng.int(quals.length)] : quals[i % quals.length];
    let root = rootName(spec.order === "alternate" ? Math.floor(i / quals.length) : i);
    if (diatonicDegree >= 0 && /^(major|minor|diminished|augmented|major-7|minor-7|dominant-7|half-diminished-7|diminished-7)$/.test(quality)) {
      const own = (() => {
        try {
          return diatonicChord(key, diatonicDegree, render0(quality)!.midis.length >= 4 ? 4 : 3).ref;
        } catch {
          return null;
        }
      })();
      if (own) {
        quality = own.definitionId;
        root = own.root;
      }
    }
    const size = render0(quality)!.midis.length;
    const all = Array.from({ length: size }, (_, k) => k);
    const inv = (spec.inversions === "config" ? c.allowedInversions : Array.isArray(spec.inversions) ? spec.inversions : spec.inversions === "random" ? (c.allowedInversions.length > 1 ? c.allowedInversions : all) : [0]).filter((x) => x < size);
    if (spec.inversions === "cycle" || spec.inversions === "cycleOctaves") {
      const octs = spec.inversions === "cycleOctaves" ? Math.max(2, c.octaves) : 1;
      const upSeq: { inversion: number; octave: number }[] = [];
      for (let o = 0; o < octs; o++) for (let k = 0; k < size; k++) upSeq.push({ inversion: k, octave: o });
      upSeq.push({ inversion: 0, octave: octs });
      const seq = [...upSeq.map((x, k) => ({ ...x, dir: k === 0 ? undefined : (1 as const) })), ...upSeq.slice(0, -1).reverse().map((x) => ({ ...x, dir: -1 as const }))];
      for (const s of seq) items.push({ root, quality, ...s });
      if (spec.inversions === "cycle" || items.length >= count) continue;
    } else {
      const choice = spec.inversions === "random" || (random && inv.length > 1) ? inv[rng.int(inv.length)] ?? 0 : inv[i % Math.max(1, inv.length)] ?? 0;
      items.push({ root, quality, inversion: spec.inversions === "closest" ? 0 : choice, octave: 0 });
    }
    if (spec.resolve && /sus/.test(quality)) {
      // Resolve to the key's own triad on that root when it is a scale degree.
      const deg = key.parentNames.findIndex((n) => chordRoot(n, key.fifths < 0) === root);
      let to = key.mode === "minor" ? "minor" : "major";
      if (deg >= 0) {
        try {
          to = diatonicChord(key, deg, 3).ref.definitionId;
        } catch {
          /* keep */
        }
      }
      items.push({ root, quality: to, inversion: 0, octave: 0 });
    }
  }
  let prev: number[] | null = null;
  const hand: Hand = c.hands === "left" ? "left" : "right";
  items.slice(0, Math.max(count, items.length > count && (spec.inversions === "cycle" || spec.inversions === "cycleOctaves") ? items.length : count)).forEach((it, i) => {
    const ref = { root: it.root, definitionId: it.quality, inversion: it.inversion };
    const beat = i * perChord * ctx.beats;
    const center = (hand === "left" ? 48 : 60) + it.octave * 12;
    // Inversion cycles climb (and come back down) strictly: each bass note is the next one above (below) the last.
    const bottom = render(ref).midis[0];
    const target = it.dir && prev ? (it.dir > 0 ? prev[0] + (pc(bottom - prev[0]) || 12) : prev[0] - (pc(prev[0] - bottom) || 12)) : center + pc(bottom - center);
    const v = spec.inversions === "closest" ? closest(ref, prev, hand === "left" ? { low: 41, high: 64 } : { low: 55, high: 81 }) : place(ref, target);
    const symbol = symbolOf(v.ref);
    const names = spec.symbolsOnly ? v.midis.map(() => "") : v.names;
    const dur = perChord * ctx.beats;
    if (spec.split && spec.split !== "none") {
      const s = split(v.ref, spec.split === "shell" ? "shell" : spec.split === "rootless" ? "rootless" : spec.split === "noFifth" ? "noFifth" : "root", prev);
      b.chord(s.left, beat, dur, "left", spec.symbolsOnly ? [] : s.leftNames);
      b.chord(s.right, beat, dur, "right", spec.symbolsOnly ? [] : s.rightNames);
      prev = s.right;
    } else if (spec.texture === "buildUp") {
      v.midis.forEach((m, k) => b.add({ midi: m, beat: beat + Math.min(k, ctx.beats - 0.5), duration: ctx.beats - Math.min(k, ctx.beats - 0.5), hand, label: names[k] }));
      b.chord(v.midis, beat + ctx.beats, ctx.beats, hand, names);
      if (c.hands === "both") b.chord(v.midis.map((m) => m - 12), beat + ctx.beats, ctx.beats, "left", names);
      prev = v.midis;
    } else if (spec.texture === "broken") {
      const order = [...v.midis.keys(), ...[...v.midis.keys()].reverse().slice(1, -1)];
      cellsFor(c.subdivision === "whole" || c.subdivision === "half" ? "quarter" : c.subdivision, dur).forEach((cell, k) => b.add({ midi: v.midis[order[k % order.length]], beat: beat + cell.offset, duration: cell.duration, hand, label: names[order[k % order.length]] }));
      prev = v.midis;
    } else {
      const strikes = c.difficulty >= 3 ? 2 : 1;
      for (let s = 0; s < strikes; s++) {
        b.chord(v.midis, beat + (s * dur) / strikes, dur / strikes, hand, names);
        if (c.hands === "both") b.chord(v.midis.map((m) => m - 12), beat + (s * dur) / strikes, dur / strikes, "left", names);
      }
      prev = v.midis;
    }
    const degree = key.parentNames.findIndex((n) => chordRoot(n, key.fifths < 0) === it.root);
    const numeral = spec.roots === "diatonic" && degree >= 0 ? (() => {
      try {
        return numeralFor(degree, it.quality, v.ref.inversion);
      } catch {
        return null;
      }
    })() : null;
    const cycling = spec.inversions === "cycle" || spec.inversions === "cycleOctaves";
    const inversionName = ["root position", "1st inversion", "2nd inversion", "3rd inversion"][v.ref.inversion] ?? "";
    b.label(beat, dur, symbol, spec.symbolsOnly ? "" : numeral ?? (cycling ? inversionName : stackedIntervals(it.quality)));
  });
}

function render0(quality: string, root = "C") {
  try {
    return render({ root, definitionId: quality, inversion: 0 });
  } catch {
    return null;
  }
}

// ---- Diatonic sets & progressions -----------------------------------------------------

function diatonic(ctx: Ctx, spec: DiatonicSpec) {
  const { c, key, rng } = ctx;
  const size = spec.sevenths ? 4 : 3;
  const sets: { key: Key; system: ScaleKind; label: string }[] =
    spec.compare === "relative"
      ? key.mode === "major"
        ? [{ key, system: "major", label: keyName(key) }, { key: makeKey(key.tonic + 9, "naturalMinor"), system: "naturalMinor", label: keyName(makeKey(key.tonic + 9, "naturalMinor")) }]
        : [{ key: makeKey(key.tonic + 3, "major"), system: "major", label: keyName(makeKey(key.tonic + 3, "major")) }, { key, system: "naturalMinor", label: keyName(key) }]
      : spec.compare === "naturalHarmonic"
        ? [{ key: makeKey(key.tonic, "naturalMinor"), system: "naturalMinor", label: "Natural minor" }, { key: makeKey(key.tonic, "harmonicMinor"), system: "harmonicMinor", label: "Harmonic minor" }]
        : [{ key, system: key.parent, label: keyName(key) }];
  let beat = 0;
  const per = c.difficulty >= 3 ? Math.min(2, ctx.beats) : ctx.beats;
  for (const set of sets) {
    const degrees = spec.order === "subset" ? (spec.degrees ?? [1, 4, 5]).map((d) => d - 1) : [0, 1, 2, 3, 4, 5, 6];
    let order = spec.order === "down" ? [7, ...[...degrees].reverse()].map((d) => d % 7) : spec.order === "upDown" ? [...degrees, 7, ...[...degrees].reverse()].map((d) => d % 7) : spec.order === "random" || c.ordering === "random" ? rng.shuffle(degrees) : spec.order === "subset" ? degrees : [...degrees, 0];
    if (spec.order === "subset") order = cycle(order, Math.max(order.length, Math.round(ctx.measures / sets.length)));
    const chords = order.map((d) => diatonicChord(set.key, d, size, set.system));
    b_mark(ctx, beat, set.label);
    if (spec.scaleFirst) beat = bars(scaleRunAt(ctx, set.key, set.system, beat), ctx.beats);
    beat = realize(ctx, chords, beat, { texture: c.texture, voicing: c.voicing === "prescribed" ? "root" : c.voicing, beatsPerChord: per, numeralsOnly: spec.numeralsOnly, key: set.key });
  }
}

const b_mark = (ctx: Ctx, beat: number, name: string) => ctx.b.mark(beat, name);

/** One octave up and down in eighths (used before chord sets). */
function scaleRunAt(ctx: Ctx, key: Key, kind: ScaleKind, beat: number): number {
  const tones = scaleTones(key, rhBase(key), kind, 1, true);
  const seq = [...tones, ...[...tones].reverse().slice(1)];
  seq.forEach((t, i) => ctx.b.add({ midi: t.midi, beat: beat + i * 0.5, duration: 0.5, hand: "right", label: t.name }));
  ctx.b.label(beat, seq.length * 0.5, `${formatName(key.tonicName)} ${SCALE_LABELS[kind].toLowerCase()}`, "scale");
  return beat + seq.length * 0.5;
}

function progression(ctx: Ctx, spec: ProgressionSpec) {
  const { c } = ctx;
  const key = spec.mode ? makeKey(ctx.key.tonic, spec.mode === "minor" ? (ctx.key.mode === "minor" ? ctx.key.scale : "naturalMinor") : ctx.key.mode === "major" ? ctx.key.scale : "major", spec.mode) : ctx.key;
  const per = spec.beatsPerChord ?? ctx.beats;
  const texture = spec.texture === "config" ? c.texture : spec.texture;
  const voicing = spec.voicing === "config" ? c.voicing : spec.voicing;
  let beat = 0;
  if (spec.scaleFirst) beat = bars(scaleRunAt(ctx, key, key.parent, beat), ctx.beats);
  const chordBars = per / ctx.beats;
  const reps = Math.max(1, Math.round((ctx.measures - beat / ctx.beats) / (spec.numerals.length * chordBars)));
  for (let r = 0; r < reps; r++) {
    const k = spec.transpose === "fifths" ? transposeKey(key, 7 * r) : spec.transpose === "random" && r > 0 ? transposeKey(key, 1 + ctx.rng.int(11)) : key;
    if (spec.transpose) ctx.b.mark(beat, keyName(k));
    beat = realize(ctx, numeralsIn(k, spec.numerals), beat, { texture, voicing, beatsPerChord: per, top: spec.top, alternateVoicings: spec.alternateVoicings, movingBass: spec.movingBass, numeralsOnly: spec.numeralsOnly, key: k });
  }
  if (c.holdCommonTones) ctx.b.holdCommonTones("right");
}

// ---- Arpeggios -----------------------------------------------------------------------

function arpeggios(ctx: Ctx, spec: ArpeggioSpec) {
  const { c, key, b } = ctx;
  const size = spec.ninths ? 5 : spec.sevenths ? 4 : 3;
  const chords: KeyChord[] =
    spec.chords === "progression"
      ? numeralsIn(key, spec.numerals ?? (key.mode === "minor" ? ["i", "iv", "V", "i"] : ["I", "vi", "IV", "V"]))
      : spec.chords === "diatonic"
        ? [0, 1, 2, 3, 4, 5, 6, 0].map((d) => diatonicChord(key, d, size))
        : (c.chordQualities.length ? c.chordQualities : ["major"]).map((q) => ({ ref: { root: chordRoot(key.tonicName, key.fifths < 0), definitionId: q, inversion: 0 }, numeral: "", symbol: "" })).filter((x) => !!render0(x.ref.definitionId));
  const list = fillProgression(chords, ctx.measures, 1);
  const step = Math.min(1, subdivisionBeats(c.subdivision === "swing" ? "eighth" : c.subdivision));
  const slots = Math.max(1, Math.round(ctx.beats / step));
  const octaves = spec.octaves ?? c.octaves;
  let beat = 0;
  let prevSustain: number | null = null;
  list.forEach((chord, ci) => {
    const inv = spec.inverted ? c.allowedInversions[ci % Math.max(1, c.allowedInversions.length)] ?? 1 : 0;
    const tonesRoot = render({ ...chord.ref, inversion: 0 }).midis;
    const n = tonesRoot.length;
    const ref = { ...chord.ref, inversion: Math.min(inv, n - 1) };
    const hand: Hand = spec.hands === "underMelody" || c.hands === "left" ? "left" : "right";
    const center = hand === "left" ? 45 : 60;
    const v = place(ref, center + pc(render(ref).midis[0] - center));
    const tone = (d: number) => {
      // Positional mapping: 1 3 5 7 9 = chord tones 0..4 in voicing order; 8 = first tone up an octave.
      const idx = d === 8 ? 0 : [1, 3, 5, 7, 9].indexOf(d);
      if (idx < 0 || idx >= v.midis.length) return null;
      return { midi: v.midis[idx] + (d === 8 ? 12 : 0), name: v.names[idx] };
    };
    let seq: { midi: number; name: string }[];
    if (octaves > 1 || spec.hands === "alternate") {
      const oct = spec.hands === "alternate" ? 2 : octaves;
      const up: { midi: number; name: string }[] = [];
      for (let o = 0; o < oct; o++) v.midis.forEach((m, k) => up.push({ midi: m + 12 * o - (spec.hands === "alternate" ? 12 : 0), name: v.names[k] }));
      up.push({ midi: v.midis[0] + 12 * oct - (spec.hands === "alternate" ? 12 : 0), name: v.names[0] });
      seq = [...up, ...up.slice(0, -1).reverse().slice(0, Math.max(0, slots * Math.ceil((up.length * 2 - 1) / slots) - up.length))];
      seq = [...up, ...up.slice(0, -1).reverse()];
    } else seq = spec.pattern.map(tone).filter((x): x is { midi: number; name: string } => !!x);
    // Fingers by position in the ascending arpeggio (one octave, or the continuous two-octave run).
    const fing = c.fingerings && !spec.ninths ? arpeggioFingering(pc(render({ ...chord.ref, inversion: 0 }).midis[0]), chord.ref.definitionId, ref.inversion, hand === "left" ? "left" : "right", octaves > 1 ? 2 : 1) : null;
    if (fing && spec.hands !== "alternate") {
      const lowest = Math.min(...seq.map((t) => t.midi));
      const ascending = [...new Set(seq.map((t) => t.midi))].sort((a, b) => a - b);
      if (ascending.length <= fing.up.length && ascending[0] === lowest) seq = seq.map((t) => ({ ...t, name: `${t.name} ${fing.up[ascending.indexOf(t.midi)]}` }));
    }
    const cyclic = seq.length < slots && seq[seq.length - 1]?.midi !== seq[0]?.midi && seq[seq.length - 1]?.midi !== (seq[0]?.midi ?? 0) + 12;
    const filled = cyclic ? cycle(seq, slots) : seq;
    const measuresHere = Math.max(1, Math.ceil(filled.length / slots));
    filled.forEach((t, i) => {
      const h: Hand = spec.hands === "alternate" ? (t.midi < v.midis[0] ? "left" : "right") : hand;
      const last = i === filled.length - 1;
      b.add({ midi: t.midi, beat: beat + i * step, duration: last ? measuresHere * ctx.beats - i * step : step, hand: h, label: t.name });
      if (spec.hands === "parallel" || (spec.hands === "single" && c.hands === "both")) b.add({ midi: t.midi - 12, beat: beat + i * step, duration: last ? measuresHere * ctx.beats - i * step : step, hand: "left", label: t.name });
    });
    if (spec.hands === "underMelody") {
      // A sustained RH melody on chord tones, moving as little as possible.
      const top = render({ ...chord.ref, inversion: 0 }).midis.map(pc);
      const pool = Array.from({ length: 20 }, (_, i) => 64 + i).filter((m) => top.includes(pc(m)));
      const choice = prevSustain === null ? pool[Math.floor(pool.length / 2)] : pool.reduce((a, m) => (Math.abs(m - prevSustain!) < Math.abs(a - prevSustain!) && m !== prevSustain ? m : a), pool[0]);
      for (let h = 0; h < measuresHere * ctx.beats; h += 2) b.add({ midi: choice, beat: beat + h, duration: Math.min(2, measuresHere * ctx.beats - h), hand: "right", label: nameIn(key, choice) });
      prevSustain = choice;
    }
    b.label(beat, measuresHere * ctx.beats, symbolOf(ref), chord.numeral || spec.pattern.join("-"));
    beat += measuresHere * ctx.beats;
  });
}

// ---- Melody & dyads --------------------------------------------------------------------

function melody(ctx: Ctx, spec: MelodySpec) {
  const { c, rng, b } = ctx;
  const key = spec.scale ? makeKey(ctx.key.tonic, spec.scale) : ctx.key;
  const hand: Hand = c.hands === "left" ? "left" : "right";
  const base = baseFor(key, hand);
  const rhythm = melodyRhythm(c.melodyComplexity, c.subdivision);
  const cells = Array.from({ length: ctx.measures }, (_, m) => onsets(measureCells(rhythm, m, c.subdivision, ctx.beats)).map((cell) => ({ ...cell, offset: cell.offset + m * ctx.beats })));
  const flat = cells.flat();
  // The last measure is one long note.
  const lastBar = (ctx.measures - 1) * ctx.beats;
  const timeline = [...flat.filter((x) => x.offset < lastBar), { offset: lastBar, duration: ctx.beats }];
  const n = SCALE_INTERVALS[key.scale].length;
  const degrees = phrase(rng, { length: timeline.length, moves: spec.moves, shape: spec.shape, low: -2, high: n + 2, motif: 4 });
  degrees[degrees.length - 1] = 0;
  const notes = timeline.map((cell, i) => {
    let midi = degreeMidi(key, base, degrees[i]);
    if (spec.octaveDisplacement && i % 5 === 3 && i < timeline.length - 2) midi += midi < base + 6 ? 12 : -12;
    return { midi, beat: cell.offset, duration: cell.duration, label: nameIn(key, midi) };
  });
  if (spec.chromatic === "passing") applyChromaticPassing(notes, key);
  if (spec.chromatic === "approach") {
    for (let i = 1; i < notes.length; i++) if (Math.abs((notes[i].beat % 4) % 2) < 1e-9 && notes[i - 1].duration <= 1) {
      const from = notes[i].midi + (i % 2 ? -1 : 1);
      notes[i - 1] = { ...notes[i - 1], midi: from, label: nameIn(key, from) };
    }
  }
  for (const nt of notes) b.add({ ...nt, hand });
  if (spec.shape === "qa") {
    b.mark(0, "Question");
    b.mark(Math.floor(ctx.measures / 2) * ctx.beats, "Answer");
  }
  for (let m = 0; m < ctx.measures; m++) {
    const first = notes.find((x) => x.beat >= m * ctx.beats - 1e-9);
    if (first) b.label(m * ctx.beats, ctx.beats, `${degreeOf(key, first.midi)}̂`, "degree");
  }
  accompany(ctx, 0, ctx.measures, key);
}

function degreeOf(key: Key, midi: number): number {
  const i = SCALE_INTERVALS[key.scale].indexOf(pc(midi - key.tonic));
  return i < 0 ? 0 : i + 1;
}

/** Optional supporting LH part for single-line exercises (config.accompaniment). */
function accompany(ctx: Ctx, start: number, measures: number, key: Key = ctx.key) {
  const { c, b } = ctx;
  if (c.accompaniment === "none" || c.hands !== "right") return;
  const numerals = key.mode === "minor" ? ["i", "iv", "V", "i"] : ["I", "IV", "V", "I"];
  const chords = cycle(numeralsIn(makeKey(key.tonic, key.parent), numerals), measures);
  let prev: number[] | null = null;
  chords.forEach((ch, i) => {
    const at = start + i * ctx.beats;
    const root = 36 + pc(render({ ...ch.ref, inversion: 0 }).midis[0] - 36);
    const r = root < 41 ? root + 12 : root;
    if (c.accompaniment === "roots") b.add({ midi: r, beat: at, duration: ctx.beats, hand: "left", label: nameIn(key, r) });
    else {
      const v = lhChord(ch, prev);
      prev = v.midis;
      if (c.accompaniment === "chords") b.chord(v.midis, at, ctx.beats, "left", v.names);
      else {
        const order = c.accompaniment === "broken" ? [0, 2, 1, 2] : [0, 1, 2, 1];
        for (let q = 0; q < ctx.beats; q++) b.add({ midi: v.midis[order[q % order.length] % v.midis.length], beat: at + q, duration: Math.min(1, ctx.beats - q), hand: "left", label: v.names[order[q % order.length] % v.names.length] });
      }
    }
  });
}

function dyads(ctx: Ctx, spec: DyadSpec) {
  const { c, key, rng, b } = ctx;
  const both = c.hands === "both";
  const base = baseFor(key, c.hands === "left" ? "left" : "right");
  const n = SCALE_INTERVALS[key.parent].length;
  const step = c.subdivision === "half" ? 2 : 1;
  const count = Math.round((ctx.measures * ctx.beats) / step);
  const put = (lo: number, hi: number, beat: number, dur: number) => {
    const iv = intervalLabel(key, lo, hi);
    if (both) {
      b.add({ midi: lo - 12, beat, duration: dur, hand: "left", label: nameIn(key, lo - 12) });
      b.add({ midi: hi, beat, duration: dur, hand: "right", label: nameIn(key, hi) });
    } else b.chord([lo, hi], beat, dur, c.hands === "left" ? "left" : "right", [nameIn(key, lo), nameIn(key, hi)]);
    return iv;
  };
  const deg = (d: number) => degreeMidi(key, base, d, key.parent);
  if (spec.texture === "heldLower" || spec.texture === "heldUpper") {
    const roots = [0, 3, 4, 0];
    for (let m = 0; m < ctx.measures; m++) {
      const anchor = roots[m % roots.length];
      const at = m * ctx.beats;
      const held = deg(anchor + (spec.texture === "heldUpper" ? 7 : 0));
      const moving = [2, 3, 4, 5].map((s) => deg(anchor + (spec.texture === "heldUpper" ? 7 - s : s)));
      const path = c.ordering === "random" ? rng.shuffle(moving) : spec.texture === "heldUpper" ? moving : moving;
      const heldHand: Hand = both ? (spec.texture === "heldLower" ? "left" : "right") : "right";
      const moveHand: Hand = both ? (spec.texture === "heldLower" ? "right" : "left") : "right";
      const shiftHeld = both && heldHand === "left" ? -12 : 0;
      const shiftMove = both && moveHand === "left" ? -12 : 0;
      b.add({ midi: held + shiftHeld, beat: at, duration: ctx.beats, hand: heldHand, label: nameIn(key, held) });
      path.forEach((p, q) => b.add({ midi: p + shiftMove, beat: at + q, duration: 1, hand: moveHand, label: nameIn(key, p) }));
      b.label(at, ctx.beats, spec.texture === "heldLower" ? `hold ${nameIn(key, held)}` : `hold ${nameIn(key, held)} above`, "");
    }
    return;
  }
  // Melody of lower notes; the upper note sits `steps` letters above (diatonic).
  let degrees: number[];
  if (spec.texture === "harmonized") degrees = phrase(rng, { length: count, moves: [1, 1, 2], shape: "vary", low: 0, high: n + 2, motif: 4 });
  else {
    const up = Array.from({ length: n + 1 }, (_, i) => i);
    degrees = cycle([...up, ...up.slice(1, -1).reverse()], count);
  }
  degrees.forEach((d, i) => {
    const beat = i * step;
    const size = spec.texture === "mixed" ? spec.steps[rng.int(spec.steps.length)] : spec.steps[(spec.texture === "harmonized" ? (d > n ? 1 : 0) : Math.floor(i / (n * 2))) % spec.steps.length];
    if (spec.texture === "harmonized") {
      const top = deg(d + 2);
      const lo = deg(d + 2 - size);
      const iv = put(lo, top, beat, step);
      b.label(beat, step, iv.short, iv.name);
      return;
    }
    if (spec.texture === "alternate" && i % 2 === 1) {
      b.add({ midi: deg(d), beat, duration: step, hand: c.hands === "left" ? "left" : "right", label: nameIn(key, deg(d)) });
      return;
    }
    const iv = put(deg(d), deg(d + size), beat, step);
    b.label(beat, step, iv.short, iv.name);
  });
}

// ---- Two hands, rhythm, tension, creative --------------------------------------------

function independence(ctx: Ctx, spec: IndependenceSpec) {
  const { key, b } = ctx;
  const sevenths = spec.lh === "seventh" || spec.lh === "invSeventh" || spec.rh === "invSeventh";
  const numerals = spec.numerals ?? (key.mode === "minor" ? (sevenths ? ["i7", "iv7", "V7", "i7"] : ["i", "iv", "V", "i"]) : sevenths ? ["Imaj7", "vi7", "ii7", "V7"] : ["I", "vi", "IV", "V"]);
  const chords = fillProgression(numeralsIn(key, numerals), ctx.measures, 1);
  let lhPrev: number[] | null = null;
  let rhPrev: number[] | null = null;
  chords.forEach((ch, i) => {
    const at = i * ctx.beats;
    const tones = render({ ...ch.ref, inversion: 0 }).midis;
    const root = 36 + pc(tones[0] - 36) + (pc(tones[0] - 36) < 5 ? 12 : 0);
    const nm = (m: number) => nameIn(key, m);
    switch (spec.lh) {
      case "root": b.add({ midi: root, beat: at, duration: ctx.beats, hand: "left", label: nm(root) }); break;
      case "waltz": {
        const v = lhChord(ch, lhPrev);
        b.add({ midi: root, beat: at, duration: 1, hand: "left", label: nm(root) });
        for (let beat = 1; beat < ctx.beats; beat += 1) b.chord(v.midis, at + beat, Math.min(1, ctx.beats - beat), "left", v.names);
        lhPrev = v.midis;
        break;
      }
      case "triad": { const v = place({ ...ch.ref, inversion: 0 }, root); b.chord(v.midis, at, ctx.beats, "left", v.names); break; }
      case "inversions":
      case "seventh":
      case "invSeventh": {
        const v = spec.lh === "seventh" ? place({ ...ch.ref, inversion: 0 }, root) : lhChord(ch, lhPrev);
        b.chord(v.midis, at, ctx.beats, "left", v.names);
        lhPrev = v.midis;
        break;
      }
      case "broken":
      case "arpeggio": {
        const v = place({ ...ch.ref, inversion: 0 }, root);
        const fig = spec.lh === "broken" ? [v.midis[0], v.midis[2], v.midis[1], v.midis[2]] : [v.midis[0], v.midis[2], v.midis[0] + 12, v.midis[2]];
        const step = spec.lh === "arpeggio" ? 0.5 : 1;
        for (let k = 0; k < ctx.beats / step; k++) b.add({ midi: fig[k % 4], beat: at + k * step, duration: Math.min(step, ctx.beats - k * step), hand: "left", label: nm(fig[k % 4]) });
        break;
      }
      case "bassMelody": {
        const next = chords[i + 1] ?? chords[0];
        const nextRoot = 36 + pc(render({ ...next.ref, inversion: 0 }).midis[0] - 36);
        const line = [root, root + (tones[1] - tones[0]), root + (tones[2] - tones[0]), nextRoot + (nextRoot > root ? -1 : 1) + (Math.abs(nextRoot - root) > 6 ? 0 : 0)];
        line.forEach((m, k) => b.add({ midi: m, beat: at + k, duration: 1, hand: "left", label: nm(m) }));
        break;
      }
      case "doubleNotes": {
        const fifth = root + (tones[2] - tones[0]);
        b.chord([root, fifth], at, 2, "left", [nm(root), nm(fifth)]);
        const sixth = degreeMidi(key, root, 5, "major") - (degreeMidi(key, root, 5, "major") - root > 9 ? 0 : 0);
        b.chord([root, root + 9 === sixth ? sixth : root + 9], at + 2, 2, "left", [nm(root), nm(root + 9)]);
        break;
      }
      case "offbeatChords": {
        const v = lhChord(ch, lhPrev);
        for (const cell of onsets(measureCells("andOneThree", i, ctx.c.subdivision, ctx.beats))) b.chord(v.midis, at + cell.offset, cell.duration, "left", v.names);
        lhPrev = v.midis;
        break;
      }
      case "rhythmic": {
        const fifth = root + (tones[2] - tones[0]);
        for (const cell of onsets(measureCells("dotted", i, ctx.c.subdivision, ctx.beats))) b.add({ midi: cell.offset >= ctx.beats / 2 ? fifth : root, beat: at + cell.offset, duration: cell.duration, hand: "left", label: nm(cell.offset >= ctx.beats / 2 ? fifth : root) });
        break;
      }
    }
    if (spec.rh === "triads" || spec.rh === "invSeventh") {
      const v = rhVoicing(ch, rhPrev, "closest");
      b.chord(v.midis, at, 2, "right", v.names);
      b.chord(v.midis, at + 2, 2, "right", v.names);
      rhPrev = v.midis;
    }
    b.label(at, ctx.beats, symbolOf({ ...ch.ref, inversion: 0 }), ch.numeral);
  });
  if (spec.rh !== "triads" && spec.rh !== "invSeventh") {
    const rhythm = spec.rh === "halfMelody" ? "half" : spec.rh === "sustained" ? "wholeHalf" : spec.rh === "moving" ? "quarterEighth" : spec.rh === "rhythmic" ? "syncopated" : "quarter";
    const mel = melodyOver(ctx, chords, 0, ctx.beats, rhythm, { chromaticPassing: spec.rh === "chromatic" });
    for (const n of mel) {
      b.add({ ...n, hand: "right" });
      if (spec.rh === "thirdsSixths") {
        const steps = n.beat % 8 < 4 ? 2 : 5; // thirds, then sixths, alternating bars
        const idx = scaleTones(key, rhBase(key) - 24, key.parent, 5, false).findIndex((t) => pc(t.midi) === pc(n.midi) && t.midi <= n.midi && n.midi - t.midi < 12);
        const pool = scaleTones(key, rhBase(key) - 24, key.parent, 5, false);
        const at = pool.findIndex((t) => t.midi === n.midi);
        const lower = at >= steps ? pool[at - steps].midi : idx >= 0 ? n.midi - (steps === 2 ? 3 : 8) : n.midi - 3;
        b.add({ midi: lower, beat: n.beat, duration: n.duration, hand: "right", label: nameIn(key, lower) });
      }
    }
  }
}

function rhythms(ctx: Ctx, spec: RhythmSpec) {
  const { key, b } = ctx;
  const chords = fillProgression(numeralsIn(key, key.mode === "minor" ? ["i", "iv", "V", "i"] : ["I", "IV", "V", "I"]), ctx.measures, 1);
  let lhPrev: number[] | null = null;
  const pool = scaleTones(key, rhBase(key), key.parent, 1, true);
  let walk = 0;
  let at = 0;
  chords.forEach((ch, m) => {
    const measureMeter = spec.meterSequence?.[m % spec.meterSequence.length] ?? ctx.c.meter;
    const measureBeats = meterDefinition(measureMeter).beats;
    if (spec.meterSequence) b.setMeasureMeter(m, measureMeter);
    const tones = render({ ...ch.ref, inversion: 0 }).midis;
    onsets(measureCells(spec.pattern, m, ctx.c.subdivision, measureBeats)).forEach((cell, k) => {
      let midi: number;
      if (spec.melody) {
        walk = Math.max(0, Math.min(pool.length - 1, walk + (ctx.rng.next() < 0.6 ? 1 : -1) * (walk >= pool.length - 1 ? -1 : 1)));
        midi = pool[walk].midi;
      } else midi = 60 + pc(tones[k % tones.length] - 60) + (pc(tones[k % tones.length] - 60) < pc(key.tonic) ? 12 : 0);
      // The hands setting picks who plays the rhythm (left: an octave lower); "both" keeps RH rhythm over the LH part.
      const lh = ctx.c.hands === "left";
      const m2 = lh ? midi - 12 : midi;
      b.add({ midi: m2, beat: at + cell.offset, duration: cell.duration, hand: lh ? "left" : "right", label: nameIn(key, m2), velocity: cell.accent ? 92 : 78 });
    });
    if (spec.lh) {
      const v = lhChord(ch, lhPrev);
      lhPrev = v.midis;
      for (const cell of onsets(measureCells(spec.lh, m, ctx.c.subdivision, measureBeats))) b.chord(v.midis, at + cell.offset, cell.duration, "left", v.names);
    }
    // The chord underneath (the rhythm itself is in the title and the notes).
    b.label(at, measureBeats, ch.symbol, ch.numeral);
    at += measureBeats;
  });
}

function tendency(ctx: Ctx, spec: TendencySpec) {
  const { key, b } = ctx;
  const base = rhBase(key);
  const deg = (d: number) => degreeMidi(key, base, d, key.parent);
  const leading = key.mode === "minor" ? makeKey(key.tonic, "harmonicMinor") : key;
  const lt = base + 11; // 7̂: the leading tone (raised in minor)
  const four = deg(3);
  const dominant = parseNumeral("V7", key);
  const tonic = parseNumeral(key.mode === "minor" ? "i" : "I", key);
  let prev: number[] | null = null;
  for (let m = 0; m < ctx.measures; m++) {
    const at = m * ctx.beats;
    let pairs: [number[], number[], string];
    if (spec.tendency === "leadingTone") pairs = [[lt], [base + 12], "7̂ rises to 1̂"];
    else if (spec.tendency === "fourToThree") pairs = [[four], [deg(2)], "4̂ falls to 3̂"];
    else if (m % 2 === 0) pairs = [[four, lt], [deg(2), base + 12], "4̂–7̂ tritone resolves inward to 3̂–1̂"];
    else pairs = [[lt - 12, four], [base, deg(2)], "7̂–4̂ (diminished 5th) resolves outward to 1̂–3̂"];
    b.chord(pairs[0], at, 2, "right", pairs[0].map((x) => nameIn(leading, x)));
    b.chord(pairs[1], at + 2, 2, "right", pairs[1].map((x) => nameIn(key, x)));
    const lhV = lhChord(dominant, prev);
    const lhI = lhChord(tonic, lhV.midis);
    prev = lhI.midis;
    b.chord(lhV.midis, at, 2, "left", lhV.names);
    b.chord(lhI.midis, at + 2, 2, "left", lhI.names);
    b.label(at, 2, `${dominant.symbol}`, pairs[2]);
    b.label(at + 2, 2, tonic.symbol, tonic.numeral);
  }
}

function creative(ctx: Ctx, spec: CreativeSpec) {
  const { c, b } = ctx;
  const key = spec.mode ? makeKey(ctx.key.tonic, spec.mode === "minor" ? "naturalMinor" : "major") : ctx.key;
  const chords = fillProgression(numeralsIn(key, spec.numerals), ctx.measures, 1);
  const texture = spec.melody === "extended" ? "split" : spec.melody === "independent" ? "comp" : c.texture === "lhChordsRhMelody" ? "block" : c.texture;
  realize(ctx, chords, 0, { texture: texture === "lhRootsRhChords" ? "block" : texture, voicing: "closest", beatsPerChord: ctx.beats, key });
  // The accompaniment is the LH; the RH chords of the texture are replaced by a guide melody.
  const keepLeft = b.notes.filter((n) => n.hand === "left");
  b.notes.splice(0, b.notes.length, ...keepLeft);
  if (texture === "split" || texture === "comp") {
    // Those textures voiced the chord in the RH: move it down into the LH.
    for (const ch of chords.keys()) {
      const v = lhChord(chords[ch], null);
      if (texture === "comp") for (const cell of onsets(measureCells("comp", ch, c.subdivision, ctx.beats))) b.chord(v.midis, ch * ctx.beats + cell.offset, cell.duration, "left", v.names);
      else b.chord(v.midis.slice(1), ch * ctx.beats, ctx.beats, "left", v.names.slice(1));
    }
  }
  const rhythm = spec.melody === "targets" || spec.melody === "approach" ? "quarterEighth" : spec.melody === "independent" ? "syncopated" : c.melodyComplexity === "simple" ? "quarter" : "quarterEighth";
  let mel = melodyOver(ctx, chords, 0, ctx.beats, rhythm, {
    key,
    chordTonesOnly: spec.melody === "chordTones",
    scale: spec.melody === "pentatonic" ? "minorPentatonic" : undefined,
    approach: spec.melody === "approach",
  });
  if (spec.melody === "motifs") {
    const degrees = phrase(ctx.rng, { length: mel.length, moves: [1, 2], shape: "vary", low: 0, high: 9, motif: 4 });
    mel = mel.map((n, i) => ({ ...n, midi: degreeMidi(key, rhBase(key), degrees[i]), label: nameIn(key, degreeMidi(key, rhBase(key), degrees[i])) }));
  }
  if (spec.melody === "callResponse") {
    mel = mel.filter((n) => Math.floor(n.beat / ctx.beats) % 2 === 1);
    // The call: the same rhythm, an octave lower, in the LH measures before each response.
    for (const n of mel) b.add({ midi: n.midi - 12, beat: n.beat - ctx.beats, duration: n.duration, hand: "left", label: nameIn(key, n.midi - 12) });
    for (let m = 0; m < ctx.measures; m += 2) {
      b.mark(m * ctx.beats, "Call");
      b.mark((m + 1) * ctx.beats, "Response");
    }
  }
  for (const n of mel) {
    b.add({ ...n, hand: "right" });
    if (spec.melody === "harmonized") {
      const pool = scaleTones(key, rhBase(key) - 12, key.parent, 3, false);
      const at = pool.findIndex((t) => t.midi === n.midi);
      if (at >= 2) b.add({ midi: pool[at - 2].midi, beat: n.beat, duration: n.duration, hand: "right", label: pool[at - 2].name });
    }
  }
}

// ---- Dispatch --------------------------------------------------------------------------

export function generateFromDefinition(definition: FundamentalsDefinition, config: FundamentalsConfig): GeneratedFundamental {
  const rng = new SeededRandom(config.seed ^ hash(definition.id));
  const spec = definition.spec;
  const forcedMode = "mode" in spec && spec.mode ? spec.mode : undefined;
  const key = makeKey(config.tonic, forcedMode === "minor" && SCALE_INTERVALS[config.scaleKind].includes(4) ? "naturalMinor" : forcedMode === "major" && !SCALE_INTERVALS[config.scaleKind].includes(4) ? "major" : config.scaleKind, forcedMode);
  const meter = meterDefinition(config.meter);
  const b = new SongBuilder(definition.title, config.tempo, key.fifths, key.mode === "minor", config.meter);
  const ctx: Ctx = { c: config, key, rng, b, measures: config.measures, beats: meter.beats };
  switch (spec.kind) {
    case "interval": intervals(ctx, spec); break;
    case "scale": scales(ctx, spec); break;
    case "chords": chordSet(ctx, spec); break;
    case "arpeggio": arpeggios(ctx, spec); break;
    case "progression": progression(ctx, spec); break;
    case "diatonic": diatonic(ctx, spec); break;
    case "melody": melody(ctx, spec); break;
    case "dyad": dyads(ctx, spec); break;
    case "independence": independence(ctx, spec); break;
    case "rhythm": rhythms(ctx, spec); break;
    case "tendency": tendency(ctx, spec); break;
    case "creative": creative(ctx, spec); break;
  }
  const song = b.finish(1);
  const labels = (song.chords ?? []).map((ch) => (ch.numeral ? `${ch.name} (${ch.numeral})` : ch.name));
  const names = (song.chords ?? []).map((ch) => ch.name);
  const transitions = names.slice(1).map((n, i) => `${names[i]}→${n}`).filter((t, i, all) => all.indexOf(t) === i);
  return {
    definition,
    config,
    seed: config.seed,
    song,
    validation: definition.validation,
    learn: learnContent(definition, config, key, song),
    keyName: keyName(key),
    conceptLabels: labels,
    transitions,
  };
}

/** Stable string hash so each exercise gets its own stream from the same seed. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const LH_RANGE = LH;
