import { describe, expect, it } from "vitest";
import { assessRhythm } from "./rhythmAssessment";

describe("rhythm assessment", () => {
  it("starts with the first curriculum pattern and reports no false mastery", () => {
    const result = assessRhythm({}, "nextUngraded");
    expect(result.attempted).toBe(0);
    expect(result.average).toBeNull();
    expect(result.recommended.id).toBe("pulse");
  });

  it("can prioritize curriculum coverage", () => {
    const result = assessRhythm({ pulse: 92, halves: 80 }, "nextUngraded");
    expect(result.attempted).toBe(2);
    expect(result.average).toBe(86);
    expect(result.recommended.id).toBe("rests");
  });

  it("can prioritize the least-developed family and its weakest attempted pattern", () => {
    const result = assessRhythm({ pulse: 95, halves: 70, eighths: 91 }, "weakest");
    expect(result.focus.family).toBe("Grooves");
    expect(result.recommended.family).toBe("Grooves");
    expect(result.recommendationReason).toMatch(/Start building coverage/);
  });
});
