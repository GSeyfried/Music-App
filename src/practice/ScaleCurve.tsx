// Scales: the target curve of a scale (steps joined by the glide settings),
// drawn on the shared pitch lanes. Wait mode shows it with the current note
// highlighted and your live pitch at that note; the hold detector still
// decides when to move on (REQUESTS_2026-12-09 #2).

import { useMemo, useRef } from "react";
import { useLive } from "../engine/EngineContext";
import { drawLinearLanes, PITCH_GUTTER } from "../instruments-ui/pitchLanes";
import { readCanvasTheme, type CanvasTheme } from "../lib/theme";
import { beginCanvas, useFrame } from "../lib/useFrame";
import type { GlideShape, TargetContour } from "../models/domain";
import { getAppSetting, resolveAppSetting } from "../settings/appSettings";
import { CONTOUR_HOP_MS, residualAt, targetFromSteps } from "../session/contour";
import { centsTone } from "./text";

/** The target of `notes` played one per slot (`slotMs`, sounding `gate` of it), joined by `glide`. */
export function scaleTarget(notes: readonly number[], slotMs: number, gate: number, glide: GlideShape): TargetContour {
  return targetFromSteps(
    notes.map((midi, i) => ({ startMs: i * slotMs, endMs: i * slotMs + slotMs * gate, midi })),
    glide,
    CONTOUR_HOP_MS,
    0,
  );
}

export function ScaleCurve({ notes, glide, slotMs, gate, current, height = 120 }: { notes: number[]; glide: GlideShape; slotMs: number; gate: number; current: number | null; height?: number }) {
  const live = useLive();
  const ref = useRef<HTMLCanvasElement>(null);
  const theme = useRef<CanvasTheme | null>(null);
  const target = useMemo(() => scaleTarget(notes, slotMs, gate, glide), [notes, slotMs, gate, glide]);
  useFrame((now) => {
    const c = ref.current;
    if (!c) return;
    theme.current ??= readCanvasTheme(c);
    const th = theme.current;
    const f = beginCanvas(c, th.bg);
    if (!f || notes.length === 0) return;
    const { ctx, width, height: h } = f;
    const lo = Math.min(...notes) - 1.5;
    const hi = Math.max(...notes) + 1.5;
    const { y } = drawLinearLanes(ctx, { lo, hi, width, height: h, theme: th });
    const totalMs = notes.length * slotMs;
    const x = (ms: number) => PITCH_GUTTER + (ms / totalMs) * (width - PITCH_GUTTER - 4);
    if (current !== null && current < notes.length) {
      ctx.fillStyle = th.pitchDim;
      ctx.globalAlpha = 0.35;
      ctx.fillRect(x(current * slotMs), 0, x(slotMs) - x(0), h);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = th.text;
    ctx.lineWidth = 2;
    ctx.beginPath();
    let pen = false;
    target.points.forEach((m, k) => {
      if (m === null) {
        pen = false;
        return;
      }
      if (pen) ctx.lineTo(x(k * target.hopMs), y(m));
      else ctx.moveTo(x(k * target.hopMs), y(m));
      pen = true;
    });
    ctx.stroke();
    // Your pitch now, at the middle of the current note, coloured against the curve there.
    const p = live.lastPitch && now - live.pitchAt <= getAppSetting("pitch.staleMs") ? live.lastPitch : null;
    if (current !== null && current < notes.length && p && p.midi !== null && p.clarity >= getAppSetting("pitch.minClarity")) {
      const t = current * slotMs + (slotMs * gate) / 2;
      const r = residualAt(target, t, p.midi);
      const tone = centsTone(r, false, { notePitchThresholdCents: resolveAppSetting("practice.scale.waitToleranceCents"), wrongNoteCents: 50 });
      ctx.fillStyle = tone === "good" ? th.inTune : tone === "close" ? th.close : th.off;
      ctx.beginPath();
      ctx.arc(x(t), y(Math.min(hi - 0.2, Math.max(lo + 0.2, p.midi))), 5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return <canvas ref={ref} className="pl-canvas scale-curve" style={{ height }} role="img" aria-label="The scale's target curve: notes joined by the glide shape; the dot is your voice on the current note" />;
}
