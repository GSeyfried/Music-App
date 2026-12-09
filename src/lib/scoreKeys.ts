// Stable keys in the `scores.best` map (lib/useBestScore.ts). Kept free of
// imports so the settings loader can use them to migrate older stores.

export const SCORE_KEYS = {
  catcher: "catcher",
  /** Pitch Glider, per difficulty (was games.bestScores). */
  glider: (difficulty: string) => `glider:${difficulty}`,
  /** GROOVE Echo, per difficulty (was groove.bestScores). */
  grooveEcho: (difficulty: string) => `grooveEcho:${difficulty}`,
  /** Beat Lab, per beat type (was groove.beatLab.best). */
  beatLab: (beatId: string) => `beatLab:${beatId}`,
  /** Pulse Gap (was groove.pulse.best). */
  pulseGap: "pulseGap",
  readingRapidWait: "reading:rapid:wait",
  readingRapidHardcore: "reading:rapid:hardcore",
  readingWave: "reading:wave",
  readingDefence: "reading:defence",
} as const;

export const BEAT_LAB_PREFIX = "beatLab:";

/** The older per-game stores and how each value maps to a `scores.best` key. */
const LEGACY: { id: string; key: (sub: string | null) => string; keepZero?: true }[] = [
  { id: "games.bestScores", key: (d) => SCORE_KEYS.glider(d ?? "") },
  { id: "groove.bestScores", key: (d) => SCORE_KEYS.grooveEcho(d ?? "") },
  // Beat Lab started empty, so its zeros are real grades; the others defaulted to 0.
  { id: "groove.beatLab.best", key: (b) => SCORE_KEYS.beatLab(b ?? ""), keepZero: true },
  { id: "groove.pulse.best", key: () => SCORE_KEYS.pulseGap },
];

const score = (v: unknown, keepZero = false): number | null =>
  typeof v === "number" && Number.isFinite(v) && (v > 0 || (keepZero && v === 0)) ? v : null;

/**
 * One-time migration of stored app settings: folds the four legacy best-score
 * stores into `scores.best` (keeping the higher value when both exist) and
 * removes them. Zero entries were defaults, not scores, so they are dropped
 * (except Beat Lab's).
 * Returns the input unchanged when there is nothing to migrate.
 */
export function migrateLegacyScores<T extends Record<string, unknown>>(stored: T): T {
  if (!LEGACY.some((l) => l.id in stored)) return stored;
  const out: Record<string, unknown> = { ...stored };
  const prev = stored["scores.best"];
  const best: Record<string, number> = prev && typeof prev === "object" && !Array.isArray(prev) ? { ...(prev as Record<string, number>) } : {};
  const put = (key: string, v: unknown, keepZero = false) => {
    const s = score(v, keepZero);
    if (s !== null && !(typeof best[key] === "number" && best[key] >= s)) best[key] = s;
  };
  for (const l of LEGACY) {
    const v = stored[l.id];
    delete out[l.id];
    if (v && typeof v === "object" && !Array.isArray(v)) for (const [sub, s] of Object.entries(v)) put(l.key(sub), s, l.keepZero);
    else put(l.key(null), v);
  }
  out["scores.best"] = best;
  return out as T;
}
