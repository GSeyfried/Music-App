// Difficulty modes: presets over the ScoringConfig tolerances
// (docs/projects/practice-lab/NEXT.md). The app setting `practice.difficulty`
// says which preset is chosen; the engine's PracticeConfig holds the values.
// Editing a tolerance by hand switches the setting to the preset the values
// match, or "custom"; the other scoring switches never change it.

import { PITCH_MATCH_DIFFICULTY, type Difficulty } from "../settings/registry";
import type { ScoringConfig } from "./types";

export type DifficultyPreset = Exclude<Difficulty, "custom">;
export type ToleranceKey = "wrongNoteCents" | "notePitchThresholdCents" | "noteTimingThresholdMs";
export type Tolerances = Pick<ScoringConfig, ToleranceKey>;

export const TOLERANCE_KEYS: readonly ToleranceKey[] = ["wrongNoteCents", "notePitchThresholdCents", "noteTimingThresholdMs"];

/** Practice's column of the shared pitch-matching table (registry `PITCH_MATCH_DIFFICULTY`). Medium = DEFAULT_SCORING. */
export const DIFFICULTY_PRESETS: Record<DifficultyPreset, Tolerances> = {
  superEasy: PITCH_MATCH_DIFFICULTY.superEasy.practice,
  easy: PITCH_MATCH_DIFFICULTY.easy.practice,
  medium: PITCH_MATCH_DIFFICULTY.medium.practice,
  hard: PITCH_MATCH_DIFFICULTY.hard.practice,
};

/**
 * Hand-edit limits for each tolerance (Practice › Difficulty › Tolerances;
 * SETTINGS_INDEX.md rows `practice.wrongNoteCents` etc.).
 */
export const TOLERANCE_LIMITS: Record<ToleranceKey, { label: string; help: string; min: number; max: number; step: number; unit: string }> = {
  notePitchThresholdCents: {
    label: "In tune within",
    help: "How close (cents) a sung note must be to count as on pitch. A semitone is 100 cents.",
    min: 5,
    max: 100,
    step: 1,
    unit: "¢",
  },
  wrongNoteCents: {
    label: "Wrong note beyond",
    help: "How far off (cents) a note may be before it counts as a different note.",
    min: 10,
    max: 200,
    step: 5,
    unit: "¢",
  },
  noteTimingThresholdMs: {
    label: "On time within",
    help: "How early or late (ms) a note may start and still count as on time.",
    min: 10,
    max: 300,
    step: 5,
    unit: " ms",
  },
};

export const DIFFICULTY_ORDER: readonly DifficultyPreset[] = ["superEasy", "easy", "medium", "hard"];

export const isPreset = (d: Difficulty): d is DifficultyPreset => d !== "custom";

/** The preset whose tolerances these are, or "custom". */
export function difficultyOf(scoring: Tolerances): Difficulty {
  for (const d of DIFFICULTY_ORDER) {
    const p = DIFFICULTY_PRESETS[d];
    if (TOLERANCE_KEYS.every((k) => p[k] === scoring[k])) return d;
  }
  return "custom";
}

/**
 * The difficulty after a hand edit of the scoring options. Only the tolerance
 * values decide the preset: switches such as Ignore octave, Ignore tempo or
 * Transposition leave it as it is. A tolerance edit shows the preset the new
 * values match, or Custom.
 */
export function difficultyAfterEdit(current: Difficulty, before: ScoringConfig, patch: Partial<ScoringConfig>): Difficulty {
  const changed = TOLERANCE_KEYS.some((k) => patch[k] !== undefined && patch[k] !== before[k]);
  if (!changed) return current;
  return difficultyOf({ ...before, ...patch });
}
