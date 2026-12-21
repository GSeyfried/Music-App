// The harmony at a moment of a song, for the optional theory panel of Play
// along: Falling notes. Pure and tested (harmony.test.ts). Inferred from
// the sounding notes, never from the file (MIDI has no chord symbols), and
// labelled as inferred in the UI.
//
// Example: G B♭ D with G in the bass in B♭ major → "G minor", root position,
// "Root – minor 3rd – perfect 5th (3 + 4 semitones)", vi.

import { formatName, formatPitch, midiOf, spellAbove, spellMidi, type Letter, type SpelledPitch } from "../music/spelling";

interface Quality {
  id: string;
  name: string;
  /** Semitones above the root. */
  tones: number[];
  /** Roman numeral case and suffix. */
  minorCase: boolean;
  suffix: string;
}

const QUALITIES: Quality[] = [
  { id: "major", name: "major", tones: [0, 4, 7], minorCase: false, suffix: "" },
  { id: "minor", name: "minor", tones: [0, 3, 7], minorCase: true, suffix: "" },
  { id: "diminished", name: "diminished", tones: [0, 3, 6], minorCase: true, suffix: "°" },
  { id: "augmented", name: "augmented", tones: [0, 4, 8], minorCase: false, suffix: "+" },
  { id: "sus4", name: "sus4", tones: [0, 5, 7], minorCase: false, suffix: "sus4" },
  { id: "sus2", name: "sus2", tones: [0, 2, 7], minorCase: false, suffix: "sus2" },
  { id: "dominant7", name: "dominant 7th", tones: [0, 4, 7, 10], minorCase: false, suffix: "7" },
  { id: "major7", name: "major 7th", tones: [0, 4, 7, 11], minorCase: false, suffix: "maj7" },
  { id: "minor7", name: "minor 7th", tones: [0, 3, 7, 10], minorCase: true, suffix: "7" },
  { id: "halfdim7", name: "half-diminished 7th", tones: [0, 3, 6, 10], minorCase: true, suffix: "ø7" },
  { id: "dim7", name: "diminished 7th", tones: [0, 3, 6, 9], minorCase: true, suffix: "°7" },
  { id: "add9", name: "add 9", tones: [0, 2, 4, 7], minorCase: false, suffix: "add9" },
  { id: "minorAdd9", name: "minor add 9", tones: [0, 2, 3, 7], minorCase: true, suffix: "add9" },
  // Two notes: name the dyad (power chord / third) rather than guess.
  { id: "power", name: "power chord (no 3rd)", tones: [0, 7], minorCase: false, suffix: "5" },
];

const INTERVAL_NAMES = ["unison", "minor 2nd", "major 2nd", "minor 3rd", "major 3rd", "perfect 4th", "tritone", "perfect 5th", "minor 6th", "major 6th", "minor 7th", "major 7th"];
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10];

export interface Harmony {
  /** "G minor" */
  name: string;
  root: string;
  quality: string;
  /** "root position", "1st inversion" … */
  inversion: string;
  /** Spelled chord tones from the root: ["G", "B♭", "D"]. */
  tones: string[];
  /** "Root – minor 3rd – perfect 5th" */
  structure: string;
  /** "3 + 4 semitones" */
  steps: string;
  /** Roman numeral in the key, when the root is a scale degree. */
  roman: string | null;
  /** Interval between the two notes when only two distinct pitch classes sound. */
  interval: string | null;
}

const pc = (m: number) => ((m % 12) + 12) % 12;
/** Letter steps for a chord tone's semitones (dim 5th = 5th, aug 5th = 5th); dim7's 9 is a 7th. */
const CHORD_LETTERS = [0, 1, 1, 2, 2, 3, 4, 4, 4, 5, 6, 6];
const DYAD_LETTERS = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
const above = (root: SpelledPitch, semis: number, letters: number[]) => spellAbove(root, letters[pc(semis)], semis);

/** Tonic pitch class of a key signature. */
export function keyTonicPc(fifths: number, minor: boolean): number {
  return pc(7 * fifths + (minor ? 9 : 0));
}

