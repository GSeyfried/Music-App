// Pure planning for the score renderer (no VexFlow): what to draw in each
// measure of one part. render.ts turns the plan into VexFlow objects.
//
// Everything here works on the canonical Score (src/score/types.ts) and is
// unit-tested (layout.test.ts): duration codes, key and clef specs,
// accidental display, voices and gaps, ties, barlines, voltas, line breaks.

import { MAJOR_BY_FIFTHS } from "../notation/key";
import {
  TICKS_PER_QUARTER,
  pitchMidi,
  type ClefChange,
  type MeasureInfo,
  type Part,
  type Pitch,
  type Score,
  type ScoreEvent,
} from "./types";

// ---- durations -----------------------------------------------------------------

/** Quarter-note length of each VexFlow duration code. */
const CODE_QUARTERS: [string, number][] = [
  ["w", 4],
  ["h", 2],
  ["q", 1],
  ["8", 0.5],
  ["16", 0.25],
  ["32", 0.125],
  ["64", 0.0625],
];

const TYPE_CODE: Record<string, string> = {
  maxima: "w",
  long: "w",
  breve: "w",
  whole: "w",
  half: "h",
  quarter: "q",
  eighth: "8",
  "16th": "16",
  "32nd": "32",
  "64th": "64",
  "128th": "64",
  "256th": "64",
};

export interface DurationSpec {
  code: string;
  dots: number;
}

/**
 * VexFlow code for an event. Uses the notated `noteType` when present;
 * otherwise derives it from the duration (undoing any tuplet ratio).
 */
export function durationSpec(e: Pick<ScoreEvent, "noteType" | "dots" | "duration" | "tuplet">): DurationSpec {
  if (e.noteType && TYPE_CODE[e.noteType]) return { code: TYPE_CODE[e.noteType], dots: e.dots };
  let quarters = e.duration / TICKS_PER_QUARTER;
  if (e.tuplet && e.tuplet.normal > 0) quarters = (quarters * e.tuplet.actual) / e.tuplet.normal;
  return durationFromQuarters(quarters);
}

/** The simplest code (with up to two dots) for a length in quarters. */
export function durationFromQuarters(quarters: number): DurationSpec {
  for (const [code, q] of CODE_QUARTERS) {
    for (let dots = 0; dots <= 2; dots++) {
      const len = q * (2 - 0.5 ** dots);
      if (Math.abs(len - quarters) < 1e-6) return { code, dots };
    }
  }
  // Not representable exactly: the largest value that fits.
  for (const [code, q] of CODE_QUARTERS) if (q <= quarters + 1e-9) return { code, dots: 0 };
  return { code: "64", dots: 0 };
}

/** Split a gap (ticks) into ghost-note codes, largest first. */
export function gapCodes(ticks: number): DurationSpec[] {
  const out: DurationSpec[] = [];
  let left = ticks / TICKS_PER_QUARTER;
  for (const [code, q] of CODE_QUARTERS) {
    while (left >= q - 1e-9) {
      out.push({ code, dots: 0 });
      left -= q;
    }
  }
  return out;
}

// ---- key, clef -------------------------------------------------------------------

export function keySpec(fifths: number): string {
  return MAJOR_BY_FIFTHS[Math.max(-7, Math.min(7, Math.round(fifths)))] ?? "C";
}

const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
const FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];

/** Alteration of each step implied by a key signature. */
export function keyAlters(fifths: number): Record<string, number> {
  const out: Record<string, number> = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
  if (fifths > 0) SHARP_ORDER.slice(0, fifths).forEach((s) => (out[s] = 1));
  if (fifths < 0) FLAT_ORDER.slice(0, -fifths).forEach((s) => (out[s] = -1));
  return out;
}

export interface ClefSpec {
  /** VexFlow clef name. */
  name: string;
  /** "8va" / "8vb" annotation, or undefined. */
  annotation?: "8va" | "8vb";
  /** Octaves the written pitch is displayed above (octave clefs). */
  displayShift: number;
}

