// Generated chord curriculum over the shared chord catalog (docs/projects/music-theory
// README › Chord translation exercise, Curriculum settings; CHORD_CATALOG.md). Chords are
// ChordRefs resolved by renderChord; nothing here re-defines chord formulas.

import { shuffle } from "../lib/shuffle";
import { chordDefinition, isChordRoot, renderChord, type RenderedChord } from "../library/chords";
import { CHORD_CATALOG } from "../library/generatedChordCatalog";
import type { ChordRef } from "../library/types";
import { LETTERS, letterIndex, type Letter } from "../music/spelling";

export type AccidentalKind = "natural" | "sharp" | "flat";
/** Representations in the chord translation exercise; exactly one is the prompt. */
export type ChordSurface = "staff" | "name" | "piano" | "sound";

export const CHORD_SURFACES: { value: ChordSurface; label: string }[] = [
  { value: "staff", label: "Staff" },
  { value: "name", label: "Name" },
  { value: "piano", label: "Piano" },
  { value: "sound", label: "Sound" },
];

/** Catalog families offered as curriculum qualities (inversion drills need stackable chords). */
export const CURRICULUM_FAMILIES = new Set(["triad", "suspended", "sixth", "seventh"]);
export const CURRICULUM_QUALITIES = CHORD_CATALOG.filter((d) => CURRICULUM_FAMILIES.has(d.family));

export interface ChordPools {
  roots: Letter[];
  accidentals: AccidentalKind[];
  /** Catalog definition ids. */
  qualities: string[];
  inversions: number[];
  /** Allow E♯, B♯, F♭ and C♭ as roots. */
  rareRoots: boolean;
  /** Allow chord tones with double sharps/flats (D♯ major's F𝄪). Roots stay single-accidental. */
  doubleAccidentals?: boolean;
}

const RARE_ROOTS = new Set(["E#", "B#", "Fb", "Cb"]);
const alterKind = (alter: number): AccidentalKind => (alter > 0 ? "sharp" : alter < 0 ? "flat" : "natural");

export { toPitch } from "../music/spelling";

/** Every chord the pools allow. Chords needing double accidentals, or an accidental kind that is off, are left out. */
export function chordPool(pools: ChordPools): ChordRef[] {
  const out: ChordRef[] = [];
  const allowed = new Set(pools.accidentals);
  for (const letter of LETTERS) {
    if (!pools.roots.includes(letter)) continue;
    for (const suffix of ["", "#", "b"]) {
      const root = `${letter}${suffix}`;
      if (!isChordRoot(root) || !allowed.has(suffix === "#" ? "sharp" : suffix === "b" ? "flat" : "natural")) continue;
      if (!pools.rareRoots && RARE_ROOTS.has(root)) continue;
      for (const definitionId of pools.qualities) {
        const rendered = renderChord({ root, definitionId, inversion: 0 });
        const maxAlter = pools.doubleAccidentals ? 2 : 1;
        if (!rendered || !rendered.tones.every((t) => Math.abs(t.accidental) <= maxAlter && allowed.has(alterKind(t.accidental)))) continue;
        for (const inversion of pools.inversions) if (inversion < rendered.tones.length) out.push({ root, definitionId, inversion });
      }
    }
  }
  return out;
}

/** Why the pool is empty, in words the page can show. */
export function emptyPoolReason(pools: ChordPools): string {
  if (!pools.roots.length) return "Choose at least one chord root.";
  if (!pools.qualities.length) return "Choose at least one chord quality.";
  if (!pools.inversions.length) return "Choose at least one inversion.";
  if (!pools.accidentals.length) return "Choose naturals, sharps or flats.";
  const maxTones = Math.max(...pools.qualities.map((q) => chordDefinition(q)?.degrees.length ?? 0));
  if (pools.inversions.every((i) => i >= maxTones)) return "Third inversion needs a four-note quality such as a seventh chord.";
  return pools.doubleAccidentals
    ? "No chord with these roots and qualities fits the selected accidentals. Add sharps or flats, or another root."
    : "No chord with these roots and qualities can be spelled with only the selected accidentals. Add sharps or flats, another root, or allow double sharps and flats.";
}

