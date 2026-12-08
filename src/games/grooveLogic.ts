import type { GrooveDifficulty } from "../settings/registry";

export type DrumLane = "kick" | "snare" | "hat";

export interface RhythmHit {
  /** Beat offset from the start of the phrase. */
  beat: number;
  lane: DrumLane;
  accent?: boolean;
  /** Written/sounding length in quarter-note beats. Scoring still uses the onset. */
  durationBeats?: number;
}

export interface RhythmPattern {
  id: string;
  name: string;
  beats: number;
  hits: readonly RhythmHit[];
}

export interface PlayedHit {
  /** Milliseconds from the expected start of the player's phrase. */
  atMs: number;
  lane: DrumLane;
}

/** True only for a distinct acoustic attack that clears both background filters. */
export function acceptsAcousticHit(
  levelDb: number,
  riseDb: number,
  minLevelDb: number,
  minRiseDb: number,
): boolean {
  return levelDb >= minLevelDb && riseDb >= minRiseDb;
}

/** Map an external MIDI note to a drum lane; unrelated notes are ignored. */
export function drumLaneForMidi(note: number, lowNote: number, highNote: number, hatNote = -1): DrumLane | null {
  if (note === lowNote) return "kick";
  if (note === highNote) return "snare";
  if (note === hatNote) return "hat";
  return null;
}

export interface ScoredHit {
  expected: RhythmHit;
  played: PlayedHit | null;
  errorMs: number | null;
  laneCorrect: boolean | null;
}

export interface RhythmScore {
  score: number;
  matched: number;
  missed: number;
  extra: number;
  meanAbsErrorMs: number | null;
  laneAccuracy: number | null;
  /** Performed beat length divided by the heard beat length. >1 means a slower answer. */
  tempoRatio: number;
  responseBpm: number;
  hits: ScoredHit[];
}

export const RHYTHM_PATTERNS: Record<GrooveDifficulty, readonly RhythmPattern[]> = {
  easy: [
    { id: "back-and-forth", name: "Back and forth", beats: 4, hits: [{ beat: 0, lane: "kick" }, { beat: 1, lane: "snare" }, { beat: 2, lane: "kick" }, { beat: 3, lane: "snare" }] },
    { id: "answer", name: "Question and answer", beats: 4, hits: [{ beat: 0, lane: "kick", accent: true }, { beat: 0.5, lane: "snare" }, { beat: 1, lane: "kick" }, { beat: 2, lane: "snare" }, { beat: 3, lane: "kick" }] },
    { id: "three-one", name: "Three then one", beats: 4, hits: [{ beat: 0, lane: "kick" }, { beat: 0.5, lane: "kick" }, { beat: 1, lane: "snare" }, { beat: 3, lane: "snare", accent: true }] },
  ],
  medium: [
    { id: "offbeat-reply", name: "Offbeat reply", beats: 8, hits: [{ beat: 0, lane: "kick", accent: true }, { beat: 1, lane: "snare" }, { beat: 1.5, lane: "snare" }, { beat: 2.5, lane: "kick" }, { beat: 4, lane: "kick", accent: true }, { beat: 5.5, lane: "snare" }, { beat: 6, lane: "kick" }, { beat: 7, lane: "snare" }] },
    { id: "tresillo-turn", name: "Tresillo turn", beats: 8, hits: [{ beat: 0, lane: "kick", accent: true }, { beat: 1.5, lane: "snare" }, { beat: 3, lane: "kick" }, { beat: 4, lane: "snare", accent: true }, { beat: 5, lane: "kick" }, { beat: 5.5, lane: "snare" }, { beat: 6.5, lane: "kick" }, { beat: 7.5, lane: "snare" }] },
  ],
  hard: [
    { id: "syncopation", name: "Hidden syncopation", beats: 8, hits: [{ beat: 0, lane: "kick", accent: true }, { beat: 0.75, lane: "snare" }, { beat: 1.5, lane: "kick" }, { beat: 2.5, lane: "snare" }, { beat: 3.25, lane: "kick" }, { beat: 4, lane: "snare", accent: true }, { beat: 4.5, lane: "kick" }, { beat: 5.25, lane: "snare" }, { beat: 6.5, lane: "kick" }, { beat: 7.25, lane: "snare" }] },
    { id: "cross-current", name: "Cross current", beats: 8, hits: [{ beat: 0, lane: "kick", accent: true }, { beat: 0.5, lane: "snare" }, { beat: 1.25, lane: "kick" }, { beat: 2, lane: "snare" }, { beat: 2.75, lane: "snare" }, { beat: 3.5, lane: "kick" }, { beat: 4.5, lane: "snare", accent: true }, { beat: 5, lane: "kick" }, { beat: 5.75, lane: "snare" }, { beat: 6.25, lane: "kick" }, { beat: 7.5, lane: "snare" }] },
  ],
};

export function choosePattern(difficulty: GrooveDifficulty, random01: number): RhythmPattern {
  const choices = RHYTHM_PATTERNS[difficulty];
  return choices[Math.min(choices.length - 1, Math.floor(Math.max(0, Math.min(0.999999, random01)) * choices.length))];
}

/**
 * Time-window onset alignment. Within a simultaneous kit chord, lane matches
 * are preferred so key/MIDI event ordering cannot turn a correct chord wrong.
 * Unmatched expected hits are missed; unmatched performance hits are extra.
 */
