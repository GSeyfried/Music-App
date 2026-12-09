import { describe, expect, it } from "vitest";
import { shuffle } from "./shuffle";

describe("shuffle", () => {
  it("puts each item first about equally often", () => {
    const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 12000; i++) counts[shuffle([0, 1, 2, 3, 4, 5])[0]]++;
    for (const c of counts) expect(c / 12000).toBeGreaterThan(0.14), expect(c / 12000).toBeLessThan(0.19);
  });
  it("keeps every item", () => expect(shuffle([1, 2, 3]).sort()).toEqual([1, 2, 3]));
});
