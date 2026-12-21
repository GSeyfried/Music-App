import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EngineClient } from "../engine/client";
import { getAppSetting, resetAppSettings, setAppSetting } from "../settings/appSettings";
import { generateScaleExercise } from "./exercises";
import { LearnStore, countInBar } from "./learnStore";

beforeEach(() => resetAppSettings());

describe("LearnStore generated songs", () => {
  it("opens without Library calls and persists LearnPrefs in app settings", () => {
    const call = vi.fn();
    const client = { kind: "mock", call, subscribe: vi.fn() } as unknown as EngineClient;
    const store = new LearnStore(client, () => 1000);
    const song = generateScaleExercise({ tonic: 0, kind: "major", octaves: 1, direction: "up", hands: "right", noteValue: "quarter" });

    store.openGenerated("exercise:c-major", "C major practice", song);
    expect(call).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toMatchObject({ workId: "exercise:c-major", title: "C major practice", song: { title: "C major scale" } });

    store.setTempo(75);
    (store as unknown as { flushSave(): void }).flushSave();
    const saved = getAppSetting("learn.exerciseProgress") as Record<string, { tempo: number }>;
    expect(saved["exercise:c-major"].tempo).toBe(75);

    const reopened = new LearnStore(client, () => 1000);
    reopened.openGenerated("exercise:c-major", "C major practice", song);
    expect(reopened.getSnapshot().tempo).toBe(75);
  });
});

describe("LearnStore wait mode", () => {
  it("starts when the first note is played (no Start), ignores other keys, and advances only on the right key", () => {
    const client = { kind: "mock", call: vi.fn(), subscribe: vi.fn() } as unknown as EngineClient;
    let t = 1000;
    const store = new LearnStore(client, () => t);
    const song = generateScaleExercise({ tonic: 0, kind: "major", octaves: 1, direction: "up", hands: "right", noteValue: "quarter" });
    store.openGenerated("exercise:wait", "Wait test", song);
    store.setMode("wait");
    const first = song.notes[0].midi;
    const key = (note: number, on = true) => store.midi({ kind: on ? "noteOn" : "noteOff", note, velocity: on ? 90 : 0, channel: 0, portId: "p", hostTimeNs: 0, outputFrame: null, transportFrame: null, inputFrame: null } as never);
    key(first + 1);
    key(first + 1, false);
    expect(store.getSnapshot().playing).toBe(false);
    key(first);
    expect(store.getSnapshot()).toMatchObject({ playing: true, live: { hits: 1 } });
    key(first, false);
    t += 5000;
    store.tick();
    expect(store.getSnapshot().waiting).toBe(true); // held at the second note
    key(song.notes[1].midi);
    expect(store.getSnapshot().live.hits).toBe(2);
    store.dispose();
  });
});

describe("LearnStore back on mistake", () => {
  it("a wrong key sends Wait for me back one beat (one jump per smudge)", () => {
    const client = { kind: "mock", call: vi.fn(), subscribe: vi.fn() } as unknown as EngineClient;
    let t = 1000;
    const store = new LearnStore(client, () => t);
    const song = generateScaleExercise({ tonic: 0, kind: "major", octaves: 1, direction: "up", hands: "right", noteValue: "quarter" });
    store.openGenerated("exercise:back", "Back test", song);
    store.setMode("wait");
    setAppSetting("learn.wait.onMistake", "back");
    const key = (note: number, on = true) => store.midi({ kind: on ? "noteOn" : "noteOff", note, velocity: on ? 90 : 0, channel: 0, portId: "p", hostTimeNs: 0, outputFrame: null, transportFrame: null, inputFrame: null } as never);
    const [n0, n1, n2] = song.notes;
    for (const n of [n0, n1, n2]) {
      t += 2000;
      store.tick();
      key(n.midi);
      key(n.midi, false);
    }
    t += 2000;
    store.tick();
    const judge = (store as unknown as { waitJ: { current: { time: number } } }).waitJ;
    expect(judge.current.time).toBeCloseTo(song.notes[3].start);
    key(1); // wrong
    key(1, false);
    expect(judge.current.time).toBeCloseTo(n2.start);
    key(2); // same smudge: no second jump
    key(2, false);
    expect(judge.current.time).toBeCloseTo(n2.start);
    t += 3000;
    key(3); // still finding your place: no jump, not counted
    key(3, false);
    expect(judge.current.time).toBeCloseTo(n2.start);
    expect(store.getSnapshot().live.wrong).toBe(1);
    key(n2.midi); // right again
    key(n2.midi, false);
    t += 3000;
    store.tick();
    key(4); // a new mistake jumps again
    key(4, false);
    expect(judge.current.time).toBeCloseTo(n2.start);
    expect(store.getSnapshot().live.wrong).toBe(2);
    store.dispose();
  });
});

