// Regression tests for the Theory robustness review (2026-12-08).
import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const midiCallbacks: ((m: number) => void)[] = [];
vi.mock("./theoryInput", () => ({
  useMidiAnswer: (cb: (m: number) => void) => {
    const ref = React.useRef(cb);
    ref.current = cb;
    React.useEffect(() => {
      const f = (m: number) => ref.current(m);
      midiCallbacks.push(f);
      return () => void midiCallbacks.splice(midiCallbacks.indexOf(f), 1);
    }, []);
  },
  useMicrophoneAnswer: () => {},
}));

import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { renderChord } from "../library/chords";
import { NavStore } from "../nav/navStore";
import { resetAppSettings, setAppSetting } from "../settings/appSettings";
import { chordTitle } from "./chordCurriculum";
import { chordConstruction } from "./topics/chords";
import { intervalsAdapter } from "./topics/intervals";
import { notesAdapter } from "./topics/notes";

beforeEach(() => {
  resetAppSettings();
  setAppSetting("practice.theory.clef", "treble");
});
async function openTheory() {
  const nav = new NavStore();
  render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
  act(() => nav.navigate("practice", [{ id: "theory", title: "Theory" }]));
  return screen.findByRole("region", { name: "Theory trainer" });
}
const panel = (root: HTMLElement, name: string) => within(root).getByRole("region", { name: `${name} panel` });

describe("Theory robustness", () => {
  it("an interval up can be played on the piano, one key at a time", async () => {
    setAppSetting("practice.theory.topic", "intervals");
    setAppSetting("practice.theory.intervals.set", ["P5"]);
    setAppSetting("practice.theory.intervals.roots", ["C"]);
    setAppSetting("practice.theory.rangeLowMidi", 60);
    setAppSetting("practice.theory.rangeHighMidi", 72);
    setAppSetting("practice.theory.intervals.answers", ["piano"]);
    const t = await openTheory();
    const piano = panel(t, "Piano");
    fireEvent.click(within(piano).getAllByRole("button", { name: /^C4/ })[0]);
    expect(within(piano).getByText(/Play the notes in order · 1 of 2/)).toBeTruthy();
    fireEvent.click(within(piano).getAllByRole("button", { name: /^G4/ })[0]);
    expect(within(t).getByRole("button", { name: /Next/ })).toBeTruthy();
  });

  it("a MIDI chord arriving in one frame counts every note", async () => {
    setAppSetting("practice.theory.topic", "chords");
    setAppSetting("practice.theory.chordRoots", ["C"]);
    setAppSetting("practice.theory.accidentals", ["natural"]);
    setAppSetting("practice.theory.chordQualities", ["major"]);
    setAppSetting("practice.theory.inversions", ["0"]);
    setAppSetting("practice.theory.chordAnswerSurfaces", ["piano"]);
    setAppSetting("practice.theory.listening", true);
    setAppSetting("practice.theory.listenInput", "midi");
    const t = await openTheory();
    act(() => {
      for (const m of [60, 64, 67]) midiCallbacks.forEach((f) => f(m));
    });
    expect(within(t).getByRole("button", { name: /Next/ })).toBeTruthy();
  });

  it("number keys answer in the first choice panel in layout order", async () => {
    setAppSetting("practice.theory.topic", "chords");
    setAppSetting("practice.theory.chordRoots", ["C"]);
    setAppSetting("practice.theory.accidentals", ["natural"]);
    setAppSetting("practice.theory.chordQualities", ["major", "minor"]);
    setAppSetting("practice.theory.inversions", ["0"]);
    setAppSetting("practice.theory.chordPromptSurface", "piano");
    setAppSetting("practice.theory.chordAnswerSurfaces", ["staff", "name"]);
    setAppSetting("practice.theory.layout", { order: ["name", "staff", "piano", "sound"], hidden: [], wide: [] });
    const t = await openTheory();
    fireEvent.keyDown(window, { key: "1" });
    // The Name panel (first in the layout) got the answer, right or wrong.
    expect(panel(t, "Name").querySelector(".theory-panel-status[data-ok]")).toBeTruthy();
    expect(panel(t, "Staff").querySelector(".theory-panel-status[data-ok]")).toBeNull();
  });

  it("extended-chord inversions never crash (C13, every inversion)", () => {
    for (let inversion = 0; inversion < 7; inversion++) {
      const c = renderChord({ root: "C", definitionId: "dominant-13", inversion }, 4);
      if (!c) continue;
      expect(chordTitle(c)).not.toMatch(/undefined/);
      expect(() => chordConstruction(c)).not.toThrow();
    }
  });

  it("a wrong direction is wrong even when the prompt hides the octave", () => {
    const a = intervalsAdapter({ intervals: ["P5"], directions: ["up"], roots: ["C"], low: 60, high: 72, clef: "treble", doubleAccidentals: false, choiceCount: 4, enharmonic: "contextual" });
    const q = a.next(null)!;
    expect(a.gradeKeys([60, 53], q, "name").correct).toBe(false);
    expect(a.gradeKeys([48, 55], q, "name").correct).toBe(true); // another octave, same size and direction
  });

  it("“Accept” never offers several correct choices; choices carry their own notes", () => {
    const a = intervalsAdapter({ intervals: ["A4"], directions: ["up"], roots: ["F"], low: 60, high: 80, clef: "treble", doubleAccidentals: false, choiceCount: 6, enharmonic: "accept" });
    const q = a.next(null)!;
    for (let i = 0; i < 30; i++) {
      const choices = a.nameChoices(q, true);
      expect(choices.filter((c) => a.gradeName(c.value, q, true).correct)).toHaveLength(1);
      const d5 = choices.find((c) => c.value.short === "m6");
      if (d5) expect(d5.value.high).not.toEqual(q.high);
    }
    const n = notesAdapter({ names: ["Cb"], low: 40, high: 84, clef: "treble", maxLedger: 4, pianoOctave: "exact", choiceCount: 6, enharmonic: "accept" });
    const nq = n.next(null)!;
    for (let i = 0; i < 30; i++) expect(n.nameChoices(nq, true).filter((c) => n.gradeName(c.value, nq, true).correct)).toHaveLength(1);
  });
});
