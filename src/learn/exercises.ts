import { isChordRoot, renderChord, type ChordRoot } from "../library/chords";
import type { ChordRef } from "../library/types";
import { formatName, keyFifthsOf, midiOf, scaleTonicName, spellMidi, spellScaleFromPc } from "../music/spelling";
import { arpeggioNotes } from "../practice/arpeggio";
import { descendingIntervals, SCALE_INTERVALS, scaleName, scaleNotes } from "../practice/scales";
import type { ScaleKind } from "../practice/types";
import { diatonicChords, rootString, type SetChord } from "../theory/chordSources";
import { CHORD_CATALOG } from "../library/generatedChordCatalog";
import { fitToKeyboard, type Hand, type LearnSong, type SongChord, type SongMeasure, type SongNote } from "./song";
import { harmonyOf } from "./harmony";

/** A chord label that is already a Roman numeral ("vi", "V7", "♭VII"). */
const ROMAN_LIKE = /^[♭♯b#]?[ivIV]+(?![a-z])/;

export type ExerciseHands = "right" | "left" | "both";
export type ExerciseNoteValue = "quarter" | "eighth" | "sixteenth";
export type ExerciseDirection = "up" | "down" | "upDown";
export type ProgressionId = "I-V-vi-IV" | "ii-V-I" | "I-vi-IV-V" | "12-bar-blues" | "i-VI-III-VII" | "custom";
export type LeftHandPattern = "root" | "broken";

export interface ScaleExerciseSpec {
  tonic: number;
  kind: ScaleKind;
  octaves: 1 | 2;
  direction: ExerciseDirection;
  hands: ExerciseHands;
  noteValue: ExerciseNoteValue;
  qpm?: number;
}

export interface ArpeggioExerciseSpec {
  chord: ChordRef;
  inversions: "all" | number;
  octaves: 1 | 2;
  hands: ExerciseHands;
  noteValue: ExerciseNoteValue;
  qpm?: number;
}

export interface ProgressionExerciseSpec {
  tonic: number;
  progression: ProgressionId;
  /** With progression "custom": numerals or chord names (parseProgression). */
  custom?: string;
  leftHand: LeftHandPattern;
  qpm?: number;
}

const NOTE_BEATS: Record<ExerciseNoteValue, number> = { quarter: 1, eighth: 0.5, sixteenth: 0.25 };
const RANGE: [number, number] = [48, 108];

type DraftNote = Omit<SongNote, "index" | "measure"> & { measure?: number };

function finishSong(title: string, qpm: number, drafts: DraftNote[], markers: LearnSong["markers"], measureCount?: number, keyFifths = 0, keyMinor = false): LearnSong {
  const secondsPerBeat = 60 / qpm;
  const lastBeat = drafts.reduce((end, note) => Math.max(end, note.end / secondsPerBeat), 0);
  const count = Math.max(1, measureCount ?? Math.ceil(lastBeat / 4));
  const measures: SongMeasure[] = Array.from({ length: count }, (_, order) => {
    const start = order * 4 * secondsPerBeat;
    return { order, measure: order, label: String(order + 1), start, end: start + 4 * secondsPerBeat, beats: [0, 1, 2, 3].map((beat) => start + beat * secondsPerBeat), time: { beats: 4, beatType: 4 }, keyFifths, keyMinor };
  });
  const notes = drafts
    .map((note) => ({ ...note, measure: note.measure ?? Math.min(count - 1, Math.floor(note.start / secondsPerBeat / 4)) }))
    .sort((a, b) => a.start - b.start || a.midi - b.midi)
    .map((note, index) => ({ ...note, index }));
  const pitches = notes.map((note) => note.midi);
  const song: LearnSong = { title, notes, measures, pedals: [], markers, duration: measures[count - 1].end, qpm, low: Math.min(...pitches), high: Math.max(...pitches) };
  return fitToKeyboard(song, RANGE[0], RANGE[1], "shift").song;
}

function scaleRun(spec: ScaleExerciseSpec, direction: "up" | "down") {
  const octave = spec.hands === "left" ? 3 : 4;
  // Reuse the established one-octave scale generator, extending its interval pattern for octave two.
  const first = scaleNotes(spec.tonic, spec.kind, octave, "up");
  const up = spec.octaves === 1 ? first : [...first.slice(0, -1), ...first.map((midi) => midi + 12)];
  if (direction === "up") return up;
  const base = 12 * (octave + 1) + ((spec.tonic % 12) + 12) % 12;
  const downOne = [base + 12, ...[...descendingIntervals(spec.kind)].reverse().map((step) => base + step)];
  return spec.octaves === 1 ? downOne : [...downOne.map((midi) => midi + 12), ...downOne.slice(1)];
}

export function generateScaleExercise(spec: ScaleExerciseSpec): LearnSong {
  const qpm = spec.qpm ?? 60;
  const beat = NOTE_BEATS[spec.noteValue];
  const directions: ("up" | "down")[] = spec.direction === "upDown" ? ["up", "down"] : [spec.direction];
  const drafts: DraftNote[] = [];
  const markers: LearnSong["markers"] = [];
  let cursor = 0;
  const tonicMidi = 60 + ((spec.tonic % 12) + 12) % 12;
  const spelled = spellScaleFromPc(tonicMidi, spec.kind, SCALE_INTERVALS[spec.kind]);
  const labelFor = (midi: number) => formatName(spelled.find((pitch) => ((midiOf(pitch) - midi) % 12 + 12) % 12 === 0) ?? spellMidi(midi));
  for (const direction of directions) {
    if (cursor % 4) cursor += 4 - (cursor % 4);
    markers.push({ measure: Math.floor(cursor / 4), name: direction === "up" ? "Up" : "Down" });
    const right = scaleRun({ ...spec, hands: "right" }, direction);
    const hands: { hand: Hand; notes: number[] }[] = spec.hands === "both"
      ? [{ hand: "right", notes: right }, { hand: "left", notes: right.map((midi) => midi - 12) }]
      : [{ hand: spec.hands, notes: scaleRun(spec, direction) }];
    const length = Math.max(...hands.map((entry) => entry.notes.length));
    for (const entry of hands) entry.notes.forEach((midi, index) => drafts.push({ midi, start: (cursor + index * beat) * 60 / qpm, end: (cursor + (index + 0.9) * beat) * 60 / qpm, hand: entry.hand, velocity: 82, beats: beat, label: labelFor(midi) }));
    cursor += length * beat;
  }
  const tonicName = scaleTonicName(spec.tonic, spec.kind.toLowerCase().includes("minor") ? "minor" : "major");
  return finishSong(scaleName(spec.tonic, spec.kind), qpm, drafts, markers, undefined, keyFifthsOf(tonicName, spec.kind.toLowerCase().includes("minor") ? "minor" : "major") ?? 0, spec.kind.toLowerCase().includes("minor"));
}

function extendArpeggio(notes: number[], octaves: 1 | 2): number[] {
  if (octaves === 1) return notes;
  const peak = Math.max(...notes);
  const upEnd = notes.indexOf(peak);
  const up = notes.slice(0, upEnd + 1);
  const twoUp = [...up.slice(0, -1), ...up.map((midi) => midi + 12)];
  return [...twoUp, ...twoUp.slice(0, -1).reverse()];
}

export function generateArpeggioExercise(spec: ArpeggioExerciseSpec): LearnSong {
  const root = renderChord({ ...spec.chord, inversion: 0 }, 4);
  if (!root) throw new Error("Unknown chord");
  const inversionCount = root.tones.length;
  const inversions = spec.inversions === "all" ? Array.from({ length: inversionCount }, (_, i) => i) : [Math.max(0, Math.min(inversionCount - 1, spec.inversions))];
  const qpm = spec.qpm ?? 60;
  const beat = NOTE_BEATS[spec.noteValue];
  const drafts: DraftNote[] = [];
  const markers: LearnSong["markers"] = [];
  let cursor = 0;
  for (const inversion of inversions) {
    if (cursor % 4) cursor += 4 - (cursor % 4);
    const chord = renderChord({ ...spec.chord, inversion }, 4)!;
    markers.push({ measure: Math.floor(cursor / 4), name: inversion === 0 ? `${chord.symbol} · Root` : `${chord.symbol} · Inversion ${inversion}` });
    const right = extendArpeggio(arpeggioNotes(chord, null), spec.octaves);
    const hands: { hand: Hand; notes: number[] }[] = spec.hands === "both" ? [{ hand: "right", notes: right }, { hand: "left", notes: right.map((midi) => midi - 12) }] : [{ hand: spec.hands, notes: spec.hands === "left" ? right.map((midi) => midi - 12) : right }];
    for (const entry of hands) entry.notes.forEach((midi, index) => drafts.push({ midi, start: (cursor + index * beat) * 60 / qpm, end: (cursor + (index + 0.9) * beat) * 60 / qpm, hand: entry.hand, velocity: 82, beats: beat, label: chord.tones.find((tone) => ((tone.midi - midi) % 12 + 12) % 12 === 0)?.label.replace(/-?\d+$/, "") }));
    cursor += right.length * beat;
  }
  return finishSong(`${root.symbol} arpeggios`, qpm, drafts, markers);
}

// ---- Every key / every type ----------------------------------------------------------

/** Circle-of-fifths order of tonic pitch classes, starting from C. */
export const CIRCLE_OF_FIFTHS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5] as const;

