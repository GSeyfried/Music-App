// Falling notes: bars fall towards a keyboard and reach it when the note
// starts; a bar's length is the note's duration. Keys are placed with the
// shared geometry (keyboardGeometry.keyRect), aligned to the DigitalKeyboard
// drawn below (its SVG is measured each frame, so resizes and padding never
// misalign). Drawn on a canvas in the shared animation frame; the caller
// supplies the clock, so playback, score following and waiting all drive it.

import { useRef } from "react";
import { readCanvasTheme, themeVersion, type CanvasTheme } from "../lib/theme";
import { beginCanvas, useFrame } from "../lib/useFrame";
import { isBlack, keyRect, whiteCount } from "./keyboardGeometry";

export interface FallingNote {
  midi: number;
  /** Start and length in the clock's seconds. */
  start: number;
  duration: number;
  /** Text drawn at the foot of the bar (note name), if it fits. */
  label?: string;
  /** Bar colour; the theme's pitch colour when absent. */
  color?: string;
}

export interface FallingNotesProps {
  notes: readonly FallingNote[];
  /** Keyboard range (low should be a white key, as resolveRange gives). */
  low: number;
  high: number;
  /** Current position in the notes' seconds, read every frame. */
  now: () => number;
  /** Seconds of music visible above the keyboard. */
  lookahead: number;
  /** The keyboard SVG to align to (DigitalKeyboard); null fits the canvas width. */
  alignTo?: () => Element | null;
  height?: number;
  label?: string;
}

/** Horizontal mapping: canvas x of geometry units (one white key = 1). */
export interface KeyAxis {
  x0: number;
  unit: number;
}

/** DigitalKeyboard draws its keys in a viewBox padded by 0.05 white keys on each side. */
const VIEWBOX_PAD = 0.05;

export function keyAxis(low: number, high: number, box: { left: number; width: number }, canvasLeft: number): KeyAxis {
  const unit = box.width / (whiteCount(low, high) + 2 * VIEWBOX_PAD);
  return { x0: box.left - canvasLeft + VIEWBOX_PAD * unit, unit };
}

/** Bar rectangle for a note (CSS px), or null when it is off screen. */
export function barRect(
  n: FallingNote,
  o: { low: number; high: number; axis: KeyAxis; now: number; pxPerSecond: number; height: number },
): { x: number; y: number; w: number; h: number } | null {
  if (n.midi < o.low || n.midi > o.high) return null;
  const bottom = o.height - (n.start - o.now) * o.pxPerSecond;
  const top = o.height - (n.start + n.duration - o.now) * o.pxPerSecond;
  if (bottom < 0 || top > o.height) return null;
  const k = keyRect(n.midi, o.low);
  const inset = Math.min(1.5, k.width * o.axis.unit * 0.1);
  return { x: o.axis.x0 + k.x * o.axis.unit + inset, y: top + 1, w: k.width * o.axis.unit - 2 * inset, h: Math.max(2, bottom - top - 2) };
}

export function FallingNotes({ notes, low, high, now, lookahead, alignTo, height = 260, label = "Falling notes" }: FallingNotesProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useRef<CanvasTheme | null>(null);
  const themeSeen = useRef(-1);
  useFrame(() => {
    const c = canvas.current;
    if (!c) return;
    if (theme.current === null || themeSeen.current !== themeVersion()) {
      theme.current = readCanvasTheme(c);
      themeSeen.current = themeVersion();
    }
    const th = theme.current;
    const f = beginCanvas(c, th.bg);
    if (!f) return;
    const { ctx, width, height: h } = f;
    const own = c.getBoundingClientRect();
    const target = alignTo?.()?.getBoundingClientRect();
    const axis = target && target.width > 0 ? keyAxis(low, high, target, own.left) : keyAxis(low, high, { left: own.left, width }, own.left);
    // Black-key lanes and a line left of every C, like the pitch lanes turned on their side.
    for (let m = low; m <= high; m++) {
      const k = keyRect(m, low);
      const x = axis.x0 + k.x * axis.unit;
      if (k.black) {
        ctx.fillStyle = th.grid;
        ctx.fillRect(x, 0, k.width * axis.unit, h);
      } else if (m % 12 === 0) {
        ctx.fillStyle = th.gridStrong;
        ctx.fillRect(Math.round(x), 0, 1, h);
      }
    }
    const t = now();
    const pxPerSecond = h / Math.max(0.5, lookahead);
    ctx.font = '600 10px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    for (const n of notes) {
      const r = barRect(n, { low, high, axis, now: t, pxPerSecond, height: h });
      if (!r) continue;
      const sounding = n.start <= t && t < n.start + n.duration;
      ctx.fillStyle = n.color ?? th.pitch;
      ctx.globalAlpha = sounding ? 1 : isBlack(n.midi) ? 0.7 : 0.82;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.globalAlpha = 1;
      if (n.label && r.w >= 12 && r.h >= 14) {
        ctx.fillStyle = th.bg;
        ctx.fillText(n.label, r.x + r.w / 2, Math.min(h - 2, r.y + r.h - 2));
      }
    }
    ctx.textAlign = "start";
    // The "now" line where bars meet the keys.
    ctx.fillStyle = th.gridStrong;
    ctx.fillRect(0, h - 2, width, 2);
  });
  return <canvas ref={canvas} className="falling-notes" style={{ height, width: "100%", display: "block" }} role="img" aria-label={label} />;
}
