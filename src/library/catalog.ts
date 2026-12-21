// Catalog assembly and search. Pure: callers pass in references and works
// from their own stores (practice store, score library); this module never
// owns or fetches them.

import { APP_DEFAULTS } from "../settings/registry";

import { useMemo } from "react";
import type { ReferenceDetail, ReferenceSummary, Take } from "../practice/types";
import type { WorkSummary } from "../score/types";
import { CHORD_ITEMS, parseChordLibraryId } from "./chords";
import { MELODY_ITEMS } from "./melodies";
import { SCALE_ITEMS } from "./scales";
import { RHYTHM_ITEMS } from "./rhythms";
import type { CourseNote, GliderCourse, LibraryItem, LibraryKind, LibraryUse } from "./types";

/** Tempo for a reference course when its take has no grid tempo. */
export const REFERENCE_DEFAULT_BPM = APP_DEFAULTS["library.referenceBpm"];

/** Built-in content, including the searchable generated chord library. */
export function builtInItems(): readonly LibraryItem[] {
  return BUILT_IN_ITEMS;
}
const BUILT_IN_ITEMS: readonly LibraryItem[] = [...SCALE_ITEMS, ...MELODY_ITEMS, ...CHORD_ITEMS, ...RHYTHM_ITEMS];

// ---- References ---------------------------------------------------------------

/** Target notes from a saved Practice take: note order, rhythm in beats (0.25..4). */
export function courseNotesFromTake(take: Take): CourseNote[] {
  if (take.notes.length === 0) return [];
  const beatFrames = take.grid?.beatFrames && take.grid.beatFrames > 0 ? take.grid.beatFrames : null;
  const starts = take.notes.map((note) => note.startFrame);
  return take.notes.map((note, index) => {
    const nextStart = starts[index + 1];
    const frames = nextStart === undefined ? note.endFrame - note.startFrame : nextStart - note.startFrame;
    const beats = beatFrames ? frames / beatFrames : frames / Math.max(1, take.notes[0].endFrame - take.notes[0].startFrame);
    return { midi: Math.round(note.midi), beats: Math.min(4, Math.max(0.25, beats)) };
  });
}

/**
 * A Practice reference as a library item. Pass the full take when you have it
 * (from `practice_get_reference`) to include notes; listings from summaries
 * alone leave `notes` absent.
 */
export function referenceItem(summary: ReferenceSummary, take?: Take): LibraryItem {
  const notes = take ? courseNotesFromTake(take) : undefined;
  return {
    id: `reference:${summary.id}`,
    kind: "reference",
    title: summary.name,
    group: "My references",
    tags: [],
    ...(notes ? { notes } : {}),
    bpm: summary.bpm ?? REFERENCE_DEFAULT_BPM,
    source: { type: "reference", referenceId: summary.id },
    uses: ["sing", "glider", "play"],
  };
}

/** Convert a saved Practice take into a Glider course without moving raw audio into the UI. */
export function courseFromReference(detail: ReferenceDetail): GliderCourse | null {
  return gliderCourse(referenceItem(detail.summary, detail.take));
}

// ---- Score-library works ----------------------------------------------------------

/** A score-library work. Works have no `notes` here; the score follower loads them. */
export function workItem(work: WorkSummary): LibraryItem {
  const credit = [work.composer, work.arranger].filter(Boolean).join(" · ");
  return {
    id: `work:${work.id}`,
    kind: "work",
    title: work.title,
    ...(credit ? { subtitle: credit } : {}),
    group: "Sheet music",
    tags: [...work.tags],
    source: { type: "work", workId: work.id, composer: work.composer, arranger: work.arranger },
    uses: ["sheet", "learn", "theory"],
  };
}

// ---- Conversions and ids ------------------------------------------------------------

