import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { NavStore } from "../nav/navStore";
import { resetAppSettings, setAppSetting } from "../settings/appSettings";
import { buildReport, controlLabel, reportSummary, type ReportInput } from "./report";

const LOCAL_KEY = "voiceloop.feedback.reports";

const input = (over: Partial<ReportInput> = {}): ReportInput => ({
  note: "  Wait mode skips the 3rd note  ",
  tab: "practice",
  tabLabel: "Practice",
  stack: [{ id: "scales", title: "Scales", params: { mode: "wait" } }],
  overlay: null,
  headings: ["Scales"],
  focused: null,
  engine: "mock",
  capturing: false,
  project: null,
  unsavedChanges: false,
  selectedTrack: null,
  theme: "system",
  window: { width: 1200, height: 800 },
  build: { commit: "abc1234", branch: "main", dirty: true, builtAt: "" },
  recentClicks: ["Start"],
  now: new Date("2026-12-09T12:00:00Z"),
  ...over,
});

beforeEach(() => {
  resetAppSettings();
  localStorage.removeItem(LOCAL_KEY);
});

describe("buildReport", () => {
  it("keeps the note, page stack, params and build", () => {
    const r = buildReport(input());
    expect(r.note).toBe("Wait mode skips the 3rd note");
    expect(r.status).toBe("open");
    expect(r.createdAt).toBe("2026-12-09T12:00:00.000Z");
    expect(r.view.breadcrumb).toBe("Practice › Scales");
    expect(r.view.pages).toEqual([{ id: "scales", title: "Scales", params: '{"mode":"wait"}' }]);
    expect(reportSummary(r)).toBe("Practice › Scales · abc1234+");
  });

  it("caps long params and labels", () => {
    const r = buildReport(input({ stack: [{ id: "x", title: "X", params: { big: "a".repeat(2000) } }], recentClicks: ["b".repeat(300)] }));
    expect(r.view.pages[0].params!.length).toBeLessThanOrEqual(400);
    expect(r.recentClicks[0].length).toBeLessThanOrEqual(80);
  });

  it("labels controls by aria-label, then text", () => {
    const el = document.createElement("button");
    el.textContent = "  Play   along ";
    expect(controlLabel(el)).toBe("Play along");
    el.setAttribute("aria-label", "Start");
    expect(controlLabel(el)).toBe("Start");
  });
});

describe("Report box", () => {
  it("⌘B opens it on the current page; Enter saves (browser fallback) and closes", async () => {
    const nav = new NavStore({ initialTab: "practice", initialStacks: { practice: [{ id: "scales", title: "Scales" }] } });
    render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
    act(() => {
      fireEvent.keyDown(window, { key: "b", metaKey: true });
    });
    const box = await screen.findByRole("textbox", { name: /what's wrong/i });
    expect(screen.getByText(/Practice › Scales/, { selector: "summary" })).toBeTruthy();
    fireEvent.change(box, { target: { value: "first note" } });
    fireEvent.keyDown(box, { key: "Enter" });
    await waitFor(() => expect(screen.queryByRole("textbox", { name: /what's wrong/i })).toBeNull());
    const saved = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]");
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ note: "first note", view: { tab: "practice", breadcrumb: "Practice › Scales" } });
  });

  it("⌘Enter mode leaves Enter for new lines; keep-open stays for the next note", async () => {
    setAppSetting("feedback.submitKey", "modEnter");
    setAppSetting("feedback.keepOpen", true);
    render(<App client={createEngine(new MockEngine({ realtime: false }))} />);
    fireEvent.click(screen.getByRole("button", { name: /report a bug/i }));
    const box = await screen.findByRole("textbox", { name: /what's wrong/i });
    fireEvent.change(box, { target: { value: "one" } });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(localStorage.getItem(LOCAL_KEY)).toBeNull();
    fireEvent.keyDown(box, { key: "Enter", metaKey: true });
    await waitFor(() => expect(JSON.parse(localStorage.getItem(LOCAL_KEY) ?? "[]")).toHaveLength(1));
    expect(screen.getByRole("textbox", { name: /what's wrong/i })).toBeTruthy();
    expect(screen.getByText(/1 sent/)).toBeTruthy();
  });

  it("the button can be hidden", () => {
    setAppSetting("feedback.showButton", false);
    render(<App client={createEngine(new MockEngine({ realtime: false }))} />);
    expect(screen.queryByRole("button", { name: /report a bug/i })).toBeNull();
  });
});
