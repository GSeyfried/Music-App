// What each common interval sounds like and where it turns up in scales and chords.
// Sizes and spellings come from src/music/spelling.ts (intervalAbove, intervalName).

export interface IntervalNote {
  /** Interval short name (spelling.ts / Theory's INTERVAL_SET). */
  short: string;
  /** Also written as (enharmonic name). */
  alias?: string;
  sound: string;
  /** Where it lives in scales and chords. */
  where: string;
  terms?: string[];
  related?: string[];
}

export const INTERVAL_NOTES: IntervalNote[] = [
  { short: "P1", sound: "The same note twice. In harmony it thickens a line; in a melody it is a repeated note.", where: "Two voices singing the same pitch.", terms: ["unison"] },
  { short: "m2", sound: "The smallest step: close, tense and crunchy when played together; a strong lean when played one after the other.", where: "Between degrees 3–4 and 7–1 of the major scale. The leading tone rises to the tonic by a minor 2nd.", related: ["term/leading-tone", "tension-and-resolution"] },
  { short: "M2", sound: "A plain step: the size of most steps in a scale. Together it is a soft rub.", where: "Most neighbouring scale degrees. The 2nd in sus2 and add9 chords.", related: ["chords/suspended"] },
  { short: "m3", sound: "Darker and softer than a major 3rd; the sound of minor.", where: "Root to 3rd of a minor triad; the upper third of a major triad (E–G in C major).", related: ["chords/triad"] },
  { short: "M3", sound: "Bright and stable; the sound of major.", where: "Root to 3rd of a major triad; degrees 1–3 of the major scale.", related: ["chords/triad", "scale/major"] },
  { short: "P4", sound: "Open and strong but a little unsettled when held; it wants to fall to a 3rd.", where: "Degrees 1–4. The 4th of a sus4 chord. Inverted, it is a perfect 5th.", related: ["suspensions"] },
  { short: "A4", alias: "d5", sound: "Exactly half an octave: restless and tense, the most unstable interval in the scale.", where: "Between degrees 4 and 7 of the major scale (F–B in C), inside every dominant 7th chord (B–F in G7). Written as an augmented 4th or a diminished 5th depending on the letters.", terms: ["tritone"], related: ["dominant-function", "tension-and-resolution"] },
  { short: "P5", sound: "Hollow, open and very stable; the most consonant interval after the octave.", where: "Root to 5th of major and minor triads; the power chord. Keys a 5th apart are neighbours on the circle of fifths.", related: ["chords/open", "keys-and-key-signatures"] },
  { short: "m6", sound: "Bittersweet and yearning.", where: "Degrees 1–♭6 of natural minor. Inverted, it is a major 3rd.", related: ["scale/naturalMinor"] },
  { short: "M6", sound: "Warm and sweet, wide but relaxed.", where: "Degrees 1–6 of the major scale; the added note of a 6 chord. Inverted, it is a minor 3rd.", related: ["chords/sixth"] },
  { short: "m7", sound: "Bluesy and unresolved; it wants to step down.", where: "Root to 7th of dominant and minor 7th chords; degrees 1–♭7 of mixolydian and natural minor.", related: ["chords/seventh", "dominant-function"] },
  { short: "M7", sound: "Sharp and shimmering together; one half step short of the octave, so it strains upward.", where: "Root to 7th of a major 7th chord; the tonic to the leading tone of the major scale.", related: ["chords/seventh", "term/leading-tone"] },
  { short: "P8", sound: "The same note higher or lower: so blended it can sound like one note.", where: "Doubling a melody or a bass line; every scale ends where it started, an octave up. The frequency doubles.", terms: ["octave"], related: ["math-of-music"] },
];
