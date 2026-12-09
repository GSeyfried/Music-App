import { describe, expect, it } from "vitest";
import { formatPitch, parsePitch } from "../../music/spelling";
import { intervalsAdapter, type IntervalsConfig } from "./intervals";

const P = (s: string) => parsePitch(s)!;
const base: IntervalsConfig = { intervals: ["M3", "P5"], directions: ["up"], roots: ["C", "D", "E", "F", "G", "A", "B"], low: 48, high: 84, clef: "treble", doubleAccidentals: false, choiceCount: 6, enharmonic: "contextual" };

describe("intervals topic", () => {
  it("builds spelled intervals from the pools", () => {
    const a = intervalsAdapter({ ...base, roots: ["E"], intervals: ["M3"], low: 64, high: 70 });
    const q = a.next(null)!;
    expect(formatPitch(q.low) + "–" + formatPitch(q.high)).toBe("E4–G♯4");
  });

  it("explains by counting letters, then half steps", () => {
    const a = intervalsAdapter(base);
    const q = { low: P("D4"), high: P("A4"), short: "P5", direction: "up" as const };
    const g = a.gradeName({ ...q, short: "M6" }, q, true);
    expect(g.correct).toBe(false);
    const text = g.explain!.lines.join(" ");
    expect(text).toMatch(/A major 6th above D4 would be B4/);
    expect(text).toMatch(/D–E–F–G–A = 5 letters/);
    expect(text).toMatch(/7/);
  });

  it("augmented 4th vs diminished 5th: same keys, different spelling", () => {
    const a = intervalsAdapter({ ...base, intervals: ["A4", "d5"] });
    const q = { low: P("F4"), high: P("B4"), short: "A4", direction: "up" as const };
    expect(a.gradeName({ ...q, short: "d5" }, q, false).correct).toBe(true);
    expect(a.gradeName({ ...q, short: "d5" }, q, true).explain!.lines[0]).toMatch(/same number of half steps/);
  });

  it("descending intervals are played top note first", () => {
    const a = intervalsAdapter(base);
    const q = { low: P("C4"), high: P("G4"), short: "P5", direction: "down" as const };
    expect(a.render(q).midis).toEqual([67, 60]);
    expect(a.gradeKeys([67, 60], q, "staff").correct).toBe(true);
    expect(a.gradeKeys([60, 67], q, "staff").correct).toBe(false);
  });
});
