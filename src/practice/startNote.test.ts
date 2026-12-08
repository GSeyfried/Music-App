import { describe, expect, it } from "vitest";
import { START_NOTE_IDLE, stepStartNote, tonicAndOctave } from "./startNote";
import { evenNotes, midiToHz } from "../audio/instruments";

const cfg = { minClarity: 0.85, maxDriftCents: 35, holdMs: 600 };

describe("start from my note", () => {
  it("captures a note held steadily for the hold time", () => {
    let s = START_NOTE_IDLE;
    for (let t = 0; t <= 700; t += 50) s = stepStartNote(s, { midi: 52.1, clarity: 0.95 }, t, cfg);
    expect(s.found).toBe(52); // E3
    expect(tonicAndOctave(52)).toEqual({ tonic: 4, octave: 3 });
  });

  it("restarts when the note changes or is unclear", () => {
    let s = START_NOTE_IDLE;
    s = stepStartNote(s, { midi: 52, clarity: 0.95 }, 0, cfg);
    s = stepStartNote(s, { midi: 52, clarity: 0.95 }, 400, cfg);
    s = stepStartNote(s, { midi: 55, clarity: 0.95 }, 500, cfg);
    s = stepStartNote(s, { midi: 55, clarity: 0.95 }, 900, cfg);
    expect(s.found).toBeNull();
    s = stepStartNote(s, { midi: 55, clarity: 0.5 }, 1000, cfg);
    expect(s.midi).toBeNull();
  });
});

describe("preview instrument helpers", () => {
  it("times a scale evenly and tunes A4", () => {
    const n = evenNotes([60, 62, 64], 120, 1, 0.9);
    expect(n.map((x) => x.start)).toEqual([0, 0.5, 1]);
    expect(n[0].duration).toBeCloseTo(0.45);
    expect(midiToHz(69)).toBe(440);
    expect(midiToHz(57)).toBe(220);
  });
});

import { describeWrongNote } from "./text";

describe("wrong-note wording", () => {
  it("shows the raw notes when octave matters", () => {
    expect(describeWrongNote(61, 48)).toBe("expected C♯4, sang C3");
  });
  it("explains a near miss in another octave when octave is ignored", () => {
    expect(describeWrongNote(61, 48, true)).toBe("expected C♯4, sang C (a semitone flat, in another octave)");
    expect(describeWrongNote(64, 67, true)).toBe("expected E4, sang G (3 semitones sharp)");
  });
});

import { displayOctaveShift } from "./geometry";

describe("ignore octave display", () => {
  const report = (octaveInvariant: boolean) =>
    ({
      config: { octaveInvariant },
      notes: [
        { sungMidi: 60.2, targetMidi: 48 },
        { sungMidi: 62, targetMidi: 50 },
        { sungMidi: null, targetMidi: 52 },
      ],
    }) as unknown as Parameters<typeof displayOctaveShift>[0];
  it("moves the reference into the sung octave only when octave is ignored", () => {
    expect(displayOctaveShift(report(true))).toBe(12);
    expect(displayOctaveShift(report(false))).toBe(0);
  });
});

import { transposeTake } from "./practiceStore";

describe("transposeTake", () => {
  it("moves notes and pitch together, leaving unpitched frames alone", () => {
    const take = {
      sampleRate: 48000, durationFrames: 1, onsets: [], grid: null, timing: {},
      notes: [{ startFrame: 0, endFrame: 10, note: 60, midi: 60.1, cents: 10, stabilityCents: 5, clarity: 1, frames: 10 }],
      pitch: [{ frame: 0, midi: 60.1, clarity: 1 }, { frame: 1, midi: null, clarity: 0 }],
    } as unknown as Parameters<typeof transposeTake>[0];
    const t = transposeTake(take, -12);
    expect(t.notes[0].note).toBe(48);
    expect(t.pitch[0].midi).toBeCloseTo(48.1);
    expect(t.pitch[1].midi).toBeNull();
  });
});

import { octaveForRange, octavesToFit } from "./voiceRange";

describe("fit to my range", () => {
  it("puts a C major scale inside a C3–C5 or a low A2–A4 range", () => {
    expect(octaveForRange(0, 12, 48, 72)).toBe(3); // C3..C4 or C4..C5 both fit; middle closest wins
    expect(octaveForRange(0, 12, 45, 69)).toBe(3); // A2..A4: C3..C4
    expect(octaveForRange(7, 12, 45, 69)).toBe(3); // G2 is below A2, so G3..G4
  });
  it("moves references by whole octaves toward the range", () => {
    expect(octavesToFit([60, 62, 64], 40, 55)).toBe(-12);
    expect(octavesToFit([48, 50], 45, 69)).toBe(12);
    expect(octavesToFit([], 45, 69)).toBe(0);
  });
});

import { boxAt, foldToOctave, liveTone } from "./geometry";

const BANDS = { notePitchThresholdCents: 25, wrongNoteCents: 50 };

describe("live colouring", () => {
  const boxes = [
    { referenceIndex: 0, startMs: 0, endMs: 500, midi: 60 },
    { referenceIndex: 1, startMs: 600, endMs: 1000, midi: 62 },
  ];
  it("colours against the box drawn under the point, never in a gap", () => {
    expect(liveTone(60.05, boxAt(boxes, 100), BANDS, false)).toBe("good");
    expect(liveTone(60.4, boxAt(boxes, 100), BANDS, false)).toBe("close");
    expect(liveTone(61, boxAt(boxes, 100), BANDS, false)).toBe("off");
    expect(liveTone(60, boxAt(boxes, 550), BANDS, false)).toBe("none");
  });
  it("folds octaves only when octaves are ignored", () => {
    expect(liveTone(74, boxAt(boxes, 700), BANDS, false)).toBe("off");
    expect(liveTone(74, boxAt(boxes, 700), BANDS, true)).toBe("good");
    expect(foldToOctave(50, 62)).toBe(62);
  });
});
