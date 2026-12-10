import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { resetAppSettings } from "../settings/appSettings";
import { NavStore } from "./navStore";
import { globalSearchResults, searchRank } from "./globalSearch";

beforeEach(() => resetAppSettings());

describe("global search ranking", () => {
  it("ranks exact and title-prefix matches ahead of descriptions and requires every word", () => {
    expect(searchRank("tuner", "Tuner", "Pitch tool")).toBe(0);
    expect(searchRank("tune", "Tuner & range", "Pitch tool")).toBe(1);
    expect(searchRank("pitch", "Tuner & range", "Live pitch tool")).toBeGreaterThan(1);
    expect(searchRank("pitch missing", "Tuner", "Live pitch tool")).toBeNull();
    const results = globalSearchResults("Pitch Glider");
    expect(results[0]).toMatchObject({ kind: "tool", title: "Pitch Glider", score: 0 });
  });
});

describe("global search opening", () => {
  it("Cmd+K opens it, Enter navigates to a tool, and a setting opens existing details", () => {
    const nav = new NavStore();
    render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    let input = screen.getByRole("searchbox", { name: "Search tools and settings" });
    fireEvent.change(input, { target: { value: "Pitch Glider" } });
    expect(within(screen.getByRole("dialog", { name: "Search VoiceLoop" })).getAllByRole("option")[0].textContent).toContain("Pitch Glider");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(nav.getSnapshot().active).toBe("practice");
    expect(nav.current("practice")?.id).toBe("glider");

    fireEvent.keyDown(window, { key: "k", metaKey: true });
    input = screen.getByRole("searchbox", { name: "Search tools and settings" });
    fireEvent.change(input, { target: { value: "Smallest widget height" } });
    expect(within(screen.getByRole("dialog", { name: "Search VoiceLoop" })).getAllByRole("option")[0].textContent).toContain("Smallest widget height");
    fireEvent.keyDown(input, { key: "Enter" });
    expect(screen.getByRole("dialog", { name: "Smallest widget height" })).toBeTruthy();
  });
});
