// Play along hotkeys (REQUESTS #5): keys that control the session instead of
// playing music. On a MIDI keyboard they are notes the song does not use
// (by default the lowest keys of the instrument, or learned by pressing);
// on the computer keyboard they are fixed keys. Pure and tested; the page
// owns the handlers (ScorePractice.tsx) and the follower ignores the notes
// (FollowConfig.controlNotes).

import { isBlack } from "../instruments-ui/keyboardGeometry";

export type HotkeyAction = "back" | "forward" | "pause" | "loop";
export const HOTKEY_ACTIONS: readonly HotkeyAction[] = ["back", "forward", "pause", "loop"];

export const HOTKEY_LABEL: Record<HotkeyAction, string> = {
  back: "Back one measure",
  forward: "Forward one measure",
  pause: "Start / stop",
  loop: "Loop: set start, set end, clear",
};

/** Computer-keyboard keys (no modifiers). Chosen to avoid the app-wide shortcuts (Space, P, R, T, M, S, Z, D). */
export const HOTKEY_KEYS: Record<HotkeyAction, string> = { back: "[", forward: "]", pause: "K", loop: "L" };

export type HotkeyNotes = Record<HotkeyAction, number | null>;

/**
 * Default control keys: the lowest white keys of the instrument's range that
 * the song does not use (below its lowest note), in action order. Fewer than
 * four when the song reaches the bottom of the keyboard.
 */
export function autoHotkeyNotes(range: [number, number] | null, songPitches: readonly number[]): HotkeyNotes {
  const out: HotkeyNotes = { back: null, forward: null, pause: null, loop: null };
  if (!range) return out;
  const used = new Set(songPitches);
  const lowestSong = songPitches.length ? Math.min(...songPitches) : range[1] + 1;
  let m = range[0];
  for (const action of HOTKEY_ACTIONS) {
    while (m < lowestSong && (isBlack(m) || used.has(m))) m++;
    if (m >= lowestSong || m > range[1]) break;
    out[action] = m++;
  }
  return out;
}

/** Stored value per action: 0 = automatic, else a MIDI note. A learned note the song uses is dropped. */
export function resolveHotkeyNotes(stored: Record<HotkeyAction, number>, auto: HotkeyNotes, songPitches: readonly number[]): HotkeyNotes {
  const used = new Set(songPitches);
  const out = { ...auto };
  for (const a of HOTKEY_ACTIONS) {
    const v = stored[a];
    if (v > 0) out[a] = used.has(v) ? null : v;
  }
  return out;
}

export function actionForNote(notes: HotkeyNotes, note: number): HotkeyAction | null {
  return HOTKEY_ACTIONS.find((a) => notes[a] === note) ?? null;
}

export function actionForKey(e: { key: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean; repeat?: boolean }): HotkeyAction | null {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return null;
  const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  return HOTKEY_ACTIONS.find((a) => HOTKEY_KEYS[a] === k) ?? null;
}

/** For FollowConfig.controlNotes: four notes, −1 where unused. */
export function controlNotes(notes: HotkeyNotes): [number, number, number, number] {
  const list = HOTKEY_ACTIONS.map((a) => notes[a] ?? -1);
  return [list[0], list[1], list[2], list[3]];
}

/** A–B loop marking: the first press marks A, the second sets A–B, the third clears. */
export type LoopMark = { stage: "idle" } | { stage: "marked"; first: number };

export function stepLoopMark(
  mark: LoopMark,
  measure: number,
  hasRange: boolean,
): { mark: LoopMark; range: { first: number; last: number } | null | "keep" } {
  if (hasRange && mark.stage === "idle") return { mark: { stage: "idle" }, range: null };
  if (mark.stage === "idle") return { mark: { stage: "marked", first: measure }, range: "keep" };
  return { mark: { stage: "idle" }, range: { first: Math.min(mark.first, measure), last: Math.max(mark.first, measure) } };
}

/** Whether an A–B loop has played its repeats (0 = until stopped). */
export function loopDone(passesCompleted: number, repeats: number): boolean {
  return repeats > 0 && passesCompleted >= repeats;
}
