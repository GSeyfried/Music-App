import { describe, expect, it } from "vitest";
import { renderChord } from "../library/chords";
import type { Harmony, Score } from "../score/types";
import pianoScore from "../score/fixtures/piano.score.json";
import { chordInversionSet, diatonicChords, harmonyToRef, songChords } from "./chordSources";

const numerals = (chords: ReturnType<typeof diatonicChords>) => chords.map((c) => `${c.label}=${renderChord(c.ref)!.symbol}`).join(" ");
const h = (step: string, alter: number, kind: string, extra: Partial<Harmony> = {}): Harmony => ({ tick: 0, root: { step, alter }, kind, text: null, bass: null, degrees: [], ...extra });

describe("chords of a key", () => {
  it("major key triads and sevenths", () => {
    expect(numerals(diatonicChords({ letter: "C", alter: 0 }, "major", false))).toBe("I=C ii=Dm iii=Em IV=F V=G vi=Am vii°=Bdim");
    expect(numerals(diatonicChords({ letter: "C", alter: 0 }, "major", true))).toBe("Imaj7=Cmaj7 ii7=Dm7 iii7=Em7 IVmaj7=Fmaj7 V7=G7 vi7=Am7 viiø7=Bm7b5");
  });

  it("spells sharp and flat keys by degree", () => {
    expect(numerals(diatonicChords({ letter: "E", alter: -1 }, "major", false))).toBe("I=E♭ ii=Fm iii=Gm IV=A♭ V=B♭ vi=Cm vii°=Ddim");
    expect(numerals(diatonicChords({ letter: "F", alter: 1 }, "major", false))).toContain("vii°=E♯dim");
  });

  it("minor keys: harmonic raises V and vii°, natural does not", () => {
    expect(numerals(diatonicChords({ letter: "A", alter: 0 }, "minor", false))).toBe("i=Am ii°=Bdim III=C iv=Dm V=E VI=F vii°=G♯dim");
    expect(numerals(diatonicChords({ letter: "A", alter: 0 }, "minor", false, "natural"))).toBe("i=Am ii°=Bdim III=C iv=Dm v=Em VI=F VII=G");
  });
});

describe("song chords", () => {
  it("maps MusicXML chord symbols, slash basses and common alterations", () => {
    expect(harmonyToRef(h("B", -1, "minor-seventh"))).toEqual({ root: "Bb", definitionId: "minor-7", inversion: 0 });
    expect(harmonyToRef(h("C", 0, "major", { bass: { step: "E", alter: 0 } }))).toEqual({ root: "C", definitionId: "major", inversion: 1 });
    expect(harmonyToRef(h("G", 0, "dominant", { degrees: [{ value: 9, alter: -1, kind: "add" }] }))?.definitionId).toBe("dominant-flat-9");
    expect(harmonyToRef(h("C", 0, "none"))).toBeNull(); // N.C.
    expect(harmonyToRef(h("C", 0, "major", { bass: { step: "D", alter: 0 } }))).toBeNull(); // bass outside the chord
  });

  it("prefers chord symbols and collapses repeats", () => {
    const score = structuredClone(pianoScore) as unknown as Score;
    score.parts[0].measures[0].harmonies = [h("F", 0, "major"), { ...h("F", 0, "major"), tick: 2 }];
    score.parts[0].measures[1].harmonies = [h("B", -1, "major")];
    const song = songChords(score);
    expect(song.origin).toBe("symbols");
    expect(song.chords.map((c) => renderChord(c.ref)!.symbol)).toEqual(["F", "B♭"]);
  });

  it("uses the chord symbols exported from the MusicXML fixture", () => {
    const song = songChords(pianoScore as unknown as Score);
    expect(song.origin).toBe("symbols");
    expect(song.chords.length).toBeGreaterThan(0);
    expect(renderChord(song.chords[0].ref)!.name).toBe("F major");
  });

  it("falls back to chords written in the notes, keeping their spelling", () => {
    const score = structuredClone(pianoScore) as unknown as Score;
    for (const part of score.parts) for (const measure of part.measures) measure.harmonies = [];
    const song = songChords(score);
    expect(song.origin).toBe("notes");
    expect(song.chords.length).toBeGreaterThan(0);
    expect(renderChord(song.chords[0].ref)!.name).toBe("F major");
  });

  it("a Library chord in every inversion", () => {
    expect(chordInversionSet({ root: "G", definitionId: "dominant-7", inversion: 2 }).map((c) => renderChord(c.ref)!.symbol)).toEqual(["G7", "G7/B", "G7/D", "G7/F"]);
  });
});
