import { describe, expect, it } from "vitest";
import type { MeasureOccurrence, Score, ScoreEvent } from "../score/types";
import { backTarget, beatBefore, buildSong, fitToKeyboard, measureAt, soundingAt, type LearnSong, type SongNote } from "./song";
import { initialTransport, isHeld, pause, play, positionAt, seek, setHold, setRate } from "./transport";
import { changeNotes, NoteStatus, PlayJudge, WaitJudge, waitSteps } from "./judge";
import { chainNext, chunkSections, markerSections, mergeWithNext, recordPass, resizeSection, splitSection, stepSection, trimOrExtend, unchainLast, extendBy, shiftForward } from "./sections";
import { harmonyOf, keyInfo, noteRoles } from "./harmony";
import { keyAxis, barRect } from "../instruments-ui/FallingNotes";
import { keyRect } from "../instruments-ui/keyboardGeometry";

const Q = 10080;
const P = (step: string, octave: number, alter = 0) => ({ step, alter, octave });
let eid = 0;
const ev = (staff: number, tick: number, duration: number, pitches: { step: string; alter: number; octave: number }[], tie: "start" | "stop" | null = null): ScoreEvent =>
  ({
    id: `e${eid++}`,
    kind: "note",
    voice: staff === 1 ? 1 : 5,
    staff,
    tick,
    duration,
    noteType: "quarter",
    dots: 0,
    tuplet: null,
    grace: false,
    cue: false,
    measureRest: false,
    notes: pitches.map((p, i) => ({ id: `n${eid}-${i}`, pitch: p, tieStart: tie === "start", tieStop: tie === "stop" })),
    articulations: [],
    slurStart: false,
    slurStop: false,
    lyrics: [],
  }) as unknown as ScoreEvent;

/** Two 4/4 measures at 60 qpm (1 s per beat); RH C5 tied over the barline, LH whole notes. */
function score(): { score: Score; occ: MeasureOccurrence[] } {
  const m = (index: number) => ({ index, number: String(index + 1), start: index * 4 * Q, duration: 4 * Q, time: { beats: 4, beatType: 4 }, key: { fifths: 0, mode: "major" }, implicit: false, repeatStart: false, repeatEnd: null, ending: null, newSystem: false });
  const s = {
    formatVersion: 1,
    metadata: { title: "T" },
    measures: [m(0), m(1)],
    parts: [
      {
        id: "P1",
        name: "Piano",
        abbreviation: null,
        midiProgram: null,
        staves: 2,
        transpose: { chromatic: 0, diatonic: 0, octaveChange: 0 },
        measures: [
          { clefs: [], directions: [{ tick: 0, staff: 2, kind: { type: "pedal", value: "down" } }], harmonies: [], events: [ev(1, 0, Q, [P("E", 5)]), ev(1, 2 * Q, 2 * Q, [P("C", 5)], "start"), ev(2, 0, 4 * Q, [P("C", 3), P("G", 3)])] },
          { clefs: [], directions: [], harmonies: [], events: [ev(1, 0, Q, [P("C", 5)], "stop"), ev(1, Q, Q, [P("D", 5)]), ev(2, 0, 4 * Q, [P("F", 2)])] },
        ],
      },
    ],
    tempo: [{ tick: 0, qpm: 60, text: null }],
    unsupported: [],
    markers: [{ tick: 4 * Q, text: "Chorus" }],
  } as unknown as Score;
  return { score: s, occ: [0, 1].map((i) => ({ order: i, measure: i, pass: 1, start: i * 4 * Q, duration: 4 * Q })) };
}

