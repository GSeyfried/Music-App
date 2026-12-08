// Spelled chords for theory exercises and labels (docs/projects/music-theory README ›
// Chord and inversion exercises). Each chord tone is spelled as a chord degree relative
// to the named root, so E♭ minor contains G♭ (not F♯) and F♯ major contains A♯ (not B♭).

import { formatName, midiOf, pitchClassOf, sameSpelling, spellAbove, type PitchName, type SpelledPitch } from "./spelling";

export type ChordQuality = "major" | "minor" | "diminished" | "augmented" | "sus2" | "sus4" | "dominant7" | "major7" | "minor7" | "halfDiminished7" | "diminished7";

/** [letter steps, semitones] above the root for each tone, root first. */
export const CHORD_DEGREES: Record<ChordQuality, readonly (readonly [number, number])[]> = {
  major: [[0, 0], [2, 4], [4, 7]],
  minor: [[0, 0], [2, 3], [4, 7]],
  diminished: [[0, 0], [2, 3], [4, 6]],
  augmented: [[0, 0], [2, 4], [4, 8]],
  sus2: [[0, 0], [1, 2], [4, 7]],
  sus4: [[0, 0], [3, 5], [4, 7]],
  dominant7: [[0, 0], [2, 4], [4, 7], [6, 10]],
  major7: [[0, 0], [2, 4], [4, 7], [6, 11]],
  minor7: [[0, 0], [2, 3], [4, 7], [6, 10]],
  halfDiminished7: [[0, 0], [2, 3], [4, 6], [6, 10]],
  diminished7: [[0, 0], [2, 3], [4, 6], [6, 9]],
};

export const CHORD_QUALITY_LABEL: Record<ChordQuality, string> = {
  major: "major",
  minor: "minor",
  diminished: "diminished",
  augmented: "augmented",
  sus2: "sus2",
  sus4: "sus4",
  dominant7: "dominant 7th",
  major7: "major 7th",
  minor7: "minor 7th",
  halfDiminished7: "half-diminished 7th",
  diminished7: "diminished 7th",
};

const SYMBOL_SUFFIX: Record<ChordQuality, string> = {
  major: "",
  minor: "m",
  diminished: "°",
  augmented: "+",
  sus2: "sus2",
  sus4: "sus4",
  dominant7: "7",
  major7: "maj7",
  minor7: "m7",
  halfDiminished7: "ø7",
  diminished7: "°7",
};

export const INVERSION_LABEL = ["root position", "1st inversion", "2nd inversion", "3rd inversion"] as const;

export interface ChordSpec {
  root: PitchName;
  quality: ChordQuality;
  /** 0 = root position; must be < number of tones. */
  inversion: number;
}

export interface VoicedChord extends ChordSpec {
  /** Written pitches, lowest first (closed position above the bass). */
  pitches: SpelledPitch[];
  midis: number[];
}

export const toneCount = (q: ChordQuality) => CHORD_DEGREES[q].length;

/** The chord's spelled pitch names in root-position order. */
export function chordToneNames(root: PitchName, quality: ChordQuality): PitchName[] {
  return CHORD_DEGREES[quality].map(([l, s]) => {
    const { letter, alter } = spellAbove({ ...root, octave: 4 }, l, s);
    return { letter, alter };
  });
}

/**
 * Voice a chord in closed position with its bass tone as close as possible to `bassTarget`
 * (a MIDI note), e.g. ~48 for bass clef or ~62 for treble.
 */
export function voiceChord(spec: ChordSpec, bassTarget = 60): VoicedChord {
  const degrees = CHORD_DEGREES[spec.quality];
  const inv = Math.max(0, Math.min(spec.inversion, degrees.length - 1));
  // Root position from root at octave 4, then lift the first `inv` tones by an octave.
  const rootPos = degrees.map(([l, s]) => spellAbove({ ...spec.root, octave: 4 }, l, s));
  const ordered = [...rootPos.slice(inv), ...rootPos.slice(0, inv).map((p) => ({ ...p, octave: p.octave + 1 }))];
  // Shift whole octaves so the bass lands nearest bassTarget.
  const shift = Math.round((bassTarget - midiOf(ordered[0])) / 12);
  const pitches = ordered.map((p) => ({ ...p, octave: p.octave + shift }));
  return { ...spec, inversion: inv, pitches, midis: pitches.map(midiOf) };
}

