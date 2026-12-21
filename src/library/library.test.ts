import { renderHook, act } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { BUNDLED_COURSES } from "../games/courses";
import type { ReferenceDetail, ReferenceSummary, Take } from "../practice/types";
import type { WorkSummary } from "../score/types";
import { getAppSetting, resetAppSettings } from "../settings/appSettings";
import { SCALE_PRESETS } from "../theory/trainerLogic";
import { CHORD_CATALOG, RECOGNITION_CHORDS } from "./generatedChordCatalog";
import {
  assembleLibrary,
  builtInItems,
  courseFromReference,
  filterLibrary,
  findLibraryItem,
  gliderCourse,
  parseLibraryId,
  referenceItem,
  workItem,
} from "./catalog";
import { MELODY_ITEMS } from "./melodies";
import { CHORD_ITEMS, chordLibraryId, chordRef, parseChordLibraryId, renderChord } from "./chords";
import { recentItems, pushRecent, useRecent, withRecent, LIBRARY_RECENT_CAP } from "./recent";
import { SCALE_ITEMS, THEORY_SCALE_PRESETS } from "./scales";

const summary = (id: string, name: string, bpm: number | null = 100) => ({ id, name, bpm }) as unknown as ReferenceSummary;
const work = (id: string, title: string, composer: string | null, tags: string[] = []) =>
  ({ id, title, composer, arranger: null, tags }) as unknown as WorkSummary;

const take = {
  sampleRate: 48_000,
  durationFrames: 48_000,
  notes: [
    { startFrame: 0, endFrame: 20_000, note: 60, midi: 60, cents: 0, stabilityCents: 0, clarity: 1, frames: 1 },
    { startFrame: 24_000, endFrame: 44_000, note: 62, midi: 62, cents: 0, stabilityCents: 0, clarity: 1, frames: 1 },
  ],
  pitch: [],
  onsets: [],
  grid: { bpm: 120, beatsPerBar: 4, beatUnit: 4, beatFrames: 24_000, originFrame: 0, startAligned: true },
  timing: {
    inputStartFrame: 0,
    transportStartFrame: null,
    transportRatio: null,
    clock: "mapped",
    clockUncertaintyMs: 0,
    latencyCompensationMs: 0,
    analysisDroppedFrames: 0,
  },
} satisfies Take;

describe("library ids", () => {
  it("keeps every pre-catalog games.courseId", () => {
    const legacy = [
      "scale:0:major",
      "scale:9:naturalMinor",
      "scale:0:majorPentatonic",
      "scale:9:minorPentatonic",
      "scale:0:blues",
      "scale:0:chromatic",
      "melody:twinkle",
      "melody:mary",
      "melody:ode",
      "melody:frere",
    ];
    expect(BUNDLED_COURSES.map((c) => c.id)).toEqual(legacy);
    for (const id of legacy) expect(findLibraryItem(id)?.id).toBe(id);
    expect(BUNDLED_COURSES.map((c) => c.title)).toEqual([
      "C major",
      "A natural minor",
      "C major pentatonic",
      "A minor pentatonic",
      "C blues",
      "C chromatic",
      "Twinkle, Twinkle, Little Star",
      "Mary Had a Little Lamb",
      "Ode to Joy",
      "Frère Jacques",
    ]);
  });

  it("has unique ids and parses every scheme", () => {
    const ids = builtInItems().map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(parseLibraryId("scale:9:naturalMinor")).toEqual({ kind: "scale", tonic: 9, scale: "naturalMinor" });
    expect(parseLibraryId("melody:ode")).toEqual({ kind: "melody", slug: "ode" });
    expect(parseLibraryId("chord:fb:major:0")).toEqual({ kind: "chord", root: "Fb", definitionId: "major", inversion: 0 });
    expect(parseLibraryId("rhythm:tresillo")).toEqual({ kind: "rhythm", beatId: "tresillo" });
    expect(parseLibraryId("reference:abc:1")).toEqual({ kind: "reference", referenceId: "abc:1" });
    expect(parseLibraryId("work:w1")).toEqual({ kind: "work", workId: "w1" });
    expect(parseLibraryId("free")).toBeNull();
    expect(parseLibraryId("scale:12:major")).toBeNull();
    expect(parseLibraryId("chord:c:major:3")).toBeNull();
    expect(parseLibraryId("rhythm:not-a-beat")).toBeNull();
    expect(parseLibraryId("bogus:1")).toBeNull();
  });

  it("resolves references and works with the same id scheme", () => {
    expect(referenceItem(summary("r1", "Warmup")).id).toBe("reference:r1");
    expect(courseFromReference({ summary: summary("r1", "Warmup", null), take, attempts: [] } as unknown as ReferenceDetail)).toEqual({
      id: "reference:r1",
      title: "Warmup",
      group: "My references",
      notes: [
        { midi: 60, beats: 1 },
        { midi: 62, beats: 20_000 / 24_000 },
      ],
      bpm: 80,
    });
    expect(courseFromReference({ summary: summary("r2", "Empty"), take: { ...take, notes: [] }, attempts: [] } as unknown as ReferenceDetail)).toBeNull();
    const w = workItem(work("w1", "Air", "Bach"));
    expect(w).toMatchObject({ id: "work:w1", kind: "work", subtitle: "Bach", uses: ["sheet", "learn", "theory"] });
    expect(w.notes).toBeUndefined();
    expect(gliderCourse(w)).toBeNull();
  });
});

