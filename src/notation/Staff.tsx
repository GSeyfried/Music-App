// Single-voice staff notation for takes, references and scale exercises,
// rendered with VexFlow (MIT; loaded lazily with its bundled Bravura font, so it
// works offline). planNotation (engrave.ts) decides tempo, meter, key, clef and
// note values; this file lays measures out in lines (widths follow content,
// lines are justified) and draws them in the theme's ink. Notes take the note
// color map only when notation.colorNotes is on.

import { useEffect, useMemo, useRef, useState } from "react";
import { getAppSetting, useAppSetting } from "../settings/appSettings";
import { noteColor } from "../settings/noteColors";
import { planNotation, type NotationPlan, type NotationSettings } from "./engrave";
import { MAJOR_BY_FIFTHS } from "./key";
import { loadVexFlow, useRedrawTriggers, type VF } from "./vexflow";
import { beamByBeat, breakLines, drawStave, drawTie, headerWidth as staveHeaderWidth, lineSpan, readInk, STAFF_SPACE, svgContext } from "./stave";
import type { QuantizeOptions, TimedNote } from "./quantize";

/** Layout constants, in unscaled VexFlow units (a staff space is 10). */
const MARGIN_X = 6;
/** Minimum note area of a measure, and extra room per note beyond VexFlow's minimum. */
const MIN_MEASURE_CONTENT = 70;
const PER_NOTE_PAD = 14;
/** The last line is stretched at most this much (a short last line stays natural). */
const LAST_LINE_MAX_STRETCH = 1.35;
/** Clearance above/below the staff lines of each system, in staff spaces. */
const MIN_CLEARANCE = 3;
const SYSTEM_GAP = 8;

type StaveNoteT = InstanceType<VF["StaveNote"]>;

interface Built {
  notes: StaveNoteT[];
  voice: InstanceType<VF["Voice"]>;
  beams: InstanceType<VF["Beam"]>[];
  content: number;
  minLine: number;
  maxLine: number;
}

