import { describe, expect, it } from "vitest";
import { generateProgressionExercise } from "../exercises";
import { JUDGE_DEFAULTS, PlayJudge, WaitJudge, waitSteps } from "../judge";
import type { SongNote } from "../song";
import {
  DEFAULT_FUNDAMENTALS_CONFIG,
  diatonicChords,
  FUNDAMENTALS_MODULES,
  FUNDAMENTALS_REGISTRY,
  generateFundamental,
  getFundamentalsDefinition,
  intervalLabel,
  makeKey,
  nameIn,
  parseNumeral,
  readProgress,
  recordFundamentalsPass,
  RECOMMENDED_PATH,
  scaleTones,
  SeededRandom,
  FUNDAMENTALS_METERS,
  meterDefinition,
  type FundamentalsConfig,
} from ".";
import { scaleFingering } from "./fingering";
import { measureCells, RHYTHM_PATTERNS } from "./rhythm";
import { closest, HAND_SPAN, span, split } from "./voicing";

const gen = (exerciseId: string, extra: Partial<FundamentalsConfig> = {}) => generateFundamental({ exerciseId, ...extra });

describe("registry", () => {
  it("covers 20 modules with unique stable ids and valid prerequisites", () => {
    expect(FUNDAMENTALS_MODULES).toHaveLength(20);
    const ids = FUNDAMENTALS_REGISTRY.map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of FUNDAMENTALS_REGISTRY) for (const p of d.prerequisites) expect(getFundamentalsDefinition(p), `${d.id} → ${p}`).toBeTruthy();
    for (const id of RECOMMENDED_PATH) expect(getFundamentalsDefinition(id), id).toBeTruthy();
    for (const m of FUNDAMENTALS_MODULES) expect(FUNDAMENTALS_REGISTRY.filter((d) => d.module === m.module).length).toBeGreaterThanOrEqual(6);
  });

  it("generates every preset in every supported meter and tonic with notes inside measures", () => {
    for (const d of FUNDAMENTALS_REGISTRY.filter((x) => x.spec.kind !== "mix")) for (const meter of d.options.includes("meter") ? FUNDAMENTALS_METERS : [d.defaults.meter ?? "4/4"] as const) for (let tonic = 0; tonic < 12; tonic++) {
      const song = gen(d.id, { tonic, ...d.defaults, meter }).song;
      const where = `${d.id} @ ${tonic} in ${meter}`;
      const firstMeter = d.spec.kind === "rhythm" && d.spec.meterSequence ? d.spec.meterSequence[0] : meter;
      expect(song.measures[0].time, where).toEqual({ beats: meterDefinition(firstMeter).numerator, beatType: meterDefinition(firstMeter).denominator });
      for (const note of song.notes) {
        const measure = song.measures[note.measure];
        expect(note.start, where).toBeGreaterThanOrEqual(measure.start - 1e-6);
        expect(note.start, where).toBeLessThan(measure.end + 1e-6);
        expect(note.end, where).toBeLessThanOrEqual(song.duration + 1e-6);
      }
    }
  }, 60_000);

  it("generates every exercise in all 12 tonics: sorted, in range, nonzero, 2–20 measures", () => {
    for (const d of FUNDAMENTALS_REGISTRY) {
      for (let tonic = 0; tonic < 12; tonic++) {
        const g = gen(d.id, { tonic, ...d.defaults });
        const { song } = g;
        const where = `${d.id} @ ${tonic}`;
        expect(song.notes.length, where).toBeGreaterThan(0);
        expect(song.measures.length, where).toBeGreaterThanOrEqual(2);
        expect(song.measures.length, where).toBeLessThanOrEqual(d.spec.kind === "mix" ? 80 : 24);
        for (let i = 1; i < song.notes.length; i++) expect(song.notes[i].start, where).toBeGreaterThanOrEqual(song.notes[i - 1].start);
        for (const n of song.notes) {
          expect(n.end, where).toBeGreaterThan(n.start);
          expect(n.midi, where).toBeGreaterThanOrEqual(36);
          expect(n.midi, where).toBeLessThanOrEqual(108);
          expect(n.end, where).toBeLessThanOrEqual(song.duration + 1e-6);
        }
      }
    }
  });

  it("is deterministic per seed and Regenerate changes randomized material", () => {
    const a = gen("triads.mixed-qualities-across-randomized-roots", { seed: 7 });
    const b = gen("triads.mixed-qualities-across-randomized-roots", { seed: 7 });
    const c = gen("triads.mixed-qualities-across-randomized-roots", { seed: 8 });
    expect(a.song).toEqual(b.song);
    expect(c.song.notes.map((n) => n.midi)).not.toEqual(a.song.notes.map((n) => n.midi));
  });

  it("produces 4–16 measures by default for progression and melody exercises", () => {
    for (const id of ["progressions.i-iv-v-i", "melodic-reading.question-and-answer-phrases", "two-hand-independence.lh-held-root-rh-half-note-melody", "creative.chord-tone-improvisation"]) {
      const n = gen(id).song.measures.length;
      expect(n, id).toBeGreaterThanOrEqual(4);
      expect(n, id).toBeLessThanOrEqual(16);
    }
  });
});

