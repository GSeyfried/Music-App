import { describe, expect, it } from "vitest";
import { SCALE_PRESETS, scaleSpelled, choicesAround, randomNote, scaleMidi, scalePitchClasses } from "./trainerLogic";

describe("theory trainer logic", () => {
  it("reuses the scale library for named presets", () => {
    const cMajor = SCALE_PRESETS.find((preset) => preset.label === "C Major");
    const cHarmonicMinor = SCALE_PRESETS.find((preset) => preset.label === "C Harmonic minor");
    expect(cMajor && scaleMidi(cMajor)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(cHarmonicMinor && scalePitchClasses(cHarmonicMinor)).toEqual([0, 2, 3, 5, 7, 8, 11]);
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

  it("writes scale presets with correct spelling", () => {
    const names = (label: string) => scaleSpelled(SCALE_PRESETS.find((p) => p.label === label)!).map((p) => `${p.letter}${p.alter > 0 ? "#" : p.alter < 0 ? "b" : ""}`).join(" ");
    expect(names("C Major")).toBe("C D E F G A B C");
    expect(names("C Harmonic minor")).toBe("C D Eb F G Ab B C");
  });
});
