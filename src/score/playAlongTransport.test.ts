import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { EngineStore } from "../engine/store";
import { resetAppSettings, setAppSetting } from "../settings/appSettings";
import { eventStaves, loopPassPercent, stepMeasure } from "./playAlongTransport";
import { ScoreStore } from "./scoreStore";
import type { ExpectedEvent, Score } from "./types";
import melodyExpected from "./fixtures/melody.expected.json";
import pianoExpected from "./fixtures/piano.expected.json";
import pianoScore from "./fixtures/piano.score.json";

const melody = (melodyExpected as unknown as { events: ExpectedEvent[] }).events;
const piano = (pianoExpected as unknown as { events: ExpectedEvent[] }).events;

beforeEach(() => resetAppSettings());
afterEach(() => resetAppSettings());

describe("Play along transport rules", () => {
  it("slows each loop pass by the step, down to the floor", () => {
    expect([0, 1, 2, 3, 9].map((p) => loopPassPercent(100, p, 10, 70))).toEqual([100, 90, 80, 70, 70]);
    expect(loopPassPercent(100, 5, 0, 50)).toBe(100);
    // A base tempo already below the floor stays.
    expect(loopPassPercent(40, 3, 10, 50)).toBe(40);
  });

  it("steps by measure: Back to the previous measure's start, Forward to the next", () => {
    // melody measures: 0 0 0 0 | 1 1 1 | 2 2 2 | 3 3 3 | 4
    expect(stepMeasure(melody, 0, 1)).toBe(4);
    expect(stepMeasure(melody, 5, 1)).toBe(7);
    expect(stepMeasure(melody, 5, -1)).toBe(0);
    expect(stepMeasure(melody, 4, -1)).toBe(0);
    expect(stepMeasure(melody, 8, -1)).toBe(4);
    expect(stepMeasure(melody, 0, -1)).toBe(0);
    expect(stepMeasure(melody, 13, 1)).toBe(13);
  });

  it("traces each pitch to its staff (hand) on a two-staff part", () => {
    const staves = eventStaves(piano, pianoScore as unknown as Score, "P1");
    expect(staves[0]).toEqual([1]);
    // F3 and C4 from the lower staff, A4 C5 F5 from the upper one.
    expect(staves[1]).toEqual([2, 2, 1, 1, 1]);
    expect(eventStaves(piano, null, "P1")[0]).toEqual([null]);
  });
});

describe("Listen from mid-piece and loop slow-down", () => {
  it("Back/Forward move Listen's start; a looping selection repeats slower each pass", async () => {
    const store = new ScoreStore(createEngine(new MockEngine({ realtime: false })), new EngineStore("mock"));
    await store.openWork("wmelody");
    expect(store.movePlayStart(1)).toBe(4);
    let t = 0;
    const now = () => t;
    const plays: { midi: number; start: number }[][] = [];
    store.startPlayback((notes) => {
      plays.push(notes);
      return () => {};
    }, now);
    const exp = store.getSnapshot().expected!;
    expect(plays[0][0].midi).toBe(exp[4].pitches[0]);
    expect(store.getSnapshot().playbackClock?.offsetSec).toBeCloseTo(exp[4].time - exp[0].time);
    store.stopPlayback();

    // Loop measures 1–2 twice, 10 points slower per pass.
    setAppSetting("score.loopSelection", true);
    setAppSetting("score.loopRepeats", 2);
    setAppSetting("score.loopSlowdownPercent", 10);
    await store.setRange({ first: 1, last: 2 });
    expect(store.getSnapshot().playStart).toBe(0);
    store.startPlayback((notes) => {
      plays.push(notes);
      return () => {};
    }, now);
    expect(store.getSnapshot().listenPercent).toBe(100);
    await new Promise<void>((resolve) => {
      const tick = setInterval(() => {
        t += 1000;
        if (store.getSnapshot().listenPass === 1) {
          clearInterval(tick);
          resolve();
        }
      }, 45);
    });
    expect(store.getSnapshot().listenPercent).toBe(90);
    store.stopPlayback();
  });
});
