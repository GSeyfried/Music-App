// Practice side of the target-contour model (session/contour.ts, Rust
// voiceloop-analysis/src/contour.rs): settings → engine ScoringConfig, the
// scale glide shape, and a reference take's contour target / an attempt's
// evaluation in TypeScript for drawing (the same algorithm the engine scores
// with; practice.rs `contour_target`, `contour_params`).

import type { CurveSample, EvalParams, GlideShape, StepNote, TargetContour } from "../models/domain";
import { getAppSetting } from "../settings/appSettings";
import { CONTOUR_HOP_MS, DEFAULT_EVAL_PARAMS, DEFAULT_GLIDE, evaluateContour, targetFromCurve, targetFromSteps } from "../session/contour";
import type { NoteEvent } from "../engine/protocol";
import { DEFAULT_CONTOUR_SCORING, DEFAULT_SCORING, type ContourScoring, type ScoringConfig, type ScoringModel, type Take, type TakeGrid } from "./types";

/** `model` and `contour` of the engine ScoringConfig from the `practice.scoring.*` settings. */
export function contourScoringFromSettings(): { model: ScoringModel; contour: ContourScoring } {
  return {
    model: getAppSetting("practice.scoring.model"),
    contour: {
      target: getAppSetting("practice.scoring.contourTarget"),
      alignment: getAppSetting("practice.scoring.alignment"),
      dtwBandMs: getAppSetting("practice.scoring.dtwBandMs"),
      transitionWindowMs: getAppSetting("practice.scoring.transitionWindowMs"),
      transitionWeight: getAppSetting("practice.scoring.transitionWeight"),
      glideWeight: getAppSetting("practice.scoring.glideWeight"),
      curveSmoothMs: getAppSetting("practice.scoring.curveSmoothMs"),
      residualSmoothMs: getAppSetting("practice.scoring.residualSmoothMs"),
      minCoverage: getAppSetting("practice.scoring.minCoverage"),
    },
  };
}

/** True when `cfg` already carries these contour settings. */
export function sameContourScoring(cfg: ScoringConfig, want: { model: ScoringModel; contour: ContourScoring }): boolean {
  if ((cfg.model ?? "notes") !== want.model) return false;
  const c = cfg.contour ?? DEFAULT_CONTOUR_SCORING;
  return (Object.keys(want.contour) as (keyof ContourScoring)[]).every((k) => c[k] === want.contour[k]);
}

/** The scale glide shape from the `practice.scale.glide*` settings. */
export function scaleGlideFromSettings(): GlideShape {
  return {
    curve: getAppSetting("practice.scale.glideCurve"),
    lengthMode: getAppSetting("practice.scale.glideLengthMode"),
    lengthMs: getAppSetting("practice.scale.glideMs"),
    lengthFraction: getAppSetting("practice.scale.glideFraction"),
    radius: getAppSetting("practice.scale.glideRadius"),
    placement: getAppSetting("practice.scale.glidePlacement"),
    maxJoinGapMs: getAppSetting("practice.scale.glideMaxGapMs"),
  };
}

/** Take-relative readings in ms. */
export function takeSamples(take: Take): CurveSample[] {
  const sr = Math.max(1, take.sampleRate);
  return take.pitch.map((p) => ({ tMs: (p.frame * 1000) / sr, midi: p.midi, clarity: p.clarity }));
}

/** practice.rs `merge_legato`: short slide pieces folded into the note they run into. */
export function mergeLegato(notes: readonly NoteEvent[], cfg: Pick<ScoringConfig, "legatoGlideMs" | "legatoGapMs">, sampleRate: number): NoteEvent[] {
  const frames = (ms: number) => Math.floor((ms * sampleRate) / 1000);
  const glide = frames(cfg.legatoGlideMs ?? DEFAULT_SCORING.legatoGlideMs ?? 0);
  const gap = frames(cfg.legatoGapMs ?? DEFAULT_SCORING.legatoGapMs ?? 0);
  if (glide === 0) return notes.map((n) => ({ ...n }));
  const dur = (n: NoteEvent) => Math.max(0, n.endFrame - n.startFrame);
  const join = (into: NoteEvent, piece: NoteEvent) => {
    into.startFrame = Math.min(into.startFrame, piece.startFrame);
    into.endFrame = Math.max(into.endFrame, piece.endFrame);
    const total = Math.max(1, into.frames + piece.frames);
    into.clarity = (into.clarity * into.frames + piece.clarity * piece.frames) / total;
    into.frames += piece.frames;
  };
  const out: NoteEvent[] = [];
  let pending: NoteEvent[] = [];
  const flush = () => {
    for (const p of pending) {
      const prev = out[out.length - 1];
      if (prev && Math.max(0, p.startFrame - prev.endFrame) <= gap) join(prev, { ...p, startFrame: prev.startFrame });
      else out.push({ ...p });
    }
    pending = [];
  };
  for (const n of notes) {
    const follows = (a: NoteEvent) => Math.max(0, n.startFrame - a.endFrame) <= gap;
    const last = pending[pending.length - 1];
    if (dur(n) <= glide) {
      if (last && !follows(last)) flush();
      pending.push(n);
      continue;
    }
    const held = { ...n };
    if (last && follows(last)) {
      for (const p of pending) join(held, p);
      pending = [];
    } else flush();
    out.push(held);
  }
  flush();
  return out;
}

