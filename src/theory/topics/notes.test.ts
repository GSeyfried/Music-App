import { describe, expect, it } from "vitest";
import { parsePitch } from "../../music/spelling";
import { ledgerLines, notesAdapter, staffPosition, type NotesConfig } from "./notes";

const P = (s: string) => parsePitch(s)!;
const base: NotesConfig = { names: ["C", "D", "E", "F", "G", "A", "B"], low: 43, high: 84, clef: "treble", maxLedger: 2, pianoOctave: "exact", choiceCount: 6, enharmonic: "contextual" };

describe("notes topic", () => {
  it("reads staff positions and ledger lines", () => {
    expect(staffPosition(P("G4"), "treble")).toBe("2nd line");
    expect(staffPosition(P("C5"), "treble")).toBe("3rd space");
    expect(staffPosition(P("C4"), "treble")).toBe("1st ledger line below the staff");
    expect(staffPosition(P("D4"), "treble")).toBe("space just below the staff");
    expect(staffPosition(P("A5"), "treble")).toBe("1st ledger line above the staff");
    expect(staffPosition(P("F3"), "bass")).toBe("4th line");
    expect(ledgerLines(P("A3"), "treble")).toBe(2);
  });

  it("only asks allowed names inside the range and ledger limit", () => {
    const a = notesAdapter({ ...base, maxLedger: 0 });
    for (let i = 0; i < 50; i++) {
      const q = a.next(null)!;
      expect(q.pitch.alter).toBe(0);
      expect(ledgerLines(q.pitch, "treble")).toBe(0);
    }
    expect(notesAdapter({ ...base, names: [] }).next(null)).toBeNull();
  });

  it("explains a wrong name with the staff-reading rule", () => {
    const a = notesAdapter(base);
    const g = a.gradeName({ pitch: P("A4") }, { pitch: P("G4") }, true);
    expect(g.correct).toBe(false);
    expect(g.explain?.lines.join(" ")).toMatch(/2nd line.*Every Good Boy Does Fine/s);
  });

  it("same key, different spelling: correct from the piano, explained from the staff", () => {
    const a = notesAdapter({ ...base, names: ["F#", "Gb"] });
    expect(a.gradeName({ pitch: P("Gb4") }, { pitch: P("F#4") }, false).correct).toBe(true);
    const g = a.gradeName({ pitch: P("Gb4") }, { pitch: P("F#4") }, true);
    expect(g.correct).toBe(false);
    expect(g.explain?.lines[0]).toMatch(/same piano key/);
  });

  it("piano answers: exact octave, or any octave by setting", () => {
    expect(notesAdapter(base).gradeKeys([79], { pitch: P("G4") }, "staff").text).toBe("Right note, wrong octave.");
    expect(notesAdapter({ ...base, pianoOctave: "any" }).gradeKeys([79], { pitch: P("G4") }, "staff").correct).toBe(true);
  });
});

describe("notes topic: enharmonics across octave numbers", () => {
  it("B for C♭5 is the same key (B4), accepted when spelling isn't shown", async () => {
    const { notesAdapter } = await import("./notes");
    const a = notesAdapter({ names: ["Cb"], low: 40, high: 84, clef: "treble", maxLedger: 4, pianoOctave: "exact", choiceCount: 4, enharmonic: "contextual" });
    const q = { pitch: { letter: "C" as const, alter: -1, octave: 5 } };
    expect(a.gradeName({ pitch: { letter: "B", alter: 0, octave: 4 } }, q, false).correct).toBe(true);
    const strict = a.gradeName({ pitch: { letter: "B", alter: 0, octave: 4 } }, q, true);
    expect(strict.correct).toBe(false);
    expect(strict.explain!.lines[0]).toMatch(/same piano key/);
    expect(a.explain(q).lines.join(" ")).toMatch(/C♭ is a white key — it is played on the B4 key/);
    expect(a.explain(q).blocks!.some((b) => b.kind === "mnemonic")).toBe(true);
  });
});
