import { describe, expect, it } from "vitest";
import { noteLabel } from "../lib/tuner";
import { drawLinearLanes, drawPitchLanes, PITCH_GUTTER } from "./pitchLanes";
import { drawCanvasKeyboard } from "./canvasKeyboard";

/** A 2D context that records the drawing calls that matter for pixels. */
function recorder() {
  const calls: string[] = [];
  const state = { fillStyle: "", strokeStyle: "", globalAlpha: 1, font: "", textBaseline: "", lineWidth: 1 };
  const ctx = {
    ...state,
    fillRect: (x: number, y: number, w: number, h: number) => calls.push(`rect ${ctx.fillStyle} ${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} a${ctx.globalAlpha}`),
    fillText: (t: string, x: number, y: number) => calls.push(`text ${ctx.fillStyle} ${t} ${x} ${y.toFixed(2)}`),
    beginPath: () => {},
    moveTo: (x: number, y: number) => calls.push(`move ${x} ${y}`),
    lineTo: (x: number, y: number) => calls.push(`line ${x} ${y}`),
    stroke: () => calls.push(`stroke ${ctx.strokeStyle}`),
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, calls };
}

const theme = { grid: "grid", gridStrong: "strong", text: "text", textDim: "dim" };
const BLACK = new Set([1, 3, 6, 8, 10]);

/** The lanes as PitchCurve.tsx drew them before the move (reference for "visuals identical"). */
function legacyLanes(ctx: CanvasRenderingContext2D, lo: number, span: number, width: number, height: number) {
  const plotW = width - PITCH_GUTTER;
  const laneH = height / span;
  const yOf = (midi: number) => height - (midi - lo) * laneH;
  for (let n = Math.floor(lo); n <= Math.ceil(lo + span); n++) {
    const pc = ((n % 12) + 12) % 12;
    if (BLACK.has(pc)) {
      ctx.fillStyle = theme.grid;
      ctx.fillRect(PITCH_GUTTER, yOf(n + 0.5), plotW, laneH);
    }
    if (pc === 0) {
      ctx.fillStyle = theme.gridStrong;
      ctx.fillRect(PITCH_GUTTER, yOf(n - 0.5) - 1, plotW, 1);
    }
    if (pc === 0 || (laneH >= 14 && !BLACK.has(pc))) {
      ctx.fillStyle = pc === 0 ? theme.text : theme.textDim;
      ctx.fillText(noteLabel(n), 6, yOf(n));
    }
  }
}

describe("pitch lanes", () => {
  it("draws the same lanes as the old PitchCurve copy", () => {
    for (const [lo, span, h] of [
      [54, 16, 220],
      [55.3, 16, 220],
      [48, 30, 600],
    ]) {
      const a = recorder();
      legacyLanes(a.ctx, lo, span, 500, h);
      const b = recorder();
      drawLinearLanes(b.ctx, { lo, hi: lo + span, width: 500, height: h, theme });
      expect(b.calls).toEqual(a.calls);
    }
  });

  it("draws the Glider's semitone lines with C labels beside the line", () => {
    const r = recorder();
    drawPitchLanes(r.ctx, { lo: 59.5, hi: 61, left: 0, width: 300, y: (m) => 200 - (m - 59.5) * 20, theme, style: "lines" });
    expect(r.calls).toEqual([
      "move 0 190.5",
      "line 300 190.5",
      "stroke strong",
      "text dim C4 6 182.00",
      "move 0 170.5",
      "line 300 170.5",
      "stroke grid",
    ]);
  });
});

describe("canvas keyboard", () => {
  it("places keys with the shared geometry, black keys on top", () => {
    const r = recorder();
    drawCanvasKeyboard(r.ctx, { low: 60, high: 64, x: 0, y: 0, width: 300, height: 40, white: "w", black: "b", paint: (m) => (m === 61 ? { color: "on" } : null) });
    // Three white keys 100 px wide, then two black keys over the boundaries.
    expect(r.calls.slice(0, 3).map((c) => c.split(" ").slice(0, 3).join(" "))).toEqual(["rect w 0.50", "rect w 100.50", "rect w 200.50"]);
    expect(r.calls[3]).toMatch(/^rect on 60\.00 0\.00 60\.00 24\.80/);
    expect(r.calls[4]).toMatch(/^rect b /);
  });
});
