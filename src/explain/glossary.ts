// Music terms used across explanations. Each has a one-line definition (hover) and a short
// explanation (click → explanation panel). Explanation text links the first mention of each
// term automatically (explain.termLinks).

import type { ExplainBlock, ExplainDoc } from "./types";

export interface GlossaryTerm {
  id: string;
  /** Display name. */
  term: string;
  /** Other spellings matched in text (lowercase). */
  aliases?: string[];
  /** One line, shown on hover. */
  short: string;
  /** A few more lines for the panel. */
  more: string[];
  example?: string;
  related?: string[];
}

export const GLOSSARY: GlossaryTerm[] = [
  { id: "enharmonic", term: "Enharmonic", aliases: ["enharmonics", "enharmonically"], short: "Two names for the same piano key, like F♯ and G♭.", more: ["They sound the same on a piano but are written on different lines or spaces.", "Which name is right depends on the key or the chord: in D major the third is F♯, never G♭, because every letter is used once."], example: "C♯ = D♭, E♯ = F, B = C♭", related: ["accidental", "key-signature"] },
  { id: "accidental", term: "Accidental", aliases: ["accidentals"], short: "A sharp (♯), flat (♭) or natural (♮) placed before a note.", more: ["♯ raises a note one half step, ♭ lowers it one half step, ♮ cancels a previous ♯ or ♭.", "Double sharp (𝄪) and double flat (𝄫) move two half steps."], related: ["half-step", "enharmonic"] },
  { id: "half-step", term: "Half step", aliases: ["half steps", "semitone", "semitones"], short: "The smallest step on a piano: from one key to the very next key, black or white.", more: ["Two half steps make a whole step.", "E–F and B–C are half steps with no black key between them."], related: ["whole-step", "interval"] },
  { id: "whole-step", term: "Whole step", aliases: ["whole steps", "whole tone"], short: "Two half steps, e.g. C to D.", more: ["Scales are built from patterns of whole (W) and half (H) steps."], related: ["half-step", "scale"] },
  { id: "interval", term: "Interval", aliases: ["intervals"], short: "The distance between two notes, named by number (letters) and quality (half steps).", more: ["Count letters, including both ends, for the number: C to E is a 3rd.", "Count half steps for the quality: 4 half steps make it a major 3rd, 3 a minor 3rd."], related: ["quality", "half-step"] },
  { id: "quality", term: "Quality", short: "The kind of interval or chord: perfect, major, minor, augmented or diminished.", more: ["Interval qualities step one half step apart: diminished < minor < major < augmented (2nds, 3rds, 6ths, 7ths) or diminished < perfect < augmented (unisons, 4ths, 5ths, octaves).", "Chord quality comes from the intervals above its root."], related: ["interval", "triad"] },
  { id: "unison", term: "Unison", short: "The same note twice: an interval of 0 half steps.", more: ["Called a perfect unison (P1)."], related: ["interval"] },
  { id: "octave", term: "Octave", aliases: ["octaves"], short: "The next note with the same letter, 12 half steps higher or lower.", more: ["Octave numbers change at C: B3 is just below C4 (middle C)."], related: ["middle-c"] },
  { id: "middle-c", term: "Middle C", aliases: ["c4"], short: "C4, the C nearest the middle of the piano; the ledger line between the treble and bass staves.", more: ["Every octave number starts on C, so B3 sits just below it and D4 just above."], related: ["ledger-line", "octave"] },
  { id: "ledger-line", term: "Ledger line", aliases: ["ledger lines"], short: "A short extra line above or below the staff for notes outside its five lines.", more: ["Keep counting letters line, space, line through the ledger lines."], related: ["middle-c", "staff"] },
  { id: "staff", term: "Staff", aliases: ["stave", "staves"], short: "Five lines and four spaces; each line or space is one letter.", more: ["The clef says which letter sits where.", "Treble lines: E G B D F. Bass lines: G B D F A."], related: ["clef", "ledger-line"] },
  { id: "clef", term: "Clef", aliases: ["clefs", "treble clef", "bass clef"], short: "The symbol at the start of a staff that fixes which letter each line is.", more: ["Treble (G) clef curls around the G line; bass (F) clef's dots surround the F line.", "Grand staff = treble + bass joined, with middle C between them."], related: ["staff"] },
  { id: "scale", term: "Scale", aliases: ["scales"], short: "Notes in step order from a starting note (the tonic) to its octave, following a pattern of steps.", more: ["Seven-note scales use each letter once.", "Major: W W H W W W H."], related: ["tonic", "whole-step", "mode"] },
  { id: "tonic", term: "Tonic", short: "The home note of a key or scale: where it starts and feels finished.", more: ["Degree 1. In C major the tonic is C."], related: ["scale", "degree"] },
  { id: "degree", term: "Scale degree", aliases: ["degree", "degrees", "scale degrees"], short: "A note's position in the scale: 1 (tonic), 2, 3 … 7.", more: ["Solfège names them do re mi fa sol la ti.", "Degree 7 in major is the leading tone; it pulls up to 1."], related: ["tonic", "leading-tone"] },
  { id: "leading-tone", term: "Leading tone", aliases: ["leading note"], short: "Degree 7 when it's a half step below the tonic; it pulls strongly up to 1.", more: ["Harmonic minor raises the 7th to get a leading tone (G♯ in A minor)."], related: ["degree", "tonic"] },
  { id: "mode", term: "Mode", aliases: ["modes"], short: "A scale built from the same notes as a major scale but starting on another degree.", more: ["D dorian uses C major's notes from D: its character note is the raised 6th (B).", "Ionian = major, Aeolian = natural minor."], related: ["scale", "relative-key"] },
  { id: "relative-key", term: "Relative key", aliases: ["relative minor", "relative major", "relative keys"], short: "A major and minor key with the same key signature, e.g. C major and A minor.", more: ["The relative minor starts on degree 6 of the major scale.", "Parallel keys are different: C major and C minor share a tonic, not notes."], related: ["key-signature", "mode"] },
  { id: "key-signature", term: "Key signature", aliases: ["key signatures"], short: "The sharps or flats at the start of each line that apply to the whole piece.", more: ["Sharps appear in the order F C G D A E B; flats in B E A D G C F.", "Major key from sharps: one half step above the last sharp. From flats: the second-to-last flat."], related: ["accidental", "relative-key"] },
  { id: "triad", term: "Triad", aliases: ["triads"], short: "A three-note chord stacked in thirds: root, 3rd, 5th.", more: ["Major = major 3rd + minor 3rd. Minor = minor 3rd + major 3rd. Diminished = two minor 3rds. Augmented = two major 3rds."], related: ["root", "quality", "inversion"] },
  { id: "root", term: "Root", short: "The note a chord is built on and named after.", more: ["Stack the chord's notes in thirds (every other letter): the bottom of the stack is the root.", "The root is not always the lowest note — that's the bass."], related: ["triad", "inversion", "bass"] },
  { id: "bass", term: "Bass note", aliases: ["bass", "the bass"], short: "The lowest note actually sounding in a chord.", more: ["If the bass isn't the root, the chord is inverted; a slash chord names it (C/E)."], related: ["inversion", "root"] },
  { id: "inversion", term: "Inversion", aliases: ["inversions", "inverted"], short: "A chord with a note other than the root in the bass.", more: ["Root position: root in the bass. 1st inversion: 3rd in the bass. 2nd inversion: 5th. 3rd inversion: 7th.", "Same notes, same name — a different sound and a different picture on the staff."], related: ["root", "bass", "slash-chord"] },
  { id: "slash-chord", term: "Slash chord", aliases: ["slash chords"], short: "A chord symbol with a bass note after a slash: C/E = C major with E in the bass.", more: ["Usually an inversion; sometimes a bass note outside the chord."], related: ["inversion", "bass"] },
  { id: "seventh-chord", term: "Seventh chord", aliases: ["seventh chords", "7th chord", "7th chords"], short: "A triad plus another third on top: root, 3rd, 5th, 7th.", more: ["Dominant 7th (C7) = major triad + minor 7th. Major 7th (Cmaj7) = major triad + major 7th."], related: ["triad", "quality"] },
  { id: "diatonic", term: "Diatonic", short: "Using only the notes of the current key or scale.", more: ["Diatonic chords in C major: C Dm Em F G Am B°.", "Chromatic notes come from outside the key."], related: ["scale", "roman-numeral"] },
  { id: "roman-numeral", term: "Roman numeral", aliases: ["roman numerals", "numeral"], short: "A chord's position in the key: I, ii, iii, IV, V, vi, vii°.", more: ["Upper case = major, lower case = minor, ° = diminished.", "Numerals let you play the same progression in any key."], related: ["diatonic", "tonic"] },
  { id: "tritone", term: "Tritone", short: "Six half steps: an augmented 4th (F–B) or diminished 5th (B–F).", more: ["Splits the octave in half; very tense, wants to resolve."], related: ["interval", "enharmonic"] },
];

