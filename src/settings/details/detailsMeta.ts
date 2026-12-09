// Per-setting extras for the details popover: which explainer visual it
// shows, its unit, and a long-press override (SETTING_EXPLAINERS.md 1.6).
// Kept beside the registry rather than inside each entry, so the registry
// stays one list of definitions; PENDING: fold into a registry `details`
// field once the registry consolidation lands.

import type { AppSettingId } from "../registry";

export type ExplainerId = "centsMeter" | "pitchTrace" | "holdRing" | "levelGate" | "keyboardRange" | "beatGrid" | "glideContour";

export interface DetailsMeta {
  explainer?: ExplainerId;
  /** How the explainer reads this setting (one visual serves several settings). */
  variant?: string;
  unit?: string;
  longPressMs?: number;
}

export const DETAILS_META: Partial<Record<AppSettingId, DetailsMeta>> = {
  // E1 cents meter: tolerance bands, and the mode-compare view for difficulty ladders.
  "games.difficulty": { explainer: "centsMeter", variant: "gamesCompare" },
  "practice.difficulty": { explainer: "centsMeter", variant: "practiceCompare" },
  "tuning.referenceA4": { explainer: "centsMeter", variant: "referenceA4", unit: "Hz" },
  "games.voiceStartToleranceCents": { explainer: "centsMeter", variant: "band", unit: "¢" },
  "practice.startNote.centerToleranceCents": { explainer: "centsMeter", variant: "band", unit: "¢" },
  "voice.rangeFinder.wobbleLimitCents": { explainer: "centsMeter", variant: "stability", unit: "¢" },
  "explainers.voice.vibratoCents": { explainer: "pitchTrace", unit: "¢" },
  "explainers.voice.driftCents": { explainer: "pitchTrace", unit: "¢" },
  "explainers.voice.jitterCents": { explainer: "pitchTrace", unit: "¢" },
  "explainers.voice.vibratoHz": { explainer: "pitchTrace", unit: "Hz" },
  "explainers.voice.settleMs": { explainer: "pitchTrace", unit: "ms" },
  // E2 pitch trace: raw vs smoothed.
  "games.pitchSmoothingMs": { explainer: "pitchTrace", variant: "smoothing", unit: "ms" },
  // E3 hold ring.
  "games.voiceStartHoldMs": { explainer: "holdRing", variant: "voiceStart", unit: "ms" },
  "voice.rangeFinder.holdMs": { explainer: "holdRing", variant: "rangeFinder", unit: "ms" },
  "practice.startNote.holdMs": { explainer: "holdRing", variant: "startNote", unit: "ms" },
  // E6 level meter / threshold bar.
  "groove.micMinLevelDb": { explainer: "levelGate", variant: "level", unit: "dB" },
  "groove.micMinRiseDb": { explainer: "levelGate", variant: "rise", unit: "dB" },
  "scores.bandGreat": { explainer: "levelGate", variant: "scoreBands" },
  "scores.bandGood": { explainer: "levelGate", variant: "scoreBands" },
  "scores.bandFair": { explainer: "levelGate", variant: "scoreBands" },
  // E8 range on a keyboard.
  "games.rangeLowMidi": { explainer: "keyboardRange", variant: "games" },
  "games.rangeHighMidi": { explainer: "keyboardRange", variant: "games" },
  "games.viewportSemitones": { explainer: "keyboardRange", variant: "games", unit: "semitones" },
  "practice.theory.rangeLowMidi": { explainer: "keyboardRange", variant: "theory" },
  "practice.theory.rangeHighMidi": { explainer: "keyboardRange", variant: "theory" },
  "practice.theory.keyboard.lowMidi": { explainer: "keyboardRange", variant: "theoryKeys" },
  "practice.theory.keyboard.highMidi": { explainer: "keyboardRange", variant: "theoryKeys" },
  "voice.rangeLowMidi": { explainer: "keyboardRange", variant: "voice" },
  "voice.rangeHighMidi": { explainer: "keyboardRange", variant: "voice" },
  // E12 glide contour: target curve, demo voice, residual.
  "practice.scale.glideCurve": { explainer: "glideContour" },
  "practice.scale.glideLengthMode": { explainer: "glideContour" },
  "practice.scale.glideMs": { explainer: "glideContour", unit: "ms" },
  "practice.scale.glideFraction": { explainer: "glideContour" },
  "practice.scale.glideRadius": { explainer: "glideContour" },
  "practice.scale.glidePlacement": { explainer: "glideContour" },
  "practice.scoring.transitionWindowMs": { explainer: "glideContour", unit: "ms" },
  "practice.scoring.transitionWeight": { explainer: "glideContour" },
  "practice.scoring.glideWeight": { explainer: "glideContour" },
  "practice.scoring.residualSmoothMs": { explainer: "glideContour", unit: "ms" },
  // E5 beat grid.
  "groove.timingToleranceMs": { explainer: "beatGrid", variant: "tolerance", unit: "ms" },
  "groove.latencyOffsetMs": { explainer: "beatGrid", variant: "latency", unit: "ms" },
  "explainers.hits.jitterMs": { explainer: "beatGrid", variant: "tolerance", unit: "ms" },
  "explainers.hits.biasMs": { explainer: "beatGrid", variant: "tolerance", unit: "ms" },
  "explainers.hits.latencyMs": { explainer: "beatGrid", variant: "latency", unit: "ms" },
  // Units only.
  "settings.details.longPressMs": { unit: "ms" },
};

export const detailsMeta = (id: string): DetailsMeta => DETAILS_META[id as AppSettingId] ?? {};
