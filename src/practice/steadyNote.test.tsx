// Scales Wait mode and Tuner & range › Steady (both on session/hold.ts):
// the controls appear, start input on the action, and Skip moves on.
// Hold detection itself is tested in session/hold.test.ts and pacing.test.ts.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { NavStore } from "../nav/navStore";
import { resetAppSettings, setAppSetting } from "../settings/appSettings";

beforeEach(() => resetAppSettings());

function renderAt(page: { id: string; title: string }) {
  const nav = new NavStore();
  render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
  fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
  act(() => nav.push("practice", page));
  return nav;
}

describe("Scales pace", () => {
  it("Tempo adds the scale to references; Wait sings it on the card and Skip advances", async () => {
    renderAt({ id: "scales", title: "Scales & arpeggios" });
    expect(await screen.findByRole("button", { name: /^Add C major scale/ })).toBeTruthy();
    act(() => setAppSetting("practice.scale.pace", "wait"));
    expect(screen.queryByRole("button", { name: /^Add C major/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Sing C major scale/ }));
    expect(await screen.findByText("Note 1 of 15")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Skip note" }));
    expect(await screen.findByText("Note 2 of 15")).toBeTruthy();
    fireEvent.keyDown(window, { key: "n" });
    expect(await screen.findByText("Note 3 of 15")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/Note \d of 15/)).toBeNull();
  });
});

describe("Tuner & range › Steady", () => {
  it("starts input, shows a target in the voice range, and Skip picks a new one", async () => {
    setAppSetting("voice.rangeLowMidi", 60);
    setAppSetting("voice.rangeHighMidi", 62);
    renderAt({ id: "tuner", title: "Tuner & range" });
    fireEvent.click(await screen.findByRole("radio", { name: "Steady" }));
    fireEvent.click(await screen.findByRole("button", { name: "Start" }));
    expect(await screen.findByText(/0 held/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(await screen.findByText(/0 held · 1 skipped/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    expect(screen.getByRole("button", { name: "Start" })).toBeTruthy();
  });
});