describe("theory", () => {
  it("builds the brief's D minor i–v6–iv6–vii°–i with slash spelling", () => {
    const key = makeKey(2, "naturalMinor");
    expect(["i", "v6", "iv6", "vii°", "i"].map((n) => parseNumeral(n, key).symbol)).toEqual(["Dm", "Am/C", "Gm/B♭", "C♯dim", "Dm"]);
    const g = gen("progressions.i-v6-iv6-viidim-i", { tonic: 2, voicing: "prescribed" });
    expect(g.song.chords!.slice(0, 5).map((c) => c.name)).toEqual(["Dm", "Am/C", "Gm/B♭", "C♯dim", "Dm"]);
    // Prescribed bass in the LH: D C B♭ C♯ D.
    const bass = g.song.chords!.slice(0, 5).map((c) => Math.min(...g.song.notes.filter((n) => n.hand === "left" && Math.abs(n.start - c.time) < 1e-6).map((n) => n.midi)) % 12);
    expect(bass).toEqual([2, 0, 10, 1, 2]);
  });

  it("derives diatonic qualities from the scale", () => {
    expect(diatonicChords(makeKey(0, "major")).map((c) => c.numeral)).toEqual(["I", "ii", "iii", "IV", "V", "vi", "vii°"]);
    expect(diatonicChords(makeKey(9, "harmonicMinor")).map((c) => c.numeral)).toEqual(["i", "ii°", "III+", "iv", "V", "VI", "vii°"]);
    expect(diatonicChords(makeKey(0, "major"), 4).map((c) => c.symbol)).toEqual(["Cmaj7", "Dm7", "Em7", "Fmaj7", "G7", "Am7", "Bm7b5"]);
  });

  it("builds secondary dominants relative to their target", () => {
    const c = makeKey(0, "major");
    expect(parseNumeral("V7/V", c).symbol).toBe("D7");
    expect(parseNumeral("V7/vi", c).symbol).toBe("E7");
    expect(parseNumeral("V7/ii", c).symbol).toBe("A7");
    expect(parseNumeral("V7/IV", c).symbol).toBe("C7");
    expect(parseNumeral("V7/V", makeKey(5, "major")).symbol).toBe("G7");
    expect(parseNumeral("♭VII", c).symbol).toBe("B♭");
  });

  it("spells scales and intervals by key in all 12 tonics", () => {
    expect(scaleTones(makeKey(6, "major"), 66).map((t) => t.name)).toEqual(["F♯", "G♯", "A♯", "B", "C♯", "D♯", "E♯", "F♯"]);
    expect(scaleTones(makeKey(5, "major"), 65).map((t) => t.name)[3]).toBe("B♭");
    expect(scaleTones(makeKey(2, "harmonicMinor"), 62).map((t) => t.name)[6]).toBe("C♯");
    for (let t = 0; t < 12; t++) {
      for (const kind of ["major", "naturalMinor", "harmonicMinor"] as const) {
        const names = scaleTones(makeKey(t, kind), 60 + t, kind, 1, false).map((x) => x.name[0]);
        expect(new Set(names).size, `${t} ${kind}`).toBe(7); // one of each letter
      }
      const key = makeKey(t, "major");
      expect(intervalLabel(key, 60 + t, 64 + t).short).toBe("M3");
      expect(intervalLabel(key, 60 + t, 67 + t).short).toBe("P5");
    }
    expect(nameIn(makeKey(3, "major"), 70)).toBe("B♭");
  });
});

