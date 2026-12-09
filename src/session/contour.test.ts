// The TS contour evaluator against the vectors written by the Rust tests
// (crates/voiceloop-analysis/src/contour/tests.rs), plus live-use checks.

import { describe, expect, it } from "vitest";
import raw from "../../crates/voiceloop-analysis/testdata/contour_vectors.json?raw";
import type { CurveSample, EvalParams, GlideCurve, GlideShape, StepNote, TargetContour } from "../models/domain";
import { DEFAULT_GLIDE, LiveContour, StepRun, evaluateContour, glideProgress, residualAt, targetFromCurve, targetFromSteps } from "./contour";

interface StepsInput {
  name: string;
  source: "steps";
  notes: StepNote[];
  glide: GlideShape;
  hopMs: number;
  transitionWindowMs: number;
}
interface CurveInput {
  name: string;
  source: "curve";
  samples: CurveSample[];
  notes: StepNote[];
  durationMs: number;
  hopMs: number;
  minClarity: number;
  smoothMs: number;
  centreNotes: boolean;
  transitionWindowMs: number;
}
type TargetInput = StepsInput | CurveInput;

const vectors = JSON.parse(raw) as {
  progress: { curve: GlideCurve; radius: number; values: number[] }[];
  targets: { input: TargetInput; expected: TargetContour }[];
  evaluations: { name: string; target: TargetInput; attempt: CurveSample[]; params: EvalParams; expected: unknown }[];
};

function build(input: TargetInput): TargetContour {
  return input.source === "steps"
    ? targetFromSteps(input.notes, input.glide, input.hopMs, input.transitionWindowMs)
    : targetFromCurve(input.samples, input.notes, input.durationMs, {
        hopMs: input.hopMs,
        minClarity: input.minClarity,
        smoothMs: input.smoothMs,
        centreNotes: input.centreNotes,
        transitionWindowMs: input.transitionWindowMs,
      });
}

/** Deep equality with a numeric tolerance (Rust reports f32). */
function close(actual: unknown, expected: unknown, path = "$"): string | null {
  if (typeof expected === "number" && typeof actual === "number") {
    return Math.abs(actual - expected) <= 2e-3 + 1e-5 * Math.abs(expected) ? null : `${path}: ${actual} ≠ ${expected}`;
  }
  if (expected === null || typeof expected !== "object") return actual === expected ? null : `${path}: ${String(actual)} ≠ ${String(expected)}`;
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) return `${path}: length ${Array.isArray(actual) ? actual.length : "?"} ≠ ${expected.length}`;
    for (let i = 0; i < expected.length; i++) {
      const e = close(actual[i], expected[i], `${path}[${i}]`);
      if (e) return e;
    }
    return null;
  }
  if (typeof actual !== "object" || actual === null) return `${path}: not an object`;
  for (const k of Object.keys(expected)) {
    const e = close((actual as Record<string, unknown>)[k], (expected as Record<string, unknown>)[k], `${path}.${k}`);
    if (e) return e;
  }
  return null;
}

describe("contour model matches the Rust vectors", () => {
  it("glide progress", () => {
    for (const p of vectors.progress) {
      const values = p.values.map((_, i) => glideProgress(p.curve, i / 10, Math.fround(p.radius)));
      expect(close(values, p.values), `${p.curve} r=${p.radius}`).toBeNull();
    }
  });

  it.each(vectors.targets.map((t) => [t.input.name, t] as const))("target: %s", (_, t) => {
    expect(close(build(t.input), t.expected)).toBeNull();
  });

  it.each(vectors.evaluations.map((e) => [e.name, e] as const))("evaluation: %s", (_, e) => {
    expect(close(evaluateContour(build(e.target), e.attempt, e.params), e.expected)).toBeNull();
  });
});

describe("contour live use", () => {
  const notes: StepNote[] = [
    { startMs: 0, endMs: 500, midi: 60 },
    { startMs: 500, endMs: 1000, midi: 62 },
  ];

  it("reads the residual against the glide curve, not the step", () => {
    const target = targetFromSteps(notes, { ...DEFAULT_GLIDE, curve: "linear", lengthMs: 200 });
    // Halfway through the glide the curve is at 61: singing 61 is on target.
    expect(residualAt(target, 500, 61)).toBeCloseTo(0, 3);
    expect(residualAt(target, 200, 60.25)).toBeCloseTo(25, 3);
    expect(residualAt(target, 2000, 60)).toBeNull();
  });

  it("builds a step target from a run whose notes arrive as it happens (Glider pipes)", () => {
    const run = new StepRun();
    // Pipe on C4 for 0–400 ms (sung 10¢ sharp), nothing until 600, then D4 to 1000 (sung exactly).
    for (let t = 0; t < 1000; t += 10) {
      const target = t < 400 ? 60 : t < 600 ? null : 62;
      const sung = t < 400 ? 60.1 : t < 600 ? 61 : 62;
      const r = run.step(t, target, sung, 1);
      if (t === 200) expect(r).toBeCloseTo(10, 6);
      if (t === 500) expect(r).toBeNull();
    }
    const ev = run.finish(1000);
    expect(run.notes).toEqual([
      { startMs: 0, endMs: 400, midi: 60 },
      { startMs: 600, endMs: 1000, midi: 62 },
    ]);
    expect(ev?.report.regions.map((g) => Math.round(g.medianCents ?? NaN))).toEqual([10, 0]);
    expect(ev?.report.overall).toBeGreaterThan(99);
    expect(new StepRun().finish(100)).toBeNull();
  });

  it("scores a live run on the target clock", () => {
    const target = targetFromSteps(notes, { ...DEFAULT_GLIDE, curve: "ease", lengthMs: 120 });
    const live = new LiveContour(target);
    for (let t = 0; t <= 1000; t += 10) {
      const k = Math.round(t / 10);
      live.push(t, target.points[k] === null ? null : (target.points[k] as number) - 0.2, 0.95);
    }
    const r = live.evaluate().report;
    expect(r.alignment).toBe("fixed");
    expect(r.regions.map((g) => Math.round(g.medianCents ?? 0))).toEqual([-20, -20]);
    // credit(20) = 1 − 10/40 = 0.75
    expect(r.intonation).toBeCloseTo(75, 0);
  });
});
