// Written pitch: a letter step plus alteration and octave (docs/projects/music-theory
// README › Accidentals and intelligent enharmonic spelling). F♭4 and E4 sound alike but
// are different written pitches; MIDI numbers and pitch classes cannot tell them apart.
// Mirrored by hand in crates/voiceloop-analysis/src/spelling.rs.

export const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
export type Letter = (typeof LETTERS)[number];
/** Semitones above C of each natural letter. */
export const LETTER_PC: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/**
 * A written pitch. `octave` is the octave of the *letter* (scientific pitch notation), so
 * B♯3 sounds as MIDI 60 and C♭5 as MIDI 71.
 */
export interface SpelledPitch {
  letter: Letter;
  /** Semitones of alteration: −2 double flat … +2 double sharp. */
  alter: number;
  octave: number;
}
/** A written pitch class (no octave): C♯, E♭, F♭ … */
export type PitchName = Omit<SpelledPitch, "octave">;

/** Adapter from a catalog WrittenChordTone (library/chords.ts) to a SpelledPitch. */
export const toPitch = (tone: { letter: string; accidental: number; octave: number }): SpelledPitch => ({ letter: tone.letter as Letter, alter: tone.accidental, octave: tone.octave });

export const pitchClassOf = (p: PitchName) => (((LETTER_PC[p.letter] + p.alter) % 12) + 12) % 12;
export const midiOf = (p: SpelledPitch) => (p.octave + 1) * 12 + LETTER_PC[p.letter] + p.alter;
export const letterIndex = (l: Letter) => LETTERS.indexOf(l);
/** Diatonic step count from C0, used to compare staff positions. */
export const diatonicIndex = (p: SpelledPitch) => p.octave * 7 + letterIndex(p.letter);

const ACCIDENTAL_GLYPH: Record<number, string> = { [-2]: "𝄫", [-1]: "♭", 0: "", 1: "♯", 2: "𝄪" };
const ACCIDENTAL_ASCII: Record<number, string> = { [-2]: "bb", [-1]: "b", 0: "", 1: "#", 2: "##" };

export const accidentalGlyph = (alter: number) => ACCIDENTAL_GLYPH[alter] ?? (alter > 0 ? "♯".repeat(alter) : "♭".repeat(-alter));
export const formatName = (p: PitchName) => `${p.letter}${accidentalGlyph(p.alter)}`;
export const formatPitch = (p: SpelledPitch) => `${formatName(p)}${p.octave}`;
export const sameSpelling = (a: PitchName, b: PitchName) => a.letter === b.letter && a.alter === b.alter;
export const samePitch = (a: SpelledPitch, b: SpelledPitch) => sameSpelling(a, b) && a.octave === b.octave;
export const enharmonic = (a: SpelledPitch, b: SpelledPitch) => midiOf(a) === midiOf(b);

/** VexFlow key (`"fb/4"`) and accidental (`"b"`, `"#"`, `"##"`, `""`). */
export function vexKeyOf(p: SpelledPitch): { key: string; accidental: string } {
  const accidental = ACCIDENTAL_ASCII[p.alter] ?? "";
  return { key: `${p.letter.toLowerCase()}${accidental}/${p.octave}`, accidental };
}

