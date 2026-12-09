// E12 glide contour (SETTING_EXPLAINERS.md): the target curve for the current
// glide settings (steps joined by glides), a demo voice sliding between the
// notes in its own way, and the residual between them as the pitch-curve score
// sees it: shaded by band (on the averaged residual), faint where a frame does
// not count (transition window), with the score for the phrase. With "My
// input" the curve loops and your voice is drawn over it.

import { useMemo, useRef } from "react";
import { fitCanvas, setText } from "../../lib/useFrame";
import { drawPitchLanes } from "../../instruments-ui/pitchLanes";
import { readCanvasTheme, type CanvasTheme } from "../../lib/theme";
import type { CurveSample, EvalParams, GlideShape, TargetContour, TraceFrame } from "../../models/domain";
import { CONTOUR_HOP_MS, DEFAULT_EVAL_PARAMS, evaluateContour, targetFromSteps } from "../../session/contour";
import type { AppSettingId, AppSettings } from "../registry";
import { FRAME_MS, hashNoise, smoothNoise, type VoiceFrame, type VoiceOptions } from "./demoSignals";
import { useDemoVoice, useExplainerFrame, usePitchSource, usePitchStream, type ExplainerProps } from "./shell";

/** The demo phrase: four notes, one per slot, with a short breath (gate) between them. */
export const GLIDE_DEMO = { notes: [60, 62, 64, 62], slotMs: 600, gate: 0.9, singerSlideMs: 160 };

type Read = <K extends AppSettingId>(id: K) => NonNullable<AppSettings[K]>;

export function glideFrom(read: Read): GlideShape {
  return {
    curve: read("practice.scale.glideCurve"),
    lengthMode: read("practice.scale.glideLengthMode"),
    lengthMs: read("practice.scale.glideMs"),
    lengthFraction: read("practice.scale.glideFraction"),
    radius: read("practice.scale.glideRadius"),
    placement: read("practice.scale.glidePlacement"),
    maxJoinGapMs: read("practice.scale.glideMaxGapMs"),
  };
}

export function paramsFrom(read: Read): EvalParams {
  return {
    ...DEFAULT_EVAL_PARAMS,
    alignment: "fixed",
    transitionWeight: read("practice.scoring.transitionWeight"),
    glideWeight: read("practice.scoring.glideWeight"),
    residualSmoothMs: read("practice.scoring.residualSmoothMs"),
  };
}

export function demoTarget(glide: GlideShape, transitionWindowMs: number): TargetContour {
  const { notes, slotMs, gate } = GLIDE_DEMO;
  return targetFromSteps(
    notes.map((midi, i) => ({ startMs: i * slotMs, endMs: i * slotMs + slotMs * gate, midi })),
    glide,
    CONTOUR_HOP_MS,
    transitionWindowMs,
  );
}

/**
 * The demo singer: slides linearly over `singerSlideMs` across each note
 * change (whatever the target's glide), with the demo voice's vibrato, drift
 * and jitter. Deterministic.
 */
export function demoSinger(voice: VoiceOptions): CurveSample[] {
  const { notes, slotMs, gate, singerSlideMs } = GLIDE_DEMO;
  const out: CurveSample[] = [];
  const end = notes.length * slotMs;
  for (let t = 0; t < end; t += FRAME_MS) {
    const i = Math.min(notes.length - 1, Math.floor(t / slotMs));
    let m = notes[i];
    const change = (k: number) => k * slotMs - (slotMs * (1 - gate)) / 2;
    if (i + 1 < notes.length && t > change(i + 1) - singerSlideMs / 2) m += ((notes[i + 1] - notes[i]) * (t - (change(i + 1) - singerSlideMs / 2))) / singerSlideMs;
    else if (i > 0 && t < change(i) + singerSlideMs / 2) m = notes[i - 1] + ((notes[i] - notes[i - 1]) * (t - (change(i) - singerSlideMs / 2))) / singerSlideMs;
    const vib = (voice.vibratoCents * Math.sin((2 * Math.PI * voice.vibratoHz * t) / 1000)) / 100;
    const drift = (smoothNoise(voice.seed + 23, t / 900) * voice.driftCents) / 100;
    const jitter = (hashNoise(voice.seed + 37, Math.floor(t / FRAME_MS)) * voice.jitterCents) / 100;
    out.push({ tMs: t, midi: m + vib + drift + jitter, clarity: 0.95 });
  }
  return out;
}

