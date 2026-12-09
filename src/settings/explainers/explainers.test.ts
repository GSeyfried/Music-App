import { describe, expect, it } from "vitest";
import { DEFAULT_LEVEL, DEFAULT_VOICE, FRAME_MS, hashNoise, levelEvent, passesGate, StabilityTracker, stdDev, syntheticHits, voiceAt, VoiceRun } from "./demoSignals";
import {
  bandZones,
  centsVerdict,
  dialRange,
  followPath,
  gradeDemoBar,
  gameDials,
  HOLD_IDLE,
  keyboardWindow,
  practiceDials,
  referenceOffsetCents,
  rmsCents,
  stepHoldRing,
  unreachableBands,
} from "./explainerLogic";
import { rangeFor } from "./KeyboardRangeExplainer";
import { rulesFor } from "./HoldRingExplainer";
import { APP_DEFAULTS, PITCH_MATCH_DIFFICULTY } from "../registry";
import { demoSinger, demoTarget, glideFrom, paramsFrom } from "./GlideContourExplainer";
import { evaluateContour } from "../../session/contour";

describe("demo signals", () => {
  it("is deterministic and stays near the target", () => {
    expect(hashNoise(1, 2)).toBe(hashNoise(1, 2));
    expect(hashNoise(1, 2)).not.toBe(hashNoise(1, 3));
    const a = voiceAt(DEFAULT_VOICE, 1234);
    expect(voiceAt(DEFAULT_VOICE, 1234)).toEqual(a);
    expect(a.target).toBe(60);
    expect(Math.abs(a.midi! - 60)).toBeLessThan(0.6);
    // The breath at the end of each note.
    expect(voiceAt(DEFAULT_VOICE, DEFAULT_VOICE.noteMs - 50).midi).toBeNull();
  });

  it("a voice without wobble reads 0¢; vibrato shows as instability", () => {
    const still = { ...DEFAULT_VOICE, vibratoCents: 0, driftCents: 0, jitterCents: 0, scoopCents: 0 };
    const frames = new VoiceRun(still).advanceTo(1000);
    expect(frames[frames.length - 1].stabilityCents).toBeCloseTo(0, 6);
    const wobbly = new VoiceRun({ ...still, vibratoCents: 30 }).advanceTo(1000);
    expect(wobbly[wobbly.length - 1].stabilityCents!).toBeGreaterThan(10);
    expect(frames[1].t - frames[0].t).toBe(FRAME_MS);
  });

  it("tracks stability like the engine tracker: median of 3, ≥5 frames, reset on a jump", () => {
    const t = new StabilityTracker();
    const out = [60, 60.1, 59.9, 60.2, 60, 60.1].map((m) => t.push(m));
    expect(out[3].stabilityCents).toBeNull();
    // Medians (upper middle while short): 60, 60.1, 60, 60.1, 60 → std dev × 100.
    expect(out[4].stabilityCents).toBeCloseTo(stdDev([60, 60.1, 60, 60.1, 60]) * 100, 6);
    expect(out[5].smoothed).toBeCloseTo(60.1, 6);
    // A whole tone up resets the window.
    t.push(62);
    t.push(62);
    expect(t.push(62).stabilityCents).toBeNull();
    expect(t.push(null)).toEqual({ smoothed: null, stabilityCents: null });
  });

  it("gates taps but not swells with the Groove defaults", () => {
    const level = APP_DEFAULTS["groove.micMinLevelDb"];
    const rise = APP_DEFAULTS["groove.micMinRiseDb"];
    expect(levelEvent(DEFAULT_LEVEL, 0).kind).toBe("tap");
    expect(passesGate(DEFAULT_LEVEL, 0, level, rise)).toBe(true);
    expect(passesGate(DEFAULT_LEVEL, 1, level, rise)).toBe(false);
    // A gate above the taps rejects them too.
    expect(passesGate(DEFAULT_LEVEL, 0, 0, rise)).toBe(false);
  });
});

