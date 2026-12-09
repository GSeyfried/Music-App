// E4, E9, E10, E11 logic (the pictures' numbers come from the app's own rules).
import { describe, expect, it } from "vitest";
import { APP_DEFAULTS, GAME_GATE_SPACING, GAME_SPEEDS, type AppSettingId } from "../registry";
import { DEFAULT_NOTE_COLORS } from "../noteColors";
import { metronomePlan } from "./explainerLogic";
import { metronomeSpec } from "./MetronomeExplainer";
import { QUALITY_STEPS, qualityStrip } from "./ColorPreviewExplainer";
import { demoPhrase, staffPreviewFor } from "./StaffPreviewExplainer";
import { PACE_SONG_BPM, paceEvents, paceRows } from "./PaceStripExplainer";
import { planNotation } from "../../notation/engrave";
import { whereUsedTarget } from "../details/whereUsed";

const read = ((id: AppSettingId) => APP_DEFAULTS[id]) as never;
const props = (settingId: AppSettingId, value: unknown, variant?: string) => ({ settingId, value, variant, read });

describe("E4 metronome", () => {
  it("clicks like scheduleBeatAttempt: count-in unless off, played bars only when on, silent bars never", () => {
    const audible = (clicks: "on" | "countIn" | "off") =>
      metronomePlan({ beatsPerBar: 4, countInBars: 1, playBars: 1, silentBars: 1, clicks }).ticks.filter((t) => t.audible).map((t) => t.section);
    expect(audible("on")).toEqual([...Array(4).fill("countIn"), ...Array(4).fill("play")]);
    expect(audible("countIn")).toEqual(Array(4).fill("countIn"));
    expect(audible("off")).toEqual([]);
  });

  it("accents the downbeat and adds subdivision ticks", () => {
    const p = metronomePlan({ beatsPerBar: 3, countInBars: 0, playBars: 1, subdivision: 2, clicks: "on" });
    expect(p.ticks.map((t) => t.kind)).toEqual(["accent", "sub", "beat", "sub", "beat", "sub"]);
    expect(p.ticks.map((t) => t.beat)).toEqual([0, 0.5, 1, 1.5, 2, 2.5]);
    expect(p.totalBeats).toBe(3);
  });

  it("compares the Beat Lab modes, and lays scale notes out by note length and gate", () => {
    const lab = metronomeSpec(props("groove.beatLab.metronome", "countIn", "beatLab"));
    expect(lab.rows.map((r) => [r.clicks, !!r.current])).toEqual([["on", false], ["countIn", true], ["off", false]]);
    const scale = metronomeSpec(props("practice.scale.noteGate", 0.5, "scale"));
    const beats = APP_DEFAULTS["practice.scale.noteBeats"];
    expect(scale.notes[1].start).toBe(beats);
    expect(scale.notes[0].length).toBeCloseTo(beats * 0.5);
    expect(metronomeSpec(props("groove.pulse.silentBars", 3, "pulse")).silentBars).toBe(3);
    expect(metronomeSpec(props("score.tempoPercent", 50, "score")).bpm).toBe(50);
  });
});

describe("E9 note colours", () => {
  it("fades one note from 0 to 100% in the chosen encoding", () => {
    const strip = qualityStrip(DEFAULT_NOTE_COLORS, 64, "opacity");
    expect(strip).toHaveLength(QUALITY_STEPS.length);
    expect(strip[0]).toMatch(/0\.35\)$/);
    expect(strip[strip.length - 1]).toMatch(/1\.00\)$/);
  });
});

describe("E10 staff preview", () => {
  it("merges the sung blip with the default shortest note and keeps it with Keep all", () => {
    const notes = demoPhrase();
    const count = (minNote: string) => {
      const { overrides, options } = staffPreviewFor(props("notation.minNote", minNote));
      const plan = planNotation(notes, options, { meter: overrides.meter!, keySignature: overrides.keySignature!, clef: overrides.clef!, minNote: overrides.minNote!, minRest: overrides.minRest! });
      return plan.measures.flat().filter((e) => e.kind === "note" && e.midi === 70).length;
    };
    expect(count("16")).toBe(0);
    expect(count("off")).toBeGreaterThan(0);
    expect(staffPreviewFor(props("notation.clef", "bass")).showTrace).toBe(false);
  });
});

describe("E11 pace strip", () => {
  it("spaces free flight and songs with the game's own rules", () => {
    const [free, song] = paceRows(props("games.speed", "slow"));
    expect(free.noteSeconds).toBeCloseTo(GAME_GATE_SPACING / GAME_SPEEDS.slow);
    const written = paceRows(props("games.coursePacing", "written"))[1];
    const half = paceRows({ settingId: "games.courseSpeedFactor", value: 0.5, read: ((id: AppSettingId) => (id === "games.coursePacing" ? "written" : APP_DEFAULTS[id])) as never })[1];
    expect(written.noteSeconds).toBeCloseTo(60 / PACE_SONG_BPM);
    expect(half.noteSeconds).toBeCloseTo(2 * written.noteSeconds);
    expect(song.label).toContain(String(PACE_SONG_BPM));
  });

  it("puts a rest after every N notes", () => {
    const ev = paceEvents({ label: "x", noteSeconds: 1, restSeconds: 2, restEvery: 2 }, 6);
    expect(ev.map((e) => [e.at, e.rest])).toEqual([[0, false], [1, false], [2, true], [4, false], [5, false], [6, true]]);
  });
});

describe("where used links", () => {
  it("names the page an index entry points at, and leaves engine fields as text", () => {
    expect(whereUsedTarget("Tuner & range › Steady")?.pages[0].id).toBe("tuner");
    expect(whereUsedTarget("Generated scale target")?.pages[0].id).toBe("scales");
    expect(whereUsedTarget("Beat Lab metronome")).toEqual({ tab: "games", pages: [{ id: "beats", title: "GROOVE · Beat Lab" }] });
    expect(whereUsedTarget("engine `contour.skipShare`")).toBeNull();
    expect(whereUsedTarget("Track card")).toBeNull();
  });
});
