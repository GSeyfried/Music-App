// Falling notes: bars fall towards a keyboard and reach it when the note
// starts; a bar's length is the note's duration. Keys are placed with the
// shared geometry (keyboardGeometry.keyRect), aligned to the DigitalKeyboard
// drawn below (its SVG is measured each frame, so resizes and padding never
// misalign). Drawn on a canvas in the shared animation frame; the caller
// supplies the clock, so playback, score following and waiting all drive it.

import { useRef } from "react";
import { useAppSetting } from "../settings/appSettings";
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
  /** Drawn with a dashed outline (e.g. moved by an octave to fit the keyboard). */
  outlined?: boolean;
}

/** Per-frame look of one bar (Play along: Falling notes judging). */
export interface BarStyle {
  /** Overrides the bar colour. */
  color?: string;
  alpha?: number;
  /** A ring around the bar (hit = correct colour, missed = wrong colour). */
  ring?: string;
}

export interface GridLine {
  /** Clock seconds. */
  time: number;
  strong: boolean;
  label?: string;
  /** Colour and thickness (px) for a special line (e.g. the loop end); default the grid's. */
  color?: string;
  width?: number;
  /** Label drawn at the right edge (e.g. the measure count every few measures). */
  rightLabel?: string;
}

/** A label that falls with a chord (e.g. "Am · vi"). */
export interface ChordLabel {
  /** Clock seconds the chord starts. */
  time: number;
  text: string;
  /** The chord's highest note: the label sits just right of it. */
  high: number;
}

