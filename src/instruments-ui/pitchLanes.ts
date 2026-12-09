// Pitch-over-time backgrounds: semitone lanes (black-key lanes shaded, a
// line under every C, note labels in a left gutter) or plain semitone lines.
// One drawing for every pitch view: the live PitchCurve, the Practice Lab
// canvases (reference, live overlay, result roll) and the Pitch Glider. Views
// keep their own scroll model and overlays; only the lanes are shared.

import type { CanvasTheme } from "../lib/theme";
import { noteLabel } from "../lib/tuner";
import { isBlack } from "./keyboardGeometry";

/** Width of the note-label gutter left of the plot, in CSS pixels. */
export const PITCH_GUTTER = 40;
/** Label font for the lanes style (the Glider's lines style uses a lighter one). */
export const PITCH_LABEL_FONT = '600 11px system-ui, -apple-system, "Segoe UI", sans-serif';

export type LaneTheme = Pick<CanvasTheme, "grid" | "gridStrong" | "text" | "textDim">;

export interface PitchLaneOptions {
  /** Visible MIDI range (fractional allowed); lanes partly inside are drawn. */
  lo: number;
  hi: number;
  /** Plot area x and width (labels go left of `left`). */
  left: number;
  width: number;
  /** Pixel y of a pitch's centre (MIDI, fractional allowed). */
  y: (midi: number) => number;
  theme: LaneTheme;
  /**
   * "lanes": shaded black-key lanes, a line under each C, C labels plus white
   * keys when lanes are tall enough. "lines": one line per semitone, stronger
   * on C, C labels just above or below their line.
   */
  style?: "lanes" | "lines";
  labelX?: number;
  font?: string;
}

/** Draw the lanes; sets font and textBaseline ("middle") on the way. */
export function drawPitchLanes(ctx: CanvasRenderingContext2D, o: PitchLaneOptions): void {
  const style = o.style ?? "lanes";
  const labelX = o.labelX ?? 6;
  ctx.font = o.font ?? PITCH_LABEL_FONT;
  ctx.textBaseline = "middle";
  if (style === "lines") {
    for (let m = Math.ceil(o.lo); m <= o.hi; m++) {
      const y = o.y(m);
      const isC = m % 12 === 0;
      ctx.strokeStyle = isC ? o.theme.gridStrong : o.theme.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(o.left, Math.round(y) + 0.5);
      ctx.lineTo(o.left + o.width, Math.round(y) + 0.5);
      ctx.stroke();
      if (isC) {
        ctx.fillStyle = o.theme.textDim;
        ctx.fillText(noteLabel(m), labelX, y < 16 ? y + 9 : y - 8);
      }
    }
    return;
  }
  for (let n = Math.floor(o.lo); n <= Math.ceil(o.hi); n++) {
    const top = o.y(n + 0.5);
    const laneH = o.y(n - 0.5) - top;
    const pc = ((n % 12) + 12) % 12;
    if (isBlack(n)) {
      ctx.fillStyle = o.theme.grid;
      ctx.fillRect(o.left, top, o.width, laneH);
    }
    if (pc === 0) {
      ctx.fillStyle = o.theme.gridStrong;
      ctx.fillRect(o.left, o.y(n - 0.5) - 1, o.width, 1);
    }
    if (pc === 0 || (laneH >= 14 && !isBlack(n))) {
      ctx.fillStyle = pc === 0 ? o.theme.text : o.theme.textDim;
      ctx.fillText(noteLabel(n), labelX, o.y(n));
    }
  }
}

/** Linear mapping of [lo, hi] onto a canvas `height` px tall (lo at the bottom). */
export function linearPitchY(lo: number, hi: number, height: number): { y: (midi: number) => number; laneH: number } {
  const laneH = height / Math.max(1, hi - lo);
  return { y: (m: number) => height - (m - lo) * laneH, laneH };
}

/**
 * The common case: linear lanes for [lo, hi] right of the label gutter.
 * Returns the y mapping and lane height for the view's overlays.
 */
export function drawLinearLanes(
  ctx: CanvasRenderingContext2D,
  o: { lo: number; hi: number; width: number; height: number; theme: LaneTheme; gutter?: number },
): { y: (midi: number) => number; laneH: number } {
  const gutter = o.gutter ?? PITCH_GUTTER;
  const map = linearPitchY(o.lo, o.hi, o.height);
  drawPitchLanes(ctx, { lo: o.lo, hi: o.hi, left: gutter, width: o.width - gutter, y: map.y, theme: o.theme });
  return map;
}
