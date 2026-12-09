import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import {
  autoSize,
  followWindow,
  isBlack,
  KEYBOARD_RANGES,
  keyName,
  keyRect,
  keyStates,
  layoutKeys,
  pressLabel,
  resolveRange,
  whiteCount,
  whiteIndex,
} from "./keyboardGeometry";
import { applyMidi, heldPitches, type HeldNote } from "./heldNotes";
import { PianoKeyboard } from "../score/PianoKeyboard";
import { DigitalKeyboard, type DigitalKeyState } from "./DigitalKeyboard";
import { resetAppSettings, setAppSetting } from "../settings/appSettings";
import { EngineProvider } from "../engine/EngineContext";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";

describe("keyboard geometry", () => {
  it("knows black keys and white indices", () => {
    expect([60, 61, 62, 63, 64, 65, 66].map(isBlack)).toEqual([false, true, false, true, false, false, true]);
    expect(whiteIndex(62) - whiteIndex(60)).toBe(1);
    expect(whiteIndex(72) - whiteIndex(60)).toBe(7);
    expect(whiteIndex(21)).toBe(whiteIndex(21)); // A0 is white
    expect(isBlack(21)).toBe(false);
  });

  it("has the standard key counts and white-key counts", () => {
    const keys = (s: keyof typeof KEYBOARD_RANGES) => KEYBOARD_RANGES[s][1] - KEYBOARD_RANGES[s][0] + 1;
    expect(keys("25")).toBe(25);
    expect(keys("37")).toBe(37);
    expect(keys("49")).toBe(49);
    expect(keys("61")).toBe(61);
    expect(keys("76")).toBe(76);
    expect(keys("88")).toBe(88);
    expect(whiteCount(21, 108)).toBe(52);
    expect(whiteCount(36, 96)).toBe(36);
  });

  it("places white keys edge to edge and black keys over the boundaries", () => {
    const c = keyRect(60, 60);
    const d = keyRect(62, 60);
    expect([c.x, c.width, d.x]).toEqual([0, 1, 1]);
    const cs = keyRect(61, 60);
    expect(cs.black).toBe(true);
    expect(cs.x).toBeLessThan(1);
    expect(cs.x + cs.width).toBeGreaterThan(1);
    // C♯ leans left of the C–D boundary, D♯ right of D–E.
    expect(cs.x + cs.width / 2).toBeLessThan(1);
    const ds = keyRect(63, 60);
    expect(ds.x + ds.width / 2).toBeGreaterThan(2);
    // Black keys are drawn after white keys.
    const keys = layoutKeys(60, 72);
    expect(keys.findIndex((k) => k.black)).toBe(8);
    expect(keys).toHaveLength(13);
  });

  it("chooses the smallest keyboard that fits", () => {
    expect(autoSize(60, 72)).toBe("25");
    expect(autoSize(55, 79)).toBe("37");
    expect(autoSize(40, 84)).toBe("49");
    expect(autoSize(36, 96)).toBe("61");
    expect(autoSize(30, 100)).toBe("76");
    expect(autoSize(22, 105)).toBe("88");
    expect(autoSize(10, 120)).toBe("88");
    expect(autoSize(null, null)).toBe("61");
    expect(resolveRange("off", 60, 72)).toBeNull();
    expect(resolveRange("88", 60, 72)).toEqual([21, 108]);
  });

  it("follows the target with a two-octave window from a C", () => {
    expect(followWindow([21, 108], [64, 67])).toEqual([48, 72]);
    expect(followWindow([21, 108], [22])).toEqual([21, 45]);
    expect(followWindow([21, 108], [107])).toEqual([84, 108]);
    expect(followWindow([48, 72], [60])).toEqual([48, 72]);
    expect(followWindow([21, 108], [])).toEqual([21, 108]);
  });

  it("names keys and describes what to press", () => {
    expect(keyName(60)).toBe("C4");
    expect(keyName(61)).toBe("C♯4");
    expect(keyName(21)).toBe("A0");
    expect(pressLabel([67, 64])).toBe("Press E4 and G4");
    expect(pressLabel([60, 64, 67])).toBe("Press C4, E4 and G4");
    expect(pressLabel([])).toBe("Keyboard: nothing to press");
  });

  it("marks played keys right or wrong over the guides", () => {
    const s = keyStates({ targets: [64, 67], next: [65], playback: [], played: [64, 66] });
    expect(s.get(64)).toBe("right");
    expect(s.get(66)).toBe("wrong");
    expect(s.get(67)).toBe("target");
    expect(s.get(65)).toBe("next");
    const o = keyStates({ targets: [64], next: [], playback: [], played: [52], octaveTolerant: true });
    expect(o.get(52)).toBe("right");
  });

  it("tracks held MIDI keys (velocity-0 note-on releases)", () => {
    const held = new Map<string, HeldNote>();
    for (const ev of [
      { kind: "noteOn", note: 60, velocity: 90 },
      { kind: "noteOn", note: 64, velocity: 90 },
      { kind: "sustain" },
    ])
      applyMidi(held, ev);
    expect(heldPitches(held)).toEqual([60, 64]);
    for (const ev of [
      { kind: "noteOn", note: 60, velocity: 0 },
      { kind: "noteOff", note: 64, velocity: 0 },
    ])
      applyMidi(held, ev);
    expect(held.size).toBe(0);
  });
});

