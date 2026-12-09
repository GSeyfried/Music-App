export type ReadingClef = "treble" | "bass";
export type ReadingClefMode = ReadingClef | "both";
export type ReadingAccidentals = "none" | "sharps" | "flats" | "mixed";
export type ReadingAnswer = { kind: "letter"; letter: string } | { kind: "midi"; midi: number };

export interface ReadingNote {
  id: number;
  midi: number;
  letter: string;
  accidental: "" | "#" | "b";
  octave: number;
  clef: ReadingClef;
}

export interface WaveNote extends ReadingNote {
  /** 0 is the miss line, 1 is the right edge. */
  x: number;
}

const NATURAL: Record<number, string> = { 0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B" };
const SHARP: Record<number, [string, "#"]> = { 1: ["C", "#"], 3: ["D", "#"], 6: ["F", "#"], 8: ["G", "#"], 10: ["A", "#"] };
const FLAT: Record<number, [string, "b"]> = { 1: ["D", "b"], 3: ["E", "b"], 6: ["G", "b"], 8: ["A", "b"], 10: ["B", "b"] };

const clampMidi = (midi: number) => Math.max(0, Math.min(127, Math.round(midi)));

export function readingNote(
  midi: number,
  accidentalMode: ReadingAccidentals,
  clefMode: ReadingClefMode,
  id = 0,
  random = Math.random(),
): ReadingNote {
  const pitch = ((midi % 12) + 12) % 12;
  const natural = NATURAL[pitch];
  const useFlat = accidentalMode === "flats" || (accidentalMode === "mixed" && random >= 0.5);
  const [letter, accidental] = natural ? [natural, "" as const] : useFlat ? FLAT[pitch] : SHARP[pitch];
  const clef = clefMode === "both" ? (midi < 60 ? "bass" : "treble") : clefMode;
  return { id, midi, letter, accidental, octave: Math.floor(midi / 12) - 1, clef };
}

export function makeReadingNote(
  low: number,
  high: number,
  accidentalMode: ReadingAccidentals,
  clefMode: ReadingClefMode,
  id: number,
  random = Math.random(),
): ReadingNote {
  const lo = clampMidi(Math.min(low, high));
  const hi = clampMidi(Math.max(low, high));
  const candidates: number[] = [];
  for (let midi = lo; midi <= hi; midi++) {
    if (accidentalMode !== "none" || NATURAL[midi % 12]) candidates.push(midi);
  }
  const pool = candidates.length ? candidates : [lo];
  const midi = pool[Math.min(pool.length - 1, Math.floor(Math.max(0, Math.min(0.999999, random)) * pool.length))];
  return readingNote(midi, accidentalMode, clefMode, id, random);
}

export function readingNoteName(note: ReadingNote, octave = false): string {
  return `${note.letter}${note.accidental === "b" ? "♭" : note.accidental === "#" ? "♯" : ""}${octave ? note.octave : ""}`;
}

export function matchesReadingAnswer(note: ReadingNote, answer: ReadingAnswer, exactOctave: boolean): boolean {
  if (answer.kind === "letter") return answer.letter.toUpperCase() === note.letter;
  return exactOctave ? answer.midi === note.midi : ((answer.midi - note.midi) % 12 + 12) % 12 === 0;
}

/** Duration of challenge `step`; ramp is a multiplier such as 0.94. */
export function rampDuration(startMs: number, minimumMs: number, ramp: number, step: number): number {
  return Math.max(minimumMs, startMs * Math.pow(Math.max(0.01, Math.min(1, ramp)), Math.max(0, step)));
}

/** A miss consumes one life. Zero lives means sudden death. */
export function afterMiss(livesLeft: number): { livesLeft: number; gameOver: boolean } {
  if (livesLeft <= 0) return { livesLeft: 0, gameOver: true };
  const next = livesLeft - 1;
  return { livesLeft: next, gameOver: next === 0 };
}

export interface WaitScore {
  accuracy: number;
  averageMs: number;
  points: number;
}

export function scoreWait(correct: number, attempted: number, totalResponseMs: number): WaitScore {
  const accuracy = attempted ? correct / attempted : 0;
  const averageMs = attempted ? totalResponseMs / attempted : 0;
  // Accuracy dominates; response time breaks ties without eclipsing one percentage point.
  const points = Math.round(accuracy * 10_000 + Math.max(0, 99 - averageMs / 100));
  return { accuracy, averageMs, points };
}

export function orderedWave(notes: readonly WaveNote[]): WaveNote[] {
  return [...notes].sort((a, b) => a.x - b.x || a.id - b.id);
}

export function answerWave(
  notes: readonly WaveNote[],
  answer: ReadingAnswer,
  exactOctave: boolean,
): { correct: boolean; answered: WaveNote | null; remaining: WaveNote[] } {
  const ordered = orderedWave(notes);
  const answered = ordered[0] ?? null;
  if (!answered) return { correct: false, answered: null, remaining: [] };
  return {
    correct: matchesReadingAnswer(answered, answer, exactOctave),
    answered,
    remaining: ordered.slice(1),
  };
}

/** Move a wave left by `distance`; notes at or beyond the miss line are returned in answer order. */
export function advanceWave(notes: readonly WaveNote[], distance: number): { remaining: WaveNote[]; missed: WaveNote[] } {
  const moved = notes.map((note) => ({ ...note, x: note.x - Math.max(0, distance) }));
  return {
    remaining: orderedWave(moved.filter((note) => note.x > 0)),
    missed: orderedWave(moved.filter((note) => note.x <= 0)),
  };
}

/** Add notes at the right of a wave until it reaches `count`. */
export function fillWave(
  notes: readonly WaveNote[],
  count: number,
  spacing: number,
  make: (id: number, x: number) => ReadingNote,
  nextId: number,
): { notes: WaveNote[]; nextId: number } {
  const out = orderedWave(notes);
  let id = nextId;
  let x = Math.max(1, ...out.map((note) => note.x + Math.max(0.05, spacing)));
  while (out.length < Math.max(1, count)) {
    out.push({ ...make(id, x), x });
    id += 1;
    x += Math.max(0.05, spacing);
  }
  return { notes: orderedWave(out), nextId: id };
}
