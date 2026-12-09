import { describe, expect, it } from "vitest";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { EngineStore } from "../engine/store";
import { setAppSetting } from "../settings/appSettings";
import { DEFAULT_GLIDE } from "../session/contour";
import { contourParamsFor, contourScoringFromSettings, contourTargetForTake, evaluateAttempt, sameContourScoring } from "./contourScoring";
import { contourCountsLine } from "./ContourResult";
import { PracticeStore } from "./practiceStore";
import { scaleTarget } from "./ScaleCurve";
import { isGeneratedReference, reglideTake, sameGlide, scaleTake, takeGlide } from "./scales";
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

  it("uses DTW unless both takes sit on a start-aligned grid", () => {
    const take = scaleTake(OPTS);
    expect(contourParamsFor(take, take, CONTOUR).alignment).toBe("fixed");
    expect(contourParamsFor(take, { ...take, grid: null }, CONTOUR).alignment).toBe("dtw");
    expect(contourParamsFor(take, take, { ...CONTOUR, contour: { ...CONTOUR.contour!, alignment: "dtw" } }).alignment).toBe("dtw");
  });

  it("rebuilds a generated reference with new glide settings only when asked (Update curve)", async () => {
    const old = scaleTake(OPTS);
    const glide = { ...DEFAULT_GLIDE, curve: "linear" as const, lengthMs: 100 };
    expect(sameGlide(takeGlide(old), { ...DEFAULT_GLIDE, curve: "step" })).toBe(true);
    expect(sameGlide(takeGlide(old), glide)).toBe(false);
    const rebuilt = reglideTake(old, glide);
    expect(rebuilt.target).toEqual({ glide });
    expect(rebuilt.notes.map((n) => n.midi)).toEqual(old.notes.map((n) => n.midi));
    expect(rebuilt.pitch).toEqual(scaleTake({ ...OPTS, glide }).pitch);
    expect(isGeneratedReference({ id: "scale-x", take: old })).toBe(true);
    expect(isGeneratedReference({ id: "rec-1", take: { ...old, target: undefined } })).toBe(false);

    const store = new PracticeStore(createEngine(new MockEngine({ realtime: false })), new EngineStore("mock"));
    await store.refresh();
    const ref = { id: "scale-test", name: "C major scale", createdAtMs: 1, take: old, attempts: [], nextAttemptNumber: 1 };
    await store.addReference(ref);
    await store.reglideReference("scale-test", glide);
    expect(store.getSnapshot().detail?.take.target).toEqual({ glide });
  });

  it("counts notes from the contour regions in curve mode, calling out left-out notes", () => {
    const region = (index: number, extra: Partial<{ missed: boolean; skipped: boolean; uncertain: boolean }> = {}) => ({
      index, startMs: 0, endMs: 1, targetMidi: 60, frames: 10, sungFrames: 10, coverage: 1, medianCents: 0, spreadCents: 0,
      uncertain: false, missed: false, skipped: false, ...extra,
    });
    const report = {
      alignment: "dtw" as const, tempoRatio: 1, offsetMs: 0, transpositionSemitones: 0, frames: 50, sungFrames: 40, coverage: 0.8,
      intonation: 90, overall: 80, medianCents: 0, medianAbsCents: 5, uncertain: false,
      regions: [region(0), region(1, { missed: true, skipped: true }), region(2, { missed: true, uncertain: true }), region(3, { uncertain: true }), region(4)],
    };
    expect(contourCountsLine(report)).toBe("2 of 5 notes sung, 2 missed (1 left out), 1 with unclear pitch (not scored).");
  });
});
