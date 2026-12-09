// Tuner & range › Steady on the shared contour evaluator (D-025): each target
// is a one-note step target, scored frame by frame as a cents residual. Gives
// feedback without adding a failure: the live residual averaged over the
// contour's residual window (vibrato averages out, drift does not), and per
// held target its median offset and wobble (the evaluator's medianCents /
// spreadCents). Pure and tested (steadyStats.test.ts).

import type { CurveSample, EvalParams } from "../models/domain";
import { CONTOUR_HOP_MS, DEFAULT_EVAL_PARAMS, DEFAULT_GLIDE, evaluateContour, targetFromSteps } from "./contour";

export interface SteadyNoteStat {
  midi: number;
  /** Median of the smoothed residual, cents (+ = sharp); null when too little was sung. */
  medianCents: number | null;
  /** Median absolute deviation of the raw residual (≈ 0.7 × vibrato extent), cents. */
  spreadCents: number | null;
  /** Ended by holding it (true) or by Skip / Stop (false). */
  held: boolean;
}

export interface SteadySummary {
  notes: number;
  /** Median over notes of |median offset|, cents. */
  typicalCents: number | null;
  /** Median over notes of the wobble, cents. */
  typicalSpreadCents: number | null;
}

function median(v: number[]): number | null {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : 0.5 * (s[n / 2 - 1] + s[n / 2]);
}

export class SteadyRecorder {
  readonly notes: SteadyNoteStat[] = [];
  private current: { midi: number; startMs: number; samples: CurveSample[] } | null = null;

  constructor(readonly params: EvalParams = { ...DEFAULT_EVAL_PARAMS, alignment: "fixed" }) {}

  /**
   * Record one reading against `target` (a new target closes the previous one
   * as not held). Returns the residual's running mean over the last
   * `residualSmoothMs` (cents), or null while nothing clear was sung.
   */
  step(tMs: number, target: number, midi: number | null, clarity: number): number | null {
    if (this.current && this.current.midi !== target) this.close(false);
    if (!this.current) this.current = { midi: target, startMs: tMs, samples: [] };
    const c = this.current;
    const rel = tMs - c.startMs;
    const last = c.samples[c.samples.length - 1];
    if (!last || rel > last.tMs) c.samples.push({ tMs: rel, midi, clarity });
    return this.liveCents();
  }

  /** The running mean of the residual over the last residualSmoothMs (the evaluator's credit quantity). */
  liveCents(): number | null {
    const c = this.current;
    if (!c || !c.samples.length) return null;
    const end = c.samples[c.samples.length - 1].tMs;
    const window = Math.max(this.params.residualSmoothMs, CONTOUR_HOP_MS);
    let sum = 0;
    let n = 0;
    for (let i = c.samples.length - 1; i >= 0 && c.samples[i].tMs >= end - window; i--) {
      const s = c.samples[i];
      if (s.midi === null || s.clarity < this.params.minClarity) continue;
      sum += (s.midi - c.midi) * 100;
      n += 1;
    }
    return n ? sum / n : null;
  }

  /** Close the current target (held or not) and score it with the contour evaluator. */
  close(held: boolean): SteadyNoteStat | null {
    const c = this.current;
    this.current = null;
    if (!c || c.samples.length === 0) return null;
    const end = c.samples[c.samples.length - 1].tMs;
    const target = targetFromSteps([{ startMs: 0, endMs: end + CONTOUR_HOP_MS, midi: c.midi }], DEFAULT_GLIDE, CONTOUR_HOP_MS, 0);
    const region = evaluateContour(target, c.samples, { ...this.params, alignment: "fixed", offsetMs: 0, tempoRatio: 1 }).report.regions[0];
    const stat: SteadyNoteStat = { midi: c.midi, medianCents: region?.medianCents ?? null, spreadCents: region?.spreadCents ?? null, held };
    this.notes.push(stat);
    return stat;
  }

  summary(): SteadySummary {
    const scored = this.notes.filter((n) => n.medianCents !== null);
    return {
      notes: scored.length,
      typicalCents: median(scored.map((n) => Math.abs(n.medianCents as number))),
      typicalSpreadCents: median(scored.flatMap((n) => (n.spreadCents === null ? [] : [n.spreadCents]))),
    };
  }
}
