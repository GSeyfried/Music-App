// VexFlow drawing of a PartPlan (layout.ts). Draws once per layout change and
// returns handles (note heads by ScoreNote id, event positions, measure boxes)
// so cursor, marks and selection can be restyled without redrawing.

import {
  breakLines,
  measureNumberLabels,
  type BarType,
  type PartPlan,
  type PlannedEvent,
  type PlannedMeasure,
  type PlannedStaff,
} from "./layout";

type VF = typeof import("vexflow");
type StaveT = InstanceType<VF["Stave"]>;
type NoteT = InstanceType<VF["StaveNote"]>;
type TickableT = InstanceType<VF["Note"]>;
type VoiceT = InstanceType<VF["Voice"]>;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RenderResult {
  /** Drawing size in CSS pixels. */
  width: number;
  height: number;
  /** ScoreNote id → note-head SVG groups. */
  noteHeads: Map<string, Element[]>;
  /** ScoreEvent id → stave-note SVG group. */
  eventEls: Map<string, Element>;
  /** ScoreEvent id → cursor x and its system's vertical span (px). */
  eventPos: Map<string, { x: number; top: number; bottom: number; system: number }>;
  /** Measure index → box covering all staves of that measure (px). */
  measures: Map<number, Box & { system: number }>;
  /** Measures that could not be drawn. */
  warnings: number;
}

export interface RenderOptions {
  scale: number;
  measureNumbers: "system" | "every" | "off";
  ink: string;
  lineInk: string;
}

const MARGIN_X = 8;
/** Room left of a grand staff for its brace. */
const BRACE_ROOM = 16;
/** A piece that fits on one line may stretch this much beyond its natural width. */
const SINGLE_LINE_MAX_STRETCH = 2.2;
const STAFF_SPACE = 10;
const MIN_MEASURE = 60;
const PER_NOTE_PAD = 10;
const LAST_LINE_MAX_STRETCH = 1.3;
const MIN_CLEARANCE = 3; // staff spaces
const SYSTEM_GAP = 10;
const LYRIC_ROOM = 2.2; // staff spaces per lyric/dynamics line

const ARTICULATION: Record<string, string> = {
  staccato: "a.",
  accent: "a>",
  tenuto: "a-",
  staccatissimo: "av",
  "strong-accent": "a^",
  fermata: "a@a",
};

function barType(vf: VF, t: BarType): number {
  const B = vf.Barline.type;
  return { single: B.SINGLE, double: B.DOUBLE, end: B.END, repeatBegin: B.REPEAT_BEGIN, repeatEnd: B.REPEAT_END, none: B.NONE }[t];
}

interface BuiltStaff {
  staff: PlannedStaff;
  voices: VoiceT[];
  beams: InstanceType<VF["Beam"]>[];
  tuplets: InstanceType<VF["Tuplet"]>[];
  /** Drawable notes by planned event id. */
  notes: Map<string, NoteT>;
  minLine: number;
  maxLine: number;
  hasText: number;
}

interface Built {
  staves: BuiltStaff[];
  content: number;
}

