// One exercise engine for every Theory topic (docs/projects/music-theory README › Chord
// translation exercise; CONSOLIDATION.md). A topic adapter turns its settings into questions
// and knows how to draw, name, play, grade and *explain* them; the shared TheoryExercise
// component provides the Staff / Name / Piano / Sound panels around it.

import type { SpelledPitch } from "../../music/spelling";
import type { ExplainBlock } from "../../explain/types";

export type TheoryTopicId = "notes" | "intervals" | "scales" | "chords";
export type Surface = "staff" | "name" | "piano" | "sound";

/** What a question looks like on the staff and the keyboard. */
export interface Rendering {
  /** Written pitches, lowest/first first. */
  pitches: SpelledPitch[];
  midis: number[];
  /** Drawn and played together (chords, harmonic intervals) or one after another. */
  simultaneous: boolean;
}

/** A learning explanation: a heading and a few short lines, shown under a wrong answer (or on request). */
export interface Explanation {
  title: string;
  lines: string[];
  /** Richer content (steps, rules, mnemonics, diagrams) for the explanation panel; `lines` stay the plain-text fallback. */
  blocks?: ExplainBlock[];
}

export interface Graded {
  correct: boolean;
  /** One line of feedback. */
  text: string;
  /** Why — the teaching part. Present for wrong answers, optional for right ones. */
  explain?: Explanation;
}

/** How played keys are judged for this question. */
export type KeyAnswer =
  /** Press these keys together (any order); `exact` octaves or only pitch classes + bass. */
  | { kind: "set" }
  /** Press these keys one after another. */
  | { kind: "sequence" };

export interface Choice<Q> {
  value: Q;
  label: string;
}

export interface TopicAdapter<Q> {
  id: TheoryTopicId;
  label: string;
  /** Next question from the current settings (avoids repeating `previous`); null = the settings allow none. */
  next(previous: Q | null): Q | null;
  /** Why the settings allow no question, in plain words. */
  emptyReason(): string;
  render(q: Q): Rendering;
  /** Full name, e.g. “E♭ major · 1st inversion”, “Perfect 5th up from D”. */
  title(q: Q): string;
  /** What the Name panel shows as a prompt (big text + small text). */
  nameDisplay(q: Q): { big: string; small?: string };
  /** Multiple-choice names; includes the answer. */
  nameChoices(q: Q, spellingKnown: boolean): Choice<Q>[];
  gradeName(choice: Q, q: Q, spellingKnown: boolean): Graded;
  /** Alternatives drawn as small staffs; includes the answer. */
  staffChoices(q: Q, spellingKnown?: boolean): Q[];
  gradeStaff(choice: Q, q: Q, spellingKnown: boolean): Graded;
  keyAnswer(q: Q): KeyAnswer;
  /** Grade keys (in press order). `prompt` lets the adapter be lenient when the prompt hides octaves. */
  gradeKeys(keys: number[], q: Q, prompt: Surface): Graded;
  /** The explanation of the answer itself (“Learn” under every question). */
  explain(q: Q): Explanation;
  /** Stable identity, for React keys and repeat checks. */
  key(q: Q): string;
  /** Position in an ordered set (“Chord 3 of 7”), when the topic is working through one. */
  progress?(): string | null;
  /** Extra context shown with the revealed name (a Roman numeral, a measure). */
  context?(q: Q): string | null;
}
