import { renderHook, act } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { fitCourseToRange } from "../games/courses";
import { normalizeRange as legacyNormalize } from "../games/logic";
import { octavesToFit as legacyOctavesToFit } from "../practice/range";
import {
  fitNotesToRange,
  normalizeRange,
  octaveForRange,
  octavesToFit,
  saveVoiceRange,
  useVoiceRange,
} from "../practice/voiceRange";
import { getAppSetting, resetAppSettings } from "../settings/appSettings";
import { findLibraryItem, gliderCourse } from "./catalog";

describe("voice range helpers", () => {
  beforeEach(() => resetAppSettings());

  it("keeps the old import locations working", () => {
    expect(legacyNormalize).toBe(normalizeRange);
    expect(legacyOctavesToFit).toBe(octavesToFit);
  });

  it("saves a normalised range and reads it back", () => {
    const { result } = renderHook(() => useVoiceRange());
    act(() => saveVoiceRange({ low: 70, high: 50 }));
    expect(result.current).toEqual({ low: 50, high: 70 });
    expect(getAppSetting("voice.rangeLowMidi")).toBe(50);
    act(() => saveVoiceRange({ low: 0, high: 0 }));
    expect(result.current).toEqual({ low: 21, high: 22 });
  });

  it("anchors octave fits on the median or the midpoint", () => {
    // Mary Had a Little Lamb spans 60..67, median 64, midpoint 63.5; range centre 45.5.
    const mary = [64, 62, 60, 62, 64, 64, 64, 62, 62, 62, 64, 67, 67];
    expect(octavesToFit(mary, 36, 55)).toBe(-24);
    expect(octavesToFit(mary, 36, 55, "midpoint")).toBe(-12);
    expect(octaveForRange(0, 12, 45, 69)).toBe(3);
  });

  it("fits a library item by whole octaves, Glider-style (midpoint)", () => {
    const mary = gliderCourse(findLibraryItem("melody:mary")!)!;
    const fitted = fitCourseToRange(mary, { low: 36, high: 55 });
    expect(fitted.notes.map((n) => n.midi)).toEqual(mary.notes.map((n) => n.midi - 12));
    expect(fitted.notes.map((n) => n.beats)).toEqual(mary.notes.map((n) => n.beats));
    expect(fitNotesToRange({ notes: [] }, { low: 40, high: 60 })).toEqual({ notes: [] });
  });
});
