import { describe, expect, it } from "vitest";
import { actionForKey, actionForNote, autoHotkeyNotes, controlNotes, loopDone, resolveHotkeyNotes, stepLoopMark } from "./hotkeys";
import { barRect, keyAxis } from "../instruments-ui/FallingNotes";
import { keyRect } from "../instruments-ui/keyboardGeometry";

describe("Play along control keys", () => {
  it("defaults to the lowest white keys the song does not use", () => {
    // 88 keys (A0–C8), song from C4: A0, B0, C1, D1.
    expect(autoHotkeyNotes([21, 108], [60, 64, 67])).toEqual({ back: 21, forward: 23, pause: 24, loop: 26 });
    // Song reaches the bottom: only the keys below it are free.
    expect(autoHotkeyNotes([48, 72], [50, 60])).toEqual({ back: 48, forward: null, pause: null, loop: null });
    expect(autoHotkeyNotes(null, [60])).toEqual({ back: null, forward: null, pause: null, loop: null });
  });

  it("uses learned keys, but never one the song plays", () => {
    const auto = autoHotkeyNotes([21, 108], [60]);
    const r = resolveHotkeyNotes({ back: 0, forward: 100, pause: 60, loop: 0 }, auto, [60]);
    expect(r).toEqual({ back: 21, forward: 100, pause: null, loop: 26 });
    expect(actionForNote(r, 100)).toBe("forward");
    expect(actionForNote(r, 60)).toBeNull();
    expect(controlNotes(r)).toEqual([21, 100, -1, 26]);
  });

  it("maps computer keys without modifiers", () => {
    expect(actionForKey({ key: "[" })).toBe("back");
    expect(actionForKey({ key: "]" })).toBe("forward");
    expect(actionForKey({ key: "k" })).toBe("pause");
    expect(actionForKey({ key: "L" })).toBe("loop");
    expect(actionForKey({ key: "[", metaKey: true })).toBeNull();
    expect(actionForKey({ key: "l", repeat: true })).toBeNull();
  });

  it("marks an A–B loop in two presses and clears it with a third", () => {
    let s = stepLoopMark({ stage: "idle" }, 4, false);
    expect(s).toEqual({ mark: { stage: "marked", first: 4 }, range: "keep" });
    s = stepLoopMark(s.mark, 2, false);
    expect(s).toEqual({ mark: { stage: "idle" }, range: { first: 2, last: 4 } });
    expect(stepLoopMark(s.mark, 7, true)).toEqual({ mark: { stage: "idle" }, range: null });
    expect(loopDone(2, 3)).toBe(false);
    expect(loopDone(3, 3)).toBe(true);
    expect(loopDone(99, 0)).toBe(false);
  });
});

describe("falling notes geometry", () => {
  const axis = keyAxis(60, 72, { left: 10, width: 8.1 * 50 }, 0); // 8 white keys, 50 px each
  it("lines bars up with the keyboard's keys", () => {
    expect(axis.unit).toBeCloseTo(50);
    expect(axis.x0).toBeCloseTo(10 + 2.5);
    const e = barRect({ midi: 64, start: 1, duration: 0.5 }, { low: 60, high: 72, axis, now: 0, pxPerSecond: 100, height: 400 });
    const k = keyRect(64, 60);
    expect(e && e.x).toBeCloseTo(axis.x0 + k.x * 50 + 1.5);
    // Starts 1 s ahead (100 px above the keys), half a second long.
    expect(e && e.y + e.h).toBeCloseTo(400 - 100 - 1);
    expect(e && e.h).toBeCloseTo(48);
  });
  it("skips notes outside the keyboard or the window", () => {
    const o = { low: 60, high: 72, axis, now: 0, pxPerSecond: 100, height: 400 };
    expect(barRect({ midi: 59, start: 0, duration: 1 }, o)).toBeNull();
    expect(barRect({ midi: 62, start: 5, duration: 1 }, o)).toBeNull();
    expect(barRect({ midi: 62, start: -2, duration: 1 }, o)).toBeNull();
  });
});