describe("E1 cents meter", () => {
  it("uses the shared difficulty table", () => {
    expect(gameDials().map((d) => d.goodCents)).toEqual(Object.values(PITCH_MATCH_DIFFICULTY).map((l) => l.glider.toleranceCents));
    expect(practiceDials()[0]).toMatchObject({ id: "superEasy", label: "Super Easy", goodCents: 50, closeCents: 125 });
    expect(dialRange(gameDials())).toBe(150);
    expect(dialRange([{ id: "x", label: "x", goodCents: 25 }])).toBe(50);
  });

  it("judges a reading per dial", () => {
    const hard = { id: "hard", label: "Hard", goodCents: 25, stabilityLimit: 25 };
    expect(centsVerdict(10, 5, hard)).toBe("in");
    expect(centsVerdict(10, 40, hard)).toBe("wobbly");
    expect(centsVerdict(30, 5, hard)).toBe("out");
    expect(centsVerdict(40, null, { id: "p", label: "p", goodCents: 25, closeCents: 50 })).toBe("close");
  });

  it("reads a 440 tone against another reference", () => {
    expect(Math.round(referenceOffsetCents(432))).toBe(32);
    expect(referenceOffsetCents(440)).toBe(0);
  });
});

describe("E2 pitch trace", () => {
  it("follows a step with more lag for larger smoothing", () => {
    const frames = Array.from({ length: 50 }, (_, i) => ({ t: i * 10, midi: i < 10 ? 60 : 62 }));
    const none = followPath(frames, 0);
    const slow = followPath(frames, 100);
    expect(none[20]).toBe(62);
    expect(slow[20]!).toBeLessThan(62);
    expect(slow[20]!).toBeGreaterThan(60);
    const raw = frames.map((f) => f.midi);
    expect(rmsCents(raw, slow)).toBeGreaterThan(rmsCents(raw, followPath(frames, 30)));
    expect(followPath([{ t: 0, midi: 60 }, { t: 10, midi: null }], 50)).toEqual([60, null]);
  });
});

describe("E3 hold ring", () => {
  const steadyVoice = { ...DEFAULT_VOICE, vibratoCents: 0, driftCents: 0, jitterCents: 0, scoopCents: 0 };
  const read = ((id: string) => APP_DEFAULTS[id as keyof typeof APP_DEFAULTS] ?? (id === "voice.rangeFinder.minClarity" ? 0.85 : 30)) as never;
  const steady = rulesFor({ variant: "rangeFinder", value: 600, read: ((id: string) => (id === "voice.rangeFinder.minClarity" ? 0.85 : 30)) as never }).rules;
  it("fills while the voice is steady and resets on a wobble", () => {
    const frames = new VoiceRun(steadyVoice).advanceTo(900);
    let state = HOLD_IDLE;
    let progress = 0;
    for (const f of frames) ({ state, progress } = stepHoldRing(state, f, steady));
    expect(progress).toBe(1);
    const wobbly = new VoiceRun({ ...steadyVoice, vibratoCents: 80 }).advanceTo(900);
    state = HOLD_IDLE;
    let max = 0;
    for (const f of wobbly) {
      ({ state, progress } = stepHoldRing(state, f, steady));
      max = Math.max(max, progress);
    }
    expect(max).toBeLessThan(1);
  });

  it("voice start needs the note within the tolerance", () => {
    const frames = new VoiceRun(steadyVoice).advanceTo(400);
    let state = HOLD_IDLE;
    let progress = 0;
    for (const f of frames) ({ state, progress } = stepHoldRing(state, f, rulesFor({ variant: "voiceStart", value: 250, read }).rules));
    expect(progress).toBe(1);
  });
});

