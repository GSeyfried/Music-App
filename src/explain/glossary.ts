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
  // ---- Added with the Theory wiki (REQUESTS #14, #21). Each one resolves to a wiki article. ----
  { id: "arpeggio", term: "Arpeggio", aliases: ["arpeggios", "broken chord", "broken chords"], short: "A chord played one note at a time instead of all together.", more: ["Same notes, same chord name: only the timing changes.", "Up, down, or in a pattern; any inversion works."], example: "C major arpeggio: C E G C", related: ["triad", "chord-tone"] },
  { id: "chord-tone", term: "Chord tone", aliases: ["chord tones"], short: "A note that belongs to the chord sounding right now (its root, 3rd, 5th, 7th…).", more: ["Melodies tend to sit on chord tones on strong beats and move between them on weak beats.", "Every other note of the scale is a non-chord tone at that moment."], related: ["non-chord-tone", "arpeggio"] },
  { id: "non-chord-tone", term: "Non-chord tone", aliases: ["non-chord tones", "nonchord tone", "nonchord tones", "passing tone", "passing tones", "neighbour tone", "neighbor tone"], short: "A melody note that is not in the current chord, usually on the way between chord tones.", more: ["Passing tones fill the step between two chord tones; neighbour tones step away and come back."], related: ["chord-tone", "suspension"] },
  { id: "dominant", term: "Dominant", aliases: ["dominant chord"], short: "Degree 5 of a key, and the chord built on it (V or V7): the chord that pulls most strongly home.", more: ["V contains the leading tone, which wants to rise to the tonic.", "V7 adds a tritone between its 3rd and 7th, which makes the pull stronger."], example: "In C major: G (V) or G7 (V7) → C", related: ["tonic", "leading-tone", "cadence"] },
  { id: "subdominant", term: "Subdominant", short: "Degree 4 of a key and the chord built on it (IV): it moves away from the tonic, often towards the dominant.", more: ["I – IV – V – I is the classic away-and-back shape."], related: ["dominant", "tonic"] },
  { id: "cadence", term: "Cadence", aliases: ["cadences"], short: "The chords that end a phrase, like punctuation: a full stop, a comma or a surprise.", more: ["Authentic (V → I) sounds finished; half (ends on V) sounds like a question; plagal (IV → I) is the soft “amen”; deceptive (V → vi) swerves."], related: ["dominant", "phrase-form"] },
  { id: "phrase-form", term: "Phrase", aliases: ["phrases"], short: "A musical sentence: a few bars that end with a cadence.", more: ["Two phrases often pair as a question and an answer."], related: ["cadence", "motif"] },
  { id: "suspension", term: "Suspension", aliases: ["suspensions"], short: "A note held over from the previous chord that clashes with the new one, then steps down to a chord tone.", more: ["Three parts: prepare (consonant), suspend (dissonant), resolve (step down).", "Sus chords (sus2, sus4) take their name from it, though they often never resolve."], related: ["resolution", "non-chord-tone"] },
  { id: "consonance", term: "Consonance", aliases: ["consonant", "consonances"], short: "Notes that sound stable and at rest together: unisons, octaves, 5ths, 3rds and 6ths.", more: ["Consonance and dissonance are a scale of tension, not good and bad."], related: ["dissonance", "interval"] },
  { id: "dissonance", term: "Dissonance", aliases: ["dissonant", "dissonances"], short: "Notes that sound tense together and seem to want to move: 2nds, 7ths and the tritone.", more: ["Dissonance gives music motion; resolving it gives relief."], related: ["consonance", "resolution", "tritone"] },
  { id: "resolution", term: "Resolution", aliases: ["resolve", "resolves", "resolving", "resolved"], short: "Tension (a dissonance or an unstable chord) moving to something stable.", more: ["The leading tone resolves up to the tonic; the 7th of V7 resolves down a step."], related: ["dissonance", "dominant", "leading-tone"] },
  { id: "chord-progression", term: "Chord progression", aliases: ["chord progressions", "progression", "progressions"], short: "A series of chords, usually written as Roman numerals so it works in any key.", more: ["I – V – vi – IV and ii – V – I are two of the most used."], related: ["roman-numeral", "diatonic"] },
  { id: "circle-of-fifths", term: "Circle of fifths", short: "The 12 keys arranged a perfect 5th apart; each step adds one sharp (clockwise) or one flat (anticlockwise).", more: ["Neighbouring keys share six of their seven notes."], related: ["key-signature", "relative-key"] },
  { id: "character-note", term: "Character note", aliases: ["character notes", "characteristic note", "characteristic notes"], short: "The note that makes a mode or scale sound like itself, compared with plain major or minor.", more: ["Dorian: raised 6th. Lydian: raised 4th. Mixolydian: lowered 7th. Phrygian: lowered 2nd."], related: ["mode", "scale"] },
  { id: "pentatonic", term: "Pentatonic", aliases: ["pentatonic scale", "pentatonic scales"], short: "A five-note scale; the common ones have no half steps, so any of their notes sound fine together.", more: ["Major pentatonic: 1 2 3 5 6. Minor pentatonic: 1 ♭3 4 5 ♭7 (the same notes from degree 6)."], related: ["scale", "blue-note"] },
  { id: "blue-note", term: "Blue note", aliases: ["blue notes"], short: "A note bent or added for a bluesy colour, most often the ♭5 (also ♭3 and ♭7 over major chords).", more: ["The blues scale is the minor pentatonic plus ♭5."], related: ["pentatonic"] },
  { id: "whole-tone-scale", term: "Whole-tone scale", aliases: ["whole tone scale", "whole-tone scales"], short: "Six notes, every step a whole step; it has no half steps, no leading tone and no perfect 5th.", more: ["There are only two different whole-tone scales."], related: ["whole-step", "scale"] },
  { id: "dynamics", term: "Dynamics", aliases: ["dynamic", "crescendo", "diminuendo", "decrescendo"], short: "How loud or soft the music is, from pp (very soft) to ff (very loud), and how that changes.", more: ["Marks: pp p mp mf f ff. A crescendo (<) grows louder; a diminuendo (>) grows softer."], related: ["articulation"] },
  { id: "articulation", term: "Articulation", aliases: ["articulations", "staccato", "legato", "tenuto"], short: "How each note starts, lasts and ends: short and detached, smooth and joined, stressed.", more: ["Staccato (dot) = short; legato (slur) = joined; accent (>) = stressed; tenuto (line) = full length."], related: ["dynamics", "ornament"] },
  { id: "ornament", term: "Ornament", aliases: ["ornaments", "ornamentation"], short: "Quick decorating notes around a main note: trills, mordents, turns, grace notes, appoggiaturas.", more: ["Written as small signs or small notes; how exactly they are played depends on the style and period."], related: ["trill", "mordent", "grace-note", "appoggiatura"] },
  { id: "trill", term: "Trill", aliases: ["trills"], short: "A rapid alternation between a note and the note above it (tr).", more: ["Common at cadences, where it adds energy before the resolution."], related: ["ornament"] },
  { id: "mordent", term: "Mordent", aliases: ["mordents"], short: "One quick flick to a neighbour note and back: main – neighbour – main.", more: ["Upper mordent uses the note above; lower mordent (with a line through it) uses the note below."], related: ["ornament", "trill"] },
  { id: "grace-note", term: "Grace note", aliases: ["grace notes", "acciaccatura", "acciaccaturas"], short: "A tiny note (often with a slash) crushed in just before the main note.", more: ["It takes almost no time; the main note keeps the beat."], related: ["ornament", "appoggiatura"] },
  { id: "appoggiatura", term: "Appoggiatura", aliases: ["appoggiaturas"], short: "A leaning note on the beat that is not in the chord and resolves by step to a chord tone.", more: ["Unlike a grace note it takes real time, often half the main note's length."], related: ["ornament", "non-chord-tone", "resolution"] },
  { id: "frequency", term: "Frequency", aliases: ["hz", "hertz"], short: "How many times a second a sound wave repeats, in hertz (Hz); higher frequency = higher pitch.", more: ["A4 is usually tuned to 440 Hz. Each octave up doubles the frequency."], related: ["octave", "cent"] },
  { id: "cent", term: "Cent", aliases: ["cents"], short: "One hundredth of an equal-tempered half step; 1200 cents make an octave.", more: ["Tuners show how many cents you are sharp (+) or flat (−). A few cents is hard to hear; 50 cents is half way to the next note."], related: ["equal-temperament", "half-step"] },
  { id: "equal-temperament", term: "Equal temperament", aliases: ["equal-tempered", "twelve-tone equal temperament"], short: "The tuning that splits every octave into 12 equal half steps, so every key sounds the same.", more: ["Each half step multiplies the frequency by the twelfth root of 2 (about 1.0595)."], related: ["cent", "frequency", "enharmonic"] },
  { id: "tempo", term: "Tempo", aliases: ["tempi", "bpm"], short: "How fast the beat goes, in beats per minute (BPM).", more: ["Italian words give rough tempos: adagio (slow), andante (walking), allegro (fast)."], related: ["meter"] },
  { id: "meter", term: "Meter", aliases: ["metre"], short: "How beats group into bars, with a repeating pattern of strong and weak beats.", more: ["Duple (strong-weak), triple (strong-weak-weak), quadruple (strong-weak-medium-weak).", "Simple meters split the beat in two; compound meters (6/8) split it in three."], related: ["time-signature", "tempo"] },
  { id: "time-signature", term: "Time signature", aliases: ["time signatures"], short: "The two numbers at the start of the music: beats per bar (top) and which note value gets the beat (bottom).", more: ["4/4: four quarter-note beats. 3/4: three. 6/8: six eighth notes felt as two beats."], related: ["meter"] },
  { id: "syncopation", term: "Syncopation", aliases: ["syncopated"], short: "Accents on weak beats or between beats, where you don't expect them.", more: ["It only works against a steady beat: you feel the beat and the off-beat accent together."], related: ["meter"] },
  { id: "motif", term: "Motif", aliases: ["motifs", "motive", "motives"], short: "A short, recognisable musical idea (a few notes or a rhythm) that a piece repeats and develops.", more: ["Developing a motif: repeat it, move it up or down (sequence), change its rhythm, turn it upside down."], related: ["phrase-form"] },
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

/** Every term id mentioned in `text` (each once, in order); for link indexes such as the wiki's "what links here". */
export function termIdsIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(MATCHER)) {
    const id = PHRASES.find(([p]) => p === m[0].toLowerCase())?.[1];
    if (id && !out.includes(id)) out.push(id);
  }
  return out;
}

/** A term's own blocks: the definition, the extra lines and the example (no related list). */
export function termBlocks(id: string): ExplainBlock[] {
  const t = BY_ID.get(id);
  if (!t) return [];
  const blocks: ExplainBlock[] = [
    { kind: "text", mode: "quick", text: t.short },
    { kind: "steps", mode: "steps", steps: t.more },
  ];
  if (t.example) blocks.push({ kind: "rule", mode: "quick", text: `Example: ${t.example}` });
  return blocks;
}

/** The explanation-panel document for a term. */
export function termDoc(id: string): ExplainDoc | null {
  const t = BY_ID.get(id);
  if (!t) return null;
  const blocks = termBlocks(id);
  if (t.related?.length) blocks.push({ kind: "text", mode: "deep", text: `Related: ${t.related.map((r) => BY_ID.get(r)?.term ?? r).join(", ")}.` });
  return { id: `term:${id}`, title: t.term, source: "Glossary", blocks };
}
