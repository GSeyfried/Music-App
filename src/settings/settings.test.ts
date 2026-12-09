import { describe, expect, it } from "vitest";
import { getAppSetting, resetAppSettings, setAppSetting } from "./appSettings";
import { DEFAULT_NOTE_COLORS, noteColor, noteQuality, pitchClass } from "./noteColors";
import { APP_DEFAULTS, SETTINGS } from "./registry";
import index from "../../docs/projects/settings/SETTINGS_INDEX.md?raw";

describe("settings registry", () => {
  it("has unique ids and a default for every app-owned setting", () => {
    const ids = SETTINGS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SETTINGS) if (s.source === "app") expect(APP_DEFAULTS[s.id]).not.toBeUndefined();
  });

  it("documents every registry setting in SETTINGS_INDEX.md", () => {
    for (const s of SETTINGS) expect(index, `${s.id} missing from SETTINGS_INDEX.md`).toContain(`\`${s.id}\``);
  });

  it("has one index row per setting, and built settings are not marked proposed", () => {
    const rows = new Map<string, string[]>();
    for (const line of index.split("\n")) {
      const m = /^\| `([^`]+)` \|/.exec(line);
      if (m) rows.set(m[1], [...(rows.get(m[1]) ?? []), line]);
    }
    const registered = new Set<string>(SETTINGS.map((s) => s.id));
    for (const [id, lines] of rows) {
      expect(lines.length, `${id} has ${lines.length} rows in SETTINGS_INDEX.md`).toBe(1);
      if (registered.has(id)) expect(/\|\s*proposed\s*\|\s*$/.test(lines[0]), `${id} is built but marked proposed`).toBe(false);
    }
  });

  it("stores app settings and resets to defaults", () => {
    setAppSetting("practice.difficulty", "hard");
    expect(getAppSetting("practice.difficulty")).toBe("hard");
    resetAppSettings();
    expect(getAppSetting("practice.difficulty")).toBe(APP_DEFAULTS["practice.difficulty"]);
  });
});

describe("note colors", () => {
  it("maps MIDI notes to pitch classes and shades by quality", () => {
    expect(pitchClass(60)).toBe(0);
    expect(pitchClass(69.4)).toBe(9);
    expect(noteQuality(0, 0)).toBe(1);
    expect(noteQuality(50, 0)).toBe(0);
    expect(noteColor(["#ff0000"], 0, 1)).toBe("rgb(255, 0, 0)");
    expect(noteColor(["#ff0000"], 0, 0, "opacity")).toBe("rgba(255, 0, 0, 0.35)");
    expect(DEFAULT_NOTE_COLORS).toHaveLength(12);
    expect(DEFAULT_NOTE_COLORS.every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
  });

  it("ships a legible, customizable digital-keyboard palette", () => {
    expect(APP_DEFAULTS["keyboard.colors.whiteKey"]).not.toBe(APP_DEFAULTS["keyboard.colors.blackKey"]);
    expect(APP_DEFAULTS["keyboard.colors.whiteLabel"]).not.toBe(APP_DEFAULTS["keyboard.colors.whiteKey"]);
    expect(APP_DEFAULTS["keyboard.colors.blackLabel"]).not.toBe(APP_DEFAULTS["keyboard.colors.blackKey"]);
    expect(APP_DEFAULTS["keyboard.colors.pressed"]).not.toBe(APP_DEFAULTS["keyboard.colors.whiteKey"]);
    expect(APP_DEFAULTS["practice.theory.keyboardNoteColors"]).toBe(true);
  });
});
