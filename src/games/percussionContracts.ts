// Stable, UI-agnostic seams for the larger percussion follow-ups. These are
// intentionally small: future score/editor/calibration code can depend on the
// shapes without depending on a React game.

import type { GrooveInputMode } from "../settings/registry";
import type { DrumLane, RhythmPattern } from "./grooveLogic";

export interface PercussionScoreEvent {
  beat: number;
  durationBeats: number;
  instrumentId: string;
  lane: DrumLane;
  accent: boolean;
}

/** Temporary percussion part exchanged with a future canonical mixed-score model. */
export interface PercussionScorePart {
  schemaVersion: 1;
  id: string;
  name: string;
  meter: { beats: number; beatUnit: number };
  bpm: number;
  kitId: string;
  lengthBeats: number;
  events: readonly PercussionScoreEvent[];
}

export interface EditableGrooveDocument extends PercussionScorePart {
  bars: number;
  revision: number;
}

export interface SampleKitVoice {
  instrumentId: string;
  lane: DrumLane;
  /** Library-owned resource id; never an arbitrary filesystem path. */
  resourceId: string;
}

export interface SampleKitDefinition {
  id: string;
  name: string;
  voices: readonly SampleKitVoice[];
}

export interface CalibrationEstimate {
  inputMode: GrooveInputMode;
  offsetMs: number;
  jitterMs: number;
  sampleCount: number;
  confidence: "low" | "medium" | "high";
}

export interface CalibrationRules {
  minSamples: number;
  highConfidenceJitterMs: number;
}

/** Convert today's beat-engine pattern without coupling it to melody score types. */
export function percussionPartFromPattern(
  pattern: RhythmPattern,
  options: { id: string; meter: { beats: number; beatUnit: number }; bpm: number; kitId: string },
): PercussionScorePart {
  return {
    schemaVersion: 1,
    id: options.id,
    name: pattern.name,
    meter: options.meter,
    bpm: options.bpm,
    kitId: options.kitId,
    lengthBeats: pattern.beats,
    events: pattern.hits.map((hit) => ({
      beat: hit.beat,
      durationBeats: hit.durationBeats ?? 1,
      instrumentId: hit.lane,
      lane: hit.lane,
      accent: hit.accent ?? false,
    })),
  };
}

/**
 * Robust seed for a future calibration flow. The median resists a few bad
 * taps; median absolute deviation reports how trustworthy the estimate is.
 */
export function estimateLatency(
  inputMode: GrooveInputMode,
  signedErrorsMs: readonly number[],
  rules: CalibrationRules,
): CalibrationEstimate | null {
  const samples = signedErrorsMs.filter(Number.isFinite).sort((a, b) => a - b);
  if (samples.length < rules.minSamples) return null;
  const offsetMs = median(samples);
  const jitterMs = median(samples.map((sample) => Math.abs(sample - offsetMs)).sort((a, b) => a - b));
  const confidence = jitterMs <= rules.highConfidenceJitterMs
    ? "high"
    : jitterMs <= rules.highConfidenceJitterMs * 2 ? "medium" : "low";
  return {
    inputMode,
    offsetMs: Math.round(offsetMs),
    jitterMs: Math.round(jitterMs),
    sampleCount: samples.length,
    confidence,
  };
}

function median(sorted: readonly number[]): number {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
