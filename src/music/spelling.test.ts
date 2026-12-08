import { describe, expect, it } from "vitest";
import { chordSymbol, chordToneNames, compareChord, identifyPcs, voiceChord } from "./chords";
import { enharmonic, formatName, formatPitch, keyFifthsOf, midiOf, parsePitch, samePitch, scaleTonicName, spellAbove, spellMidi, spellScale } from "./spelling";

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
});

describe("spelled chords", () => {
  it("spells chord degrees from the root", () => {
    expect(names(chordToneNames(P("Eb4"), "minor"))).toBe("E♭ G♭ B♭");
    expect(names(chordToneNames(P("F#4"), "major"))).toBe("F♯ A♯ C♯");
    expect(names(chordToneNames(P("B4"), "diminished"))).toBe("B D F");
    expect(names(chordToneNames(P("C4"), "augmented"))).toBe("C E G♯");
    expect(names(chordToneNames(P("G4"), "dominant7"))).toBe("G B D F");
  });

  it("voices inversions in closed position near the bass target", () => {
    expect(voiceChord({ root: P("C4"), quality: "major", inversion: 0 }, 60).midis).toEqual([60, 64, 67]);
    expect(voiceChord({ root: P("C4"), quality: "major", inversion: 1 }, 64).midis).toEqual([64, 67, 72]);
    expect(voiceChord({ root: P("C4"), quality: "major", inversion: 2 }, 55).midis).toEqual([55, 60, 64]);
    expect(voiceChord({ root: P("G4"), quality: "dominant7", inversion: 3 }, 53).midis).toEqual([53, 55, 59, 62]);
  });

  it("names chords with slash symbols", () => {
    expect(chordSymbol({ root: P("C4"), quality: "major", inversion: 1 })).toBe("C/E");
    expect(chordSymbol({ root: P("Eb4"), quality: "minor", inversion: 2 })).toBe("E♭m/B♭");
    expect(chordSymbol({ root: P("B4"), quality: "diminished", inversion: 0 })).toBe("B°");
  });

  it("tells exact, voicing, inversion and different chords apart", () => {
    const target = voiceChord({ root: P("C4"), quality: "major", inversion: 1 }, 64); // E G C
    expect(compareChord([64, 67, 72], target)).toEqual({ kind: "exact" });
    expect(compareChord([52, 67, 72], target)).toEqual({ kind: "voicing" });
    expect(compareChord([60, 64, 67], target)).toEqual({ kind: "inversion" });
    expect(compareChord([60, 63, 67], target)).toEqual({ kind: "different", heard: { rootPc: 0, quality: "minor", bassPc: 0 } });
    expect(identifyPcs([64, 67, 72])).toEqual({ rootPc: 0, quality: "major", bassPc: 4 });
  });
});
