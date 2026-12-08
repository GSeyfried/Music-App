import { describe, expect, it } from "vitest";
import { CHORD_INVERSIONS, SCALE_PRESETS, choicesAround, randomNote, sameNotes, scaleMidi, scalePitchClasses } from "./trainerLogic";

describe("theory trainer logic", () => {
  it("reuses the scale library for named presets", () => {
    const cMajor = SCALE_PRESETS.find((preset) => preset.label === "C Major");
    const cHarmonicMinor = SCALE_PRESETS.find((preset) => preset.label === "C Harmonic minor");
    expect(cMajor && scaleMidi(cMajor)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(cHarmonicMinor && scalePitchClasses(cHarmonicMinor)).toEqual([0, 2, 3, 5, 7, 8, 11]);
  });

  it("contains exact root, first, and second inversion drills", () => {
    expect(CHORD_INVERSIONS.filter((chord) => chord.label.startsWith("C major")).map(({ label, midis }) => ({ label, midis }))).toEqual([
      { label: "C major · root position", midis: [60, 64, 67] },
      { label: "C major · 1st inversion", midis: [64, 67, 72] },
      { label: "C major · 2nd inversion", midis: [67, 72, 76] },
    ]);
    expect(sameNotes([72, 64, 67], [64, 67, 72])).toBe(true);
    expect(sameNotes([60, 64, 68], [60, 64, 67])).toBe(false);
  });

  it("keeps generated notes in range and avoids an immediate repeat", () => {
    expect(randomNote(43, 77, 43, () => 0)).toBe(44);
    expect(randomNote(77, 43, 77, () => 0.999)).toBe(43);
  });

  it("builds compact answer sets containing the answer", () => {
    const choices = choicesAround(["a", "b", "c", "d", "e"], "c", 4, () => 0.25);
    expect(choices).toHaveLength(4);
    expect(choices).toContain("c");
    expect(new Set(choices).size).toBe(4);
  });
});
