// Conventional one-octave major-scale fingerings, ascending (tonic to tonic),
// keyed by tonic pitch class. These are the standard fingerings found in common
// scale books; nothing else (minor, pentatonic, multi-octave, patterns) is
// fingered yet: see FUNDAMENTALS.md › PENDING. No C-major fingering is assumed
// for other keys.

import type { ScaleKind } from "../../practice/types";
import type { Hand } from "../song";
import type { Key } from "./theory";

const WHITE_GROUP = { right: [1, 2, 3, 1, 2, 3, 4, 5], left: [5, 4, 3, 2, 1, 3, 2, 1] };

const MAJOR: Record<number, { right: number[]; left: number[] }> = {
  0: WHITE_GROUP, // C
  7: WHITE_GROUP, // G
  2: WHITE_GROUP, // D
  9: WHITE_GROUP, // A
  4: WHITE_GROUP, // E
  11: { right: [1, 2, 3, 1, 2, 3, 4, 5], left: [4, 3, 2, 1, 4, 3, 2, 1] }, // B
  5: { right: [1, 2, 3, 4, 1, 2, 3, 4], left: [5, 4, 3, 2, 1, 3, 2, 1] }, // F
  10: { right: [4, 1, 2, 3, 1, 2, 3, 4], left: [3, 2, 1, 4, 3, 2, 1, 3] }, // B♭
  3: { right: [3, 1, 2, 3, 4, 1, 2, 3], left: [3, 2, 1, 4, 3, 2, 1, 3] }, // E♭
  8: { right: [3, 4, 1, 2, 3, 1, 2, 3], left: [3, 2, 1, 4, 3, 2, 1, 3] }, // A♭
  1: { right: [2, 3, 1, 2, 3, 4, 1, 2], left: [3, 2, 1, 4, 3, 2, 1, 3] }, // D♭
  6: { right: [2, 3, 4, 1, 2, 3, 1, 2], left: [4, 3, 2, 1, 3, 2, 1, 4] }, // F♯ / G♭
};

/** Fingers indexed by scale position 0–7 (0 = tonic, 7 = octave), or null when not verified. */
export function scaleFingering(key: Key, kind: ScaleKind, hand: Hand): number[] | null {
  if (kind !== "major") return null;
  return MAJOR[key.tonic]?.[hand] ?? null;
}
