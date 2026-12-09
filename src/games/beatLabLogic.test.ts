import { describe, expect, it } from "vitest";
import { BEAT_TYPES, attemptPattern, beatTypeById, gradeBeat, hitTone, letterFor } from "./beatLabLogic";

const T = { a: 90, b: 80, c: 70, d: 60 };
const perfect = (beatId: string, bars: number, bpm: number, shiftMs = 0) =>
  attemptPattern(beatTypeById(beatId), bars).hits.map((h) => ({ atMs: (h.beat * 60_000) / bpm + shiftMs, lane: h.lane }));

describe("beat curriculum", () => {
  it("every beat type is well formed", () => {
    const ids = new Set<string>();
    for (const b of BEAT_TYPES) {
      expect(ids.has(b.id)).toBe(false);
      ids.add(b.id);
      expect(b.bar.length).toBeGreaterThan(0);
      for (const hit of b.bar) {
        expect(hit.beat).toBeGreaterThanOrEqual(0);
        expect(hit.beat).toBeLessThan(b.beatsPerBar);
        // Every hit sits on the drawing grid.
        expect(Math.abs(hit.beat * b.stepsPerBeat - Math.round(hit.beat * b.stepsPerBeat))).toBeLessThan(1e-6);
      }
      const beats = b.bar.map((h) => h.beat);
      expect([...beats].sort((x, y) => x - y)).toEqual(beats);
    }
  });

  it("repeats the bar for the attempt", () => {
    const p = attemptPattern(beatTypeById("backbeat"), 3);
    expect(p.beats).toBe(12);
    expect(p.hits.map((h) => h.beat)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });
});

describe("grading", () => {
  it("a perfect attempt gets an A and says so", () => {
    const g = gradeBeat(attemptPattern(beatTypeById("tresillo"), 4), perfect("tresillo", 4, 96), 96, 140, true, 0, T);
    expect(g.letter).toBe("A");
    expect(g.score.score).toBe(100);
    expect(g.advice).toMatch(/Locked in/);
  });

  it("names a rushing tendency, and the latency offset removes a constant delay", () => {
    const pattern = attemptPattern(beatTypeById("eighths"), 2);
    const rushed = gradeBeat(pattern, perfect("eighths", 2, 80, -40), 80, 140, true, 0, T);
    expect(rushed.meanSignedMs).toBeCloseTo(-40);
    expect(rushed.advice).toMatch(/early \(rushing\) by about 40 ms/);
    const lateMic = gradeBeat(pattern, perfect("eighths", 2, 80, 60), 80, 140, false, 60, T);
    expect(lateMic.meanSignedMs).toBeCloseTo(0);
    expect(lateMic.letter).toBe("A");
  });

  it("no hits still produces a grade and a next step, never an error", () => {
    const g = gradeBeat(attemptPattern(beatTypeById("pulse"), 4), [], 80, 140, true, 0, T);
    expect(g.letter).toBe("E");
    expect(g.advice).toMatch(/No hits were heard/);
  });

  it("grades without letters when no thresholds are given (Pulse Gap uses score bands)", () => {
    expect(gradeBeat(attemptPattern(beatTypeById("pulse"), 4), [], 80, 140, false, 0, null).letter).toBe("");
  });

  it("extra hits in the rests are called out", () => {
    const pattern = attemptPattern(beatTypeById("rests"), 1);
    const played = [...perfect("rests", 1, 84), { atMs: (2 * 60_000) / 84, lane: "kick" as const }].sort((a, b) => a.atMs - b.atMs);
    expect(gradeBeat(pattern, played, 84, 140, true, 0, T).advice).toMatch(/extra hit/);
  });

  it("letters and hit tones", () => {
    expect([95, 85, 75, 65, 10].map((s) => letterFor(s, T))).toEqual(["A", "B", "C", "D", "E"]);
    expect([hitTone(null, 45), hitTone(10, 45), hitTone(-80, 45), hitTone(80, 45)]).toEqual(["missed", "great", "early", "late"]);
  });
});
