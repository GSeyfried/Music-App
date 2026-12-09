// Settings consolidation (2026-12-09): stored-value migrations and the
// shared settings that replaced per-tool copies (docs/projects/settings/README.md).

import { describe, expect, it } from "vitest";
import { getAppSetting, migrateStored, reloadAppSettings, resetAppSettings, SETTING_RENAMES } from "./appSettings";
import { APP_DEFAULTS } from "./registry";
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
