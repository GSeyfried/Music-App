import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { NavStore } from "../nav/navStore";
import { getAppSetting, resetAppSettings, setAppSetting } from "../settings/appSettings";

beforeEach(() => {
  resetAppSettings();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance", "requestAnimationFrame", "cancelAnimationFrame", "Date"] });
});
afterEach(() => vi.useRealTimers());

function openBeatLab() {
  const nav = new NavStore();
  render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
  act(() => nav.navigate("games", [{ id: "beats", title: "GROOVE · Beat Lab" }]));
  return screen.getByRole("region", { name: "GROOVE · Beat Lab" });
}

describe("GROOVE · Beat Lab", () => {
  it("plays an attempt to the end and grades it, even with mistakes", async () => {
    setAppSetting("groove.beatLab.beatId", "pulse");
    setAppSetting("groove.beatLab.bpm", 120); // 500 ms per beat
    setAppSetting("groove.beatLab.bars", 1);
    setAppSetting("groove.beatLab.demo", false);
    setAppSetting("groove.inputMode", "keyboard");
    const lab = openBeatLab();
    expect(within(lab).getByRole("table", { name: "Steady quarters pattern" })).toBeTruthy();
    await act(async () => fireEvent.click(within(lab).getByRole("button", { name: "Start" })));
    expect(within(lab).getByText("Count-in…")).toBeTruthy();
    // Count-in is one bar (4 × 500 ms) after an 80 ms lead.
    act(() => vi.advanceTimersByTime(2080));
    expect(within(lab).getByText("Play!")).toBeTruthy();
    // Hit beats 1, 2 and 4 on time; skip beat 3 (a mistake that must not stop the game).
    for (const beat of [0, 1, 3]) {
      act(() => vi.advanceTimersByTime(beat === 0 ? 0 : beat === 1 ? 500 : 1000));
      act(() => fireEvent.keyDown(window, { key: "f" }));
    }
    act(() => vi.advanceTimersByTime(2000));
    expect(within(lab).getByLabelText(/^Grade [A-E], \d+ out of 100/)).toBeTruthy();
    expect(within(lab).getByText(/3 on the beat · 1 missed · 0 extra/)).toBeTruthy();
    expect(getAppSetting("scores.best")["beatLab:pulse"]).toBeGreaterThan(0);
    // Next beat type moves on and sets its suggested tempo.
    fireEvent.click(within(lab).getByRole("button", { name: "Next beat type" }));
    expect(getAppSetting("groove.beatLab.beatId")).toBe("halves");
  });

  it("an attempt with no hits still ends with a grade and advice", async () => {
    setAppSetting("groove.beatLab.bars", 1);
    setAppSetting("groove.beatLab.demo", false);
    const lab = openBeatLab();
    await act(async () => fireEvent.click(within(lab).getByRole("button", { name: "Start" })));
    act(() => vi.advanceTimersByTime(10_000));
    expect(within(lab).getByText(/No hits were heard/)).toBeTruthy();
    expect(within(lab).getByRole("button", { name: "Again" })).toBeTruthy();
  });
});

describe("error boundary", () => {
  it("shows a restart card instead of breaking the app", () => {
    vi.useRealTimers();
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    let broken = true;
    function Flaky() {
      if (broken) throw new Error("boom");
      return <p>Working again</p>;
    }
    render(<ErrorBoundary label="Beat Lab"><Flaky /></ErrorBoundary>);
    expect(screen.getByRole("alert", { name: "Beat Lab stopped" })).toBeTruthy();
    broken = false;
    fireEvent.click(screen.getByRole("button", { name: "Restart Beat Lab" }));
    expect(screen.getByText("Working again")).toBeTruthy();
    spy.mockRestore();
  });
});
