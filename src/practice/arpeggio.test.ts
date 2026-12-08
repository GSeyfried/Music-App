import { describe, expect, it } from "vitest";
import { renderChord } from "../library/chords";
import { arpeggioNotes, arpeggioReference } from "./arpeggio";

describe("chord arpeggios for singing", () => {
  it("goes up through the chord to the octave and back, from the root", () => {
    const g7 = renderChord({ root: "G", definitionId: "dominant-7", inversion: 2 }, 4)!;
    expect(arpeggioNotes(g7, null)).toEqual([67, 71, 74, 77, 79, 77, 74, 71, 67]);
  });

  it("moves by whole octaves into the voice range", () => {
    const c = renderChord({ root: "C", definitionId: "major", inversion: 0 }, 4)!;
    const low = arpeggioNotes(c, { low: 40, high: 64 });
    expect(Math.min(...low)).toBeGreaterThanOrEqual(40);
    expect(Math.max(...low)).toBeLessThanOrEqual(64);
    expect(low[0] % 12).toBe(0);
  });

  it("becomes a reference with one exact note per slot", () => {
    const ref = arpeggioReference(renderChord({ root: "A", definitionId: "minor", inversion: 0 }, 4)!, null);
    expect(ref.name).toBe("Am arpeggio");
    expect(ref.take.notes.map((n) => n.midi)).toEqual([69, 72, 76, 81, 76, 72, 69]);
  });
});
