import { describe, expect, it } from "vitest";
import { breakLines } from "../notation/stave";
import { fitScale } from "./render";
import { createElement } from "react";
import { render } from "@testing-library/react";
import {
  accidentalsFor,
  clefSpec,
  durationFromQuarters,
  durationSpec,
  endBarFor,
  gapCodes,
  keyAlters,
  keySpec,
  measureNumberLabels,
  planPart,
  planTies,
  voltas,
} from "./layout";
import { ScoreView } from "./ScoreView";
import { renderPlan } from "./render";
import { TICKS_PER_QUARTER, type Score, type ScoreEvent } from "./types";
import melodyJson from "./fixtures/melody.score.json";
import repeatsJson from "./fixtures/repeats.score.json";
import pianoJson from "./fixtures/piano.score.json";

const melody = melodyJson as unknown as Score;
const repeats = repeatsJson as unknown as Score;
const piano = pianoJson as unknown as Score;
const Q = TICKS_PER_QUARTER;

function ev(partial: Partial<ScoreEvent>): ScoreEvent {
  return {
    id: "e",
    kind: "note",
    voice: 1,
    staff: 1,
    tick: 0,
    duration: Q,
    noteType: null,
    dots: 0,
    tuplet: null,
    grace: false,
    cue: false,
    measureRest: false,
    notes: [],
    articulations: [],
    slurStart: false,
    slurStop: false,
    lyrics: [],
    ...partial,
  };
}

describe("durations", () => {
  it("uses the notated type when given", () => {
    expect(durationSpec(ev({ noteType: "half", dots: 1, duration: 3 * Q }))).toEqual({ code: "h", dots: 1 });
    expect(durationSpec(ev({ noteType: "16th" }))).toEqual({ code: "16", dots: 0 });
  });
  it("derives from ticks, undoing tuplets", () => {
    expect(durationSpec(ev({ duration: 1.5 * Q }))).toEqual({ code: "q", dots: 1 });
    expect(durationSpec(ev({ duration: Q / 3, tuplet: { actual: 3, normal: 2, start: true, stop: false } }))).toEqual({ code: "8", dots: 0 });
    expect(durationFromQuarters(3.5)).toEqual({ code: "h", dots: 2 });
  });
  it("splits gaps into ghost values", () => {
    expect(gapCodes(3 * Q).map((d) => d.code)).toEqual(["h", "q"]);
    expect(gapCodes(Q / 2 + Q / 4).map((d) => d.code)).toEqual(["8", "16"]);
  });
});

describe("keys and clefs", () => {
  it("key specs and implied alterations", () => {
    expect(keySpec(2)).toBe("D");
    expect(keySpec(-1)).toBe("F");
    expect(keyAlters(2)).toMatchObject({ F: 1, C: 1, G: 0 });
    expect(keyAlters(-3)).toMatchObject({ B: -1, E: -1, A: -1, D: 0 });
  });
  it("maps clefs, including octave clefs", () => {
    expect(clefSpec({ sign: "g", line: 2, octaveChange: 0 }).name).toBe("treble");
    expect(clefSpec({ sign: "f", line: 4, octaveChange: 0 }).name).toBe("bass");
    expect(clefSpec({ sign: "c", line: 3, octaveChange: 0 }).name).toBe("alto");
    expect(clefSpec({ sign: "c", line: 4, octaveChange: 0 }).name).toBe("tenor");
    const t8 = clefSpec({ sign: "g", line: 2, octaveChange: -1 });
    expect(t8).toEqual({ name: "treble", annotation: "8vb", displayShift: 1 });
    expect(clefSpec(undefined).name).toBe("treble");
  });
});

describe("accidentals", () => {
  const n = (id: string, step: string, alter: number, octave = 4, tieStop = false) => ({
    id,
    pitch: { step, alter, octave },
    tieStart: false,
    tieStop,
  });
  it("shows signs against the key and earlier notes in the bar", () => {
    const events = [
      ev({ id: "a", tick: 0, notes: [n("a", "F", 1)] }), // F# in D major: none
      ev({ id: "b", tick: Q, notes: [n("b", "F", 0)] }), // F natural: ♮
      ev({ id: "c", tick: 2 * Q, notes: [n("c", "F", 0)] }), // again: none
      ev({ id: "d", tick: 3 * Q, notes: [n("d", "B", -1)] }), // B♭: ♭
      ev({ id: "e", tick: 3.5 * Q, notes: [n("e", "F", 1, 5)] }), // other octave F#: none (key)
    ];
    const acc = accidentalsFor(events, 2);
    expect(Object.fromEntries(acc)).toEqual({ a: null, b: "n", c: null, d: "b", e: null });
  });
  it("does not repeat the sign on a tied continuation", () => {
    const acc = accidentalsFor([ev({ id: "x", notes: [n("x", "C", 1, 4, true)] })], 0);
    expect(acc.get("x")).toBeNull();
  });
});