describe("shared chord catalog", () => {
  it("keeps a large practical library while limiting recognition to the proven subset", () => {
    expect(CHORD_CATALOG).toHaveLength(51);
    expect(RECOGNITION_CHORDS).toHaveLength(11);
    expect(CHORD_ITEMS).toHaveLength(51 * 21);
    expect(new Set(CHORD_CATALOG.map((chord) => chord.id)).size).toBe(CHORD_CATALOG.length);
  });

  it("round-trips stable semantic ids and derives inversions", () => {
    const ref = chordRef("C", "major", 1);
    expect(chordLibraryId(ref)).toBe("chord:c:major:1");
    expect(parseChordLibraryId("chord:c:major:1")).toEqual(ref);
    expect(renderChord(ref)).toMatchObject({ symbol: "C/E", midis: [64, 67, 72] });
  });

  it("preserves written enharmonics even when the piano pitches match", () => {
    const fb = renderChord(chordRef("Fb", "major"))!;
    const e = renderChord(chordRef("E", "major"))!;
    expect(fb.midis).toEqual(e.midis);
    expect(fb.tones.map((tone) => tone.label)).toEqual(["F♭4", "A♭4", "C♭5"]);
    expect(e.tones.map((tone) => tone.label)).toEqual(["E4", "G♯4", "B4"]);
  });
});

describe("scale presets", () => {
  it("gives Theory its 14 presets in the original order and labels", () => {
    expect(SCALE_PRESETS).toBe(THEORY_SCALE_PRESETS);
    expect(SCALE_PRESETS.map((p) => p.label)).toEqual([
      "C Major",
      "G Major",
      "F Major",
      "D Major",
      "A Natural minor",
      "E Natural minor",
      "C Harmonic minor",
      "A Harmonic minor",
      "C Melodic minor",
      "D Dorian",
      "G Mixolydian",
      "C Major pentatonic",
      "A Minor pentatonic",
      "C Blues",
    ]);
  });

  it("builds up-and-down notes from the shared scale table", () => {
    const cMajor = findLibraryItem("scale:0:major")!;
    expect(cMajor.notes!.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72, 71, 69, 67, 65, 64, 62, 60]);
    // Melodic minor descends as natural minor (practice/scales.ts).
    const melodic = findLibraryItem("scale:0:melodicMinor")!;
    expect(melodic.notes!.slice(8).map((n) => n.midi)).toEqual([70, 68, 67, 65, 63, 62, 60]);
    expect(SCALE_ITEMS.every((i) => i.uses.includes("scales") && i.uses.includes("glider"))).toBe(true);
    expect(SCALE_ITEMS.filter((i) => i.uses.includes("theory"))).toHaveLength(14);
  });
});

describe("search and filter", () => {
  const items = assembleLibrary([summary("r1", "My warmup")], [work("w1", "Ave Maria", "Schubert", ["choir"])]);

  it("assembles built-ins, references and works in order", () => {
    expect(items.map((i) => i.kind)).toEqual([...builtInItems().map((i) => i.kind), "reference", "work"]);
  });

  it("filters by kind, use and tag", () => {
    expect(filterLibrary(items, { kind: "melody" })).toEqual(MELODY_ITEMS);
    expect(filterLibrary(items, { kind: ["reference", "work"] }).map((i) => i.id)).toEqual(["reference:r1", "work:w1"]);
    expect(filterLibrary(items, { use: "sheet" }).map((i) => i.id)).toEqual(["work:w1"]);
    expect(filterLibrary(items, { use: "play" }).map((i) => i.id)).toEqual(["reference:r1"]);
    expect(filterLibrary(items, { tag: "glider", kind: "scale" }).map((i) => i.id)).toEqual(BUNDLED_COURSES.filter((c) => c.group === "Scales").map((c) => c.id));
  });

  it("searches words across title, subtitle, group and tags, ignoring case and accents", () => {
    expect(filterLibrary(items, { query: "frere" }).map((i) => i.id)).toEqual(["melody:frere"]);
    expect(filterLibrary(items, { query: "SCHUBERT" }).map((i) => i.id)).toEqual(["work:w1"]);
    expect(filterLibrary(items, { query: "choir" }).map((i) => i.id)).toEqual(["work:w1"]);
    expect(filterLibrary(items, { query: "a minor", kind: "scale" }).map((i) => i.id)).toEqual([
      "scale:9:naturalMinor",
      "scale:9:harmonicMinor",
      "scale:9:minorPentatonic",
    ]);
    expect(filterLibrary(items, { query: "  " })).toHaveLength(items.length);
    expect(filterLibrary(items, { query: "zzz" })).toEqual([]);
  });
});

describe("recent", () => {
  beforeEach(() => resetAppSettings());

  it("dedupes, puts the newest first and caps", () => {
    expect(withRecent(["a", "b", "c"], "b")).toEqual(["b", "a", "c"]);
    expect(withRecent(["a", "b"], "c", 2)).toEqual(["c", "a"]);
    const many = Array.from({ length: 30 }, (_, i) => `x${i}`);
    expect(withRecent(many, "new")).toHaveLength(LIBRARY_RECENT_CAP);
  });

  it("persists through the library.recent setting and resolves items", () => {
    const { result } = renderHook(() => useRecent());
    expect(result.current).toEqual([]);
    act(() => {
      pushRecent("melody:ode");
      pushRecent("scale:0:major");
      pushRecent("melody:ode");
      pushRecent("free");
    });
    expect(result.current).toEqual(["melody:ode", "scale:0:major"]);
    expect(getAppSetting("library.recent")).toEqual(["melody:ode", "scale:0:major"]);
    expect(recentItems(["reference:gone", ...result.current], builtInItems()).map((i) => i.id)).toEqual(["melody:ode", "scale:0:major"]);
  });
});
