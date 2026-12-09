import { matchesReadingAnswer, orderedWave, type ReadingAnswer, type ReadingNote, type WaveNote } from "./readingLogic";

export interface DefenceAnswer {
  letter: string;
  accidental: ReadingNote["accidental"];
  midi: number;
}

export interface DefenceShotResult {
  notes: WaveNote[];
  queue: DefenceAnswer[];
  correct: boolean;
  answered: WaveNote | null;
  lives: number;
  gameOver: boolean;
}

export const answerForNote = (note: ReadingNote): DefenceAnswer => ({
  letter: note.letter,
  accidental: note.accidental,
  midi: note.midi,
});

export const defenceAnswerName = (answer: DefenceAnswer): string =>
  `${answer.letter}${answer.accidental === "b" ? "♭" : answer.accidental === "#" ? "♯" : ""}`;

/** Shuffle the wave's preset answers without changing which answers are available. */
export function makeDefenceQueue(notes: readonly ReadingNote[], random = Math.random): DefenceAnswer[] {
  const queue = notes.map(answerForNote);
  for (let i = queue.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(Math.max(0, Math.min(0.999999, random())) * (i + 1)));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  return queue;
}

/** Put the loaded answer at the back; the next preview becomes loaded. */
export function rotateDefenceQueue(queue: readonly DefenceAnswer[]): DefenceAnswer[] {
  return queue.length > 1 ? [...queue.slice(1), queue[0]] : [...queue];
}

/** Number of notes in a one-based wave. */
export function defenceWaveSize(start: number, growth: number, maximum: number, wave: number): number {
  return Math.max(1, Math.min(Math.max(1, Math.round(maximum)), Math.round(start) + Math.max(0, wave - 1) * Math.max(0, Math.round(growth))));
}

/** Staff crossing time for a one-based wave. */
export function defenceCrossingMs(startMs: number, minimumMs: number, ramp: number, wave: number): number {
  return Math.max(minimumMs, startMs * Math.pow(Math.max(0.01, Math.min(1, ramp)), Math.max(0, wave - 1)));
}

/** Place one wave inside the right-hand portion of the shared staff. */
export function placeDefenceWave(notes: readonly ReadingNote[], span: number): WaveNote[] {
  const width = Math.max(0, Math.min(0.8, span));
  const start = 1 - width;
  const step = notes.length > 1 ? width / (notes.length - 1) : 0;
  return notes.map((note, index) => ({ ...note, x: start + index * step }));
}

/** Move notes toward the launcher and split out those that crossed it. */
export function advanceDefence(notes: readonly WaveNote[], distance: number): { remaining: WaveNote[]; missed: WaveNote[] } {
  const moved = notes.map((note) => ({ ...note, x: note.x - Math.max(0, distance) }));
  return {
    remaining: orderedWave(moved.filter((note) => note.x > 0)),
    missed: orderedWave(moved.filter((note) => note.x <= 0)),
  };
}

/** Nearest-first selection. Up moves toward the launcher; down moves away. */
export function selectDefenceTarget(notes: readonly WaveNote[], selectedId: number | null, direction: -1 | 1): number | null {
  const ordered = orderedWave(notes);
  if (!ordered.length) return null;
  const current = ordered.findIndex((note) => note.id === selectedId);
  if (current < 0) return ordered[0].id;
  return ordered[(current + direction + ordered.length) % ordered.length].id;
}

/** Zero configured lives is practice mode: misses are counted by the caller but never end play. */
export function spendDefenceLife(lives: number, configuredLives: number): { lives: number; gameOver: boolean } {
  if (configuredLives <= 0) return { lives: 0, gameOver: false };
  const next = Math.max(0, lives - 1);
  return { lives: next, gameOver: next === 0 };
}

function samePreset(answer: DefenceAnswer, note: ReadingNote): boolean {
  return answer.letter === note.letter && answer.accidental === note.accidental && ((answer.midi - note.midi) % 12 + 12) % 12 === 0;
}

/** Fire the loaded preset at the selected note. A miss rotates it for another try. */
export function fireDefence(
  notes: readonly WaveNote[],
  queue: readonly DefenceAnswer[],
  selectedId: number | null,
  lives: number,
  configuredLives: number,
): DefenceShotResult {
  const target = notes.find((note) => note.id === selectedId) ?? orderedWave(notes)[0] ?? null;
  const loaded = queue[0] ?? null;
  if (!target || !loaded) return { notes: [...notes], queue: [...queue], correct: false, answered: null, lives, gameOver: false };
  if (samePreset(loaded, target)) {
    return {
      notes: orderedWave(notes.filter((note) => note.id !== target.id)),
      queue: queue.slice(1),
      correct: true,
      answered: target,
      lives,
      gameOver: false,
    };
  }
  const miss = spendDefenceLife(lives, configuredLives);
  return { notes: [...notes], queue: rotateDefenceQueue(queue), correct: false, answered: target, ...miss };
}

/** Direct A–G/MIDI/mic input removes the nearest matching note, or spends a life if none match. */
export function answerDefenceDirect(
  notes: readonly WaveNote[],
  answer: ReadingAnswer,
  exactOctave: boolean,
  lives: number,
  configuredLives: number,
): Omit<DefenceShotResult, "queue"> {
  const target = orderedWave(notes).find((note) => matchesReadingAnswer(note, answer, exactOctave)) ?? null;
  if (target) {
    return {
      notes: orderedWave(notes.filter((note) => note.id !== target.id)),
      correct: true,
      answered: target,
      lives,
      gameOver: false,
    };
  }
  const miss = spendDefenceLife(lives, configuredLives);
  return { notes: [...notes], correct: false, answered: null, ...miss };
}

/** Remove one queued preset for every note that reached the launcher. */
export function discardMissedAnswers(queue: readonly DefenceAnswer[], missed: readonly ReadingNote[]): DefenceAnswer[] {
  const next = [...queue];
  for (const note of missed) {
    const index = next.findIndex((answer) => samePreset(answer, note));
    if (index >= 0) next.splice(index, 1);
  }
  return next;
}
