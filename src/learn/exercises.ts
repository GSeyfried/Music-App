import { renderChord, type ChordRoot } from "../library/chords";
import type { ChordRef } from "../library/types";
import { formatName, keyFifthsOf, midiOf, scaleTonicName, spellMidi, spellScaleFromPc } from "../music/spelling";
import { arpeggioNotes } from "../practice/arpeggio";
import { descendingIntervals, SCALE_INTERVALS, scaleName, scaleNotes } from "../practice/scales";
import type { ScaleKind } from "../practice/types";
import { diatonicChords, type SetChord } from "../theory/chordSources";
import { fitToKeyboard, type Hand, type LearnSong, type SongChord, type SongMeasure, type SongNote } from "./song";
import { harmonyOf } from "./harmony";

/** A chord label that is already a Roman numeral ("vi", "V7", "♭VII"). */
const ROMAN_LIKE = /^[♭♯b#]?[ivIV]+(?![a-z])/;

export type ExerciseHands = "right" | "left" | "both";
export type ExerciseNoteValue = "quarter" | "eighth" | "sixteenth";
export type ExerciseDirection = "up" | "down" | "upDown";
export type ProgressionId = "I-V-vi-IV" | "ii-V-I" | "I-vi-IV-V" | "12-bar-blues" | "i-VI-III-VII";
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

const progressionDegrees: Record<Exclude<ProgressionId, "12-bar-blues">, number[]> = {
  "I-V-vi-IV": [0, 4, 5, 3],
  "ii-V-I": [1, 4, 0],
  "I-vi-IV-V": [0, 5, 3, 4],
  "i-VI-III-VII": [0, 5, 2, 6],
};

function progressionChords(tonic: number, id: ProgressionId): SetChord[] {
  const minor = id === "i-VI-III-VII";
  const tonicName = scaleTonicName(tonic, minor ? "minor" : "major");
  const scale = diatonicChords(tonicName, minor ? "minor" : "major", false, "natural");
  if (id !== "12-bar-blues") return progressionDegrees[id].map((degree) => scale[degree]).filter(Boolean);
  const degrees = [0, 0, 0, 0, 3, 3, 0, 0, 4, 3, 0, 4];
  return degrees.map((degree) => ({ ref: { ...scale[degree].ref, definitionId: "dominant-7", inversion: 0 }, label: ["I7", "IV7", "V7"][degree === 0 ? 0 : degree === 3 ? 1 : 2] }));
}

export function generateProgressionExercise(spec: ProgressionExerciseSpec, supplied?: readonly SetChord[]): LearnSong {
  const qpm = spec.qpm ?? 60;
  const chords = supplied?.length ? [...supplied] : progressionChords(spec.tonic, spec.progression);
  if (!chords.length) throw new Error("No playable chords were found");
  const drafts: DraftNote[] = [];
  const markers: LearnSong["markers"] = [];
  const minorKey = spec.progression === "i-VI-III-VII";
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
  const title = supplied?.length ? "Song chord chart" : `${spec.progression} in ${formatName(scaleTonicName(spec.tonic, spec.progression === "i-VI-III-VII" ? "minor" : "major"))}`;
  return { ...finishSong(title, qpm, drafts, markers, chords.length, fifths, minorKey), chords: labels };
}

export const EXERCISE_CHORD_ROOTS: readonly ChordRoot[] = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
