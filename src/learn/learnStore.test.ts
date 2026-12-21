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
