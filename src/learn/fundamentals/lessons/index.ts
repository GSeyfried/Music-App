// The guided curriculum: modules → trainings → steps, in teaching order.

import { MODULES_1_3 } from "./module01-03";
import { MODULES_4_8 } from "./module04-08";
import { MODULES_9_13 } from "./module09-13";
import type { GuidedModule, GuidedStep, Training } from "./types";

export type { GuidedModule, GuidedStep, Training } from "./types";

export const GUIDED: readonly GuidedModule[] = [...MODULES_1_3, ...MODULES_4_8, ...MODULES_9_13].sort((a, b) => a.number - b.number);

export const ALL_TRAININGS: readonly (Training & { module: GuidedModule })[] = GUIDED.flatMap((m) => m.trainings.map((t) => ({ ...t, module: m })));

export function trainingBySlug(slug: string) {
  return ALL_TRAININGS.find((t) => t.slug === slug) ?? null;
}

/** A position in the curriculum: a training and a step index in it. */
export interface GuidedAt {
  training: string;
  step: number;
}

export const guidedKey = (at: GuidedAt) => `${at.training}#${at.step}`;

export function parseGuided(text: string): GuidedAt | null {
  const m = /^(.+)#(\d+)$/.exec(text);
  if (!m || !trainingBySlug(m[1])) return null;
  const t = trainingBySlug(m[1])!;
  const step = Math.min(Number(m[2]), t.steps.length - 1);
  return { training: m[1], step };
}

export function stepAt(at: GuidedAt): GuidedStep | null {
  return trainingBySlug(at.training)?.steps[at.step] ?? null;
}

/** The next step: within the training, else the first step of the next training. */
export function nextGuided(at: GuidedAt): GuidedAt | null {
  const t = trainingBySlug(at.training);
  if (!t) return null;
  if (at.step + 1 < t.steps.length) return { training: t.slug, step: at.step + 1 };
  const i = ALL_TRAININGS.findIndex((x) => x.slug === t.slug);
  const n = ALL_TRAININGS[i + 1];
  return n ? { training: n.slug, step: 0 } : null;
}

/** The first step not yet passed, in curriculum order. */
export function firstOpenGuided(done: ReadonlySet<string>): GuidedAt | null {
  for (const t of ALL_TRAININGS) for (let i = 0; i < t.steps.length; i++) if (!done.has(guidedKey({ training: t.slug, step: i }))) return { training: t.slug, step: i };
  return null;
}

/** The previous step: within the training, else the last step of the previous training. */
export function prevGuided(at: GuidedAt): GuidedAt | null {
  if (at.step > 0) return { training: at.training, step: at.step - 1 };
  const i = ALL_TRAININGS.findIndex((x) => x.slug === at.training);
  const p = i > 0 ? ALL_TRAININGS[i - 1] : null;
  return p ? { training: p.slug, step: p.steps.length - 1 } : null;
}
