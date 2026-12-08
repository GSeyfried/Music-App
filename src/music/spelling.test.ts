import { describe, expect, it } from "vitest";
import { spellScaleFromPc, enharmonic, formatName, formatPitch, keyFifthsOf, midiOf, parsePitch, samePitch, scaleTonicName, spellAbove, spellMidi, spellScale } from "./spelling";

const P = (s: string) => parsePitch(s)!;
const names = (ps: { letter: string; alter: number }[]) => ps.map((p) => formatName(p as never)).join(" ");

describe("written pitch", () => {
  it("keeps F♭ and E distinct while sounding the same", () => {
    expect(midiOf(P("Fb4"))).toBe(64);
    expect(midiOf(P("E4"))).toBe(64);
    expect(enharmonic(P("Fb4"), P("E4"))).toBe(true);
    expect(samePitch(P("Fb4"), P("E4"))).toBe(false);
    expect(formatPitch(P("Fb4"))).toBe("F♭4");
  });

  it("keeps E♯/F and B♯/C octaves right", () => {
    expect(midiOf(P("E#4"))).toBe(65);
    expect(midiOf(P("B#3"))).toBe(60);
    expect(midiOf(P("Cb5"))).toBe(71);
  });

  it("spells by degree: a major third above F♯ is A♯, a minor third above E♭ is G♭", () => {
    expect(formatPitch(spellAbove(P("F#4"), 2, 4))).toBe("A♯4");
    expect(formatPitch(spellAbove(P("Eb4"), 2, 3))).toBe("G♭4");
    expect(formatPitch(spellAbove(P("B4"), 1, 1))).toBe("C5");
  });

  it("context-free spelling matches the app's common names, and key signatures win", () => {
    expect([61, 63, 66, 68, 70].map((m) => formatName(spellMidi(m)))).toEqual(["C♯", "E♭", "F♯", "A♭", "B♭"]);
    expect(formatName(spellMidi(70, { keyFifths: 2 }))).toBe("A♯"); // D major leans sharp
    expect(formatName(spellMidi(66, { keyFifths: -1 }))).toBe("G♭"); // F major leans flat
    expect(formatName(spellMidi(71, { keyFifths: -7 }))).toBe("C♭"); // C♭ major's own note
    expect(spellMidi(71, { keyFifths: -7 }).octave).toBe(5);
  });

  it("finds key-signature sizes", () => {
    expect(keyFifthsOf(P("G4"), "major")).toBe(1);
    expect(keyFifthsOf(P("Bb4"), "major")).toBe(-2);
    expect(keyFifthsOf(P("F#4"), "minor")).toBe(3);
    expect(keyFifthsOf(P("C#4"), "major")).toBe(7);
    expect(keyFifthsOf(P("G#4"), "major")).toBeNull();
    expect(formatName(scaleTonicName(10, "major"))).toBe("B♭");
    expect(formatName(scaleTonicName(8, "minor"))).toBe("G♯");
  });

  it("spells generated scales with one letter per degree", () => {
    expect(names(spellScale(P("F4"), "major", [0, 2, 4, 5, 7, 9, 11]))).toBe("F G A B♭ C D E");
    expect(names(spellScale(P("F#4"), "major", [0, 2, 4, 5, 7, 9, 11]))).toBe("F♯ G♯ A♯ B C♯ D♯ E♯");
    expect(names(spellScale(P("Gb4"), "major", [0, 2, 4, 5, 7, 9, 11]))).toBe("G♭ A♭ B♭ C♭ D♭ E♭ F");
    expect(names(spellScale(P("A4"), "harmonicMinor", [0, 2, 3, 5, 7, 8, 11]))).toBe("A B C D E F G♯");
    expect(names(spellScale(P("E4"), "minorPentatonic", [0, 3, 5, 7, 10]))).toBe("E G A B D");
    expect(names(spellScale(P("A4"), "blues", [0, 3, 5, 6, 7, 10]))).toBe("A C D E♭ E G");
  });

  it("picks the scale spelling with the fewest accidentals from a pitch class", () => {
    const major = [0, 2, 4, 5, 7, 9, 11];
    expect(names(spellScaleFromPc(71, "major", major))).toBe("B C♯ D♯ E F♯ G♯ A♯ B"); // not B♭/C♭ spellings
    expect(names(spellScaleFromPc(70, "major", major))).toBe("B♭ C D E♭ F G A B♭");
    expect(names(spellScaleFromPc(66, "dorian", [0, 2, 3, 5, 7, 9, 10]))).toBe("F♯ G♯ A B C♯ D♯ E F♯");
    expect(spellScaleFromPc(71, "major", major)[7].octave).toBe(5);
  });
});
