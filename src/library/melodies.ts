// Bundled public-domain melodies, encoded as scale degrees and rhythm rather
// than copied recordings. Moved here from games/courses.ts (which re-exports
// MELODY_COURSES). Ids are "melody:<slug>" and must stay stable.

import { APP_DEFAULTS } from "../settings/registry";

import type { GliderCourse, LibraryItem } from "./types";

type RelativeNote = readonly [semitones: number, beats?: number];

/** Default melody tempo when a tune does not set its own. */
export const MELODY_DEFAULT_BPM = APP_DEFAULTS["library.melodyBpm"];

const melody = (id: string, title: string, rootMidi: number, notes: readonly RelativeNote[], bpm = MELODY_DEFAULT_BPM): GliderCourse => ({
  id,
  title,
  group: "Melodies",
  bpm,
  notes: notes.map(([semitones, beats = 1]) => ({ midi: rootMidi + semitones, beats })),
});

export const MELODY_COURSES: readonly GliderCourse[] = [
  melody("melody:twinkle", "Twinkle, Twinkle, Little Star", 60, [
    [0], [0], [7], [7], [9], [9], [7, 2], [5], [5], [4], [4], [2], [2], [0, 2],
    [7], [7], [5], [5], [4], [4], [2, 2], [7], [7], [5], [5], [4], [4], [2, 2],
    [0], [0], [7], [7], [9], [9], [7, 2], [5], [5], [4], [4], [2], [2], [0, 2],
  ], 88),
  melody("melody:mary", "Mary Had a Little Lamb", 60, [
    [4], [2], [0], [2], [4], [4], [4, 2], [2], [2], [2, 2], [4], [7], [7, 2],
    [4], [2], [0], [2], [4], [4], [4], [4], [2], [2], [4], [2], [0, 2],
  ], 104),
  melody("melody:ode", "Ode to Joy", 60, [
    [4], [4], [5], [7], [7], [5], [4], [2], [0], [0], [2], [4], [4, 1.5], [2, 0.5], [2, 2],
    [4], [4], [5], [7], [7], [5], [4], [2], [0], [0], [2], [4], [2, 1.5], [0, 0.5], [0, 2],
  ], 96),
  melody("melody:frere", "Frère Jacques", 60, [
    [0], [2], [4], [0], [0], [2], [4], [0], [4], [5], [7, 2], [4], [5], [7, 2],
    [7, 0.5], [9, 0.5], [7, 0.5], [5, 0.5], [4], [0], [7, 0.5], [9, 0.5], [7, 0.5], [5, 0.5], [4], [0],
    [0], [-5], [0, 2], [0], [-5], [0, 2],
  ], 108),
];

/**
 * Melodies as library items. "sing" is listed because a melody can become a
 * synthetic Practice reference like a scale does (practice/scales.ts
 * scaleTake); PENDING: that conversion is Wave 2 work.
 */
export const MELODY_ITEMS: readonly LibraryItem[] = MELODY_COURSES.map((course) => ({
  id: course.id,
  kind: "melody",
  title: course.title,
  group: "Melodies",
  tags: ["public domain", "glider"],
  notes: course.notes,
  bpm: course.bpm,
  source: { type: "melody" },
  uses: ["glider", "sing"],
}));
