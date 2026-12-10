// The chords that live inside a scale: stack every other note of a seven-note scale on
// each degree (diatonic harmony). Pure; used by the wiki's scale and harmony articles so
// every chord example is computed from the same spelling model Theory uses.

import { chordDefinition } from "../library/chords";
import { formatName, midiOf, type SpelledPitch } from "../music/spelling";

export type TriadQuality = "major" | "minor" | "diminished" | "augmented";

export interface ScaleChord {
  /** 0-based scale degree of the root. */
  degree: number;
  /** Roman numeral numbered from this scale's own degrees (I ii iii … ; ° diminished, + augmented). */
  numeral: string;
  quality: TriadQuality;
  /** Chord catalog definition id (major, minor, dominant-7 …). */
  definitionId: string;
  /** Chord symbol, e.g. "Dm", "Bdim", "G7". */
  symbol: string;
  pitches: SpelledPitch[];
  midis: number[];
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

/** Triad quality from the root-to-3rd and root-to-5th sizes in half steps. */
export function triadQuality(third: number, fifth: number): TriadQuality | null {
  if (third === 4 && fifth === 7) return "major";
  if (third === 3 && fifth === 7) return "minor";
  if (third === 3 && fifth === 6) return "diminished";
  if (third === 4 && fifth === 8) return "augmented";
  return null;
}

/** Seventh-chord catalog ids by triad quality and the root-to-7th size. */
const SEVENTH_ID: Record<TriadQuality, Record<number, string>> = {
  major: { 11: "major-7", 10: "dominant-7" },
  minor: { 10: "minor-7", 11: "minor-major-7" },
  diminished: { 10: "half-diminished-7", 9: "diminished-7" },
  augmented: { 11: "augmented-major-7" },
};

const NUMERAL_SEVENTH: Record<string, string> = { "major-7": "maj7", "dominant-7": "7", "minor-7": "7", "minor-major-7": "(maj7)", "half-diminished-7": "ø7", "diminished-7": "°7", "augmented-major-7": "+maj7" };

/**
 * The chord on every degree of a seven-note scale (`scale` ascending from the tonic, without
 * the octave). Triads by default; `sevenths` adds the next third.
 */
export function scaleChords(scale: readonly SpelledPitch[], sevenths = false): ScaleChord[] {
  if (scale.length !== 7) return [];
  const at = (i: number): SpelledPitch => ({ ...scale[i % 7], octave: scale[i % 7].octave + Math.floor(i / 7) });
  const out: ScaleChord[] = [];
  for (let degree = 0; degree < 7; degree++) {
    const pitches = [0, 2, 4, ...(sevenths ? [6] : [])].map((s) => at(degree + s));
    const midis = pitches.map(midiOf);
    const quality = triadQuality(midis[1] - midis[0], midis[2] - midis[0]);
    if (!quality) continue;
    const definitionId = sevenths ? SEVENTH_ID[quality][midis[3] - midis[0]] : quality;
    if (!definitionId) continue;
    const upper = quality === "major" || quality === "augmented";
    const base = upper ? ROMAN[degree] : ROMAN[degree].toLowerCase();
    const numeral = sevenths ? base + (NUMERAL_SEVENTH[definitionId] ?? "") : base + (quality === "diminished" ? "°" : quality === "augmented" ? "+" : "");
    const suffix = chordDefinition(definitionId)?.symbolSuffix ?? "";
    out.push({ degree, numeral, quality, definitionId, symbol: `${formatName(pitches[0])}${suffix}`, pitches, midis });
  }
  return out;
}
