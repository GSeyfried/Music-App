// GROOVE · Beat Lab (docs/projects/games/groove.md › Beat Lab): named beat types played
// along with a metronome and graded. Positions are in quarter-note beats from the bar start;
// Kick and snare form the teaching patterns. Patterns are original teaching
// figures or traditional public-domain rhythms (tresillo, clave, shuffle …).

import type { DrumLane, RhythmHit, RhythmPattern } from "./grooveLogic";
import { scoreRhythm, type RhythmScore } from "./grooveLogic";

export type BeatFamily = "Foundations" | "Subdivisions" | "Grooves" | "Syncopation" | "Other meters";

export interface BeatType {
  id: string;
  name: string;
  family: BeatFamily;
  /** One bar of the pattern. */
  bar: readonly RhythmHit[];
  /** Quarter-note beats per bar (3 for 3/4; 6/8 is 3 dotted-quarter… written as 3 beats). */
  beatsPerBar: number;
  /** Shown meter. */
  meter: string;
  /** Grid used to draw the pattern: steps per quarter-note beat (2 = eighths, 3 = triplets, 4 = sixteenths). */
  stepsPerBeat: number;
  /** Suggested starting tempo. */
  bpm: number;
  /** One sentence on what to listen for. */
  tip: string;
}

const L = (beat: number, accent = false, durationBeats?: number): RhythmHit => ({ beat, lane: "kick", ...(accent ? { accent } : {}), ...(durationBeats ? { durationBeats } : {}) });
const H = (beat: number, accent = false, durationBeats?: number): RhythmHit => ({ beat, lane: "snare", ...(accent ? { accent } : {}), ...(durationBeats ? { durationBeats } : {}) });
const range = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) }, (_, i) => from + i * step);

