import { describe, expect, it } from "vitest";
import { buildBeatPattern } from "./beatEngine";
import { beatTypeById } from "./beatLabLogic";
import { inferStepsPerBeat, planBeatNotation } from "./beatNotationPlan";

describe("percussion notation planning", () => {
  it("writes rests and drum changes on the selected subdivision grid", () => {
    const beat = beatTypeById("rests");
    const cells = planBeatNotation({ id: beat.id, name: beat.name, beats: beat.beatsPerBar, hits: beat.bar }, beat.beatsPerBar, beat.stepsPerBeat);
    expect(cells.map((cell) => cell.rest)).toEqual([false, false, true, false]);
    expect(cells.map((cell) => cell.duration)).toEqual(["q", "q", "q", "q"]);
  });

  it("marks triplet cells and preserves all three positions", () => {
    const beat = beatTypeById("triplets");
    const cells = planBeatNotation({ id: beat.id, name: beat.name, beats: beat.beatsPerBar, hits: beat.bar }, beat.beatsPerBar, beat.stepsPerBeat);
    expect(cells).toHaveLength(12);
    expect(cells.every((cell) => cell.tuplet && cell.duration === "8")).toBe(true);
  });

  it("writes explicit half notes and dotted-eighth figures", () => {
    const halves = beatTypeById("halves");
    expect(planBeatNotation({ id: halves.id, name: halves.name, beats: 4, hits: halves.bar }, 4, 1).map((cell) => cell.duration)).toEqual(["h", "h"]);
    const dotted = beatTypeById("dotted");
    const cells = planBeatNotation({ id: dotted.id, name: dotted.name, beats: 4, hits: dotted.bar }, 4, 4);
    expect(cells.slice(0, 2).map((cell) => [cell.duration, cell.dots])).toEqual([["8", 1], ["16", 0]]);
  });

  it("turns simultaneous kit layers into percussion chords", () => {
    const pattern = buildBeatPattern("watermelon", "backbeat");
    expect(inferStepsPerBeat(pattern)).toBe(4);
    const cells = planBeatNotation(pattern, pattern.beats, 4);
    expect(cells.find((cell) => cell.beat === 1)?.lanes).toEqual(["kick", "snare", "hat"]);
  });
});
