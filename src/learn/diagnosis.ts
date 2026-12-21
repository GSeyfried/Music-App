export type Hand = "left" | "right";

/** One expected note of the pass and what happened to it. Times are in song seconds at 100% tempo. */
export interface NoteAttempt {
  midi: number;
  hand: Hand;
  expectedStart: number;
  expectedDuration: number;
  measure: number;
  measureLabel: string;
  beatValue: number;
  chordId: number;
  result: "hit" | "missed";
  playedStart?: number;
  playedDuration?: number;
  velocity?: number;
}

export interface ExtraNote {
  midi: number;
  time: number;
  measure: number;
  measureLabel: string;
  nearestExpectedMidi?: number;
  hand?: Hand;
}

export interface PassInput {
  attempts: NoteAttempt[];
  extras: ExtraNote[];
  rate: number;
  qpm: number;
  mode: "wait" | "play";
  hands: "left" | "right" | "both";
}

export type FindingKind =
  | "wrongNotes" | "missedNotes" | "rushing" | "dragging" | "unevenSubdivision"
  | "chordIncomplete" | "chordSpread" | "handsNotTogether" | "heldTooLong" | "releasedEarly"
  | "dynamicsUneven" | "allGood";

export interface Finding {
  kind: FindingKind;
  severity: number;
  measures: number[];
  hand?: Hand;
  message: string;
}

export interface Suggestion {
  rate?: number;
  focus?: { first: number; last: number };
  hand?: Hand;
  message: string;
}

export interface Diagnosis {
  noteAccuracy: number;
  timingAccuracy: number | null;
  findings: Finding[];
  suggestion: Suggestion;
  summary: string;
}

/** All thresholds are real-time milliseconds unless their name says otherwise. */
export interface DiagnosisOptions {
  biasMinNotes: number;
  biasMs: number;
  timingWindowMs: number;
  subdivisionMinNotes: number;
  subdivisionCv: number;
  subdivisionAlternationRatio: number;
  chordSpreadMs: number;
  handsTogetherMs: number;
  durationMinSeconds: number;
  heldTooLongRatio: number;
  releasedEarlyRatio: number;
  durationSeverityCap: number;
  dynamicsMinNotes: number;
  dynamicsCv: number;
  maxFindings: number;
  rateStep: number;
  rateFloor: number;
  allGoodNoteAccuracy: number;
  allGoodTimingAccuracy: number;
}

export const DIAGNOSIS_DEFAULTS: DiagnosisOptions = {
  biasMinNotes: 3,
  biasMs: 60,
  timingWindowMs: 80,
  subdivisionMinNotes: 4,
  subdivisionCv: 0.16,
  subdivisionAlternationRatio: 0.18,
  chordSpreadMs: 50,
  handsTogetherMs: 60,
  durationMinSeconds: 0.2,
  heldTooLongRatio: 1.5,
  releasedEarlyRatio: 0.5,
  durationSeverityCap: 0.3,
  dynamicsMinNotes: 4,
  dynamicsCv: 0.35,
  maxFindings: 6,
  rateStep: 0.1,
  rateFloor: 0.3,
  allGoodNoteAccuracy: 90,
  allGoodTimingAccuracy: 90,
};

type Hit = NoteAttempt & { playedStart: number };

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? (sorted[middle] ?? 0) : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};
const mean = (values: number[]) => values.reduce((total, value) => total + value, 0) / values.length;
const coefficientOfVariation = (values: number[]) => {
  const average = mean(values);
  if (!average) return 0;
  return Math.sqrt(mean(values.map((value) => (value - average) ** 2))) / Math.abs(average);
};
const realMs = (songSeconds: number, rate: number) => songSeconds / Math.max(rate, Number.EPSILON) * 1000;
const roundedMs = (ms: number) => Math.round(ms / 10) * 10;
const percent = (ratio: number) => Math.round(Math.max(0, Math.min(1, ratio)) * 100);
const handName = (hand: Hand) => `${hand}-hand`;
const sortedMeasures = (measures: number[]) => [...new Set(measures)].sort((a, b) => a - b);

