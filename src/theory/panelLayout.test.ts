import { describe, expect, it } from "vitest";
import { DEFAULT_LAYOUT, movePanel, normalizeLayout, setHidden, setWide, stepPanel } from "./panelLayout";

describe("Theory panel layout", () => {
  it("repairs a damaged saved layout", () => {
    expect(normalizeLayout({ order: ["piano", "piano", "bogus" as never], hidden: ["name"] })).toEqual({ order: ["piano", "staff", "name", "sound"], hidden: ["name"], wide: ["piano"] });
    expect(normalizeLayout(null)).toEqual(DEFAULT_LAYOUT);
  });
  it("drags a panel before another, or to the end", () => {
    expect(movePanel(DEFAULT_LAYOUT, "piano", "staff").order).toEqual(["piano", "staff", "name", "sound"]);
    expect(movePanel(DEFAULT_LAYOUT, "staff", null).order).toEqual(["name", "piano", "sound", "staff"]);
  });
  it("steps among visible panels, skipping hidden ones", () => {
    const visible = ["staff", "name", "piano"] as const;
    expect(stepPanel(DEFAULT_LAYOUT, "staff", 1, [...visible]).order).toEqual(["name", "staff", "piano", "sound"]);
    expect(stepPanel(DEFAULT_LAYOUT, "piano", 1, [...visible]).order).toEqual(DEFAULT_LAYOUT.order);
    expect(stepPanel(DEFAULT_LAYOUT, "piano", -1, ["staff", "piano"]).order).toEqual(["piano", "staff", "name", "sound"]);
  });
  it("hides and widens without duplicates", () => {
    expect(setHidden(setHidden(DEFAULT_LAYOUT, "name", true), "name", true).hidden).toEqual(["name"]);
    expect(setWide(DEFAULT_LAYOUT, "piano", false).wide).toEqual([]);
  });
});
