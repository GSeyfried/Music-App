// One status vocabulary for the whole app (docs/projects/navigation/COHESION.md).
//
//   Scores (0–100):  great / good / fair / work on it   — scoreBand()
//   Live pitch:      in tune / close / off               — pitchStatus()
//
// Colours come from the --status-* tokens in src/styles.css; thresholds come
// from the scores.band* settings and the tuner's IN_TUNE_CENTS / CLOSE_CENTS.

import { getAppSetting, useAppSetting } from "../settings/appSettings";
import { accuracy, type Accuracy } from "./tuner";

export type ScoreBand = "great" | "good" | "fair" | "work";

export interface ScoreBands {
  great: number;
  good: number;
  fair: number;
}

export const SCORE_BAND_LABEL: Record<ScoreBand, string> = {
  great: "Great",
  good: "Good",
  fair: "Fair",
  work: "Work on it",
};

/** CSS custom property carrying each band's colour. */
export const SCORE_BAND_TOKEN: Record<ScoreBand, string> = {
  great: "--status-great",
  good: "--status-good",
  fair: "--status-fair",
  work: "--status-work",
};

/** Current thresholds from settings (scores.bandGreat/Good/Fair). */
export function scoreBands(): ScoreBands {
  return {
    great: getAppSetting("scores.bandGreat"),
    good: getAppSetting("scores.bandGood"),
    fair: getAppSetting("scores.bandFair"),
  };
}

/** Same as scoreBands(), re-rendering when the settings change. */
export function useScoreBands(): ScoreBands {
  const great = useAppSetting("scores.bandGreat");
  const good = useAppSetting("scores.bandGood");
  const fair = useAppSetting("scores.bandFair");
  return { great, good, fair };
}

export function scoreBand(score: number, bands: ScoreBands = scoreBands()): ScoreBand {
  if (score >= bands.great) return "great";
  if (score >= bands.good) return "good";
  if (score >= bands.fair) return "fair";
  return "work";
}

export interface ScoreStatus {
  band: ScoreBand;
  label: string;
  /** `var(--status-…)`, ready for a style value. */
  color: string;
}

export function scoreStatus(score: number, bands: ScoreBands = scoreBands()): ScoreStatus {
  const band = scoreBand(score, bands);
  return { band, label: SCORE_BAND_LABEL[band], color: `var(${SCORE_BAND_TOKEN[band]})` };
}

export type PitchStatus = Accuracy;

export const PITCH_STATUS_LABEL: Record<PitchStatus, string> = {
  inTune: "In tune",
  close: "Close",
  off: "Off",
};

export const PITCH_STATUS_TOKEN: Record<PitchStatus, string> = {
  inTune: "--status-in-tune",
  close: "--status-close",
  off: "--status-off",
};

/** Live-pitch status from cents off the nearest note (tuner thresholds). */
export function pitchStatus(cents: number): PitchStatus {
  return accuracy(cents, getAppSetting("tuner.inTuneCents"), getAppSetting("tuner.closeCents"));
}