export const BEAT_TYPES: readonly BeatType[] = [
  { id: "pulse", name: "Steady quarters", family: "Foundations", bar: [L(0, true), L(1), L(2), L(3)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 1, bpm: 80, tip: "One hit on every click — land exactly with it." },
  { id: "halves", name: "Half notes", family: "Foundations", bar: [L(0, true, 2), L(2, false, 2)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 1, bpm: 80, tip: "Hit on 1 and 3; feel 2 and 4 pass silently." },
  { id: "rests", name: "Quarters with rests", family: "Foundations", bar: [L(0, true), L(1), L(3)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 1, bpm: 84, tip: "Beat 3 is a rest — keep counting through it." },
  { id: "backbeat", name: "Backbeat", family: "Foundations", bar: [L(0, true), H(1), L(2), H(3)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 1, bpm: 90, tip: "Low on 1 and 3, high on 2 and 4." },
  { id: "eighths", name: "Straight eighths", family: "Subdivisions", bar: range(0, 4, 0.5).map((b) => (b % 1 === 0 ? L(b, b === 0) : H(b))), beatsPerBar: 4, meter: "4/4", stepsPerBeat: 2, bpm: 80, tip: "Two even hits per click: down on the beat, up on the “and”." },
  { id: "offbeats", name: "Offbeat eighths", family: "Subdivisions", bar: [H(0.5), H(1.5), H(2.5), H(3.5)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 2, bpm: 80, tip: "Only the “ands” — exactly halfway between clicks." },
  { id: "triplets", name: "Eighth-note triplets", family: "Subdivisions", bar: range(0, 4, 1 / 3).map((b) => (Math.abs(b - Math.round(b)) < 1e-6 ? L(Math.round(b), b === 0) : H(b))), beatsPerBar: 4, meter: "4/4", stepsPerBeat: 3, bpm: 70, tip: "Three even hits per click: “tri-pl-et”." },
  { id: "sixteenths", name: "Sixteenths", family: "Subdivisions", bar: range(0, 2, 0.25).map((b) => (b % 1 === 0 ? L(b, b === 0) : H(b))).concat([L(2), L(3)]), beatsPerBar: 4, meter: "4/4", stepsPerBeat: 4, bpm: 70, tip: "Four even hits per click on beats 1–2, then quarters to recover." },
  { id: "dotted", name: "Dotted eighth + sixteenth", family: "Subdivisions", bar: [L(0, true, 0.75), H(0.75, false, 0.25), L(1, false, 0.75), H(1.75, false, 0.25), L(2, false, 0.75), H(2.75, false, 0.25), L(3, false, 0.75), H(3.75, false, 0.25)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 4, bpm: 72, tip: "Long-short: the short note sits just before the next click." },
  { id: "rock", name: "Rock beat", family: "Grooves", bar: [L(0, true), H(1), L(2), L(2.5), H(3)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 2, bpm: 96, tip: "Backbeat with an extra kick on the “and” of 3." },
  { id: "swing", name: "Swing eighths", family: "Grooves", bar: [L(0, true), H(2 / 3), L(1), H(1 + 2 / 3), L(2), H(2 + 2 / 3), L(3), H(3 + 2 / 3)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 3, bpm: 110, tip: "Long-short: the upbeat lands on the last third of each beat." },
  { id: "shuffle", name: "Shuffle", family: "Grooves", bar: [L(0, true), L(2 / 3), H(1), H(1 + 2 / 3), L(2), L(2 + 2 / 3), H(3), H(3 + 2 / 3)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 3, bpm: 100, tip: "Swung pairs, low on 1 and 3, high on 2 and 4." },
  { id: "bossa", name: "Bossa nova", family: "Grooves", bar: [L(0, true), H(0.75), L(1.5), H(2.5), L(3), H(3.5)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 4, bpm: 120, tip: "A gentle syncopated figure; the high drum answers off the beat." },
  { id: "charleston", name: "Charleston", family: "Syncopation", bar: [L(0, true), H(1.5)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 2, bpm: 96, tip: "Beat 1, then the “and” of 2 — leave the rest of the bar empty." },
  { id: "anticipation", name: "Anticipated beats", family: "Syncopation", bar: [L(0, true), H(1.5), H(2.5), L(3)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 2, bpm: 90, tip: "Hits arrive on the “ands” of 2 and 3, before the click." },
  { id: "tresillo", name: "Tresillo (3+3+2)", family: "Syncopation", bar: [L(0, true), L(1.5), L(3)], beatsPerBar: 4, meter: "4/4", stepsPerBeat: 2, bpm: 96, tip: "Three hits spaced 3 + 3 + 2 eighths." },
  { id: "son-clave-32", name: "Son clave 3-2", family: "Syncopation", bar: [H(0, true), H(1.5), H(3), H(5), H(6)], beatsPerBar: 8, meter: "4/4 ×2", stepsPerBeat: 2, bpm: 100, tip: "Three hits in the first bar, two in the second." },
  { id: "son-clave-23", name: "Son clave 2-3", family: "Syncopation", bar: [H(1, true), H(2), H(4), H(5.5), H(7)], beatsPerBar: 8, meter: "4/4 ×2", stepsPerBeat: 2, bpm: 100, tip: "Two hits first, then the three-side." },
  { id: "rumba-clave", name: "Rumba clave 3-2", family: "Syncopation", bar: [H(0, true), H(1.5), H(3.5), H(5), H(6)], beatsPerBar: 8, meter: "4/4 ×2", stepsPerBeat: 2, bpm: 96, tip: "Like son clave, but the third hit is delayed to the “and” of 4." },
  { id: "waltz", name: "Waltz", family: "Other meters", bar: [L(0, true), H(1), H(2)], beatsPerBar: 3, meter: "3/4", stepsPerBeat: 1, bpm: 96, tip: "Strong 1, light 2 and 3." },
  { id: "six-eight", name: "6/8 feel", family: "Other meters", bar: [L(0, true), H(0.5), H(1), L(1.5, true), H(2), H(2.5)], beatsPerBar: 3, meter: "6/8", stepsPerBeat: 2, bpm: 72, tip: "Two big beats of three eighths each: ONE-two-three FOUR-five-six." },
];

export const beatTypeById = (id: string) => BEAT_TYPES.find((b) => b.id === id) ?? BEAT_TYPES[0];

/** The whole attempt: the bar repeated `bars` times (a two-bar clave counts as one “bar” here). */
export function attemptPattern(beat: BeatType, bars: number): RhythmPattern {
  const hits: RhythmHit[] = [];
  for (let b = 0; b < bars; b++) for (const hit of beat.bar) hits.push({ ...hit, beat: hit.beat + b * beat.beatsPerBar });
  return { id: `${beat.id}x${bars}`, name: beat.name, beats: beat.beatsPerBar * bars, hits };
}

export interface BeatGrade {
  score: RhythmScore;
  /** Mean signed error of matched hits (negative = early / rushing). */
  meanSignedMs: number | null;
  /** Standard deviation of matched-hit errors: lower is steadier. */
  spreadMs: number | null;
  /** Letter grade, or "" when graded without letter thresholds (Pulse Gap uses the shared score bands). */
  letter: string;
  /** One-line coaching, e.g. “You tend to rush by ~20 ms.” */
  advice: string;
}

export interface GradeThresholds {
  a: number;
  b: number;
  c: number;
  d: number;
}

export function letterFor(score: number, t: GradeThresholds): string {
  return score >= t.a ? "A" : score >= t.b ? "B" : score >= t.c ? "C" : score >= t.d ? "D" : "E";
}

/**
 * Grade a play-along attempt at the metronome's tempo. `offsetMs` is subtracted from every
 * hit (input latency compensation). Every attempt gets a grade — there is no fail state.
 */
export function gradeBeat(pattern: RhythmPattern, played: { atMs: number; lane: DrumLane }[], bpm: number, toleranceMs: number, scoreLanes: boolean, offsetMs: number, t: GradeThresholds | null): BeatGrade {
  const shifted = played.map((p) => ({ ...p, atMs: p.atMs - offsetMs }));
  const score = scoreRhythm(pattern, shifted, bpm, toleranceMs, scoreLanes);
  const errors = score.hits.filter((h) => h.errorMs !== null).map((h) => h.errorMs as number);
  const meanSignedMs = errors.length ? errors.reduce((a, b) => a + b, 0) / errors.length : null;
  const spreadMs = errors.length > 1 && meanSignedMs !== null ? Math.sqrt(errors.reduce((a, e) => a + (e - meanSignedMs) ** 2, 0) / errors.length) : null;
  let advice: string;
  if (!played.length) advice = "No hits were heard — check the input choice, then try again.";
  else if (score.missed > score.matched) advice = "Many hits were missed — try a slower tempo and count out loud.";
  else if (meanSignedMs !== null && Math.abs(meanSignedMs) >= 20) advice = `You tend to play ${meanSignedMs < 0 ? "early (rushing)" : "late (dragging)"} by about ${Math.round(Math.abs(meanSignedMs))} ms.`;
  else if (spreadMs !== null && spreadMs >= 35) advice = "On average you're on time, but hits wander — aim for the same spot every beat.";
  else if (score.extra > 0) advice = `${score.extra} extra hit${score.extra === 1 ? "" : "s"} — leave the rests empty.`;
  else if (scoreLanes && score.laneAccuracy !== null && score.laneAccuracy < 0.9) advice = "Timing is good — now check which drum each hit belongs on.";
  else advice = "Locked in. Try it faster, or move on to the next beat type.";
  return { score, meanSignedMs, spreadMs, letter: t ? letterFor(score.score, t) : "", advice };
}

/** Classify one hit for the result timeline. */
export function hitTone(errorMs: number | null, greatMs: number): "missed" | "great" | "early" | "late" {
  if (errorMs === null) return "missed";
  if (Math.abs(errorMs) <= greatMs) return "great";
  return errorMs < 0 ? "early" : "late";
}
