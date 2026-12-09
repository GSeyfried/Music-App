import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { NavStore } from "../nav/navStore";
import { getAppSetting, resetAppSettings, setAppSetting } from "../settings/appSettings";

beforeEach(() => {
  resetAppSettings();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "performance", "requestAnimationFrame", "cancelAnimationFrame", "Date"] });
});
afterEach(() => vi.useRealTimers());

describe("GROOVE · Pulse Gap", () => {
  it("removes the guide after one bar and grades silent-section taps", async () => {
    setAppSetting("groove.inputMode", "keyboard");
    setAppSetting("groove.pulse.bpm", 120);
    setAppSetting("groove.pulse.silentBars", 1);
    const nav = new NavStore();
    render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
    act(() => nav.navigate("games", [{ id: "pulse", title: "GROOVE · Pulse Gap" }]));
    const game = screen.getByRole("region", { name: "GROOVE · Pulse Gap" });
    await act(async () => fireEvent.click(within(game).getByRole("button", { name: "Start" })));
    expect(within(game).getByText("Hear the guide")).toBeTruthy();
    act(() => vi.advanceTimersByTime(2080));
    expect(within(game).getByText("Keep the pulse")).toBeTruthy();
    expect(game.querySelector(".groove-pulse")).toBeNull();
    for (let beat = 0; beat < 4; beat++) {
      if (beat > 0) act(() => vi.advanceTimersByTime(500));
      act(() => fireEvent.keyDown(window, { key: "f" }));
    }
    act(() => vi.advanceTimersByTime(700));
    expect(within(game).getByText(/4 on pulse · 0 missed · 0 extra/)).toBeTruthy();
    expect(getAppSetting("scores.best").pulseGap).toBe(100);
  });
});
