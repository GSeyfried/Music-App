import { describe, expect, it } from "vitest";
import { beatTypeById } from "../games/beatLabLogic";
import { rhythmPlaybackPlan, writtenBars } from "./rhythmTiming";

describe("Library rhythm playback timing", () => {
  it("plays one-bar entries for the configured two bars", () => {
    const plan = rhythmPlaybackPlan(beatTypeById("eighths"), 120, 90, 2);
    expect(plan.repeats).toBe(2);
    expect(plan.pattern.beats).toBe(8);
    expect(plan.stepMs).toBe(250);
    expect(plan.durationMs).toBe(4_000);
  });

  it("plays an authored two-bar pattern once through and uses the fallback tempo", () => {
    const beat = beatTypeById("son-clave-32");
    const plan = rhythmPlaybackPlan(beat, undefined, 100, 2);
    expect(writtenBars(beat.meter)).toBe(2);
    expect(plan.repeats).toBe(1);
    expect(plan.pattern.beats).toBe(8);
    expect(plan.durationMs).toBe(4_800);
  });
});