describe("voicing", () => {
  it("keeps common tones and moves the other voices minimally", () => {
    const c = makeKey(0, "major");
    const one = closest(parseNumeral("I", c).ref, [60, 64, 67]);
    const four = closest(parseNumeral("IV", c).ref, one.midis);
    expect(four.midis).toEqual([60, 65, 69]); // C held, E→F, G→A
    const vi = closest(parseNumeral("vi", c).ref, one.midis);
    expect(vi.midis).toEqual([60, 64, 69]);
  });

  it("never puts five notes or a stretch beyond a ninth in one hand", () => {
    for (const n of ["Imaj9", "ii9", "V9", "vi9"]) {
      const v = split(parseNumeral(n, makeKey(0, "major")).ref, "root");
      expect(v.right.length).toBeLessThanOrEqual(4);
      expect(span(v.right)).toBeLessThanOrEqual(HAND_SPAN);
      expect(Math.max(...v.left)).toBeLessThan(Math.min(...v.right));
    }
  });
});

describe("rhythm", () => {
  it("every pattern fills every supported meter exactly", () => {
    for (const meter of FUNDAMENTALS_METERS) for (const p of RHYTHM_PATTERNS) for (const m of [0, 1]) {
      const beats = meterDefinition(meter).beats;
      const cells = measureCells(p, m, "quarter", beats);
      const total = cells.reduce((s, c) => s + c.duration, 0);
      expect(total, `${p} in ${meter}`).toBeCloseTo(beats, 6);
    }
  });

  it("writes 6/8 and compound-meter clicks on dotted-quarter main beats", () => {
    const song = gen("meters.6-8-dotted-quarter-pulse", { meter: "6/8", tempo: 60 }).song;
    expect(song.measures[0].time).toEqual({ beats: 6, beatType: 8 });
    expect(song.measures[0].beats).toEqual([0, 1.5]);
    expect(gen("meters.compound-meter-melodies", { meter: "9/8", tempo: 60 }).song.measures[0].beats).toEqual([0, 1.5, 3]);
    expect(gen("meters.meter-changes-between-sections", { tempo: 60 }).song.measures.slice(0, 4).map((m) => m.time)).toEqual([
      { beats: 3, beatType: 4 }, { beats: 6, beatType: 8 }, { beats: 3, beatType: 4 }, { beats: 6, beatType: 8 },
    ]);
  });

  it("rhythm exercises keep notes inside their measures and use ties/rests", () => {
    const g = gen("rhythm.tied-notes-and-syncopation");
    expect(g.song.notes.some((n) => n.beats === 1.5)).toBe(true);
    expect(gen("rhythm.quarter-and-eighth-rests").song.notes.length).toBeLessThan(gen("rhythm.eighth-note-subdivisions").song.notes.length);
  });
});

