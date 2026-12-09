// Smoke test per practice page on the shared page layout (REQUESTS #6): its
// widgets render, the dashboard lists them, and hide/show works.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { pageShortcutGroups } from "../lib/pageShortcuts";
import { NavStore } from "../nav/navStore";
import { getAppSetting, resetAppSettings } from "../settings/appSettings";

beforeEach(() => resetAppSettings());

function open(id: string, title: string) {
  const nav = new NavStore({ initialTab: "practice" });
  render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
  act(() => nav.push("practice", { id, title }));
  return nav;
}

/** Opens the dashboard, hides `widget`, checks it left the page, and shows it again. */
async function hideAndShow(dashboardName: string, widget: string, button = "Page", row = widget) {
  expect(await screen.findByRole("region", { name: widget })).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: button })[0]);
  const dash = screen.getByRole("dialog", { name: dashboardName });
  fireEvent.click(within(dash).getByRole("checkbox", { name: `Show ${row}` }));
  expect(screen.queryByRole("region", { name: widget })).toBeNull();
  fireEvent.click(within(dash).getByRole("checkbox", { name: `Show ${row}` }));
  expect(screen.getByRole("region", { name: widget })).toBeTruthy();
  fireEvent.keyDown(document.activeElement ?? dash, { key: "Escape" });
}

describe("practice pages on the shared layout", () => {
  it("Sing it back", async () => {
    open("sing", "Sing it back");
    await hideAndShow("Sing it back dashboard", "Record a reference");
    expect(screen.getByRole("region", { name: "References" })).toBeTruthy();
    expect(pageShortcutGroups().some((g) => g.title === "Sing it back")).toBe(true);
  });

  it("Scales & arpeggios", async () => {
    open("scales", "Scales & arpeggios");
    await hideAndShow("Scales & arpeggios dashboard", "Arpeggio exercise");
    expect(getAppSetting("widgets.layouts").scales).toBeUndefined();
    expect(pageShortcutGroups().some((g) => g.title === "Scales & arpeggios")).toBe(true);
  });

  it("Theory (its Panels button is the dashboard)", async () => {
    open("theory", "Theory");
    await hideAndShow("Theory dashboard", "Piano panel", "Panels", "Piano");
  });

  it("Tuner & range: each tab has its own layout and keys switch tabs", async () => {
    open("tuner", "Tuner & range");
    await hideAndShow("Tuner dashboard", "Live pitch");
    expect(pageShortcutGroups().some((g) => g.title === "Tuner & range")).toBe(true);
    fireEvent.keyDown(window, { key: "]" });
    await hideAndShow("Range dashboard", "Range Finder");
    fireEvent.keyDown(window, { key: "]" });
    await hideAndShow("Steady dashboard", "Steady practice");
  });

  it("Play along with no music open still has its dashboard", async () => {
    open("sheet", "Play along");
    await screen.findByText("No music open");
    fireEvent.keyDown(window, { key: "Escape" });
    const dash = screen.getByRole("dialog", { name: "Play along dashboard" });
    expect(within(dash).getByText("Music & view")).toBeTruthy();
  });
});
