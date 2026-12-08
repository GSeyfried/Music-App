import { describe, expect, it } from "vitest";
import { chordSymbol } from "../music/chords";
import { parsePitch } from "../music/spelling";
import { chordChoices, chordPool, emptyPoolReason, gradeChordName, nextChordQuestion, type ChordPools } from "./chordCurriculum";

const ALL: ChordPools = {
  roots: ["C", "D", "E", "F", "G", "A", "B"],
  accidentals: ["natural", "sharp", "flat"],
  qualities: ["major", "minor", "diminished"],
  inversions: [0, 1, 2],
  rareRoots: false,
};
const root = (s: string) => {
  const p = parsePitch(s, 4)!;
  return { letter: p.letter, alter: p.alter };
};

describe("chord curriculum", () => {
  it("naturals only gives the white-key chords", () => {
    const pool = chordPool({ ...ALL, accidentals: ["natural"], inversions: [0] });
    expect(pool.map(chordSymbol).sort()).toEqual(["Am", "B°", "C", "Dm", "Em", "F", "G"]);
  });

  it("leaves out double accidentals and rare roots by default", () => {
    const symbols = chordPool({ ...ALL, inversions: [0] }).map(chordSymbol);
    expect(symbols).not.toContain("F♭"); // rare root
    expect(symbols).not.toContain("D♯");
    expect(symbols).toContain("E♭m");
    expect(chordPool({ ...ALL, rareRoots: true, inversions: [0] }).map(chordSymbol)).toContain("C♭");
  });

  it("third inversion only appears for seventh chords", () => {
    expect(chordPool({ ...ALL, inversions: [3] })).toEqual([]);
    expect(emptyPoolReason({ ...ALL, inversions: [3] })).toMatch(/seventh/);
    expect(chordPool({ ...ALL, qualities: ["dominant7"], inversions: [3] }).length).toBeGreaterThan(0);
  });

  it("explains an empty pool", () => {
    expect(emptyPoolReason({ ...ALL, roots: [] })).toMatch(/root/);
  });

  it("never repeats the previous chord immediately", () => {
    const pool = chordPool({ ...ALL, roots: ["C"], accidentals: ["natural"], qualities: ["major"] });
    const prev = pool[0];
    for (let i = 0; i < 20; i++) {
      const q = nextChordQuestion(pool, ["staffToName"], 60, prev);
      expect(q && chordSymbol(q.chord)).not.toBe(chordSymbol(prev));
    }
  });

  it("offers plausible distractors including the answer", () => {
    const answer = { root: root("C"), quality: "major" as const, inversion: 1 };
    const choices = chordChoices(answer, chordPool(ALL), 6, false, () => 0.3).map(chordSymbol);
    expect(choices).toHaveLength(6);
    expect(choices).toContain("C/E");
    expect(new Set(choices).size).toBe(6);
    // Other inversions and the bass-note mistake are prime confusions.
    expect(choices.some((c) => c === "C" || c === "C/G" || c === "E")).toBe(true);
  });

  it("grades enharmonic spellings by policy", () => {
    const answer = { root: root("Db"), quality: "major" as const, inversion: 0 };
    const sameKeys = { root: root("C#"), quality: "major" as const, inversion: 0 };
    expect(gradeChordName(sameKeys, answer, "contextual")).toMatchObject({ correct: false, text: expect.stringMatching(/Same piano keys/) });
    expect(gradeChordName(sameKeys, answer, "accept").correct).toBe(true);
    expect(gradeChordName({ ...answer, inversion: 1 }, answer, "contextual").text).toMatch(/inversion/);
  });
});
