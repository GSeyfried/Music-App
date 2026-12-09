import { describe, expect, it } from "vitest";
import { pageOptions } from "./settingsTabs";

describe("contextual page settings", () => {
  it("maps activities to their local settings and relevant inputs", () => {
    expect(pageOptions("games", "groove")).toMatchObject({
      categories: ["Groove"],
      inputs: ["microphone", "midi"],
    });
    expect(pageOptions("practice", "tuner")).toMatchObject({ tuner: true, inputs: ["microphone"] });
  });
});