describe("song timeline", () => {
  it("merges ties, keeps hands, times by the tempo map, reads pedal and markers", () => {
    const { score: s, occ } = score();
    const song = buildSong(s, occ);
    const c5 = song.notes.find((n) => n.midi === 72)!;
    expect([c5.start, c5.end, c5.hand, c5.measure]).toEqual([2, 5, "right", 0]);
    expect(song.notes.filter((n) => n.hand === "left").map((n) => n.midi)).toEqual([48, 55, 41]);
    expect(song.measures[1]).toMatchObject({ start: 4, end: 8, beats: [4, 5, 6, 7] });
    expect(song.pedals).toEqual([{ time: 0, down: true }]);
    expect(song.markers).toEqual([{ measure: 1, name: "Chorus" }]);
    expect(measureAt(song, 4.5)).toBe(1);
    expect(soundingAt(song, 4.5).map((n) => n.midi).sort()).toEqual([41, 72]);
  });

  it("repeats play measures again with their own times", () => {
    const { score: s } = score();
    const occ = [0, 1, 0].map((m, i) => ({ order: i, measure: m, pass: 1, start: i * 4 * Q, duration: 4 * Q }));
    const song = buildSong(s, occ);
    expect(song.notes.filter((n) => n.midi === 76).map((n) => n.start)).toEqual([0, 8]);
    expect(song.duration).toBe(12);
  });

  it("fits a song to a 61-key keyboard: shift by octaves, then fold the rest", () => {
    const { score: s, occ } = score();
    const song = buildSong(s, occ);
    const low: LearnSong = { ...song, notes: song.notes.map((n) => ({ ...n, midi: n.midi - 24 })) }; // F0…E3
    const fit = fitToKeyboard(low, 36, 96, "shift");
    expect(fit.octaves).toBeGreaterThan(0);
    expect(fit.song.notes.every((n) => n.midi >= 36 && n.midi <= 96)).toBe(true);
    expect(fit.outside).toBeGreaterThan(0);
    const fold = fitToKeyboard(low, 36, 96, "fold");
    expect(fold.octaves).toBe(0);
    expect(fold.song.notes.find((n) => n.shifted)).toBeTruthy();
    expect(fitToKeyboard(song, 36, 96, "shift").outside).toBe(0);
  });

  it("keeps the right hand where written when only a few bass notes are low (Interstellar)", () => {
    const notes: SongNote[] = [
      ...[64, 67, 71, 76, 88].map((m, i) => note(i, m, i)), // right hand E4…E6
      ...[28, 40, 45, 52, 47, 43].map((m, i) => note(10 + i, m, i, i + 0.5, "left")), // E1 below C2, rest in range
    ];
    const fit = fitToKeyboard({ ...buildSong(score().score, score().occ), notes }, 36, 96, "shift");
    expect(fit.song.notes.filter((n) => n.hand === "right").map((n) => n.midi)).toEqual([64, 67, 71, 76, 88]);
    expect(fit.song.notes.filter((n) => n.hand === "left").map((n) => n.midi)).toEqual([40, 40, 45, 52, 47, 43]);
    expect([fit.octaves, fit.folded]).toEqual([0, 1]);
  });
});

describe("transport", () => {
  it("plays, pauses, seeks, changes tempo without jumps and holds for wait mode", () => {
    let t = play(seek(initialTransport(0, 0.5), 2, 0), 0);
    expect(positionAt(t, 1000)).toBeCloseTo(2.5);
    t = setRate(t, 1, 1000);
    expect(positionAt(t, 1000)).toBeCloseTo(2.5);
    expect(positionAt(t, 2000)).toBeCloseTo(3.5);
    t = setHold(t, 4, 2000);
    expect(positionAt(t, 5000)).toBe(4);
    expect(isHeld(t, 5000)).toBe(true);
    t = setHold(t, null, 5000);
    expect(positionAt(t, 5500)).toBeCloseTo(4.5); // continues from the hold, no jump
    t = pause(t, 5500);
    expect(positionAt(t, 9000)).toBeCloseTo(4.5);
  });
});

const note = (index: number, midi: number, start: number, end = start + 0.5, hand: "left" | "right" = "right"): SongNote => ({ index, midi, start, end, hand, velocity: 80, measure: Math.floor(start / 4), beats: end - start });