describe("planning the fixtures", () => {
  it("melody: one staff, notes, tie and end barline", () => {
    const plan = planPart(melody, "P1")!;
    expect(plan.staves).toBe(1);
    expect(plan.measures).toHaveLength(5);
    const m1 = plan.measures[0];
    expect(m1.timeSpec).toBe("4/4");
    expect(m1.staves[0].clef.name).toBe("treble");
    expect(m1.staves[0].voices[0].events.map((e) => e.notes[0]?.key)).toEqual(["c/4", "d/4", "e/4", "f/4"]);
    expect(plan.measures[1].staves[0].voices[0].events[3].kind).toBe("rest");
    expect(plan.measures[4].endBar).toBe("end");
    expect(plan.ties).toEqual([{ fromNote: "P1-m2-e2-n0", toNote: "P1-m3-e0-n0" }]);
  });
  it("zooms to content: short pieces fill the width, slightly long ones shrink, long ones keep the size", () => {
    expect(fitScale(400, 800, 1, 1.6)).toBe(1.6);
    expect(fitScale(600, 800, 1, 1.6)).toBeCloseTo(800 / 600);
    expect(fitScale(900, 800, 1, 1.6)).toBeCloseTo(800 / 900);
    expect(fitScale(3000, 800, 1, 1.6)).toBe(1);
    expect(fitScale(400, 800, 1.2, 1)).toBe(1.2);
  });
  it("draws double bars before key/time changes and the file's own bar styles", () => {
    const base = melody.measures[0];
    const ms = [
      { ...base, index: 0 },
      { ...base, index: 1, endBar: "double" as const },
      { ...base, index: 2 },
      { ...base, index: 3, key: { ...base.key, fifths: 2 } },
      { ...base, index: 4, key: { ...base.key, fifths: 2 }, endBar: "final" as const },
      { ...base, index: 5, key: { ...base.key, fifths: 2 }, repeatEnd: 2 },
      { ...base, index: 6, key: { ...base.key, fifths: 2 } },
    ];
    expect(ms.map((_, i) => endBarFor(ms, i))).toEqual(["single", "double", "double", "single", "end", "repeatEnd", "end"]);
  });
  it("repeats: key of D, written pitch, repeat barlines and voltas", () => {
    const plan = planPart(repeats, "CL")!;
    expect(plan.measures[0].keySpec).toBe("D");
    expect(plan.measures[0].timeSpec).toBe("3/4");
    // Written F# in D major needs no sign.
    expect(plan.measures[0].staves[0].voices[0].events[1].notes[0]).toMatchObject({ key: "f/4", accidental: null });
    expect(plan.measures[1].begBar).toBe("repeatBegin");
    expect(plan.measures[2].endBar).toBe("repeatEnd");
    expect(plan.measures[2].volta).toEqual({ kind: "beginEnd", label: "1." });
    expect(plan.measures[3].volta).toEqual({ kind: "beginEnd", label: "2." });
    expect(plan.measures[4].volta).toBeNull();
  });
  it("piano: grand staff, chords, voices, grace note, pickup, rests", () => {
    const plan = planPart(piano, "P1")!;
    expect(plan.staves).toBe(2);
    const pickup = plan.measures[0];
    expect(pickup.info.implicit).toBe(true);
    expect(pickup.staves[1].clef.name).toBe("bass");
    const m1 = plan.measures[1];
    expect(m1.keySpec).toBe("F");
    const upper = m1.staves[0].voices[0].events;
    expect(upper[0].grace).toBe(true);
    expect(upper[1].notes.map((n) => n.key)).toEqual(["a/4", "c/5", "f/5"]);
    const lower = m1.staves[1].voices[0].events[0];
    expect(lower).toMatchObject({ code: "h", dots: 1 });
    expect(lower.notes.map((n) => n.key)).toEqual(["f/3", "c/4"]);
    // B♭ is in the key of F: no sign.
    expect(plan.measures[2].staves[0].voices[0].events[0].notes[0].accidental).toBeNull();
    // The mf dynamic is planned on staff 1.
    expect(m1.staves[0].texts).toEqual([{ tick: 0, text: "mf", dynamic: true }]);
    const hidden = planPart(piano, "P1", { showLyrics: false, showDynamics: false })!;
    expect(hidden.measures[1].staves[0].texts).toEqual([]);
  });
  it("fills voice gaps with ghost notes and stems multiple voices apart", () => {
    const score: Score = JSON.parse(JSON.stringify(melody));
    score.parts[0].measures[0].events = [
      ev({ id: "v1", voice: 1, tick: 0, duration: 4 * Q, noteType: "whole", notes: [{ id: "v1n", pitch: { step: "E", alter: 0, octave: 5 }, tieStart: false, tieStop: false }] }),
      ev({ id: "v2", voice: 2, tick: 2 * Q, duration: 2 * Q, noteType: "half", notes: [{ id: "v2n", pitch: { step: "C", alter: 0, octave: 4 }, tieStart: false, tieStop: false }] }),
    ];
    const st = planPart(score, "P1")!.measures[0].staves[0];
    expect(st.voices.map((v) => v.events.find((e) => e.kind === "note")?.stem)).toEqual([1, -1]);
    expect(st.voices[1].events.map((e) => e.kind)).toEqual(["ghost", "note"]);
    expect(st.voices[1].events[0].code).toBe("h");
  });
  it("unknown part falls back to the first; no parts gives null", () => {
    expect(planPart(melody, "nope")?.part.id).toBe("P1");
    expect(planPart({ ...melody, parts: [] }, "P1")).toBeNull();
  });
  it("ties across voices stay in their voice", () => {
    expect(planTies(piano.parts[0])).toEqual([]);
  });
});

