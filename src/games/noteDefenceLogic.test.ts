import { describe, expect, it } from "vitest";
import { readingNote, type WaveNote } from "./readingLogic";
import {
  advanceDefence,
  answerDefenceDirect,
  defenceCrossingMs,
  defenceWaveSize,
  discardMissedAnswers,
  fireDefence,
  makeDefenceQueue,
  placeDefenceWave,
  rotateDefenceQueue,
  selectDefenceTarget,
  spendDefenceLife,
} from "./noteDefenceLogic";

const note = (id: number, midi: number, x = 0.5): WaveNote => ({ ...readingNote(midi, "none", "treble", id), x });

describe("note defence logic", () => {
  it("builds a preset queue, previews by order, and rotates the loaded answer", () => {
    const notes = [note(1, 60), note(2, 62), note(3, 64)];
    const queue = makeDefenceQueue(notes, () => 0.999);
    expect(queue.map((answer) => answer.letter)).toEqual(["C", "D", "E"]);
    expect(rotateDefenceQueue(queue).map((answer) => answer.letter)).toEqual(["D", "E", "C"]);
  });

  it("grows waves to a cap and ramps crossing time to a minimum", () => {
    expect(defenceWaveSize(3, 1, 5, 1)).toBe(3);
    expect(defenceWaveSize(3, 1, 5, 8)).toBe(5);
    expect(defenceCrossingMs(10_000, 3_000, 0.5, 2)).toBe(5_000);
    expect(defenceCrossingMs(10_000, 3_000, 0.5, 8)).toBe(3_000);
    expect(placeDefenceWave([note(1, 60), note(2, 62), note(3, 64)], 0.4).map((n) => n.x)).toEqual([0.6, 0.8, 1]);
  });

  it("selects nearest first and cycles targets", () => {
    const notes = [note(3, 64, 0.8), note(1, 60, 0.2), note(2, 62, 0.5)];
    expect(selectDefenceTarget(notes, null, 1)).toBe(1);
    expect(selectDefenceTarget(notes, 1, 1)).toBe(2);
    expect(selectDefenceTarget(notes, 1, -1)).toBe(3);
  });

  it("removes a correct target and rotates a wrong loaded answer while spending a life", () => {
    const notes = [note(1, 60, 0.2), note(2, 62, 0.5)];
    const queue = makeDefenceQueue(notes, () => 0.999);
    const right = fireDefence(notes, queue, 1, 3, 3);
    expect(right.correct).toBe(true);
    expect(right.notes.map((n) => n.id)).toEqual([2]);
    expect(right.queue.map((a) => a.letter)).toEqual(["D"]);
    const wrong = fireDefence(notes, queue, 2, 3, 3);
    expect(wrong.correct).toBe(false);
    expect(wrong.notes).toHaveLength(2);
    expect(wrong.queue.map((a) => a.letter)).toEqual(["D", "C"]);
    expect(wrong.lives).toBe(2);
  });

  it("lets direct input hit the nearest matching note and charges an unmatched answer", () => {
    const notes = [note(1, 60, 0.7), note(2, 72, 0.2), note(3, 62, 0.4)];
    const hit = answerDefenceDirect(notes, { kind: "letter", letter: "C" }, false, 2, 2);
    expect(hit.answered?.id).toBe(2);
    const miss = answerDefenceDirect(notes, { kind: "letter", letter: "G" }, false, 2, 2);
    expect(miss.correct).toBe(false);
    expect(miss.lives).toBe(1);
  });

  it("moves notes, removes their queued answers, and treats zero lives as practice", () => {
    const notes = [note(1, 60, 0.1), note(2, 62, 0.4)];
    const moved = advanceDefence(notes, 0.2);
    expect(moved.missed.map((n) => n.id)).toEqual([1]);
    expect(moved.remaining[0].x).toBeCloseTo(0.2);
    expect(discardMissedAnswers(makeDefenceQueue(notes, () => 0.999), moved.missed).map((a) => a.letter)).toEqual(["D"]);
    expect(spendDefenceLife(0, 0)).toEqual({ lives: 0, gameOver: false });
    expect(spendDefenceLife(1, 1)).toEqual({ lives: 0, gameOver: true });
  });
});
