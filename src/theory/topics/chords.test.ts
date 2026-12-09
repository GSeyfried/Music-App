import { describe, expect, it } from "vitest";
import { renderChord } from "../../library/chords";
import { chordConstruction, chordsAdapter, type ChordsConfig } from "./chords";

const base: ChordsConfig = {
  pools: { roots: ["C", "D", "E", "F", "G", "A", "B"], accidentals: ["natural", "sharp", "flat"], qualities: ["major", "minor", "diminished"], inversions: [0, 1, 2], rareRoots: false },
  set: null, setOrder: "inOrder", voicingMatch: "exact", enharmonic: "contextual", choiceCount: 6, bassTarget: () => 60,
};

describe("chords topic explanations", () => {
  it("explains construction and inversion", () => {
    const lines = chordConstruction(renderChord({ root: "C", definitionId: "major", inversion: 1 }, 4)!).join(" ");
    expect(lines).toMatch(/C major = root C \+ E \(major 3rd, 4 half steps\) \+ G \(perfect 5th, 7 half steps\)/);
    expect(lines).toMatch(/1st inversion: the 3rd \(E\) is in the bass, written C\/E/);
  });

  it("a wrong quality names the differing note", () => {
    const a = chordsAdapter(base);
    const q = renderChord({ root: "C", definitionId: "major", inversion: 0 }, 4)!;
    const minor = renderChord({ root: "C", definitionId: "minor", inversion: 0 }, 4)!;
    const g = a.gradeName(minor, q, true);
    expect(g.correct).toBe(false);
    expect(g.explain!.lines[0]).toBe("C minor has E♭ where this chord has E.");
  });

  it("sets walk in order and report progress", () => {
    const set = [{ ref: { root: "C", definitionId: "major", inversion: 0 }, label: "I" }, { ref: { root: "D", definitionId: "minor", inversion: 0 }, label: "ii" }];
    const a = chordsAdapter({ ...base, set });
    const first = a.next(null)!;
    expect(a.progress!()).toBe("Chord 1 of 2");
    expect(a.context!(first)).toBe("I");
    const second = a.next(first)!;
    expect(second.symbol).toBe("Dm");
    a.next(second);
    expect(a.progress!()).toBe("Chord 1 of 2 · lap 2");
  });
});

describe("chords topic: bass degree and stacking text", () => {
  it("names the bass by its own degree, and doesn't call sus chords stacked thirds", async () => {
    const { chordConstruction, degreeName } = await import("./chords");
    expect(degreeName("b7")).toBe("♭7th");
    const sus = chordConstruction(renderChord({ root: "D", definitionId: "sus2", inversion: 1 }, 4)!).join(" ");
    expect(sus).toMatch(/the 2nd \(E\) is in the bass/);
    expect(sus).not.toMatch(/Stack it in thirds/);
  });
});
