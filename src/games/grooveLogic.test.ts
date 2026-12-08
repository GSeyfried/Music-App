import { describe, expect, it } from "vitest";
import {
  acceptsAcousticHit,
  advanceChallenge,
  choosePattern,
  drumLaneForMidi,
  scoreRhythm,
  scoreRhythmFlexible,
  type RhythmPattern,
} from "./grooveLogic";

const pattern: RhythmPattern = {
  id: "test",
  name: "Test",
  beats: 4,
  hits: [{ beat: 0, lane: "kick" }, { beat: 1, lane: "snare" }, { beat: 2, lane: "kick" }],
};

describe("GROOVE Echo scoring", () => {
  it("scores an exact remembered phrase at 100", () => {
    const result = scoreRhythm(pattern, [{ atMs: 0, lane: "kick" }, { atMs: 500, lane: "snare" }, { atMs: 1000, lane: "kick" }], 120, 120);
    expect(result).toMatchObject({ score: 100, matched: 3, missed: 0, extra: 0, meanAbsErrorMs: 0, laneAccuracy: 1 });
  });

  it("reports early/late errors, misses, extras, and wrong drum lanes", () => {
    const result = scoreRhythm(pattern, [
      { atMs: -200, lane: "kick" },
      { atMs: 50, lane: "snare" },
      { atMs: 490, lane: "kick" },
    ], 120, 100);
    expect(result).toMatchObject({ matched: 2, missed: 1, extra: 1, laneAccuracy: 0 });
    expect(result.hits[0].errorMs).toBe(50);
    expect(result.score).toBeLessThan(60);
  });

  it("scores microphone onsets without pretending to identify the drum", () => {
    const result = scoreRhythm(pattern, [{ atMs: 20, lane: "kick" }, { atMs: 480, lane: "kick" }, { atMs: 1010, lane: "kick" }], 120, 100, false);
    expect(result.matched).toBe(3);
    expect(result.laneAccuracy).toBeNull();
    expect(result.hits.every((hit) => hit.laneCorrect === null)).toBe(true);
  });

  it("selects only patterns from the chosen difficulty", () => {
    expect(choosePattern("easy", 0).id).toBe("back-and-forth");
    expect(choosePattern("hard", 1).id).toBe("cross-current");
  });

  it("accepts the same rhythm answered much more slowly", () => {
    const result = scoreRhythmFlexible(pattern, [
      { atMs: 4_000, lane: "kick" },
      { atMs: 5_250, lane: "snare" },
      { atMs: 6_500, lane: "kick" },
    ], 120, 100);
    expect(result.score).toBe(100);
    expect(result.tempoRatio).toBeCloseTo(2.5);
    expect(result.responseBpm).toBeCloseTo(48);
  });

  it("automatically advances levels, then tempo on Hard", () => {
    expect(advanceChallenge("easy", 92, 70, true)).toEqual({ difficulty: "easy", bpm: 92, advanced: false, change: "same" });
    expect(advanceChallenge("easy", 92, 80, true)).toEqual({ difficulty: "medium", bpm: 92, advanced: true, change: "harder" });
    expect(advanceChallenge("medium", 92, 90, true)).toEqual({ difficulty: "hard", bpm: 92, advanced: true, change: "harder" });
    expect(advanceChallenge("hard", 92, 90, true)).toEqual({ difficulty: "hard", bpm: 98, advanced: true, change: "harder" });
    expect(advanceChallenge("hard", 92, 40, true)).toEqual({ difficulty: "medium", bpm: 92, advanced: true, change: "easier" });
    expect(advanceChallenge("medium", 92, 40, true)).toEqual({ difficulty: "easy", bpm: 92, advanced: true, change: "easier" });
    expect(advanceChallenge("easy", 92, 40, true)).toEqual({ difficulty: "easy", bpm: 86, advanced: true, change: "easier" });
  });

  it("rejects background noise unless both acoustic thresholds pass", () => {
    expect(acceptsAcousticHit(-32, 22, -24, 18)).toBe(false);
    expect(acceptsAcousticHit(-12, 8, -24, 18)).toBe(false);
    expect(acceptsAcousticHit(-12, 22, -24, 18)).toBe(true);
  });

  it("maps configurable external MIDI notes to kick, snare and hi-hat", () => {
    expect(drumLaneForMidi(36, 36, 38, 42)).toBe("kick");
    expect(drumLaneForMidi(38, 36, 38, 42)).toBe("snare");
    expect(drumLaneForMidi(42, 36, 38, 42)).toBe("hat");
    expect(drumLaneForMidi(42, 36, 38)).toBeNull();
  });

  it("scores simultaneous kit parts independent of key or MIDI event order", () => {
    const layered: RhythmPattern = {
      id: "layered",
      name: "Layered",
      beats: 1,
      hits: [{ beat: 0, lane: "kick" }, { beat: 0, lane: "snare" }, { beat: 0, lane: "hat" }],
    };
    const result = scoreRhythm(layered, [
      { atMs: 4, lane: "hat" },
      { atMs: 7, lane: "kick" },
      { atMs: 11, lane: "snare" },
    ], 120, 100);
    expect(result).toMatchObject({ matched: 3, missed: 0, extra: 0, laneAccuracy: 1 });
    expect(result.score).toBeGreaterThan(95);
  });
});