function render(vf: VF, el: HTMLDivElement, plan: NotationPlan, scale: number, colorNotes: boolean, highlight: number | null) {
  const { StaveNote, Voice, Formatter, Accidental, Dot } = vf;
  el.innerHTML = "";
  const { ink, lines: lineInk, accent } = readInk(el);
  const pxWidth = Math.max(320, el.clientWidth || 600);
  const W = pxWidth / scale; // layout width in VexFlow units
  const clef = plan.clef === "treble8" ? "treble" : plan.clef;
  const colors = getAppSetting("notes.colorMap");
  const encoding = getAppSetting("notes.accuracyEncoding");
  const restKey = (dur: string) => {
    if (clef === "bass") return dur === "w" ? "f/3" : "d/3";
    return dur === "w" ? "d/5" : "b/4";
  };
  const keySpec = MAJOR_BY_FIFTHS[plan.key.fifths];
  const timeSpec = `${plan.beatsPerBar}/${plan.beatUnit}`;
  const clefAnnotation = plan.clef === "treble8" ? "8vb" : undefined;

  // 1. Build notes, voices and beams per measure and measure their natural width.
  // VexFlow notes keep the formatting state of their first Formatter, so the
  // measuring pass and the drawing pass each build their own notes.
  const build = (i: number): Built => {
    const m = plan.measures[i];
    const notes = m.map((e, j) => {
      const sp = plan.spelled[i][j];
      const isRest = e.kind === "rest";
      const n = new StaveNote({
        keys: [isRest ? restKey(e.duration) : (sp.key ?? "b/4")],
        duration: e.duration + (isRest ? "r" : ""),
        dots: e.dots,
        clef,
        autoStem: true,
        alignCenter: e.wholeBar === true,
      });
      if (!isRest && sp.accidental) n.addModifier(new Accidental(sp.accidental), 0);
      if (e.dots) Dot.buildAndAttach([n], { all: true });
      const c =
        highlight !== null && !isRest && e.source === highlight
          ? accent
          : colorNotes && !isRest && e.midi !== undefined
            ? noteColor(colors, e.midi, e.quality ?? 1, encoding)
            : ink;
      n.setStyle({ fillStyle: c, strokeStyle: c });
      n.setLedgerLineStyle({ fillStyle: lineInk, strokeStyle: lineInk });
      return n;
    });
    const voice = new Voice({ numBeats: plan.beatsPerBar, beatValue: plan.beatUnit }).setStrict(false).addTickables(notes);
    const beams = beamByBeat(vf, notes, { beats: plan.beatsPerBar, beatType: plan.beatUnit, ink });
    const minW = new Formatter().joinVoices([voice]).preCalculateMinTotalWidth([voice]);
    const span = lineSpan(notes);
    return { notes, voice, beams, content: Math.max(MIN_MEASURE_CONTENT, minW + PER_NOTE_PAD * notes.length), minLine: span.min, maxLine: span.max };
  };
  const built = plan.measures.map((_, i) => build(i));
  const drawn: StaveNoteT[][] = [];

  // 2. Header widths (clef + key, plus time signature on the first line).
  const headerWidth = (first: boolean) => staveHeaderWidth(vf, { clef, clefAnnotation, keySpec, timeSpec: first ? timeSpec : undefined }) + 8;
  const plainStart = staveHeaderWidth(vf, {}) + 4;
  const head0 = headerWidth(true);
  const headN = headerWidth(false);

  // 3. Break into lines (every measure after a line's first carries plainStart).
  const avail = W - 2 * MARGIN_X;
  const lineList = breakLines(
    built.map((b) => b.content + plainStart),
    avail,
    (first) => (first ? head0 : headN) - plainStart,
  );

  // 4. Vertical layout: room for ledger notes above/below each system.
  const systems = lineList.map((idx) => {
    const minLine = Math.min(...idx.map((i) => built[i].minLine));
    const maxLine = Math.max(...idx.map((i) => built[i].maxLine));
    const above = Math.max(MIN_CLEARANCE, maxLine - 5 + 2.5) * STAFF_SPACE;
    const below = Math.max(MIN_CLEARANCE, 1 - minLine + 2.5) * STAFF_SPACE;
    return { idx, above, below };
  });
  let y = 4;
  const tops: number[] = [];
  for (const s of systems) {
    tops.push(y + s.above); // y of the top staff line
    y += s.above + 4 * STAFF_SPACE + s.below + SYSTEM_GAP;
  }
  const H = y;

  const ctx = svgContext(vf, el, { width: pxWidth, height: Math.ceil(H * scale), scale, ink });

  // 5. Draw each system, justified.
  const lineOf = new Map<number, number>();
  systems.forEach((sys, li) => {
    const heads = sys.idx.map((_, k) => (k === 0 ? (li === 0 ? head0 : headN) : plainStart));
    const natural = sys.idx.reduce((s, i) => s + built[i].content, 0);
    const fixed = heads.reduce((a, b) => a + b, 0);
    let stretch = (avail - fixed) / natural;
    if (li === systems.length - 1) stretch = Math.min(stretch, LAST_LINE_MAX_STRETCH);
    stretch = Math.max(stretch, 0.5);
    let x = MARGIN_X;
    sys.idx.forEach((i, k) => {
      lineOf.set(i, li);
      const b = build(i);
      drawn[i] = b.notes;
      const width = heads[k] + built[i].content * stretch;
      // VexFlow places the top staff line 4 spaces below the stave's y.
      const stave = drawStave(
        vf,
        ctx,
        { x, y: tops[li] - 4 * STAFF_SPACE, width },
        {
          ...(k === 0 ? { clef, clefAnnotation, keySpec, timeSpec: li === 0 ? timeSpec : undefined } : {}),
          begBar: k > 0 ? "none" : undefined,
          endBar: i === built.length - 1 ? "end" : undefined,
        },
        { ink, lines: lineInk },
      );
      b.voice.setStave(stave);
      const justify = stave.getNoteEndX() - stave.getNoteStartX() - 12;
      new Formatter().joinVoices([b.voice]).format([b.voice], Math.max(20, justify));
      b.voice.draw(ctx, stave);
      b.beams.forEach((beam) => beam.setContext(ctx).draw());
      x += width;
    });
  });

  // 6. Ties (split into two half-ties across a line break).
  const flat: { note: StaveNoteT; bar: number; tie: boolean; rest: boolean }[] = [];
  plan.measures.forEach((m, i) => m.forEach((e, j) => flat.push({ note: drawn[i][j], bar: i, tie: e.tieToNext, rest: e.kind === "rest" })));
  flat.forEach((f, k) => {
    const next = flat[k + 1];
    if (!f.tie || !next || next.rest) return;
    drawTie(vf, ctx, { note: f.note, index: 0, line: lineOf.get(f.bar) ?? -1 }, { note: next.note, index: 0, line: lineOf.get(next.bar) ?? -1 });
  });
}

