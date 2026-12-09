import { describe, expect, it } from "vitest";
import { builtInItems, findLibraryItem } from "./catalog";
import { highlightPracticeUse, localDateKey, pickLibraryHighlight, seededIndex } from "./highlight";

describe("Library featured selection", () => {
  it("uses the local calendar date and a stable seeded index", () => {
    expect(localDateKey(new Date(2026, 11, 9, 23, 59))).toBe("2026-12-09");
    expect(seededIndex("2026-12-09", 100)).toBe(seededIndex("2026-12-09", 100));
    expect(seededIndex("anything", 0)).toBe(-1);
  });

  it("is deterministic, balanced by kind and avoids recent items when possible", () => {
    const items = builtInItems();
    const first = pickLibraryHighlight(items, "2026-12-09")!;
    expect(pickLibraryHighlight(items, "2026-12-09")?.id).toBe(first.id);
    const next = pickLibraryHighlight(items, "2026-12-09", [first.id])!;
    expect(next.kind).toBe(first.kind);
    expect(next.id).not.toBe(first.id);
  });

  it("routes Practice through each item's existing action", () => {
    expect(highlightPracticeUse(findLibraryItem("scale:0:major")!)).toBe("scales");
    expect(highlightPracticeUse(findLibraryItem("rhythm:pulse")!)).toBe("beats");
    expect(highlightPracticeUse(findLibraryItem("melody:ode")!)).toBe("glider");
  });
});
