// One catalog of things you can practise (docs/projects/navigation/README.md,
// "Library tab"). Built-in scales and melodies, Practice references and
// score-library works all become `LibraryItem`s, so every activity can "Pick
// from Library" and the Library tab can offer "Use it in…".
//
// Ids use the same scheme as the `games.courseId` app setting and must stay
// stable: "scale:<tonic>:<scaleKind>", "melody:<slug>", "chord:<root>:<definition>:<inversion>",
// "rhythm:<beat-id>", "reference:<id>", plus "work:<id>" for score-library works. "free" is Glider's no-course mode
// and is not a library item.

import type { ScaleKind } from "../practice/types";

/** One target note: MIDI pitch and relative duration (one beat = the normal gate distance). */
export interface CourseNote {
  midi: number;
  /** Relative duration; one beat is the normal distance between gates. */
  beats: number;
}

export type LibraryKind = "scale" | "melody" | "chord" | "rhythm" | "reference" | "work";

/**
 * Activities that can open an item. Wave 2 wires the routes; until then this
 * says what each item is meant for:
 * sing = Practice "Sing it back", scales = Practice scales, sheet = score
 * follow, glider = Pitch Glider, theory = Theory trainer scale presets,
 * play = send to the looper (references only, PENDING engine support).
 */
export type LibraryUse = "sing" | "scales" | "sheet" | "learn" | "glider" | "theory" | "beats" | "play";

/** Library tab sections (also Glider's optgroups). */
export type LibraryGroup = "Scales" | "Melodies" | "Chords" | "Rhythms" | "My references" | "Sheet music";

/** A compact semantic chord reference. Notes, labels and notation are always derived from it. */
export interface ChordRef {
  /** Written root, such as C, F#, Bb or Fb. The spelling is musically significant. */
  root: string;
  /** Stable id from data/chords.json. */
  definitionId: string;
  /** Zero-based inversion; values larger than the chord are rejected by the parser. */
  inversion: number;
}

/** Where an item came from, so an activity can open the original. */
export type LibrarySource =
  | { type: "scale"; tonic: number; scale: ScaleKind; /** Default tonic octave (C4 = 4). */ octave: number }
  | { type: "melody" }
  | ({ type: "chord" } & ChordRef)
  | { type: "rhythm"; beatId: string }
  | { type: "reference"; referenceId: string }
  | { type: "work"; workId: string; composer: string | null; arranger: string | null };

export interface LibraryItem {
  /** Stable id, same scheme as `games.courseId`. */
  id: string;
  kind: LibraryKind;
  title: string;
  /** Secondary line, e.g. a work's composer. */
  subtitle?: string;
  group: LibraryGroup;
  /** Free-form tags for filtering; built-in scales carry "glider" / "theory" subset tags. */
  tags: string[];
  /** Target notes when known up front (absent for works and for un-fetched references). */
  notes?: CourseNote[];
  bpm?: number;
  source: LibrarySource;
  uses: LibraryUse[];
}

/**
 * A playable Pitch Glider course: a library item with notes and tempo. Kept as
 * its own named shape because Glider and its tests use it directly.
 */
export interface GliderCourse {
  id: string;
  title: string;
  group: Exclude<LibraryGroup, "Sheet music">;
  notes: CourseNote[];
  bpm: number;
}