/** Parses "F♭4", "Fb4", "C#", "Bbb3". Octave is required unless `defaultOctave` is given. */
export function parsePitch(text: string, defaultOctave?: number): SpelledPitch | null {
  const m = /^([A-Ga-g])(𝄫|𝄪|bb|##|x|♭|♯|b|#|♮)?(-?\d+)?$/u.exec(text.trim());
  if (!m) return null;
  const acc = m[2] ?? "";
  const alter = acc === "𝄫" || acc === "bb" ? -2 : acc === "♭" || acc === "b" ? -1 : acc === "♯" || acc === "#" ? 1 : acc === "𝄪" || acc === "##" || acc === "x" ? 2 : 0;
  const octave = m[3] !== undefined ? Number(m[3]) : defaultOctave;
  if (octave === undefined) return null;
  return { letter: m[1].toUpperCase() as Letter, alter, octave };
}

/**
 * The written pitch `letterSteps` letters and `semitones` semitones above `from`. This is the
 * core of degree-based spelling: a major third above F♯ is two letters up (A) and four
 * semitones up (A♯), never B♭.
 */
export function spellAbove(from: SpelledPitch, letterSteps: number, semitones: number): SpelledPitch {
  const target = letterIndex(from.letter) + letterSteps;
  const letter = LETTERS[((target % 7) + 7) % 7];
  const octave = from.octave + Math.floor(target / 7);
  const natural = midiOf({ letter, alter: 0, octave });
  return { letter, alter: midiOf(from) + semitones - natural, octave };
}

// ---- Context-free spelling ---------------------------------------------------

/** The app's common spelling with no harmonic context: C♯ E♭ F♯ A♭ B♭ (matches lib/tuner NOTE_NAMES). */
const COMMON: PitchName[] = [
  { letter: "C", alter: 0 }, { letter: "C", alter: 1 }, { letter: "D", alter: 0 }, { letter: "E", alter: -1 },
  { letter: "E", alter: 0 }, { letter: "F", alter: 0 }, { letter: "F", alter: 1 }, { letter: "G", alter: 0 },
  { letter: "A", alter: -1 }, { letter: "A", alter: 0 }, { letter: "B", alter: -1 }, { letter: "B", alter: 0 },
];
const SHARPS: PitchName[] = COMMON.map((p, pc) => (p.alter < 0 ? { letter: LETTERS[letterIndex(p.letter) - 1], alter: 1 } : COMMON[pc]));
const FLATS: PitchName[] = COMMON.map((p) => (p.alter > 0 ? { letter: LETTERS[letterIndex(p.letter) + 1], alter: -1 } : p));

export type SpellingPreference = "common" | "sharps" | "flats";

/**
 * Spell a sounding MIDI note when there is no harmonic context. With a key signature
 * (`keyFifths`, −7…+7) the key's direction wins over the preference: sharps in sharp keys,
 * flats in flat keys, and the key's own altered letters (F♯ in G, B♭ in F) are kept.
 */
export function spellMidi(midi: number, opts: { prefer?: SpellingPreference; keyFifths?: number } = {}): SpelledPitch {
  const pc = ((midi % 12) + 12) % 12;
  let table = opts.prefer === "sharps" ? SHARPS : opts.prefer === "flats" ? FLATS : COMMON;
  if (opts.keyFifths !== undefined && opts.keyFifths !== 0) {
    const inKey = keySignatureNames(opts.keyFifths).find((n) => pitchClassOf(n) === pc);
    if (inKey) return withOctave(inKey, midi);
    table = opts.keyFifths > 0 ? SHARPS : FLATS;
  }
  return withOctave(table[pc], midi);
}

/**
 * A key signature moved by `semitones` (transposition), as fifths in −6…+6
 * (an F♯/G♭ result keeps the side the original key was on).
 */
export function transposeFifths(fifths: number, semitones: number): number {
  let f = (((fifths + 7 * semitones) % 12) + 12) % 12; // 0..11
  if (f > 6 || (f === 6 && fifths < 0)) f -= 12;
  return f;
}

/** Attach the octave that makes `name` sound as `midi` (B♯ → previous octave number). */
export function withOctave(name: PitchName, midi: number): SpelledPitch {
  const octave = Math.round((midi - LETTER_PC[name.letter] - name.alter) / 12) - 1;
  return { ...name, octave };
}

// ---- Key signatures -----------------------------------------------------------

const SHARP_ORDER: Letter[] = ["F", "C", "G", "D", "A", "E", "B"];

/** The seven letter spellings of a key signature with `fifths` sharps (+) or flats (−). */
export function keySignatureNames(fifths: number): PitchName[] {
  return LETTERS.map((letter) => {
    const sharpRank = SHARP_ORDER.indexOf(letter);
    const alter = fifths > 0 ? (sharpRank < fifths ? 1 : 0) : fifths < 0 ? (6 - sharpRank < -fifths ? -1 : 0) : 0;
    return { letter, alter };
  });
}

/** Key-signature size (−7…+7) for a major or minor tonic spelling, or null if it would need double accidentals. */
export function keyFifthsOf(tonic: PitchName, mode: "major" | "minor"): number | null {
  const majorTonic = mode === "major" ? tonic : spellAbove({ ...tonic, octave: 4 }, 2, 3);
  const c: SpelledPitch = { letter: "C", alter: 0, octave: 4 };
  let up = c;
  let down = c;
  if (sameSpelling(c, majorTonic)) return 0;
  for (let f = 1; f <= 7; f++) {
    up = spellAbove(up, 4, 7); // a perfect fifth up: G, D, A … C♯
    down = spellAbove(down, -4, -7); // a perfect fifth down: F, B♭ … C♭
    if (sameSpelling(up, majorTonic)) return f;
    if (sameSpelling(down, majorTonic)) return -f;
  }
  return null;
}

// ---- Scales -------------------------------------------------------------------

/** Letter steps above the tonic for each scale kind (degree-based spelling). */
const SCALE_LETTER_STEPS: Record<string, number[]> = {
  major: [0, 1, 2, 3, 4, 5, 6],
  naturalMinor: [0, 1, 2, 3, 4, 5, 6],
  harmonicMinor: [0, 1, 2, 3, 4, 5, 6],
  melodicMinor: [0, 1, 2, 3, 4, 5, 6],
  dorian: [0, 1, 2, 3, 4, 5, 6],
  phrygian: [0, 1, 2, 3, 4, 5, 6],
  lydian: [0, 1, 2, 3, 4, 5, 6],
  mixolydian: [0, 1, 2, 3, 4, 5, 6],
  locrian: [0, 1, 2, 3, 4, 5, 6],
  majorPentatonic: [0, 1, 2, 4, 5], // 1 2 3 5 6
  minorPentatonic: [0, 2, 3, 4, 6], // 1 ♭3 4 5 ♭7
  blues: [0, 2, 3, 4, 4, 6], // 1 ♭3 4 ♭5 5 ♭7 — the blue note is written as ♭5
};

/**
 * Spell a scale from its tonic and semitone steps: each degree gets its own letter (an F-based
 * scale contains an F of some alteration, never an E substituted for it). `kind` selects the
 * letter pattern; unknown kinds (chromatic) fall back to sharps ascending.
 */
export function spellScale(tonic: SpelledPitch, kind: string, semitoneSteps: readonly number[]): SpelledPitch[] {
  const letters = SCALE_LETTER_STEPS[kind];
  if (!letters || letters.length !== semitoneSteps.length) {
    const base = midiOf(tonic);
    return semitoneSteps.map((s, i) => (i === 0 ? tonic : spellMidi(base + s, { prefer: "sharps" })));
  }
  return semitoneSteps.map((s, i) => spellAbove(tonic, letters[i], s));
}

/** The common tonic spelling for scale tonic pitch class `pc` (flat-side keys spelled with flats). */
export function scaleTonicName(pc: number, mode: "major" | "minor"): PitchName {
  // Choose the enharmonic with the smaller key signature; tie → common spelling.
  const options = [COMMON[pc], SHARPS[pc], FLATS[pc]];
  let best = options[0];
  let bestSize = Infinity;
  for (const o of options) {
    const f = keyFifthsOf(o, mode);
    if (f !== null && Math.abs(f) < bestSize) {
      best = o;
      bestSize = Math.abs(f);
    }
  }
  return best;
}

/**
 * Spell a scale on tonic pitch class `pc`, choosing the tonic's enharmonic (e.g. B vs C♭,
 * F♯ vs G♭) that needs the fewest accidentals and no doubles; ties keep the common spelling.
 * `tonicMidi` places the tonic's octave. Adds the octave tonic when `withOctave` is set.
 */
export function spellScaleFromPc(tonicMidi: number, kind: string, semitoneSteps: readonly number[], withOctaveTop = true): SpelledPitch[] {
  const pc = ((tonicMidi % 12) + 12) % 12;
  let best: SpelledPitch[] | null = null;
  let bestCost = Infinity;
  for (const name of [COMMON[pc], SHARPS[pc], FLATS[pc]]) {
    const tonic = withOctave(name, tonicMidi);
    const scale = spellScale(tonic, kind, semitoneSteps);
    const doubles = scale.some((p) => Math.abs(p.alter) > 1);
    const cost = (doubles ? 100 : 0) + scale.reduce((sum, p) => sum + Math.abs(p.alter), 0);
    if (cost < bestCost) {
      best = scale;
      bestCost = cost;
    }
  }
  const scale = best!;
  return withOctaveTop ? [...scale, { ...scale[0], octave: scale[0].octave + 1 }] : scale;
}

// ---- Intervals between written pitches ----------------------------------------------------

/** The 21 single-accidental spellings, in letter order (C, C♯, C♭, D …). */
export const ALL_PITCH_NAMES: PitchName[] = LETTERS.flatMap((letter) => [0, 1, -1].map((alter) => ({ letter, alter })));
export const pitchNameId = (p: PitchName) => `${p.letter}${p.alter > 0 ? "#".repeat(p.alter) : "b".repeat(-p.alter)}`;
export function parsePitchName(id: string): PitchName | null {
  const p = parsePitch(id, 4);
  return p ? { letter: p.letter, alter: p.alter } : null;
}

export type IntervalQuality = "P" | "M" | "m" | "A" | "d" | "AA" | "dd";

export interface SpelledInterval {
  /** 1 = unison, 2 = second … 8 = octave. */
  number: number;
  quality: IntervalQuality;
  semitones: number;
  /** "M3", "P5", "A4" … */
  short: string;
  /** "Major 3rd", "Perfect 5th", "Augmented 4th" … */
  name: string;
}

const PERFECT_NUMBERS = new Set([1, 4, 5, 8]);
/** Semitones of the perfect/major interval for each simple number. */
const BASE_SEMITONES: Record<number, number> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11, 8: 12 };
const QUALITY_NAME: Record<IntervalQuality, string> = { P: "Perfect", M: "Major", m: "Minor", A: "Augmented", d: "Diminished", AA: "Doubly augmented", dd: "Doubly diminished" };
const ORDINAL = ["", "unison", "2nd", "3rd", "4th", "5th", "6th", "7th", "octave"];

