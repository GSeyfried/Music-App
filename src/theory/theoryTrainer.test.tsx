import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { NavStore } from "../nav/navStore";
import { getAppSetting, resetAppSettings, setAppSetting } from "../settings/appSettings";

beforeEach(() => {
  resetAppSettings();
  setAppSetting("practice.theory.clef", "treble");
});

async function openTheory(params?: Record<string, unknown>) {
  const nav = new NavStore();
  render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
  act(() => nav.navigate("practice", [{ id: "theory", title: "Theory", ...(params ? { params } : {}) }]));
  return screen.findByRole("region", { name: "Theory trainer" });
}
const panel = (root: HTMLElement, name: string) => within(root).getByRole("region", { name: `${name} panel` });

describe("Theory topics", () => {
  it("Notes: a wrong name explains how to read the staff; Enter goes to the next note", async () => {
    setAppSetting("practice.theory.notes.names", ["G"]);
    setAppSetting("practice.theory.rangeLowMidi", 67);
    setAppSetting("practice.theory.rangeHighMidi", 67);
    setAppSetting("practice.theory.notes.answers", ["name"]);
    const t = await openTheory();
    const name = panel(t, "Name");
    const wrong = within(name).getAllByRole("button").find((b) => /^\d[A-F]/.test(b.textContent ?? ""))!;
    fireEvent.click(wrong);
    expect(within(name).getByText(/2nd line \(treble clef\)/)).toBeTruthy(); // explanation opened automatically
    // Number keys choose: press the number shown on the right answer.
    const right = within(name).getAllByRole("button").find((b) => /^\dG$/.test(b.textContent ?? ""))!;
    fireEvent.keyDown(window, { key: right.textContent![0] });
    expect(within(t).getByRole("button", { name: /Next/ })).toBeTruthy();
    act(() => { fireEvent.keyDown(window, { key: "Enter" }); });
    expect(within(t).queryByRole("button", { name: /Next/ })).toBeNull();
  });

  it("Intervals: name it, with the Why? button when explanations are on request", async () => {
    setAppSetting("practice.theory.topic", "intervals");
    setAppSetting("practice.theory.intervals.set", ["P5"]);
    setAppSetting("practice.theory.intervals.roots", ["C"]);
    setAppSetting("practice.theory.intervals.answers", ["name"]);
    setAppSetting("practice.theory.explainOnMistake", "button");
    const t = await openTheory();
    const name = panel(t, "Name");
    const wrong = within(name).getAllByRole("button").find((b) => !/Perfect 5th/.test(b.textContent ?? "") && /\d(Major|Minor|Perfect|Augmented|Diminished)/.test(b.textContent ?? ""))!;
    fireEvent.click(wrong);
    expect(within(name).queryByText(/Count letter names/)).toBeNull();
    fireEvent.click(within(name).getByRole("button", { name: "Why?" }));
    expect(within(name).getByText(/Count letter names/)).toBeTruthy();
    fireEvent.click(within(name).getByRole("button", { name: /Perfect 5th/ }));
    expect(within(name).getByText(/✓/)).toBeTruthy();
  });

  it("Scales: play note by note; a wrong note is explained and you keep going", async () => {
    setAppSetting("practice.theory.topic", "scales");
    setAppSetting("practice.theory.scales.kinds", ["major"]);
    setAppSetting("practice.theory.scales.tonics", ["F"]);
    setAppSetting("practice.theory.scales.answers", ["piano"]);
    const t = await openTheory();
    const piano = panel(t, "Piano");
    const key = (name: RegExp) => within(piano).getAllByRole("button", { name })[0];
    fireEvent.click(key(/^F4/));
    fireEvent.click(key(/^G4/));
    fireEvent.click(key(/^A4/));
    fireEvent.click(key(/^B4/)); // should be B♭
    expect(within(piano).getByText(/Note 4 should be B♭/)).toBeTruthy();
    expect(within(piano).getByText(/3 of 8/)).toBeTruthy();
    for (const k of [/^(A♯4|B♭4)/, /^C5/, /^D5/, /^E5/, /^F5/]) fireEvent.click(key(k));
    expect(within(piano).getByText(/Every note right/)).toBeTruthy();
  });

  it("Chords: switching the prompt keeps the chord; options collapse to a summary", async () => {
    setAppSetting("practice.theory.topic", "chords");
    setAppSetting("practice.theory.chordRoots", ["C"]);
    setAppSetting("practice.theory.accidentals", ["natural"]);
    setAppSetting("practice.theory.chordQualities", ["major"]);
    setAppSetting("practice.theory.inversions", ["0"]);
    const t = await openTheory();
    expect(within(t).getByText(/Custom · Staff → Staff, Name, Piano|Beginner|Custom/)).toBeTruthy();
    fireEvent.click(within(t).getByRole("radio", { name: "Name" }));
    expect(within(panel(t, "Name")).getByText("C")).toBeTruthy();
    expect(within(t).getByRole("group", { name: "Choose the written answer" })).toBeTruthy();
    fireEvent.click(within(t).getByRole("button", { name: /Options/ }));
    fireEvent.click(within(t).getByRole("radio", { name: "Advanced" }));
    expect(getAppSetting("practice.theory.inversions")).toEqual(["0", "1", "2", "3"]);
  });

  it("Chords from a key show Roman numerals and progress", async () => {
    setAppSetting("practice.theory.topic", "chords");
    setAppSetting("practice.theory.chordSource", "key");
    setAppSetting("practice.theory.chordPromptSurface", "name");
    const t = await openTheory();
    expect(within(t).getByText("Chord 1 of 7")).toBeTruthy();
    expect(within(panel(t, "Name")).getByText(/· I$/)).toBeTruthy();
    fireEvent.click(within(t).getByRole("button", { name: "Skip" }));
    expect(within(t).getByText("Chord 2 of 7")).toBeTruthy();
  });

  it("opens a Library song's chords and can go back to settings", async () => {
    const t = await openTheory({ chords: "song", workId: "wpiano" });
    expect(await within(t).findByText(/chords read from the written notes/)).toBeTruthy();
    fireEvent.click(within(t).getByRole("button", { name: "Back to my chord settings" }));
    expect(within(t).queryByText(/chords read from the written notes/)).toBeNull();
  });

  it("explains an empty pool instead of breaking", async () => {
    setAppSetting("practice.theory.topic", "scales");
    setAppSetting("practice.theory.scales.kinds", ["locrian"]);
    setAppSetting("practice.theory.scales.tonics", ["C#"]);
    setAppSetting("practice.theory.scales.maxAccidentals", 0);
    const t = await openTheory();
    expect(within(t).getByText(/No scale fits within 0 accidentals/)).toBeTruthy();
  });

  it("a solved chord can be sung as an arpeggio", async () => {
    setAppSetting("practice.theory.topic", "chords");
    setAppSetting("practice.theory.chordRoots", ["C"]);
    setAppSetting("practice.theory.accidentals", ["natural"]);
    setAppSetting("practice.theory.chordQualities", ["major"]);
    setAppSetting("practice.theory.inversions", ["0"]);
    setAppSetting("practice.theory.chordAnswerSurfaces", ["name"]);
    const t = await openTheory();
    fireEvent.click(within(panel(t, "Name")).getByRole("button", { name: /C · C major, root position/ }));
    fireEvent.click(within(t).getByRole("button", { name: "Sing the arpeggio" }));
    expect(await screen.findByRole("heading", { name: /C arpeggio/ })).toBeTruthy();
  });
});
