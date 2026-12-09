import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getAppSetting, resetAppSettings, setAppSetting } from "../appSettings";
import { SETTINGS, settingById, type SettingDef } from "../registry";
import { SettingControl } from "../SettingControl";
import { closeSettingDetails } from "./detailsStore";
import { DETAILS_META } from "./detailsMeta";
import { connectedList, parseIndexRows } from "./indexRows";
import { formatValue, rangeText } from "./SettingDetails";
import { isExcludedTarget, movedBeyond } from "./useDetailsTrigger";

afterEach(() => {
  act(() => closeSettingDetails());
  resetAppSettings();
  vi.useRealTimers();
});

const def = (id: string) => settingById(id) as SettingDef;
const row = (id: string) => document.querySelector(`[data-setting-id="${id}"]`) as HTMLElement;

describe("details metadata", () => {
  it("only names registered settings", () => {
    const ids = new Set<string>(SETTINGS.map((s) => s.id));
    for (const id of Object.keys(DETAILS_META)) expect(ids.has(id), id).toBe(true);
  });

  it("reads SETTINGS_INDEX rows through each table's header", () => {
    const md = [
      "| ID | Label | Description | Default | Scope | Connected element | Status |",
      "| --- | --- | --- | --- | --- | --- | --- |",
      "| `a.b` | A | Desc | 5 | app | Track card; `Practice` › Tuner | exists |",
      "",
      "| `c.d` | outside a table header | x |",
    ].join("\n");
    const rows = parseIndexRows(md);
    expect(rows.get("a.b")).toMatchObject({ default: "5", status: "exists" });
    expect(connectedList(rows.get("a.b")?.connected)).toEqual(["Track card", "Practice › Tuner"]);
    expect(rows.has("c.d")).toBe(false);
    expect(connectedList("(none)")).toEqual([]);
  });

  it("formats values, defaults and ranges with units", () => {
    const smoothing = def("games.pitchSmoothingMs");
    expect(formatValue(smoothing, 30, "ms")).toBe("30 ms");
    expect(rangeText(smoothing, "ms")).toMatch(/ms, step/);
    expect(formatValue(def("practice.theory.letterShortcuts"), true)).toBe("On");
    expect(formatValue(def("games.difficulty"), "superEasy")).toBe("Super Easy");
  });
});

