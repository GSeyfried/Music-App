// Wait pacing over a fixed note list (Scales Wait mode): the current note
// waits until the steady-note detector (./hold.ts) reports it held, then the
// run moves to the next note. No tempo and no failure. Pure and tested.

import { HOLD_IDLE, stepHold, type HoldConfig, type HoldFrame, type HoldState } from "./hold";

export interface WaitRun {
  notes: number[];
  /** Index of the note being waited for; notes.length when done. */
  index: number;
  hold: HoldState;
  startedMs: number;
  /** When the last note was held, or null while running. */
  finishedMs: number | null;
  /** Time each note took from becoming current to being held. */
  noteMs: number[];
  /** When the current note became current. */
  noteStartMs: number;
}

export function startWaitRun(notes: number[], nowMs: number): WaitRun {
  return { notes, index: 0, hold: HOLD_IDLE, startedMs: nowMs, finishedMs: notes.length ? null : nowMs, noteMs: [], noteStartMs: nowMs };
}

export const waitRunDone = (run: WaitRun) => run.index >= run.notes.length;

/** Advance with one pitch reading. `anyOctave` matches the note's pitch class in any octave. */
export function stepWaitRun(run: WaitRun, frame: HoldFrame | null, nowMs: number, cfg: HoldConfig, anyOctave = false): WaitRun {
  if (waitRunDone(run)) return run;
  const midi = run.notes[run.index];
  const hold = stepHold(run.hold, frame, nowMs, cfg, anyOctave ? { pitchClass: midi } : { midi });
  if (hold.status !== "held") return { ...run, hold };
  const index = run.index + 1;
  const noteMs = [...run.noteMs, nowMs - run.noteStartMs];
  // The next note needs its own hold, even when it repeats this pitch.
  return { ...run, index, hold: HOLD_IDLE, noteMs, noteStartMs: nowMs, finishedMs: index >= run.notes.length ? nowMs : null };
}

/** Skip the current note (counts as not timed). */
export function skipWaitNote(run: WaitRun, nowMs: number): WaitRun {
  if (waitRunDone(run)) return run;
  const index = run.index + 1;
  return { ...run, index, hold: HOLD_IDLE, noteMs: [...run.noteMs, NaN], noteStartMs: nowMs, finishedMs: index >= run.notes.length ? nowMs : null };
}
