// Per-setting extras for the details popover: which explainer visual it
// shows, its unit, and a long-press override (SETTING_EXPLAINERS.md 1.6).
// Kept beside the registry rather than inside each entry, so the registry
// stays one list of definitions; PENDING: fold into a registry `details`
// field once the registry consolidation lands.

import type { AppSettingId } from "../registry";

export type ExplainerId =
  | "centsMeter"
  | "pitchTrace"
  | "holdRing"
  | "levelGate"
  | "keyboardRange"
  | "beatGrid"
  | "glideContour"
  | "metronome"
  | "colorPreview"
  | "staffPreview"
  | "paceStrip";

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
  // E4 metronome: pulse + click, count-in, silent bars, note length and spacing.
  "groove.beatLab.metronome": { explainer: "metronome", variant: "beatLab" },
  "groove.beatLab.bars": { explainer: "metronome", variant: "beatLab" },
  "groove.beatLab.bpm": { explainer: "metronome", variant: "beatLab", unit: "BPM" },
  "groove.bpm": { explainer: "metronome", unit: "BPM" },
  "groove.pulse.bpm": { explainer: "metronome", variant: "pulse", unit: "BPM" },
  "groove.pulse.silentBars": { explainer: "metronome", variant: "pulse" },
  "looper.trackDefaults.countInBars": { explainer: "metronome", variant: "countIn" },
  "score.metronome": { explainer: "metronome", variant: "score" },
  "score.tempoPercent": { explainer: "metronome", variant: "score", unit: "%" },
  "practice.scale.noteBeats": { explainer: "metronome", variant: "scale" },
  "practice.scale.defaultBpm": { explainer: "metronome", variant: "scale", unit: "BPM" },
  "practice.scale.noteGate": { explainer: "metronome", variant: "scale" },
  "practice.theory.melodicStepMs": { explainer: "metronome", variant: "theory", unit: "ms" },
  "practice.theory.keyPreviewMs": { explainer: "metronome", variant: "theory", unit: "ms" },
  // E9 note colours and accuracy.
  "notes.accuracyEncoding": { explainer: "colorPreview", variant: "encoding" },
  "notes.colorMap": { explainer: "colorPreview", variant: "palette" },
  "theme.pitchReactive": { explainer: "colorPreview", variant: "reactive" },
  "theme.pitchReactiveStrength": { explainer: "colorPreview", variant: "reactive" },
  "keyboard.colors.whiteKey": { explainer: "colorPreview", variant: "keys" },
  "keyboard.colors.blackKey": { explainer: "colorPreview", variant: "keys" },
  "keyboard.colors.pressed": { explainer: "colorPreview", variant: "keys" },
  "keyboard.colors.target": { explainer: "colorPreview", variant: "keys" },
  "keyboard.colors.correct": { explainer: "colorPreview", variant: "keys" },
  "keyboard.colors.wrong": { explainer: "colorPreview", variant: "keys" },
  "keyboard.colors.border": { explainer: "colorPreview", variant: "keys" },
  "keyboard.colors.whiteLabel": { explainer: "colorPreview", variant: "keys" },
  "keyboard.colors.blackLabel": { explainer: "colorPreview", variant: "keys" },
  "keyboard.colors.activeLabel": { explainer: "colorPreview", variant: "keys" },
  "keyboard.colors.background": { explainer: "colorPreview", variant: "keys" },
  "practice.theory.keyboardNoteColors": { explainer: "colorPreview", variant: "keyNoteColors" },
  "score.keyboardNoteColors": { explainer: "colorPreview", variant: "keyNoteColors" },
  // E10 staff preview (the shared Staff over notation/stave.ts).
  "notation.minNote": { explainer: "staffPreview" },
  "notation.minRest": { explainer: "staffPreview" },
  "notation.gridSubdivision": { explainer: "staffPreview" },
  "notation.clef": { explainer: "staffPreview" },
  "notation.keySignature": { explainer: "staffPreview" },
  "notation.meter": { explainer: "staffPreview" },
  "notation.scale": { explainer: "staffPreview" },
  "notation.colorNotes": { explainer: "staffPreview" },
  // E11 tempo and spacing strip.
  "games.speed": { explainer: "paceStrip" },
  "games.courseSpeedFactor": { explainer: "paceStrip", unit: "×" },
  "games.coursePacing": { explainer: "paceStrip" },
  "games.restEveryNotes": { explainer: "paceStrip" },
  "games.restBeats": { explainer: "paceStrip" },
  "pitchCatcher.fallSeconds": { explainer: "paceStrip", unit: "s" },
  // Units only.
  "settings.details.longPressMs": { unit: "ms" },
};

export const detailsMeta = (id: string): DetailsMeta => DETAILS_META[id as AppSettingId] ?? {};