/** Render a chord with its bass as close as possible to `bassTarget` (MIDI). */
export function voiceChord(ref: ChordRef, bassTarget = 60): RenderedChord | null {
  const probe = renderChord(ref, 4);
  if (!probe) return null;
  return renderChord(ref, 4 + Math.round((bassTarget - probe.midis[0]) / 12));
}

export const sameRef = (a: ChordRef, b: ChordRef) => a.root === b.root && a.definitionId === b.definitionId && a.inversion === b.inversion;

const pc = (m: number) => ((m % 12) + 12) % 12;
const pcSet = (midis: readonly number[]) => [...new Set(midis.map(pc))].sort((x, y) => x - y).join();

/** Same sounding notes and bass (D♭ major vs C♯ major) — "same piano keys, different spelling". */
export function enharmonicRef(a: ChordRef, b: ChordRef): boolean {
  const ra = renderChord(a, 4);
  const rb = renderChord(b, 4);
  return !!ra && !!rb && pc(ra.midis[0]) === pc(rb.midis[0]) && pcSet(ra.midis) === pcSet(rb.midis);
}

export function pick<T>(items: readonly T[], random = Math.random): T {
  return items[Math.floor(random() * items.length) % items.length];
}

/** A new chord, avoiding an immediate repeat when the pool allows. */
export function nextChord(pool: ChordRef[], bassTarget: number, previous: ChordRef | null, random = Math.random): RenderedChord | null {
  if (!pool.length) return null;
  const candidates = pool.length > 1 && previous ? pool.filter((c) => !sameRef(c, previous)) : pool;
  return voiceChord(pick(candidates, random), bassTarget);
}

export type ChordComparison =
  | { kind: "exact" }
  /** Right pitch classes and bass, different octaves/spacing. */
  | { kind: "voicing" }
  /** Right chord, different bass. */
  | { kind: "inversion" }
  | { kind: "different"; heard: { rootPc: number; definitionId: string } | null };

/** Compare played/selected keys against the target voicing. */
export function compareChord(played: number[], target: RenderedChord): ChordComparison {
  const p = [...played].sort((a, b) => a - b);
  if (p.length === target.midis.length && p.every((m, i) => m === target.midis[i])) return { kind: "exact" };
  if (p.length && pcSet(p) === pcSet(target.midis)) return pc(p[0]) === pc(target.midis[0]) ? { kind: "voicing" } : { kind: "inversion" };
  return { kind: "different", heard: identifyChord(p) };
}

/** Recognise played keys as a curriculum-family catalog chord, preferring the bass as root. */
export function identifyChord(midis: number[]): { rootPc: number; definitionId: string } | null {
  if (!midis.length) return null;
  const set = pcSet(midis);
  const bass = pc(Math.min(...midis));
  for (const preferBass of [true, false]) {
    for (const def of CURRICULUM_QUALITIES) {
      for (let rootPc = 0; rootPc < 12; rootPc++) {
        if (preferBass && rootPc !== bass) continue;
        if (pcSet(def.pitchClasses.map((s) => rootPc + s)) === set) return { rootPc, definitionId: def.id };
      }
    }
  }
  return null;
}

/** One-step semantic quality mutations (REFERENCE_CHECK: one explainable change per distractor). */
const NEIGHBOUR_QUALITIES: Record<string, string[]> = {
  major: ["minor", "augmented", "sus4"],
  minor: ["major", "diminished", "sus2"],
  diminished: ["minor", "augmented"],
  augmented: ["major", "diminished"],
  sus2: ["sus4", "major"],
  sus4: ["sus2", "major"],
  sixth: ["minor-sixth", "major-7"],
  "minor-sixth": ["sixth", "minor-7"],
  "major-7": ["dominant-7", "minor-7"],
  "minor-7": ["dominant-7", "half-diminished-7"],
  "dominant-7": ["major-7", "minor-7"],
  "half-diminished-7": ["diminished-7", "minor-7"],
  "diminished-7": ["half-diminished-7", "dominant-7"],
};

const playable = (ref: ChordRef, maxAlter: number) => {
  const r = isChordRoot(ref.root) ? renderChord(ref, 4) : null;
  return !!r && ref.inversion < r.tones.length && r.tones.every((t) => Math.abs(t.accidental) <= maxAlter);
};