/** The Glider course for an item, or null if it has no notes yet (or is a work). */
export function gliderCourse(item: LibraryItem): GliderCourse | null {
  if (item.group === "Sheet music" || !item.notes || item.notes.length === 0) return null;
  return { id: item.id, title: item.title, group: item.group, notes: item.notes, bpm: item.bpm ?? REFERENCE_DEFAULT_BPM };
}

export type ParsedLibraryId =
  | { kind: "scale"; tonic: number; scale: string }
  | { kind: "melody"; slug: string }
  | { kind: "chord"; root: string; definitionId: string; inversion: number }
  | { kind: "rhythm"; beatId: string }
  | { kind: "reference"; referenceId: string }
  | { kind: "work"; workId: string };

/** Split a library / `games.courseId` id into its parts. "free" and unknown ids give null. */
export function parseLibraryId(id: string): ParsedLibraryId | null {
  const colon = id.indexOf(":");
  if (colon <= 0) return null;
  const prefix = id.slice(0, colon);
  const rest = id.slice(colon + 1);
  if (!rest) return null;
  switch (prefix) {
    case "scale": {
      const [tonic, scale] = rest.split(":");
      const n = Number(tonic);
      return Number.isInteger(n) && n >= 0 && n < 12 && scale ? { kind: "scale", tonic: n, scale } : null;
    }
    case "melody":
      return { kind: "melody", slug: rest };
    case "chord": {
      const chord = parseChordLibraryId(id);
      return chord ? { kind: "chord", ...chord } : null;
    }
    case "rhythm":
      return RHYTHM_ITEMS.some((item) => item.source.type === "rhythm" && item.source.beatId === rest)
        ? { kind: "rhythm", beatId: rest }
        : null;
    case "reference":
      return { kind: "reference", referenceId: rest };
    case "work":
      return { kind: "work", workId: rest };
    default:
      return null;
  }
}

/** Find an item by id in a list (built-ins by default). */
export function findLibraryItem(id: string, items: readonly LibraryItem[] = BUILT_IN_ITEMS): LibraryItem | undefined {
  return items.find((item) => item.id === id);
}

// ---- Search -------------------------------------------------------------------------

export interface LibraryFilter {
  /**
   * Free text; every query word must start a word of the title, subtitle,
   * group or a tag ("a minor" finds "A natural minor", not "E natural minor").
   * Case- and accent-insensitive.
   */
  query?: string;
  kind?: LibraryKind | readonly LibraryKind[];
  /** Only items this activity can open. */
  use?: LibraryUse;
  /** Only items carrying this tag (e.g. "theory", "glider"). */
  tag?: string;
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Filter items, keeping their order. */
export function filterLibrary(items: readonly LibraryItem[], filter: LibraryFilter = {}): LibraryItem[] {
  const kinds = filter.kind === undefined ? null : Array.isArray(filter.kind) ? filter.kind : [filter.kind];
  const words = fold(filter.query ?? "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return items.filter((item) => {
    if (kinds && !kinds.includes(item.kind)) return false;
    if (filter.use && !item.uses.includes(filter.use)) return false;
    if (filter.tag && !item.tags.includes(filter.tag)) return false;
    if (words.length === 0) return true;
    const haystack = fold([item.title, item.subtitle ?? "", item.group, ...item.tags].join(" ")).split(/[^\p{L}\p{N}]+/u);
    return words.every((word) => haystack.some((w) => w.startsWith(word)));
  });
}

/** Built-ins, then references, then works. Pure; callers supply the store data. */
export function assembleLibrary(references: readonly ReferenceSummary[] = [], works: readonly WorkSummary[] = []): LibraryItem[] {
  return [...BUILT_IN_ITEMS, ...references.map((r) => referenceItem(r)), ...works.map(workItem)];
}

/**
 * The whole catalog for the Library tab or a "Pick from Library" sheet. Does
 * not own the practice or score stores: pass their current lists in.
 */
export function useLibraryItems(references: readonly ReferenceSummary[] = [], works: readonly WorkSummary[] = []): LibraryItem[] {
  return useMemo(() => assembleLibrary(references, works), [references, works]);
}
