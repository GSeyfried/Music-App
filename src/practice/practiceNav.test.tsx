// Practice hub and its pages as nav pages: cards, Continue, deep links, the
// Sing it back chain (library › reference › attempt) and input on demand.

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { NavStore } from "../nav/navStore";
import { getAppSetting, resetAppSettings, setAppSetting } from "../settings/appSettings";
import { practiceStoreFor } from "./PracticeContext";
import { scaleReference } from "./scales";
import { navSingKey, singStack, storeSingKey } from "./singNav";
import type { PracticeSnapshot } from "./practiceStore";
import type { AttemptRecord, ReferenceSummary } from "./types";

beforeEach(() => resetAppSettings());

function renderApp() {
  const mock = new MockEngine({ realtime: false });
  const client = createEngine(mock);
  const nav = new NavStore();
  render(<App client={client} nav={nav} />);
  return { mock, client, nav };
}

const crumbs = () => within(screen.getByRole("navigation", { name: "Breadcrumb" })).getAllByRole("listitem").map((li) => li.textContent);

describe("Practice hub", () => {
  it("Fundamentals lessons: mark a training done, or Start here to skip everything before it", async () => {
    renderApp();
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Play along: Fundamentals/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Mark Half steps done" }));
    expect(getAppSetting("learn.fundamentals.guidedDone")).toEqual(["m1-half-steps#0", "m1-half-steps#1", "m1-half-steps#2"]);
    expect(await screen.findByRole("button", { name: /^Continue: Whole steps/ })).toBeTruthy();
    fireEvent.contextMenu(screen.getByRole("button", { name: "Mark The inversion cycle through the keys done" }).closest("li")!);
    fireEvent.click(await screen.findByRole("menuitem", { name: /Start here/ }));
    await waitFor(() => expect(screen.getByRole("button", { name: /^Continue: The inversion cycle/ })).toBeTruthy());
    expect(getAppSetting("learn.fundamentals.guidedDone")).toContain("m2-play#1");
  });

  it("Fundamentals guided lessons: Start opens step 1 with the coach card; Next step walks the training", async () => {
    renderApp();
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Play along: Fundamentals/ }));
    fireEvent.click(await screen.findByRole("button", { name: /^Start: Half steps/ }));
    await waitFor(() => expect(getAppSetting("learn.fundamentals.view")).toBe("practice"));
    expect(getAppSetting("learn.fundamentals.exercise")).toBe("intervals.half-steps");
    expect(getAppSetting("learn.fundamentals.guided")).toBe("m1-half-steps#0");
    const coach = await screen.findByRole("note", { name: "Lesson" });
    expect(within(coach).getByText(/Start on C/)).toBeTruthy();
    fireEvent.click(within(coach).getByRole("button", { name: /Next step/ }));
    await waitFor(() => expect(getAppSetting("learn.fundamentals.guided")).toBe("m1-half-steps#1"));
    expect(getAppSetting("learn.fundamentals.tonic")).toBe(4);
    expect(await screen.findByText(/no black key between E and F/)).toBeTruthy();
    fireEvent.click(within(screen.getByRole("note", { name: "Lesson" })).getByRole("button", { name: "Leave lesson" }));
    await waitFor(() => expect(screen.queryByRole("note", { name: "Lesson" })).toBeNull());
  });

  it("opens Play along: Fundamentals with its picker, options, Learn panel and the shared player", async () => {
    renderApp();
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Play along: Fundamentals/ }));
    // Opens on the course: Continue goes to the first lesson and switches to the player.
    fireEvent.click(await screen.findByRole("button", { name: "Practice sets…" }));
    const sets = await screen.findByRole("dialog", { name: "Practice sets" });
    expect(within(sets).getByText("Unit 1 · First steps", { exact: false })).toBeTruthy();
    fireEvent.click(within(sets).getByRole("button", { name: /^Continue:/ }));
    await waitFor(() => expect(getAppSetting("learn.fundamentals.view")).toBe("practice"));
    expect(getAppSetting("learn.fundamentals.exercise")).toBe("rhythm.whole-and-half-notes");
    expect(screen.getByRole("button", { name: /^Next lesson: Quarter notes/ })).toBeTruthy();
    // Bottom bar: Skip to next follows the course; At the end: Continue to next turns looping off.
    fireEvent.click(screen.getByRole("button", { name: /Skip to next/ }));
    await waitFor(() => expect(getAppSetting("learn.fundamentals.exercise")).toBe("rhythm.quarter-notes"));
    fireEvent.click(screen.getByRole("button", { name: "Continue to next" }));
    expect(getAppSetting("learn.fundamentals.atEnd")).toBe("next");
    expect(getAppSetting("learn.loop")).toBe(false);
    const module = (await screen.findByRole("combobox", { name: "Module" })) as HTMLSelectElement;
    expect(screen.getByRole("combobox", { name: "Exercise" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Learn$/ }));
    expect(await screen.findByRole("dialog", { name: /^Learn ·/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    // Changing module picks its first exercise and shows only relevant options.
    fireEvent.change(module, { target: { value: "07-progressions" } });
    await waitFor(() => expect(getAppSetting("learn.fundamentals.exercise")).toBe("progressions.I-IV-V-I"));
    // Options open in a modal, showing only what this exercise uses.
    fireEvent.click(screen.getByRole("button", { name: /Options$/ }));
    const options = await screen.findByRole("dialog", { name: /^Options ·/ });
    expect(within(options).getByRole("combobox", { name: "Texture" })).toBeTruthy();
    expect(within(options).queryByRole("combobox", { name: "Direction" })).toBeNull();
    fireEvent.click(within(options).getByRole("button", { name: "Close" }));
    const seed = getAppSetting("learn.fundamentals.seed");
    fireEvent.click(screen.getByRole("button", { name: /New variation/ }));
    expect(getAppSetting("learn.fundamentals.seed")).not.toBe(seed);
  });

  it("shows the rule line and the tool cards that push their pages", async () => {
    const { nav } = renderApp();
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    expect(await screen.findByText("Sing it, play it, read it: tools, games and live widgets.")).toBeTruthy();
    const titles = ["Sing it back", "Scales & arpeggios", "Play along: Sheet music", "Play along: Falling notes", "Play along: Practice", "Play along: Fundamentals", "Theory", "Tuner & range"];
    for (const t of titles) expect(screen.getByRole("button", { name: new RegExp(`^${t}(?! wiki)`) })).toBeTruthy();
    expect(screen.queryByRole("radiogroup", { name: "Practice" })).toBeNull(); // no activity switch
    expect(screen.queryByRole("button", { name: /^Continue/ })).toBeNull(); // nothing opened yet
    fireEvent.click(screen.getByRole("button", { name: /^Tuner & range/ }));
    expect(nav.current("practice")).toEqual({ id: "tuner", title: "Tuner & range" });
    expect(await screen.findByRole("region", { name: "Tuner" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Live pitch" })).toBeTruthy();
    expect(crumbs()).toEqual(["Practice", "Tuner & range"]);
  });

  it("Continue reopens the last page, and honours nav.showContinueCard", async () => {
    setAppSetting("nav.lastActivity", { "practice.sing": { id: "voice", title: "Voice check" } });
    const { nav } = renderApp();
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Continue\s*Sing · Voice check/ }));
    expect(await screen.findByRole("region", { name: "Range Finder" })).toBeTruthy();
    expect(crumbs()).toEqual(["Practice", "Voice check"]);
    // Voice check shows with input off, and Find my range starts input itself.
    expect(screen.getByRole("status", { name: "Audio input is off" }).textContent).toMatch(/press Find my range/);
    fireEvent.click(screen.getByRole("button", { name: "Find my range" }));
    await screen.findByRole("button", { name: "Next: highest note" });
    fireEvent.click(screen.getByRole("button", { name: "Back to Practice" }));
    expect(nav.current("practice")).toBeNull();
    act(() => setAppSetting("nav.showContinueCard", false));
    expect(screen.queryByRole("button", { name: /^Continue/ })).toBeNull();
  });

  it("a deep link to Scales selects the linked library scale", async () => {
    const { nav } = renderApp();
    act(() => nav.navigate("practice", [{ id: "scales", title: "Scales", params: { scaleId: "scale:9:harmonicMinor" } }]));
    const card = await screen.findByRole("region", { name: "Scale exercise" });
    expect(within(card).getByRole("button", { name: "Add A harmonic minor scale" })).toBeTruthy();
    expect((within(card).getByRole("combobox", { name: "Pick from Library" }) as HTMLSelectElement).value).toBe("scale:9:harmonicMinor");
    expect((within(card).getByRole("combobox", { name: "Scale" }) as HTMLSelectElement).value).toBe("harmonicMinor");
    // Picking from the Library changes key and scale.
    fireEvent.change(within(card).getByRole("combobox", { name: "Pick from Library" }), { target: { value: "scale:2:dorian" } });
    expect(within(card).getByRole("button", { name: "Add D dorian scale" })).toBeTruthy();
  });

  it("opens Play along: Practice on the shared falling-notes stage", async () => {
    const { nav } = renderApp();
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Play along: Practice/ }));
    expect(nav.current("practice")?.id).toBe("learn-practice");
    // It opens on preset cards (Recent / Recommended / all, with search past 15 cards).
    expect(await screen.findByRole("searchbox", { name: "Search Practice presets" })).toBeTruthy();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search Practice presets" }), { target: { value: "arpegio minr" } });
    fireEvent.click(await screen.findByRole("button", { name: /^Minor arpeggios Root/ }));
    expect(getAppSetting("learn.exercise.type")).toBe("arpeggio");
    expect(getAppSetting("learn.exercise.recent")[0]).toBe("arp:minor");
    expect(await screen.findByRole("region", { name: "Exercise picker" })).toBeTruthy();
    expect(screen.getByRole("img", { name: /Falling notes: each bar/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start" })).toBeTruthy();
  });

  it("Theory opens without the microphone; Listen to me with the mic starts it", async () => {
    const { mock, client } = renderApp();
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Theory(?! wiki)/ }));
    expect(await screen.findByRole("region", { name: "Theory trainer" })).toBeTruthy();
    expect(screen.queryByText(/Assess · Theory/)).toBeNull();
    expect(screen.queryByRole("status", { name: "Audio input is off" })).toBeNull();
    act(() => mock.tick(0.1));
    expect((await client.status()).capturing).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: /^Options/ }));
    fireEvent.click(screen.getByRole("button", { name: "Listen to me" }));
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Listen with" })).getByRole("radio", { name: "Mic" }));
    expect(getAppSetting("practice.theory.listenInput")).toBe("microphone");
    await waitFor(async () => expect((await client.status()).capturing).toBe(true));
  });
});

