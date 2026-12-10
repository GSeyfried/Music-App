// Settings consolidation (2026-12-09): stored-value migrations and the
// shared settings that replaced per-tool copies (docs/projects/settings/README.md).

import { describe, expect, it } from "vitest";
import {
  getAppSetting,
  migrateStored,
  reloadAppSettings,
  resetAppSettings,
  resolveAppSetting,
  setAppSetting,
  setAppSettings,
  SETTING_RENAMES,
  storedForm,
} from "./appSettings";
import { APP_DEFAULTS, SETTINGS } from "./registry";
import { formatStepped, stepDecimals } from "./SettingControl";
import { SETTINGS_TABS, tabSections } from "./settingsTabs";
import { accuracy } from "../lib/tuner";
import { referenceA4Patch } from "./useReferenceA4Sync";

const KEY = "voiceloop.appSettings.v1";

describe("settings migrations", () => {
  it("carries renamed ids over to their new id", () => {
    const out = migrateStored({ "audio.previewTuningA4": 442, "theme.mode": "dark" });
    expect(out["tuning.referenceA4"]).toBe(442);
    expect("audio.previewTuningA4" in out).toBe(false);
    expect(out["theme.mode"]).toBe("dark");
  });

  it("keeps a value already stored under the new id", () => {
    expect(migrateStored({ "audio.previewTuningA4": 442, "tuning.referenceA4": 432 })["tuning.referenceA4"]).toBe(432);
  });

  it("every rename targets a registered setting", () => {
    for (const to of Object.values(SETTING_RENAMES)) expect(APP_DEFAULTS[to], to).not.toBeUndefined();
  });

  it("loads migrated values from storage", () => {
    localStorage.setItem(KEY, JSON.stringify({ "audio.previewTuningA4": 415 }));
    reloadAppSettings();
    expect(getAppSetting("tuning.referenceA4")).toBe(415);
    localStorage.removeItem(KEY);
    resetAppSettings();
  });
});

describe("one reference A4", () => {
  it("patches the tracker and the chord reader until both use the setting", () => {
    expect(referenceA4Patch({}, 440)).toBeNull();
    expect(referenceA4Patch({}, 442)).toEqual({ tracker: { tuning: 442 }, chords: { detector: { tuningA4Hz: 442 } } });
    expect(referenceA4Patch({ tracker: { tuning: 442 }, chords: { detector: { tuningA4Hz: 442 } } }, 442)).toBeNull();
    expect(referenceA4Patch({ tracker: { tuning: 442 } }, 442)).not.toBeNull();
  });
});

