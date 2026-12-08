import { describe, expect, it } from "vitest";
import {
  BEAT_CELLS,
  buildBeatPattern,
  drumLaneForKey,
  timingOnlyPattern,
} from "./beatEngine";

describe("shared beat engine", () => {
  it("maps spoken fruit cells to their standard note-value attacks", () => {
    expect(BEAT_CELLS.pear.offsets).toEqual([0]);
    expect(BEAT_CELLS.lemon.offsets).toEqual([0, 0.5]);
    expect(BEAT_CELLS.coconut.offsets).toEqual([0, 0.25, 0.5]);
    expect(BEAT_CELLS.watermelon.offsets).toEqual([0, 0.25, 0.5, 0.75]);
  });

  it("builds the coconut course from the same timed phrase model as GROOVE", () => {
    const pattern = buildBeatPattern("coconut-coconut", "single");
    expect(pattern.beats).toBe(4);
    expect(pattern.hits).toHaveLength(12);
    expect(pattern.hits.slice(0, 3).map((hit) => hit.beat)).toEqual([0, 0.25, 0.5]);
    expect(pattern.hits.every((hit) => hit.lane === "kick")).toBe(true);
  });

  it("adds hi-hat pulses and snare backbeats as coordination parts", () => {
    const pattern = buildBeatPattern("watermelon-lemon", "backbeat");
    expect(pattern.hits.filter((hit) => hit.lane === "hat").map((hit) => hit.beat)).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
    expect(pattern.hits.filter((hit) => hit.lane === "snare").map((hit) => hit.beat)).toEqual([1, 3]);
  });

  it("collapses simultaneous kit voices for microphone timing-only scoring", () => {
    const layered = buildBeatPattern("watermelon-lemon", "backbeat");
    const timing = timingOnlyPattern(layered);
    expect(new Set(timing.hits.map((hit) => hit.beat)).size).toBe(timing.hits.length);
    expect(timing.hits.every((hit) => hit.lane === "kick")).toBe(true);
  });

  it("supports three remappable computer-keyboard layouts", () => {
    expect(drumLaneForKey("F", "homeRow")).toBe("kick");
    expect(drumLaneForKey("s", "leftHand")).toBe("snare");
    expect(drumLaneForKey("3", "numberRow")).toBe("hat");
    expect(drumLaneForKey("x", "homeRow")).toBeNull();
  });
});