export function clefSpec(c: Pick<ClefChange, "sign" | "line" | "octaveChange"> | undefined): ClefSpec {
  if (!c) return { name: "treble", displayShift: 0 };
  let name = "treble";
  switch (c.sign) {
    case "g":
      name = c.line === 1 ? "french" : "treble";
      break;
    case "f":
      name = c.line === 3 ? "baritone-f" : c.line === 5 ? "subbass" : "bass";
      break;
    case "c":
      name = ({ 1: "soprano", 2: "mezzo-soprano", 3: "alto", 4: "tenor", 5: "baritone-c" } as Record<number, string>)[c.line] ?? "alto";
      break;
    case "percussion":
      name = "percussion";
      break;
    default:
      name = "treble";
  }
  const oc = c.octaveChange ?? 0;
  return {
    name,
    annotation: oc < 0 ? "8vb" : oc > 0 ? "8va" : undefined,
    // MusicXML pitches under an octave clef sound where written; the clef shows them an octave away.
    displayShift: -oc,
  };
}

/** Middle-line rest position per clef. */
function restKey(clef: string, whole: boolean): string {
  if (clef === "bass" || clef === "baritone-f" || clef === "subbass") return whole ? "f/3" : "d/3";
  if (clef === "alto" || clef === "tenor" || clef === "soprano" || clef === "mezzo-soprano" || clef === "baritone-c")
    return whole ? "e/4" : "c/4";
  return whole ? "d/5" : "b/4";
}

// ---- events --------------------------------------------------------------------

export interface PlannedNote {
  id: string;
  /** VexFlow key, e.g. "c#/4" is not used: accidentals are modifiers; key is "c/4". */
  key: string;
  /** Accidental glyph to display ("#", "b", "n", "##", "bb") or null. */
  accidental: string | null;
  midi: number;
}

export interface PlannedEvent {
  id: string;
  kind: "note" | "rest" | "ghost";
  tick: number;
  code: string;
  dots: number;
  notes: PlannedNote[];
  /** For rests: the VexFlow key. */
  restKey?: string;
  wholeBar: boolean;
  grace: boolean;
  /** 1 up, -1 down, 0 automatic. */
  stem: 1 | -1 | 0;
  tuplet: { actual: number; normal: number; start: boolean; stop: boolean } | null;
  lyric: string | null;
  articulations: string[];
}

export interface PlannedVoice {
  voice: number;
  events: PlannedEvent[];
}

export interface PlannedStaff {
  staff: number;
  clef: ClefSpec;
  /** A clef different from the previous measure's end clef. */
  clefChanged: boolean;
  voices: PlannedVoice[];
  /** Dynamics/words texts at ticks. */
  texts: { tick: number; text: string; dynamic: boolean }[];
  /** Hairpin starts/stops at ticks. */
  wedges: { tick: number; type: string }[];
}

export type BarType = "single" | "double" | "end" | "repeatBegin" | "repeatEnd" | "none";
export type VoltaKind = "begin" | "mid" | "end" | "beginEnd";

export interface PlannedMeasure {
  index: number;
  info: MeasureInfo;
  staves: PlannedStaff[];
  keySpec: string;
  keyChanged: boolean;
  timeSpec: string;
  timeChanged: boolean;
  begBar: BarType;
  endBar: BarType;
  volta: { kind: VoltaKind; label: string } | null;
  /** Events in the measure (for width estimates). */
  eventCount: number;
}

export interface PlannedTie {
  fromNote: string;
  toNote: string;
}

/** A slur or hairpin between two events (ScoreEvent ids). */
export interface PlannedSpan {
  from: string;
  to: string;
  staff: number;
}

export interface PlannedHairpin extends PlannedSpan {
  type: "crescendo" | "diminuendo";
}

export interface PartPlan {
  part: Part;
  staves: number;
  measures: PlannedMeasure[];
  ties: PlannedTie[];
  slurs: PlannedSpan[];
  hairpins: PlannedHairpin[];
}

function vfKey(p: Pitch, shift: number): string {
  return `${p.step.toLowerCase()}/${p.octave + shift}`;
}

function accidentalGlyph(alter: number): string {
  return ({ [-2]: "bb", [-1]: "b", 0: "n", 1: "#", 2: "##" } as Record<number, string>)[alter] ?? "n";
}

/**
 * Decide accidentals for one staff of one measure. `events` must be in time
 * order. State is per step+octave, starting from the key signature; tied
 * continuations update the state without showing a sign.
 */
