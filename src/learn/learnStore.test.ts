import { beforeEach, describe, expect, it, vi } from "vitest";
import type { EngineClient } from "../engine/client";
import { getAppSetting, resetAppSettings } from "../settings/appSettings";
import { generateScaleExercise } from "./exercises";
import { LearnStore } from "./learnStore";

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