describe("wait for me", () => {
  it("strict (default): moves on only when exactly the chord is down; a held wrong key blocks until released", () => {
    const notes = [note(0, 60, 1), note(1, 64, 1), note(2, 67, 1), note(3, 60, 2)];
    const j = new WaitJudge(waitSteps(notes));
    expect(j.steps.length).toBe(2);
    expect(j.noteOn(64, 0, 1).kind).toBe("early"); // 1 s early with a 0.4 s window
    j.noteOff(64);
    expect(j.noteOn(67, 1, 1)).toMatchObject({ kind: "hit", complete: false });
    expect(j.noteOn(61, 1, 1).kind).toBe("wrong"); // still held
    j.noteOn(60, 1, 1);
    expect(j.noteOn(64, 1, 1)).toMatchObject({ kind: "hit", complete: false }); // 61 is down too
    expect(j.noteOff(61)).toBe(true); // letting go of the wrong key completes it
    // 60 is still held from the chord: the next step needs it struck again, with the old chord released.
    expect(j.current?.time).toBe(2);
    expect(j.satisfied.has(60)).toBe(false);
    j.noteOff(60);
    j.noteOff(64);
    j.noteOff(67);
    expect(j.noteOn(60, 2, 1)).toMatchObject({ complete: true });
    expect(j.done).toBe(true);
    expect([j.wrongTotal, j.clean]).toEqual([1, 1]);
  });

  it("a held note that is still sounding (a long bass note) does not block the next step", () => {
    const notes = [note(0, 48, 1, 5, "left"), note(1, 72, 1), note(2, 74, 2)];
    const j = new WaitJudge(waitSteps(notes));
    j.noteOn(48, 1, 1);
    expect(j.noteOn(72, 1, 1)).toMatchObject({ complete: true });
    j.noteOff(72);
    expect(j.noteOn(74, 2, 1)).toMatchObject({ complete: true }); // 48 still down, still sounding
  });

  it("lenient: notes struck once in any order, wrong keys never block", () => {
    const j = new WaitJudge(waitSteps([note(0, 60, 1), note(1, 64, 1)]), { earlyMs: 400, requireHeld: false, strict: false, windowMs: 180, perfectMs: 75 });
    j.noteOn(60, 1, 1);
    j.noteOff(60);
    j.noteOn(61, 1, 1);
    expect(j.noteOn(64, 1, 1)).toMatchObject({ complete: true });
  });
});

describe("play along judging", () => {
  it("hits within a real-time window, grades timing, marks misses and wrong keys; held long is not wrong", () => {
    const notes = [note(0, 60, 1), note(1, 62, 2), note(2, 64, 3)];
    const j = new PlayJudge(notes, { earlyMs: 400, requireHeld: false, strict: false, windowMs: 200, perfectMs: 50 });
    // At 50% tempo, 0.05 song s late = 100 ms real: a "late" hit.
    const r = j.noteOn(60, 1.05, 0.5);
    expect(r.kind === "hit" && r.hit.grade).toBe("late");
    expect(r.kind === "hit" && Math.round(r.hit.offsetMs)).toBe(100);
    j.noteOff(60, 3.5); // held far too long
    expect(j.noteOn(63, 2, 0.5).kind).toBe("wrong");
    expect(j.advance(2.2, 0.5).map((n) => n.midi)).toEqual([62]);
    expect(j.status[1]).toBe(NoteStatus.Missed);
    const s = j.summary();
    expect(s).toMatchObject({ hits: 1, missed: 1, wrong: 1, late: 1, longHolds: 1 });
    expect(s.noteAccuracy).toBe(33);
  });
});

describe("sections and progress", () => {
  const song = { measures: Array.from({ length: 10 }, (_, i) => ({ order: i, label: String(i + 1), start: i, end: i + 1 })), markers: [{ measure: 0, name: "Intro" }, { measure: 4, name: "Verse" }] } as unknown as LearnSong;
  it("chunks, markers, split, merge, resize, step and chain", () => {
    expect(chunkSections(song, 4).map((s) => [s.first, s.last])).toEqual([[0, 3], [4, 7], [8, 9]]);
    const mk = markerSections(song)!;
    expect(mk.map((s) => [s.name, s.first, s.last])).toEqual([["Intro", 0, 3], ["Verse", 4, 9]]);
    const split = splitSection(mk, mk[1].id, 7);
    expect(split.map((s) => [s.first, s.last])).toEqual([[0, 3], [4, 6], [7, 9]]);
    expect(mergeWithNext(split, split[1].id).map((s) => [s.first, s.last])).toEqual([[0, 3], [4, 9]]);
    expect(resizeSection(split, split[0].id, 0, 5, 10).map((s) => [s.first, s.last])).toEqual([[0, 5], [6, 6], [7, 9]]);
    expect(stepSection(split, { first: 0, last: 3 }, 1)?.first).toBe(4);
    expect(chainNext(split, { first: 0, last: 3 })).toEqual({ first: 0, last: 6 });
  });

  it("raises the tempo after enough good passes and marks mastery at 100%", () => {
    const rule = { enabled: true, targetAccuracy: 90, repsToAdvance: 3, stepPercent: 5, maxPercent: 100 };
    let p = undefined as ReturnType<typeof recordPass>["progress"] | undefined;
    let tempo = 50;
    for (let i = 0; i < 3; i++) {
      const r = recordPass(p, { accuracy: 95, timing: 80, tempo, seconds: 10, trouble: { 2: 1 } }, rule, i);
      p = r.progress;
      tempo = r.nextTempo;
    }
    expect(tempo).toBe(55);
    expect(p!.trouble["2"]).toBe(3);
    const bad = recordPass(p, { accuracy: 60, timing: null, tempo, seconds: 5, trouble: {} }, rule, 9);
    expect([bad.nextTempo, bad.progress.streak]).toEqual([55, 0]);
    expect(recordPass(undefined, { accuracy: 92, timing: null, tempo: 100, seconds: 1, trouble: {} }, rule, 1).progress.mastered).toBe(true);
  });
});