function buildMeasure(vf: VF, m: PlannedMeasure, ink: string, lineInk: string): Built {
  const { StaveNote, GhostNote, GraceNote, GraceNoteGroup, Voice, Formatter, Accidental, Dot, Beam, Tuplet, Fraction, Annotation, Articulation } = vf;
  const [beats, beatType] = m.timeSpec.split("/").map(Number);
  const compound = beatType >= 8 && beats % 3 === 0 && beats > 3;
  const groups = [compound ? new Fraction(3, beatType) : new Fraction(1, beatType)];
  const staves: BuiltStaff[] = m.staves.map((st) => {
    const notes = new Map<string, NoteT>();
    const beams: InstanceType<VF["Beam"]>[] = [];
    const tuplets: InstanceType<VF["Tuplet"]>[] = [];
    let minLine = 1;
    let maxLine = 5;
    let hasText = 0;
    const clef = st.clef.name;
    const voices = st.voices.map((pv) => {
      const tickables: TickableT[] = [];
      let graces: InstanceType<VF["GraceNote"]>[] = [];
      let tupletRun: NoteT[] = [];
      const make = (e: PlannedEvent): NoteT => {
        const isRest = e.kind === "rest";
        const keys = isRest ? [e.restKey ?? "b/4"] : e.notes.map((n) => n.key);
        const n = new StaveNote({
          keys,
          duration: e.code + (isRest ? "r" : ""),
          dots: e.dots,
          clef,
          autoStem: e.stem === 0,
          stemDirection: e.stem === 0 ? undefined : e.stem,
          alignCenter: e.wholeBar,
        });
        if (!isRest) e.notes.forEach((pn, i) => pn.accidental && n.addModifier(new Accidental(pn.accidental), i));
        if (e.dots) Dot.buildAndAttach([n], { all: true });
        for (const a of e.articulations) if (ARTICULATION[a]) n.addModifier(new Articulation(ARTICULATION[a]), 0);
        if (e.lyric) {
          n.addModifier(new Annotation(e.lyric).setFont("Arial", 11).setVerticalJustification(Annotation.VerticalJustify.BOTTOM), 0);
          hasText = Math.max(hasText, 1);
        }
        n.setStyle({ fillStyle: ink, strokeStyle: ink });
        n.setLedgerLineStyle({ fillStyle: lineInk, strokeStyle: lineInk });
        return n;
      };
      for (const e of pv.events) {
        if (e.kind === "ghost") {
          tickables.push(new GhostNote(e.code));
          continue;
        }
        if (e.grace && e.kind === "note") {
          const g = new GraceNote({ keys: e.notes.map((n) => n.key), duration: e.code === "w" || e.code === "h" || e.code === "q" ? "8" : e.code, slash: true, clef });
          e.notes.forEach((pn, i) => pn.accidental && g.addModifier(new Accidental(pn.accidental), i));
          g.setStyle({ fillStyle: ink, strokeStyle: ink });
          graces.push(g);
          continue;
        }
        const n = make(e);
        if (graces.length && e.kind === "note") {
          n.addModifier(new GraceNoteGroup(graces, false).beamNotes(), 0);
          graces = [];
        }
        notes.set(e.id, n);
        tickables.push(n);
        if (e.tuplet) {
          if (e.tuplet.start || tupletRun.length === 0) tupletRun = [];
          tupletRun.push(n);
          if (e.tuplet.stop) {
            tuplets.push(
              new Tuplet(tupletRun, { numNotes: e.tuplet.actual, notesOccupied: e.tuplet.normal, bracketed: true, ratioed: false }),
            );
            tupletRun = [];
          }
        }
        if (e.kind === "note") {
          for (const p of n.getKeyProps()) {
            minLine = Math.min(minLine, p.line);
            maxLine = Math.max(maxLine, p.line);
          }
        }
      }
      if (tupletRun.length > 1) {
        const t = pv.events.find((e) => e.tuplet)?.tuplet;
        tuplets.push(new Tuplet(tupletRun, { numNotes: t?.actual ?? 3, notesOccupied: t?.normal ?? 2, bracketed: true }));
      }
      const beamable = tickables.filter((t): t is NoteT => t instanceof StaveNote && !(t as NoteT).isRest());
      const stemSet = pv.events.some((e) => e.stem !== 0);
      const vb = Beam.generateBeams(beamable, { groups, beamRests: false, maintainStemDirections: stemSet });
      vb.forEach((b) => b.setStyle({ fillStyle: ink, strokeStyle: ink }));
      beams.push(...vb);
      const voice = new Voice({ numBeats: beats, beatValue: beatType }).setStrict(false);
      voice.addTickables(tickables);
      return voice;
    });
    // Dynamics and words: attach to the first note at or after their tick in the first voice.
    const first = st.voices[0];
    for (const t of st.texts) {
      const target = first?.events.find((e) => e.kind !== "ghost" && !e.grace && e.tick >= t.tick) ?? first?.events.find((e) => e.kind !== "ghost");
      const n = target ? notes.get(target.id) : undefined;
      if (!n) continue;
      const a = new Annotation(t.text)
        .setFont("Times New Roman", t.dynamic ? 13 : 11, t.dynamic ? "bold" : "normal", "italic")
        .setVerticalJustification(Annotation.VerticalJustify.BOTTOM);
      n.addModifier(a, 0);
      hasText = 2;
    }
    return { staff: st, voices, beams, tuplets, notes, minLine, maxLine, hasText };
  });
  const all = staves.flatMap((s) => s.voices);
  const f = new Formatter();
  staves.forEach((s) => s.voices.length && f.joinVoices(s.voices));
  const minW = all.length ? f.preCalculateMinTotalWidth(all) : 0;
  const content = Math.max(MIN_MEASURE * (m.info.duration > 0 ? 1 : 0.5), minW + PER_NOTE_PAD * Math.max(1, m.eventCount));
  return { staves, content };
}