describe("Sing it back as nav pages", () => {
  it("a Library deep link with referenceId opens the reference under Sing it back", async () => {
    const { client, nav } = renderApp();
    const reference = scaleReference({ tonic: 2, kind: "major", octave: 4, direction: "up", noteBeats: 1, bpm: 100, beatsPerBar: 4, beatUnit: 4, noteGate: 0.9 });
    await client.call("practice_import_library", { library: { formatVersion: 1, references: [reference] }, replace: false });
    act(() => nav.navigate("practice", [{ id: "sing", title: "Sing it back", params: { referenceId: reference.id } }]));
    expect(await screen.findByRole("region", { name: `Reference ${reference.name}` })).toBeTruthy();
    await waitFor(() => expect(crumbs()).toEqual(["Practice", "Sing it back", reference.name]));
    expect(practiceStoreFor(client)?.getSnapshot().selectedId).toBe(reference.id);
    // NavBar Back is the way out (no hand-written back buttons).
    fireEvent.click(screen.getByRole("button", { name: "Back to Sing it back" }));
    expect(await screen.findByRole("region", { name: "Record a reference" })).toBeTruthy();
    expect(practiceStoreFor(client)?.getSnapshot().view).toBe("library");
  });

  it("a stale link to a deleted reference falls back to the reference list", async () => {
    const { client, nav } = renderApp();
    act(() => nav.navigate("practice", [{ id: "sing", title: "Sing it back", params: { referenceId: "gone" } }]));
    expect(await screen.findByRole("region", { name: "Record a reference" })).toBeTruthy();
    await waitFor(() => expect(crumbs()).toEqual(["Practice", "Sing it back"]));
    expect(practiceStoreFor(client)?.getSnapshot().selectedId).toBeNull();
  });

  const summary = (id: string, name: string) => ({ id, name }) as ReferenceSummary;
  const snap = (patch: Partial<PracticeSnapshot>) =>
    ({ view: "library", selectedId: null, result: null, references: [summary("r1", "Verse")], detail: null, ...patch }) as PracticeSnapshot;

  it("keys and stacks follow the store's view", () => {
    expect(navSingKey({ id: "sing", title: "Sing it back" })).toBe("lib");
    expect(navSingKey({ id: "sing", title: "Sing it back", params: { referenceId: "r1" } })).toBe("ref:r1");
    expect(navSingKey({ id: "sing-result", title: "Attempt 2", params: { referenceId: "r1", attemptId: "a2" } })).toBe("res:r1:a2");
    expect(navSingKey({ id: "scales", title: "Scales" })).toBeNull();
    const result = { id: "a2", number: 2 } as AttemptRecord;
    expect(storeSingKey(snap({ view: "result", selectedId: "r1", result }))).toBe("res:r1:a2");
    expect(storeSingKey(snap({ view: "reference", selectedId: null }))).toBe("lib");

    // From the hub: the root is added.
    expect(singStack([], snap({ view: "result", selectedId: "r1", result })).map((p) => p.title)).toEqual(["Sing it back", "Verse", "Attempt 2"]);
    // A reference opened from Scales stays under Scales; back to the library pops to Scales.
    const scales = { id: "scales", title: "Scales" };
    const underScales = [scales, { id: "sing-reference", title: "Old", params: { referenceId: "r1" } }];
    expect(singStack(underScales, snap({ view: "reference", selectedId: "r1" })).map((p) => p.title)).toEqual(["Scales", "Verse"]);
    expect(singStack(underScales, snap({ view: "library" }))).toEqual([scales]);
  });
});
