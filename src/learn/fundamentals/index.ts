import { concatExercises } from "../exercises";
import { generateFromDefinition } from "./generators";
import { SeededRandom } from "./random";
import { keyName, makeKey } from "./theory";
import { FUNDAMENTALS_REGISTRY, getFundamentalsDefinition } from "./registry";
import type { FundamentalsConfig, FundamentalsDefinition, FundamentalsValidation, GeneratedFundamental, MixSpec } from "./types";
import type { JudgeMatch } from "../judge";

export * from "./types";
export * from "./random";
export * from "./registry";
export * from "./theory";
export * from "./progress";
export * from "./course";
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
  const definition = getFundamentalsDefinition(config.exerciseId)!;
  if (definition.spec.kind === "mix") return generateMix(definition, definition.spec, config);
  return generateFromDefinition(definition, config);
}

/** Exercises a test draws from. */
export function mixPool(definition: FundamentalsDefinition, spec: MixSpec): FundamentalsDefinition[] {
  return FUNDAMENTALS_REGISTRY.filter(
    (d) => d.spec.kind !== "mix" && (spec.scope === "ids" ? !!spec.ids?.includes(d.id) : spec.scope === "all" || (spec.scope === "module" ? d.module === definition.module : d.module <= definition.module)),
  );
}

/**
 * A test: a seeded choice of exercises, each in a random key, short, with note names
 * removed, joined one section per exercise on the shared player.
 */
function generateMix(definition: FundamentalsDefinition, spec: MixSpec, config: FundamentalsConfig): GeneratedFundamental {
  const rng = new SeededRandom(config.seed ^ 0x5eed);
  const picks = rng.shuffle(mixPool(definition, spec)).slice(0, spec.parts);
  const parts = picks.map((d) => {
    const tonic = rng.int(12);
    const single = !d.twoHand && config.hands === "both" ? "right" : config.hands;
    const g = generateFromDefinition(d, normalizeFundamentalsConfig({ ...config, ...d.defaults, exerciseId: d.id, tonic, hands: d.twoHand ? config.hands : single, measures: 4, seed: rng.int(2 ** 31) + 1 }));
    const song = { ...g.song, notes: g.song.notes.map(({ label: _label, ...n }) => n) };
    return { g, name: `${d.title} · ${g.keyName}`, song };
  });
  const song = { ...concatExercises(parts, definition.title), title: definition.title };
  return {
    definition,
    config,
    seed: config.seed,
    song,
    validation: "exact",
    learn: {
      concept: definition.theory,
      construction: "Each section is one exercise from the curriculum in a key chosen at random. Note names are hidden; the chord and interval labels stay unless you turn them off.",
      practice: "Play it through once in Wait for me, then in Play along. Loop any section that trips you up.",
      example: parts.map((p, i) => `${i + 1}. ${p.name}`).join(" | "),
    },
    keyName: parts.length ? [...new Set(parts.map((p) => p.g.keyName))].length > 1 ? "mixed keys" : parts[0].g.keyName : keyName(makeKey(config.tonic, config.scaleKind)),
    conceptLabels: parts.flatMap((p) => p.g.conceptLabels),
    transitions: parts.flatMap((p) => p.g.transitions),
  };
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