function css(el: Element, name: string, fallback: string): string {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

function draw(el: HTMLCanvasElement, theme: CanvasTheme, trace: TraceFrame[], target: TargetContour, now: number | null) {
  const ctx = typeof el.getContext === "function" ? el.getContext("2d") : null;
  if (!ctx) return;
  const { width, height, dpr } = fitCanvas(el);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  const { notes, slotMs } = GLIDE_DEMO;
  const lo = Math.min(...notes) - 1;
  const hi = Math.max(...notes) + 1;
  const gutter = 30;
  const y = (m: number) => height - ((m - lo) / (hi - lo)) * height;
  const x = (t: number) => gutter + (t / (notes.length * slotMs)) * (width - gutter - 2);
  drawPitchLanes(ctx, { lo, hi, left: gutter, width: width - gutter, y, theme, labelX: 2 });
  const step = Math.max(1, x(CONTOUR_HOP_MS) - x(0));
  const tones = { good: theme.inTune, close: theme.close, off: theme.off };
  for (const p of trace) {
    if (p.target === null || p.sung === null) continue;
    const r = Math.abs(p.smoothedCents ?? p.residualCents ?? 0);
    ctx.fillStyle = p.weight > 0 ? (r <= 10 ? tones.good : r <= 50 ? tones.close : tones.off) : theme.textDim;
    ctx.globalAlpha = p.weight > 0 ? 0.4 : 0.15;
    const a = y(p.target);
    const b = y(p.sung);
    ctx.fillRect(x(p.tMs) - step / 2, Math.min(a, b), step + 0.5, Math.max(1, Math.abs(b - a)));
  }
  ctx.globalAlpha = 1;
  // Frames that do not count (transition window): a faint band along the bottom.
  ctx.fillStyle = theme.textDim;
  ctx.globalAlpha = 0.25;
  target.kinds.forEach((k, i) => k === "transition" && ctx.fillRect(x(i * CONTOUR_HOP_MS) - step / 2, height - 4, step + 0.5, 4));
  ctx.globalAlpha = 1;
  const line = (values: (number | null)[], colour: string, w: number) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = w;
    ctx.beginPath();
    let pen = false;
    values.forEach((m, i) => {
      if (m === null) {
        pen = false;
        return;
      }
      if (pen) ctx.lineTo(x(i * CONTOUR_HOP_MS), y(m));
      else ctx.moveTo(x(i * CONTOUR_HOP_MS), y(m));
      pen = true;
    });
    ctx.stroke();
  };
  line(target.points, theme.text, 2);
  line(trace.map((p) => p.sung), css(el, "--viz-pitch", theme.pitch), 1.5);
  if (now !== null) {
    ctx.fillStyle = theme.gridStrong;
    ctx.fillRect(Math.round(x(now)), 0, 1, height);
  }
}

export default function GlideContourExplainer({ read }: ExplainerProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const theme = useRef<CanvasTheme | null>(null);
  const score = useRef<HTMLSpanElement>(null);
  const voice = useDemoVoice();
  const stream = usePitchStream(voice);
  const isLive = usePitchSource() === "live";
  const glide = glideFrom(read);
  const windowMs = read("practice.scoring.transitionWindowMs");
  const params = paramsFrom(read);
  const key = JSON.stringify([glide, windowMs, params]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const target = useMemo(() => demoTarget(glide, windowMs), [key]);
  const singer = useMemo(() => demoSinger(voice), [voice]);
  const live = useRef<{ cycle: number; frames: CurveSample[] }>({ cycle: -1, frames: [] });
  const cycleMs = GLIDE_DEMO.notes.length * GLIDE_DEMO.slotMs;

  useExplainerFrame((t) => {
    const el = canvas.current;
    if (!el) return;
    theme.current ??= readCanvasTheme(el);
    // Demo voice: the whole phrase. My input: frames of the current loop, on the curve's clock.
    const frames: VoiceFrame[] = stream.pull(t);
    let samples = singer;
    let now: number | null = null;
    if (isLive) {
      const cycle = Math.floor(t / cycleMs);
      if (cycle !== live.current.cycle) live.current = { cycle, frames: [] };
      for (const f of frames) live.current.frames.push({ tMs: f.t - cycle * cycleMs, midi: f.midi, clarity: f.clarity });
      samples = live.current.frames.filter((s) => s.tMs >= 0);
      now = t - cycle * cycleMs;
    }
    const evaluation = evaluateContour(target, samples, params);
    const r = evaluation.report;
    setText(score.current, r.overall === null ? "—" : `${Math.round(r.overall)}`);
    draw(el, theme.current, evaluation.trace, target, now);
  });

  return (
    <div className="explainer-trace">
      <canvas ref={canvas} className="explainer-canvas" role="img" aria-label={`Target curve with ${glide.curve} glides and a demo voice sliding between the notes`} />
      <p className="explainer-caption">
        Thick line: the target ({glide.curve === "step" ? "steps" : `${glide.curve} glides`}). Thin line: the voice. Shading: how far apart they are, averaged over{" "}
        {params.residualSmoothMs} ms (green within 10¢); faint where it does not count (the {windowMs} ms note-change window, weight {params.transitionWeight}). Score for this phrase:{" "}
        <span className="num" ref={score}>
          —
        </span>
        .
      </p>
    </div>
  );
}