describe("harmony", () => {
  it("names chords with inversion, structure, steps and Roman numerals in the key", () => {
    const g = harmonyOf([55, 58, 62], -2); // G B♭ D in B♭ major
    expect(g).toMatchObject({ name: "G minor", inversion: "root position", tones: ["G", "B♭", "D"], structure: "Root – minor 3rd – perfect 5th", steps: "3 + 4 semitones", roman: "vi" });
    expect(harmonyOf([64, 67, 72])).toMatchObject({ name: "C major", inversion: "1st inversion", roman: "I" });
    expect(harmonyOf([67, 71, 74, 77])).toMatchObject({ name: "G dominant 7th", roman: "V7" });
    expect(harmonyOf([60])).toBeNull();
  });
});

describe("falling bars line up with the keys", () => {
  it("a bar spans exactly its key at any keyboard width", () => {
    for (const width of [610, 1234.5]) {
      const axis = keyAxis(36, 96, { left: 100, width }, 100);
      const r = barRect({ midi: 61, start: 1, duration: 1 }, { low: 36, high: 96, axis, now: 0, pxPerSecond: 100, height: 400 })!;
      const k = keyRect(61, 36);
      const left = axis.x0 + k.x * axis.unit;
      expect(r.x).toBeGreaterThanOrEqual(left);
      expect(r.x + r.w).toBeLessThanOrEqual(left + k.width * axis.unit + 1e-9);
      expect(r.y + r.h).toBeCloseTo(300 - 1, 0); // bottom reaches the line at its start
    }
  });
});

describe("selection editing", () => {
  const secs = [
    { id: "a", name: "A", first: 0, last: 3 },
    { id: "b", name: "B", first: 4, last: 6 },
    { id: "c", name: "C", first: 7, last: 9 },
  ];
  it("Remove last undoes Add next, then trims measures", () => {
    expect(unchainLast(secs, { first: 0, last: 9 })).toEqual({ first: 0, last: 6 });
    expect(unchainLast(secs, { first: 0, last: 6 })).toEqual({ first: 0, last: 3 });
    expect(unchainLast(secs, { first: 0, last: 3 })).toEqual({ first: 0, last: 2 });
    expect(unchainLast(secs, { first: 2, last: 2 })).toBeNull();
  });
  it("shift-click extends outside and unselects from a selected measure on", () => {
    expect(trimOrExtend({ first: 2, last: 4 }, 7)).toEqual({ first: 2, last: 7 });
    expect(trimOrExtend({ first: 2, last: 7 }, 5)).toEqual({ first: 2, last: 4 });
    expect(trimOrExtend({ first: 2, last: 7 }, 2)).toEqual({ first: 2, last: 2 });
  });
  it("back on mistake goes to the beat before the note's beat", () => {
    const { score: sc, occ } = score();
    const song = buildSong(sc, occ);
    const b = song.measures[1].beats;
    expect(beatBefore(song, b[2], 1)).toBeCloseTo(b[1]);
    expect(beatBefore(song, (b[2] + b[3]) / 2, 1)).toBeCloseTo(b[1]);
    expect(beatBefore(song, song.measures[0].beats[0], 3)).toBeCloseTo(song.measures[0].beats[0]);
    expect(beatBefore(song, b[0], 1)).toBeCloseTo(song.measures[0].beats[song.measures[0].beats.length - 1]);
  });
});

