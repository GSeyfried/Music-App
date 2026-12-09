import { describe, expect, it } from "vitest";
import { SteadyRecorder } from "./steadyStats";

describe("Steady on the contour evaluator", () => {
  it("averages vibrato out of the live residual and reports offset and wobble per target", () => {
    const rec = new SteadyRecorder();
    let live: number | null = null;
    // C4 sung 12¢ sharp with ±30¢ vibrato at 5 Hz for 2 s.
    for (let t = 0; t <= 2000; t += 10) live = rec.step(t, 60, 60.12 + 0.3 * Math.sin((2 * Math.PI * 5 * t) / 1000), 0.95);
    // One whole vibrato cycle in the 200 ms window: close to the offset.
    expect(live).not.toBeNull();
    expect(Math.abs((live as number) - 12)).toBeLessThan(4);
    // The next target closes this one (not held) and starts a new one.
    rec.step(2010, 62, null, 0.1);
    const first = rec.notes[0];
    expect(first.midi).toBe(60);
    expect(first.held).toBe(false);
    expect(Math.abs((first.medianCents as number) - 12)).toBeLessThan(3);
    // MAD of a ±30¢ sine ≈ 0.7 × 30.
    expect(first.spreadCents).toBeGreaterThan(15);
    expect(first.spreadCents).toBeLessThan(25);
  });

  it("summarises the session and ignores targets that were never sung", () => {
    const rec = new SteadyRecorder();
    for (let t = 0; t <= 1000; t += 10) rec.step(t, 60, 59.9, 0.95);
    rec.close(true);
    for (let t = 1010; t <= 1500; t += 10) rec.step(t, 64, null, 0.1);
    rec.close(false);
    for (let t = 1510; t <= 2500; t += 10) rec.step(t, 62, 62.2, 0.95);
    rec.close(true);
    const s = rec.summary();
    expect(s.notes).toBe(2);
    expect(s.typicalCents).toBeCloseTo(15, 0);
    expect(s.typicalSpreadCents).toBeCloseTo(0, 3);
    expect(rec.notes.map((n) => n.held)).toEqual([true, false, true]);
  });
});
