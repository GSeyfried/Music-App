import { describe, expect, it } from "vitest";
import { renderChord } from "../library/chords";
import type { ChordRef } from "../library/types";
import { formatName } from "../music/spelling";
import { chordChoices, chordPool, compareChord, emptyPoolReason, gradeChoice, identifyChord, nextChord, toPitch, voiceChord, type ChordPools } from "./chordCurriculum";

const ALL: ChordPools = {
  roots: ["C", "D", "E", "F", "G", "A", "B"],
  accidentals: ["natural", "sharp", "flat"],
  qualities: ["major", "minor", "diminished"],
  inversions: [0, 1, 2],
  rareRoots: false,
};
const symbol = (ref: ChordRef) => renderChord(ref)!.symbol;
const ref = (root: string, definitionId: string, inversion = 0): ChordRef => ({ root, definitionId, inversion });

describe("chord curriculum over the shared catalog", () => {
  it("naturals only gives the white-key chords", () => {
    const pool = chordPool({ ...ALL, accidentals: ["natural"], inversions: [0] });
    expect(pool.map(symbol).sort()).toEqual(["Am", "Bdim", "C", "Dm", "Em", "F", "G"]);
  });

  it("leaves out double accidentals and rare roots by default", () => {
    const symbols = chordPool({ ...ALL, inversions: [0] }).map(symbol);
    expect(symbols).not.toContain("F♭");
    expect(symbols).not.toContain("D♯"); // needs F𝄪
    expect(symbols).toContain("E♭m");
    expect(chordPool({ ...ALL, rareRoots: true, inversions: [0] }).map(symbol)).toContain("C♭");
  });

  it("every pooled chord spells each tone by degree and agrees with its MIDI pitches", () => {
    const pool = chordPool({ ...ALL, qualities: ["major", "minor", "diminished", "augmented", "sus2", "sus4", "dominant-7", "major-7", "minor-7", "half-diminished-7", "diminished-7"], inversions: [0, 1, 2, 3] });
    expect(pool.length).toBeGreaterThan(200);
    for (const r of pool) {
      const v = voiceChord(r, 55)!;
      expect(v.midis[0]).toBeGreaterThanOrEqual(49);
      expect(v.midis[0]).toBeLessThanOrEqual(61);
      v.tones.forEach((t, i) => expect((t.octave + 1) * 12 + [0, 2, 4, 5, 7, 9, 11]["CDEFGAB".indexOf(t.letter)] + t.accidental).toBe(v.midis[i]));
      expect(new Set(v.tones.map((t) => t.letter)).size).toBe(v.tones.length);
    }
  });

  it("spells E♭ minor with G♭ and F♯ major with A♯", () => {
    expect(renderChord(ref("Eb", "minor"))!.tones.map((t) => formatName(toPitch(t))).join(" ")).toBe("E♭ G♭ B♭");
    expect(renderChord(ref("F#", "major"))!.tones.map((t) => formatName(toPitch(t))).join(" ")).toBe("F♯ A♯ C♯");
  });

  it("third inversion only appears for four-note qualities", () => {
    expect(chordPool({ ...ALL, inversions: [3] })).toEqual([]);
    expect(emptyPoolReason({ ...ALL, inversions: [3] })).toMatch(/seventh/);
    expect(emptyPoolReason({ ...ALL, roots: [] })).toMatch(/root/);
  });

  it("never repeats the previous chord immediately", () => {
    const pool = chordPool({ ...ALL, roots: ["C"], accidentals: ["natural"], qualities: ["major"] });
    for (let i = 0; i < 20; i++) expect(nextChord(pool, 60, pool[0])!.symbol).not.toBe(symbol(pool[0]));
  });

  it("tells exact, voicing, inversion and different chords apart", () => {
    const target = voiceChord(ref("C", "major", 1), 64)!; // E G C
    expect(target.midis).toEqual([64, 67, 72]);
    expect(compareChord([64, 67, 72], target)).toEqual({ kind: "exact" });
    expect(compareChord([52, 67, 72], target)).toEqual({ kind: "voicing" });
    expect(compareChord([60, 64, 67], target)).toEqual({ kind: "inversion" });
    expect(compareChord([60, 63, 67], target)).toEqual({ kind: "different", heard: { rootPc: 0, definitionId: "minor" } });
    expect(identifyChord([64, 67, 72])).toEqual({ rootPc: 0, definitionId: "major" });
  });

  it("offers plausible distinct distractors including the answer", () => {
    const answer = ref("C", "major", 1);
    const choices = chordChoices(answer, chordPool(ALL), 6, false, () => 0.3).map(symbol);
    expect(choices).toHaveLength(6);
    expect(choices).toContain("C/E");
    expect(new Set(choices).size).toBe(6);
  });

  it("grades spelling only when the prompt shows it", () => {
    const answer = ref("Db", "major");
    const sameKeys = ref("C#", "major");
    expect(gradeChoice(sameKeys, answer, "contextual", true)).toMatchObject({ correct: false, text: expect.stringMatching(/Same piano keys/) });
    expect(gradeChoice(sameKeys, answer, "contextual", false).correct).toBe(true);
    expect(gradeChoice(sameKeys, answer, "accept", true).correct).toBe(true);
    expect(gradeChoice({ ...answer, inversion: 1 }, answer, "contextual", true).text).toMatch(/inversion/);
  });
});
