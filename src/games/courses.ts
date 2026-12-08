// Pitch Glider's quick course list and range fitting. The content and
// conversions live in src/library/ (one catalog for every activity).

import { fitNotesToRange, type MidiRange } from "../practice/voiceRange";
import { MELODY_COURSES } from "../library/melodies";
import { GLIDER_SCALE_COURSES } from "../library/scales";
import type { GliderCourse } from "../library/types";

export const SCALE_COURSES: readonly GliderCourse[] = GLIDER_SCALE_COURSES;

export const BUNDLED_COURSES: readonly GliderCourse[] = [...SCALE_COURSES, ...MELODY_COURSES];

/** Shift a whole course by octaves so its centre (midpoint of lowest and highest) is as close as possible to the selected range's. */
export function fitCourseToRange(course: GliderCourse, range: MidiRange): GliderCourse {
  return fitNotesToRange(course, range);
}

/** Ensure every course target is visible while retaining the user's range when possible. */
export function rangeForCourse(course: GliderCourse | null, range: MidiRange): MidiRange {
  if (!course || course.notes.length === 0) return range;
  const low = Math.min(range.low, ...course.notes.map((note) => note.midi - 1));
  const high = Math.max(range.high, ...course.notes.map((note) => note.midi + 1));
  return { low, high };
}