describe("voltas", () => {
  it("brackets runs of the same ending", () => {
    const m = (ending: number[] | null, repeatEnd: number | null = null) => ({ ...melody.measures[0], ending, repeatEnd });
    const v = voltas([m(null), m([1]), m([1], 2), m([2]), m([2]), m(null)]);
    expect(v.map((x) => x?.kind ?? null)).toEqual([null, "begin", "end", "begin", "end", null]);
    expect(v[1]?.label).toBe("1.");
  });
});

describe("line breaking and numbers", () => {
  const header = (first: boolean) => (first ? 60 : 40);
  it("fills lines greedily and gives an oversized measure its own line", () => {
    expect(breakLines([100, 100, 100, 100], 300, header)).toEqual([[0, 1], [2, 3]]);
    expect(breakLines([500, 50], 300, header)).toEqual([[0], [1]]);
    expect(breakLines([], 300, header)).toEqual([]);
  });
  it("honours new-system hints only when asked", () => {
    expect(breakLines([50, 50, 50], 1000, header, [false, true, false], true)).toEqual([[0], [1, 2]]);
    expect(breakLines([50, 50, 50], 1000, header, [false, true, false], false)).toEqual([[0, 1, 2]]);
  });
  it("labels the first measure of each later system, skipping pickups", () => {
    const labels = measureNumberLabels(piano.measures, [[0, 1], [2, 3]], "system");
    expect([...labels.entries()]).toEqual([[2, "2"]]);
    expect(measureNumberLabels(melody.measures, [[0, 1, 2, 3, 4]], "every").size).toBe(4);
    expect(measureNumberLabels(melody.measures, [[0], [1]], "off").size).toBe(0);
  });
});

describe("ScoreView", () => {
  it("mounts without throwing (no SVG layout in jsdom)", () => {
    const { container } = render(
      createElement(ScoreView, {
        score: piano,
        partId: "P1",
        cursorEventIds: ["P1-m1-e1"],
        noteMarks: { "P1-m1-e1-n0": "wrong" },
        selection: { first: 1, last: 2 },
        onMeasureClick: () => {},
      }),
    );
    expect(container.querySelector("figure.score-view")).not.toBeNull();
  });
});

describe("renderPlan (VexFlow into jsdom)", () => {
  const cases: [string, Score, string, number, number][] = [
    ["melody", melody, "P1", 15, 16],
    ["repeats", repeats, "CL", 13, 13],
    ["piano", piano, "P1", 16, 14],
  ];
  it.each(cases)("%s draws every measure and exposes handles", async (_name, score, partId, heads, events) => {
    const vf = (await import("vexflow/bravura")) as unknown as typeof import("vexflow");
    const el = document.createElement("div");
    Object.defineProperty(el, "clientWidth", { value: 700 });
    document.body.appendChild(el);
    const r = renderPlan(vf, el, planPart(score, partId)!, { scale: 1, measureNumbers: "system", ink: "#000", lineInk: "#555" });
    expect(r.warnings).toBe(0);
    expect(el.querySelector("svg")).not.toBeNull();
    expect(r.noteHeads.size).toBe(heads);
    expect(r.eventEls.size).toBe(events);
    expect(r.measures.size).toBe(score.measures.length);
    for (const p of r.eventPos.values()) expect(p.x).toBeGreaterThan(0);
    // Narrow widths still fit (more systems, never wider than the container).
    const narrow = document.createElement("div");
    Object.defineProperty(narrow, "clientWidth", { value: 300 });
    const rn = renderPlan(vf, narrow, planPart(score, partId)!, { scale: 1, measureNumbers: "every", ink: "#000", lineInk: "#555" });
    expect(rn.width).toBe(300);
    for (const b of rn.measures.values()) expect(b.x + b.w).toBeLessThanOrEqual(300 + 1);
    el.remove();
  });
});