export function accidentalsFor(events: ScoreEvent[], fifths: number): Map<string, string | null> {
  const base = keyAlters(fifths);
  const state = new Map<string, number>();
  const out = new Map<string, string | null>();
  const ordered = [...events].sort((a, b) => a.tick - b.tick || Number(b.grace) - Number(a.grace));
  for (const e of ordered) {
    if (e.kind !== "note") continue;
    for (const n of e.notes) {
      const k = `${n.pitch.step}${n.pitch.octave}`;
      const current = state.get(k) ?? base[n.pitch.step] ?? 0;
      if (n.tieStop && !state.has(k)) {
        state.set(k, n.pitch.alter);
        out.set(n.id, null);
        continue;
      }
      if (current !== n.pitch.alter) {
        out.set(n.id, accidentalGlyph(n.pitch.alter));
        state.set(k, n.pitch.alter);
      } else {
        out.set(n.id, null);
        state.set(k, current);
      }
    }
  }
  return out;
}

function clefAt(part: Part, measure: number, staff: number, tick: number): ClefChange | undefined {
  for (let m = measure; m >= 0; m--) {
    const cands = part.measures[m]?.clefs.filter((c) => c.staff === staff && (m < measure || c.tick <= tick)) ?? [];
    if (cands.length) return cands[cands.length - 1];
  }
  return undefined;
}

const fmtTime = (m: MeasureInfo) => `${m.time.beats}/${m.time.beatType}`;

/** Volta brackets from runs of measures with the same ending numbers. */
export function voltas(measures: MeasureInfo[]): (PlannedMeasure["volta"])[] {
  const out: PlannedMeasure["volta"][] = measures.map(() => null);
  let i = 0;
  while (i < measures.length) {
    const e = measures[i].ending;
    if (!e) {
      i++;
      continue;
    }
    const key = e.join(",");
    let j = i;
    while (j + 1 < measures.length && measures[j + 1].ending?.join(",") === key && !measures[j].repeatEnd) j++;
    const label = `${e.join(", ")}.`;
    if (i === j) out[i] = { kind: "beginEnd", label };
    else {
      out[i] = { kind: "begin", label };
      for (let k = i + 1; k < j; k++) out[k] = { kind: "mid", label: "" };
      out[j] = { kind: "end", label: "" };
    }
    i = j + 1;
  }
  return out;
}

export interface PlanOptions {
  showLyrics: boolean;
  showDynamics: boolean;
}

