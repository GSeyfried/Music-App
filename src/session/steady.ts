// Pitch-stability practice (Tuner & range › Steady): hold the target in tune
// for a random time between min and max; then the target changes. No failure:
// drifting out only restarts that target's hold. Skip moves on at once. Pure
// and tested; uses the shared steady-note detector (./hold.ts).

import { HOLD_IDLE, stepHold, type HoldConfig, type HoldFrame, type HoldState } from "./hold";

export interface SteadyConfig {
  minClarity: number;
  toleranceCents: number;
  minHoldMs: number;
  maxHoldMs: number;
  /** Targets stay inside this range (inclusive MIDI). */
  low: number;
  high: number;
  maxLeapSemitones: number;
}

export interface SteadyState {
  target: number;
  /** How long this target must be held (random in [minHoldMs, maxHoldMs]). */
  requiredMs: number;
  hold: HoldState;
  /** Targets matched so far this session. */
  matched: number;
  skipped: number;
}

/** A random hold time in [min, max] (the two are swapped if reversed). */
export function randomHoldMs(cfg: Pick<SteadyConfig, "minHoldMs" | "maxHoldMs">, rand: () => number): number {
  const lo = Math.max(0, Math.min(cfg.minHoldMs, cfg.maxHoldMs));
  const hi = Math.max(cfg.minHoldMs, cfg.maxHoldMs);
  return Math.round(lo + rand() * (hi - lo));
}

/** A new target inside the range, within maxLeap of `from` and never equal to it (when the range allows). */
export function nextTarget(from: number | null, cfg: Pick<SteadyConfig, "low" | "high" | "maxLeapSemitones">, rand: () => number): number {
  const low = Math.round(Math.min(cfg.low, cfg.high));
  const high = Math.round(Math.max(cfg.low, cfg.high));
  const leap = Math.max(1, Math.round(cfg.maxLeapSemitones));
  const lo = from === null ? low : Math.max(low, from - leap);
  const hi = from === null ? high : Math.min(high, from + leap);
  const choices: number[] = [];
  for (let m = lo; m <= hi; m++) if (m !== from) choices.push(m);
  if (!choices.length) return from ?? low;
  return choices[Math.min(choices.length - 1, Math.floor(rand() * choices.length))];
}

export function startSteady(cfg: SteadyConfig, rand: () => number, from: number | null = null): SteadyState {
  return { target: nextTarget(from, cfg, rand), requiredMs: randomHoldMs(cfg, rand), hold: HOLD_IDLE, matched: 0, skipped: 0 };
}

const holdConfig = (cfg: SteadyConfig, requiredMs: number): HoldConfig => ({
  minClarity: cfg.minClarity,
  maxDriftCents: null,
  toleranceCents: cfg.toleranceCents,
  holdMs: requiredMs,
});

/** One reading. Returns the new state and whether the target just changed (matched). */
export function stepSteady(s: SteadyState, frame: HoldFrame | null, nowMs: number, cfg: SteadyConfig, rand: () => number): { state: SteadyState; changed: boolean } {
  const hold = stepHold(s.hold, frame, nowMs, holdConfig(cfg, s.requiredMs), { midi: s.target });
  if (hold.status !== "held") return { state: { ...s, hold }, changed: false };
  return {
    state: { ...s, target: nextTarget(s.target, cfg, rand), requiredMs: randomHoldMs(cfg, rand), hold: HOLD_IDLE, matched: s.matched + 1 },
    changed: true,
  };
}

export function skipSteady(s: SteadyState, cfg: SteadyConfig, rand: () => number): SteadyState {
  return { ...s, target: nextTarget(s.target, cfg, rand), requiredMs: randomHoldMs(cfg, rand), hold: HOLD_IDLE, skipped: s.skipped + 1 };
}
