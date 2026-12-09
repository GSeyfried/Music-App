import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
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
    // The explanation opened automatically in the side panel, with diagrams.
    const why = screen.getByRole("complementary", { name: "Explanation" });
    expect(why.textContent).toMatch(/2nd line \(treble clef\)/);
    // Music terms in explanations are glossary links.
    expect(within(why).getAllByRole("button", { name: /glossary/ }).length).toBeGreaterThan(0);
    expect(within(why).getByText("You chose")).toBeTruthy();
    expect(within(why).getByRole("img", { name: /Answer: G4/ })).toBeTruthy();
    // Number keys choose: press the number shown on the right answer.
    const right = within(name).getAllByRole("button").find((b) => /^\dG$/.test(b.textContent ?? ""))!;
    fireEvent.keyDown(window, { key: right.textContent![0] });
    expect(within(t).getByRole("button", { name: /Next/ })).toBeTruthy();
    act(() => { fireEvent.keyDown(window, { key: "Enter" }); });
    expect(within(t).queryByRole("button", { name: /Next/ })).toBeNull();
  });

  it("names the solved answer beside Next; Shift+E explains; ? lists Theory keys first", async () => {
    setAppSetting("practice.theory.notes.names", ["G"]);
    setAppSetting("practice.theory.rangeLowMidi", 67);
    setAppSetting("practice.theory.rangeHighMidi", 67);
    setAppSetting("practice.theory.notes.answers", ["name"]);
    const t = await openTheory();
    expect(t.querySelector(".theory-solved-name")).toBeNull();
    const right = within(panel(t, "Name")).getAllByRole("button").find((b) => /^\dG$/.test(b.textContent ?? ""))!;
    fireEvent.click(right);
    expect(t.querySelector(".theory-solved-name")?.textContent).toMatch(/G/);
    act(() => { fireEvent.keyDown(window, { key: "E", shiftKey: true }); });
    expect(screen.getByRole("complementary", { name: "Explanation" })).toBeTruthy();
    act(() => { fireEvent.keyDown(window, { key: "?" }); });
    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings[0]).toBe("Theory (this page)");
    setAppSetting("practice.theory.showAnswerName", false);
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
    expect(screen.queryByRole("complementary", { name: "Explanation" })).toBeNull();
    fireEvent.click(within(name).getByRole("button", { name: "Why?" }));
    const why = screen.getByRole("complementary", { name: "Explanation" });
    expect(within(why).getByText(/Count letter names/)).toBeTruthy();
    // Modes filter the blocks; full screen and Escape work.
    fireEvent.click(within(why).getByRole("radio", { name: "Compare" }));
    expect(within(why).queryByText(/Count letter names/)).toBeNull();
    expect(within(why).getByText("You chose")).toBeTruthy();
    fireEvent.click(within(why).getByRole("radio", { name: "All" }));
    fireEvent.click(within(why).getByRole("button", { name: "Full screen" }));
    expect(why.hasAttribute("data-fullscreen")).toBe(true);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(why.hasAttribute("data-fullscreen")).toBe(false);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("complementary", { name: "Explanation" })).toBeNull();
    expect(screen.getByRole("region", { name: "Theory trainer" })).toBeTruthy(); // Esc closed the panel, not the page
    act(() => setAppSetting("explain.display", "inline"));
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

  it("opens a Library song's exported chord symbols and can go back to settings", async () => {
    const t = await openTheory({ chords: "song", workId: "wpiano" });
    expect(await within(t).findByText("Little Piano Piece")).toBeTruthy();
    expect(within(t).queryByText(/chords read from the written notes/)).toBeNull();
    fireEvent.click(within(t).getByRole("button", { name: "Back to my chord settings" }));
    expect(within(t).queryByText("Little Piano Piece")).toBeNull();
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

  it("switching topics never breaks the page (any prompt)", async () => {
    for (const prompt of ["staff", "name", "piano"] as const) {
      for (const t of ["notes", "intervals", "scales"] as const) setAppSetting(`practice.theory.${t}.prompt`, prompt);
      setAppSetting("practice.theory.chordPromptSurface", prompt);
      const t = await openTheory();
      for (const name of ["Intervals", "Scales", "Chords", "Notes", "Scales", "Intervals", "Notes"]) {
        fireEvent.click(within(t).getByRole("radio", { name }));
        expect(screen.queryByText(/hit a problem/)).toBeNull();
        expect(within(t).getByRole("region", { name: "Piano panel" })).toBeTruthy();
      }
      cleanup();
    }
  });
});