/** Plan every measure of one part. */
export function planPart(score: Score, partId: string, opts: PlanOptions = { showLyrics: true, showDynamics: true }): PartPlan | null {
  const part = score.parts.find((p) => p.id === partId) ?? score.parts[0];
  if (!part) return null;
  const staves = Math.max(1, part.staves);
  const vol = voltas(score.measures);
  const prevClef: Record<number, string> = {};
  const measures: PlannedMeasure[] = score.measures.map((info, mi) => {
    const pm = part.measures[mi] ?? { clefs: [], events: [], directions: [] };
    const prev = score.measures[mi - 1];
    const plannedStaves: PlannedStaff[] = [];
    for (let s = 1; s <= staves; s++) {
      const clef = clefSpec(clefAt(part, mi, s, 0));
      const clefChanged = prevClef[s] !== undefined && prevClef[s] !== clef.name + (clef.annotation ?? "");
      prevClef[s] = clef.name + (clef.annotation ?? "");
      const staffEvents = pm.events.filter((e) => e.staff === s && !e.cue);
      const acc = accidentalsFor(staffEvents, info.key.fifths);
      const voiceIds = [...new Set(staffEvents.map((e) => e.voice))].sort((a, b) => a - b);
      const multi = voiceIds.length > 1;
      const voices: PlannedVoice[] = voiceIds.map((v, rank) => {
        const evs = staffEvents.filter((e) => e.voice === v).sort((a, b) => a.tick - b.tick || Number(b.grace) - Number(a.grace));
        const stem: 1 | -1 | 0 = multi ? (rank % 2 === 0 ? 1 : -1) : 0;
        const planned: PlannedEvent[] = [];
        let pos = 0;
        for (const e of evs) {
          if (!e.grace && e.tick > pos) {
            for (const g of gapCodes(e.tick - pos)) planned.push(ghost(pos, g));
          }
          const d = durationSpec(e);
          // Only a notated whole-measure rest is centred (a pickup's quarter rest stays a quarter rest).
          const wholeBar = e.kind === "rest" && e.measureRest;
          planned.push({
            id: e.id,
            kind: e.kind,
            tick: e.tick,
            code: wholeBar ? "w" : d.code,
            dots: wholeBar ? 0 : d.dots,
            notes: e.notes.map((n) => ({
              id: n.id,
              key: vfKey(n.pitch, clef.displayShift),
              accidental: acc.get(n.id) ?? null,
              midi: pitchMidi(n.pitch),
            })),
            restKey: e.kind === "rest" ? restKey(clef.name, wholeBar) : undefined,
            wholeBar,
            grace: e.grace,
            stem,
            tuplet: e.tuplet,
            lyric: opts.showLyrics ? (e.lyrics.find((l) => l.number === "1") ?? e.lyrics[0])?.text ?? null : null,
            articulations: e.articulations,
          });
          if (!e.grace) pos = Math.max(pos, e.tick + e.duration);
        }
        return { voice: v, events: planned };
      });
      if (voices.length === 0) {
        // Empty staff: a whole-measure rest.
        voices.push({
          voice: 0,
          events: [
            {
              id: `${part.id}-m${mi}-s${s}-rest`,
              kind: "rest",
              tick: 0,
              code: "w",
              dots: 0,
              notes: [],
              restKey: restKey(clef.name, true),
              wholeBar: true,
              grace: false,
              stem: 0,
              tuplet: null,
              lyric: null,
              articulations: [],
            },
          ],
        });
      }
      const texts = opts.showDynamics
        ? pm.directions
            .filter((d) => d.staff === s && (d.kind.type === "dynamic" || d.kind.type === "words"))
            .map((d) => ({ tick: d.tick, text: d.kind.value, dynamic: d.kind.type === "dynamic" }))
        : [];
      const wedges = opts.showDynamics
        ? pm.directions.filter((d) => d.staff === s && d.kind.type === "wedge").map((d) => ({ tick: d.tick, type: d.kind.value }))
        : [];
      plannedStaves.push({ staff: s, clef, clefChanged, voices, texts, wedges });
    }
    const last = mi === score.measures.length - 1;
    return {
      index: mi,
      info,
      staves: plannedStaves,
      keySpec: keySpec(info.key.fifths),
      keyChanged: !!prev && prev.key.fifths !== info.key.fifths,
      timeSpec: fmtTime(info),
      timeChanged: !!prev && fmtTime(prev) !== fmtTime(info),
      begBar: info.repeatStart ? "repeatBegin" : "single",
      endBar: info.repeatEnd ? "repeatEnd" : last ? "end" : "single",
      volta: vol[mi],
      eventCount: pm.events.filter((e) => !e.grace).length,
    };
  });
  return {
    part,
    staves,
    measures,
    ties: planTies(part),
    slurs: planSlurs(part),
    hairpins: opts.showDynamics ? planHairpins(part, staves) : [],
  };
}

function ghost(tick: number, d: DurationSpec): PlannedEvent {
  return {
    id: `ghost-${tick}-${d.code}`,
    kind: "ghost",
    tick,
    code: d.code,
    dots: d.dots,
    notes: [],
    wholeBar: false,
    grace: false,
    stem: 0,
    tuplet: null,
    lyric: null,
    articulations: [],
  };
}

/** Ties: each tie-start note to the next note of the same pitch in its voice and staff. */
export function planTies(part: Part): PlannedTie[] {
  const ties: PlannedTie[] = [];
  const open = new Map<string, { id: string }>(); // `${staff}:${voice}:${midi}` → from
  part.measures.forEach((pm) => {
    const events = [...pm.events].filter((e) => e.kind === "note" && !e.grace).sort((a, b) => a.tick - b.tick);
    for (const e of events) {
      for (const n of e.notes) {
        const k = `${e.staff}:${e.voice}:${pitchMidi(n.pitch)}`;
        if (n.tieStop) {
          const from = open.get(k);
          if (from) ties.push({ fromNote: from.id, toNote: n.id });
          open.delete(k);
        }
        if (n.tieStart) open.set(k, { id: n.id });
      }
    }
  });
  return ties;
}

