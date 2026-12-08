import { CHORD_BY_ID, CHORD_CATALOG, type ChordDefinition, type ChordId } from "./generatedChordCatalog";
import { APP_DEFAULTS } from "../settings/registry";
import type { ChordRef, LibraryItem } from "./types";

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"] as const;
const NATURAL_PITCH_CLASSES = [0, 2, 4, 5, 7, 9, 11] as const;

/** Common spellings plus the uncommon-but-correct spellings needed by theory work. */
export const CHORD_ROOTS = [
  "C", "C#", "Db", "D", "D#", "Eb", "E", "E#", "Fb", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B", "B#", "Cb",
] as const;
export type ChordRoot = (typeof CHORD_ROOTS)[number];

const ROOT_SET = new Set<string>(CHORD_ROOTS);
const ROOT_TOKEN = new Map<ChordRoot, string>(CHORD_ROOTS.map((root) => [root, root.toLowerCase().replace("#", "s")]));
const TOKEN_ROOT = new Map<string, ChordRoot>([...ROOT_TOKEN].map(([root, token]) => [token, root]));

export interface WrittenChordTone {
  degree: string;
  midi: number;
  letter: (typeof LETTERS)[number];
  /** Signed accidental count; uncommon theoretical roots can require triples in altered chords. */
  accidental: number;
  octave: number;
  label: string;
  /** VexFlow key (without an accidental modifier), such as f/4. */
  vexKey: string;
  /** VexFlow accidental token. */
  vexAccidental: string;
}

export interface RenderedChord {
  ref: ChordRef;
  definition: ChordDefinition;
  symbol: string;
  name: string;
  tones: WrittenChordTone[];
  midis: number[];
}

const accidentalValue = (root: string) => (root.endsWith("#") ? 1 : root.endsWith("b") ? -1 : 0);
const glyphRoot = (root: string) => root.replace("#", "♯").replace("b", "♭");
const accidentalText = (value: number) => (value < 0 ? "♭".repeat(-value) : "♯".repeat(value));
const vexAccidental = (value: number) => (value < 0 ? "b".repeat(-value) : "#".repeat(value));

export function isChordRoot(value: string): value is ChordRoot {
  return ROOT_SET.has(value);
}

export function chordDefinition(id: string): ChordDefinition | undefined {
  return (CHORD_BY_ID as Readonly<Record<string, ChordDefinition>>)[id];
}

export function chordLibraryId(ref: ChordRef): string {
  const root = isChordRoot(ref.root) ? ROOT_TOKEN.get(ref.root)! : ref.root.toLowerCase().replace("#", "s");
  return `chord:${root}:${ref.definitionId}:${ref.inversion}`;
}

export function parseChordLibraryId(id: string): ChordRef | null {
  const [prefix, token, definitionId, inversionText, ...extra] = id.split(":");
  const root = TOKEN_ROOT.get(token);
  const definition = chordDefinition(definitionId);
  const inversion = Number(inversionText);
  if (prefix !== "chord" || extra.length || !root || !definition || !Number.isInteger(inversion) || inversion < 0 || inversion >= definition.degrees.length) return null;
  return { root, definitionId, inversion };
}

function toneFor(root: ChordRoot, degree: string, semitones: number, rootOctave: number): WrittenChordTone {
  const match = /^([b#]*)(\d+)$/.exec(degree);
  if (!match) throw new Error(`Unsupported chord degree: ${degree}`);
  const degreeNumber = Number(match[2]);
  const rootLetter = LETTERS.indexOf(root[0] as (typeof LETTERS)[number]);
  const diatonicSteps = degreeNumber - 1;
  const targetIndex = rootLetter + diatonicSteps;
  const letterIndex = targetIndex % 7;
  const octave = rootOctave + Math.floor(targetIndex / 7);
  const rootMidi = (rootOctave + 1) * 12 + NATURAL_PITCH_CLASSES[rootLetter] + accidentalValue(root);
  const midi = rootMidi + semitones;
  const naturalMidi = (octave + 1) * 12 + NATURAL_PITCH_CLASSES[letterIndex];
  const accidental = midi - naturalMidi;
  const letter = LETTERS[letterIndex];
  return {
    degree,
    midi,
    letter,
    accidental,
    octave,
    label: `${letter}${accidentalText(accidental)}${octave}`,
    vexKey: `${letter.toLowerCase()}/${octave}`,
    vexAccidental: vexAccidental(accidental),
  };
}

/** Resolve a semantic chord once for sound, keyboard highlights and correctly-spelled staff notes. */
export function renderChord(ref: ChordRef, rootOctave = APP_DEFAULTS["library.chordRootOctave"]): RenderedChord | null {
  if (!isChordRoot(ref.root)) return null;
  const definition = chordDefinition(ref.definitionId);
  if (!definition || !Number.isInteger(ref.inversion) || ref.inversion < 0 || ref.inversion >= definition.degrees.length) return null;
  const tones = definition.degrees.map((degree, index) => toneFor(ref.root as ChordRoot, degree, definition.semitoneIntervals[index], rootOctave));
  for (let turn = 0; turn < ref.inversion; turn += 1) {
    const lowest = tones.reduce((best, tone) => (tone.midi < best.midi ? tone : best));
    lowest.midi += 12;
    lowest.octave += 1;
    lowest.label = `${lowest.letter}${accidentalText(lowest.accidental)}${lowest.octave}`;
    lowest.vexKey = `${lowest.letter.toLowerCase()}/${lowest.octave}`;
  }
  tones.sort((a, b) => a.midi - b.midi);
  const root = glyphRoot(ref.root);
  const bass = tones[0].label.replace(/-?\d+$/, "");
  const symbol = `${root}${definition.symbolSuffix}${ref.inversion > 0 ? `/${bass}` : ""}`;
  return {
    ref,
    definition,
    symbol,
    name: `${root} ${definition.name.toLowerCase()}`,
    tones,
    midis: tones.map((tone) => tone.midi),
  };
}

export function chordItem(ref: ChordRef): LibraryItem | null {
  const chord = renderChord(ref);
  if (!chord) return null;
  return {
    id: chordLibraryId(ref),
    kind: "chord",
    title: chord.symbol,
    subtitle: chord.definition.name,
    group: "Chords",
    tags: ["chord", chord.ref.root, glyphRoot(chord.ref.root), chord.definition.family, ...chord.definition.tags, ...chord.definition.aliases],
    source: { type: "chord", ...ref },
    uses: ["theory"],
  };
}

/** Full searchable catalog. The Library UI narrows the default view to one root at a time. */
export const CHORD_ITEMS: readonly LibraryItem[] = CHORD_ROOTS.flatMap((root) =>
  CHORD_CATALOG.map((definition) => chordItem({ root, definitionId: definition.id, inversion: 0 })!),
);

/** Convenience for code that wants a checked catalog id without widening it to string. */
export const chordRef = (root: ChordRoot, definitionId: ChordId, inversion = 0): ChordRef => ({ root, definitionId, inversion });