describe("composites", () => {
  it("two-hand exercises write both hands without collisions", () => {
    for (const d of FUNDAMENTALS_REGISTRY.filter((x) => x.module === 11)) {
      const g = gen(d.id, d.defaults);
      const left = g.song.notes.filter((n) => n.hand === "left");
      const right = g.song.notes.filter((n) => n.hand === "right");
      expect(left.length, d.id).toBeGreaterThan(0);
      expect(right.length, d.id).toBeGreaterThan(0);
      // Same key in both hands at the same instant would be a collision.
      for (const l of left) expect(right.some((r) => r.midi === l.midi && r.start === l.start), d.id).toBe(false);
    }
  });

  it("fingering comes from the research table, key by key", async () => {
    const { arpeggioFingering } = await import("./fingering");
    expect(scaleFingering(makeKey(10, "major"), "major", "right")!.up[0]).toBe(4);
    expect(scaleFingering(makeKey(0, "major"), "major", "left")!.up[0]).toBe(5);
    expect(scaleFingering(makeKey(9, "harmonicMinor"), "harmonicMinor", "right")!.up).toEqual([1, 2, 3, 1, 2, 3, 4, 5]);
    expect(scaleFingering(makeKey(10, "major"), "major", "right", 2)!.up).toHaveLength(15);
    expect(scaleFingering(makeKey(0, "majorPentatonic"), "majorPentatonic", "right")).toBeNull();
    expect(arpeggioFingering(0, "major", 0, "right")!.up).toEqual([1, 2, 3, 5]);
    // The previous hand-written major table still agrees with the research.
    const OLD_RH: Record<number, number[]> = { 0: [1, 2, 3, 1, 2, 3, 4, 5], 5: [1, 2, 3, 4, 1, 2, 3, 4], 10: [4, 1, 2, 3, 1, 2, 3, 4], 3: [3, 1, 2, 3, 4, 1, 2, 3], 8: [3, 4, 1, 2, 3, 1, 2, 3], 1: [2, 3, 1, 2, 3, 4, 1, 2], 6: [2, 3, 4, 1, 2, 3, 1, 2] };
    for (const [pcText, fingers] of Object.entries(OLD_RH)) expect(scaleFingering(makeKey(Number(pcText), "major"), "major", "right")!.up, pcText).toEqual(fingers);
    const g = gen("scales.one-octave-ascending-and-descending", { tonic: 5, fingerings: true });
    expect(g.song.notes[3].label).toBe("B♭ 4");
    const a = gen("arpeggios.1-3-5-8", { tonic: 0, fingerings: true });
    expect(a.song.notes.slice(0, 4).map((n) => n.label)).toEqual(["C 1", "E 2", "G 3", "C 5"]);
    const off = gen("scales.one-octave-ascending-and-descending", { tonic: 5, fingerings: false });
    expect(off.song.notes[3].label).toBe("B♭");
  });

  it("concept labels: intervals, numerals and transitions", () => {
    expect(gen("intervals.major-and-minor-thirds").conceptLabels[0]).toMatch(/^(m3|M3)/);
    const g = gen("secondary-dominants.v-v-v-i");
    expect(g.conceptLabels.join(" ")).toContain("D7 (V7/V)");
    expect(g.transitions).toContain("D7→G");
    expect(gen("tension-resolution.authentic-cadences").learn.tension).toContain("B");
  });
});

describe("judge extensions", () => {
  const note = (midi: number, start: number, i = 0): SongNote => ({ index: i, midi, start, end: start + 0.9, hand: "right", velocity: 80, measure: 0, beats: 1 });

  it("pitch-class matching accepts any octave of a chord tone", () => {
    const w = new WaitJudge(waitSteps([note(60, 0, 0), note(64, 0, 1), note(67, 0, 2)]), { ...JUDGE_DEFAULTS, match: "pitchClass" });
    expect(w.noteOn(48, 0, 1).kind).toBe("hit");
    expect(w.noteOn(76, 0, 1).kind).toBe("hit");
    const r = w.noteOn(55, 0, 1);
    expect(r.kind === "hit" && r.complete).toBe(true);
  });

  it("exact matching is unchanged", () => {
    const w = new WaitJudge(waitSteps([note(60, 0)]), JUDGE_DEFAULTS);
    expect(w.noteOn(72, 0, 1).kind).toBe("wrong");
  });

  it("free play does not count extra keys", () => {
    const p = new PlayJudge([note(60, 0)], { ...JUDGE_DEFAULTS, free: true });
    p.noteOn(61, 0, 1);
    p.noteOn(60, 0.01, 1);
    expect(p.summary().wrong).toBe(0);
    expect(p.summary().hits).toBe(1);
  });

  it("rhythm-only matching accepts any key on time", () => {
    const p = new PlayJudge([note(60, 0)], { ...JUDGE_DEFAULTS, match: "any" });
    expect(p.noteOn(50, 0.01, 1).kind).toBe("hit");
  });
});

