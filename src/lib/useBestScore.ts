// Best score per game/trainer key, stored in the internal `scores.best`
// setting (a key → score map). Keys are stable ids such as "catcher",
// "theory:intervalIdentify" or "glider:scale:c-major:medium".
//
// Older per-game maps (games.bestScores, groove.bestScores) stay where they
// are; new bests should use this.

import { useCallback } from "react";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";

export function bestScore(key: string): number | null {
  const v = getAppSetting("scores.best")[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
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

/** `[best, record]` for one key. `best` is null until something is recorded. */
export function useBestScore(key: string): [number | null, (score: number) => boolean] {
  const all = useAppSetting("scores.best");
  const v = all[key];
  const best = typeof v === "number" && Number.isFinite(v) ? v : null;
  const record = useCallback((score: number) => recordBestScore(key, score), [key]);
  return [best, record];
}
