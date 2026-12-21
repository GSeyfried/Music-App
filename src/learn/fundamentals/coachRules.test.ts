import { describe, expect, it } from "vitest";
import { coachVerdict } from "./coachRules";

const T = { wrongRateSlower: 5, changeSlowMs: 200, timingOk: 85, roughAccuracy: 70, greatAccuracy: 95, slowerStep: 15, fasterStep: 10, minTempo: 40, maxTempo: 150 };
const pass = (o: Partial<Parameters<typeof coachVerdict>[0]> = {}) => ({ hits: 40, missed: 0, wrong: 0, early: 0, late: 0, longHolds: 0, noteAccuracy: 100, timingAccuracy: 95, meanAbsMs: 20, changes: null, ...o });

describe("pass coach", () => {
  it("5%+ wrong keys → slower", () => {
    const v = coachVerdict(pass({ wrong: 3, noteAccuracy: 93 }), { tempo: 100, mode: "play", hasNext: true }, T);
    expect(v.grade).toBe("fine");
    expect(v.actions[0]).toMatchObject({ kind: "tempo", tempo: 85 });
  });
  it("late chord changes (> 0.2 s) → slower and loop the slowest change", () => {
    const v = coachVerdict(pass({ changes: { count: 6, meanMs: 260, slowestMs: 400, slowestMeasure: 3 } }), { tempo: 100, mode: "play", hasNext: true }, T);
    expect(v.actions.map((a) => a.kind).slice(0, 2)).toEqual(["tempo", "focus"]);
    expect(v.reasons.join(" ")).toMatch(/0\.26 s late/);
  });
  it("clean below full tempo → faster; clean at full tempo → next step or a new key; clean in Wait → Play", () => {
    expect(coachVerdict(pass(), { tempo: 80, mode: "play", hasNext: true }, T).actions[0]).toMatchObject({ kind: "tempo", tempo: 90 });
    expect(coachVerdict(pass(), { tempo: 100, mode: "play", hasNext: true }, T).actions[0].kind).toBe("next");
    expect(coachVerdict(pass(), { tempo: 100, mode: "play", hasNext: false }, T).actions[0].kind).toBe("newKey");
    expect(coachVerdict(pass(), { tempo: 100, mode: "wait", hasNext: true }, T).actions[0]).toMatchObject({ kind: "mode", mode: "play" });
  });
  it("rough → much slower, Wait for me", () => {
    const v = coachVerdict(pass({ noteAccuracy: 50, wrong: 10, missed: 10 }), { tempo: 100, mode: "play", hasNext: true }, T);
    expect(v.grade).toBe("rough");
    expect(v.actions.slice(0, 2).map((a) => a.kind)).toEqual(["tempo", "mode"]);
  });
});
