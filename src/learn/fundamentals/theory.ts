// Music-theory primitives for Fundamentals: keys, spelled scales, diatonic
// chords, Roman numerals (with inversion figures and secondary dominants) and
// interval names. Pure; built on the shared chord catalog (renderChord) and
// spelling helpers, so chord root, bass note and key tonic stay distinct.

import { chordDefinition, isChordRoot, renderChord, type RenderedChord } from "../../library/chords";
import { CHORD_CATALOG } from "../../library/generatedChordCatalog";
import type { ChordRef } from "../../library/types";
import {
  formatName,
  keyFifthsOf,
  letterIndex,
  midiOf,
  pitchClassOf,
  scaleTonicName,
  spellAbove,
  spelledInterval,
  spellMidi,
  spellScale,
  withOctave,
  type PitchName,
  type SpelledPitch,
} from "../../music/spelling";
import { SCALE_INTERVALS, SCALE_LABELS } from "../../practice/scales";
import type { ScaleKind } from "../../practice/types";

export const pc = (value: number) => ((value % 12) + 12) % 12;

/** The brief's interval vocabulary (semitones → names). */
export const INTERVALS = [
  { semitones: 1, short: "m2", name: "minor 2nd (half step)" },
  { semitones: 2, short: "M2", name: "major 2nd (whole step)" },
  { semitones: 3, short: "m3", name: "minor 3rd" },
  { semitones: 4, short: "M3", name: "major 3rd" },
  { semitones: 5, short: "P4", name: "perfect 4th" },
  { semitones: 6, short: "TT", name: "tritone" },
  { semitones: 7, short: "P5", name: "perfect 5th" },
  { semitones: 8, short: "m6", name: "minor 6th" },
  { semitones: 9, short: "M6", name: "major 6th" },
  { semitones: 10, short: "m7", name: "minor 7th" },
  { semitones: 11, short: "M7", name: "major 7th" },
  { semitones: 12, short: "P8", name: "octave" },
] as const;

export const intervalInfo = (semitones: number) => INTERVALS.find((i) => i.semitones === Math.abs(semitones)) ?? INTERVALS[0];

// ---- Keys ------------------------------------------------------------------------------

export type Mode = "major" | "minor";

export interface Key {
  tonic: number;
  mode: Mode;
  /** The scale the exercise uses (may be pentatonic, blues …). */
  scale: ScaleKind;
  /** The seven-note scale harmony is built from. */
  parent: ScaleKind;
  tonicName: PitchName;
  fifths: number;
  /** Spelled degrees of `scale` (without the octave). */
  names: PitchName[];
  /** Spelled degrees of `parent` (7). */
  parentNames: PitchName[];
}

const SEVEN_NOTE = (kind: ScaleKind) => SCALE_INTERVALS[kind].length === 7;
export const isMinorScale = (kind: ScaleKind) => {
  const s = SCALE_INTERVALS[kind];
  return s.includes(3) && !s.includes(4);
};

export function makeKey(tonic: number, scale: ScaleKind, forceMode?: Mode): Key {
  const mode: Mode = forceMode ?? (isMinorScale(scale) ? "minor" : "major");
  const parent: ScaleKind = SEVEN_NOTE(scale) && (!forceMode || isMinorScale(scale) === (mode === "minor")) ? scale : mode === "minor" ? "naturalMinor" : "major";
  const tonicName = scaleTonicName(pc(tonic), mode);
  const fifths = keyFifthsOf(tonicName, mode) ?? 0;
  const spell = (kind: ScaleKind) => {
    if (kind === "chromatic") return SCALE_INTERVALS.chromatic.map((s) => strip(spellMidi(60 + pc(tonic) + s, { keyFifths: fifths })));
    return spellScale({ ...tonicName, octave: 4 }, kind, SCALE_INTERVALS[kind]).map(strip);
  };
  return { tonic: pc(tonic), mode, scale, parent, tonicName, fifths, names: spell(scale), parentNames: spell(parent) };
}

const strip = (p: SpelledPitch | PitchName): PitchName => ({ letter: p.letter, alter: p.alter });

export function keyName(key: Key): string {
  return `${formatName(key.tonicName)} ${key.mode}`;
}

