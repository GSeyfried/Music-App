// Sheet music practice: phrasing helpers, the store against the simulated
// engine, and the UI inside Practice Lab. ScoreView (VexFlow) is replaced by a
// stub here: jsdom cannot lay out notation, and its own tests cover it.

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { EngineStore } from "../engine/store";
import { projectDialogs } from "../engine/bridge";
import { resetAppSettings, setAppSetting } from "../settings/appSettings";
import { ScoreStore, playbackNotes } from "./scoreStore";
import { liveNoteMarks, pitchLabel, resultNoteMarks, soundingKeyFifths, verdictText, weakestMeasures } from "./text";
import type { ScoreViewProps } from "./ScoreView";
import type { ExpectedEvent, MeasureResult, PerformedNote, Score } from "./types";
import melodyExpected from "./fixtures/melody.expected.json";
import melodyScore from "./fixtures/melody.score.json";

vi.mock("./ScoreView", () => ({
  ScoreView: (p: ScoreViewProps) => (
    <figure aria-label={p.label ?? "Sheet music"} data-cursor={(p.cursorEventIds ?? []).join(",")} data-marks={JSON.stringify(p.noteMarks)}>
      {p.score.measures.map((m) => (
        <button key={m.index} type="button" aria-label={`Measure ${m.number}`} onClick={(e) => p.onMeasureClick?.(m.index, e.shiftKey)}>
          {m.number}
        </button>
      ))}
      <output aria-label="Selected measures">{p.selection ? `${p.selection.first}-${p.selection.last}` : "none"}</output>
    </figure>
  ),
}));

const expected = (melodyExpected as unknown as { events: ExpectedEvent[] }).events;
const score = melodyScore as unknown as Score;

function setup() {
  const mock = new MockEngine({ realtime: false });
  const client = createEngine(mock);
  const engineStore = new EngineStore("mock");
  const store = new ScoreStore(client, engineStore);
  return { mock, client, engineStore, store };
}

beforeEach(() => resetAppSettings());
afterEach(() => resetAppSettings());

describe("sheet music text", () => {
  it("names notes and phrases verdicts", () => {
    expect(pitchLabel(61)).toBe("C♯4");
    // One spelling with the tuner: B♭ without a key, A♯ only where the key says so.
    expect(pitchLabel(70)).toBe("B♭4");
    expect(pitchLabel(70, { keyFifths: 5 })).toBe("A♯4");
    expect(pitchLabel(70, { keyFifths: -1, octave: false })).toBe("B♭");
    expect(soundingKeyFifths(null, 0)).toBeUndefined();
    const played = (live: PerformedNote["live"], pitches: number[], exp: number | null): PerformedNote => ({
      index: 0,
      ids: [1],
      time: 0,
      pitches,
      midi: null,
      duration: null,
      velocity: null,
      confidence: 1,
      source: "microphone",
      live,
      expected: exp,
      pass: 0,
    });
    expect(verdictText(played("correct", [60], 0), expected)).toBe("On track: C4");
    expect(verdictText(played("wrong", [66], 4), expected)).toBe("Try G4 — heard F♯4. Keep playing.");
    expect(verdictText(played("extra", [71], null), expected)).toBe("Heard B4 between score notes — keep playing.");
    expect(verdictText(null, expected)).toBeNull();
  });

  it("maps live marks and outcomes to note heads", () => {
    const marks = expected.map(() => "pending" as const) as ("pending" | "correct" | "wrong" | "skipped")[];
    marks[0] = "correct";
    marks[1] = "wrong";
    marks[2] = "skipped";
    const m = liveNoteMarks(expected, marks, 3, true);
    expect(m[expected[0].noteIds[0]]).toBe("correct");
    expect(m[expected[1].noteIds[0]]).toBe("wrong");
    expect(m[expected[2].noteIds[0]]).toBe("skipped");
    expect(m[expected[3].noteIds[0]]).toBe("current");
    // With feedback colors off only the cursor is shown.
    expect(Object.values(liveNoteMarks(expected, marks, 3, false))).toEqual(["current"]);
    const r = resultNoteMarks(expected, [
      { index: 0, measure: 0, result: "missed", performed: null, played: [], cents: null, timingMs: null, durationRatio: null, wrongTries: 0 },
      { index: 1, measure: 0, result: "notReached", performed: null, played: [], cents: null, timingMs: null, durationRatio: null, wrongTries: 0 },
    ]);
    expect(r).toEqual({ [expected[0].noteIds[0]]: "missed" });
  });

  it("orders the weakest measures and plays at the chosen tempo", () => {
    const mr = (measure: number, acc: number | null, wrong = 1): MeasureResult => ({
      measure,
      passes: 1,
      expected: 4,
      correct: 3,
      wrong,
      missed: 0,
      extra: 0,
      wrongTries: 0,
      noteAccuracy: acc,
      meanAbsCents: null,
      timingMedianAbsMs: null,
    });
    expect(weakestMeasures([mr(0, 90), mr(1, 40), mr(2, 100, 0)]).map((m) => m.measure)).toEqual([1, 0]);
    const notes = playbackNotes(expected, score, 50, 2);
    expect(notes[0]).toMatchObject({ midi: 62, start: 0 });
    // 100 qpm at 50%: the 2nd note starts 1.2 s in.
    expect(notes[1].start).toBeCloseTo(1.2, 5);
  });
});

