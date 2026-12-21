import { describe, expect, it } from "vitest";
import { chordRef } from "../library/chords";
import { generateArpeggioExercise, generateProgressionExercise, generateScaleExercise, parseProgression } from "./exercises";

const inRange = (midis: number[]) => midis.every((midi) => midi >= 48 && midi <= 108);

describe("falling-notes exercise generators", () => {
  it("builds a spelled two-octave scale for parallel hands with Up and Down sections", () => {
    const song = generateScaleExercise({ tonic: 6, kind: "major", octaves: 2, direction: "upDown", hands: "both", noteValue: "eighth" });
    expect(song.title).toContain("F♯ major");
    expect(song.markers.map((marker) => marker.name)).toEqual(["Up", "Down"]);
    expect(new Set(song.notes.map((note) => note.hand))).toEqual(new Set(["left", "right"]));
    expect(song.notes.find((note) => note.midi % 12 === 6)?.label).toBe("F♯");
    expect(inRange(song.notes.map((note) => note.midi))).toBe(true);
  });

  it("keeps note timing and measures consistent", () => {
    const song = generateScaleExercise({ tonic: 0, kind: "major", octaves: 1, direction: "up", hands: "right", noteValue: "sixteenth", qpm: 60 });
    expect(song.notes.slice(0, 3).map((note) => note.start)).toEqual([0, 0.25, 0.5]);
    for (const note of song.notes) {
      expect(note.start).toBeGreaterThanOrEqual(song.measures[note.measure].start);
      expect(note.start).toBeLessThan(song.measures[note.measure].end);
      expect(note.end).toBeLessThanOrEqual(song.duration);
    }
  });

  it("creates every inversion of a chord arpeggio for either hand", () => {
    const song = generateArpeggioExercise({ chord: chordRef("Bb", "dominant-7"), inversions: "all", octaves: 1, hands: "left", noteValue: "eighth" });
    expect(song.markers).toHaveLength(4);
    expect(song.markers[0].name).toContain("B♭7 · Root");
    expect(song.notes.every((note) => note.hand === "left")).toBe(true);
    expect(inRange(song.notes.map((note) => note.midi))).toBe(true);
  });

  it("uses chord symbols as progression section names and adds broken left-hand notes", () => {
    const song = generateProgressionExercise({ tonic: 2, progression: "I-V-vi-IV", leftHand: "broken" });
    expect(song.markers.map((marker) => marker.name)).toEqual(["D", "A", "Bm", "G"]);
    expect(song.measures).toHaveLength(4);
    for (let measure = 0; measure < 4; measure += 1) {
      expect(song.notes.filter((note) => note.measure === measure && note.hand === "left")).toHaveLength(4);
      expect(song.notes.filter((note) => note.measure === measure && note.hand === "right").length).toBeGreaterThanOrEqual(3);
    }
    expect(inRange(song.notes.map((note) => note.midi))).toBe(true);
  });

  it("accepts song harmony as an ordered chord chart", () => {
    const song = generateProgressionExercise(
      { tonic: 0, progression: "I-V-vi-IV", leftHand: "root" },
      [
        { ref: chordRef("Eb", "major"), label: "m. 1" },
        { ref: chordRef("Bb", "major"), label: "m. 2" },
      ],
    );
    expect(song.title).toBe("Song chord chart");
    expect(song.markers.map((marker) => marker.name)).toEqual(["E♭", "B♭"]);
  });
});

describe("chord chart labels", () => {
  it("each chord carries its name and number, at its measure", () => {
    const song = generateProgressionExercise({ tonic: 0, progression: "I-V-vi-IV", leftHand: "root" });
    expect(song.chords?.map((c) => [c.name, c.numeral])).toEqual([
      ["C", "I"],
      ["G", "V"],
      ["Am", "vi"],
      ["F", "IV"],
    ]);
    expect(song.chords?.[1].time).toBeCloseTo(song.measures[1].start);
    const blues = generateProgressionExercise({ tonic: 7, progression: "12-bar-blues", leftHand: "root" });
    expect(blues.chords?.[4].numeral).toBe("IV7");
  });
});

describe("custom progressions", () => {
  it("reads Roman numerals in the key, with sevenths and diminished", () => {
    const p = parseProgression("I vi ii V7 vii°", 0);
    expect(p.errors).toEqual([]);
    expect(p.minor).toBe(false);
    expect(p.chords.map((c) => `${c.ref.root}:${c.ref.definitionId}`)).toEqual(["C:major", "A:minor", "D:minor", "G:dominant-7", "B:diminished"]);
    expect(p.chords.map((c) => c.label)).toEqual(["I", "vi", "ii", "V7", "vii°"]);
  });
  it("a minor-key progression and flat numerals", () => {
    const p = parseProgression("i bVI bIII bVII", 9);
    expect(p.minor).toBe(true);
    expect(p.chords.map((c) => `${c.ref.root}:${c.ref.definitionId}`)).toEqual(["A:minor", "F:major", "C:major", "G:major"]);
    expect(parseProgression("i VI III VII", 9).chords.map((c) => c.ref.root)).toEqual(["A", "F", "C", "G"]);
    const q = parseProgression("I-bVII-IV", 0);
    expect(q.chords.map((c) => c.ref.root)).toEqual(["C", "Bb", "F"]);
  });
  it("reads chord names and reports what it cannot read", () => {
    const p = parseProgression("C, Am | Fmaj7 G7 Xyz", 0);
    expect(p.chords.map((c) => `${c.ref.root}:${c.ref.definitionId}`)).toEqual(["C:major", "A:minor", "F:major-7", "G:dominant-7"]);
    expect(p.errors).toEqual(["Xyz"]);
  });
  it("generates a chord chart with labels from a custom progression", () => {
    const song = generateProgressionExercise({ tonic: 7, progression: "custom", custom: "I IV V", leftHand: "root" });
    expect(song.chords?.map((c) => [c.name, c.numeral])).toEqual([
      ["G", "I"],
      ["C", "IV"],
      ["D", "V"],
    ]);
    expect(song.title).toBe("I–IV–V in G");
  });
});

describe("every key / every type", () => {
  it("joins exercises one section per key, in circle-of-fifths order", async () => {
    const { circleFrom, concatExercises } = await import("./exercises");
    expect(circleFrom(5)).toEqual([5, 0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10]);
    const parts = circleFrom(0).slice(0, 3).map((t) => ({ name: `k${t}`, song: generateScaleExercise({ tonic: t, kind: "major", octaves: 1, direction: "up", hands: "right", noteValue: "quarter" }) }));
    const song = concatExercises(parts, "All");
    expect(song.markers.map((m) => m.name)).toEqual(["k0", "k7", "k2"]);
    expect(song.measures.length).toBe(parts.reduce((s, p) => s + p.song.measures.length, 0));
    expect(song.notes.every((n, i) => i === 0 || n.start >= song.notes[i - 1].start)).toBe(true);
    expect(song.notes.every((n) => n.end <= song.duration + 1e-9)).toBe(true);
    expect(song.notes.find((n) => n.start >= song.measures[parts[0].song.measures.length].start)?.label).toBe("G");
  });
});
