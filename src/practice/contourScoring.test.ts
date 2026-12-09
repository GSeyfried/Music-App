import { describe, expect, it } from "vitest";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { EngineStore } from "../engine/store";
import type { NoteEvent } from "../engine/protocol";
import { setAppSetting } from "../settings/appSettings";
import { DEFAULT_GLIDE } from "../session/contour";
import { contourParamsFor, contourScoringFromSettings, contourTargetForTake, evaluateAttempt, mergeLegato, sameContourScoring } from "./contourScoring";
import { PracticeStore } from "./practiceStore";
import { scaleTarget } from "./ScaleCurve";
import { scaleTake } from "./scales";
import { DEFAULT_SCORING } from "./types";

const OPTS = { tonic: 0, kind: "major" as const, octave: 4, direction: "up" as const, noteBeats: 1, bpm: 120, beatsPerBar: 4, beatUnit: 4, noteGate: 0.9 };
const CONTOUR = { ...DEFAULT_SCORING, model: "contour" as const };

describe("contour scoring (practice side)", () => {
  it("generated scales carry their glide as the target and their curve follows it", () => {
    const glide = { ...DEFAULT_GLIDE, curve: "linear" as const, lengthMs: 100 };
    const take = scaleTake({ ...OPTS, glide });
    expect(take.target).toEqual({ glide });
    // C4 → D4 changes at 475 ms (midpoint of the 450–500 ms gap): halfway up there.
    const at = (ms: number) => take.pitch.find((p) => p.frame === ms * 48)?.midi;
    expect(at(200)).toBe(60);
    expect(at(480)).toBeCloseTo(61.1, 1);
    const target = contourTargetForTake(take, CONTOUR);
    expect(target.kinds[47]).toBe("glide");
    // Singing the take itself scores full marks, on the grid (fixed time).
    const self = evaluateAttempt(take, take, CONTOUR).report;
    expect(self.alignment).toBe("fixed");
    expect(self.overall).toBeGreaterThan(99.9);
    // Without a glide the take is exact steps, as before.
    expect(scaleTake(OPTS).target).toBeUndefined();
  });

  it("matches the Wait-mode drawing of the same scale", () => {
    const glide = { ...DEFAULT_GLIDE, curve: "ease" as const, lengthMs: 80 };
    const drawn = scaleTarget([60, 62, 64], 500, 0.9, glide);
    const take = contourTargetForTake(scaleTake({ ...OPTS, glide }), CONTOUR);
    expect(drawn.points.slice(0, 140)).toEqual(take.points.slice(0, 140));
  });

  it("reads the settings and only syncs when they differ", async () => {
    const want = contourScoringFromSettings();
    expect(want.model).toBe("contour");
    expect(sameContourScoring(DEFAULT_SCORING, want)).toBe(false);
    expect(sameContourScoring({ ...DEFAULT_SCORING, ...want }, want)).toBe(true);
    const store = new PracticeStore(createEngine(new MockEngine({ realtime: false })), new EngineStore("mock"));
    await store.refresh();
    expect(store.getSnapshot().config.scoring.model).toBe("contour");
    setAppSetting("practice.scoring.transitionWindowMs", 200);
    await store.syncContourScoring();
    expect(store.getSnapshot().config.scoring.contour?.transitionWindowMs).toBe(200);
    setAppSetting("practice.scoring.transitionWindowMs", 120);
  });

  it("merges legato slide pieces like the engine", () => {
    const n = (start: number, end: number, note: number): NoteEvent => ({ startFrame: start, endFrame: end, note, midi: note, cents: 0, stabilityCents: 0, clarity: 1, frames: (end - start) / 480 });
    // A 100 ms slide piece running straight into a held note joins it.
    const merged = mergeLegato([n(0, 24_000, 60), n(24_000, 28_800, 61), n(28_800, 52_800, 62)], DEFAULT_SCORING, 48_000);
    expect(merged.map((m) => [m.startFrame, m.endFrame, m.note])).toEqual([
      [0, 24_000, 60],
      [24_000, 52_800, 62],
    ]);
  });

  it("uses DTW unless both takes sit on a start-aligned grid", () => {
    const take = scaleTake(OPTS);
    expect(contourParamsFor(take, take, CONTOUR).alignment).toBe("fixed");
    expect(contourParamsFor(take, { ...take, grid: null }, CONTOUR).alignment).toBe("dtw");
    expect(contourParamsFor(take, take, { ...CONTOUR, contour: { ...CONTOUR.contour!, alignment: "dtw" } }).alignment).toBe("dtw");
  });
});