function measureText(measures: number[], attempts: NoteAttempt[], extras: ExtraNote[] = []) {
  const sorted = sortedMeasures(measures);
  const label = (measure: number) => attempts.find((attempt) => attempt.measure === measure)?.measureLabel ?? extras.find((extra) => extra.measure === measure)?.measureLabel ?? String(measure + 1);
  if (sorted.length === 1) return `measure ${label(sorted[0] ?? 0)}`;
  return `measures ${label(sorted[0] ?? 0)}–${label(sorted[sorted.length - 1] ?? 0)}`;
}

function contiguousGroups<T extends { measure: number }>(items: T[]) {
  const sorted = [...items].sort((a, b) => a.measure - b.measure);
  const groups: T[][] = [];
  for (const item of sorted) {
    const group = groups[groups.length - 1];
    if (group && item.measure <= (group[group.length - 1]?.measure ?? -Infinity) + 1) group.push(item);
    else groups.push([item]);
  }
  return groups;
}

function addGrouped<T extends { measure: number; hand?: Hand }>(findings: Finding[], items: T[], kind: FindingKind, severity: number, message: (group: T[], measures: number[], hand?: Hand) => string) {
  for (const hand of ["left", "right"] as const) {
    const withHand = items.filter((item) => item.hand === hand);
    for (const group of contiguousGroups(withHand)) {
      const measures = sortedMeasures(group.map((item) => item.measure));
      findings.push({ kind, severity, measures, hand, message: message(group, measures, hand) });
    }
  }
  const withoutHand = items.filter((item) => !item.hand);
  for (const group of contiguousGroups(withoutHand)) {
    const measures = sortedMeasures(group.map((item) => item.measure));
    findings.push({ kind, severity, measures, message: message(group, measures, undefined) });
  }
}

const subdivisionName = (beatValue: number) => {
  if (Math.abs(beatValue - 1 / 3) < 0.001) return "triplets";
  if (beatValue <= 0.25) return "sixteenth notes";
  return "eighth notes";
};

function focusFor(measures: number[]) {
  const first = Math.min(...measures);
  return { first, last: Math.min(first + 3, Math.max(...measures)) };
}

