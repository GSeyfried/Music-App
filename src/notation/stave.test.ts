import { describe, expect, it } from "vitest";
import { beamByBeat, beatGroups, breakLines } from "./stave";
import { loadVexFlow } from "./vexflow";

describe("shared stave building", () => {
  it("groups beams by beat", () => {
    expect(beatGroups(4, 4)).toEqual([[1, 4]]);
    expect(beatGroups(2, 2)).toEqual([[1, 4]]);
    expect(beatGroups(6, 8)).toEqual([[3, 8]]);
    expect(beatGroups(3, 8)).toEqual([[3, 8]]);
    expect(beatGroups(2, 8)).toEqual([[2, 8]]);
    expect(beatGroups(5, 8)).toEqual([[2, 8], [3, 8]]);
    expect(beatGroups(7, 8)).toEqual([[2, 8], [2, 8], [3, 8]]);
  });

  it("beams eighths and sixteenths in beat groups, rests break beams", async () => {
    const vf = await loadVexFlow();
    const notes = (durations: string[]) => durations.map((d) => new vf.StaveNote({ keys: ["b/4"], duration: d }));
    // 4/4: eight eighths → four beamed pairs.
    expect(beamByBeat(vf, notes(Array(8).fill("8")), { beats: 4, beatType: 4, ink: "#000" })).toHaveLength(4);
    // 4/4: sixteen sixteenths → four beams of four.
    const sixteenths = beamByBeat(vf, notes(Array(16).fill("16")), { beats: 4, beatType: 4, ink: "#000" });
    expect(sixteenths.map((b) => b.getNotes().length)).toEqual([4, 4, 4, 4]);
    // 3/8: the whole bar is one group; 6/8 two dotted-quarter groups.
    expect(beamByBeat(vf, notes(["8", "8", "8"]), { beats: 3, beatType: 8, ink: "#000" })).toHaveLength(1);
    expect(beamByBeat(vf, notes(Array(6).fill("8")), { beats: 6, beatType: 8, ink: "#000" })).toHaveLength(2);
    // The old percussion groups (one eighth per group) left eighths unbeamed (REQUESTS #17).
    expect(vf.Beam.generateBeams(notes(Array(8).fill("8")), { groups: [new vf.Fraction(1, 8)] })).toHaveLength(0);
    // Quarters are never beamed; a rest breaks a group.
    expect(beamByBeat(vf, notes(["q", "q", "q", "q"]), { beats: 4, beatType: 4, ink: "#000" })).toHaveLength(0);
    expect(beamByBeat(vf, notes(["8", "8r", "8", "8"]), { beats: 4, beatType: 4, ink: "#000" })).toHaveLength(1);
  });

  it("breaks lines greedily with a header per line", () => {
    expect(breakLines([100, 100, 100], 250, () => 20)).toEqual([[0, 1], [2]]);
  });
});