/** Name a sounding note in the key: a scale spelling when it is in the scale, else the key's side. */
export function spellIn(key: Key, midi: number): PitchName {
  const p = pc(midi);
  const own = key.names.find((n) => pitchClassOf(n) === p) ?? key.parentNames.find((n) => pitchClassOf(n) === p);
  if (own) return own;
  return strip(key.fifths === 0 ? spellMidi(midi) : spellMidi(midi, { keyFifths: key.fifths }));
}

export const nameIn = (key: Key, midi: number) => formatName(spellIn(key, midi));

/** Sounding pitches of `kind` on the key tonic from `base` (MIDI of the tonic), with names and degree numbers. */
export interface ScaleTone {
  midi: number;
  name: string;
  /** 1-based degree within the scale. */
  degree: number;
  spelled: SpelledPitch;
}

export function scaleTones(key: Key, base: number, kind: ScaleKind = key.scale, octaves = 1, withTop = true): ScaleTone[] {
  const steps = SCALE_INTERVALS[kind];
  const names = kind === key.scale ? key.names : makeKey(key.tonic, kind).names;
  const out: ScaleTone[] = [];
  for (let o = 0; o < octaves; o++) {
    steps.forEach((s, i) => {
      const midi = base + o * 12 + s;
      const spelled = withOctave(names[i] ?? strip(spellMidi(midi)), midi);
      out.push({ midi, name: formatName(spelled), degree: i + 1, spelled });
    });
  }
  if (withTop) {
    const midi = base + octaves * 12;
    out.push({ midi, name: formatName(names[0]), degree: 1, spelled: withOctave(names[0], midi) });
  }
  return out;
}

/** The tonic's MIDI note nearest `center`. */
export function tonicNear(key: Key, center: number): number {
  const below = center - pc(center - key.tonic);
  return center - below > 6 ? below + 12 : below;
}

/** Scale degree index → MIDI for an unbounded degree number (0 = tonic at `base`). */
export function degreeMidi(key: Key, base: number, index: number, kind: ScaleKind = key.scale): number {
  const steps = SCALE_INTERVALS[kind];
  const n = steps.length;
  const octave = Math.floor(index / n);
  return base + octave * 12 + steps[((index % n) + n) % n];
}

// ---- Chords ------------------------------------------------------------------------------

/** Chord quality id for a set of semitone offsets above the root (catalog vocabulary). */
const PREFERRED = ["major", "minor", "diminished", "augmented", "major-7", "minor-7", "dominant-7", "half-diminished-7", "diminished-7", "minor-major-7", "augmented-major-7", "major-9", "minor-9", "dominant-9", "minor-major-9", "add-9", "minor-add-9", "sus2", "sus4"];

export function qualityFor(offsets: readonly number[]): string | null {
  const key = [...new Set(offsets.map((o) => o % 12))].sort((a, b) => a - b).join(",");
  const match = (id: string) => {
    const def = chordDefinition(id);
    return !!def && [...new Set(def.semitoneIntervals.map((o) => o % 12))].sort((a, b) => a - b).join(",") === key && def.semitoneIntervals.length === offsets.length;
  };
  return PREFERRED.find(match) ?? CHORD_CATALOG.find((d) => match(d.id))?.id ?? null;
}

/** A pitch name as a catalog root; double accidentals fall back to the simple enharmonic. */
export function chordRoot(name: PitchName, preferFlats = false): string {
  const text = `${name.letter}${name.alter > 0 ? "#".repeat(name.alter) : "b".repeat(-name.alter)}`;
  if (isChordRoot(text) && Math.abs(name.alter) <= 1) return text;
  const p = strip(spellMidi(60 + pitchClassOf(name), { prefer: preferFlats ? "flats" : "sharps" }));
  return `${p.letter}${p.alter > 0 ? "#" : p.alter < 0 ? "b" : ""}`;
}

export function render(ref: ChordRef, octave = 4): RenderedChord {
  const r = renderChord(ref, octave);
  if (!r) throw new Error(`Cannot render chord ${ref.root}:${ref.definitionId}:${ref.inversion}`);
  return r;
}

/** The chord symbol ("Am/C", "C♯°"). */
export const symbolOf = (ref: ChordRef) => render(ref).symbol;

/** "4 + 3" — stacked semitones between adjacent chord tones in root position. */
export function stackedIntervals(definitionId: string): string {
  const def = chordDefinition(definitionId);
  if (!def) return "";
  const s = [...def.semitoneIntervals];
  return s.slice(1).map((v, i) => v - s[i]).join(" + ");
}

