// Local progress for Fundamentals: practice history, concept mastery (separate
// from execution in specific keys), best consistent tempo, recent accuracy and
// difficult transitions. Pure reducers over a JSON record stored in the
// `learn.fundamentals.progress` setting. The shape leaves room for a future
// adaptive session selector (weak skills, recency, available time).

export type Mastery = "introduced" | "developing" | "fluent" | "integrated";

export interface PassRecord {
  at: number;
  exerciseId: string;
  tonic: number;
  scaleKind: string;
  hands: string;
  /** Effective bpm (base tempo × player tempo %). */
  bpm: number;
  accuracy: number;
  timing: number | null;
  seed: number;
}

export interface ExecutionStats {
  passes: number;
  recent: number[];
  /** Highest bpm with three consecutive passes at or above the fluency threshold. */
  bestConsistentBpm: number;
  streak: { bpm: number; count: number };
  lastAt: number;
}

export interface FundamentalsProgress {
  history: PassRecord[];
  /** Per exercise id (the concept). */
  concepts: Record<string, { mastery: Mastery; passes: number; keys: number[]; lastAt: number }>;
  /** Per exercise id × key × hands (execution). */
  execution: Record<string, ExecutionStats>;
  /** "G7→C": times seen in a pass below the fluency threshold. */
  transitions: Record<string, number>;
  /** Exercises recently played (newest first), for Resume. */
  recent: RecentEntry[];
}

export interface RecentEntry {
  exerciseId: string;
  tonic: number;
  scaleKind: string;
  hands: string;
  seed: number;
  at: number;
}

export const RECENT_ENTRIES = 20;

/** Note that an exercise was played (newest first; one entry per exercise). */
export function touchRecent(progress: FundamentalsProgress, entry: RecentEntry): FundamentalsProgress {
  return { ...progress, recent: [entry, ...progress.recent.filter((r) => r.exerciseId !== entry.exerciseId)].slice(0, RECENT_ENTRIES) };
}

export const FLUENT_ACCURACY = 90;
export const HISTORY_LIMIT = 200;
export const RECENT_LIMIT = 10;

export const emptyProgress = (): FundamentalsProgress => ({ history: [], concepts: {}, execution: {}, transitions: {}, recent: [] });

export function readProgress(raw: unknown): FundamentalsProgress {
  const r = (raw ?? {}) as Partial<FundamentalsProgress>;
  return { history: r.history ?? [], concepts: r.concepts ?? {}, execution: r.execution ?? {}, transitions: r.transitions ?? {}, recent: r.recent ?? [] };
}

export const executionKey = (p: Pick<PassRecord, "exerciseId" | "tonic" | "scaleKind" | "hands">) => `${p.exerciseId}|${p.tonic}|${p.scaleKind}|${p.hands}`;

/** Mastery from the evidence: fluent = accurate in a key at tempo; integrated = fluent in 3+ keys. */
export function masteryOf(passes: number, fluentKeys: number): Mastery {
  if (fluentKeys >= 3) return "integrated";
  if (fluentKeys >= 1) return "fluent";
  if (passes >= 3) return "developing";
  return "introduced";
}

export function recordFundamentalsPass(progress: FundamentalsProgress, pass: PassRecord, transitions: readonly string[] = [], integrate = false): FundamentalsProgress {
  const key = executionKey(pass);
  const prev = progress.execution[key] ?? { passes: 0, recent: [], bestConsistentBpm: 0, streak: { bpm: 0, count: 0 }, lastAt: 0 };
  const good = pass.accuracy >= FLUENT_ACCURACY;
  // Consecutive fluent passes; the streak's tempo is the slowest of them.
  const streak = good ? { bpm: prev.streak.count ? Math.min(prev.streak.bpm, pass.bpm) : pass.bpm, count: prev.streak.count + 1 } : { bpm: 0, count: 0 };
  const exec: ExecutionStats = {
    passes: prev.passes + 1,
    recent: [...prev.recent, pass.accuracy].slice(-RECENT_LIMIT),
    bestConsistentBpm: streak.count >= 3 ? Math.max(prev.bestConsistentBpm, streak.bpm) : prev.bestConsistentBpm,
    streak,
    lastAt: pass.at,
  };
  const execution = { ...progress.execution, [key]: exec };
  const fluentKeys = new Set(
    Object.entries(execution)
      .filter(([k, s]) => k.startsWith(`${pass.exerciseId}|`) && s.bestConsistentBpm > 0)
      .map(([k]) => k.split("|")[1]),
  ).size;
  const concept = progress.concepts[pass.exerciseId] ?? { mastery: "introduced" as Mastery, passes: 0, keys: [], lastAt: 0 };
  let mastery = masteryOf(concept.passes + 1, fluentKeys);
  if (integrate && mastery === "fluent") mastery = "integrated";
  const order: Mastery[] = ["introduced", "developing", "fluent", "integrated"];
  if (order.indexOf(concept.mastery) > order.indexOf(mastery)) mastery = concept.mastery; // never goes backwards
  const tr = { ...progress.transitions };
  if (!good) for (const t of transitions) tr[t] = (tr[t] ?? 0) + 1;
  return {
    ...progress,
    history: [...progress.history, pass].slice(-HISTORY_LIMIT),
    concepts: { ...progress.concepts, [pass.exerciseId]: { mastery, passes: concept.passes + 1, keys: [...new Set([...concept.keys, pass.tonic])].sort((a, b) => a - b), lastAt: pass.at } },
    execution,
    transitions: tr,
  };
}

/** The hardest transitions seen, most frequent first. */
export function difficultTransitions(progress: FundamentalsProgress, limit = 5): [string, number][] {
  return Object.entries(progress.transitions).sort((a, b) => b[1] - a[1]).slice(0, limit);
}