describe("score store with the simulated engine", () => {
  it("searches, imports, edits and removes works", async () => {
    const { store } = setup();
    await store.refresh();
    expect(store.getSnapshot().works.map((w) => w.title)).toEqual(["Test Melody", "Repeat Study", "Little Piano Piece"]);
    await store.search("piano");
    expect(store.getSnapshot().works.map((w) => w.title)).toEqual(["Little Piano Piece"]);
    await store.search("");
    const reports = await store.importFiles(["/tmp/Autumn Study.musicxml", "/tmp/scan.pdf", "/tmp/broken.musicxml"]);
    expect(reports?.map((r) => r.status)).toEqual(["imported", "storedOnly", "failed"]);
    expect(reports?.[2].error).toMatch(/could not be read/);
    expect(store.getSnapshot().works).toHaveLength(5);
    const id = store.getSnapshot().works.find((w) => w.title === "Autumn Study")!.id;
    await store.updateWork(id, { title: "Autumn Etude", tags: ["warm-up"] });
    await store.search("warm");
    expect(store.getSnapshot().works.map((w) => w.title)).toEqual(["Autumn Etude"]);
    await store.removeWork(id);
    expect(store.getSnapshot().works).toHaveLength(0);
  });

  it("follows a session, applies marks, stops with results and keeps history", async () => {
    const { mock, client, store } = setup();
    const off = await client.subscribe((e) => store.applyEvent(e));
    await store.openWork("wmelody");
    const s0 = store.getSnapshot();
    expect(s0.view).toBe("practice");
    expect(s0.score?.metadata.title).toBe("Test Melody");
    expect(s0.expected).toHaveLength(14);
    expect(await store.start("microphone")).toBe(true);
    expect(store.getSnapshot().status?.active).toBe(true);
    for (let i = 0; i < 6; i++) act(() => void mock.score.step());
    const s1 = store.getSnapshot();
    expect(s1.marks[2]).toBe("wrong");
    expect(s1.marks[5]).toBe("skipped");
    expect(s1.marks[6]).toBe("correct");
    expect(s1.cursor).toBe(7);
    expect(s1.lastPlayed?.live).toBe("correct");
    const record = await store.stop();
    expect(record?.evaluation.summary.wrong).toBe(1);
    expect(record?.evaluation.summary.missed).toBe(1);
    expect(store.getSnapshot().result?.id).toBe(record?.id);
    expect(store.getSnapshot().status?.active).toBe(false);
    expect(store.getSnapshot().history).toHaveLength(1);
    // A new store (as after a restart of the view) sees the stored history.
    const other = new ScoreStore(client, new EngineStore("mock"));
    await other.openWork("wmelody");
    await waitFor(() => expect(other.getSnapshot().history).toHaveLength(1));
    await other.openSession(record!.id);
    expect(other.getSnapshot().result?.id).toBe(record!.id);
    expect(other.getSnapshot().resultExpected).toHaveLength(14);
    off();
  });

  it("sends the selected measures as the session range, with looping", async () => {
    const { mock, store } = setup();
    const start = vi.spyOn(mock.score, "invoke");
    await store.openWork("wmelody");
    await store.clickMeasure(1, false);
    await store.clickMeasure(2, true);
    expect(store.getSnapshot().range).toEqual({ first: 1, last: 2 });
    expect(store.getSnapshot().expected?.every((e) => e.measure >= 1 && e.measure <= 2)).toBe(true);
    await store.start("midi");
    expect(await store.captureNextMidi(true)).toBe(true);
    expect(start.mock.calls.some((c) => c[0] === "score_capture_next_midi" && (c[1] as { enabled: boolean }).enabled)).toBe(true);
    const call = start.mock.calls.find((c) => c[0] === "score_start")!;
    const spec = (call[1] as { spec: { range: number[]; follow: { loopEnabled: boolean } } }).spec;
    expect(spec.range).toEqual([1, 2]);
    expect(spec.follow.loopEnabled).toBe(true);
    // While following, a click continues from that measure instead of selecting.
    await store.clickMeasure(2, false);
    expect(start.mock.calls.some((c) => c[0] === "score_reposition")).toBe(true);
    expect(store.getSnapshot().range).toEqual({ first: 1, last: 2 });
    await store.cancel();
    setAppSetting("score.loopSelection", false);
    await store.start("midi");
    const last = start.mock.calls.filter((c) => c[0] === "score_start").pop()!;
    expect((last[1] as { spec: { follow: { loopEnabled: boolean } } }).spec.follow.loopEnabled).toBe(false);
  });

  it("ignores a late open reply after another work was opened", async () => {
    const { mock, store } = setup();
    const real = mock.score.invoke.bind(mock.score);
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    vi.spyOn(mock.score, "invoke").mockImplementation((command, args) => {
      if (command === "library_get" && args.workId === "wrepeats") return gate.then(() => real(command, args));
      return real(command, args);
    });
    const slow = store.openWork("wrepeats");
    await store.openWork("wmelody");
    release();
    await slow;
    expect(store.getSnapshot().work?.id).toBe("wmelody");
    expect(store.getSnapshot().score?.metadata.title).toBe("Test Melody");
  });

  it("ignores follow events for another work", async () => {
    const { store } = setup();
    await store.openWork("wmelody");
    store.applyEvent({
      type: "scoreFollow",
      payload: {
        workId: "wother",
        cursor: 5,
        current: 4,
        confidence: 1,
        tempoRatio: null,
        pass: 0,
        played: null,
        marks: [[0, "wrong"]],
        jumped: false,
        passComplete: false,
        wrongTries: 0,
        revised: null,
      },
    });
    expect(store.getSnapshot().marks[0]).toBe("pending");
    expect(store.getSnapshot().cursor).toBeNull();
  });
});

