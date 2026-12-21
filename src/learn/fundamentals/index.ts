import { generateFromDefinition } from "./generators";
import { FUNDAMENTALS_REGISTRY, getFundamentalsDefinition } from "./registry";
import type { FundamentalsConfig, FundamentalsValidation, GeneratedFundamental } from "./types";
import type { JudgeMatch } from "../judge";

export * from "./types";
export * from "./random";
export * from "./registry";
export * from "./theory";
export * from "./progress";
export * from "./meter";
export { learnContent, tensionText } from "./learnContent";

export const DEFAULT_FUNDAMENTALS_CONFIG: FundamentalsConfig = {
  exerciseId: "scales.one-octave-ascending-and-descending",
  tonic: 0,
  scaleKind: "major",
  difficulty: 1,
  hands: "right",
  tempo: 60,
  meter: "4/4",
  octaves: 1,
  direction: "both",
  chordQualities: ["major", "minor"],
  allowedDegrees: [1, 2, 3, 4, 5, 6, 7],
  allowedInversions: [0, 1, 2],
  subdivision: "quarter",
  measures: 8,
  ordering: "sequential",
  accompaniment: "none",
  melodyComplexity: "simple",
  texture: "block",
  voicing: "closest",
  holdCommonTones: false,
  fingerings: false,
  seed: 1,
};

const clampInt = (v: number, lo: number, hi: number, fallback: number) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : fallback);

export function normalizeFundamentalsConfig(input: Partial<FundamentalsConfig>): FundamentalsConfig {
  const m = { ...DEFAULT_FUNDAMENTALS_CONFIG, ...input };
  return {
    ...m,
    exerciseId: getFundamentalsDefinition(m.exerciseId) ? m.exerciseId : FUNDAMENTALS_REGISTRY[0].id,
    tonic: ((Math.round(m.tonic) % 12) + 12) % 12,
    difficulty: clampInt(m.difficulty, 1, 4, 1) as FundamentalsConfig["difficulty"],
    tempo: clampInt(m.tempo, 30, 200, 60),
    octaves: clampInt(m.octaves, 1, 3, 1) as FundamentalsConfig["octaves"],
    measures: clampInt(m.measures, 4, 16, 8),
    seed: (m.seed >>> 0) || 1,
    chordQualities: m.chordQualities.filter(Boolean).length ? [...new Set(m.chordQualities.filter(Boolean))] : ["major"],
    allowedDegrees: [...new Set(m.allowedDegrees.filter((x) => x >= 1 && x <= 7))].length ? [...new Set(m.allowedDegrees.filter((x) => x >= 1 && x <= 7))] : [1, 2, 3, 4, 5, 6, 7],
    allowedInversions: [...new Set(m.allowedInversions.filter((x) => x >= 0 && x <= 3))].length ? [...new Set(m.allowedInversions.filter((x) => x >= 0 && x <= 3))] : [0],
  };
}

export function generateFundamental(input: Partial<FundamentalsConfig>): GeneratedFundamental {
  const config = normalizeFundamentalsConfig(input);
  return generateFromDefinition(getFundamentalsDefinition(config.exerciseId)!, config);
}

/** How the shared judges check a validation strategy. */
export function judgingFor(validation: FundamentalsValidation): { match: JudgeMatch; free: boolean } {
  switch (validation) {
    case "chordPitchClasses":
    case "flexibleVoicing":
      return { match: "pitchClass", free: false };
    case "rhythmOnly":
      return { match: "any", free: false };
    case "freeImprovisation":
      return { match: "exact", free: true };
    default:
      return { match: "exact", free: false };
  }
}