export function chordSymbol(spec: ChordSpec): string {
  const base = `${formatName(spec.root)}${SYMBOL_SUFFIX[spec.quality]}`;
  if (!spec.inversion) return base;
  const bass = chordToneNames(spec.root, spec.quality)[spec.inversion];
  return `${base}/${formatName(bass)}`;
}

export function chordLongName(spec: ChordSpec): string {
  return `${formatName(spec.root)} ${CHORD_QUALITY_LABEL[spec.quality]} · ${INVERSION_LABEL[spec.inversion]}`;
}

export const sameChord = (a: ChordSpec, b: ChordSpec) => sameSpelling(a.root, b.root) && a.quality === b.quality && a.inversion === b.inversion;

/** Same sounding notes and bass (e.g. D♭ major vs C♯ major) — "same piano keys, different spelling". */
export function enharmonicChord(a: ChordSpec, b: ChordSpec): boolean {
  const pcs = (c: ChordSpec) => chordToneNames(c.root, c.quality).map(pitchClassOf);
  const pa = pcs(a);
  const pb = pcs(b);
  return pa.length === pb.length && pa[a.inversion] === pb[b.inversion] && [...pa].sort().join() === [...pb].sort().join();
}

const sortedPcs = (midis: number[]) => [...new Set(midis.map((m) => ((m % 12) + 12) % 12))].sort((x, y) => x - y);

export type ChordComparison =
  | { kind: "exact" }
  /** Right pitch classes and bass, different octaves/spacing. */
  | { kind: "voicing" }
  /** Right chord, different bass. */
  | { kind: "inversion" }
  /** Some other chord (or not a chord) — `heard` names what was built when recognisable. */
  | { kind: "different"; heard: { rootPc: number; quality: ChordQuality; bassPc: number } | null };

/** Compare played/selected keys against a voiced target. */
export function compareChord(played: number[], target: VoicedChord): ChordComparison {
  const p = [...played].sort((a, b) => a - b);
  if (p.length === target.midis.length && p.every((m, i) => m === target.midis[i])) return { kind: "exact" };
  const targetPcs = sortedPcs(target.midis);
  const playedPcs = sortedPcs(p);
  if (p.length && targetPcs.join() === playedPcs.join()) {
    return ((p[0] % 12) + 12) % 12 === ((target.midis[0] % 12) + 12) % 12 ? { kind: "voicing" } : { kind: "inversion" };
  }
  return { kind: "different", heard: identifyPcs(p) };
}

/** Recognise a pitch-class set as one of the supported qualities (exact match only). */
export function identifyPcs(midis: number[]): { rootPc: number; quality: ChordQuality; bassPc: number } | null {
  if (!midis.length) return null;
  const pcs = sortedPcs(midis).join();
  const bassPc = ((Math.min(...midis) % 12) + 12) % 12;
  // Prefer the reading whose root is the bass, then the plain triads/sevenths over sus chords.
  const order: ChordQuality[] = ["major", "minor", "diminished", "dominant7", "major7", "minor7", "halfDiminished7", "diminished7", "augmented", "sus4", "sus2"];
  for (const preferBass of [true, false]) {
    for (const quality of order) {
      for (let rootPc = 0; rootPc < 12; rootPc++) {
        if (preferBass && rootPc !== bassPc) continue;
        const set = sortedPcs(CHORD_DEGREES[quality].map(([, s]) => rootPc + s)).join();
        if (set === pcs) return { rootPc, quality, bassPc };
      }
    }
  }
  return null;
}

/** True when every tone is spellable with at most `maxAlter` accidentals (1 = no doubles). */
export const spellableWithin = (spec: ChordSpec, maxAlter = 1) => chordToneNames(spec.root, spec.quality).every((p) => Math.abs(p.alter) <= maxAlter);
