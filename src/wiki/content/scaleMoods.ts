// Scale and mode character (REQUESTS #21): the mood, the character notes and where each
// scale is commonly heard. The note patterns themselves come from practice/scales.ts
// (SCALE_INTERVALS); this file only says what they sound like. Moods are tendencies people
// commonly describe, not rules: context, tempo and harmony change them.

import type { ScaleKind } from "../../practice/types";

export type WikiScaleKind = ScaleKind | "wholeTone";

export interface ScaleCharacter {
  summary: string;
  /** How it tends to sound. */
  mood: string;
  /** What gives it that sound, in degree terms. */
  character: string;
  /** 0-based indices (in the scale from the tonic) of its character notes, highlighted in the diagrams. */
  marks: number[];
  /** The plainer scale to hear it against (same tonic). */
  compareWith?: ScaleKind;
  /** Where you commonly meet it. */
  uses: string;
  tags: string[];
  related?: string[];
}

export const WHOLE_TONE_INTERVALS = [0, 2, 4, 6, 8, 10] as const;

export const SCALE_CHARACTER: Record<WikiScaleKind, ScaleCharacter> = {
  major: {
    summary: "The bright, settled scale most Western tunes are built on: W W H W W W H.",
    mood: "Bright, open and stable. Its home chord is major, and its 7th sits a half step under the tonic, so a phrase that lands on degree 1 sounds finished.",
    character: "The major 3rd above the tonic gives the bright colour; the leading tone (degree 7) pulls up to the tonic.",
    marks: [2, 6],
    uses: "Nursery songs, hymns, anthems, most pop choruses. Its seven chords (I ii iii IV V vi vii°) are the starting point of harmony.",
    tags: ["ionian", "do re mi", "bright"],
    related: ["diatonic-harmony", "keys-and-key-signatures", "scale/naturalMinor"],
  },
  naturalMinor: {
    summary: "The plain minor scale, W H W W H W W: the major scale's notes started from degree 6.",
    mood: "Darker, more serious or wistful than major. Without a leading tone it drifts rather than pulls home.",
    character: "The ♭3 gives the minor colour; the ♭6 and ♭7 soften the top of the scale. Degree 7 is a whole step below the tonic.",
    marks: [2, 5, 6],
    compareWith: "major",
    uses: "Ballads, folk songs, rock and film music. Same notes as its relative major (A minor = C major from A).",
    tags: ["aeolian", "minor", "sad", "relative minor"],
    related: ["term/relative-key", "scale/harmonicMinor", "scale/dorian"],
  },
  harmonicMinor: {
    summary: "Natural minor with a raised 7th, which gives minor keys a leading tone and a major V chord.",
    mood: "Dramatic and a little exotic. The wide step between ♭6 and the raised 7th stands out.",
    character: "The raised 7th (a leading tone) and the 1½ step from ♭6 up to it, an augmented 2nd.",
    marks: [5, 6],
    compareWith: "naturalMinor",
    uses: "Classical minor-key harmony (the V and vii° chords), Middle-Eastern and Eastern European flavoured melodies, neoclassical metal.",
    tags: ["minor", "exotic", "augmented second"],
    related: ["tension-and-resolution", "dominant-function"],
  },
  melodicMinor: {
    summary: "Minor with a raised 6th and 7th going up; classically it comes down as natural minor.",
    mood: "Minor at the bottom, major-like at the top: smooth and singable, without harmonic minor's wide step.",
    character: "Raised 6th and 7th; only the ♭3 separates it from major going up.",
    marks: [5, 6],
    compareWith: "naturalMinor",
    uses: "Classical melodies climbing to the tonic. In jazz the same notes are used up and down (the jazz melodic minor) as a source of chord colours.",
    tags: ["minor", "jazz minor"],
    related: ["scale/harmonicMinor"],
  },
  dorian: {
    summary: "A minor mode with a raised 6th: the notes of the major scale starting on degree 2.",
    mood: "Minor but hopeful or cool rather than sad. Less dark than natural minor.",
    character: "The natural 6th in a minor scale (in D dorian, B instead of B♭). The iv chord becomes IV, major.",
    marks: [5],
    compareWith: "naturalMinor",
    uses: "Folk tunes, funk and soul grooves on a minor chord, modal jazz, rock solos over minor vamps.",
    tags: ["mode", "minor", "jazz", "funk"],
    related: ["modes", "term/character-note"],
  },
  phrygian: {
    summary: "A minor mode with a ♭2: the major scale's notes starting on degree 3.",
    mood: "Dark, tense and brooding; the half step just above the tonic sounds heavy or Spanish-flavoured.",
    character: "The ♭2, a half step above the tonic.",
    marks: [1],
    compareWith: "naturalMinor",
    uses: "Flamenco (often with a major 3rd added), heavy metal riffs, film music for menace.",
    tags: ["mode", "minor", "dark", "flamenco"],
    related: ["modes", "term/character-note"],
  },
  lydian: {
    summary: "A major mode with a ♯4: the major scale's notes starting on degree 4.",
    mood: "Bright, floating and dreamy, a little magical; it avoids the major scale's leaning 4th.",
    character: "The raised 4th (a tritone above the tonic).",
    marks: [3],
    compareWith: "major",
    uses: "Film and game music for wonder, jazz over maj7♯11 chords, some rock and pop melodies.",
    tags: ["mode", "major", "dreamy"],
    related: ["modes", "term/character-note", "chords/eleventh"],
  },
  mixolydian: {
    summary: "A major mode with a ♭7: the major scale's notes starting on degree 5.",
    mood: "Major but relaxed and earthy, less polished than plain major; bluesy without being minor.",
    character: "The ♭7, a whole step below the tonic. It is the scale that fits a dominant 7th chord.",
    marks: [6],
    compareWith: "major",
    uses: "Rock and folk riffs, blues and funk over dominant 7th chords, Celtic tunes.",
    tags: ["mode", "major", "dominant", "rock"],
    related: ["modes", "dominant-function", "chords/seventh"],
  },
  locrian: {
    summary: "The mode with a ♭2 and ♭5: the major scale's notes starting on degree 7.",
    mood: "Unstable and unresolved: its tonic chord is diminished, so it never quite settles.",
    character: "The ♭5 (a diminished 5th above the tonic) together with the ♭2.",
    marks: [1, 4],
    compareWith: "naturalMinor",
    uses: "Rare as a home key. Jazz players use it over half-diminished (m7♭5) chords; some metal uses it for its instability.",
    tags: ["mode", "diminished", "unstable"],
    related: ["modes", "chords/seventh"],
  },
  majorPentatonic: {
    summary: "Five notes, 1 2 3 5 6: the major scale without its two half-step notes (4 and 7).",
    mood: "Open, sunny and simple. With no half steps nothing clashes, so any order of its notes sounds fine.",
    character: "What's missing: no 4th and no 7th, so no half steps and no tritone.",
    marks: [],
    compareWith: "major",
    uses: "Folk melodies from many cultures, country and pop hooks, the easiest scale to improvise with over a major key.",
    tags: ["pentatonic", "five notes", "improvise"],
    related: ["term/pentatonic", "scale/minorPentatonic", "improvising-with-chord-tones"],
  },
  minorPentatonic: {
    summary: "Five notes, 1 ♭3 4 5 ♭7: the same notes as the relative major pentatonic, from its 6th degree.",
    mood: "Earthy and bluesy; strong and simple.",
    character: "The ♭3 and ♭7 with no 2nd or 6th: only whole steps and minor 3rds.",
    marks: [1, 4],
    compareWith: "naturalMinor",
    uses: "The backbone of blues and rock guitar solos; it fits over minor chords and, bent a little, over the dominant 7th chords of a blues.",
    tags: ["pentatonic", "blues", "rock", "five notes"],
    related: ["term/pentatonic", "scale/blues"],
  },
  blues: {
    summary: "The minor pentatonic plus one extra note, the ♭5: 1 ♭3 4 ♭5 5 ♭7.",
    mood: "Gritty and expressive; the ♭5 is a passing crunch between 4 and 5.",
    character: "The ♭5, the “blue note”, usually passed through or bent rather than held.",
    marks: [3],
    compareWith: "minorPentatonic",
    uses: "Blues, rock, jazz and soul melodies and solos, especially over a 12-bar blues.",
    tags: ["blues", "blue note", "six notes"],
    related: ["term/blue-note", "song-form"],
  },
  chromatic: {
    summary: "All twelve half steps in order. It has no tonic of its own.",
    mood: "Neutral on its own; in a melody it adds tension, smoothness or a sliding effect.",
    character: "Every step is a half step, so no note stands out as home.",
    marks: [],
    uses: "Passing notes between scale notes, warm-ups, sliding bass lines, and colour in late-Romantic and jazz harmony.",
    tags: ["twelve notes", "half steps"],
    related: ["term/half-step", "chord-tones-and-scale-tones"],
  },
  wholeTone: {
    summary: "Six notes, each a whole step from the next. It has no half steps, no leading tone and no perfect 5th.",
    mood: "Dreamy, hazy and suspended, as if time has stopped; nothing pulls towards a home note.",
    character: "Equal whole steps everywhere. Its triads are all augmented, and only two different whole-tone scales exist.",
    marks: [3, 4],
    compareWith: "major",
    uses: "Impressionist piano music (Debussy is the classic example), dream sequences in film, jazz over augmented dominant (7♯5) chords.",
    tags: ["whole tone", "six notes", "augmented", "dreamy", "impressionism"],
    related: ["term/whole-step", "chords/triad"],
  },
};