/** The circle of fifths starting at `tonic`. */
export const circleFrom = (tonic: number) => {
  const i = CIRCLE_OF_FIFTHS.indexOf((((tonic % 12) + 12) % 12) as (typeof CIRCLE_OF_FIFTHS)[number]);
  return [...CIRCLE_OF_FIFTHS.slice(i), ...CIRCLE_OF_FIFTHS.slice(0, i)];
};

/**
 * Play several generated exercises one after another, each starting on a new
 * measure and marked as its own section (`name`), so one key or type can be looped.
 */
export function concatExercises(parts: readonly { name: string; song: LearnSong }[], title: string): LearnSong {
  let offset = 0;
  let measureBase = 0;
  const notes: SongNote[] = [];
  const measures: SongMeasure[] = [];
  const markers: LearnSong["markers"] = [];
  const chords: SongChord[] = [];
  for (const { name, song } of parts) {
    markers.push({ measure: measureBase, name });
    for (const m of song.measures) measures.push({ ...m, order: measureBase + m.order, measure: measureBase + m.measure, label: String(measureBase + m.order + 1), start: m.start + offset, end: m.end + offset, beats: m.beats.map((b) => b + offset) });
    for (const n of song.notes) notes.push({ ...n, start: n.start + offset, end: n.end + offset, measure: n.measure + measureBase });
    for (const c of song.chords ?? []) chords.push({ ...c, time: c.time + offset, end: c.end + offset });
    offset += song.duration;
    measureBase += song.measures.length;
  }
  notes.sort((a, b) => a.start - b.start || a.midi - b.midi).forEach((n, i) => (n.index = i));
  const pitches = notes.map((n) => n.midi);
  return { title, notes, measures, pedals: [], markers, duration: offset, qpm: parts[0]?.song.qpm ?? 60, low: pitches.length ? Math.min(...pitches) : null, high: pitches.length ? Math.max(...pitches) : null, ...(chords.length ? { chords } : {}) };
}