describe("PianoKeyboard", () => {
  const mount = (ui: React.ReactElement) => render(<EngineProvider client={createEngine(new MockEngine())}>{ui}</EngineProvider>);

  it("draws the chosen size and labels what to press", () => {
    const { container, getByRole } = mount(
      <PianoKeyboard setting="61" partRange={[60, 72]} targets={[64, 67]} next={[65]} playback={[]} input={null} labels="c" scroll="fit" />,
    );
    expect(container.querySelectorAll(".digital-key")).toHaveLength(61);
    expect(getByRole("img").getAttribute("aria-label")).toBe("Press E4 and G4");
    expect(container.querySelectorAll('[data-state="target"]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-state="next"]')).toHaveLength(1);
    expect(container.querySelectorAll(".digital-key-dot")).toHaveLength(2);
    const labels = [...container.querySelectorAll(".digital-key-label")].map((t) => t.textContent);
    expect(labels).toEqual(["C2", "C3", "C4", "C5", "C6", "C7"]);
  });

  it("picks a size automatically and hides when off", () => {
    const auto = mount(<PianoKeyboard setting="auto" partRange={[60, 72]} targets={[]} next={[]} playback={[]} input={null} labels="off" scroll="fit" />);
    expect(auto.container.querySelectorAll(".digital-key")).toHaveLength(25);
    const off = mount(<PianoKeyboard setting="off" partRange={[60, 72]} targets={[]} next={[]} playback={[]} input={null} labels="off" scroll="fit" />);
    expect(off.container.querySelector(".piano-keyboard")).toBeNull();
  });

  it("says when a note is outside the keyboard", () => {
    const { getByText } = mount(
      <PianoKeyboard setting="25" partRange={[60, 72]} targets={[84]} next={[]} playback={[]} input={null} labels="off" scroll="fit" />,
    );
    expect(getByText("C6 is outside this keyboard.")).toBeTruthy();
  });

  it("maps the note palette onto played keys only when pressed-note colors are enabled", () => {
    const palette = ["#110000", "#220000", "#330000", "#440000", "#550000", "#660000", "#770000"];
    const states = new Map<number, DigitalKeyState>([
      [60, "correct"],
      [62, "wrong"],
      [64, "target"],
    ]);
    const { container } = render(<DigitalKeyboard low={60} high={72} states={states} useNoteColors="played" palette={palette} />);
    const key = (m: number) => container.querySelector(`.digital-key[data-midi="${m}"]`)!;
    expect(key(60).getAttribute("data-note-color")).toBe("on");
    expect(key(60).getAttribute("style")).toContain("--dk-note");
    expect(key(62).getAttribute("data-note-color")).toBe("on");
    expect(key(64).getAttribute("style")).toBeNull();
  });

  it("is one image when display-only, and buttons when playable", () => {
    const display = render(<DigitalKeyboard low={60} high={64} label="Chord" />);
    expect(display.getByRole("img", { name: "Chord" })).toBeTruthy();
    expect(display.queryAllByRole("button")).toHaveLength(0);
    const pressed: number[] = [];
    const play = render(<DigitalKeyboard low={60} high={64} onPress={(m) => pressed.push(m)} />);
    play.getByRole("button", { name: "E4" }).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    expect(pressed).toEqual([64]);
  });

  it("follows the theme while colour settings are at their defaults", () => {
    const { container, unmount } = render(<DigitalKeyboard low={60} high={64} />);
    expect(container.querySelector(".digital-keyboard")?.getAttribute("style") ?? "").not.toContain("--dk-white");
    unmount();
    setAppSetting("keyboard.colors.whiteKey", "#abcdef");
    const custom = render(<DigitalKeyboard low={60} high={64} />);
    expect(custom.container.querySelector(".digital-keyboard")?.getAttribute("style")).toContain("--dk-white: #abcdef");
    resetAppSettings();
  });
});
