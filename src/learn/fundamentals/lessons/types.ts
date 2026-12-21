// Guided lessons: a module is a set of trainings (a, b, c…); a training is a
// walk through a few short steps, each a generated exercise with words before
// ("say") and after ("praise" on a good pass, "tip" when it was hard). The
// exercise is seeded fresh each time a step opens, so it changes every visit
// while the teaching stays the same. Steps can be one or two hands.

import type { ScaleKind } from "../../../practice/types";
import type { FundamentalsConfig, FundamentalsHands } from "../types";

export interface GuidedStep {
  /** A Fundamentals exercise id (FUNDAMENTALS_REGISTRY). */
  id: string;
  /** Shown before playing: what this step is about and what to notice. One to three short sentences. */
  say: string;
  /** Shown after a good pass. */
  praise?: string;
  /** Shown after a pass below the lesson accuracy. */
  tip?: string;
  tonic?: number;
  scaleKind?: ScaleKind;
  hands?: FundamentalsHands;
  /** Other exercise options for this step (measures, chord qualities, inversions, octaves…). */
  config?: Partial<Omit<FundamentalsConfig, "exerciseId" | "tonic" | "scaleKind" | "hands" | "seed">>;
  /** Free play: anything you play counts (the exercise is a backing to explore over). */
  free?: boolean;
}

export interface Training {
  /** Unique across all modules, e.g. "m1-half-steps". */
  slug: string;
  /** a, b, c… */
  letter: string;
  title: string;
  /** One or two sentences opening the training. */
  intro: string;
  steps: GuidedStep[];
}

export interface GuidedModule {
  number: number;
  slug: string;
  title: string;
  /** What the module teaches and why, in a sentence or two. */
  intro: string;
  trainings: Training[];
}