describe("shared settings with per-tool overrides", () => {
  it("null follows the shared setting; a value overrides it", () => {
    resetAppSettings();
    expect(getAppSetting("games.minClarity")).toBeNull();
    expect(resolveAppSetting("games.minClarity")).toBe(0.8);
    setAppSetting("pitch.minClarity", 0.7);
    expect(resolveAppSetting("games.minClarity")).toBe(0.7);
    // Tools that differed before keep their old behaviour by default.
    expect(resolveAppSetting("voice.rangeFinder.minClarity")).toBe(0.85);
    expect(resolveAppSetting("practice.theory.keyboard.labels")).toBe("off");
    expect(resolveAppSetting("score.keyboardLabels")).toBe("c");
    expect(resolveAppSetting("practice.theory.keyboardNoteColors")).toBe(true);
    expect(resolveAppSetting("score.keyboardNoteColors")).toBe(false);
    expect(resolveAppSetting("practice.startNote.holdMs")).toBe(600);
    expect(resolveAppSetting("practice.startNote.centerToleranceCents")).toBe(35);
    expect(resolveAppSetting("voice.rangeFinder.wobbleLimitCents")).toBe(30);
    expect(resolveAppSetting("practice.scale.waitToleranceCents")).toBe(25);
    expect(resolveAppSetting("tuner.steady.toleranceCents")).toBe(25);
    expect(resolveAppSetting("practice.theory.micMinClarity")).toBe(0.7);
    expect(resolveAppSetting("games.voiceStartHoldMs")).toBe(250);
    setAppSetting("games.minClarity", 0.9);
    expect(resolveAppSetting("games.minClarity")).toBe(0.9);
    resetAppSettings();
  });

  it("drift round 2 merges keep each tool's old default", () => {
    resetAppSettings();
    // Letter shortcuts and adaptive challenge: one shared switch each.
    for (const id of ["practice.theory.letterShortcuts", "wiki.letterShortcuts"] as const) expect(resolveAppSetting(id)).toBe(true);
    for (const id of ["pitchCatcher.autoAdvance", "groove.autoAdvance"] as const) expect(resolveAppSetting(id)).toBe(true);
    setAppSetting("nav.letterShortcuts", false);
    setAppSetting("games.adaptChallenge", false);
    expect(resolveAppSetting("wiki.letterShortcuts")).toBe(false);
    expect(resolveAppSetting("groove.autoAdvance")).toBe(false);
    setAppSetting("wiki.letterShortcuts", true);
    expect(resolveAppSetting("wiki.letterShortcuts")).toBe(true);
    expect(resolveAppSetting("practice.theory.letterShortcuts")).toBe(false);
    // Rhythm tempos keep their own 80 BPM until set to Shared (null).
    expect(resolveAppSetting("groove.beatLab.bpm")).toBe(80);
    setAppSetting("groove.pulse.bpm", null);
    expect(resolveAppSetting("groove.pulse.bpm")).toBe(APP_DEFAULTS["groove.bpm"]);
    resetAppSettings();
  });

  it("a stored value from before the merge stays as that tool's override", () => {
    const out = migrateStored({ $schema: 2, "groove.autoAdvance": false });
    expect(out["groove.autoAdvance"]).toBe(false);
  });

  it("every override points at a registered shared setting of the same kind", () => {
    for (const s of SETTINGS) {
      if (s.source !== "app" || !s.inherits) continue;
      const shared = SETTINGS.find((x) => x.id === s.inherits);
      expect(shared, s.id).toBeDefined();
      expect(shared!.kind, s.id).toBe(s.kind);
      expect(shared!.source === "app" && shared!.inherits, `${s.id}: one level only`).toBeFalsy();
    }
  });

  it("schema-1 values equal to the old default now follow the shared setting", () => {
    const out = migrateStored({
      "games.minClarity": 0.8,
      "score.keyboardLabels": "c",
      "score.keyboardNoteColors": true,
      "practice.startNote.holdMs": 900,
      "practice.scale.waitToleranceCents": 25,
      "tuner.steady.toleranceCents": 40,
    });
    expect("games.minClarity" in out).toBe(false);
    expect("score.keyboardLabels" in out).toBe(false);
    expect(out["score.keyboardNoteColors"]).toBe(true);
    expect(out["practice.startNote.holdMs"]).toBe(900);
    expect("practice.scale.waitToleranceCents" in out).toBe(false);
    expect(out["tuner.steady.toleranceCents"]).toBe(40);
    expect(migrateStored({ "score.keyboardLabels": "all" })["score.keyboardLabels"]).toBe("white");
    // Schema-2 storage is left alone.
    expect(migrateStored({ $schema: 2, "games.minClarity": 0.8 })["games.minClarity"]).toBe(0.8);
  });

  it("splits stored centring and wobble values without changing behaviour", () => {
    const out = migrateStored({
      $schema: 2,
      "session.hold.steadyCents": 45,
      "practice.startNote.maxDriftCents": 20,
      "voice.rangeFinder.maxStabilityCents": 25,
    });
    expect(out["session.hold.centerToleranceCents"]).toBe(45);
    expect(out["session.hold.wobbleLimitCents"]).toBe(45);
    expect(out["practice.startNote.centerToleranceCents"]).toBe(20);
    expect(out["voice.rangeFinder.wobbleLimitCents"]).toBe(25);
    expect("session.hold.steadyCents" in out).toBe(false);
  });

  it("loads overrides and nulls from storage", () => {
    localStorage.setItem(KEY, JSON.stringify({ $schema: 2, "games.minClarity": 0.75, "practice.theory.keyboard.labels": null }));
    reloadAppSettings();
    expect(getAppSetting("games.minClarity")).toBe(0.75);
    expect(resolveAppSetting("practice.theory.keyboard.labels")).toBe("c");
    localStorage.removeItem(KEY);
    resetAppSettings();
  });

  it("stores only changed values", () => {
    resetAppSettings();
    setAppSetting("theme.mode", "dark");
    const stored = storedForm({ ...APP_DEFAULTS, "theme.mode": "dark" });
    expect(stored).toEqual({ $schema: 2, "theme.mode": "dark" });
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual(stored);
    resetAppSettings();
  });
});

describe("renamed ids", () => {
  it("Groove's MIDI kick and snare notes carry over", () => {
    const out = migrateStored({ "groove.midiLowNote": 35, "groove.midiHighNote": 40 });
    expect(out["groove.midiKickNote"]).toBe(35);
    expect(out["groove.midiSnareNote"]).toBe(40);
  });
});

describe("ordered thresholds", () => {
  it("clamps an edit against its neighbours", () => {
    resetAppSettings();
    setAppSetting("scores.bandGood", 95);
    expect(getAppSetting("scores.bandGood")).toBe(84);
    setAppSetting("scores.bandGreat", 50);
    expect(getAppSetting("scores.bandGreat")).toBe(85);
    setAppSetting("groove.failureThreshold", 90);
    expect(getAppSetting("groove.failureThreshold")).toBe(79);
    setAppSetting("groove.beatLab.gradeC", 85);
    expect(getAppSetting("groove.beatLab.gradeC")).toBe(79);
    resetAppSettings();
  });

  it("a range can jump past its old bounds in one batch", () => {
    resetAppSettings();
    setAppSettings({ "voice.rangeLowMidi": 76, "voice.rangeHighMidi": 88 });
    expect(getAppSetting("voice.rangeLowMidi")).toBe(76);
    expect(getAppSetting("voice.rangeHighMidi")).toBe(88);
    resetAppSettings();
  });
});

describe("settings UI fixes", () => {
  it("formats numbers with the precision of their step", () => {
    expect(formatStepped(0.707, 0.001)).toBe("0.707");
    expect(formatStepped(0.25, 0.05)).toBe("0.25");
    expect(formatStepped(0.8, 0.01)).toBe("0.80");
    expect(formatStepped(440, 1)).toBe("440");
    expect(stepDecimals(1e-7)).toBe(7);
  });

  it("tuner thresholds come from the registry defaults and can be passed in", () => {
    expect(APP_DEFAULTS["tuner.inTuneCents"]).toBe(5);
    expect(resolveAppSetting("tuner.minClarity")).toBe(0.9);
    expect(accuracy(8)).toBe("close");
    expect(accuracy(8, 10, 20)).toBe("inTune");
  });

  it("hides Pocket-only settings on desktop", () => {
    const shown = SETTINGS_TABS.flatMap((t) => tabSections(t.id)).map((g) => g.category);
    expect(shown).not.toContain("Pocket");
    expect(SETTINGS.some((s) => s.category === "Pocket")).toBe(true);
  });
});