export function diagnose(input: PassInput, options: Partial<DiagnosisOptions> = {}): Diagnosis {
  const cfg = { ...DIAGNOSIS_DEFAULTS, ...options };
  const hits = input.attempts.filter((attempt): attempt is Hit => attempt.result === "hit" && typeof attempt.playedStart === "number");
  const misses = input.attempts.filter((attempt) => attempt.result === "missed");
  const wrong = input.extras.filter((extra) => extra.nearestExpectedMidi !== undefined);
  const wrongPenalty = wrong.length;
  const noteAccuracy = input.attempts.length ? percent((hits.length - wrongPenalty) / input.attempts.length) : 100;
  const findings: Finding[] = [];

  addGrouped(findings, misses, "missedNotes", 0.55, (group, measures, hand) => `${measureText(measures, input.attempts)}: ${group.length} ${hand ? `${handName(hand)} ` : ""}note${group.length === 1 ? " was" : "s were"} missed. Slow that spot down and aim for the next onset.`);
  addGrouped(findings, wrong, "wrongNotes", 0.65, (group, measures, hand) => `${measureText(measures, input.attempts, input.extras)}: ${group.length} ${hand ? `${handName(hand)} ` : ""}wrong key${group.length === 1 ? " was" : "s were"} played. Check the shape before trying it again.`);

  const chordGroups = new Map<string, NoteAttempt[]>();
  for (const attempt of input.attempts) {
    const key = `${attempt.hand}:${attempt.chordId}`;
    chordGroups.set(key, [...(chordGroups.get(key) ?? []), attempt]);
  }
  for (const chord of chordGroups.values()) {
    const chordHits = chord.filter((attempt): attempt is Hit => attempt.result === "hit" && typeof attempt.playedStart === "number");
    if (chordHits.length && chordHits.length < chord.length) {
      const measures = sortedMeasures(chord.map((attempt) => attempt.measure));
      findings.push({ kind: "chordIncomplete", severity: 0.6, measures, hand: chord[0]?.hand, message: `${measureText(measures, input.attempts)}: the ${handName(chord[0]?.hand ?? "right")} chord was incomplete. Land its notes together.` });
    }
    if (chordHits.length > 1) {
      const spread = realMs(Math.max(...chordHits.map((attempt) => attempt.playedStart)) - Math.min(...chordHits.map((attempt) => attempt.playedStart)), input.rate);
      if (spread > cfg.chordSpreadMs) {
        const measures = sortedMeasures(chord.map((attempt) => attempt.measure));
        findings.push({ kind: "chordSpread", severity: Math.min(0.75, spread / 200), measures, hand: chord[0]?.hand, message: `${measureText(measures, input.attempts)}: the ${handName(chord[0]?.hand ?? "right")} chord spread over ${roundedMs(spread)} ms. Try placing it as one shape.` });
      }
    }
  }

  for (const hand of ["left", "right"] as const) {
    const durationAttempts = hits.filter((attempt) => attempt.hand === hand && attempt.expectedDuration >= cfg.durationMinSeconds && typeof attempt.playedDuration === "number");
    for (const [kind, predicate, wording] of [
      ["heldTooLong", (ratio: number) => ratio > cfg.heldTooLongRatio, "held a little long — fine for now"],
      ["releasedEarly", (ratio: number) => ratio < cfg.releasedEarlyRatio, "released a little early — fine for now"],
    ] as const) {
      const affected = durationAttempts.filter((attempt) => predicate((attempt.playedDuration ?? 0) / attempt.expectedDuration));
      for (const group of contiguousGroups(affected)) {
        const measures = sortedMeasures(group.map((attempt) => attempt.measure));
        findings.push({ kind, severity: Math.min(cfg.durationSeverityCap, 0.1 + group.length * 0.05), measures, hand, message: `${measureText(measures, input.attempts)}: ${handName(hand)} notes were ${wording}.` });
      }
    }
  }

  let timingAccuracy: number | null = null;
  if (input.mode === "play") {
    const absoluteOffsets = hits.map((attempt) => Math.abs(realMs(attempt.playedStart - attempt.expectedStart, input.rate)));
    timingAccuracy = hits.length ? percent(1 - mean(absoluteOffsets.map((offset) => Math.min(1, offset / cfg.timingWindowMs)))) : 0;
    for (const hand of ["left", "right"] as const) {
      const handHits = hits.filter((attempt) => attempt.hand === hand);
      if (handHits.length >= cfg.biasMinNotes) {
        const offset = median(handHits.map((attempt) => realMs(attempt.playedStart - attempt.expectedStart, input.rate)));
        if (Math.abs(offset) >= cfg.biasMs) {
          const measures = sortedMeasures(handHits.map((attempt) => attempt.measure));
          const kind = offset < 0 ? "rushing" : "dragging";
          findings.push({ kind, severity: Math.min(0.9, Math.abs(offset) / 180), measures, hand, message: `${measureText(measures, input.attempts)}: your ${handName(hand)} was consistently ${offset < 0 ? "early" : "late"} by about ${roundedMs(Math.abs(offset))} ms. ${offset < 0 ? "Let the beat arrive first." : "Keep moving toward the beat."}` });
        }
      }

      const onsets = [...new Map(hits.filter((attempt) => attempt.hand === hand).sort((a, b) => a.expectedStart - b.expectedStart).map((attempt) => [`${attempt.expectedStart}:${attempt.chordId}`, attempt])).values()];
      let run: Hit[] = [];
      const testRun = (candidate: Hit[]) => {
        if (candidate.length < cfg.subdivisionMinNotes) return;
        const ratios = candidate.slice(1).map((note, index) => (note.playedStart - (candidate[index]?.playedStart ?? 0)) / (note.expectedStart - (candidate[index]?.expectedStart ?? 0)));
        const deviations = ratios.map((ratio) => ratio - 1);
        const alternating = deviations.length >= 3 && deviations.every((value, index) => index === 0 || Math.sign(value) !== Math.sign(deviations[index - 1] ?? 0)) && mean(deviations.map(Math.abs)) >= cfg.subdivisionAlternationRatio;
        if (coefficientOfVariation(ratios) >= cfg.subdivisionCv || alternating) {
          const measures = sortedMeasures(candidate.map((attempt) => attempt.measure));
          findings.push({ kind: "unevenSubdivision", severity: 0.7, measures, hand, message: `${measureText(measures, input.attempts)}: your ${handName(hand)} ${subdivisionName(candidate[0]?.beatValue ?? 0.5)} were uneven. Try them evenly with the beat.` });
        }
      };
      for (const onset of onsets) {
        const previous = run[run.length - 1];
        if (previous && (onset.beatValue !== previous.beatValue || onset.beatValue > 0.5 || onset.expectedStart <= previous.expectedStart)) {
          testRun(run);
          run = [];
        }
        if (onset.beatValue <= 0.5) run.push(onset);
      }
      testRun(run);
    }

    const paired = new Map<number, { left?: Hit; right?: Hit }>();
    for (const hit of hits) {
      const pair = paired.get(hit.expectedStart) ?? {};
      pair[hit.hand] = hit;
      paired.set(hit.expectedStart, pair);
    }
    const together = [...paired.values()].filter((pair): pair is { left: Hit; right: Hit } => !!pair.left && !!pair.right);
    if (together.length) {
      const differences = together.map((pair) => Math.abs(realMs(pair.right.playedStart - pair.left.playedStart, input.rate)));
      if (median(differences) > cfg.handsTogetherMs) {
        const measures = sortedMeasures(together.flatMap((pair) => [pair.left.measure, pair.right.measure]));
        findings.push({ kind: "handsNotTogether", severity: Math.min(0.8, median(differences) / 180), measures, message: `${measureText(measures, input.attempts)}: your hands landed about ${roundedMs(median(differences))} ms apart. Practice the two hands as one arrival.` });
      }
    }

    for (const hand of ["left", "right"] as const) {
      const velocities = hits.filter((attempt) => attempt.hand === hand && typeof attempt.velocity === "number").map((attempt) => attempt.velocity ?? 0);
      if (velocities.length >= cfg.dynamicsMinNotes && coefficientOfVariation(velocities) > cfg.dynamicsCv) {
        const measures = sortedMeasures(hits.filter((attempt) => attempt.hand === hand && typeof attempt.velocity === "number").map((attempt) => attempt.measure));
        findings.push({ kind: "dynamicsUneven", severity: 0.25, measures, hand, message: `${measureText(measures, input.attempts)}: ${handName(hand)} volume varied quite a bit. Aim for an even touch.` });
      }
    }
  }

  const allGood = noteAccuracy >= cfg.allGoodNoteAccuracy && (timingAccuracy === null || timingAccuracy >= cfg.allGoodTimingAccuracy) && findings.every((finding) => finding.kind === "heldTooLong" || finding.kind === "releasedEarly" || finding.kind === "dynamicsUneven");
  if (allGood) findings.push({ kind: "allGood", severity: 0, measures: [], message: "Great work — the notes and timing were secure." });
  findings.sort((a, b) => b.severity - a.severity || a.measures[0] - b.measures[0]);
  const shown = findings.slice(0, cfg.maxFindings);
  const worst = findings.find((finding) => finding.kind !== "allGood") ?? findings[0];
  const handScores = (["left", "right"] as const).map((hand) => ({ hand, attempts: input.attempts.filter((attempt) => attempt.hand === hand), hits: hits.filter((attempt) => attempt.hand === hand) }));
  const weaker = handScores.length === 2 && handScores.every((score) => score.attempts.length) && Math.abs(handScores[0].hits.length / handScores[0].attempts.length - handScores[1].hits.length / handScores[1].attempts.length) >= 0.2 ? handScores.sort((a, b) => a.hits.length / a.attempts.length - b.hits.length / b.attempts.length)[0]?.hand : undefined;
  const needsSlower = noteAccuracy < cfg.allGoodNoteAccuracy || (timingAccuracy !== null && timingAccuracy < cfg.allGoodTimingAccuracy);
  const suggestion: Suggestion = allGood
    ? { rate: Math.min(1, input.rate + cfg.rateStep), message: input.rate >= 1 ? "Keep this tempo and make it feel easy." : `Try it again at ${percent(Math.min(1, input.rate + cfg.rateStep) / 1)}%.` }
    : { rate: needsSlower ? Math.max(cfg.rateFloor, input.rate - cfg.rateStep) : undefined, focus: worst?.measures.length ? focusFor(worst.measures) : undefined, hand: weaker ?? worst?.hand, message: `${worst?.measures.length ? `Loop ${measureText(worst.measures, input.attempts)} and ` : ""}${needsSlower ? `try again at ${percent(Math.max(cfg.rateFloor, input.rate - cfg.rateStep))}%.` : "repeat it slowly and evenly."}` };
  return { noteAccuracy, timingAccuracy, findings: shown, suggestion, summary: allGood ? "Strong pass — ready to move on." : (shown[0]?.message ?? "Keep practicing this passage.") };
}
