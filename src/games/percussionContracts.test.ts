import { describe, expect, it } from "vitest";
import { buildBeatPattern } from "./beatEngine";
import { estimateLatency, percussionPartFromPattern } from "./percussionContracts";

describe("percussion follow-up contracts", () => {
  it("adapts the shared beat pattern to a versioned score part", () => {
    const part = percussionPartFromPattern(buildBeatPattern("watermelon-lemon", "backbeat"), {
      id: "lesson-1",
      meter: { beats: 4, beatUnit: 4 },
      bpm: 92,
      kitId: "synth-default",
    });
    expect(part.schemaVersion).toBe(1);
    expect(part.events.some((event) => event.lane === "snare")).toBe(true);
    expect(part.events.every((event) => event.instrumentId)).toBe(true);
  });

  it("uses a robust median for latency and reports insufficient evidence", () => {
    const rules = { minSamples: 4, highConfidenceJitterMs: 8 };
    expect(estimateLatency("midi", [42, 40, 41], rules)).toBeNull();
    expect(estimateLatency("midi", [40, 42, 41, 300, 39], rules)).toMatchObject({
      offsetMs: 41,
      jitterMs: 1,
      confidence: "high",
      sampleCount: 5,
    });
  });
});
