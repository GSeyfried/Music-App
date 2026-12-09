// Canvas drawing of a piano keyboard from the shared geometry, for views that
// redraw every animation frame (the hardware MIDI monitor, falling notes).
// The SVG DigitalKeyboard is the interactive one; both place keys with
// keyboardGeometry.keyRect, so a key sits at the same x in every view.

import { BLACK_HEIGHT, layoutKeys, whiteCount } from "./keyboardGeometry";

export interface KeyPaint {
  color: string;
  alpha?: number;
}

export interface CanvasKeyboardOptions {
  low: number;
  high: number;
  /** Box to draw into, in CSS pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Fill for each key; return null for the idle colour. */
  paint: (midi: number, black: boolean) => KeyPaint | null;
  white: string;
  black: string;
  /** Gap between white keys in CSS pixels (default 1). */
  gap?: number;
  /** Black key height as a share of the box (default the geometry's BLACK_HEIGHT). */
  blackHeight?: number;
}

/** Pixel x of a geometry unit (one white key = 1) inside a box of `width` px for [low, high]. */
export function keyScale(low: number, high: number, width: number): number {
  return width / Math.max(1, whiteCount(low, high));
}

/** Draw the keys: white keys first, black keys on top. */
export function drawCanvasKeyboard(ctx: CanvasRenderingContext2D, o: CanvasKeyboardOptions): void {
  const unit = keyScale(o.low, o.high, o.width);
  const gap = o.gap ?? 1;
  const blackH = o.height * (o.blackHeight ?? BLACK_HEIGHT);
  for (const key of layoutKeys(o.low, o.high)) {
    const p = o.paint(key.midi, key.black);
    ctx.fillStyle = p ? p.color : key.black ? o.black : o.white;
    ctx.globalAlpha = p?.alpha ?? 1;
    const left = o.x + key.x * unit;
    if (key.black) ctx.fillRect(left, o.y, key.width * unit, blackH);
    else ctx.fillRect(left + gap / 2, o.y, unit - gap, o.height);
  }
  ctx.globalAlpha = 1;
}
