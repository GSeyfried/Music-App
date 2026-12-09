import { BEAT_TYPES, type BeatFamily, type BeatType } from "./beatLabLogic";

export type RhythmRecommendationMode = "nextUngraded" | "weakest";

export interface RhythmFamilyAssessment {
  family: BeatFamily;
  attempted: number;
  total: number;
  average: number | null;
  best: number | null;
}

export interface RhythmAssessment {
  attempted: number;
  total: number;
  coveragePercent: number;
  average: number | null;
  strongest: RhythmFamilyAssessment | null;
  focus: RhythmFamilyAssessment;
  families: readonly RhythmFamilyAssessment[];
  recommended: BeatType;
  recommendationReason: string;
}

const FAMILY_ORDER: readonly BeatFamily[] = ["Foundations", "Subdivisions", "Grooves", "Syncopation", "Other meters"];

/** Summarize saved best scores and choose one concrete next exercise. */
export function assessRhythm(best: Record<string, number>, mode: RhythmRecommendationMode): RhythmAssessment {
  const scored = BEAT_TYPES.filter((beat) => isAttempted(best[beat.id]));
  const families = FAMILY_ORDER.map((family): RhythmFamilyAssessment => {
    const beats = BEAT_TYPES.filter((beat) => beat.family === family);
    const scores = beats.map((beat) => best[beat.id]).filter(isAttempted);
    return {
      family,
      attempted: scores.length,
      total: beats.length,
      average: scores.length ? mean(scores) : null,
      best: scores.length ? Math.max(...scores) : null,
    };
  });
  const focus = [...families].sort((a, b) => familyReadiness(a) - familyReadiness(b))[0];
  const ranked = families.filter((family) => family.average !== null).sort((a, b) => (b.average ?? 0) - (a.average ?? 0));
  const strongest = ranked[0] ?? null;

  let recommended: BeatType;
  let recommendationReason: string;
  if (mode === "nextUngraded") {
    recommended = BEAT_TYPES.find((beat) => !isAttempted(best[beat.id])) ?? weakestBeat(best);
    recommendationReason = isAttempted(best[recommended.id])
      ? `You have tried every pattern; ${recommended.name} has the most room to grow.`
      : `${recommended.name} is the next untried pattern in the curriculum.`;
  } else {
    const attemptedInFocus = BEAT_TYPES.filter((beat) => beat.family === focus.family && isAttempted(best[beat.id]));
    recommended = attemptedInFocus.length
      ? [...attemptedInFocus].sort((a, b) => best[a.id] - best[b.id])[0]
      : BEAT_TYPES.find((beat) => beat.family === focus.family) ?? BEAT_TYPES[0];
    recommendationReason = attemptedInFocus.length
      ? `${focus.family} is the current focus; revisit its lowest-scoring pattern.`
      : `Start building coverage in ${focus.family}.`;
  }

  return {
    attempted: scored.length,
    total: BEAT_TYPES.length,
    coveragePercent: Math.round((scored.length / BEAT_TYPES.length) * 100),
    average: scored.length ? mean(scored.map((beat) => best[beat.id])) : null,
    strongest,
    focus,
    families,
    recommended,
    recommendationReason,
  };
}

function weakestBeat(best: Record<string, number>): BeatType {
  return [...BEAT_TYPES].sort((a, b) => (best[a.id] ?? 0) - (best[b.id] ?? 0))[0];
}

function familyReadiness(family: RhythmFamilyAssessment): number {
  const coverage = family.attempted / family.total;
  return coverage * 100 + (family.average ?? 0) / 100;
}

function isAttempted(score: number | undefined): score is number {
  return Number.isFinite(score) && (score ?? 0) > 0;
}

function mean(values: readonly number[]): number {
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}