describe("E5 beat grid", () => {
  const opts = { beats: 4, step: 0.5, jitterMs: 0, biasMs: 0, latencyMs: 0, seed: 1 };
  it("places demo hits on eighth notes with jitter, bias and latency", () => {
    const hits = syntheticHits(opts, 120, 0);
    expect(hits.map((h) => h.expectedMs)).toEqual([0, 250, 500, 750, 1000, 1250, 1500, 1750]);
    expect(hits.every((h) => h.atMs === h.expectedMs)).toBe(true);
    const late = syntheticHits({ ...opts, latencyMs: 40, biasMs: 10 }, 120, 0);
    expect(late[0].atMs).toBe(50);
    const jittery = syntheticHits({ ...opts, jitterMs: 30 }, 120, 3);
    expect(jittery.every((h) => Math.abs(h.atMs - h.expectedMs) <= 30)).toBe(true);
    expect(syntheticHits({ ...opts, jitterMs: 30 }, 120, 3)).toEqual(jittery);
  });

  it("grades like Beat Lab: offset pulls late hits back; a narrow window misses them", () => {
    const late = syntheticHits({ ...opts, latencyMs: 60 }, 120, 0);
    expect(gradeDemoBar(late, 120, 140, 0, 45, 4).hits.every((h) => h.tone === "late")).toBe(true);
    expect(gradeDemoBar(late, 120, 140, 60, 45, 4).hits.every((h) => h.tone === "great")).toBe(true);
    expect(gradeDemoBar(late, 120, 40, 0, 45, 4).hits.every((h) => h.tone === "missed")).toBe(true);
  });
});

describe("E6 bar mode", () => {
  it("splits 0–100 into the score bands and flags unreachable ones", () => {
    expect(bandZones({ great: 85, good: 65, fair: 40 }).map((z) => [z.band, z.from, z.to])).toEqual([
      ["work", 0, 40],
      ["fair", 40, 65],
      ["good", 65, 85],
      ["great", 85, 100],
    ]);
    expect(unreachableBands({ great: 85, good: 65, fair: 40 })).toEqual([]);
    expect(unreachableBands({ great: 60, good: 70, fair: 40 })).toEqual(["good"]);
  });
});

describe("E12 glide contour", () => {
  const read = ((id: string) => APP_DEFAULTS[id as keyof typeof APP_DEFAULTS]) as never;

  it("draws the target from the glide settings and scores the sliding demo voice", () => {
    const glide = glideFrom(read);
    expect(glide.curve).toBe(APP_DEFAULTS["practice.scale.glideCurve"]);
    const target = demoTarget(glide, APP_DEFAULTS["practice.scoring.transitionWindowMs"]);
    expect(target.kinds).toContain("glide");
    const still = { ...DEFAULT_VOICE, vibratoCents: 0, driftCents: 0, jitterCents: 0 };
    const r = evaluateContour(target, demoSinger(still), paramsFrom(read)).report;
    // The singer slides over 160 ms where the target glides over 120 ms: nearly all credit.
    expect(r.overall).toBeGreaterThan(90);
    // Scored against exact steps with every frame counted, the same slides cost more.
    const steps = demoTarget({ ...glide, curve: "step" }, 0);
    const strict = evaluateContour(steps, demoSinger(still), { ...paramsFrom(read), transitionWeight: 1, residualSmoothMs: 0 }).report;
    expect(strict.overall!).toBeLessThan(r.overall! - 5);
  });
});

describe("E8 keyboard range", () => {
  it("frames the range on white keys with a margin", () => {
    expect(keyboardWindow(60, 72, 0)).toEqual({ low: 60, high: 72 });
    expect(keyboardWindow(61, 70, 0)).toEqual({ low: 60, high: 71 });
  });

  it("uses the edited value for its own end", () => {
    const read = ((id: string) => APP_DEFAULTS[id as keyof typeof APP_DEFAULTS]) as never;
    const r = rangeFor({ settingId: "games.rangeLowMidi", variant: "games", value: 50, read });
    expect(r.range[0]).toBe(50);
    expect(r.viewport).toBe(APP_DEFAULTS["games.viewportSemitones"]);
  });
});