export function harmonyOf(midis: readonly number[], keyFifths = 0, keyMinor = false): Harmony | null {
  if (midis.length === 0) return null;
  const pcs = [...new Set(midis.map(pc))];
  const bass = pc(Math.min(...midis));
  if (pcs.length === 1) return null;
  if (pcs.length === 2 && !QUALITIES.some((q) => q.tones.length === 2 && pcs.some((r) => q.tones.every((t) => pcs.includes(pc(r + t)))))) {
    const lo = Math.min(...midis);
    const hiPc = pcs.find((p) => p !== pc(lo)) ?? pcs[1];
    const iv = pc(hiPc - pc(lo));
    return {
      name: `${INTERVAL_NAMES[iv]}`,
      root: formatName(spellMidi(lo, { keyFifths })),
      quality: "interval",
      inversion: "",
      tones: [formatName(spellMidi(lo, { keyFifths })), formatName(above(spellMidi(lo, { keyFifths }), iv, DYAD_LETTERS))],
      structure: `${INTERVAL_NAMES[iv]}`,
      steps: `${iv} semitones`,
      roman: null,
      interval: INTERVAL_NAMES[iv],
    };
  }
  // Prefer the bass as root, then any root; exact pitch-class sets only.
  for (const preferBass of [true, false]) {
    for (const q of QUALITIES) {
      if (q.tones.length !== pcs.length) continue;
      for (const r of preferBass ? [bass] : pcs) {
        const set = q.tones.map((t) => pc(r + t));
        if (set.every((x) => pcs.includes(x)) && pcs.every((x) => set.includes(x))) return describe(r, q, bass, keyFifths, keyMinor, midis);
      }
    }
  }
  return null;
}

function describe(rootPc: number, q: Quality, bass: number, keyFifths: number, keyMinor: boolean, midis: readonly number[]): Harmony {
  const lowestRoot = midis.filter((m) => pc(m) === rootPc).sort((a, b) => a - b)[0] ?? rootPc + 60;
  const root: SpelledPitch = spellMidi(lowestRoot, { keyFifths });
  const tones = q.tones.map((t) => formatName(t === 0 ? root : above(root, t, q.id === "dim7" && t === 9 ? [0, 0, 0, 0, 0, 0, 0, 0, 0, 6] : CHORD_LETTERS)));
  const bassIndex = q.tones.findIndex((t) => pc(rootPc + t) === bass);
  const inversion = bassIndex <= 0 ? "root position" : ["", "1st inversion", "2nd inversion", "3rd inversion"][bassIndex] ?? `${bassIndex}th inversion`;
  const structure = ["Root", ...q.tones.slice(1).map((t) => INTERVAL_NAMES[t])].join(" – ");
  const steps = q.tones.slice(1).map((t, i) => t - q.tones[i]).join(" + ") + " semitones";
  const tonic = keyTonicPc(keyFifths, keyMinor);
  const degree = (keyMinor ? MINOR_STEPS : MAJOR_STEPS).indexOf(pc(rootPc - tonic));
  const numeral = degree >= 0 ? (q.minorCase ? ROMAN[degree].toLowerCase() : ROMAN[degree]) + q.suffix : null;
  const rootName = formatName(root);
  return { name: `${rootName} ${q.name}`, root: rootName, quality: q.name, inversion, tones, structure, steps, roman: numeral, interval: null };
}

// ---- Key and scale -----------------------------------------------------------------------

const MAJOR_TONIC_BY_FIFTHS: Record<number, [Letter, number]> = {
  [-7]: ["C", -1], [-6]: ["G", -1], [-5]: ["D", -1], [-4]: ["A", -1], [-3]: ["E", -1], [-2]: ["B", -1], [-1]: ["F", 0],
  0: ["C", 0], 1: ["G", 0], 2: ["D", 0], 3: ["A", 0], 4: ["E", 0], 5: ["B", 0], 6: ["F", 1], 7: ["C", 1],
};
const DEGREE_NAMES = ["tonic", "supertonic", "mediant", "subdominant", "dominant", "submediant", "leading tone"];
const SHARP_ORDER: Letter[] = ["F", "C", "G", "D", "A", "E", "B"];

