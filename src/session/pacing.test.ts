import { describe, expect, it } from "vitest";
import type { HoldConfig } from "./hold";
import { skipWaitNote, startWaitRun, stepWaitRun, waitRunDone } from "./waitRun";
import { nextTarget, randomHoldMs, skipSteady, startSteady, stepSteady, type SteadyConfig } from "./steady";

const f = (midi: number | null) => ({ midi, clarity: 0.95 });

describe("Scales Wait mode", () => {
  const cfg: HoldConfig = { minClarity: 0.8, maxDriftCents: null, toleranceCents: 25, holdMs: 1000 };

  it("waits on each note until it is held, then moves on", () => {
    let run = startWaitRun([60, 62, 64], 0);
    run = stepWaitRun(run, f(62), 0, cfg); // wrong note: no progress
    run = stepWaitRun(run, f(62), 2000, cfg);
    expect(run.index).toBe(0);
    run = stepWaitRun(run, f(60.1), 2100, cfg);
    run = stepWaitRun(run, f(60.1), 3100, cfg);
    expect(run.index).toBe(1);
    expect(run.noteMs[0]).toBe(3100);
    // Holding the old note does not advance the new one.
    run = stepWaitRun(run, f(60), 5000, cfg);
    expect(run.index).toBe(1);
  });

  it("finishes after the last note and records the time", () => {
    let run = startWaitRun([60], 0);
    run = stepWaitRun(run, f(60), 0, cfg);
    run = stepWaitRun(run, f(60), 1000, cfg);
    expect(waitRunDone(run)).toBe(true);
    expect(run.finishedMs).toBe(1000);
    expect(stepWaitRun(run, f(70), 2000, cfg)).toBe(run);
  });

  it("can accept any octave and skip a note", () => {
    let run = startWaitRun([60, 62], 0);
    run = stepWaitRun(run, f(72), 0, cfg, true);
    run = stepWaitRun(run, f(72), 1000, cfg, true);
    expect(run.index).toBe(1);
    run = skipWaitNote(run, 1500);
    expect(waitRunDone(run)).toBe(true);
    expect(Number.isNaN(run.noteMs[1])).toBe(true);
  });
});

describe("Tuner stability practice", () => {
  const cfg: SteadyConfig = { minClarity: 0.8, toleranceCents: 25, minHoldMs: 1000, maxHoldMs: 5000, low: 48, high: 72, maxLeapSemitones: 7 };
  const fixed = (v: number) => () => v;

  it("picks a hold between min and max, and a nearby new target in range", () => {
    expect(randomHoldMs(cfg, fixed(0))).toBe(1000);
    expect(randomHoldMs(cfg, fixed(0.5))).toBe(3000);
    expect(randomHoldMs({ minHoldMs: 4000, maxHoldMs: 2000 }, fixed(0))).toBe(2000);
    for (let i = 0; i < 50; i++) {
      const t = nextTarget(60, cfg, Math.random);
      expect(t).not.toBe(60);
      expect(Math.abs(t - 60)).toBeLessThanOrEqual(7);
    }
    expect(nextTarget(72, cfg, fixed(0.999))).toBeLessThanOrEqual(72);
    expect(nextTarget(null, { low: 60, high: 60, maxLeapSemitones: 3 }, fixed(0.5))).toBe(60);
  });

  it("changes the target after the random hold; drifting out only restarts it", () => {
    let s = startSteady(cfg, fixed(0)); // target 48, 1000 ms
    expect(s).toMatchObject({ target: 48, requiredMs: 1000 });
    let r = stepSteady(s, f(48), 0, cfg, fixed(0));
    r = stepSteady(r.state, f(48), 600, cfg, fixed(0));
    r = stepSteady(r.state, f(49), 700, cfg, fixed(0)); // out of tune: hold lost, no failure
    expect(r.state.hold.status).toBe("lost");
    expect(r.state.target).toBe(48);
    r = stepSteady(r.state, f(48), 800, cfg, fixed(0));
    r = stepSteady(r.state, f(48), 1800, cfg, fixed(0));
    expect(r.changed).toBe(true);
    expect(r.state.matched).toBe(1);
    expect(r.state.target).not.toBe(48);
    s = skipSteady(r.state, cfg, fixed(0));
    expect(s.skipped).toBe(1);
  });
});