const BY_ID = new Map(GLOSSARY.map((t) => [t.id, t]));
export const glossaryTerm = (id: string) => BY_ID.get(id);

/** Every matchable phrase → term id, longest first (so "relative minor" beats "minor"). */
const PHRASES: [string, string][] = GLOSSARY.flatMap((t) => [t.term.toLowerCase(), ...(t.aliases ?? [])].map((p) => [p, t.id] as [string, string])).sort((a, b) => b[0].length - a[0].length);
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const MATCHER = new RegExp(`\\b(${PHRASES.map(([p]) => escape(p)).join("|")})\\b`, "gi");

export type TextPiece = string | { text: string; termId: string };

/** Splits text into plain pieces and term links; each term is linked once per call's `seen` set. */
export function linkTerms(text: string, seen: Set<string>): TextPiece[] {
  const out: TextPiece[] = [];
  let last = 0;
  for (const m of text.matchAll(MATCHER)) {
    const id = PHRASES.find(([p]) => p === m[0].toLowerCase())?.[1];
    if (!id || seen.has(id) || m.index === undefined) continue;
    seen.add(id);
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push({ text: m[0], termId: id });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** The explanation-panel document for a term. */
export function termDoc(id: string): ExplainDoc | null {
  const t = BY_ID.get(id);
  if (!t) return null;
  const blocks: ExplainBlock[] = [
    { kind: "text", mode: "quick", text: t.short },
    { kind: "steps", mode: "steps", steps: t.more },
  ];
  if (t.example) blocks.push({ kind: "rule", mode: "quick", text: `Example: ${t.example}` });
  if (t.related?.length) blocks.push({ kind: "text", mode: "deep", text: `Related: ${t.related.map((r) => BY_ID.get(r)?.term ?? r).join(", ")}.` });
  return { id: `term:${id}`, title: t.term, source: "Glossary", blocks };
}
