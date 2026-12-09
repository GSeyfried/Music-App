// Shared stave building for every VexFlow view (notation/Staff for takes,
// score/render for MusicXML, theory/TheoryStaff for spelled pitches and
// games/BeatNotation for percussion). Inputs differ per view; ink, the SVG
// context, clef/key/time decoration, barlines, beaming by beat groups, grand
// staff connectors, line breaking and ties are built here once
// (DRIFT_AUDIT.md step 8).

import type { VF } from "./vexflow";

type StaveT = InstanceType<VF["Stave"]>;
type StaveNoteT = InstanceType<VF["StaveNote"]>;
type BeamT = InstanceType<VF["Beam"]>;
type ContextT = ReturnType<InstanceType<VF["Renderer"]>["getContext"]>;

/** A staff space in VexFlow units. */
export const STAFF_SPACE = 10;

export interface Ink {
  /** Notes, clefs, text. */
  ink: string;
  /** Staff and ledger lines. */
  lines: string;
  accent: string;
}

/** Theme colours for notation, read from the element's CSS tokens. */
export function readInk(el: HTMLElement, contrast: "normal" | "high" = "normal"): Ink {
  const cs = getComputedStyle(el);
  const v = (name: string) => cs.getPropertyValue(name).trim();
  const ink = v("--text") || cs.color || "#000";
  return { ink, lines: contrast === "high" ? ink : v("--text-dim") || ink, accent: v("--accent") || "#2a9d8f" };
}

/** An SVG renderer sized in CSS pixels, scaled, with the ink set. Replaces `el`'s contents. */
export function svgContext(vf: VF, el: HTMLElement, o: { width: number; height: number; scale?: number; ink: string }): ContextT {
  el.replaceChildren();
  const renderer = new vf.Renderer(el as HTMLDivElement, vf.Renderer.Backends.SVG);
  renderer.resize(o.width, o.height);
  const ctx = renderer.getContext();
  if (o.scale && o.scale !== 1) ctx.scale(o.scale, o.scale);
  ctx.setFillStyle(o.ink);
  ctx.setStrokeStyle(o.ink);
  return ctx;
}

export type BarKind = "single" | "double" | "end" | "repeatBegin" | "repeatEnd" | "none";

export function barType(vf: VF, t: BarKind): number {
  const B = vf.Barline.type;
  return { single: B.SINGLE, double: B.DOUBLE, end: B.END, repeatBegin: B.REPEAT_BEGIN, repeatEnd: B.REPEAT_END, none: B.NONE }[t];
}

export interface StaveDecoration {
  clef?: string;
  clefAnnotation?: string;
  /** "small" for a mid-line clef change. */
  clefSize?: "default" | "small";
  /** VexFlow key spec ("C" draws nothing). */
  keySpec?: string;
  /** "4/4", or a VexFlow symbol such as "C". */
  timeSpec?: string;
  begBar?: BarKind;
  endBar?: BarKind;
}

/** Add clef, key, time and barlines to a stave (before drawing). */
export function decorateStave(vf: VF, stave: StaveT, d: StaveDecoration): StaveT {
  if (d.clef) stave.addClef(d.clef, d.clefSize ?? "default", d.clefAnnotation);
  if (d.keySpec && d.keySpec !== "C") stave.addKeySignature(d.keySpec);
  if (d.timeSpec) stave.addTimeSignature(d.timeSpec);
  if (d.begBar) stave.setBegBarType(barType(vf, d.begBar));
  if (d.endBar) stave.setEndBarType(barType(vf, d.endBar));
  return stave;
}

/** Build, style and draw a stave. */
export function drawStave(
  vf: VF,
  ctx: ContextT,
  box: { x: number; y: number; width: number },
  d: StaveDecoration,
  ink: Pick<Ink, "ink" | "lines">,
): StaveT {
  const stave = decorateStave(vf, new vf.Stave(box.x, box.y, box.width), d);
  stave.setStyle({ strokeStyle: ink.lines, fillStyle: ink.ink });
  stave.setContext(ctx).draw();
  return stave;
}