describe("key and scale", () => {
  it("G♭ major (Flying): tonic, spelled scale with C♭, signature, relative minor", () => {
    const k = keyInfo(-6, false);
    expect(k.name).toBe("G♭ major");
    expect(k.scale).toEqual(["G♭", "A♭", "B♭", "C♭", "D♭", "E♭", "F"]);
    expect(k.signature).toBe("6 flats: B♭ E♭ A♭ D♭ G♭ C♭");
    expect(k.relative).toBe("E♭ minor");
    expect(k.enharmonics).toEqual(["C♭ = B"]);
    expect(k.pattern).toBe("whole – whole – half – whole – whole – whole – half");
  });
  it("A minor and C major; note roles with degrees", () => {
    expect(keyInfo(0, true)).toMatchObject({ name: "A minor", relative: "C major", signature: "no sharps or flats", enharmonics: [] });
    const roles = noteRoles([66, 71, 70, 71], -6, false);
    expect(roles.map((r) => [r.name, r.degree, r.role])).toEqual([
      ["G♭4", 1, "tonic (home)"],
      ["B♭4", 3, "mediant"],
      ["C♭5", 4, "subdominant"],
    ]);
    expect(noteRoles([61], 0, false)[0]).toMatchObject({ degree: null, role: "outside the key" });
  });
});

describe("back on mistake targets", () => {
  it("beats, start of the measure, start of the selection; never before the selection", () => {
    const { score: sc, occ } = score();
    const song = buildSong(sc, occ);
    const m1 = song.measures[1];
    const t = m1.beats[2];
    expect(backTarget(song, t, 0, "beats", 1)).toBeCloseTo(m1.beats[1]);
    expect(backTarget(song, t, 0, "measure", 1)).toBeCloseTo(m1.start);
    expect(backTarget(song, m1.start, 0, "measure", 1)).toBeCloseTo(m1.start);
    expect(backTarget(song, t, 0, "start", 1)).toBe(0);
    expect(backTarget(song, t, m1.beats[2], "beats", 4)).toBeCloseTo(m1.beats[2]);
  });
});

describe("full-screen steps", () => {
  it("+N measures stops at the end; forward moves by the selection's length", () => {
    expect(extendBy({ first: 2, last: 3 }, 1, 10)).toEqual({ first: 2, last: 4 });
    expect(extendBy({ first: 2, last: 3 }, 8, 10)).toEqual({ first: 2, last: 9 });
    expect(shiftForward({ first: 0, last: 3 }, 10)).toEqual({ first: 4, last: 7 });
    expect(shiftForward({ first: 4, last: 7 }, 10)).toEqual({ first: 8, last: 9 });
    expect(shiftForward({ first: 8, last: 9 }, 10)).toBeNull();
  });
});

describe("chord change allowance", () => {
  // C major then F major chords (right hand), one per second.
  const chord = (t: number, midis: number[], i0: number) => midis.map((m, k) => note(i0 + k, m, t, t + 0.9));
  const notes = [...chord(1, [60, 64, 67], 0), ...chord(2, [60, 65, 69], 3), ...chord(3, [60, 65, 69], 6)];
  it("marks notes after a hand move, not repeated chords", () => {
    expect([...changeNotes(notes)]).toEqual([0, 0, 0, 1, 1, 1, 0, 0, 0]);
  });
  it("a late landing inside the allowance is on time and shows up as change speed", () => {
    const j = new PlayJudge(notes, { earlyMs: 400, requireHeld: false, strict: false, windowMs: 180, perfectMs: 75, changeGraceMs: 150 });
    for (const m of [60, 64, 67]) j.noteOn(m, 1, 1);
    for (const m of [60, 65, 69]) expect(j.noteOn(m, 2.2, 1).kind).toBe("hit"); // 200 ms late: past the 180 window, on time with the allowance
    const s = j.summary();
    expect(s.late).toBe(0);
    expect(s.changes).toMatchObject({ count: 1, meanMs: 200, slowestMs: 200 });
    // 300 ms late: still a hit (180 + 150), but late (past 75 + 150).
    const k = new PlayJudge(notes, { earlyMs: 400, requireHeld: false, strict: false, windowMs: 180, perfectMs: 75, changeGraceMs: 150 });
    expect(k.noteOn(65, 2.3, 1)).toMatchObject({ kind: "hit", hit: { grade: "late" } });
  });
  it("without the allowance the same landing is a miss and a wrong key", () => {
    const j = new PlayJudge(notes, { earlyMs: 400, requireHeld: false, strict: false, windowMs: 180, perfectMs: 75, changeGraceMs: 0 });
    expect(j.noteOn(65, 2.2, 1).kind).not.toBe("hit");
  });
});
