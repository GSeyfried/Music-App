// Play Along: Fundamentals: configuration, exercise definitions and generated
// output. Pure types; no React (docs/projects/learn-songs/FUNDAMENTALS.md).

import type { ScaleKind } from "../../practice/types";
import type {
  FundamentalsAccompaniment,
  FundamentalsComplexity,
  FundamentalsDirection,
  FundamentalsHands,
  FundamentalsMeter,
  FundamentalsOrdering,
  FundamentalsStage,
  FundamentalsSubdivision,
  FundamentalsTexture,
  FundamentalsVoicing,
} from "../../settings/registry";
import type { LearnSong } from "../song";
export type { FundamentalsMeter } from "../../settings/registry";

export type {
  FundamentalsAccompaniment,
  FundamentalsComplexity,
  FundamentalsDirection,
  FundamentalsHands,
  FundamentalsOrdering,
  FundamentalsStage,
  FundamentalsSubdivision,
  FundamentalsTexture,
  FundamentalsVoicing,
};

export type Difficulty = 1 | 2 | 3 | 4;

/** How a generated exercise is judged by the shared player (see judge.ts `match`/`free`). */
export type FundamentalsValidation =
  | "exact"
  | "ordered"
  | "chordPitchClasses"
  | "requiredBass"
  | "flexibleVoicing"
  | "rhythmOnly"
  | "freeImprovisation";

/** Controls an exercise can respond to. The page shows only these. */
export type FundamentalsOption =
  | "scale"
  | "octaves"
  | "direction"
  | "chordQualities"
  | "degrees"
  | "inversions"
  | "subdivision"
  | "ordering"
  | "accompaniment"
  | "melodyComplexity"
  | "texture"
  | "voicing"
  | "meter";

/** Everything a generator reads. Identical config ⇒ identical LearnSong. */
export interface FundamentalsConfig {
  exerciseId: string;
  /** Pitch class 0–11. */
  tonic: number;
  scaleKind: ScaleKind;
  difficulty: Difficulty;
  hands: FundamentalsHands;
  tempo: number;
  meter: FundamentalsMeter;
  octaves: 1 | 2 | 3;
  direction: FundamentalsDirection;
  /** Chord catalog ids (data/chords.json). */
  chordQualities: string[];
  /** Scale degrees 1–7 allowed as chord roots / recall targets. */
  allowedDegrees: number[];
  allowedInversions: number[];
  subdivision: FundamentalsSubdivision;
  measures: number;
  ordering: FundamentalsOrdering;
  accompaniment: FundamentalsAccompaniment;
  melodyComplexity: FundamentalsComplexity;
  texture: FundamentalsTexture;
  voicing: FundamentalsVoicing;
  /** Hold a common tone across a chord change instead of striking it again. */
  holdCommonTones: boolean;
  fingerings: boolean;
  seed: number;
}

// ---- Exercise specs: one per generator family ---------------------------------------

export type IntervalStyle = "up" | "down" | "both" | "harmonic";
export type RootPolicy = "fixed" | "scale" | "random" | "progressive";

export interface IntervalSpec {
  kind: "interval";
  /** Semitone sizes to draw from; empty with `diatonic` = every diatonic size in `steps`. */
  semitones: number[];
  style: IntervalStyle | "config";
  roots: RootPolicy | "byDifficulty";
  /** Build intervals between scale degrees (`steps` letters apart) instead of fixed sizes. */
  diatonic?: { steps: number[] };
  /** Hide the target note's name; the label names the interval to find. */
  recall?: boolean;
}

export type ScalePattern = "straight" | "thirds" | "sixths" | "seq3" | "seq4" | "seqReturn" | "randomDegree";
export type ScaleMotion = "config" | "separate" | "parallel" | "contrary";

export interface ScaleSpec {
  kind: "scale";
  pattern: ScalePattern;
  motion: ScaleMotion;
  octaves?: 1 | 2 | 3;
  /** Play several scales one after the other. */
  compare?: "relative" | "parallel" | "naturalHarmonic" | "pentatonicBlues";
}

export type ChordTexture = "block" | "buildUp" | "broken";
export type InversionPlan = number[] | "config" | "cycle" | "cycleOctaves" | "random" | "closest";

export interface ChordSetSpec {
  kind: "chords";
  /** Catalog ids; "config" = the user's chord qualities. */
  qualities: string[] | "config";
  roots: "fixed" | "diatonic" | "random";
  order: "sequential" | "random" | "alternate";
  inversions: InversionPlan;
  texture: ChordTexture;
  /** Labels show the symbol only (notes unnamed): build the chord from its name. */
  symbolsOnly?: boolean;
  /** Each chord is followed by its resolution (sus4 → major …). */
  resolve?: boolean;
  /** Chords per root before moving on ("alternate" uses this many qualities per root). */
  perRoot?: number;
  /** Split voicing: LH root, RH upper structure. */
  split?: "none" | "root" | "rootless" | "noFifth" | "shell";
}

export type ArpeggioHands = "single" | "alternate" | "parallel" | "underMelody";

export interface ArpeggioSpec {
  kind: "arpeggio";
  /** Chord degrees: 1 3 5 7 9, 8 = root an octave up. */
  pattern: number[];
  chords: "config" | "diatonic" | "progression";
  numerals?: string[];
  octaves?: number;
  inverted?: boolean;
  hands: ArpeggioHands;
  sevenths?: boolean;
  ninths?: boolean;
}

export type ProgressionTexture =
  | FundamentalsTexture
  | "shell"
  | "guideTones"
  | "walking"
  | "comp"
  | "split"
  | "rootless"
  | "offbeatLh";

