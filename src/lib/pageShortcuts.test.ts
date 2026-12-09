import { describe, expect, it } from "vitest";
import { claimedKeys, pageClaimsKey, registerPageShortcuts } from "./pageShortcuts";

describe("page-claimed keys", () => {
  it("expands ranges, maps named keys and skips modifiers", () => {
    const keys = claimedKeys([
      { title: "T", list: [{ keys: ["1–4"], label: "" }, { keys: ["A–G"], label: "" }, { keys: ["Shift", "E"], label: "" }, { keys: ["Space"], label: "" }, { keys: ["[", "]"], label: "" }] },
    ]);
    for (const k of ["1", "4", "a", "d", "g", "e", " ", "[", "]"]) expect(keys.has(k), k).toBe(true);
    expect(keys.has("5")).toBe(false);
    expect(keys.has("shift")).toBe(false);
  });

  it("lets a page take looper keys (R, 1–4) and D while it is mounted, never Esc, ? or ⌘ chords", () => {
    expect(pageClaimsKey({ key: "r" })).toBe(false);
    const off = registerPageShortcuts({ title: "Game", list: [{ keys: ["R"], label: "Replay" }, { keys: ["1–4"], label: "Answer" }, { keys: ["A–G"], label: "Name" }] });
    expect(pageClaimsKey({ key: "r" })).toBe(true);
    expect(pageClaimsKey({ key: "3" })).toBe(true);
    expect(pageClaimsKey({ key: "D" })).toBe(true);
    expect(pageClaimsKey({ key: "Escape" })).toBe(false);
    expect(pageClaimsKey({ key: "?" })).toBe(false);
    expect(pageClaimsKey({ key: "r", metaKey: true })).toBe(false);
    off();
    expect(pageClaimsKey({ key: "r" })).toBe(false);
  });
});