export interface KeyChord {
  ref: ChordRef;
  /** Roman numeral with figure ("V65", "vii°", "V/V"). */
  numeral: string;
  symbol: string;
}

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
const LOWER = new Set(["minor", "diminished", "minor-7", "half-diminished-7", "diminished-7", "minor-major-7", "minor-9", "minor-add-9", "minor-major-9"]);
const SUFFIX: Record<string, string> = {
  diminished: "°", augmented: "+", "major-7": "maj7", "minor-7": "7", "dominant-7": "7", "half-diminished-7": "ø7", "diminished-7": "°7",
  "minor-major-7": "(maj7)", "augmented-major-7": "+maj7", "major-9": "maj9", "minor-9": "9", "dominant-9": "9", "add-9": "add9", "minor-add-9": "add9",
  sus2: "sus2", sus4: "sus4",
};
const TRIAD_FIGURE = ["", "6", "64"];
const SEVENTH_FIGURE = ["7", "65", "43", "42"];

export function numeralFor(degree: number, definitionId: string, inversion = 0, accidental = ""): string {
  const base = LOWER.has(definitionId) ? ROMAN[degree].toLowerCase() : ROMAN[degree];
  const suffix = SUFFIX[definitionId] ?? "";
  const def = chordDefinition(definitionId);
  const seventh = def?.degrees.some((d) => /7$/.test(d));
  if (seventh && inversion > 0) return `${accidental}${base}${suffix.replace(/7$/, "")}${SEVENTH_FIGURE[inversion] ?? ""}`;
  return `${accidental}${base}${suffix}${inversion > 0 ? TRIAD_FIGURE[inversion] ?? "" : ""}`;
}

/**
 * The diatonic chord on `degree` (0–6) built by stacking alternate scale degrees of `system`
 * (default the key's parent scale). `size` 3 = triad, 4 = seventh, 5 = ninth.
 */
export function diatonicChord(key: Key, degree: number, size: 3 | 4 | 5 = 3, system: ScaleKind = key.parent, inversion = 0): KeyChord {
  const steps = SCALE_INTERVALS[system];
  const names = system === key.parent ? key.parentNames : makeKey(key.tonic, system).names;
  const offsets = Array.from({ length: size }, (_, k) => {
    const i = degree + 2 * k;
    return steps[i % 7] + 12 * Math.floor(i / 7) - steps[degree];
  });
  const quality = qualityFor(offsets);
  if (!quality) throw new Error(`No catalog chord for ${offsets.join(",")}`);
  const ref: ChordRef = { root: chordRoot(names[degree], key.fifths < 0), definitionId: quality, inversion: Math.min(inversion, offsets.length - 1) };
  return { ref, numeral: numeralFor(degree, quality, ref.inversion), symbol: symbolOf(ref) };
}

/** All seven diatonic chords. */
export function diatonicChords(key: Key, size: 3 | 4 | 5 = 3, system: ScaleKind = key.parent): KeyChord[] {
  return Array.from({ length: 7 }, (_, d) => diatonicChord(key, d, size, system));
}

// ---- Roman numerals ------------------------------------------------------------------