export interface ProgressionSpec {
  kind: "progression";
  /** Roman numerals in the key (V/V, V7, iv6, vii°7, ♭VII …). */
  numerals: string[];
  mode?: "major" | "minor";
  voicing: FundamentalsVoicing | "config";
  texture: ProgressionTexture | "config";
  /** Move the whole progression to a new key each time through. */
  transpose?: "fifths" | "random";
  beatsPerChord?: number;
  /** Voice-leading focus: shape the top voice / bass. */
  top?: "up" | "down";
  /** A short scale run of the key before the chords. */
  scaleFirst?: boolean;
  /** Hide chord names; show only the Roman numeral. */
  numeralsOnly?: boolean;
  /** Alternate two voicings of each chord. */
  alternateVoicings?: boolean;
  /** Passing-tone bass line under held chords. */
  movingBass?: boolean;
}

export interface DiatonicSpec {
  kind: "diatonic";
  order: "up" | "down" | "upDown" | "random" | "subset";
  /** Degrees (1–7) used by "subset". */
  degrees?: number[];
  sevenths?: boolean;
  /** Major → relative minor, or natural → harmonic minor. */
  compare?: "relative" | "naturalHarmonic";
  scaleFirst?: boolean;
  numeralsOnly?: boolean;
  mode?: "major" | "minor";
}

export type MelodyShape = "free" | "repeat" | "vary" | "qa";

export interface MelodySpec {
  kind: "melody";
  /** Allowed moves in scale steps (1 = step, 2 = third, 4 = fifth). */
  moves: number[];
  shape: MelodyShape;
  chromatic?: "passing" | "approach";
  octaveDisplacement?: boolean;
  /** Scale to draw from; defaults to the key. */
  scale?: ScaleKind;
}

export type DyadTexture = "parallel" | "mixed" | "alternate" | "harmonized" | "heldLower" | "heldUpper";

export interface DyadSpec {
  kind: "dyad";
  /** Diatonic sizes in letter steps: 2 = third, 3 = fourth, 4 = fifth, 5 = sixth. */
  steps: number[];
  texture: DyadTexture;
}

export type LhPart = "root" | "waltz" | "triad" | "inversions" | "broken" | "arpeggio" | "seventh" | "invSeventh" | "bassMelody" | "doubleNotes" | "offbeatChords" | "rhythmic";
export type RhPart = "halfMelody" | "quarterMelody" | "thirdsSixths" | "chromatic" | "sustained" | "moving" | "triads" | "invSeventh" | "rhythmic";

export interface IndependenceSpec {
  kind: "independence";
  lh: LhPart;
  rh: RhPart;
  numerals?: string[];
}

export interface RhythmSpec {
  kind: "rhythm";
  pattern: string;
  /** Optional written meters repeated by section/measure. */
  meterSequence?: FundamentalsMeter[];
  /** Left-hand chord rhythm under a steady right hand. */
  lh?: string;
  /** A melody line instead of repeated chord tones. */
  melody?: boolean;
}

export interface TendencySpec {
  kind: "tendency";
  tendency: "leadingTone" | "fourToThree" | "tritone";
}

export type CreativeMelody = "chordTones" | "scale" | "pentatonic" | "targets" | "approach" | "motifs" | "harmonized" | "callResponse" | "extended" | "independent";

export interface CreativeSpec {
  kind: "creative";
  numerals: string[];
  melody: CreativeMelody;
  mode?: "major" | "minor";
}

export type ExerciseSpec =
  | IntervalSpec
  | ScaleSpec
  | ChordSetSpec
  | ArpeggioSpec
  | ProgressionSpec
  | DiatonicSpec
  | MelodySpec
  | DyadSpec
  | IndependenceSpec
  | RhythmSpec
  | TendencySpec
  | CreativeSpec
  | MixSpec;

/**
 * A test made of other exercises: a seeded selection, each in a random key and
 * without note names, joined one section per exercise.
 */
export interface MixSpec {
  kind: "mix";
  /** "module" = this module; "upTo" = this and every earlier module; "all" = anything. */
  scope: "module" | "upTo" | "all" | "ids";
  /** With scope "ids": the exercises to draw from (course units). */
  ids?: string[];
  /** Exercises per test. */
  parts: number;
}

export type FundamentalsGeneratorKind = ExerciseSpec["kind"];

export interface FundamentalsDefinition {
  /** Stable: saved progress and favourites key on it. */
  id: string;
  module: number;
  category: string;
  title: string;
  description: string;
  objective: string;
  /** What the concept is (module theory plus any exercise-specific note). */
  theory: string;
  stage: FundamentalsStage;
  difficulty: Difficulty;
  prerequisites: string[];
  /** Settings applied when the exercise is chosen (never the tonic). */
  defaults: Partial<FundamentalsConfig>;
  /** Advanced options this exercise responds to. */
  options: FundamentalsOption[];
  validation: FundamentalsValidation;
  spec: ExerciseSpec;
  /** Two parts at once (the Hands control picks which one you play). */
  twoHand: boolean;
  /** How the player shows it by default: easy reading → sheet music, harder → falling notes, sometimes both. */
  display: "score" | "falling" | "both";
}

export interface FundamentalsLearnContent {
  concept: string;
  construction: string;
  practice: string;
  /** Generated from the actual exercise in the selected key. */
  example: string;
  /** Note-level tension → resolution explanation where relevant. */
  tension?: string;
}

export interface GeneratedFundamental {
  definition: FundamentalsDefinition;
  config: FundamentalsConfig;
  seed: number;
  song: LearnSong;
  validation: FundamentalsValidation;
  learn: FundamentalsLearnContent;
  /** Key the exercise is written in, for display ("D minor"). */
  keyName: string;
  /** Chord / interval / degree labels in order of appearance. */
  conceptLabels: string[];
  /** Consecutive chord pairs, for difficult-transition tracking. */
  transitions: string[];
}