describe("Theory answering and panels", () => {
  const singleNote = () => {
    setAppSetting("practice.theory.notes.names", ["G"]);
    setAppSetting("practice.theory.rangeLowMidi", 67);
    setAppSetting("practice.theory.rangeHighMidi", 67);
  };

  it("by default any one answer panel solves the note; “Every panel” needs both", async () => {
    singleNote();
    const t = await openTheory();
    fireEvent.click(within(panel(t, "Name")).getAllByRole("button").find((b) => /^\dG$/.test(b.textContent ?? ""))!);
    expect(within(t).getByRole("button", { name: /Next/ })).toBeTruthy();
    cleanup();

    setAppSetting("practice.theory.solveWhen", "all");
    const t2 = await openTheory();
    fireEvent.click(within(panel(t2, "Name")).getAllByRole("button").find((b) => /^\dG$/.test(b.textContent ?? ""))!);
    expect(within(t2).queryByRole("button", { name: /Next/ })).toBeNull();
    fireEvent.click(within(panel(t2, "Piano")).getAllByRole("button", { name: /^G4/ })[0]);
    expect(within(t2).getByRole("button", { name: /Next/ })).toBeTruthy();
  });

  it("Lesson (and L) opens the topic lesson with glossary links", async () => {
    const t = await openTheory();
    fireEvent.click(within(t).getByRole("button", { name: /^Lesson/ }));
    const panelEl = screen.getByRole("complementary", { name: "Explanation" });
    expect(panelEl.textContent).toMatch(/Reading notes/);
    expect(within(panelEl).getAllByRole("button", { name: /glossary/ }).length).toBeGreaterThan(0);
  });

  it("keys carry no names unless Key names is on", async () => {
    const t = await openTheory();
    expect(panel(t, "Piano").querySelector(".digital-key-label")).toBeNull();
    act(() => setAppSetting("practice.theory.keyboard.labels", "all"));
    expect(panel(t, "Piano").querySelector(".digital-key-label")).toBeTruthy();
  });

  it("right-click opens a panel's settings at the pointer by default; ⋯ opens its menu", async () => {
    const t = await openTheory();
    fireEvent.contextMenu(panel(t, "Piano"), { clientX: 30, clientY: 40 });
    const settings = screen.getByRole("dialog", { name: "Piano panel settings" });
    expect(within(settings).getByText("Key names")).toBeTruthy();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Piano panel settings" })).toBeNull();
    fireEvent.click(within(panel(t, "Piano")).getByRole("button", { name: "Piano panel menu" }));
    expect(screen.getByRole("menuitem", { name: "Move earlier" })).toBeTruthy();
  });

  it("right-click hides a panel (not the prompt); Panels brings it back; the layout is saved", async () => {
    setAppSetting("widgets.rightClick", "menu");
    const t = await openTheory();
    fireEvent.contextMenu(panel(t, "Staff"));
    expect((screen.getByRole("menuitem", { name: /Hide panel/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    fireEvent.contextMenu(panel(t, "Name"));
    fireEvent.click(screen.getByRole("menuitem", { name: /Hide panel/ }));
    expect(within(t).queryByRole("region", { name: "Name panel" })).toBeNull();
    expect(getAppSetting("widgets.layouts").theory?.hidden).toEqual(["name"]);
    // Panels opens the page dashboard; the prompt panel's box is locked.
    fireEvent.click(within(t).getByRole("button", { name: "Panels" }));
    const dash = screen.getByRole("dialog", { name: "Theory dashboard" });
    expect((within(dash).getByRole("checkbox", { name: "Show Staff panel" }) as HTMLInputElement).disabled).toBe(true);
    fireEvent.click(within(dash).getByRole("checkbox", { name: "Show Name" }));
    expect(panel(t, "Name")).toBeTruthy();
  });

  it("moves panels and opens a panel's own settings on double-click", async () => {
    const t = await openTheory();
    fireEvent.click(within(panel(t, "Piano")).getByRole("button", { name: "Piano panel menu" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Move earlier" }));
    expect(getAppSetting("widgets.layouts").theory?.order).toEqual(["staff", "piano", "name", "sound"]);
    fireEvent.doubleClick(within(panel(t, "Piano")).getByText("Piano"));
    const settings = screen.getByRole("dialog", { name: "Piano panel settings" });
    expect(within(settings).getByText("Key names")).toBeTruthy();
  });
});
