import { describe, expect, it } from "vitest";
import { formatName, parsePitch } from "../../music/spelling";
import { scalesAdapter, scaleNotesSpelled, type ScalesConfig } from "./scales";

const P = (s: string) => parsePitch(s)!;
const base: ScalesConfig = { kinds: ["major", "naturalMinor", "dorian"], tonics: ["C", "D", "E", "F", "G", "A", "B", "Bb", "Eb"], maxAccidentals: 7, direction: "up", clef: "treble", choiceCount: 6, enharmonic: "contextual" };

describe("scales topic", () => {
  it("limits scales by accidentals", () => {
    const a = scalesAdapter({ ...base, kinds: ["major"], maxAccidentals: 0 });
    for (let i = 0; i < 20; i++) expect(formatName(a.next(null)!.tonic)).toBe("C");
  });

  it("explains a mode mix-up degree by degree", () => {
    const a = scalesAdapter(base);
    const q = { tonic: P("D4"), kind: "dorian" as const, direction: "up" as const };
    const g = a.gradeName({ ...q, kind: "naturalMinor" }, q, true);
    expect(g.correct).toBe(false);
    expect(g.explain!.lines[0]).toMatch(/degree 6 is B here, B♭ in natural minor/);
  });

  it("explains same notes, different tonic", () => {
    const a = scalesAdapter(base);
    const q = { tonic: P("D4"), kind: "dorian" as const, direction: "up" as const };
    expect(a.gradeName({ tonic: P("C4"), kind: "major", direction: "up" }, q, true).explain!.lines[0]).toMatch(/same notes, but starts on C/);
  });

  it("plays note by note and points at the first wrong note", () => {
    const a = scalesAdapter(base);
    const q = { tonic: P("F4"), kind: "major" as const, direction: "up" as const };
    expect(scaleNotesSpelled(q).map(formatName).join(" ")).toBe("F G A B♭ C D E F");
    expect(a.gradeKeys([65, 67, 69, 71], q, "staff").text).toBe("Note 4 should be B♭.");
    expect(a.gradeKeys([65, 67, 69, 70, 72, 74, 76, 77], q, "staff").correct).toBe(true);
  });
});
