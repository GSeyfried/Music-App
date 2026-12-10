// Small helpers for writing article bodies: written pitches from text, and the staff,
// keyboard and listen blocks every musical example needs (one example = all three views).

import type { ExplainBlock, ExplainMode, KeyMark } from "../../explain/types";
import { midiOf, parsePitch, type SpelledPitch } from "../../music/spelling";

/** "C4 E4 G4" → written pitches (throws on a typo so content tests fail loudly). */
export function notes(text: string): SpelledPitch[] {
  return text.trim().split(/\s+/).map((t) => {
    const p = parsePitch(t);
    if (!p) throw new Error(`wiki content: bad pitch "${t}"`);
    return p;
  });
}

export const midis = (text: string) => notes(text).map(midiOf);

export const text = (t: string, mode: ExplainMode = "quick"): ExplainBlock => ({ kind: "text", mode, text: t });
export const deep = (t: string): ExplainBlock => ({ kind: "text", mode: "deep", text: t });
export const steps = (list: string[]): ExplainBlock => ({ kind: "steps", mode: "steps", steps: list });
export const rule = (t: string): ExplainBlock => ({ kind: "rule", mode: "quick", text: t });
export const remember = (t: string): ExplainBlock => ({ kind: "mnemonic", mode: "steps", text: t });
export const strip = (cells: string[], caption?: string, extra: { gaps?: string[]; highlight?: number[] } = {}): ExplainBlock => ({ kind: "strip", mode: "visual", cells, caption, ...extra });

export function staff(pitchText: string, caption: string, opts: { together?: boolean; clef?: "treble" | "bass" | "grand" } = {}): ExplainBlock {
  return { kind: "staff", mode: "visual", pitches: notes(pitchText), simultaneous: !!opts.together, caption, clef: opts.clef ?? "treble" };
}

/** A keyboard with `main` notes marked as the answer colour and `context` notes as playback colour. */
export function keys(main: string, caption: string, context = ""): ExplainBlock {
  const marks: KeyMark[] = [...midis(main).map((midi) => ({ midi, role: "correct" as const })), ...(context ? midis(context) : []).map((midi) => ({ midi, role: "context" as const }))];
  return { kind: "keyboard", mode: "visual", marks, caption };
}

export interface ClipSpec {
  label: string;
  notes: string;
  together?: boolean;
  /** Note lengths in steps (melodic clips). */
  beats?: number[];
}

export function listen(clips: ClipSpec[], caption?: string): ExplainBlock {
  return { kind: "listen", mode: "listen", caption, clips: clips.map((c) => ({ label: c.label, midis: midis(c.notes), simultaneous: !!c.together, role: "context" as const, ...(c.beats ? { beats: c.beats } : {}) })) };
}
