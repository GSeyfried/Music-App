import { describe, expect, it } from "vitest";
import { migrateStored } from "../settings/appSettings";
import { settingById } from "../settings/registry";
import { compactLayout, defaultLayout, dropWidget, isWide, migrateLegacyLayouts, moveWidget, normalizeLayout, setHidden, setWide, stepWidget } from "./pageLayout";
import { PAGE_WIDGETS, pageWidgetIds } from "./pageWidgets";

const THEORY = ["staff", "name", "piano", "sound"];

describe("page layout model", () => {
  it("repairs a damaged saved layout against the declared ids", () => {
    expect(normalizeLayout({ order: ["piano", "piano", "bogus", 3], hidden: ["name", "x"], widths: { piano: "half", y: "wide", name: "huge" } }, THEORY)).toEqual({
      order: ["piano", "staff", "name", "sound"],
      hidden: ["name"],
      widths: { piano: "half" },
    });
    expect(normalizeLayout(null, THEORY)).toEqual(defaultLayout(THEORY));
    expect(normalizeLayout("junk", THEORY).order).toEqual(THEORY);
  });
  it("appends a newly declared widget the saved order lacks", () => {
    expect(normalizeLayout({ order: ["sound", "staff"] }, THEORY).order).toEqual(["sound", "staff", "name", "piano"]);
  });
  it("moves before another, to the end, and by drop direction", () => {
    const l = defaultLayout(THEORY);
    expect(moveWidget(l, "piano", "staff").order).toEqual(["piano", "staff", "name", "sound"]);
    expect(moveWidget(l, "staff", null).order).toEqual(["name", "piano", "sound", "staff"]);
    expect(dropWidget(l, "staff", "piano").order).toEqual(["name", "piano", "staff", "sound"]);
    expect(dropWidget(l, "piano", "staff").order).toEqual(["piano", "staff", "name", "sound"]);
    expect(dropWidget(l, "piano", "piano")).toBe(l);
  });
  it("steps among visible widgets, skipping hidden ones", () => {
    const l = defaultLayout(THEORY);
    expect(stepWidget(l, "staff", 1, ["staff", "name", "piano"]).order).toEqual(["name", "staff", "piano", "sound"]);
    expect(stepWidget(l, "piano", 1, ["staff", "name", "piano"]).order).toEqual(THEORY);
    expect(stepWidget(l, "piano", -1, ["staff", "piano"]).order).toEqual(["piano", "staff", "name", "sound"]);
  });
  it("hides without duplicates and stores widths only when they differ from the default", () => {
    const l = defaultLayout(THEORY);
    expect(setHidden(setHidden(l, "name", true), "name", true).hidden).toEqual(["name"]);
    expect(setWide(l, "piano", false, true).widths).toEqual({ piano: "half" });
    expect(setWide(setWide(l, "piano", false, true), "piano", true, true).widths).toEqual({});
    expect(isWide(setWide(l, "name", true, false), "name", false)).toBe(true);
    expect(isWide(l, "piano", true)).toBe(true);
  });
  it("stores only what differs from the default", () => {
    expect(compactLayout(defaultLayout(THEORY), THEORY)).toEqual({});
    expect(compactLayout(setHidden(moveWidget(defaultLayout(THEORY), "sound", "staff"), "name", true), THEORY)).toEqual({ order: ["sound", "staff", "name", "piano"], hidden: ["name"] });
  });
});

describe("layout migration", () => {
  it("moves Theory's saved layout into widgets.layouts.theory", () => {
    const out = migrateLegacyLayouts({ "practice.theory.layout": { order: ["name", "staff", "piano", "sound"], hidden: ["sound"], wide: ["staff"] } });
    expect(out["practice.theory.layout"]).toBeUndefined();
    expect(out["widgets.layouts"]).toEqual({ theory: { order: ["name", "staff", "piano", "sound"], hidden: ["sound"], widths: { staff: "wide", piano: "half" } } });
  });
  it("maps the old practice dashboard keys to the new pages, and widths out of widgets.sizes", () => {
    const out = migrateLegacyLayouts({
      "widgets.hidden": ["practice:tuner", "practice:pitch-curve", "practice:scale-exercise"],
      "widgets.sizes": { "practice:chord": { height: 200.4, wide: true }, "theory:piano": { height: 300 }, "practice:unknown": { height: 90 } },
    });
    expect(out["widgets.hidden"]).toBeUndefined();
    expect(out["widgets.layouts"]).toEqual({
      tuner: { hidden: ["tuner", "pitch"], widths: { chord: "wide" } },
      "sing-result": { hidden: ["pitch-curve"] },
      scales: { hidden: ["scale"] },
    });
    expect(out["widgets.sizes"]).toEqual({ "tuner:chord": { height: 200 }, "theory:piano": { height: 300 } });
  });
  it("leaves a layout already saved under the new id alone, and is idempotent", () => {
    const once = migrateLegacyLayouts({ "widgets.layouts": { tuner: { hidden: ["chord"] } }, "widgets.hidden": ["practice:tuner"], "widgets.sizes": { "tuner:chord": { height: 120 } } });
    expect(once["widgets.layouts"]).toEqual({ tuner: { hidden: ["chord"] } });
    expect(migrateLegacyLayouts({ ...once })).toEqual(once);
  });
  it("runs as part of loading stored settings", () => {
    const out = migrateStored({ "practice.theory.layout": { order: ["piano", "staff", "name", "sound"], hidden: [], wide: ["piano"] } });
    expect(out["widgets.layouts"]).toEqual({ theory: { order: ["piano", "staff", "name", "sound"] } });
  });
});

describe("page declarations", () => {
  it("name only registered settings, and unique widget ids per page", () => {
    for (const [page, decl] of Object.entries(PAGE_WIDGETS)) {
      const ids = pageWidgetIds(page);
      expect(new Set(ids).size, page).toBe(ids.length);
      for (const id of [...decl.settings, ...decl.widgets.flatMap((w) => ("settings" in w ? (w.settings ?? []) : []))]) expect(settingById(id), `${page}: ${id}`).toBeTruthy();
    }
  });
});