describe("LearnStore reset on mistake", () => {
  it("back to start: jumps to the first note, and a mistake there does not jump again", () => {
    const client = { kind: "mock", call: vi.fn(), subscribe: vi.fn() } as unknown as EngineClient;
    let t = 1000;
    const store = new LearnStore(client, () => t);
    const song = generateScaleExercise({ tonic: 0, kind: "major", octaves: 1, direction: "up", hands: "right", noteValue: "quarter" });
    store.openGenerated("exercise:reset", "Reset test", song);
    store.setMode("wait");
    setAppSetting("learn.wait.onMistake", "back");
    setAppSetting("learn.wait.backTo", "start");
    const key = (note: number, on = true) => store.midi({ kind: on ? "noteOn" : "noteOff", note, velocity: on ? 90 : 0, channel: 0, portId: "p", hostTimeNs: 0, outputFrame: null, transportFrame: null, inputFrame: null } as never);
    for (const n of song.notes.slice(0, 3)) {
      t += 2000;
      store.tick();
      key(n.midi);
      key(n.midi, false);
    }
    t += 2000;
    store.tick();
    const judge = () => (store as unknown as { waitJ: { current: { time: number }; index: number } }).waitJ;
    key(1);
    key(1, false);
    expect(judge().index).toBe(0);
    t += 1000;
    key(2);
    key(2, false);
    expect(judge().index).toBe(0);
    store.dispose();
  });
});

describe("LearnStore keep going", () => {
  it("a wrong key still moves Wait for me on, and counts as a mistake", () => {
    const client = { kind: "mock", call: vi.fn(), subscribe: vi.fn() } as unknown as EngineClient;
    let t = 1000;
    const store = new LearnStore(client, () => t);
    const song = generateScaleExercise({ tonic: 0, kind: "major", octaves: 1, direction: "up", hands: "right", noteValue: "quarter" });
    store.openGenerated("exercise:keep", "Keep test", song);
    store.setMode("wait");
    setAppSetting("learn.wait.onMistake", "keep");
    const key = (note: number, on = true) => store.midi({ kind: on ? "noteOn" : "noteOff", note, velocity: on ? 90 : 0, channel: 0, portId: "p", hostTimeNs: 0, outputFrame: null, transportFrame: null, inputFrame: null } as never);
    key(song.notes[0].midi);
    key(song.notes[0].midi, false);
    t += 2000;
    store.tick();
    const judge = () => (store as unknown as { waitJ: { index: number } }).waitJ;
    expect(judge().index).toBe(1);
    key(song.notes[1].midi + 1); // wrong
    key(song.notes[1].midi + 1, false);
    expect(judge().index).toBe(2);
    expect(store.getSnapshot().live.wrong).toBe(1);
    store.dispose();
  });
});