/** Draw `plan` into `el` (replacing its contents). Never throws for a bad measure. */
export function renderPlan(vf: VF, el: HTMLDivElement, plan: PartPlan, opts: RenderOptions): RenderResult {
  const { Renderer, Stave, StaveConnector, StaveTie, Formatter, Curve, StaveHairpin } = vf;
  el.innerHTML = "";
  const { scale, ink, lineInk } = opts;
  const pxWidth = Math.max(280, el.clientWidth || 640);
  const W = pxWidth / scale;
  const nStaves = plan.staves;
  const left = MARGIN_X + (nStaves > 1 ? BRACE_ROOM : 0);
  const avail = W - left - MARGIN_X;
  const result: RenderResult = {
    width: pxWidth,
    height: 0,
    noteHeads: new Map(),
    eventEls: new Map(),
    eventPos: new Map(),
    measures: new Map(),
    warnings: 0,
  };

  // 1. Build every measure once to measure it.
  const safeBuild = (m: PlannedMeasure): Built | null => {
    try {
      return buildMeasure(vf, m, ink, lineInk);
    } catch {
      return null;
    }
  };
  const sizes = plan.measures.map((m) => safeBuild(m)?.content ?? MIN_MEASURE);

  // 2. Header widths.
  const first = plan.measures[0];
  const headerWidth = (m: PlannedMeasure | undefined, withTime: boolean) => {
    if (!m) return 0;
    let w = 0;
    for (const st of m.staves) {
      const s = new Stave(0, 0, 400).addClef(st.clef.name, "default", st.clef.annotation);
      if (m.keySpec !== "C") s.addKeySignature(m.keySpec);
      if (withTime) s.addTimeSignature(m.timeSpec);
      w = Math.max(w, s.getNoteStartX());
    }
    return w + 6;
  };
  const head0 = headerWidth(first, true);
  const headN = headerWidth(first, false);
  const lines = breakLines(sizes, avail, (firstLine) => (firstLine ? head0 : headN), plan.measures.map((m) => m.info.newSystem), false);
  const numbers = measureNumberLabels(
    plan.measures.map((m) => m.info),
    lines,
    opts.measureNumbers,
  );

  // 3. Build for drawing, and compute vertical space per system.
  const systems = lines.map((idx) => {
    const built = idx.map((i) => safeBuild(plan.measures[i]));
    const staffRoom = Array.from({ length: nStaves }, (_, s) => {
      const mins = built.map((b) => b?.staves[s]?.minLine ?? 1);
      const maxs = built.map((b) => b?.staves[s]?.maxLine ?? 5);
      const text = Math.max(0, ...built.map((b) => b?.staves[s]?.hasText ?? 0));
      const hasVolta = s === 0 && idx.some((i) => plan.measures[i].volta);
      return {
        above: (Math.max(MIN_CLEARANCE, Math.max(...maxs) - 5 + 2) + (hasVolta ? 2.5 : 0)) * STAFF_SPACE,
        below: (Math.max(MIN_CLEARANCE, 1 - Math.min(...mins) + 2) + text * LYRIC_ROOM) * STAFF_SPACE,
      };
    });
    return { idx, built, staffRoom };
  });
  let y = 6;
  const layoutY = systems.map((sys) => {
    const tops: number[] = [];
    sys.staffRoom.forEach((r, s) => {
      if (s === 0) y += r.above;
      else y += Math.max(r.above, sys.staffRoom[s - 1].below);
      tops.push(y);
      y += 4 * STAFF_SPACE;
    });
    const last = sys.staffRoom[sys.staffRoom.length - 1];
    const top = tops[0] - 2 * STAFF_SPACE;
    const bottom = tops[tops.length - 1] + 4 * STAFF_SPACE + 2 * STAFF_SPACE;
    y += last.below + SYSTEM_GAP;
    return { tops, top, bottom };
  });
  const H = y;

  const renderer = new Renderer(el, Renderer.Backends.SVG);
  renderer.resize(pxWidth, Math.ceil(H * scale));
  const ctx = renderer.getContext();
  ctx.scale(scale, scale);
  ctx.setFillStyle(ink);
  ctx.setStrokeStyle(ink);
  result.height = Math.ceil(H * scale);

  const drawnNotes = new Map<string, { note: NoteT; noteIds: string[] }>();
  /** Event id → (system, staff) and per (system, staff) drawn notes in order, for slurs/hairpins. */
  const eventPlace = new Map<string, { system: number; staff: number }>();
  const lineNotes = new Map<string, NoteT[]>();
  const voltaBoxes: { x: number; w: number; y: number; kind: string; label: string }[] = [];
  const lineOfMeasure = new Map<number, number>();

  // 4. Draw systems.
  systems.forEach((sys, li) => {
    const { tops, top, bottom } = layoutY[li];
    const heads = sys.idx.map((i, k) => {
      if (k > 0) return 0;
      return headerWidth(plan.measures[i], li === 0);
    });
    const natural = sys.idx.reduce((s, i) => s + sizes[i], 0);
    const fixed = heads.reduce((a, b) => a + b, 0) + 8 * sys.idx.length;
    // Fill the line; the last line keeps close to its natural width. Never
    // wider than the line, even if notes must be squeezed.
    let stretch = Math.max(0.05, (avail - fixed) / Math.max(1, natural));
    if (li === systems.length - 1) {
      stretch = Math.min(stretch, systems.length === 1 ? SINGLE_LINE_MAX_STRETCH : LAST_LINE_MAX_STRETCH);
    }
    let x = left;
    sys.idx.forEach((mi, k) => {
      const m = plan.measures[mi];
      lineOfMeasure.set(mi, li);
      const b = sys.built[k];
      const width = heads[k] + 8 + sizes[mi] * stretch;
      const staves: StaveT[] = [];
      m.staves.forEach((st, s) => {
        const stave = new Stave(x, tops[s] - 4 * STAFF_SPACE, width);
        const systemStart = k === 0;
        if (systemStart) {
          stave.addClef(st.clef.name, "default", st.clef.annotation);
          if (m.keySpec !== "C") stave.addKeySignature(m.keySpec);
          if (li === 0) stave.addTimeSignature(m.timeSpec);
        } else {
          if (st.clefChanged) stave.addClef(st.clef.name, "small", st.clef.annotation);
          if (m.keyChanged) stave.addKeySignature(m.keySpec);
          if (m.timeChanged) stave.addTimeSignature(m.timeSpec);
        }
        if (systemStart && li > 0 && m.timeChanged) stave.addTimeSignature(m.timeSpec);
        stave.setBegBarType(barType(vf, m.begBar === "repeatBegin" ? "repeatBegin" : systemStart ? "single" : "none"));
        stave.setEndBarType(barType(vf, m.endBar));
        stave.setStyle({ strokeStyle: lineInk, fillStyle: ink });
        stave.setContext(ctx).draw();
        staves.push(stave);
      });
      if (m.volta) voltaBoxes.push({ x, w: width, y: tops[0] - sys.staffRoom[0].above + 6, kind: m.volta.kind, label: m.volta.label });
      if (staves.length > 1) {
        new StaveConnector(staves[0], staves[staves.length - 1]).setType("singleRight").setContext(ctx).draw();
        if (k === 0) {
          new StaveConnector(staves[0], staves[staves.length - 1]).setType("singleLeft").setContext(ctx).draw();
          new StaveConnector(staves[0], staves[staves.length - 1]).setType("brace").setContext(ctx).draw();
        }
      }
      const label = numbers.get(mi);
      if (label) {
        ctx.save();
        ctx.setFont("Arial", 9, "normal", "italic");
        ctx.setFillStyle(lineInk);
        ctx.fillText(label, x + 2, tops[0] - 4 * STAFF_SPACE + 12);
        ctx.restore();
      }
      // Notes.
      if (!b) {
        result.warnings++;
      } else {
        try {
          const f = new Formatter();
          b.staves.forEach((bs, s) => {
            bs.voices.forEach((v) => v.setStave(staves[s]));
            if (bs.voices.length) f.joinVoices(bs.voices);
          });
          const all = b.staves.flatMap((bs) => bs.voices);
          const justify = staves[0].getNoteEndX() - staves[0].getNoteStartX() - 10;
          if (all.length) f.format(all, Math.max(20, justify));
          b.staves.forEach((bs, s) => {
            // Ids for restyling: events on the stave-note group, ScoreNote ids on note heads.
            for (const ev of bs.staff.voices.flatMap((v) => v.events)) {
              const n = bs.notes.get(ev.id);
              if (!n) continue;
              n.setAttribute("id", `ev-${ev.id}`);
              const sorted = (n as unknown as { sortedKeyProps?: { index: number }[] }).sortedKeyProps ?? [];
              const up = n.getStemDirection() === 1;
              n.noteHeads.forEach((h, k) => {
                const sk = sorted[up ? k : sorted.length - 1 - k];
                const pn = ev.notes[sk ? sk.index : k];
                if (pn) h.setAttribute("id", `nh-${pn.id}`);
              });
              drawnNotes.set(ev.id, { note: n, noteIds: ev.notes.map((p) => p.id) });
              if (ev.kind === "note" && !ev.grace) {
                eventPlace.set(ev.id, { system: li, staff: s });
                const key = `${li}:${s}`;
                const list = lineNotes.get(key) ?? [];
                list.push(n);
                lineNotes.set(key, list);
              }
            }
            bs.voices.forEach((v) => v.draw(ctx, staves[s]));
            bs.beams.forEach((beam) => beam.setContext(ctx).draw());
            bs.tuplets.forEach((t) => t.setContext(ctx).draw());
          });
          for (const bs of b.staves) {
            for (const ev of bs.staff.voices.flatMap((v) => v.events)) {
              const n = bs.notes.get(ev.id);
              if (!n) continue;
              result.eventPos.set(ev.id, {
                x: (n.getAbsoluteX() + 5) * scale,
                top: top * scale,
                bottom: bottom * scale,
                system: li,
              });
            }
          }
        } catch {
          result.warnings++;
        }
      }
      result.measures.set(mi, {
        x: x * scale,
        y: top * scale,
        w: width * scale,
        h: (bottom - top) * scale,
        system: li,
      });
      x += width;
    });
  });

  // 5. Ties (half ties across a line break).
  const noteIndex = new Map<string, { evId: string; index: number }>();
  for (const [evId, v] of drawnNotes) v.noteIds.forEach((nid, index) => noteIndex.set(nid, { evId, index }));
  for (const t of plan.ties) {
    const a = findNote(drawnNotes, t.fromNote);
    const b = findNote(drawnNotes, t.toNote);
    try {
      if (a && b && a.measureLine === b.measureLine) {
        new StaveTie({ firstNote: a.note, lastNote: b.note, firstIndexes: [a.index], lastIndexes: [b.index] }).setContext(ctx).draw();
      } else {
        if (a) new StaveTie({ firstNote: a.note, lastNote: null, firstIndexes: [a.index], lastIndexes: [a.index] }).setContext(ctx).draw();
        if (b) new StaveTie({ firstNote: null, lastNote: b.note, firstIndexes: [b.index], lastIndexes: [b.index] }).setContext(ctx).draw();
      }
    } catch {
      // A tie between notes VexFlow could not place: skip it.
    }
  }

  // 6. Volta brackets above the top staff (drawn here: VexFlow's Volta measures
  // its width from the stave's modifier shift and breaks after a system's first measure).
  ctx.save();
  ctx.setFillStyle(ink);
  ctx.setFont("Times New Roman", 11, "bold");
  for (const v of voltaBoxes) {
    const hook = 12;
    const x0 = v.x + 2;
    const x1 = v.x + v.w - 3;
    ctx.fillRect(x0, v.y, x1 - x0, 1);
    if (v.kind === "begin" || v.kind === "beginEnd") {
      ctx.fillRect(x0, v.y, 1, hook);
      ctx.fillText(v.label, x0 + 5, v.y + 11);
    }
    if (v.kind === "end" || v.kind === "beginEnd") ctx.fillRect(x1, v.y, 1, hook);
  }
  ctx.restore();

  // 7. Slurs and hairpins; split into two halves across a line break.
  const pieces = (from: string, to: string): [NoteT | undefined, NoteT | undefined][] => {
    const a = drawnNotes.get(from)?.note;
    const b = drawnNotes.get(to)?.note;
    const pa = eventPlace.get(from);
    const pb = eventPlace.get(to);
    if (!a || !b || !pa || !pb) return [];
    if (pa.system === pb.system) return [[a, b]];
    const la = lineNotes.get(`${pa.system}:${pa.staff}`) ?? [];
    const lb = lineNotes.get(`${pb.system}:${pb.staff}`) ?? [];
    return [
      [a, la[la.length - 1]],
      [lb[0], b],
    ];
  };
  for (const sl of plan.slurs) {
    for (const [a, b] of pieces(sl.from, sl.to)) {
      try {
        if (a && b && a !== b) {
          const up = a.getStemDirection() === 1;
          new Curve(a, b, { thickness: 1.5, yShift: up ? 8 : -8, invert: false })
            .setStyle({ fillStyle: ink, strokeStyle: ink })
            .setContext(ctx)
            .draw();
        }
      } catch {
        // Skip a slur VexFlow cannot place.
      }
    }
  }
  for (const h of plan.hairpins) {
    for (const [a, b] of pieces(h.from, h.to)) {
      try {
        if (a && b && a !== b) {
          const pin = new StaveHairpin({ firstNote: a, lastNote: b }, h.type === "crescendo" ? StaveHairpin.type.CRESC : StaveHairpin.type.DECRESC);
          pin.setPosition(vf.Modifier.Position.BELOW);
          pin.setRenderOptions({ height: 8, yShift: 6, leftShiftPx: 0, rightShiftPx: 0, rightShiftTicks: 0, leftShiftTicks: 0 });
          pin.setStyle({ fillStyle: ink, strokeStyle: ink });
          pin.setContext(ctx).draw();
        }
      } catch {
        // Skip a hairpin VexFlow cannot place.
      }
    }
  }

  // 8. Handles for restyling.
  const svg = el.querySelector("svg");
  if (svg) {
    for (const [evId] of drawnNotes) {
      const g = svg.querySelector(`[id="vf-ev-${cssId(evId)}"]`);
      if (g) result.eventEls.set(evId, g);
    }
    svg.querySelectorAll('[id^="vf-nh-"]').forEach((h) => {
      const id = h.id.slice("vf-nh-".length);
      const list = result.noteHeads.get(id) ?? [];
      list.push(h);
      result.noteHeads.set(id, list);
    });
  }
  return result;

  function findNote(map: Map<string, { note: NoteT; noteIds: string[] }>, noteId: string) {
    const hit = noteIndex.get(noteId);
    const v = hit && map.get(hit.evId);
    if (!hit || !v) return null;
    const m = /-m(\d+)-/.exec(hit.evId);
    const mi = m ? Number(m[1]) : -1;
    return { note: v.note, index: hit.index, measureLine: lineOfMeasure.get(mi) ?? -1 };
  }
}

function cssId(id: string): string {
  return id.replace(/"/g, '\\"');
}
