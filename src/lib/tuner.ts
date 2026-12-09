// Tuner display logic, kept pure so it can be tested without a DOM.
//
// Honesty rules (decision D-018):
//   - Show a note only when `hz !== null`. Otherwise show why, dimmed.
//   - Never hold the last pitched value: an unpitched or stale frame clears it.
//   - Cents are meaningful to about ±2, so they are whole numbers.

import type { PitchFrame, Unpitched } from "../engine/protocol";
import { describeUnpitched } from "../engine/messages";

/**
 * The app's one note-name table (pitch class 0 = C). Common spelling: sharps
 * for C♯/F♯, flats for E♭/A♭/B♭. Everything that names notes imports from
 * here; Theory's trainer relies on these exact spellings.
 */
export const NOTE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"] as const;
/** All-sharp spelling (note-colour swatches, sheet-music note names). */
export const SHARP_NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"] as const;
export type NoteSpelling = "common" | "sharp";

const NAMES = NOTE_NAMES;

/** Name of a pitch class (any integer; wrapped to 0–11). */
export function pitchClassName(pc: number, spelling: NoteSpelling = "common"): string {
  const table = spelling === "sharp" ? SHARP_NOTE_NAMES : NOTE_NAMES;
  return table[((Math.round(pc) % 12) + 12) % 12];
}

// Display thresholds. These are the defaults of registry settings
// (`pitch.staleMs`, `tuner.minClarity`, `tuner.inTuneCents`,
// `tuner.closeCents`); callers pass the current values. This module cannot
// read settings itself (registry -> noteColors -> tuner would be a cycle).

/** A frame older than this is treated as "no data" rather than shown. */
export const STALE_MS = 250;
/** Below this clarity the reading is shown as "probable" (dimmed). */
export const CONFIDENT_CLARITY = 0.9;
export const IN_TUNE_CENTS = 5;
export const CLOSE_CENTS = 15;
/** Stability label bands (std dev, cents): Very steady / Steady / Wavering; above is Unsteady. */
export const STABILITY_LABEL_CENTS = [4, 10, 25] as const;

export interface TunerThresholds {
  staleMs: number;
  confidentClarity: number;
  inTuneCents: number;
  closeCents: number;
}

export const DEFAULT_TUNER_THRESHOLDS: TunerThresholds = {
  staleMs: STALE_MS,
  confidentClarity: CONFIDENT_CLARITY,
  inTuneCents: IN_TUNE_CENTS,
  closeCents: CLOSE_CENTS,
};

export function noteParts(midi: number): { name: string; octave: number } {
  const n = Math.round(midi);
  return { name: NAMES[((n % 12) + 12) % 12], octave: Math.floor(n / 12) - 1 };
}

export function noteLabel(midi: number): string {
  const { name, octave } = noteParts(midi);
  return `${name}${octave}`;
}

/** Whole cents with an explicit sign: "+12", "−7", "0". Uses a true minus sign. */
export function formatCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined || !Number.isFinite(cents)) return "—";
  const r = Math.round(cents);
  if (r === 0) return "0";
  return r > 0 ? `+${r}` : `−${Math.abs(r)}`;
}

export function formatHz(hz: number | null | undefined): string {
  if (hz === null || hz === undefined || !Number.isFinite(hz)) return "— Hz";
  return hz >= 100 ? `${hz.toFixed(0)} Hz` : `${hz.toFixed(1)} Hz`;
}

export type Accuracy = "inTune" | "close" | "off";

export function accuracy(cents: number, inTuneCents = IN_TUNE_CENTS, closeCents = CLOSE_CENTS): Accuracy {
  const a = Math.abs(Math.round(cents));
  return a <= inTuneCents ? "inTune" : a <= closeCents ? "close" : "off";
}

export type StabilityLabel = "Very steady" | "Steady" | "Wavering" | "Unsteady" | "—";

export function stabilityLabel(stabilityCents: number | null | undefined): StabilityLabel {
  if (stabilityCents === null || stabilityCents === undefined || !Number.isFinite(stabilityCents)) return "—";
  const [very, steady, wavering] = STABILITY_LABEL_CENTS;
  if (stabilityCents <= very) return "Very steady";
  if (stabilityCents <= steady) return "Steady";
  if (stabilityCents <= wavering) return "Wavering";
  return "Unsteady";
}

export type TunerDisplay =
  | { kind: "off"; label: string }
  | { kind: "unpitched"; reason: Unpitched | null; label: string; clarity: number }
  | {
      kind: "pitched";
      name: string;
      octave: number;
      /** Rounded to whole cents, clamped to [-50, 49]. */
      cents: number;
      centsText: string;
      hzText: string;
      clarity: number;
      confident: boolean;
      accuracy: Accuracy;
      stabilityCents: number | null;
      stability: StabilityLabel;
    };

export interface TunerInputs {
  /** Is the analysis worker running (EngineStatus.analysis)? */
  analysis: boolean;
  frame: PitchFrame | null;
  /** Milliseconds since `frame` arrived. */
  ageMs: number;
  /** Current threshold settings; defaults when omitted (tests). */
  thresholds?: TunerThresholds;
}

export function tunerDisplay({ analysis, frame, ageMs, thresholds: t = DEFAULT_TUNER_THRESHOLDS }: TunerInputs): TunerDisplay {
  if (!analysis) return { kind: "off", label: "Tuner off" };
  if (!frame || ageMs > t.staleMs) return { kind: "unpitched", reason: null, label: "Listening…", clarity: 0 };
  if (frame.hz === null || frame.note === null) {
    return { kind: "unpitched", reason: frame.unpitched, label: describeUnpitched(frame.unpitched), clarity: frame.clarity };
  }
  const { name, octave } = noteParts(frame.note.note);
  const cents = Math.max(-50, Math.min(49, Math.round(frame.note.cents)));
  return {
    kind: "pitched",
    name,
    octave,
    cents,
    centsText: formatCents(cents),
    hzText: formatHz(frame.hz),
    clarity: frame.clarity,
    confident: frame.clarity >= t.confidentClarity,
    accuracy: accuracy(cents, t.inTuneCents, t.closeCents),
    stabilityCents: frame.stabilityCents,
    stability: stabilityLabel(frame.stabilityCents),
  };
}

/** Needle angle in degrees for the cents arc: −range¢ → −sweep°, +range¢ → +sweep° (default ±50¢ → ±60°). */
export function centsToAngle(cents: number, sweep = 60, range = 50): number {
  return (Math.max(-range, Math.min(range, cents)) / range) * sweep;
}