const NUMERAL = /^([b#♭♯]?)(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)(°|ø|\+)?(maj9|maj7|add9|sus4|sus2|\(maj7\)|9|7|65|43|42|64|6|2)?(?:\/(.+))?$/;
const MAJOR_STEPS = SCALE_INTERVALS.major;

/**
 * Parse a Roman numeral in `key`: "V7", "vii°", "iv6", "V65", "♭VII", "V/V", "V7/ii".
 * Roots come from the key's natural scale (major, or natural minor in minor keys); a
 * diminished vii in minor takes the raised leading tone. Secondary numerals are read in
 * the major scale of their target chord's root.
 */
export function parseNumeral(text: string, key: Key): KeyChord {
  const m = NUMERAL.exec(text.trim());
  if (!m) throw new Error(`Not a Roman numeral: ${text}`);
  const [, acc, roman, mark, fig, target] = m;
  const degree = ROMAN.indexOf(roman.toUpperCase());
  const upper = roman === roman.toUpperCase();
  let rootName: PitchName;
  if (target) {
    const t = parseNumeral(target, key);
    const tName = render({ ...t.ref, inversion: 0 }).tones[0];
    const from: SpelledPitch = { letter: tName.letter, alter: tName.accidental, octave: 4 };
    rootName = strip(spellAbove(from, degree, MAJOR_STEPS[degree]));
  } else {
    const natural = makeKey(key.tonic, key.mode === "minor" ? "naturalMinor" : "major");
    const from: SpelledPitch = { ...natural.tonicName, octave: 4 };
    const scaleSteps = SCALE_INTERVALS[natural.parent];
    let semis = scaleSteps[degree];
    // Minor: vii° / vii°7 / viiø7 sit on the raised leading tone.
    if (key.mode === "minor" && degree === 6 && !upper) semis += 1;
    rootName = strip(spellAbove(from, degree, semis));
  }
  const shift = acc === "b" || acc === "♭" ? -1 : acc === "#" || acc === "♯" ? 1 : 0;
  rootName = { ...rootName, alter: rootName.alter + shift };

  const seventhFig = fig === "7" || fig === "65" || fig === "43" || fig === "42" || fig === "2";
  let quality: string;
  if (fig === "maj9") quality = upper ? "major-9" : "minor-major-9";
  else if (fig === "9") quality = upper ? "dominant-9" : "minor-9";
  else if (fig === "add9") quality = upper ? "add-9" : "minor-add-9";
  else if (fig === "sus4" || fig === "sus2") quality = fig;
  else if (fig === "maj7" || fig === "(maj7)") quality = mark === "+" ? "augmented-major-7" : upper ? "major-7" : "minor-major-7";
  else if (seventhFig) quality = mark === "ø" ? "half-diminished-7" : mark === "°" ? "diminished-7" : upper ? "dominant-7" : "minor-7";
  else quality = mark === "°" ? "diminished" : mark === "ø" ? "half-diminished-7" : mark === "+" ? "augmented" : upper ? "major" : "minor";
  const inversion = fig === "6" || fig === "65" ? 1 : fig === "64" || fig === "43" ? 2 : fig === "42" || fig === "2" ? 3 : 0;
  const ref: ChordRef = { root: chordRoot(rootName, key.fifths < 0 || shift < 0), definitionId: quality, inversion };
  if (!renderChord(ref)) throw new Error(`Cannot build ${text} in ${keyName(key)}`);
  return { ref, numeral: text.replace(/b(?=[IVX])/i, "♭").replace(/#(?=[IVX])/i, "♯"), symbol: symbolOf(ref) };
}

/** Transpose a key by semitones (same mode/scale). */
export const transposeKey = (key: Key, semis: number) => makeKey(pc(key.tonic + semis), key.scale, key.mode);

/** Written interval label between two sounding notes named in the key ("M3", "P5"). */
export function intervalLabel(key: Key, low: number, high: number): { short: string; name: string } {
  const [a, b] = low <= high ? [low, high] : [high, low];
  if (b - a === 12) return { short: "P8", name: "octave" };
  const lo = withOctave(spellIn(key, a), a);
  let hi = withOctave(spellIn(key, b), b);
  let iv = spelledInterval(lo, hi);
  if (!iv) {
    // Respell the top note from the bottom one by the expected letter distance.
    const info = intervalInfo(b - a);
    const letters = Number(info.short.replace(/\D/g, "")) - 1 || 0;
    hi = spellAbove(lo, letters, b - a);
    iv = spelledInterval(lo, hi);
  }
  if (!iv) {
    const info = intervalInfo(b - a);
    return { short: info.short, name: info.name };
  }
  const name = iv.semitones === 6 ? `${iv.name} (tritone)` : iv.name;
  return { short: iv.short, name };
}

export function scaleSummary(key: Key, kind: ScaleKind = key.scale): string {
  return `${formatName(key.tonicName)} ${SCALE_LABELS[kind].toLowerCase()}: ${scaleTones(key, 60 + key.tonic, kind, 1, true).map((t) => t.name).join("–")}`;
}

/** Spelled chord tone names in root-position order ("C–E–G"). */
export function chordSpelling(ref: ChordRef): string {
  const r = render({ ...ref, inversion: 0 });
  return r.tones.map((t) => t.label.replace(/-?\d+$/, "")).join("–");
}

export { midiOf, letterIndex };
