import { describe, expect, it } from "vitest";
import { diagnose, type NoteAttempt, type PassInput } from "./diagnosis";

function attempt(overrides: Partial<NoteAttempt> = {}): NoteAttempt {
  return {
    midi: 60, hand: "right", expectedStart: 0, expectedDuration: 0.5,
    measure: 0, measureLabel: "1", beatValue: 0.5, chordId: 0,
    result: "hit", playedStart: 0, playedDuration: 0.5, velocity: 80,
    ...overrides,
  };
}

function pass(overrides: Partial<PassInput> = {}): PassInput {
  return { attempts: [attempt()], extras: [], rate: 0.5, qpm: 120, mode: "play", hands: "right", ...overrides };
}

const kinds = (input: PassInput) => diagnose(input).findings.map((finding) => finding.kind);

describe("performance diagnosis", () => {
  it("encourages a perfect pass and suggests speeding up", () => {
    const result = diagnose(pass({ attempts: [attempt(), attempt({ midi: 62, expectedStart: 0.5, playedStart: 0.5, chordId: 1 })] }));
    expect(result).toMatchObject({ noteAccuracy: 100, timingAccuracy: 100, suggestion: { rate: 0.6 } });
    expect(result.findings.map((finding) => finding.kind)).toEqual(["allGood"]);
  });

  it("reports a consistent late hand in its measure range", () => {
    const attempts = [0, 1, 2].map((measure) => attempt({ expectedStart: measure, playedStart: measure + 0.04, measure, measureLabel: String(measure + 5), chordId: measure }));
    const result = diagnose(pass({ rate: 0.5, attempts }));
    expect(result.findings.find((finding) => finding.kind === "dragging")).toMatchObject({ hand: "right", measures: [0, 1, 2] });
    expect(result.findings.find((finding) => finding.kind === "dragging")?.message).toContain("80 ms");
  });

  it("recognizes swung straight eighth notes as uneven", () => {
    const attempts = [0, 0.5, 1, 1.5, 2].map((expectedStart, index) => attempt({ expectedStart, playedStart: [0, 0.7, 1, 1.7, 2][index], chordId: index, measure: Math.floor(index / 2), measureLabel: String(Math.floor(index / 2) + 1) }));
    expect(kinds(pass({ rate: 1, attempts }))).toContain("unevenSubdivision");
  });

  it("groups wrong notes by contiguous measures", () => {
    const result = diagnose(pass({ extras: [
      { midi: 61, nearestExpectedMidi: 60, time: 0, measure: 4, measureLabel: "5", hand: "right" },
      { midi: 63, nearestExpectedMidi: 62, time: 1, measure: 5, measureLabel: "6", hand: "right" },
    ] }));
    expect(result.findings.find((finding) => finding.kind === "wrongNotes")).toMatchObject({ measures: [4, 5], hand: "right" });
    expect(result.findings.find((finding) => finding.kind === "wrongNotes")?.message).toContain("measures 5–6");
  });

  it("keeps a duration-only issue light and separate from note accuracy", () => {
    const result = diagnose(pass({ attempts: [attempt({ playedDuration: 0.9 })] }));
    const held = result.findings.find((finding) => finding.kind === "heldTooLong");
    expect(result.noteAccuracy).toBe(100);
    expect(held?.severity).toBeLessThanOrEqual(0.3);
    expect(held?.message).toContain("fine for now");
  });

  it("does not make clock-based findings in wait mode", () => {
    const result = diagnose(pass({ mode: "wait", attempts: [attempt({ playedStart: 2 }), attempt({ expectedStart: 1, playedStart: 3, chordId: 1 })] }));
    expect(result.timingAccuracy).toBeNull();
    expect(result.findings.map((finding) => finding.kind)).not.toContain("dragging");
    expect(result.findings.map((finding) => finding.kind)).not.toContain("unevenSubdivision");
  });

  it("uses real rather than song-time milliseconds", () => {
    const attempts = [0, 1, 2].map((expectedStart, index) => attempt({ expectedStart, playedStart: expectedStart + 0.04, chordId: index }));
    const slow = diagnose(pass({ rate: 0.5, attempts })).findings.find((finding) => finding.kind === "dragging");
    const fast = diagnose(pass({ rate: 1, attempts })).findings.find((finding) => finding.kind === "dragging");
    expect(slow?.message).toContain("80 ms");
    expect(fast).toBeUndefined();
  });

  it("calls out rolled and incomplete chords", () => {
    const rolled = diagnose(pass({ rate: 0.5, attempts: [attempt({ chordId: 9, playedStart: 0 }), attempt({ midi: 64, chordId: 9, playedStart: 0.04 })] }));
    expect(kinds(pass({ attempts: [attempt({ chordId: 8 }), attempt({ midi: 64, chordId: 8, result: "missed", playedStart: undefined })] }))).toContain("chordIncomplete");
    expect(rolled.findings.find((finding) => finding.kind === "chordSpread")?.message).toContain("80 ms");
  });

  it("focuses the slowdown suggestion on the worst range, capped at four measures", () => {
    const attempts = [0, 1, 2, 3, 4, 5].map((measure) => attempt({ measure, measureLabel: String(measure + 1), expectedStart: measure, chordId: measure, result: "missed", playedStart: undefined }));
    const result = diagnose(pass({ attempts }));
    expect(result.suggestion).toMatchObject({ rate: 0.4, focus: { first: 0, last: 3 }, hand: "right" });
  });
});