export interface KeyInfo {
  /** "G♭ major" */
  name: string;
  tonic: string;
  minor: boolean;
  /** Spelled scale from the tonic: ["G♭", "A♭", …]. */
  scale: string[];
  /** "whole – whole – half – …" */
  pattern: string;
  /** "6 flats: B♭ E♭ A♭ D♭ G♭ C♭" or "no sharps or flats" */
  signature: string;
  /** "E♭ minor" */
  relative: string;
  /** Notes in the key whose names differ from the usual black/white-key name (C♭ = B). */
  enharmonics: string[];
}

export interface NoteRole {
  midi: number;
  /** Spelled in the key: "C♭4" */
  name: string;
  /** 1–7 in the key, or null when the note is outside it. */
  degree: number | null;
  /** "tonic (home)", "dominant", "outside the key" */
  role: string;
}

/** The key from a key signature (fifths, −7…7) and mode. */
export function keyInfo(fifths: number, minor: boolean): KeyInfo {
  const f = Math.max(-7, Math.min(7, Math.round(fifths)));
  const [mLetter, mAlter] = MAJOR_TONIC_BY_FIFTHS[f];
  const majorTonic: SpelledPitch = { letter: mLetter, alter: mAlter, octave: 4 };
  const minorTonic = spellAbove(majorTonic, 5, 9);
  const tonic = minor ? minorTonic : majorTonic;
  const steps = minor ? MINOR_STEPS : MAJOR_STEPS;
  const scalePitches = steps.map((s, i) => spellAbove(tonic, i, s));
  const scale = scalePitches.map(formatName);
  const gaps = [...steps.slice(1), 12].map((s, i) => s - steps[i]);
  const pattern = gaps.map((g) => (g === 2 ? "whole" : g === 1 ? "half" : "step and a half")).join(" – ");
  const order = f >= 0 ? SHARP_ORDER : [...SHARP_ORDER].reverse();
  const accs = order.slice(0, Math.abs(f)).map((l) => `${l}${f >= 0 ? "♯" : "♭"}`);
  const signature = f === 0 ? "no sharps or flats" : `${Math.abs(f)} ${f > 0 ? "sharp" : "flat"}${Math.abs(f) > 1 ? "s" : ""}: ${accs.join(" ")}`;
  const relTonic = minor ? majorTonic : minorTonic;
  const common = (p: SpelledPitch) => formatName(spellMidi(midiOf(p), { keyFifths: 0 }));
  // Sharps/flats that land on a white key (C♭ = B, E♯ = F…): the ones that surprise.
  const enharmonics = scalePitches.filter((p) => p.alter !== 0 && !/[♯♭𝄪𝄫]/.test(common(p))).map((p) => `${formatName(p)} = ${common(p)}`);
  return {
    name: `${formatName(tonic)} ${minor ? "minor" : "major"}`,
    tonic: formatName(tonic),
    minor,
    scale,
    pattern,
    signature,
    relative: `${formatName(relTonic)} ${minor ? "major" : "minor"}`,
    enharmonics,
  };
}

/** Each note named in the key, with its scale degree (or "outside the key"). Lowest first, no repeats. */
export function noteRoles(midis: readonly number[], fifths: number, minor: boolean): NoteRole[] {
  const k = keyInfo(fifths, minor);
  const tonicPc = pc(midiOf({ ...parseName(k.tonic), octave: 4 }));
  const steps = minor ? MINOR_STEPS : MAJOR_STEPS;
  return [...new Set(midis)]
    .sort((a, b) => a - b)
    .map((midi) => {
      const rel = pc(midi - tonicPc);
      const i = steps.indexOf(rel);
      const name = formatPitch(spellMidi(midi, { keyFifths: fifths }));
      if (i < 0) return { midi, name, degree: null, role: "outside the key" };
      const role = i === 0 ? "tonic (home)" : i === 6 && minor ? "subtonic" : DEGREE_NAMES[i];
      return { midi, name, degree: i + 1, role };
    });
}

function parseName(name: string): { letter: Letter; alter: number } {
  const letter = name[0] as Letter;
  const rest = name.slice(1);
  const alter = [...rest].reduce((a, c) => a + (c === "♯" ? 1 : c === "♭" ? -1 : c === "𝄪" ? 2 : c === "𝄫" ? -2 : 0), 0);
  return { letter, alter };
}