describe("sheet music UI: Library → Practice › Sheet music", () => {
  const crumbs = () => within(screen.getByRole("navigation", { name: "Breadcrumb" })).getAllByRole("listitem").map((li) => li.textContent);

  /** Follow a work from the Library's sheet music list (row menu › Open for practice). */
  async function followFromLibrary(library: HTMLElement, title: string) {
    const row = within(library).getByRole("button", { name: `Open ${title}` }).closest("li") as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: `Actions for ${title}` }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Open for practice" }));
  }

  // Long end-to-end flow: 5 s default is too tight when the full suite runs in parallel.
  it("imports, opens a score, follows, shows results and history", { timeout: 20_000 }, async () => {
    // Microphone path: keep the simulated MIDI keyboard closed (it would be auto-opened and used).
    setAppSetting("hardware.midiAutoOpen", false);
    const mock = new MockEngine({ realtime: false });
    vi.spyOn(projectDialogs, "openScores").mockResolvedValue(["/tmp/New Piece.musicxml", "/tmp/Original.pdf"]);
    render(<App client={createEngine(mock)} />);
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    // The Practice hub comes first; Sheet music with nothing open points to the Library.
    fireEvent.click(await screen.findByRole("button", { name: /^Play along: Sheet music/ }));
    expect(await screen.findByText("No music open")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Music library" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Choose music in Library" }));
    const library = await screen.findByRole("region", { name: "Music library" });
    await within(library).findByRole("button", { name: "Open Test Melody" });

    fireEvent.click(screen.getByRole("button", { name: "Import…" }));
    const report = await screen.findByRole("region", { name: "Import results" });
    expect(within(report).getByText("New Piece.musicxml")).toBeTruthy();
    expect(within(report).getByText(/Kept as a source file/)).toBeTruthy();
    expect(within(report).getByText(/Reading notes from PDFs is not available yet/)).toBeTruthy();

    // Edit details.
    const row = within(library).getByRole("button", { name: "Open New Piece" }).closest("li") as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Actions for New Piece" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: "Edit details" }));
    const form = within(row).getByRole("form", { name: "Edit New Piece" });
    fireEvent.change(within(form).getByLabelText("Composer"), { target: { value: "Me" } });
    fireEvent.click(within(form).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(within(row).getByText(/Me ·/)).toBeTruthy());

    await followFromLibrary(library, "Test Melody");
    const sheet = await screen.findByRole("figure", { name: "Sheet music: Test Melody" });
    expect(crumbs()).toEqual(["Practice", "Play along: Sheet music"]);
    expect(screen.queryByRole("button", { name: /← Library/ })).toBeNull();
    // Select measures 2-3 for looping.
    fireEvent.click(within(sheet).getByRole("button", { name: "Measure 2" }));
    fireEvent.click(within(sheet).getByRole("button", { name: "Measure 3" }), { shiftKey: true });
    await waitFor(() => expect(within(sheet).getByRole("status", { name: "Selected measures" }).textContent).toBe("1-2"));
    expect(screen.getByText(/Selected mm\. 2–3/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    await waitFor(() => expect(within(sheet).getByRole("status", { name: "Selected measures" }).textContent).toBe("none"));

    // One input strip; Start starts input itself.
    expect(screen.getByRole("status", { name: "Audio input is off" }).textContent).toMatch(/press Start/);
    const startBtn = screen.getByRole("button", { name: "Start" });
    await waitFor(() => expect((startBtn as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(startBtn);
    await screen.findByRole("button", { name: "Stop" });
    expect(screen.getByRole("button", { name: "Back one measure" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Start from beginning" })).toBeTruthy();
    for (let i = 0; i < 3; i++) act(() => void mock.score.step());
    await waitFor(() => expect(screen.getByText("Try E4 — heard F4. Keep playing.")).toBeTruthy());
    expect(sheet.getAttribute("data-cursor")).toBe("P1-m0-e3");
    expect(JSON.parse(sheet.getAttribute("data-marks") ?? "{}")["P1-m0-e2-n0"]).toBe("wrong");

    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    const results = await screen.findByRole("region", { name: "Session results" });
    expect(within(results).getByText("Note accuracy")).toBeTruthy();
    expect(within(results).getByText(/relative to your own steady tempo|against your own steady tempo/)).toBeTruthy();
    await screen.findByText(/Practice history \(1\)/);

    // Back to the library (its tab); the work now shows it was practiced.
    fireEvent.click(screen.getByRole("tab", { name: "Library" }));
    const lib2 = await screen.findByRole("region", { name: "Music library" });
    await waitFor(() => expect(within(lib2).getByText("Practiced 1×")).toBeTruthy());
    // Right-click exposes the same actions as the visible overflow button.
    const melodyRow = within(lib2).getByRole("button", { name: "Open Test Melody" }).closest("li") as HTMLElement;
    fireEvent.contextMenu(melodyRow, { clientX: 40, clientY: 50 });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Remove from library…" }));
    expect(within(melodyRow).getByRole("alert").textContent).toMatch(/moves to the library trash/);
    fireEvent.click(within(melodyRow).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(within(lib2).queryByRole("button", { name: "Open Test Melody" })).toBeNull());
  });

  it("follows with MIDI without a microphone prompt, and Back returns to the hub", async () => {
    setAppSetting("score.listen", "midi");
    const mock = new MockEngine({ realtime: false });
    render(<App client={createEngine(mock)} />);
    fireEvent.click(screen.getByRole("tab", { name: "Library" }));
    const library = await screen.findByRole("region", { name: "Music library" });
    await within(library).findByRole("button", { name: "Open Repeat Study" });
    await followFromLibrary(library, "Repeat Study");
    expect(await screen.findByRole("figure", { name: "Sheet music: Repeat Study" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reading games" })).toBeTruthy();
    expect(screen.queryByRole("status", { name: "Audio input is off" })).toBeNull();
    // The open work stays open when you come back to the page.
    fireEvent.click(screen.getByRole("button", { name: "Back to Practice" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Play along.*Open: Repeat Study/ }));
    expect(await screen.findByRole("figure", { name: "Sheet music: Repeat Study" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reading games" }));
    expect(await screen.findByRole("heading", { name: "Rapid Fire" })).toBeTruthy();
    setAppSetting("score.listen", "microphone");
  });

  it("Play along: falling notes view, control keys and an A–B loop from the keyboard", { timeout: 20_000 }, async () => {
    setAppSetting("score.listen", "midi");
    const mock = new MockEngine({ realtime: false });
    render(<App client={createEngine(mock)} />);
    fireEvent.click(screen.getByRole("tab", { name: "Library" }));
    const library = await screen.findByRole("region", { name: "Music library" });
    await within(library).findByRole("button", { name: "Open Test Melody" });
    await followFromLibrary(library, "Test Melody");
    await screen.findByRole("figure", { name: "Sheet music: Test Melody" });
    expect(screen.getByRole("heading", { name: /Test Melody/ })).toBeTruthy();
    // Falling notes: bars over the shared keyboard, no notation.
    fireEvent.click(screen.getByRole("radio", { name: "Falling notes" }));
    expect(await screen.findByRole("img", { name: /^Falling notes/ })).toBeTruthy();
    expect(screen.queryByRole("figure", { name: "Sheet music: Test Melody" })).toBeNull();
    expect(screen.getByRole("img", { name: /^Press C4/ })).toBeTruthy();
    // Control keys (page Options): automatic notes below the song, listed with their computer keys.
    fireEvent.click(screen.getByRole("button", { name: "Options" }));
    const keys = screen.getByRole("list", { name: "Control keys" });
    expect(within(keys).getByText(/Back one measure/)).toBeTruthy();
    expect(within(keys).getAllByText(/\(auto\)/).length).toBe(4);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    // L marks a loop start, L again sets the loop.
    fireEvent.keyDown(window, { key: "l" });
    expect(await screen.findByText(/Loop from m\. 1/)).toBeTruthy();
    fireEvent.keyDown(window, { key: "l" });
    expect(await screen.findByText(/Looping m\. 1\./)).toBeTruthy();
    await waitFor(() => expect(screen.getByText(/Selected m\. 1/)).toBeTruthy());
    fireEvent.keyDown(window, { key: "l" });
    expect(await screen.findByText("Loop cleared.")).toBeTruthy();
    // K starts following (MIDI needs no microphone) and stops it again.
    fireEvent.keyDown(window, { key: "k" });
    await screen.findByRole("button", { name: "Stop" });
    fireEvent.keyDown(window, { key: "k" });
    await screen.findByRole("region", { name: "Session results" });
    setAppSetting("score.displayMode", "score");
    setAppSetting("score.listen", "microphone");
  });
});
