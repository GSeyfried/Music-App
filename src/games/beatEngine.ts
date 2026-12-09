/**
 * Shared phrase model for percussion practice and GROOVE games.
 *
 * Like a melody course, a beat course is content: ordered cells with musical
 * duration. Playback and input are adapters over the resulting RhythmPattern,
 * so touch, computer keys, MIDI and microphone onsets all grade the same data.
 */
import type { DrumLane, RhythmHit, RhythmPattern } from "./grooveLogic";

export type BeatCellId = "rest" | "pear" | "lemon" | "triplet" | "coconut" | "watermelon";
export type BeatCourseId = "coconut-coconut" | "watermelon" | "watermelon-lemon" | "fruit-mix" | "rest-and-play" | "triplet-steps";
export type BeatLayer = "single" | "hatPulse" | "backbeat";
export type BeatTimingMode = "pulse" | "ownTempo";
export type BeatKeyboardMap = "homeRow" | "leftHand" | "numberRow";

export interface BeatCell {
  id: BeatCellId;
  word: string;
  syllables: readonly string[];
  /** Spoken metric position for each attack, or the count sustained through a rest. */
  counts: readonly string[];
  /** Even attack offsets inside one beat. */
  offsets: readonly number[];
}

export const BEAT_CELLS: Record<BeatCellId, BeatCell> = {
  rest: { id: "rest", word: "Rest", syllables: ["rest"], counts: ["count"], offsets: [] },
  pear: { id: "pear", word: "Pear", syllables: ["pear"], counts: ["1"], offsets: [0] },
  lemon: { id: "lemon", word: "Lemon", syllables: ["lem", "on"], counts: ["1", "&"], offsets: [0, 0.5] },
  triplet: { id: "triplet", word: "Trip-o-let", syllables: ["trip", "o", "let"], counts: ["1", "trip", "let"], offsets: [0, 1 / 3, 2 / 3] },
  coconut: { id: "coconut", word: "Coconut", syllables: ["co", "co", "nut"], counts: ["1", "e", "&"], offsets: [0, 0.25, 0.5] },
  watermelon: { id: "watermelon", word: "Watermelon", syllables: ["wa", "ter", "mel", "on"], counts: ["1", "e", "&", "a"], offsets: [0, 0.25, 0.5, 0.75] },
};

export interface BeatCourse {
  id: BeatCourseId;
  title: string;
  description: string;
  cells: readonly BeatCellId[];
}

export const BEAT_COURSES: readonly BeatCourse[] = [
  {
    id: "coconut-coconut",
    title: "Coconut coconut",
    description: "Two quick sounds and one longer sound: sixteenth, sixteenth, eighth.",
    cells: ["coconut", "coconut", "coconut", "coconut"],
  },
  {
    id: "watermelon",
    title: "Watermelon",
    description: "Even sixteenths: four sounds in every beat.",
    cells: ["watermelon", "watermelon", "watermelon", "watermelon"],
  },
  {
    id: "watermelon-lemon",
    title: "Watermelon lemon",
    description: "Move between four and two evenly spaced sounds.",
    cells: ["watermelon", "lemon", "watermelon", "lemon"],
  },
  {
    id: "fruit-mix",
    title: "Fruit mix",
    description: "One, two, three and four sounds across four beats.",
    cells: ["pear", "lemon", "coconut", "watermelon"],
  },
  {
    id: "rest-and-play",
    title: "Play and rest",
    description: "Keep the beat moving through silent spaces instead of stopping the count.",
    cells: ["pear", "rest", "lemon", "rest"],
  },
  {
    id: "triplet-steps",
    title: "Trip-o-let",
    description: "Three even sounds in every beat, counted trip-o-let.",
    cells: ["triplet", "triplet", "triplet", "triplet"],
  },
];

export function beatCourse(id: BeatCourseId): BeatCourse {
  return BEAT_COURSES.find((course) => course.id === id) ?? BEAT_COURSES[0];
}

/** Build one shared phrase. Layer choices deliberately change the exercise. */
export function buildBeatPattern(courseId: BeatCourseId, layer: BeatLayer): RhythmPattern {
  const course = beatCourse(courseId);
  const hits: RhythmHit[] = [];
  course.cells.forEach((cellId, beat) => {
    const offsets = BEAT_CELLS[cellId].offsets;
    offsets.forEach((offset, index) => hits.push({
      beat: beat + offset,
      lane: "kick",
      accent: offset === 0,
      durationBeats: (offsets[index + 1] ?? 1) - offset,
    }));
  });
  if (layer === "hatPulse" || layer === "backbeat") {
    for (let beat = 0; beat < course.cells.length; beat += 0.5) hits.push({ beat, lane: "hat", accent: Number.isInteger(beat), durationBeats: 0.5 });
  }
  if (layer === "backbeat") {
    for (let beat = 1; beat < course.cells.length; beat += 2) hits.push({ beat, lane: "snare", accent: true, durationBeats: 1 });
  }
  hits.sort((a, b) => a.beat - b.beat || laneOrder(a.lane) - laneOrder(b.lane));
  return { id: `${course.id}:${layer}`, name: course.title, beats: course.cells.length, hits };
}

/** A microphone hears one combined attack, not simultaneous kit voices. */
export function timingOnlyPattern(pattern: RhythmPattern): RhythmPattern {
  const hits: RhythmHit[] = [];
  for (const hit of pattern.hits) {
    if (!hits.some((candidate) => Math.abs(candidate.beat - hit.beat) < 1e-6)) hits.push({ ...hit, lane: "kick" });
  }
  return { ...pattern, id: `${pattern.id}:timing`, hits };
}

export const BEAT_KEYBOARD_MAPS: Record<BeatKeyboardMap, Record<DrumLane, string>> = {
  homeRow: { kick: "f", snare: "j", hat: "k" },
  leftHand: { kick: "a", snare: "s", hat: "d" },
  numberRow: { kick: "1", snare: "2", hat: "3" },
};

export function drumLaneForKey(key: string, map: BeatKeyboardMap): DrumLane | null {
  const normalized = key.toLowerCase();
  const entry = Object.entries(BEAT_KEYBOARD_MAPS[map]).find(([, mapped]) => mapped === normalized);
  return (entry?.[0] as DrumLane | undefined) ?? null;
}

function laneOrder(lane: DrumLane): number {
  return lane === "kick" ? 0 : lane === "snare" ? 1 : 2;
}