describe("progress", () => {
  it("keeps concept mastery separate from execution per key, and never regresses", () => {
    let p = readProgress({});
    const pass = (tonic: number, accuracy: number, bpm = 60) => ({ at: 1, exerciseId: "x", tonic, scaleKind: "major", hands: "right", bpm, accuracy, timing: 90, seed: 1 });
    for (let i = 0; i < 3; i++) p = recordFundamentalsPass(p, pass(0, 95), ["C→F"]);
    expect(p.concepts.x.mastery).toBe("fluent");
    expect(p.execution["x|0|major|right"].bestConsistentBpm).toBe(60);
    expect(p.execution["x|7|major|right"]).toBeUndefined();
    p = recordFundamentalsPass(p, pass(0, 40), ["G7→C"]);
    expect(p.concepts.x.mastery).toBe("fluent");
    expect(p.transitions["G7→C"]).toBe(1);
    expect(p.transitions["C→F"]).toBeUndefined();
  });

  it("seeded random is stable", () => {
    const a = new SeededRandom(42);
    const b = new SeededRandom(42);
    expect([a.next(), a.next()]).toEqual([b.next(), b.next()]);
  });
});

describe("Play along: Practice song chords", () => {
  it("a song's chord set carries the chord names that fall with the keys", () => {
    const set = ["C", "Am", "F", "G7"].map((s, i) => ({ ref: { root: s[0], definitionId: ["major", "minor", "major", "dominant-7"][i], inversion: 0 }, label: `m. ${i + 1}` }));
    const song = generateProgressionExercise({ tonic: 0, progression: "I-V-vi-IV", leftHand: "root" }, set);
    expect(song.chords!.map((c) => c.name)).toEqual(["C", "Am", "F", "G7"]);
  });
});

describe("course and tests", () => {
  it("every course lesson exists; every unit has a test and (after the first) a review that generate", async () => {
    const { COURSE, COURSE_TESTS, unitTestId } = await import(".");
    for (const unit of COURSE) {
      for (const l of unit.lessons) expect(getFundamentalsDefinition(l.id), l.id).toBeTruthy();
      expect(getFundamentalsDefinition(unitTestId(unit.slug))).toBeTruthy();
    }
    for (const t of COURSE_TESTS) {
      const g = gen(t.id, { seed: 3 });
      expect(g.song.markers.length, t.id).toBe(t.spec.kind === "mix" ? t.spec.parts : 0);
      expect(g.song.notes.every((n) => !n.label), t.id).toBe(true); // note names hidden in tests
    }
  });

  it("every module ends with three tests that draw from the right pool", async () => {
    const { mixPool } = await import(".");
    for (const m of FUNDAMENTALS_MODULES) {
      const list = FUNDAMENTALS_REGISTRY.filter((d) => d.module === m.module);
      const tests = list.slice(-3);
      expect(tests.every((d) => d.spec.kind === "mix")).toBe(true);
      const [own, upTo, all] = tests.map((d) => mixPool(d, d.spec as never));
      expect(own.every((d) => d.module === m.module)).toBe(true);
      expect(upTo.every((d) => d.module <= m.module)).toBe(true);
      expect(all.length).toBeGreaterThan(upTo.length - 1);
      const g = gen(tests[0].id, { seed: 5 });
      expect(g.song.markers.length).toBe(4);
    }
  });

  it("Resume list keeps one entry per exercise, newest first", async () => {
    const { touchRecent, emptyProgress } = await import(".");
    let p = emptyProgress();
    for (const id of ["a", "b", "a"]) p = touchRecent(p, { exerciseId: id, tonic: 0, scaleKind: "major", hands: "right", seed: 1, at: 1 });
    expect(p.recent.map((r) => r.exerciseId)).toEqual(["a", "b"]);
  });
});

