// The guided piano course: units in teaching order, each a short sequence of
// lessons taken from the modules, ending in a unit test and a cumulative
// review. Order guides; nothing is locked. Lessons may suggest a key.

import type { ScaleKind } from "../../practice/types";
import type { FundamentalsHands } from "./types";

export interface CourseLesson {
  id: string;
  /** Suggested key for the lesson (applied when opened from the course). */
  tonic?: number;
  scaleKind?: ScaleKind;
  hands?: FundamentalsHands;
}

export interface CourseUnit {
  slug: string;
  title: string;
  goal: string;
  lessons: CourseLesson[];
}

const L = (id: string, extra: Omit<CourseLesson, "id"> = {}): CourseLesson => ({ id, ...extra });
const C: Omit<CourseLesson, "id"> = { tonic: 0, scaleKind: "major" };
const G: Omit<CourseLesson, "id"> = { tonic: 7, scaleKind: "major" };
const F: Omit<CourseLesson, "id"> = { tonic: 5, scaleKind: "major" };
const Am: Omit<CourseLesson, "id"> = { tonic: 9, scaleKind: "naturalMinor" };
const Dm: Omit<CourseLesson, "id"> = { tonic: 2, scaleKind: "naturalMinor" };

export const COURSE: readonly CourseUnit[] = [
  {
    slug: "first-steps", title: "First steps", goal: "Find your way around the keyboard: steps, the C major scale, your first chord, and steady time.",
    lessons: [
      L("rhythm.whole-and-half-notes", C), L("rhythm.quarter-notes", C), L("intervals.whole-and-half-steps", C),
      L("scales.one-octave-ascending-and-descending", { ...C, hands: "right" }), L("scales.hands-separately", { ...C, hands: "both" }),
      L("triads.major-triads", C), L("melodic-reading.stepwise-quarter-note-melodies", C),
    ],
  },
  {
    slug: "scales-and-thirds", title: "Scales and thirds", goal: "Both hands on the scale, thirds by ear and by hand, and minor chords.",
    lessons: [
      L("intervals.major-and-minor-thirds", C), L("scales.parallel-motion", { ...C, hands: "both" }), L("triads.minor-triads", C),
      L("triads.major-minor-alternation-on-a-fixed-root", C), L("melodic-reading.steps-and-thirds", G), L("scales.one-octave-ascending-and-descending", { ...G, hands: "right" }),
      L("dyads.parallel-diatonic-thirds", C),
    ],
  },
  {
    slug: "chords-in-a-key", title: "Chords in a key", goal: "The seven chords of a key, the three that matter most, and your first progression with both hands.",
    lessons: [
      L("diatonic-harmony.all-seven-triads-ascending-through-a-key", C), L("diatonic-harmony.i-iv-v-primary-chords", C), L("progressions.I-IV-V-I", { ...C, hands: "both" }),
      L("arpeggios.1-3-5", C), L("two-hand-independence.lh-held-root-rh-half-note-melody", { ...C, hands: "both" }), L("rhythm.eighth-note-subdivisions", C),
      L("scales.one-octave-ascending-and-descending", { ...F, hands: "right" }),
    ],
  },
  {
    slug: "inversions", title: "Inversions and smooth changes", goal: "Turn chords upside down so your hand barely moves between them.",
    lessons: [
      L("inversions.root-position-recognition", C), L("inversions.first-inversion", C), L("inversions.second-inversion", C),
      L("inversions.complete-inversion-cycle-up-one-octave-and-back", C), L("voice-leading.preserve-common-tones-between-two-chords", C),
      L("inversions.closest-inversion-transitions", G), L("progressions.I-V-vi-IV", { ...C, hands: "both" }),
    ],
  },
  {
    slug: "two-hands", title: "Two hands together", goal: "Keep a left-hand pattern going under a right-hand melody.",
    lessons: [
      L("two-hand-independence.lh-held-triad-rh-half-note-melody", { ...C, hands: "both" }), L("two-hand-independence.lh-held-triad-rh-quarter-note-melody", { ...G, hands: "both" }),
      L("rhythm.mixed-quarters-and-eighths", C), L("two-hand-independence.lh-mixed-inversions-rh-quarter-note-melody", { ...C, hands: "both" }),
      L("dyads.harmonized-melodies", F), L("two-hand-independence.lh-broken-chords-rh-sustained-melody", { ...C, hands: "both" }), L("rhythm.dotted-quarters", C),
    ],
  },
  {
    slug: "arpeggios", title: "Arpeggios and broken chords", goal: "Chords one note at a time, through progressions, under a melody.",
    lessons: [
      L("arpeggios.1-3-5-8", C), L("arpeggios.1-5-3-5", G), L("arpeggios.multi-octave-continuous-arpeggios", C), L("arpeggios.arpeggios-through-a-chord-progression", C),
      L("arpeggios.alternating-hands", { ...C, hands: "both" }), L("two-hand-independence.lh-arpeggios-rh-moving-melody", { ...C, hands: "both" }), L("scales.two-octaves-ascending-and-descending", { ...C, hands: "right" }),
    ],
  },
  {
    slug: "minor-keys", title: "Minor keys", goal: "The relative minor, the raised seventh, and the minor progressions it makes.",
    lessons: [
      L("scales.relative-major-and-minor-comparison", C), L("scales.natural-and-harmonic-minor-comparison", Am), L("minor-tonality.harmonic-minor-scale-and-diatonic-chords", { tonic: 9, scaleKind: "harmonicMinor" }),
      L("progressions.i-iv-V-i", { ...Am, hands: "both" }), L("minor-tonality.compare-v-i-against-v-i", Am), L("progressions.i-v6-iv6-viidim-i", { ...Dm, hands: "both" }),
      L("minor-tonality.minor-pentatonic-melody-over-minor-harmony", Am),
    ],
  },
  {
    slug: "sevenths", title: "Seventh chords", goal: "One more third on top: the five seventh chords and how they move.",
    lessons: [
      L("seventh-chords.major-seventh-construction", C), L("seventh-chords.minor-seventh-construction", C), L("seventh-chords.dominant-seventh-construction", C),
      L("seventh-chords.triad-to-seventh-chord-transformations", C), L("seventh-chords.diatonic-seventh-chords-ascending-and-descending", C),
      L("seventh-chords.seventh-chord-arpeggios", C), L("seventh-chords.third-and-seventh-shell-voicings", { ...C, hands: "both" }), L("jazz-harmony.ii7-V7-Imaj7", { ...C, hands: "both" }),
    ],
  },
  {
    slug: "tension", title: "Tension and resolution", goal: "Why V7 wants to go home, cadences, and borrowing dominants.",
    lessons: [
      L("tension-resolution.leading-tone-to-tonic", C), L("tension-resolution.isolated-tritone-resolution", C), L("tension-resolution.authentic-cadences", { ...C, hands: "both" }),
      L("tension-resolution.deceptive-resolutions", { ...C, hands: "both" }), L("secondary-dominants.v-v-v-i", { ...C, hands: "both" }), L("rhythm.tied-notes-and-syncopation", C),
      L("tension-resolution.g7-to-c-and-transpositions", { ...C, hands: "both" }),
    ],
  },
  {
    slug: "color", title: "Color: ninths and jazz", goal: "Richer chords that fit the hand, comping, and a walking bass.",
    lessons: [
      L("ninth-chords.add9-versus-major-9", { ...C, hands: "both" }), L("ninth-chords.compact-voicings-omitting-the-fifth", { ...C, hands: "both" }), L("jazz-harmony.guide-tone-voice-leading", { ...C, hands: "both" }),
      L("rhythm.swing-eighths", C), L("jazz-harmony.syncopated-chord-comping", { ...C, hands: "both" }), L("ninth-chords.rootless-voicings-with-supplied-bass", { ...F, hands: "both" }),
      L("jazz-harmony.walking-bass-with-rh-chords", { ...C, hands: "both" }),
    ],
  },
  {
    slug: "make-music", title: "Make music", goal: "Improvise over loops using everything so far.",
    lessons: [
      L("creative.chord-tone-improvisation", C), L("creative.scale-based-improvisation", C), L("creative.repeating-and-developing-motifs", G),
      L("creative.minor-pentatonic-improvisation", Am), L("creative.call-and-response", C), L("creative.improvisation-over-seventh-and-ninth-chords", C),
    ],
  },
];

/** Unit test / review definition ids. */
export const unitTestId = (slug: string) => `course.${slug}.test`;
export const unitReviewId = (slug: string) => `course.${slug}.review`;

/** A lesson counts as done after one pass at or above this accuracy. */
export const LESSON_DONE_ACCURACY = 90;