describe("count-in", () => {
  const bar = (i: number, start: number, beats: number) => ({ order: i, measure: i, label: String(i + 1), start, end: start + beats, beats: Array.from({ length: beats }, (_, b) => start + b), time: { beats: 4, beatType: 4 }, keyFifths: 0, keyMinor: false });
  it("is a full bar, even when the selection starts on a pickup", () => {
    const song = { title: "t", notes: [], measures: [bar(0, 0, 1), bar(1, 1, 4), bar(2, 5, 4)], pedals: [], markers: [], duration: 9, qpm: 60, low: 60, high: 72 };
    expect(countInBar(song, 0)).toEqual({ seconds: 4, offsets: [0, 1, 2, 3] });
    expect(countInBar(song, 1)).toEqual({ seconds: 4, offsets: [0, 1, 2, 3] });
  });
  it("Play along counts 1-4 on the stage before the selection", () => {
    const client = { kind: "mock", call: vi.fn(), subscribe: vi.fn() } as unknown as EngineClient;
    let t = 1000;
    const store = new LearnStore(client, () => t);
    const song = generateScaleExercise({ tonic: 0, kind: "major", octaves: 1, direction: "up", hands: "right", noteValue: "quarter" });
    store.openGenerated("exercise:count", "Count test", song);
    store.setMode("play");
    setAppSetting("learn.countIn", true);
    store.togglePlay();
    expect(store.getSnapshot().countingIn).toBe(true);
    const seen: number[] = [];
    for (let k = 0; k < 400; k++) {
      t += 15;
      store.tick();
      const b = store.getSnapshot().countBeat;
      if (b !== null && seen[seen.length - 1] !== b) seen.push(b);
    }
    expect(seen.slice(0, 4)).toEqual([1, 2, 3, 4]);
    store.dispose();
  });
});

describe("skipping", () => {
  it("scroll/arrows pause and stay paused; Play starts from there; the partial pass is not recorded", () => {
    const client = { kind: "mock", call: vi.fn(), subscribe: vi.fn() } as unknown as EngineClient;
    let t = 1000;
    const store = new LearnStore(client, () => t);
    const song = generateScaleExercise({ tonic: 0, kind: "major", octaves: 1, direction: "up", hands: "right", noteValue: "quarter" });
    store.openGenerated("exercise:skip", "Skip test", song);
    setAppSetting("learn.loop", false);
    store.setMode("listen");
    store.togglePlay();
    t += 500;
    store.tick();
    store.skipMeasure(1);
    expect(store.getSnapshot().playing).toBe(false);
    const m1 = song.measures[1].start;
    expect(store.position()).toBeCloseTo(m1);
    store.skipBy(-100); // clamped to the selection
    expect(store.position()).toBeCloseTo(song.measures[0].start);
    store.skipTo(m1);
    store.setMode("play");
    store.skipTo(m1);
    store.togglePlay();
    expect(store.getSnapshot().playing).toBe(true);
    expect(store.position()).toBeGreaterThanOrEqual(m1 - 4.01); // count-in may run first
    for (let k = 0; k < 2000 && store.getSnapshot().playing; k++) {
      t += 50;
      store.tick();
    }
    const key = `${store.getSnapshot().selection.first}-${store.getSnapshot().selection.last}:${store.getSnapshot().hands}`;
    expect(store.getSnapshot().prefs.progress[key]).toBeUndefined();
    store.dispose();
  });
});

describe("count-in on start only", () => {
  it("loops keep going without a count-in unless learn.countInEveryLoop", () => {
    const client = { kind: "mock", call: vi.fn(), subscribe: vi.fn() } as unknown as EngineClient;
    let t = 1000;
    const store = new LearnStore(client, () => t);
    const song = generateScaleExercise({ tonic: 0, kind: "major", octaves: 1, direction: "up", hands: "right", noteValue: "quarter" });
    store.openGenerated("exercise:loopcount", "Loop count", song);
    store.setMode("listen");
    setAppSetting("learn.countIn", true);
    setAppSetting("learn.loop", true);
    setAppSetting("learn.restSeconds", 0);
    store.togglePlay();
    expect(store.getSnapshot().countingIn).toBe(true);
    let counted = 0;
    let wasCounting = true;
    for (let k = 0; k < 3000; k++) {
      t += 20;
      store.tick();
      const c = store.getSnapshot().countingIn;
      if (c && !wasCounting) counted++;
      wasCounting = c;
      if (store.getSnapshot().pass >= 2) break;
    }
    expect(store.getSnapshot().pass).toBeGreaterThanOrEqual(1);
    expect(counted).toBe(0);
    store.dispose();
  });
});