/** practice.rs `contour_target`: a generated take's own steps + glide, else the configured source. */
export function contourTargetForTake(reference: Take, cfg: ScoringConfig): TargetContour {
  const sr = Math.max(1, reference.sampleRate);
  const ms = (f: number) => (f * 1000) / sr;
  const c = cfg.contour ?? DEFAULT_CONTOUR_SCORING;
  if (reference.target) {
    const notes: StepNote[] = reference.notes.map((n) => ({ startMs: ms(n.startFrame), endMs: ms(n.endFrame), midi: n.midi }));
    return targetFromSteps(notes, reference.target.glide, CONTOUR_HOP_MS, c.transitionWindowMs);
  }
  const notes: StepNote[] = mergeLegato(reference.notes, cfg, reference.sampleRate).map((n) => ({ startMs: ms(n.startFrame), endMs: ms(n.endFrame), midi: n.note }));
  if (c.target === "steps") return targetFromSteps(notes, DEFAULT_GLIDE, CONTOUR_HOP_MS, c.transitionWindowMs);
  return targetFromCurve(takeSamples(reference), notes, ms(reference.durationFrames), {
    hopMs: CONTOUR_HOP_MS,
    minClarity: cfg.minClarity,
    smoothMs: c.curveSmoothMs,
    centreNotes: c.target === "centredCurve",
    transitionWindowMs: c.transitionWindowMs,
  });
}

function trustedStartGrid(take: Take): TakeGrid | null {
  const g = take.grid;
  if (!g || !g.startAligned || take.timing.clock !== "mapped") return null;
  return Number.isFinite(g.beatFrames) && g.beatFrames > 0 && Number.isFinite(g.originFrame) ? g : null;
}

/** practice.rs `contour_params` (fixed time when both takes share a start-aligned grid and alignment allows it). */
export function contourParamsFor(reference: Take, attempt: Take, cfg: ScoringConfig): EvalParams {
  const c = cfg.contour ?? DEFAULT_CONTOUR_SCORING;
  const rg = trustedStartGrid(reference);
  // The engine resamples the attempt to the reference rate first; frames → ms is the same either way.
  const ag = trustedStartGrid(attempt);
  let fixed: [number, number] | null = null;
  if (rg && ag) {
    const k = reference.sampleRate / Math.max(1, attempt.sampleRate);
    const agFrames = { beat: ag.beatFrames * k, origin: ag.originFrame * k };
    const ratio = agFrames.beat / rg.beatFrames;
    fixed = [ratio, ((agFrames.origin - ratio * rg.originFrame) * 1000) / Math.max(1, reference.sampleRate)];
  }
  const useDtw = c.alignment === "dtw" || (c.alignment === "auto" && !fixed);
  return {
    ...DEFAULT_EVAL_PARAMS,
    alignment: useDtw ? "dtw" : "fixed",
    tempoRatio: useDtw ? 1 : fixed?.[0] ?? 1,
    offsetMs: useDtw ? 0 : fixed?.[1] ?? 0,
    dtwBandMs: c.dtwBandMs,
    glideWeight: c.glideWeight,
    transitionWeight: c.transitionWeight,
    minClarity: cfg.minClarity,
    minFrames: cfg.minPitchFrames,
    minCoverage: c.minCoverage,
    residualSmoothMs: c.residualSmoothMs,
    octaveInvariant: cfg.octaveInvariant,
    transposition: cfg.transposition,
  };
}

/** Evaluate an attempt in TS (for the result overlay); matches the engine's report for the same config. */
export function evaluateAttempt(reference: Take, attempt: Take, cfg: ScoringConfig) {
  const target = contourTargetForTake(reference, cfg);
  return { target, ...evaluateContour(target, takeSamples(attempt), contourParamsFor(reference, attempt, cfg)) };
}