/** Where notes start on a stave with this decoration (the header width). */
export function headerWidth(vf: VF, d: StaveDecoration): number {
  return decorateStave(vf, new vf.Stave(0, 0, 400), { clef: d.clef, clefAnnotation: d.clefAnnotation, keySpec: d.keySpec, timeSpec: d.timeSpec }).getNoteStartX();
}

/**
 * Beam groups for a time signature as [numerator, denominator] whole-note
 * fractions: one group per beat in simple time (quarter beats in 2/2), dotted
 * beats in compound time (6/8 → 3/8 + 3/8), the whole bar in 2/8 and 3/8, and
 * twos then a three in odd eighth meters (5/8 → 2+3, 7/8 → 2+2+3).
 */
export function beatGroups(beats: number, beatType: number): [number, number][] {
  if (beatType <= 4) return [[1, Math.max(4, beatType)]];
  if (beats % 3 === 0) return [[3, beatType]];
  if (beats <= 3) return [[beats, beatType]];
  const groups: [number, number][] = [];
  let left = beats;
  while (left > 0) {
    const g = left === 3 ? 3 : 2;
    groups.push([g, beatType]);
    left -= g;
  }
  return groups;
}

/**
 * Beam the notes of one voice by beat groups (rests break beams). Call before
 * formatting so beamed notes drop their flags. Returns the beams to draw after
 * the voice.
 */
export function beamByBeat(
  vf: VF,
  notes: readonly InstanceType<VF["Note"]>[],
  o: { beats: number; beatType: number; ink: string; maintainStemDirections?: boolean },
): BeamT[] {
  const beamable = notes.filter((n): n is StaveNoteT => n instanceof vf.StaveNote && !n.isRest());
  const groups = beatGroups(o.beats, o.beatType).map(([n, d]) => new vf.Fraction(n, d));
  const beams = vf.Beam.generateBeams(beamable, { groups, beamRests: false, maintainStemDirections: o.maintainStemDirections ?? false });
  beams.forEach((b) => b.setStyle({ fillStyle: o.ink, strokeStyle: o.ink }));
  return beams;
}

/** Brace and left/right lines joining the staves of a system (left side only at a system start). */
export function connectStaves(vf: VF, ctx: ContextT, top: StaveT, bottom: StaveT, o: { systemStart: boolean; right?: boolean }): void {
  const join = (type: "brace" | "singleLeft" | "singleRight") => new vf.StaveConnector(top, bottom).setType(type).setContext(ctx).draw();
  if (o.right !== false) join("singleRight");
  if (o.systemStart) {
    join("singleLeft");
    join("brace");
  }
}

/** A tie, or two half ties when the notes are on different lines. Never throws. */
export function drawTie(
  vf: VF,
  ctx: ContextT,
  a: { note: StaveNoteT; index: number; line: number } | null,
  b: { note: StaveNoteT; index: number; line: number } | null,
): void {
  try {
    if (a && b && a.line === b.line) {
      new vf.StaveTie({ firstNote: a.note, lastNote: b.note, firstIndexes: [a.index], lastIndexes: [b.index] }).setContext(ctx).draw();
      return;
    }
    if (a) new vf.StaveTie({ firstNote: a.note, lastNote: null, firstIndexes: [a.index], lastIndexes: [a.index] }).setContext(ctx).draw();
    if (b) new vf.StaveTie({ firstNote: null, lastNote: b.note, firstIndexes: [b.index], lastIndexes: [b.index] }).setContext(ctx).draw();
  } catch {
    // A tie VexFlow could not place: skip it.
  }
}

/**
 * Greedy line breaking: measure widths (without headers) into lines no wider
 * than `avail`, adding `header(firstLine)` at the start of each line. With
 * `honorHints`, `newSystem[i]` forces a break before measure i.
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

/** Staff-line span of the drawn notes' heads (VexFlow lines: 1 bottom … 5 top). */
export function lineSpan(notes: readonly StaveNoteT[], base: { min: number; max: number } = { min: 1, max: 5 }): { min: number; max: number } {
  let { min, max } = base;
  for (const n of notes) {
    if (n.isRest()) continue;
    for (const p of n.getKeyProps()) {
      min = Math.min(min, p.line);
      max = Math.max(max, p.line);
    }
  }
  return { min, max };
}
