import { describe, expect, it } from "vitest";
import { centsFromTarget, heldMs, HOLD_IDLE, stepHold, type HoldConfig, type HoldFrame, type HoldState, type HoldTarget } from "./hold";

const f = (midi: number | null, clarity = 0.95, stabilityCents: number | null = 10): HoldFrame => ({ midi, clarity, stabilityCents });

function run(frames: [number, HoldFrame | null][], cfg: HoldConfig, target: HoldTarget = null, start: HoldState = HOLD_IDLE) {
  return frames.reduce((s, [t, frame]) => stepHold(s, frame, t, cfg, target), start);
}

describe("steady-note detector: any note (Scales start note)", () => {
  const cfg: HoldConfig = { minClarity: 0.85, maxDriftCents: null, toleranceCents: 35, holdMs: 600 };

  it("holds a note within tolerance of its semitone for holdMs", () => {
    let s = HOLD_IDLE;
    for (let t = 0; t <= 700; t += 50) s = stepHold(s, f(52.1), t, cfg);
    expect(s).toMatchObject({ status: "held", note: 52, progress: 1 });
    expect(s.cents).toBeCloseTo(10);
    expect(heldMs(s, 700)).toBe(700);
  });

  it("restarts on a new semitone and reports lost on an unclear frame", () => {
    let s = run([[0, f(52)], [400, f(52)], [500, f(55)], [900, f(55)]], cfg);
    expect(s.status).toBe("tracking");
    expect(s.note).toBe(55);
    expect(s.progress).toBeCloseTo(400 / 600);
    s = stepHold(s, f(55, 0.5), 1000, cfg);
    expect(s).toMatchObject({ status: "lost", note: null, progress: 0 });
    expect(stepHold(HOLD_IDLE, null, 0, cfg).status).toBe("idle");
  });

  it("rejects a note too far from its semitone centre", () => {
    expect(stepHold(HOLD_IDLE, f(52.4), 0, cfg).status).toBe("idle");
    expect(stepHold(HOLD_IDLE, f(52.4), 0, cfg).cents).toBeCloseTo(40);
  });

  it("stays held while the note continues", () => {
    const s = run([[0, f(60)], [600, f(60)], [5000, f(60.2)]], cfg);
    expect(s.status).toBe("held");
    expect(s.sinceMs).toBe(0);
  });
});

describe("steady-note detector: wobble gate (Range Finder)", () => {
  const cfg: HoldConfig = { minClarity: 0.85, maxDriftCents: 30, toleranceCents: Infinity, holdMs: 800 };

  it("requires a known, small wobble", () => {
    expect(stepHold(HOLD_IDLE, f(60), 0, cfg).status).toBe("tracking");
    expect(stepHold(HOLD_IDLE, f(60, 0.95, 45), 0, cfg).status).toBe("idle");
    expect(stepHold(HOLD_IDLE, f(60, 0.95, null), 0, cfg).status).toBe("idle");
    expect(stepHold(HOLD_IDLE, f(null), 0, cfg).status).toBe("idle");
  });

  it("holds a semitone across small drift and restarts on a new one", () => {
    let s = run([[0, f(47.8)], [500, f(48.3)]], cfg);
    expect(s).toMatchObject({ note: 48, sinceMs: 0 });
    expect(s.progress).toBeCloseTo(500 / 800);
    s = stepHold(s, f(50), 600, cfg);
    expect(s).toMatchObject({ note: 50, sinceMs: 600, progress: 0 });
  });
});

describe("steady-note detector: pitch-class target (Glider hands-free start)", () => {
  const cfg: HoldConfig = { minClarity: 0.8, maxDriftCents: null, toleranceCents: 45, holdMs: 250 };
  const target = { pitchClass: 0 };

  it("keeps the hold across octaves of the target pitch class", () => {
    let s = run([[0, f(48.1)], [249, f(60.1)]], cfg, target);
    expect(s.status).toBe("tracking");
    s = stepHold(s, f(72.1), 250, cfg, target);
    expect(s).toMatchObject({ status: "held", progress: 1, key: 0 });
  });

  it("drops the hold for a wrong, missing or out-of-tune note", () => {
    const holding = stepHold(HOLD_IDLE, f(60), 0, cfg, target);
    expect(stepHold(holding, f(61), 200, cfg, target).status).toBe("lost");
    expect(stepHold(holding, null, 200, cfg, target).status).toBe("lost");
    expect(stepHold(holding, f(60.49), 200, cfg, target).status).toBe("lost");
  });
});

describe("steady-note detector: exact target (Wait mode, Steady practice)", () => {
  const cfg: HoldConfig = { minClarity: 0.8, maxDriftCents: null, toleranceCents: 25, holdMs: 1000 };

  it("measures cents from the target, not the nearest semitone", () => {
    expect(centsFromTarget(60.2, { midi: 60 })?.cents).toBeCloseTo(20);
    expect(centsFromTarget(59.5, { midi: 60 })?.cents).toBeCloseTo(-50);
    expect(stepHold(HOLD_IDLE, f(59.5), 0, cfg, { midi: 60 }).status).toBe("idle");
    expect(stepHold(HOLD_IDLE, f(72), 0, cfg, { midi: 60 }).status).toBe("idle");
  });

  it("is held after holdMs in tune, and lost then re-tracked after a slip", () => {
    let s = run([[0, f(60.1)], [1000, f(59.9)]], cfg, { midi: 60 });
    expect(s.status).toBe("held");
    s = stepHold(s, f(61), 1100, cfg, { midi: 60 });
    expect(s.status).toBe("lost");
    s = stepHold(s, f(60), 1200, cfg, { midi: 60 });
    expect(s).toMatchObject({ status: "tracking", sinceMs: 1200, progress: 0 });
  });

  it("holdMs 0 holds at once", () => {
    expect(stepHold(HOLD_IDLE, f(60), 0, { ...cfg, holdMs: 0 }, { midi: 60 }).status).toBe("held");
  });
});
