// Best score per game/trainer key, stored in the internal `scores.best`
// setting (a key → score map). Keys are stable ids such as "catcher",
// "theory:intervalIdentify" or "glider:medium"; shared ones are in
// lib/scoreKeys.ts. This is the only best-score store: the older per-game maps
// (games.bestScores, groove.bestScores, groove.beatLab.best, groove.pulse.best)
// are migrated into it when settings load (scoreKeys.migrateLegacyScores).

import { useCallback, useMemo } from "react";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";

const valid = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

export function bestScore(key: string): number | null {
  const v = getAppSetting("scores.best")[key];
  return valid(v) ? v : null;
}

/** Saves `score` if it beats the stored best. Returns true when it is a new best. */
export function recordBestScore(key: string, score: number): boolean {
  if (!Number.isFinite(score)) return false;
  const all = getAppSetting("scores.best");
  const prev = all[key];
  if (typeof prev === "number" && prev >= score) return false;
  setAppSetting("scores.best", { ...all, [key]: score });
  return true;
}

/** Every best whose key starts with `prefix`, keyed by the rest (e.g. "beatLab:" → beat id → score). */
export function bestScoresWithPrefix(all: Record<string, number>, prefix: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(all)) if (k.startsWith(prefix) && valid(v)) out[k.slice(prefix.length)] = v;
  return out;
}

/** `[best, record]` for one key. `best` is null until something is recorded. */
export function useBestScore(key: string): [number | null, (score: number) => boolean] {
  const all = useAppSetting("scores.best");
  const v = all[key];
  const best = valid(v) ? v : null;
  const record = useCallback((score: number) => recordBestScore(key, score), [key]);
  return [best, record];
}

/** All bests under `prefix`, keyed by the rest of the key. */
export function useBestScores(prefix: string): Record<string, number> {
  const all = useAppSetting("scores.best");
  return useMemo(() => bestScoresWithPrefix(all, prefix), [all, prefix]);
}
