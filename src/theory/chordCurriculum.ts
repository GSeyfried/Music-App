// Generated chord/inversion curriculum (docs/projects/music-theory README › Chord and
// inversion exercises, Curriculum settings). Replaces the old hard-coded CHORD_INVERSIONS.

import {
  CHORD_DEGREES,
  chordLongName as chordLong,
  chordSymbol,
  chordToneNames,
  enharmonicChord,
  sameChord,
  voiceChord,
  type ChordQuality,
  type ChordSpec,
  type VoicedChord,
} from "../music/chords";
import { LETTERS, letterIndex, type Letter, type PitchName } from "../music/spelling";

export type ChordDirection = "staffToKeyboard" | "staffToName" | "nameToKeyboard";
export type AccidentalKind = "natural" | "sharp" | "flat";

export const CHORD_DIRECTIONS: { value: ChordDirection; label: string }[] = [
  { value: "staffToKeyboard", label: "Staff → keys" },
  { value: "staffToName", label: "Staff → name" },
  { value: "nameToKeyboard", label: "Name → keys" },
];

export interface ChordPools {
  roots: Letter[];
  accidentals: AccidentalKind[];
  qualities: ChordQuality[];
  inversions: number[];
  /** Allow E♯, B♯, F♭ and C♭ as roots. */
  rareRoots: boolean;
}

const RARE_ROOTS = new Set(["E1", "B1", "F-1", "C-1"]);
const alterKind = (alter: number): AccidentalKind => (alter > 0 ? "sharp" : alter < 0 ? "flat" : "natural");

/** Every chord the pools allow. Chords needing double accidentals, or an accidental kind that is off, are left out. */
export function chordPool(pools: ChordPools): ChordSpec[] {
  const out: ChordSpec[] = [];
  const allowed = new Set(pools.accidentals);
  for (const letter of LETTERS) {
    if (!pools.roots.includes(letter)) continue;
    for (const alter of [0, 1, -1]) {
      if (!allowed.has(alterKind(alter))) continue;
      if (!pools.rareRoots && RARE_ROOTS.has(`${letter}${alter}`)) continue;
      const root: PitchName = { letter, alter };
      for (const quality of pools.qualities) {
        const tones = chordToneNames(root, quality);
        if (!tones.every((t) => Math.abs(t.alter) <= 1 && allowed.has(alterKind(t.alter)))) continue;
        for (const inversion of pools.inversions) {
          if (inversion < tones.length) out.push({ root, quality, inversion });
        }
      }
    }
  }
  return out;
}

/** Why the pool is empty, in words the settings sheet can show. */
export function emptyPoolReason(pools: ChordPools): string {
  if (!pools.roots.length) return "Choose at least one chord root.";
  if (!pools.qualities.length) return "Choose at least one chord quality.";
  if (!pools.inversions.length) return "Choose at least one inversion.";
  if (!pools.accidentals.length) return "Choose naturals, sharps or flats.";
  if (pools.inversions.every((i) => i >= 3) && pools.qualities.every((q) => CHORD_DEGREES[q].length < 4)) return "Third inversion needs a seventh chord quality.";
  return "No chord with these roots and qualities can be spelled with only the selected accidentals. Add sharps or flats, or another root.";
}

export interface ChordQuestion {
  chord: VoicedChord;
  direction: ChordDirection;
}

export function pick<T>(items: readonly T[], random = Math.random): T {
  return items[Math.floor(random() * items.length) % items.length];
}

/** A new question, avoiding an immediate repeat when the pool allows. */
export function nextChordQuestion(
  pool: ChordSpec[],
  directions: ChordDirection[],
  bassTarget: number,
  previous: ChordSpec | null,
  random = Math.random,
): ChordQuestion | null {
  if (!pool.length) return null;
  const candidates = pool.length > 1 && previous ? pool.filter((c) => !sameChord(c, previous)) : pool;
  const spec = pick(candidates, random);
  return { chord: voiceChord(spec, bassTarget), direction: pick(directions.length ? directions : ["staffToKeyboard" as const], random) };
}

