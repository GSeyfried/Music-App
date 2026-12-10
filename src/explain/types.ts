// Explanations shared across the app (Theory first; practice pages and games can reuse it).
// An explanation is a document of typed blocks; each block belongs to a *mode* so the
// learner can read it the way that suits them (quick answer, step by step, visual, compare…).
// Diagram blocks are data, drawn by ExplainPanel, so any page can build them.

import type { SpelledPitch } from "../music/spelling";

export type ExplainMode = "quick" | "steps" | "visual" | "compare" | "listen" | "deep";

export const MODE_LABEL: Record<ExplainMode, string> = {
  quick: "Quick",
  steps: "Step by step",
  visual: "Visual",
  compare: "Compare",
  listen: "Listen",
  deep: "Why it works",
};

/** A key on a keyboard diagram: the right answer, what you chose, both, or just context. */
export interface KeyMark {
  midi: number;
  role: "correct" | "yours" | "both" | "context";
  label?: string;
}

export type ExplainBlock =
  | { kind: "text"; mode: ExplainMode; text: string }
  | { kind: "steps"; mode: ExplainMode; steps: string[] }
  | { kind: "rule"; mode: ExplainMode; text: string }
  | { kind: "mnemonic"; mode: ExplainMode; text: string }
  | { kind: "compare"; mode: ExplainMode; yours: { label: string; detail?: string }; correct: { label: string; detail?: string } }
  | { kind: "keyboard"; mode: ExplainMode; marks: KeyMark[]; caption?: string; low?: number; high?: number }
  | { kind: "staff"; mode: ExplainMode; pitches: SpelledPitch[]; simultaneous: boolean; caption?: string; clef?: "treble" | "bass" | "grand" }
  /**
   * Play buttons: hear the answer, your choice, or both one after the other. A melodic clip
   * may give `beats`: each note's length in steps (default 1), for rhythms and ornaments.
   */
  | { kind: "listen"; mode: ExplainMode; clips: { label: string; midis: number[]; simultaneous: boolean; role: "correct" | "yours" | "context"; beats?: number[] }[]; caption?: string }
  /** A row of labelled cells with the gaps between them (W/H step patterns, letter counting). */
  | { kind: "strip"; mode: ExplainMode; cells: string[]; gaps?: string[]; caption?: string; highlight?: number[]; marks?: { index: number; role: "correct" | "yours" }[] };

export interface ExplainDoc {
  /** Stable id (so re-opening the same explanation keeps scroll/mode). */
  id: string;
  title: string;
  /** Where it came from, e.g. “Theory · Intervals”. */
  source?: string;
  blocks: ExplainBlock[];
  /** The Theory wiki article this explanation belongs to (the panel offers “Open in wiki”). */
  wiki?: string;
  /** Wiki article ids to read next (shown as links under the explanation). */
  related?: string[];
}

/** Plain lines (the original Explanation shape) as quick/deep text blocks: first line quick, the rest step by step. */
export function linesToBlocks(lines: string[]): ExplainBlock[] {
  return lines.map((text, i) => (i === 0 ? { kind: "text", mode: "quick", text } : { kind: "text", mode: "steps", text }));
}