/** Slurs per staff and voice: a stop closes the most recent open start. */
export function planSlurs(part: Part): PlannedSpan[] {
  const out: PlannedSpan[] = [];
  const open = new Map<string, string[]>();
  part.measures.forEach((pm) => {
    const events = pm.events.filter((e) => e.kind === "note" && !e.grace).sort((a, b) => a.tick - b.tick);
    for (const e of events) {
      const k = `${e.staff}:${e.voice}`;
      const stack = open.get(k) ?? [];
      if (e.slurStop && stack.length) {
        const from = stack.pop() as string;
        if (from !== e.id) out.push({ from, to: e.id, staff: e.staff });
      }
      if (e.slurStart) stack.push(e.id);
      open.set(k, stack);
    }
  });
  return out;
}

/** Hairpins: from the first note at/after the wedge start to the last note before its stop. */
export function planHairpins(part: Part, staves: number): PlannedHairpin[] {
  const out: PlannedHairpin[] = [];
  for (let s = 1; s <= staves; s++) {
    // Notes and wedges of this staff in performance-independent written order.
    const notes: { m: number; tick: number; id: string }[] = [];
    const wedges: { m: number; tick: number; type: string }[] = [];
    part.measures.forEach((pm, m) => {
      pm.events.filter((e) => e.staff === s && e.kind === "note" && !e.grace).forEach((e) => notes.push({ m, tick: e.tick, id: e.id }));
      pm.directions.filter((d) => d.staff === s && d.kind.type === "wedge").forEach((d) => wedges.push({ m, tick: d.tick, type: d.kind.value }));
    });
    notes.sort((a, b) => a.m - b.m || a.tick - b.tick);
    const at = (w: { m: number; tick: number }) => (n: { m: number; tick: number }) => n.m > w.m || (n.m === w.m && n.tick >= w.tick);
    let start: { m: number; tick: number; type: string } | null = null;
    for (const w of wedges) {
      if (w.type === "crescendo" || w.type === "diminuendo") start = w;
      else if (w.type === "stop" && start) {
        const from = notes.find(at(start));
        const before = notes.filter((n) => !at(w)(n) || (n.m === w.m && n.tick === w.tick));
        const to = before[before.length - 1];
        if (from && to && from.id !== to.id) out.push({ from: from.id, to: to.id, staff: s, type: start.type as PlannedHairpin["type"] });
        start = null;
      }
    }
  }
  return out;
}

// ---- line breaking -----------------------------------------------------------------

/**
 * Greedy line breaking. `widths[i]` is the natural content width of measure i;
 * `header(first)` the clef/key(/time) width at a system start. A measure with
 * `newSystem` starts a line when the line already has content. Every line has at
 * least one measure (a measure wider than the line gets a line of its own).
 */
export function breakLines(
  widths: number[],
  avail: number,
  header: (firstLine: boolean) => number,
  newSystem: boolean[] = [],
  honorHints = false,
): number[][] {
  const lines: number[][] = [];
  let cur: number[] = [];
  let used = 0;
  widths.forEach((w, i) => {
    const head = cur.length === 0 ? header(lines.length === 0) : 0;
    const forced = honorHints && newSystem[i] && cur.length > 0;
    if (cur.length > 0 && (forced || used + w > avail)) {
      lines.push(cur);
      cur = [];
      used = header(false);
    } else {
      used += head;
    }
    cur.push(i);
    used += w;
  });
  if (cur.length) lines.push(cur);
  return lines;
}

/** Which measure numbers to print. */
export function measureNumberLabels(
  measures: MeasureInfo[],
  lines: number[][],
  mode: "system" | "every" | "off",
): Map<number, string> {
  const out = new Map<number, string>();
  if (mode === "off") return out;
  const show = (i: number) => {
    const m = measures[i];
    if (m && !m.implicit && m.number && m.number !== "0") out.set(i, m.number);
  };
  if (mode === "every") measures.forEach((_, i) => i > 0 && show(i));
  else lines.forEach((l, li) => li > 0 && l.length && show(l[0]));
  return out;
}