/**
 * Plausible wrong answers: another inversion, a neighbouring quality, the chord named after its
 * bass note, a nearby root, or (when spelling is graded) the same keys spelled differently.
 * Returns `count` shuffled choices including `answer`.
 */
export function chordChoices(answer: ChordRef, pool: ChordRef[], count: number, includeEnharmonic: boolean, random = Math.random): ChordRef[] {
  const rendered = renderChord(answer, 4);
  if (!rendered) return [answer];
  // Distractors may be as heavily altered as the answer itself, never more.
  const maxAlter = Math.max(1, ...rendered.tones.map((t) => Math.abs(t.accidental)));
  const candidates: ChordRef[] = [];
  const add = (c: ChordRef) => playable(c, maxAlter) && candidates.push(c);
  for (let i = 0; i < rendered.tones.length; i++) if (i !== answer.inversion) add({ ...answer, inversion: i });
  for (const q of NEIGHBOUR_QUALITIES[answer.definitionId] ?? []) add({ ...answer, definitionId: q });
  if (answer.inversion) {
    const bass = rendered.tones[0];
    add({ root: `${bass.letter}${bass.accidental > 0 ? "#" : bass.accidental < 0 ? "b" : ""}`, definitionId: answer.definitionId, inversion: 0 });
  }
  const accidental = answer.root.slice(1);
  for (const step of [1, -1, 2, -2]) add({ ...answer, root: `${LETTERS[(letterIndex(answer.root[0] as Letter) + step + 7) % 7]}${accidental}` });
  if (includeEnharmonic) for (const c of pool) if (!sameRef(c, answer) && enharmonicRef(c, answer)) candidates.unshift(c);
  const key = (c: ChordRef) => `${c.root}:${c.definitionId}:${c.inversion}`;
  const seen = new Set([key(answer)]);
  const unique = candidates.filter((c) => !seen.has(key(c)) && (seen.add(key(c)), true));
  const picked = shuffle(unique.slice(0, Math.max(0, count - 1) + 2), random).slice(0, Math.max(0, count - 1));
  return shuffle([answer, ...picked], random);
}

export type EnharmonicAnswers = "contextual" | "strict" | "accept";

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
/** "root position", "1st inversion" … — long enough for 13th chords (7 tones), so extended chords never crash. */
export const INVERSION_LABEL: string[] = Array.from({ length: 13 }, (_, n) => (n === 0 ? "root position" : `${ordinal(n)} inversion`));
export const chordTitle = (r: RenderedChord) => `${r.symbol} · ${r.name}, ${INVERSION_LABEL[r.ref.inversion]}`;

/**
 * Grade a chosen chord (name or rendered-staff choice). `spellingKnown` is false when the
 * prompt was Piano or Sound: those cannot show spelling, so a same-keys spelling is correct.
 */
export function gradeChoice(choice: ChordRef, answer: ChordRef, policy: EnharmonicAnswers, spellingKnown: boolean): { correct: boolean; text: string } {
  const target = renderChord(answer, 4);
  const name = target ? chordTitle(target) : "";
  if (sameRef(choice, answer)) return { correct: true, text: `You found it — ${name}.` };
  if (enharmonicRef(choice, answer)) {
    if (policy === "accept" || !spellingKnown) return { correct: true, text: `Same piano keys — as written it is ${name}.` };
    return { correct: false, text: "Same piano keys, different spelling — check the letter names." };
  }
  if (choice.root === answer.root && choice.definitionId === answer.definitionId) return { correct: false, text: "Right chord, different inversion — look at which chord tone is in the bass." };
  if (choice.inversion === 0 && answer.inversion && target && target.tones[0].letter === choice.root[0]) {
    return { correct: false, text: "Keep looking — the lowest note is not always the root. Stack the notes in thirds to find it." };
  }
  if (choice.root === answer.root) return { correct: false, text: "Right root, different quality — compare the other chord tones one by one." };
  return { correct: false, text: "Keep looking — stack the notes in thirds; the bottom of the stack is the root." };
}
