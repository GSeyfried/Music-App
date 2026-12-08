// The one list of built-in scale presets. It merges Pitch Glider's 6 scale
// courses and the Theory trainer's 14 curated presets (docs/coordination/
// CLAUDE.md: keep Theory's labels and order stable). Tags pick each subset:
// "theory" = Theory's 14 in their original order, "glider" = Glider's 6 (also
// in their original order, which happens to follow this list).
//
// Notes come from practice/scales.ts, the single scale-interval table.

import { APP_DEFAULTS } from "../settings/registry";

import { SCALE_LABELS, scaleNotes, TONIC_NAMES } from "../practice/scales";
import type { ScaleKind } from "../practice/types";
import type { CourseNote, GliderCourse, LibraryItem, LibraryUse } from "./types";

export type ScalePresetTag = "theory" | "glider";

export interface ScalePresetDef {
  /** Pitch class 0..11, C = 0. */
  tonic: number;
  kind: ScaleKind;
  /** Default tonic octave for courses (C4 = 4); activities refit to the singer's range. */
  octave: number;
  tags: readonly ScalePresetTag[];
}

/** Glider course tempo (beats per minute) for scales; chromatic runs slower. */
export const SCALE_COURSE_BPM = APP_DEFAULTS["library.scaleBpm"];
export const CHROMATIC_COURSE_BPM = APP_DEFAULTS["library.chromaticBpm"];

const T: readonly ScalePresetTag[] = ["theory"];
const TG: readonly ScalePresetTag[] = ["theory", "glider"];
const G: readonly ScalePresetTag[] = ["glider"];

/** Order matters: Theory shows its subset in this order, and so does Glider. */
export const SCALE_PRESET_DEFS: readonly ScalePresetDef[] = [
  { tonic: 0, kind: "major", octave: 4, tags: TG },
  { tonic: 7, kind: "major", octave: 3, tags: T },
  { tonic: 5, kind: "major", octave: 4, tags: T },
  { tonic: 2, kind: "major", octave: 4, tags: T },
  { tonic: 9, kind: "naturalMinor", octave: 3, tags: TG },
  { tonic: 4, kind: "naturalMinor", octave: 4, tags: T },
  { tonic: 0, kind: "harmonicMinor", octave: 4, tags: T },
  { tonic: 9, kind: "harmonicMinor", octave: 3, tags: T },
  { tonic: 0, kind: "melodicMinor", octave: 4, tags: T },
  { tonic: 2, kind: "dorian", octave: 4, tags: T },
  { tonic: 7, kind: "mixolydian", octave: 3, tags: T },
  { tonic: 0, kind: "majorPentatonic", octave: 4, tags: TG },
  { tonic: 9, kind: "minorPentatonic", octave: 3, tags: TG },
  { tonic: 0, kind: "blues", octave: 4, tags: TG },
  { tonic: 0, kind: "chromatic", octave: 4, tags: G },
];

export const scaleId = (tonic: number, kind: ScaleKind) => `scale:${tonic}:${kind}`;

/** Theory's label, e.g. "C Harmonic minor". */
export const scalePresetLabel = (tonic: number, kind: ScaleKind) => `${TONIC_NAMES[tonic]} ${SCALE_LABELS[kind]}`;

/** Library/Glider title, e.g. "C harmonic minor". */
export const scalePresetTitle = (tonic: number, kind: ScaleKind) => `${TONIC_NAMES[tonic]} ${SCALE_LABELS[kind].toLowerCase()}`;

export function scalePresetNotes(def: Pick<ScalePresetDef, "tonic" | "kind" | "octave">): CourseNote[] {
  return scaleNotes(def.tonic, def.kind, def.octave, "upDown").map((midi) => ({ midi, beats: 1 }));
}

export function scalePresetItem(def: ScalePresetDef): LibraryItem {
  const uses: LibraryUse[] = ["scales", "sing", "glider"];
  if (def.tags.includes("theory")) uses.push("theory");
  return {
    id: scaleId(def.tonic, def.kind),
    kind: "scale",
    title: scalePresetTitle(def.tonic, def.kind),
    group: "Scales",
    tags: [...def.tags],
    notes: scalePresetNotes(def),
    bpm: def.kind === "chromatic" ? CHROMATIC_COURSE_BPM : SCALE_COURSE_BPM,
    source: { type: "scale", tonic: def.tonic, scale: def.kind, octave: def.octave },
    uses,
  };
}

export const SCALE_ITEMS: readonly LibraryItem[] = SCALE_PRESET_DEFS.map(scalePresetItem);

/** Theory trainer presets: { tonic, kind, label } in Theory's order. */
export const THEORY_SCALE_PRESETS = SCALE_PRESET_DEFS.filter((def) => def.tags.includes("theory")).map((def) => ({
  tonic: def.tonic,
  kind: def.kind,
  label: scalePresetLabel(def.tonic, def.kind),
}));

/** Pitch Glider scale courses in Glider's order. */
export const GLIDER_SCALE_COURSES: readonly GliderCourse[] = SCALE_PRESET_DEFS.filter((def) => def.tags.includes("glider")).map((def) => {
  const item = scalePresetItem(def);
  return { id: item.id, title: item.title, group: "Scales", notes: item.notes!, bpm: item.bpm! };
});
