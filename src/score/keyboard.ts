// Piano keyboard geometry and "where to press" logic. Pure (no DOM, no React):
// PianoKeyboard.tsx draws it, keyboard.test.ts checks it.
//
// Units: one white key is 1 wide. Black keys are BLACK_WIDTH wide and sit
// over the boundary between two white keys, shifted per pitch class the way
// a real keyboard is (C♯/D♯ lean outward from the C–E group, F♯/A♯ from the
// F–B group, G♯ centred).

export type KeyboardSize = "25" | "37" | "49" | "61" | "76" | "88";
export type KeyboardSetting = "off" | "auto" | KeyboardSize;

/** Standard ranges (MIDI, inclusive). 61 keys is the usual "66-ish" home keyboard. */
export const KEYBOARD_RANGES: Record<KeyboardSize, [number, number]> = {
  "25": [48, 72], // C3–C5
  "37": [48, 84], // C3–C6
  "49": [36, 84], // C2–C6
  "61": [36, 96], // C2–C7
  "76": [28, 103], // E1–G7
  "88": [21, 108], // A0–C8
};
export const KEYBOARD_SIZES: KeyboardSize[] = ["25", "37", "49", "61", "76", "88"];

/** Black key width and height relative to a white key. */
export const BLACK_WIDTH = 0.6;
export const BLACK_HEIGHT = 0.62;
/** Centre offset of each black key from the white-key boundary it covers, in white-key widths. */
const BLACK_OFFSET: Record<number, number> = { 1: -0.1, 3: 0.1, 6: -0.12, 8: 0, 10: 0.12 };

export function isBlack(midi: number): boolean {
  return [1, 3, 6, 8, 10].includes(((midi % 12) + 12) % 12);
}

/** White keys below `midi` counting from MIDI 0 (so differences give white-key distances). */
export function whiteIndex(midi: number): number {
  const octave = Math.floor(midi / 12);
  const pc = ((midi % 12) + 12) % 12;
  const whitesBefore = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6][pc];
  return octave * 7 + whitesBefore;
}

/** White keys in [lo, hi]. */
export function whiteCount(lo: number, hi: number): number {
  let n = 0;
  for (let m = lo; m <= hi; m++) if (!isBlack(m)) n++;
  return n;
}

export interface KeyRect {
  midi: number;
  black: boolean;
  /** Left edge in white-key widths from the left end of the keyboard. */
  x: number;
  width: number;
}

/** Position of any key on a keyboard starting at `lo` (lo should be a white key). */
export function keyRect(midi: number, lo: number): KeyRect {
  const base = whiteIndex(lo);
  if (!isBlack(midi)) return { midi, black: false, x: whiteIndex(midi) - base, width: 1 };
  // The boundary it covers is the left edge of the next white key.
  const boundary = whiteIndex(midi + 1) - base;
  const pc = ((midi % 12) + 12) % 12;
  const centre = boundary + (BLACK_OFFSET[pc] ?? 0);
  return { midi, black: true, x: centre - BLACK_WIDTH / 2, width: BLACK_WIDTH };
}

/** Every key of a range, white keys first (draw order: black keys on top). */
export function layoutKeys(lo: number, hi: number): KeyRect[] {
  const keys: KeyRect[] = [];
  for (let m = lo; m <= hi; m++) keys.push(keyRect(m, lo));
  return [...keys.filter((k) => !k.black), ...keys.filter((k) => k.black)];
}

/**
 * Size for the "auto" setting: the smallest standard keyboard whose range
 * covers [low, high]; 88 when nothing smaller does (or no notes).
 */
export function autoSize(low: number | null, high: number | null): KeyboardSize {
  if (low === null || high === null) return "61";
  for (const size of KEYBOARD_SIZES) {
    const [a, b] = KEYBOARD_RANGES[size];
    if (low >= a && high <= b) return size;
  }
  return "88";
}

export function resolveRange(setting: KeyboardSetting, low: number | null, high: number | null): [number, number] | null {
  if (setting === "off") return null;
  const size = setting === "auto" ? autoSize(low, high) : setting;
  return KEYBOARD_RANGES[size];
}

/**
 * Visible window for "follow" scrolling: `octaves` octaves (from a C) that
 * contain the targets, clamped into the keyboard. Returns the full range when
 * there are no targets or it is already small enough.
 */
export function followWindow(range: [number, number], targets: number[], octaves = 2): [number, number] {
  const [lo, hi] = range;
  const span = 12 * octaves;
  if (hi - lo <= span) return range;
  const inRange = targets.filter((t) => t >= lo && t <= hi);
  if (inRange.length === 0) return range;
  const centre = (Math.min(...inRange) + Math.max(...inRange)) / 2;
  let start = Math.floor((centre - span / 2) / 12) * 12; // from a C
  start = Math.max(lo, Math.min(start, hi - span));
  // Start on a white key.
  while (isBlack(start) && start > lo) start--;
  let end = Math.min(hi, start + span);
  while (isBlack(end) && end < hi) end++;
  return [start, end];
}

const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

export function keyName(midi: number): string {
  return `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
}

/** Accessible description of what to press, e.g. "Press E4 and G4". */
export function pressLabel(targets: number[]): string {
  if (targets.length === 0) return "Keyboard: nothing to press";
  const names = [...targets].sort((a, b) => a - b).map(keyName);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `Press ${list}`;
}

export type KeyState = "target" | "next" | "playback" | "right" | "wrong";

/**
 * State per key. Played keys win over guides: a played target is "right",
 * a played non-target is "wrong". With octave tolerance a played key an
 * octave from a target also counts as right.
 */
export function keyStates(
  opts: { targets: number[]; next: number[]; playback: number[]; played: number[]; octaveTolerant?: boolean },
): Map<number, KeyState> {
  const out = new Map<number, KeyState>();
  for (const m of opts.next) out.set(m, "next");
  for (const m of opts.playback) out.set(m, "playback");
  for (const m of opts.targets) out.set(m, "target");
  const hit = (p: number) =>
    opts.targets.some((t) => t === p || (opts.octaveTolerant === true && (((p - t) % 12) + 12) % 12 === 0));
  for (const p of opts.played) out.set(p, hit(p) ? "right" : "wrong");
  return out;
}

/** Held keys after applying a batch of MIDI note messages (note-on with velocity 0 is a release). */
export function applyMidi(held: Set<number>, events: { kind: string; note?: number; velocity?: number }[]): Set<number> {
  const next = new Set(held);
  for (const e of events) {
    if (e.note === undefined) continue;
    if (e.kind === "noteOn" && (e.velocity ?? 1) > 0) next.add(e.note);
    else if (e.kind === "noteOn" || e.kind === "noteOff") next.delete(e.note);
  }
  return next;
}
