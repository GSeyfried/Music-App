// A per-tool override (registry `inherits`) stores null when it follows its shared
// setting, so reading it raw (getAppSetting/useAppSetting) yields null at runtime.
// Outside src/settings, those ids must be read through resolveAppSetting /
// useResolvedSetting. This caught a real merge bug (ScaleCurve read the Wait tolerance raw).

import { describe, expect, it } from "vitest";
import { SETTINGS } from "./registry";

const sources = import.meta.glob(["../**/*.{ts,tsx}", "!../**/*.test.{ts,tsx}", "!./**"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

describe("per-tool overrides", () => {
  it("are read through the resolver outside src/settings", () => {
    const overridable = SETTINGS.filter((s) => s.source === "app" && "inherits" in s && s.inherits).map((s) => s.id);
    expect(overridable.length).toBeGreaterThan(0);
    const raw: string[] = [];
    for (const [file, text] of Object.entries(sources)) {
      for (const id of overridable) {
        const re = new RegExp(`\\b(getAppSetting|useAppSetting)\\(\\s*"${id.replace(/\./g, "\\.")}"`);
        if (re.test(text)) raw.push(`${file}: ${id}`);
      }
    }
    expect(raw, `raw reads of overridable settings:\n${raw.join("\n")}`).toEqual([]);
  });
});