describe("sheet music of generated exercises", () => {
  it("every exercise converts to a two-staff score that plans, with full voice-1 measures", async () => {
    const { songToScore } = await import("../songScore");
    const { planPart } = await import("../../score/layout");
    for (const d of FUNDAMENTALS_REGISTRY) {
      for (const tonic of [0, 6, 10]) {
        const { song } = gen(d.id, { tonic, ...d.defaults });
        const { score, timeline } = songToScore(song);
        expect(planPart(score, "P1"), d.id).toBeTruthy();
        expect(timeline.length, d.id).toBeGreaterThan(0);
        score.measures.forEach((m, mi) => {
          for (const staff of [1, 2]) {
            const v1 = score.parts[0].measures[mi].events.filter((e) => e.staff === staff && e.voice === 1);
            const covered = v1.reduce((sum, e) => sum + e.duration, 0);
            expect(covered, `${d.id} m${mi} s${staff}`).toBeGreaterThanOrEqual(m.duration - 2);
          }
        });
      }
    }
  });

  it("spells from the generator (harmonic minor's raised 7th stays G♯ in A minor)", async () => {
    const { songToScore } = await import("../songScore");
    const { song } = gen("scales.one-octave-ascending-and-descending", { tonic: 9, scaleKind: "harmonicMinor" });
    const steps = songToScore(song).score.parts[0].measures.flatMap((m) => m.events).flatMap((e) => e.notes).map((n) => `${n.pitch.step}${n.pitch.alter}`);
    expect(steps).toContain("G1");
    expect(steps).not.toContain("A-1");
  });

  it("every exercise has a default view, with easy reading on sheet music", () => {
    expect(getFundamentalsDefinition("scales.one-octave-ascending-and-descending")!.display).toBe("score");
    expect(getFundamentalsDefinition("jazz-harmony.walking-bass-with-rh-chords")!.display).not.toBe("score");
    expect(FUNDAMENTALS_REGISTRY.some((d) => d.display === "both")).toBe(true);
  });
});

describe("diatonic chord exercises", () => {
  it("use each degree's own quality and write inversion figures", () => {
    const names = (id: string, tonic: number) => gen(id, { tonic, ...getFundamentalsDefinition(id)!.defaults }).song.chords!.map((c) => `${c.name} ${c.numeral}`);
    expect(names("inversions.root-position-recognition", 0).slice(0, 3)).toEqual(["C I", "Dm ii", "Em iii"]);
    expect(names("inversions.first-inversion", 0)[2]).toBe("Em/G iii6");
    expect(names("inversions.second-inversion", 0)[0]).toBe("C/G I64");
    expect(names("inversions.complete-inversion-cycle-up-one-octave-and-back", 0).slice(0, 2)).toEqual(["C root position", "C/E 1st inversion"]);
  });
});

describe("guided lessons", () => {
  it("every step names a real exercise and generates; slugs are unique; navigation walks every step", async () => {
    const { GUIDED, ALL_TRAININGS, nextGuided } = await import("./lessons");
    const slugs = new Set<string>();
    let total = 0;
    for (const m of GUIDED)
      for (const t of m.trainings) {
        expect(slugs.has(t.slug), t.slug).toBe(false);
        slugs.add(t.slug);
        for (const st of t.steps) {
          total++;
          const d = getFundamentalsDefinition(st.id);
          expect(d, `${t.slug}: ${st.id}`).toBeTruthy();
          expect(st.say.length, t.slug).toBeGreaterThan(10);
          const g = generateFundamental({ ...DEFAULT_FUNDAMENTALS_CONFIG, ...d!.defaults, ...(st.config ?? {}), exerciseId: st.id, tonic: st.tonic ?? 0, scaleKind: st.scaleKind ?? "major", hands: st.hands ?? "right", seed: 3 });
          expect(g.song.notes.length, `${t.slug}: ${st.id}`).toBeGreaterThan(0);
          // The hands the step names are the hands that play.
          if (st.hands === "left" || st.hands === "right") expect(g.song.notes.some((n) => n.hand === st.hands), `${t.slug}: ${st.id} has no ${st.hands}-hand notes`).toBe(true);
          // A step on one chord shape in a key starts on that key's note.
          if (d!.spec.kind === "chords" && d!.spec.roots === "fixed" && st.tonic !== undefined && g.song.notes.length) {
            const lowest = Math.min(...g.song.notes.filter((n) => n.start < 0.01).map((n) => n.midi));
            const pcs = g.song.notes.filter((n) => n.start < 0.01).map((n) => ((n.midi % 12) + 12) % 12);
            expect(pcs.includes(st.tonic) || lowest % 12 === st.tonic, `${t.slug}: ${st.id} does not start on key ${st.tonic}`).toBe(true);
          }
        }
      }
    let at: { training: string; step: number } | null = { training: ALL_TRAININGS[0].slug, step: 0 };
    let walked = 0;
    while (at) {
      walked++;
      at = nextGuided(at);
    }
    expect(walked).toBe(total);
  });
});