/** Notation settings a caller can pin instead of reading them (the setting-details staff preview, E10). */
export interface StaffOverrides {
  scale?: number;
  colorNotes?: boolean;
  meter?: NotationSettings["meter"];
  keySignature?: string;
  clef?: NotationSettings["clef"];
  minNote?: string;
  minRest?: string;
}

export function Staff({
  notes,
  options,
  label = "Notation",
  highlight = null,
  overrides,
}: {
  notes: TimedNote[];
  options: QuantizeOptions;
  label?: string;
  /** `TimedNote.source` to draw in the accent colour (e.g. the note to sing now). */
  highlight?: number | null;
  overrides?: StaffOverrides;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const colors = useAppSetting("notes.colorMap");
  const encoding = useAppSetting("notes.accuracyEncoding");
  const o = overrides ?? {};
  // Hooks always run; an override wins over the stored value.
  const stored = {
    colorNotes: useAppSetting("notation.colorNotes"),
    scale: useAppSetting("notation.scale"),
    meter: useAppSetting("notation.meter"),
    keySignature: useAppSetting("notation.keySignature"),
    clef: useAppSetting("notation.clef"),
    minNote: useAppSetting("notation.minNote"),
    minRest: useAppSetting("notation.minRest"),
  };
  const colorNotes = o.colorNotes ?? stored.colorNotes;
  const scale = o.scale ?? stored.scale;
  const meter = o.meter ?? stored.meter;
  const keySignature = o.keySignature ?? stored.keySignature;
  const clef = o.clef ?? stored.clef;
  const minNote = o.minNote ?? stored.minNote;
  const minRest = o.minRest ?? stored.minRest;
  const redraw = useRedrawTriggers(el);
  const plan = useMemo(
    () => planNotation(notes, options, { meter, keySignature, clef, minNote, minRest }),
    [notes, options, meter, keySignature, clef, minNote, minRest],
  );
  useEffect(() => {
    let cancelled = false;
    if (!el.current) return;
    if (plan.measures.length === 0) {
      el.current.innerHTML = "";
      return;
    }
    loadVexFlow()
      .then((mod) => {
        if (cancelled || !el.current) return;
        render(mod, el.current, plan, scale, colorNotes, highlight);
        setError(null);
      })
      .catch((e: unknown) => !cancelled && setError(String(e)));
    return () => {
      cancelled = true;
    };
  }, [plan, scale, colorNotes, colors, encoding, redraw, highlight]);
  return (
    <figure className="staff" aria-label={label}>
      <div ref={el} className="staff-canvas" />
      {notes.length === 0 && <figcaption className="hint">No notes to show yet.</figcaption>}
      {error && <figcaption className="inline-warning">Notation could not be drawn: {error}</figcaption>}
    </figure>
  );
}