// ---- Custom progressions ------------------------------------------------------------------

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10];
const NUMERALS = ["vii", "iii", "vi", "iv", "ii", "v", "i"];
const NUMERAL_DEGREE: Record<string, number> = { i: 0, ii: 1, iii: 2, iv: 3, v: 4, vi: 5, vii: 6 };
const LETTER_PCS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Chord suffix ("m7", "maj7", "sus4", "") → catalog id, from each definition's suffix and aliases. */
const SUFFIX_ID: ReadonlyMap<string, string> = (() => {
  const m = new Map<string, string>();
  for (const d of CHORD_CATALOG) for (const s of [d.symbolSuffix, ...d.aliases]) if (!m.has(s)) m.set(s, d.id);
  m.set("", "major");
  return m;
})();

export interface ParsedProgression {
  chords: SetChord[];
  /** Numerals starting on a lowercase i: the key is minor (natural-minor degrees). */
  minor: boolean;
  /** Tokens that could not be read. */
  errors: string[];
}

const accidentalShift = (a: string) => (a === "b" || a === "♭" ? -1 : a === "#" || a === "♯" ? 1 : 0);

/**
 * A custom progression: Roman numerals in the key ("I vi ii V7", "i bVI bIII
 * bVII", "ii7 V7 Imaj7", "vii°") or chord names ("C Am F G7"), separated by
 * spaces, commas, dashes or bars. Uppercase numerals are major, lowercase
 * minor; ° diminished, ø half-diminished, + augmented; other suffixes come
 * from the chord catalog (7, maj7, sus4, 9…).
 */