describe("opening setting details", () => {
  it("right-click opens details at the pointer and stops enclosing menus", async () => {
    const outer = vi.fn();
    render(
      <div onContextMenu={outer}>
        <SettingControl def={def("games.pitchSmoothingMs")} />
      </div>,
    );
    fireEvent.contextMenu(row("games.pitchSmoothingMs"), { clientX: 40, clientY: 50 });
    const pop = await screen.findByRole("dialog", { name: def("games.pitchSmoothingMs").label });
    expect(outer).not.toHaveBeenCalled();
    expect(within(pop).getByText("games.pitchSmoothingMs")).toBeTruthy();
    expect(within(pop).getByText(def("games.pitchSmoothingMs").description, { selector: "p" })).toBeTruthy();
    expect(within(pop).getByText("Default")).toBeTruthy();
    // Escape closes it.
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("long-press opens after settings.details.longPressMs and swallows the click that follows", async () => {
    vi.useFakeTimers();
    render(<SettingControl def={def("games.pitchSmoothingMs")} />);
    const plus = screen.getByRole("button", { name: /Increase/ });
    fireEvent.pointerDown(plus, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
    act(() => vi.advanceTimersByTime(499));
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => vi.advanceTimersByTime(2));
    vi.useRealTimers();
    await screen.findByRole("dialog");
    const before = getAppSetting("games.pitchSmoothingMs");
    fireEvent.click(plus);
    expect(getAppSetting("games.pitchSmoothingMs")).toBe(before);
  });

  it("a long-press is cancelled by moving past the slop or releasing early", () => {
    vi.useFakeTimers();
    render(<SettingControl def={def("games.pitchSmoothingMs")} />);
    const r = row("games.pitchSmoothingMs");
    fireEvent.pointerDown(r, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(r, { clientX: 30, clientY: 10 });
    act(() => vi.advanceTimersByTime(800));
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.pointerDown(r, { button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerUp(r);
    act(() => vi.advanceTimersByTime(800));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(movedBeyond(0, 0, 5, 5, 8)).toBe(false);
    expect(movedBeyond(0, 0, 9, 0, 8)).toBe(true);
  });

  it("Shift+F10 opens it from the keyboard; openOn = off leaves right-click alone", async () => {
    render(<SettingControl def={def("practice.theory.letterShortcuts")} />);
    const on = screen.getByRole("radio", { name: "On" });
    fireEvent.keyDown(on, { key: "F10", shiftKey: true });
    expect(await screen.findByRole("dialog", { name: def("practice.theory.letterShortcuts").label })).toBeTruthy();
    act(() => closeSettingDetails());
    setAppSetting("settings.details.openOn", "off");
    fireEvent.contextMenu(row("practice.theory.letterShortcuts"));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("text inputs keep their own right-click", () => {
    const input = document.createElement("input");
    const range = document.createElement("input");
    range.type = "range";
    expect(isExcludedTarget(input)).toBe(true);
    expect(isExcludedTarget(range)).toBe(false);
  });

  it("More… in the ? help opens details", async () => {
    render(<SettingControl def={def("games.pitchSmoothingMs")} />);
    fireEvent.click(screen.getByRole("button", { name: /Help for/ }));
    fireEvent.click(screen.getByRole("button", { name: "More…" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("Reset to default and the slider write the setting (live mode)", async () => {
    setAppSetting("games.pitchSmoothingMs", 120);
    render(<SettingControl def={def("games.pitchSmoothingMs")} />);
    fireEvent.contextMenu(row("games.pitchSmoothingMs"));
    const pop = await screen.findByRole("dialog");
    fireEvent.change(within(pop).getByRole("slider"), { target: { value: "60" } });
    expect(getAppSetting("games.pitchSmoothingMs")).toBe(60);
    fireEvent.click(within(pop).getByRole("button", { name: "Reset to default" }));
    expect(getAppSetting("games.pitchSmoothingMs")).toBe(30);
    expect((within(pop).getByRole("button", { name: "Reset to default" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("preview mode keeps a draft until Apply; Cancel discards it", async () => {
    setAppSetting("settings.details.applyMode", "preview");
    render(<SettingControl def={def("games.pitchSmoothingMs")} />);
    fireEvent.contextMenu(row("games.pitchSmoothingMs"));
    let pop = await screen.findByRole("dialog");
    fireEvent.change(within(pop).getByRole("slider"), { target: { value: "200" } });
    expect(getAppSetting("games.pitchSmoothingMs")).toBe(30);
    fireEvent.click(within(pop).getByRole("button", { name: "Cancel" }));
    expect(getAppSetting("games.pitchSmoothingMs")).toBe(30);
    fireEvent.contextMenu(row("games.pitchSmoothingMs"));
    pop = await screen.findByRole("dialog");
    fireEvent.change(within(pop).getByRole("slider"), { target: { value: "200" } });
    fireEvent.click(within(pop).getByRole("button", { name: "Apply" }));
    expect(getAppSetting("games.pitchSmoothingMs")).toBe(200);
  });

  it("shows an explainer for settings that have one", async () => {
    render(<SettingControl def={def("games.difficulty")} />);
    fireEvent.contextMenu(row("games.difficulty"));
    const pop = await screen.findByRole("dialog");
    expect(await within(pop).findByRole("figure", { name: "Cents tolerance" }, { timeout: 5000 })).toBeTruthy();
    // One dial per mode, the current one marked.
    expect(pop.querySelectorAll(".explainer-dial")).toHaveLength(4);
    expect(pop.querySelector(".explainer-dial[data-current]")?.textContent).toContain("Medium");
  });

  it("shows the E12 glide curve for glide and contour settings", async () => {
    render(<SettingControl def={def("practice.scale.glideMs")} />);
    fireEvent.contextMenu(row("practice.scale.glideMs"));
    const pop = await screen.findByRole("dialog");
    const figure = await within(pop).findByRole("figure", { name: "Glide curve and residual" }, { timeout: 5000 });
    expect(within(figure).getByRole("img", { name: /Target curve with ease glides/ })).toBeTruthy();
  });

  it.each([
    ["groove.beatLab.metronome", "Pulse and click"],
    ["practice.scale.noteGate", "Pulse and click"],
    ["notes.accuracyEncoding", "Note colours"],
    ["keyboard.colors.target", "Note colours"],
    ["notation.minNote", "On the staff"],
    ["games.courseSpeedFactor", "Tempo and spacing"],
    ["pitchCatcher.fallSeconds", "Tempo and spacing"],
  ])("shows E4/E9/E10/E11 for %s", async (id, title) => {
    render(<SettingControl def={def(id)} />);
    fireEvent.contextMenu(row(id));
    const pop = await screen.findByRole("dialog");
    expect(await within(pop).findByRole("figure", { name: title }, { timeout: 5000 })).toBeTruthy();
    if (id === "groove.beatLab.metronome") expect(pop.querySelectorAll(".explainer-metro-row")).toHaveLength(3);
  });
});