export function scoreRhythm(
  pattern: RhythmPattern,
  played: readonly PlayedHit[],
  bpm: number,
  toleranceMs: number,
  scoreLanes = true,
): RhythmScore {
  const beatMs = 60_000 / bpm;
  const ordered = [...played].sort((a, b) => a.atMs - b.atMs);
  const hits: ScoredHit[] = [];
  const used = new Set<number>();
  for (const expected of pattern.hits) {
    const expectedMs = expected.beat * beatMs;
    const candidates = ordered
      .map((performed, index) => ({ performed, index, error: performed.atMs - expectedMs }))
      .filter(({ index, error }) => !used.has(index) && Math.abs(error) <= toleranceMs)
      .sort((a, b) => {
        if (scoreLanes) {
          const aLane = a.performed.lane === expected.lane ? 0 : 1;
          const bLane = b.performed.lane === expected.lane ? 0 : 1;
          if (aLane !== bLane) return aLane - bLane;
        }
        return Math.abs(a.error) - Math.abs(b.error);
      });
    const match = candidates[0];
    if (!match) {
      hits.push({ expected, played: null, errorMs: null, laneCorrect: null });
      continue;
    }
    used.add(match.index);
    hits.push({ expected, played: match.performed, errorMs: match.error, laneCorrect: scoreLanes ? match.performed.lane === expected.lane : null });
  }
  const extra = ordered.length - used.size;
  const matchedHits = hits.filter((hit) => hit.played !== null);
  const matched = matchedHits.length;
  const missed = hits.length - matched;
  const errors = matchedHits.map((hit) => Math.abs(hit.errorMs ?? 0));
  const meanAbsErrorMs = errors.length ? errors.reduce((sum, value) => sum + value, 0) / errors.length : null;
  const laneAccuracy = scoreLanes && matched ? matchedHits.filter((hit) => hit.laneCorrect).length / matched : null;
  const coverage = matched / Math.max(1, pattern.hits.length + extra);
  const timing = meanAbsErrorMs === null ? 0 : Math.max(0, 1 - meanAbsErrorMs / toleranceMs);
  const lanes = laneAccuracy ?? coverage;
  return {
    score: Math.round(100 * (coverage * 0.55 + timing * 0.3 + lanes * 0.15)),
    matched,
    missed,
    extra,
    meanAbsErrorMs,
    laneAccuracy,
    tempoRatio: 1,
    responseBpm: bpm,
    hits,
  };
}

/**
 * Score the remembered rhythm at the player's own speed. The first hit is the
 * performance origin, and candidate tempo ratios are fitted from later hits.
 * This measures rhythmic proportions and drum choices without punishing a
 * deliberately slow answer.
 */
export function scoreRhythmFlexible(
  pattern: RhythmPattern,
  played: readonly PlayedHit[],
  heardBpm: number,
  toleranceMs: number,
  scoreLanes = true,
): RhythmScore {
  if (played.length === 0) return scoreRhythm(pattern, played, heardBpm, toleranceMs, scoreLanes);
  const ordered = [...played].sort((a, b) => a.atMs - b.atMs);
  const origin = ordered[0].atMs;
  const normalized = ordered.map((hit) => ({ ...hit, atMs: hit.atMs - origin }));
  const heardBeatMs = 60_000 / heardBpm;
  const ratios = new Set<number>([1]);
  const comparable = Math.min(normalized.length, pattern.hits.length);
  for (let i = 1; i < comparable; i++) {
    const expectedSpan = (pattern.hits[i].beat - pattern.hits[0].beat) * heardBeatMs;
    const playedSpan = normalized[i].atMs;
    if (expectedSpan > 0 && playedSpan > 0) ratios.add(Math.max(0.2, Math.min(5, playedSpan / expectedSpan)));
  }
  // A modest grid protects fitting when a player omitted or added one event.
  for (let ratio = 0.25; ratio <= 5; ratio += 0.25) ratios.add(ratio);
  let best: RhythmScore | null = null;
  for (const tempoRatio of ratios) {
    const responseBpm = heardBpm / tempoRatio;
    const scored = scoreRhythm(pattern, normalized, responseBpm, toleranceMs * Math.max(1, tempoRatio), scoreLanes);
    const candidate = { ...scored, tempoRatio, responseBpm };
    if (
      best === null ||
      candidate.score > best.score ||
      (candidate.score === best.score && (candidate.meanAbsErrorMs ?? Infinity) < (best.meanAbsErrorMs ?? Infinity))
    ) best = candidate;
  }
  return best as RhythmScore;
}

export interface ChallengeAdvance {
  difficulty: GrooveDifficulty;
  bpm: number;
  advanced: boolean;
  change: "harder" | "easier" | "same";
}

/** Strong rounds get harder, failed rounds get easier, and the middle band holds steady. */
export function advanceChallenge(
  difficulty: GrooveDifficulty,
  bpm: number,
  score: number,
  enabled: boolean,
  failureThreshold = 55,
  successThreshold = 80,
): ChallengeAdvance {
  if (!enabled) return { difficulty, bpm, advanced: false, change: "same" };
  if (score >= successThreshold) {
    if (difficulty === "easy") return { difficulty: "medium", bpm, advanced: true, change: "harder" };
    if (difficulty === "medium") return { difficulty: "hard", bpm, advanced: true, change: "harder" };
    const faster = Math.min(180, bpm + 6);
    return { difficulty, bpm: faster, advanced: faster !== bpm, change: faster === bpm ? "same" : "harder" };
  }
  if (score < failureThreshold) {
    if (difficulty === "hard") return { difficulty: "medium", bpm, advanced: true, change: "easier" };
    if (difficulty === "medium") return { difficulty: "easy", bpm, advanced: true, change: "easier" };
    const slower = Math.max(50, bpm - 6);
    return { difficulty, bpm: slower, advanced: slower !== bpm, change: slower === bpm ? "same" : "easier" };
  }
  return { difficulty, bpm, advanced: false, change: "same" };
}