/** A short mark at a key and time (a wrong key, a hit flash). */
export interface KeyMark {
  midi: number;
  time: number;
  color: string;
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
  /** Fill the parent's height instead of `height` (the parent sets it). */
  fill?: boolean;
  /** `notes` are sorted by start: draw only the visible window (large songs). */
  sorted?: boolean;
  /** Barlines and beats, drawn across the lanes. */
  grid?: readonly GridLine[];
  /** Per-frame bar style by index in `notes`. */
  barStyle?: (index: number) => BarStyle | null;
  /** Keys held right now: their lanes glow. */
  pressed?: () => Iterable<number>;
  pressedColor?: string;
  /** Marks to draw (wrong keys at the time they were struck). */
  marks?: () => readonly KeyMark[];
  /** Thickness of the strike line at the keys (px). */
  strikeWidth?: number;
  /** Text that falls with a chord: drawn right of its highest note, at its start. */
  chordLabels?: readonly ChordLabel[];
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

/** First index with start + duration ≥ t, assuming start-sorted notes and a bounded longest note. */
function firstVisible(notes: readonly FallingNote[], t: number, longest: number): number {
  let lo = 0;
  let hi = notes.length;
  const from = t - longest;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (notes[mid].start < from) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function FallingNotes({
  notes,
  low,
  high,
  now,
  lookahead,
  alignTo,
  height = 260,
  label = "Falling notes",
  fill = false,
  sorted = false,
  grid,
  barStyle,
  pressed,
  pressedColor,
  marks,
  strikeWidth = 2,
  chordLabels,
}: FallingNotesProps) {
  const longest = useRef<{ notes: readonly FallingNote[]; value: number } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useRef<CanvasTheme | null>(null);
  const labelMaxSetting = useAppSetting("learn.noteLabelMaxPx");
  const labelMaxRef = useRef(labelMaxSetting);
  labelMaxRef.current = labelMaxSetting;
  const themeSeen = useRef(-1);
  useFrame(() => {
    const c = canvas.current;
    if (!c) return;
    if (theme.current === null || themeSeen.current !== themeVersion()) {
      theme.current = readCanvasTheme(c);
      themeSeen.current = themeVersion();
    }
    const th = theme.current;
    const labelMax = labelMaxRef.current;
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
    const span = Math.max(0.25, lookahead);
    const pxPerSecond = h / span;
    // Pressed keys: a soft glow up their lanes.
    if (pressed) {
      ctx.fillStyle = pressedColor ?? th.pitch;
      for (const m of pressed()) {
        if (m < low || m > high) continue;
        const k = keyRect(m, low);
        const g = ctx.createLinearGradient(0, h, 0, h * 0.55);
        g.addColorStop(0, pressedColor ?? th.pitch);
        g.addColorStop(1, "transparent");
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = g;
        ctx.fillRect(axis.x0 + k.x * axis.unit, h * 0.55, k.width * axis.unit, h * 0.45);
        ctx.globalAlpha = 1;
      }
    }
    // Barlines (labelled) and beats.
    if (grid) {
      ctx.font = '600 10px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textBaseline = "bottom";
      for (const g of grid) {
        const y = h - (g.time - t) * pxPerSecond;
        if (y < -2 || y > h + 2) continue;
        ctx.fillStyle = g.color ?? (g.strong ? th.gridStrong : th.grid);
        ctx.globalAlpha = g.color ? 1 : g.strong ? 0.9 : 0.6;
        const lw = g.width ?? 1;
        ctx.fillRect(0, Math.round(y - (lw - 1) / 2), width, lw);
        ctx.globalAlpha = 1;
        if (g.rightLabel) {
          ctx.fillStyle = g.color ?? th.gridStrong;
          ctx.textAlign = "right";
          ctx.fillText(g.rightLabel, width - 4, y - 2);
          ctx.textAlign = "left";
        }
        if (g.label) {
          ctx.fillStyle = g.color ?? th.gridStrong;
          ctx.fillText(g.label, 4, y - 2);
        }
      }
    }
    ctx.font = '600 10px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    let from = 0;
    if (sorted) {
      if (longest.current?.notes !== notes) longest.current = { notes, value: notes.reduce((m, n) => Math.max(m, n.duration), 0) };
      from = firstVisible(notes, t, longest.current.value);
    }
    for (let i = from; i < notes.length; i++) {
      const n = notes[i];
      if (sorted && n.start > t + span) break;
      const r = barRect(n, { low, high, axis, now: t, pxPerSecond, height: h });
      if (!r) continue;
      const sounding = n.start <= t && t < n.start + n.duration;
      const st = barStyle?.(i) ?? null;
      ctx.fillStyle = st?.color ?? n.color ?? th.pitch;
      ctx.globalAlpha = st?.alpha ?? (sounding ? 1 : isBlack(n.midi) ? 0.7 : 0.82);
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.globalAlpha = 1;
      if (st?.ring) {
        ctx.strokeStyle = st.ring;
        ctx.lineWidth = 2;
        ctx.strokeRect(r.x + 1, r.y + 1, Math.max(0, r.w - 2), Math.max(0, r.h - 2));
      } else if (n.outlined) {
        ctx.strokeStyle = th.bg;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.strokeRect(r.x + 1.5, r.y + 1.5, Math.max(0, r.w - 3), Math.max(0, r.h - 3));
        ctx.setLineDash([]);
      }
      if (n.label && r.w >= 10 && r.h >= 12) drawNoteLabel(ctx, n.label, r, h, th, st?.color ?? n.color ?? th.pitch, labelMax);
    }
    // Marks (wrong keys): a short bar at the time the key was struck.
    if (marks) {
      for (const m of marks()) {
        if (m.midi < low || m.midi > high) continue;
        const y = h - (m.time - t) * pxPerSecond;
        if (y < 0 || y > h + 12) continue;
        const k = keyRect(m.midi, low);
        ctx.fillStyle = m.color;
        ctx.globalAlpha = Math.max(0.15, 1 - (h - y) / (h * 0.5));
        ctx.fillRect(axis.x0 + k.x * axis.unit + 1, Math.min(h - 8, y - 8), k.width * axis.unit - 2, 8);
        ctx.globalAlpha = 1;
      }
    }
    ctx.textAlign = "start";
    // Chord labels falling with their chords (name and/or number), right of the top note.
    if (chordLabels?.length) {
      ctx.font = '700 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.textBaseline = "bottom";
      ctx.textAlign = "left";
      for (const c of chordLabels) {
        const y = h - (c.time - t) * pxPerSecond;
        if (y < -4 || y > h + 20) continue;
        const k = keyRect(Math.min(high, Math.max(low, c.high)), low);
        const x = Math.min(width - ctx.measureText(c.text).width - 4, axis.x0 + (k.x + k.width) * axis.unit + 6);
        ctx.fillStyle = th.bg;
        ctx.globalAlpha = 0.65;
        ctx.fillRect(x - 3, y - 17, ctx.measureText(c.text).width + 6, 16);
        ctx.globalAlpha = 1;
        ctx.fillStyle = th.gridStrong;
        ctx.fillText(c.text, x, y - 3);
      }
    }
    // The strike line where bars meet the keys.
    ctx.fillStyle = th.gridStrong;
    ctx.fillRect(0, h - strikeWidth, width, strikeWidth);
  });
  return <canvas ref={canvas} className="falling-notes" style={{ height: fill ? "100%" : height, width: "100%", display: "block" }} role="img" aria-label={label} />;
}

/**
 * A bar's label, readable: the note name as large as the bar allows (up to
 * `max` px) at the bottom of the bar, and a finger number ("C 3") in a round
 * badge above it.
 */
function drawNoteLabel(ctx: CanvasRenderingContext2D, label: string, r: { x: number; y: number; w: number; h: number }, h: number, th: CanvasTheme, barColor: string, max: number) {
  const parts = label.split(" ");
  const finger = parts.length > 1 && /^[1-5]$/.test(parts[parts.length - 1]) ? parts.pop()! : null;
  const name = parts.join(" ");
  const size = Math.max(10, Math.min(max, r.w * 0.6, r.h - 4));
  const cx = r.x + r.w / 2;
  const base = Math.min(h - 3, r.y + r.h - 3);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `700 ${Math.round(size)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.fillStyle = th.bg;
  if (name) ctx.fillText(name, cx, base);
  if (finger && r.h >= size * 2.6) {
    const rad = Math.max(7, Math.min(size * 0.62, r.w / 2 - 1));
    const cy = base - size - rad - 2;
    if (cy - rad >= r.y) {
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = th.bg;
      ctx.fill();
      ctx.font = `800 ${Math.round(rad * 1.3)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
      ctx.textBaseline = "middle";
      ctx.fillStyle = barColor;
      ctx.fillText(finger, cx, cy + 1);
    }
  }
  ctx.restore();
}
