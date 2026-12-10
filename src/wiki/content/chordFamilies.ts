// One wiki article per chord family of the shared chord catalog (data/chords.json via
// src/library/generatedChordCatalog.ts). The chord list, formulas and sounds are generated
// from the catalog; this file only describes each family.

import type { ChordFamily } from "../../library/generatedChordCatalog";

export interface ChordFamilyNote {
  title: string;
  summary: string;
  text: string[];
  tags: string[];
  terms?: string[];
  related?: string[];
}

/** In reading order: the index lists families in this order. */
export const CHORD_FAMILY_NOTES: Record<ChordFamily, ChordFamilyNote> = {
  triad: {
    title: "Triads: major, minor, diminished, augmented",
    summary: "Three notes stacked in thirds. The two thirds decide the quality.",
    text: [
      "Major = a major 3rd then a minor 3rd: bright and stable. Minor = a minor 3rd then a major 3rd: darker but still stable.",
      "Diminished = two minor 3rds: tense, it wants to move. Augmented = two major 3rds: unsettled and floating.",
      "A major scale contains three major, three minor and one diminished triad; augmented triads only appear in harmonic and melodic minor.",
    ],
    tags: ["triad", "major chord", "minor chord"],
    terms: ["triad"],
    related: ["diatonic-harmony", "lesson/chords", "arpeggios"],
  },
  open: {
    title: "Power chords",
    summary: "Root and 5th only, no 3rd: neither major nor minor.",
    text: [
      "Without a 3rd the chord has no major or minor colour, which keeps it clean under heavy distortion.",
      "Written C5. The octave of the root is often added on top.",
    ],
    tags: ["power chord", "rock", "fifth"],
    related: ["interval/P5"],
  },
  suspended: {
    title: "Suspended chords",
    summary: "The 3rd is replaced by a 2nd (sus2) or a 4th (sus4), so the chord sounds open and undecided.",
    text: [
      "Sus4 leans towards the 3rd it replaced; classically the 4th resolves down to the 3rd (a suspension).",
      "In pop and rock, sus chords are often used for their own open colour and never resolve.",
      "7sus4 is a common stand-in for the dominant: it keeps the pull to the tonic while softening it.",
    ],
    tags: ["sus", "sus2", "sus4"],
    related: ["suspensions", "dominant-function"],
  },
  sixth: {
    title: "Sixth chords",
    summary: "A triad plus the 6th above the root: a sweeter, rounder colour than a seventh.",
    text: [
      "C6 = C E G A: the same notes as Am7, so the bass note decides which name fits.",
      "Common as a final tonic chord in swing, and in older pop and jazz.",
    ],
    tags: ["sixth", "6 chord", "6/9"],
    related: ["interval/M6"],
  },
  seventh: {
    title: "Seventh chords",
    summary: "A triad plus another 3rd on top: root, 3rd, 5th, 7th. The type of triad and the size of the 7th name the chord.",
    text: [
      "Major 7th (Cmaj7): major triad + major 7th, smooth and lush. Dominant 7th (C7): major triad + minor 7th, it wants to resolve. Minor 7th (Cm7): minor triad + minor 7th, mellow.",
      "Half-diminished (Cm7♭5): diminished triad + minor 7th. Diminished 7th (Cdim7): stacked minor 3rds, very tense and symmetrical.",
      "Stacking a 7th on every degree of the major scale gives Imaj7 ii7 iii7 IVmaj7 V7 vi7 viiø7.",
    ],
    tags: ["seventh", "maj7", "m7", "dominant 7", "half-diminished"],
    terms: ["seventh-chord"],
    related: ["diatonic-harmony", "dominant-function"],
  },
  "added-tone": {
    title: "Added-tone chords",
    summary: "A triad with one extra colour note (2, 4, 9 or 11) but no 7th.",
    text: [
      "add9 keeps the 3rd and adds the 9th (the 2nd an octave up); sus2 replaces the 3rd. That is the difference between Cadd9 and Csus2.",
      "Common in pop and acoustic guitar voicings for a fresh, open sound.",
    ],
    tags: ["add9", "add2", "added note"],
    related: ["chords/suspended", "chords/ninth"],
  },
  ninth: {
    title: "Ninth chords",
    summary: "A seventh chord with the 9th on top (the 2nd, an octave higher).",
    text: [
      "The 7th is part of the chord, which is what separates C9 from Cadd9.",
      "Dominant 9ths are a staple of funk, soul and jazz; major and minor 9ths sound lush and soft.",
    ],
    tags: ["9th", "extension", "jazz"],
    related: ["chords/seventh", "chords/added-tone"],
  },
  eleventh: {
    title: "Eleventh chords",
    summary: "Stacked thirds up to the 11th (the 4th, an octave higher).",
    text: [
      "On major-type chords the natural 11th clashes with the 3rd, so players usually leave out the 3rd or raise the 11th (♯11, the lydian sound).",
      "Minor 11th chords have no such clash and sound open and modern.",
    ],
    tags: ["11th", "#11", "extension"],
    related: ["scale/lydian", "chords/ninth"],
  },
  thirteenth: {
    title: "Thirteenth chords",
    summary: "The tallest common stack: up to the 13th (the 6th, an octave higher).",
    text: [
      "Rarely all seven notes are played: the 11th is usually left out and often the 5th too; the 3rd, 7th and 13th carry the sound.",
      "Dominant 13ths are common in jazz, soul and blues endings.",
    ],
    tags: ["13th", "extension"],
    related: ["chords/ninth", "chords/seventh"],
  },
  "altered-dominant": {
    title: "Altered dominant chords",
    summary: "Dominant 7th chords with the 5th or 9th raised or lowered for extra tension before resolving.",
    text: [
      "♭9, ♯9, ♭5 and ♯5 all sit a half step from a note of the chord they resolve to, so they tighten the pull to the tonic.",
      "The 7♯9 is often heard in blues-rock; the fully altered dominant (7alt) is a jazz sound.",
    ],
    tags: ["altered", "7b9", "7#9", "jazz", "tension"],
    related: ["dominant-function", "tension-and-resolution"],
  },
};

export const CHORD_FAMILY_ORDER: ChordFamily[] = ["triad", "open", "suspended", "sixth", "seventh", "added-tone", "ninth", "eleventh", "thirteenth", "altered-dominant"];
