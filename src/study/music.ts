import { CHORD_CATALOG } from "../library/generatedChordCatalog";
import { CHORD_ROOTS, renderChord } from "../library/chords";
import { SCALE_INTERVALS, SCALE_LABELS } from "../practice/scales";
import { formatName, parsePitch, midiOf, spellScale, intervalName, intervalAbove } from "../music/spelling";
import { STUDY } from "../settings/registry";

export type Scene = typeof STUDY;
export const pc = (n: number) => ((n % 12) + 12) % 12;
export const names = "C C# D D# E F F# G G# A A# B".split(" ");
export const fifths = "C Db D Eb E F F# G Ab A Bb B".split(" ");
export const pitch = (root: string) => parsePitch(root, 4)!;
export const base = (root: string) => midiOf(pitch(root));
export const classes = (ns: number[]) => [...new Set(ns.map(pc))];
export const sorted = (ns: number[]) => [...new Set(ns)].sort((a, b) => a - b);
export const transpose = (ns: number[], step: number) => ns.map((n) => n + step);
export function invert(ns: number[]) {
  if (!ns.length) return [];
  let n = ns[0] + 12;
  while (ns.includes(n)) n += 12;
  return sorted([...ns.slice(1), n]);
}
export const scales = Object.keys(SCALE_INTERVALS) as (keyof typeof SCALE_INTERVALS)[];
export const scaleOf = (root: string, kind: string) =>
  spellScale(pitch(root), kind, SCALE_INTERVALS[kind as keyof typeof SCALE_INTERVALS]);
export const intervals = "P1 m2 M2 m3 M3 P4 A4 P5 m6 M6 m7 M7 P8".split(" ");
export const normalize = (s: string) =>
  s
    .replace(/^([A-G][b#]?)M(?=\d|$)/, "$1maj")
    .replace(/♭|\s+flat\b/gi, "b")
    .replace(/♯|\s+sharp\b/gi, "#")
    .toLowerCase()
    .replace(/seventh|7th/g, "7")
    .replace(/fourth/g, "4th")
    .replace(/[\s()–-]/g, "");
export function chord(root: string, id: string) {
  return renderChord({ root, definitionId: id, inversion: 0 })!;
}
export interface Entry {
  title: string;
  kind: string;
  root: string;
  notes: number[];
  scale?: string;
  seeds?: string;
  terms: string;
}
export function entries(root: string): Entry[] {
  const tonic = pitch(root);
  return [
    ...CHORD_CATALOG.map((d) => {
      const c = chord(root, d.id);
      return {
        title: c.symbol,
        kind: "Chord",
        root,
        notes: c.midis,
        terms: [c.symbol, c.name, d.name, d.id, ...d.aliases.map((a) => root + a)].map(normalize).join("|"),
      };
    }),
    ...scales.map((scale) => ({
      title: root + " " + SCALE_LABELS[scale],
      kind: "Scale",
      root,
      scale,
      notes: scaleOf(root, scale).map(midiOf),
      terms: normalize(root + SCALE_LABELS[scale]) + "|" + normalize(scale) + "|" + normalize(root + scale),
    })),
    ...intervals.map((i) => ({
      title: root + " · " + intervalName(i),
      kind: "Interval",
      root,
      notes: sorted([base(root), midiOf(intervalAbove(tonic, i)!)]),
      terms: normalize(intervalName(i)) + "|" + normalize(i),
    })),
  ];
}
export const index = CHORD_ROOTS.flatMap(entries);
export function search(q: string, root = "", kind = "") {
  const term = normalize(q);
  const pool = index.filter((e) => (!root || e.root === root) && (!kind || kind === e.kind) && e.terms.includes(term));
  const rank = (e: Entry) => (normalize(e.title) === term ? 3 : e.terms.split("|").includes(term) ? 2 : 1);
  return pool.sort((a, b) => rank(b) - rank(a));
}
export function matches(notes: number[], preferred: string) {
  const pcs = classes(notes);
  return [...pcs]
    .sort((a, b) => Number(b === pc(base(preferred))) - Number(a === pc(base(preferred))))
    .flatMap((r) => {
      const root = pc(base(preferred)) === r ? preferred : fifths[r];
      return CHORD_CATALOG.filter(
        (d) => d.pitchClasses.length === pcs.length && d.pitchClasses.every((t) => pcs.includes(pc(r + t))),
      ).map((d) => chord(root, d.id));
    });
}
// Minimum total travel for equal-size chords, with each destination used once.
export function nearest(from: number[], to: number[]) {
  if (from.length !== to.length || from.length > 7) return sorted(to);
  let cost = Infinity,
    best = to;
  function visit(left: number[], chosen: number[], distance: number) {
    if (distance >= cost) return;
    if (!left.length) {
      cost = distance;
      best = chosen;
      return;
    }
    const n = from[chosen.length];
    left.forEach((t, i) => {
      const delta = pc(t - n + 6) - 6;
      if (n + delta >= 0 && n + delta <= 127)
        visit(
          left.filter((_, j) => j !== i),
          [...chosen, n + delta],
          distance + Math.abs(delta),
        );
    });
  }
  visit(to, [], 0);
  return sorted(best);
}
export function point(n: number, r: number, byFifths = false) {
  const angle = (pc(n * (byFifths ? 7 : 1)) * Math.PI) / 6;
  return [250 + r * Math.sin(angle), 250 - r * Math.cos(angle)];
}
export function pattern(s: Scene, notes: number[]) {
  const tokens = s.seeds.trim() ? s.seeds.trim().split(/[ ,]+/) : [];
  const seeds = tokens.map((t) => index.find((e) => e.kind === "Chord" && normalize(e.title) === normalize(t))?.notes);
  if (seeds.some((n) => !n)) return [];
  return Array.from({ length: s.branches }, (_, i) =>
    Array.from({ length: s.rings }, (_, j) => {
      const seed = seeds[j % seeds.length] ?? notes;
      return transpose(seed, pc(i * s.step * (s.reverse ? -1 : 1)));
    }),
  );
}
export function restore(value: string): Scene | null {
  try {
    const raw = JSON.parse(value);
    const s = { ...STUDY, ...raw };
    const valid = (v: number) => Number.isFinite(v) && v >= 1 / 32 && v <= 64;
    if (
      !valid(s.beats) ||
      !Array.isArray(s.steps) ||
      !s.steps.every(
        (step: Scene["steps"][number]) =>
          valid(step.beats) &&
          Array.isArray(step.notes) &&
          step.notes.every((n) => Number.isInteger(n) && n >= 0 && n <= 127),
      )
    )
      return null;
    if (
      !Array.isArray(raw.notes) ||
      s.notes.length > 128 ||
      !s.notes.every((n: number) => Number.isInteger(n) && n >= 0 && n <= 127) ||
      !CHORD_ROOTS.includes(s.root) ||
      !CHORD_ROOTS.includes(s.key) ||
      !scales.includes(s.scale)
    )
      return null;
    for (const k of Object.keys(STUDY) as (keyof Scene)[]) if (typeof s[k] !== typeof STUDY[k]) return null;
    if (
      !Number.isInteger(s.rings) ||
      !Number.isInteger(s.branches) ||
      s.rings < 1 ||
      s.rings > 6 ||
      s.branches < 1 ||
      s.branches > 12 ||
      s.bpm < 30 ||
      s.bpm > 240
    )
      return null;
    return { ...s, notes: sorted(s.notes) };
  } catch {
    return null;
  }
}
export const spelled = (root: string, kind: string) => scaleOf(root, kind).map(formatName);