const PARALLEL: Partial<Record<ChordQuality, ChordQuality[]>> = {
  major: ["minor", "augmented", "sus4"],
  minor: ["major", "diminished", "sus2"],
  diminished: ["minor", "augmented"],
  augmented: ["major", "diminished"],
  sus2: ["sus4", "major"],
  sus4: ["sus2", "major"],
  dominant7: ["major7", "minor7"],
  major7: ["dominant7", "minor7"],
  minor7: ["dominant7", "halfDiminished7"],
  halfDiminished7: ["diminished7", "minor7"],
  diminished7: ["halfDiminished7", "dominant7"],
};

/**
 * Plausible wrong answers for "name this chord" (README: another inversion, parallel quality,
 * diminished/augmented, a nearby root, naming the chord after its bass note — never random
 * unrelated chords). Returns `count` shuffled choices including `answer`.
 */
export function chordChoices(answer: ChordSpec, pool: ChordSpec[], count: number, includeEnharmonic: boolean, random = Math.random): ChordSpec[] {
  const tones = chordToneNames(answer.root, answer.quality);
  const candidates: ChordSpec[] = [];
  const add = (c: ChordSpec) => {
    if (c.inversion >= CHORD_DEGREES[c.quality].length) return;
    if (!chordToneNames(c.root, c.quality).every((t) => Math.abs(t.alter) <= 1)) return;
    candidates.push(c);
  };
  // 1. Same chord, other inversions.
  for (let i = 0; i < tones.length; i++) if (i !== answer.inversion) add({ ...answer, inversion: i });
  // 2. Parallel / neighbouring qualities on the same root and inversion.
  for (const q of PARALLEL[answer.quality] ?? []) add({ ...answer, quality: q });
  // 3. Named after the bass note (the classic inversion mistake).
  if (answer.inversion) add({ root: tones[answer.inversion], quality: answer.quality, inversion: 0 });
  // 4. Nearby roots by letter, same quality and inversion.
  for (const step of [1, -1, 2, -2]) {
    const letter = LETTERS[(letterIndex(answer.root.letter) + step + 7) % 7];
    add({ ...answer, root: { letter, alter: answer.root.alter } });
  }
  // 5. Same keys, different spelling (only when the exercise grades spelling).
  if (includeEnharmonic) {
    for (const c of pool) if (!sameChord(c, answer) && enharmonicChord(c, answer)) candidates.unshift(c);
  }
  const seen = new Set([chordSymbol(answer) + answer.quality]);
  const unique: ChordSpec[] = [];
  for (const c of candidates) {
    const key = chordSymbol(c) + c.quality;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(c);
  }
  // Keep the closest confusions first, with a little variety among equals.
  const picked = unique.slice(0, Math.max(0, count - 1) + 2).sort(() => random() - 0.5).slice(0, Math.max(0, count - 1));
  return [answer, ...picked].sort(() => random() - 0.5);
}

export type EnharmonicAnswers = "contextual" | "strict" | "accept";

/** Grade a "name this chord" choice. */
export function gradeChordName(choice: ChordSpec, answer: ChordSpec, policy: EnharmonicAnswers): { correct: boolean; text: string } {
  const name = `${chordSymbol(answer)} (${chordLong(answer)})`;
  if (sameChord(choice, answer)) return { correct: true, text: `You found it — ${name}.` };
  if (enharmonicChord(choice, answer)) {
    // A name exercise grades spelling unless the learner chose to accept equivalents.
    if (policy === "accept") return { correct: true, text: `Accepted — same piano keys. As written it is ${name}.` };
    return { correct: false, text: `Same piano keys, different spelling — read the letter names on the staff.` };
  }
  if (sameSpellingRootQuality(choice, answer)) return { correct: false, text: `Right chord, different inversion — look at which chord tone is in the bass.` };
  if (choice.inversion === 0 && answer.inversion && chordToneNames(answer.root, answer.quality)[answer.inversion].letter === choice.root.letter) {
    return { correct: false, text: `Keep looking — the lowest note is not always the root. Stack the notes in thirds to find it.` };
  }
  if (choice.root.letter === answer.root.letter && choice.root.alter === answer.root.alter) return { correct: false, text: `Right root — now check the third and fifth to find the quality.` };
  return { correct: false, text: `Keep looking — stack the notes in thirds; the bottom of the stack is the root.` };
}

const sameSpellingRootQuality = (a: ChordSpec, b: ChordSpec) => a.root.letter === b.root.letter && a.root.alter === b.root.alter && a.quality === b.quality;