export function parseProgression(text: string, tonic: number): ParsedProgression {
  const tokens = text.split(/[\s,|–—-]+/).map((t) => t.trim()).filter(Boolean);
  const firstRoman = tokens[0]?.match(/^[b♭#♯]?([ivIV]+)/);
  const minor = !!firstRoman && firstRoman[1] === "i";
  const steps = minor ? MINOR_STEPS : MAJOR_STEPS;
  const fifths = keyFifthsOf(scaleTonicName(tonic, minor ? "minor" : "major"), minor ? "minor" : "major") ?? 0;
  const rootName = (pc: number): ChordRoot => {
    const name = rootString(spellMidi(60 + (((pc % 12) + 12) % 12), { keyFifths: fifths }));
    return (isChordRoot(name) ? name : EXERCISE_CHORD_ROOTS[((pc % 12) + 12) % 12]) as ChordRoot;
  };
  const lookup = (suffix: string): string | undefined => SUFFIX_ID.get(suffix) ?? SUFFIX_ID.get(suffix.replace("maj", "Maj")) ?? SUFFIX_ID.get(suffix.toLowerCase());
  const chords: SetChord[] = [];
  const errors: string[] = [];
  for (const token of tokens) {
    const roman = token.match(/^([b♭#♯]?)(vii|iii|vi|iv|ii|v|i|VII|III|VI|IV|II|V|I)(.*)$/);
    if (roman && NUMERALS.includes(roman[2].toLowerCase())) {
      const [, acc, num, rest] = roman;
      const lower = num === num.toLowerCase();
      // A written ♭/♯ is relative to the major scale (i ♭VI ♭III ♭VII); without one, the key's own degree.
      const pc = tonic + (acc ? MAJOR_STEPS : steps)[NUMERAL_DEGREE[num.toLowerCase()]] + accidentalShift(acc);
      const r = rest.replace("o", "°");
      let id: string | undefined;
      if (r === "") id = lower ? "minor" : "major";
      else if (r === "°") id = "diminished";
      else if (r === "°7") id = "diminished-7";
      else if (r === "ø" || r === "ø7") id = "half-diminished-7";
      else if (r === "+") id = "augmented";
      else if (r === "7") id = lower ? "minor-7" : "dominant-7";
      else id = (lower && !/^(m|°|ø|\+)/.test(r) ? lookup(`m${r}`) : undefined) ?? lookup(r);
      if (!id) {
        errors.push(token);
        continue;
      }
      chords.push({ ref: { root: rootName(pc), definitionId: id, inversion: 0 }, label: `${acc.replace("b", "♭").replace("#", "♯")}${num}${rest}` });
      continue;
    }
    const name = token.match(/^([A-G])([b♭#♯]?)(.*)$/);
    const id = name ? lookup(name[3]) : undefined;
    if (!name || !id) {
      errors.push(token);
      continue;
    }
    const pc = LETTER_PCS[name[1]] + accidentalShift(name[2]);
    const written = `${name[1]}${name[2].replace("♭", "b").replace("♯", "#")}`;
    chords.push({ ref: { root: (isChordRoot(written) ? written : rootName(pc)) as ChordRoot, definitionId: id, inversion: 0 }, label: "" });
  }
  return { chords, minor, errors };
}

const progressionDegrees: Record<Exclude<ProgressionId, "12-bar-blues" | "custom">, number[]> = {
  "I-V-vi-IV": [0, 4, 5, 3],
  "ii-V-I": [1, 4, 0],
  "I-vi-IV-V": [0, 5, 3, 4],
  "i-VI-III-VII": [0, 5, 2, 6],
};

function progressionChords(tonic: number, id: ProgressionId): SetChord[] {
  const minor = id === "i-VI-III-VII";
  const tonicName = scaleTonicName(tonic, minor ? "minor" : "major");
  const scale = diatonicChords(tonicName, minor ? "minor" : "major", false, "natural");
  if (id === "custom") return [];
  if (id !== "12-bar-blues") return progressionDegrees[id].map((degree) => scale[degree]).filter(Boolean);
  const degrees = [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4];
  return degrees.map((degree) => ({ ref: { ...scale[degree].ref, definitionId: "dominant-7", inversion: 0 }, label: ["I7", "IV7", "V7"][degree === 0 ? 0 : degree === 3 ? 1 : 2] }));
}

export function generateProgressionExercise(spec: ProgressionExerciseSpec, supplied?: readonly SetChord[]): LearnSong {
  const qpm = spec.qpm ?? 60;
  const custom = !supplied?.length && spec.progression === "custom" ? parseProgression(spec.custom ?? "", spec.tonic) : null;
  const chords = supplied?.length ? [...supplied] : custom ? custom.chords : progressionChords(spec.tonic, spec.progression);
  if (!chords.length) throw new Error("No playable chords were found");
  const drafts: DraftNote[] = [];
  const markers: LearnSong["markers"] = [];
  const minorKey = custom ? custom.minor : spec.progression === "i-VI-III-VII";
  const fifths = keyFifthsOf(scaleTonicName(spec.tonic, minorKey ? "minor" : "major"), minorKey ? "minor" : "major") ?? 0;
  const labels: SongChord[] = [];
  chords.forEach((entry, measure) => {
    const chord = renderChord(entry.ref, 4);
    if (!chord) return;
    markers.push({ measure, name: chord.symbol });
    // The number: the progression's own Roman numeral, else worked out in the key.
    const numeral = ROMAN_LIKE.test(entry.label) ? entry.label : (harmonyOf(chord.midis, fifths, minorKey)?.roman ?? "");
    labels.push({ time: (measure * 4 * 60) / qpm, end: ((measure * 4 + 4) * 60) / qpm, name: chord.symbol, numeral });
    chord.tones.forEach((tone) => drafts.push({ midi: tone.midi, start: measure * 4 * 60 / qpm, end: (measure * 4 + 3.8) * 60 / qpm, hand: "right", velocity: 78, beats: 4, label: tone.label.replace(/-?\d+$/, ""), measure }));
    const rootPc = chord.tones.find((tone) => tone.degree === "1")?.midi ?? chord.midis[0];
    let bass = rootPc;
    while (bass > 52) bass -= 12;
    while (bass < 48) bass += 12;
    const pattern = spec.leftHand === "broken" ? [bass, bass + 7, bass + 12, bass + 7] : [bass];
    pattern.forEach((midi, beat) => drafts.push({ midi, start: (measure * 4 + (spec.leftHand === "broken" ? beat : 0)) * 60 / qpm, end: (measure * 4 + (spec.leftHand === "broken" ? beat + 0.9 : 3.8)) * 60 / qpm, hand: "left", velocity: 74, beats: spec.leftHand === "broken" ? 1 : 4, label: formatName(spellMidi(midi)), measure }));
  });
  const keyName = `${formatName(scaleTonicName(spec.tonic, minorKey ? "minor" : "major"))}${minorKey ? " minor" : ""}`;
  const title = supplied?.length ? "Song chord chart" : custom ? `${chords.map((c) => c.label || renderChord(c.ref, 4)?.symbol).join("–")} in ${keyName}` : `${spec.progression} in ${keyName}`;
  return { ...finishSong(title, qpm, drafts, markers, chords.length, fifths, minorKey), chords: labels };
}

export const EXERCISE_CHORD_ROOTS: readonly ChordRoot[] = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
