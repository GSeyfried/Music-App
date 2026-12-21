// After every pass: how did it go, why, and what to do next. Rules a teacher
// would use, all thresholds in the settings registry (learn.coach.*):
//   - many wrong notes (≥ wrongRateSlower %)        → slower
//   - chord / hand-position changes landing late
//     (mean ≥ changeSlowMs)                         → slower, loop the slowest change
//   - timing loose (< timingOk %) in Play mode      → slower, with the click
//   - very rough (< roughAccuracy %)                → much slower, Wait for me
//   - clean and below full tempo                    → faster
//   - clean in Wait for me                          → try Play (keep time)
//   - clean at full tempo                           → next step, or a new key
//   - otherwise                                     → once more, same tempo
// Pure: the page applies the chosen action.

import type { Diagnosis } from "../diagnosis";
import type { PassSummary } from "../judge";
import type { LearnMode } from "../learnStore";

export interface CoachThresholds {
  wrongRateSlower: number;
  changeSlowMs: number;
  timingOk: number;
  roughAccuracy: number;
  greatAccuracy: number;
  slowerStep: number;
  fasterStep: number;
  minTempo: number;
  maxTempo: number;
}

export type CoachAction =
  | { kind: "tempo"; tempo: number; label: string }
  | { kind: "focus"; first: number; last: number; label: string }
  | { kind: "mode"; mode: LearnMode; label: string }
  | { kind: "again"; label: string }
  | { kind: "next"; label: string }
  | { kind: "newKey"; label: string };

export type CoachGrade = "great" | "good" | "fine" | "rough";

export interface CoachVerdict {
  grade: CoachGrade;
  headline: string;
  /** What the pass showed, in plain words. */
  reasons: string[];
  /** Recommended first. */
  actions: CoachAction[];
}

const HEADLINE: Record<CoachGrade, string> = {
  great: "You nailed it.",
  good: "Good: nearly clean.",
  fine: "Getting there.",
  rough: "That one was rough. Let's slow it down.",
};

export function coachVerdict(
  pass: PassSummary,
  ctx: { tempo: number; mode: LearnMode; diagnosis?: Diagnosis | null; free?: boolean; hasNext: boolean },
  t: CoachThresholds,
): CoachVerdict {
  const slower = (step: number) => Math.max(t.minTempo, Math.round((ctx.tempo - step) / 5) * 5);
  const faster = Math.min(t.maxTempo, Math.round((ctx.tempo + t.fasterStep) / 5) * 5);
  if (ctx.free) {
    return { grade: "great", headline: "Nice playing.", reasons: [], actions: [...(ctx.hasNext ? [{ kind: "next" as const, label: "Next step" }] : []), { kind: "again", label: "Keep exploring" }] };
  }
  const attempts = Math.max(1, pass.hits + pass.missed);
  const wrongRate = Math.round((100 * pass.wrong) / attempts);
  const reasons: string[] = [];
  const actions: CoachAction[] = [];
  const focus = ctx.diagnosis?.suggestion.focus;
  const changes = pass.changes;
  const lateChanges = !!changes && changes.count > 0 && changes.meanMs >= t.changeSlowMs;
  const looseTiming = ctx.mode === "play" && pass.timingAccuracy !== null && pass.timingAccuracy < t.timingOk;

  let grade: CoachGrade;
  if (pass.noteAccuracy < t.roughAccuracy) grade = "rough";
  else if (wrongRate >= t.wrongRateSlower || lateChanges || looseTiming) grade = "fine";
  else if (pass.noteAccuracy >= t.greatAccuracy) grade = "great";
  else grade = "good";

  if (pass.missed) reasons.push(`${pass.missed} note${pass.missed > 1 ? "s" : ""} missed.`);
  if (wrongRate >= t.wrongRateSlower) reasons.push(`Wrong keys on ${wrongRate}% of notes.`);
  if (lateChanges) reasons.push(`Chord changes land about ${(changes!.meanMs / 1000).toFixed(2)} s late (slowest in measure ${changes!.slowestMeasure + 1}). Look ahead to the next shape.`);
  if (looseTiming) reasons.push(`Timing ${pass.timingAccuracy}% in time.`);

  if (grade === "rough") {
    if (ctx.tempo > t.minTempo) actions.push({ kind: "tempo", tempo: slower(t.slowerStep * 2), label: `Much slower (${slower(t.slowerStep * 2)}%)` });
    if (ctx.mode !== "wait") actions.push({ kind: "mode", mode: "wait", label: "Wait for me (no clock)" });
    if (focus) actions.push({ kind: "focus", first: focus.first, last: focus.last, label: `Loop measures ${focus.first + 1}–${focus.last + 1}` });
  } else if (grade === "fine") {
    if (ctx.tempo > t.minTempo) actions.push({ kind: "tempo", tempo: slower(t.slowerStep), label: `Slower (${slower(t.slowerStep)}%)` });
    if (lateChanges) actions.push({ kind: "focus", first: Math.max(0, changes!.slowestMeasure - 1), last: changes!.slowestMeasure, label: `Loop the change into measure ${changes!.slowestMeasure + 1}` });
    else if (focus) actions.push({ kind: "focus", first: focus.first, last: focus.last, label: `Loop measures ${focus.first + 1}–${focus.last + 1}` });
  } else if (grade === "good") {
    actions.push({ kind: "again", label: "Once more, same tempo" });
  } else {
    if (ctx.mode === "wait") actions.push({ kind: "mode", mode: "play", label: "Now in time (Play)" });
    else if (ctx.tempo < 100) actions.push({ kind: "tempo", tempo: faster, label: `Faster (${faster}%)` });
    if (ctx.hasNext) actions.push({ kind: "next", label: "Next step" });
    actions.push({ kind: "newKey", label: "Same in a new key" });
    if (ctx.mode !== "wait" && ctx.tempo >= 100 && faster > ctx.tempo) actions.push({ kind: "tempo", tempo: faster, label: `Push it (${faster}%)` });
  }
  if (!actions.some((a) => a.kind === "again")) actions.push({ kind: "again", label: "Again" });
  if (grade !== "great" && ctx.hasNext) actions.push({ kind: "next", label: "Skip ahead" });
  return { grade, headline: HEADLINE[grade], reasons, actions };
}
