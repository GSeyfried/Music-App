import { describe, expect, it } from "vitest";
import { boundaryStrengths, motifBoundaries, motifSections } from "./phrases";
import type { LearnSong, SongMeasure, SongNote } from "./song";

/** 4/4 at 1 s per beat. `bars` = right-hand (beat, midi, beats) per measure; left hand holds `bass` per measure. */
function song(bars: [number, number, number][][], bass: number[] = [], markers: LearnSong["markers"] = []): LearnSong {
  const measures: SongMeasure[] = bars.map((_, i) => ({ order: i, measure: i, label: String(i + 1), start: i * 4, end: i * 4 + 4, beats: [0, 1, 2, 3].map((b) => i * 4 + b), time: { beats: 4, beatType: 4 }, keyFifths: 0, keyMinor: false }));
  const notes: SongNote[] = [];
  bars.forEach((bar, i) => {
    for (const [beat, midi, len] of bar) notes.push({ index: 0, midi, start: i * 4 + beat, end: i * 4 + beat + len, hand: "right", velocity: 80, measure: i, beats: len });
    if (bass[i] !== undefined) notes.push({ index: 0, midi: bass[i], start: i * 4, end: i * 4 + 4, hand: "left", velocity: 70, measure: i, beats: 4 });
  });
  notes.sort((a, b) => a.start - b.start || a.midi - b.midi).forEach((n, i) => (n.index = i));
  return { title: "t", notes, measures, pedals: [], markers, duration: bars.length * 4, qpm: 60, low: 40, high: 90 };
}

const run = (start: number): [number, number, number][] => [0, 1, 2, 3].map((b) => [b, start + b * 2, 1]);
const hold = (midi: number): [number, number, number][] => [[0, midi, 3]]; // long note, then a beat of rest

describe("motif sections", () => {
  it("splits a 3-measure motif (two runs + a held note) where it repeats, not every 4 measures", () => {
    const motif = [run(72), run(76), hold(72)];
    const s = song([...motif, ...motif, ...motif], [48, 55, 48, 48, 55, 48, 48, 55, 48]);
    const secs = motifSections(s, false);
    expect(secs.map((x) => [x.first, x.last])).toEqual([[0, 2], [3, 5], [6, 8]]);
    expect(secs.map((x) => x.name.split(" ")[0])).toEqual(["A", "A", "A"]);
  });

  it("labels a new motif B and a transposed repeat as a variant or the same motif", () => {
    const a = [run(72), hold(79)];
    const b: [number, number, number][][] = [[[0, 60, 1], [2, 62, 2]], [[0, 64, 0.5], [0.5, 65, 0.5], [1, 67, 2]]];
    const s = song([...a, ...b, ...a, ...a.map((bar) => bar.map(([t, m, l]) => [t, m + 2, l] as [number, number, number]))]);
    const names = motifSections(s, false).map((x) => x.name.split(" ")[0]);
    expect(names[0]).toBe("A");
    expect(names).toContain("B");
    expect(names[names.length - 1]).toMatch(/^A/);
  });

  it("a rest or long note before a barline is a strong boundary", () => {
    const s = song([run(60), hold(67), run(60), run(64)]);
    const st = boundaryStrengths(s);
    expect(st[2]).toBeGreaterThan(st[3]);
  });

  it("never exceeds the longest motif and keeps markers as outer names", () => {
    const s = song(Array.from({ length: 20 }, (_, i) => run(60 + (i % 5))), [], [{ measure: 0, name: "Intro" }, { measure: 10, name: "Verse" }]);
    const secs = motifSections(s, true, { minMeasures: 2, maxMeasures: 6, preferMeasures: 4, sectionCost: 0.6, lengthWeight: 0.7, repeatSimilarity: 0.72 });
    expect(secs.every((x) => x.last - x.first + 1 <= 6 && x.last - x.first + 1 >= 2)).toBe(true);
    expect(secs.some((x) => x.first === 10)).toBe(true);
    expect(secs[0].name.startsWith("Intro")).toBe(true);
    expect(secs[secs.length - 1].last).toBe(19);
  });

  it("boundaries cover the whole song", () => {
    const b = motifBoundaries(new Array(13).fill(0));
    expect(b[0]).toBe(0);
    expect(b[b.length - 1]).toBe(12);
  });
});
