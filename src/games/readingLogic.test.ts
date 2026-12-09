import { describe, expect, it } from "vitest";
import {
  afterMiss,
  advanceWave,
  answerWave,
  fillWave,
  makeReadingNote,
  matchesReadingAnswer,
  orderedWave,
  rampDuration,
  readingNote,
  scoreWait,
  type WaveNote,
} from "./readingLogic";

describe("reading game logic", () => {
  it("scores Wait by accuracy first and response time second", () => {
    expect(scoreWait(18, 20, 20_000)).toEqual({ accuracy: 0.9, averageMs: 1000, points: 9089 });
    expect(scoreWait(20, 20, 10_000).points).toBeGreaterThan(scoreWait(20, 20, 20_000).points);
    expect(scoreWait(19, 20, 100_000).points).toBeGreaterThan(scoreWait(18, 20, 100).points);
  });

  it("ramps toward but never below the configured minimum", () => {
    expect(rampDuration(4000, 900, 0.5, 2)).toBe(1000);
    expect(rampDuration(4000, 900, 0.5, 20)).toBe(900);
  });

  it("uses three misses for three lives and sudden death for zero", () => {
    expect(afterMiss(3)).toEqual({ livesLeft: 2, gameOver: false });
    expect(afterMiss(1)).toEqual({ livesLeft: 0, gameOver: true });
    expect(afterMiss(0)).toEqual({ livesLeft: 0, gameOver: true });
  });

  it("matches letter answers by written letter and MIDI by pitch class or exact octave", () => {
    const flat = readingNote(61, "flats", "treble");
    expect(flat.letter).toBe("D");
    expect(matchesReadingAnswer(flat, { kind: "letter", letter: "D" }, false)).toBe(true);
    expect(matchesReadingAnswer(flat, { kind: "midi", midi: 73 }, false)).toBe(true);
    expect(matchesReadingAnswer(flat, { kind: "midi", midi: 73 }, true)).toBe(false);
  });

  it("omits chromatic notes when accidentals are disabled", () => {
    for (const random of [0, 0.2, 0.5, 0.999]) {
      expect(makeReadingNote(60, 71, "none", "both", 1, random).accidental).toBe("");
    }
  });

  it("always answers the leftmost wave note, with id as a stable tie-breaker", () => {
    const base = (id: number, midi: number, x: number): WaveNote => ({ ...readingNote(midi, "none", "treble", id), x });
    const notes = [base(3, 64, 0.8), base(2, 62, 0.2), base(1, 60, 0.2)];
    expect(orderedWave(notes).map((note) => note.id)).toEqual([1, 2, 3]);
    const result = answerWave(notes, { kind: "letter", letter: "C" }, false);
    expect(result.correct).toBe(true);
    expect(result.answered?.id).toBe(1);
    expect(result.remaining.map((note) => note.id)).toEqual([2, 3]);
  });

  it("moves, expires, and refills wave notes in left-to-right order", () => {
    const base = (id: number, midi: number, x: number): WaveNote => ({ ...readingNote(midi, "none", "treble", id), x });
    const moved = advanceWave([base(2, 62, 0.4), base(1, 60, 0.1)], 0.2);
    expect(moved.missed.map((note) => note.id)).toEqual([1]);
    expect(moved.remaining).toMatchObject([{ id: 2, x: 0.2 }]);
    const filled = fillWave(moved.remaining, 3, 0.25, (id) => readingNote(60 + id, "none", "treble", id), 3);
    expect(filled.notes.map((note) => note.id)).toEqual([2, 3, 4]);
    expect(filled.notes.map((note) => note.x)).toEqual([0.2, 1, 1.25]);
  });
});