/** Interval from `low` up to `high` as written (letters decide the number, semitones the quality). */
export function spelledInterval(low: SpelledPitch, high: SpelledPitch): SpelledInterval | null {
  const steps = diatonicIndex(high) - diatonicIndex(low);
  const semitones = midiOf(high) - midiOf(low);
  if (steps < 0 || steps > 7) return null;
  const number = steps + 1;
  const diff = semitones - BASE_SEMITONES[number];
  let quality: IntervalQuality | null;
  if (PERFECT_NUMBERS.has(number)) quality = diff === 0 ? "P" : diff === 1 ? "A" : diff === -1 ? "d" : diff === 2 ? "AA" : diff === -2 ? "dd" : null;
  else quality = diff === 0 ? "M" : diff === -1 ? "m" : diff === 1 ? "A" : diff === -2 ? "d" : null;
  if (!quality) return null;
  return { number, quality, semitones, short: `${quality}${number}`, name: number === 1 && quality === "P" ? "Perfect unison" : `${QUALITY_NAME[quality]} ${ORDINAL[number]}` };
}

/** Semitones for an interval short name ("M3" → 4, "A4" → 6, "d5" → 6). */
export function intervalSemitones(short: string): number | null {
  const m = /^(AA|dd|P|M|m|A|d)(\d)$/.exec(short);
  if (!m) return null;
  const q = m[1] as IntervalQuality;
  const n = Number(m[2]);
  if (!(n in BASE_SEMITONES)) return null;
  const perfect = PERFECT_NUMBERS.has(n);
  if ((perfect && (q === "M" || q === "m")) || (!perfect && q === "P")) return null;
  const offset = perfect ? ({ P: 0, A: 1, d: -1, AA: 2, dd: -2 } as Record<string, number>)[q] : ({ M: 0, m: -1, A: 1, d: -2, AA: 2, dd: -3 } as Record<string, number>)[q];
  return BASE_SEMITONES[n] + offset;
}

/** The written pitch an interval above `low` (letters by number, alteration by semitones). */
export function intervalAbove(low: SpelledPitch, short: string): SpelledPitch | null {
  const semis = intervalSemitones(short);
  if (semis === null) return null;
  return spellAbove(low, Number(short.replace(/\D/g, "")) - 1, semis);
}

export function intervalName(short: string): string {
  const low: SpelledPitch = { letter: "C", alter: 0, octave: 4 };
  const high = intervalAbove(low, short);
  return (high && spelledInterval(low, high)?.name) ?? short;
}
