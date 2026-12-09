// E2 pitch trace: 3 s of the demo voice: the raw pitch (thin, faint), the
// path the Glider follows after smoothing (thick, games/logic smoothToward),
// and the wobble envelope (shaded), over the target note and its accepted
// band. Shows the lag smoothing adds and the jitter that leaks through at 0.

import { useRef } from "react";
import { fitCanvas, setText } from "../../lib/useFrame";
import { GAME_DIFFICULTY_TOLERANCE_CENTS } from "../registry";
import type { VoiceFrame } from "./demoSignals";
import { followPath, rmsCents } from "./explainerLogic";
import { useDemoVoice, useExplainerFrame, usePitchStream, type ExplainerProps } from "./shell";

const WINDOW_MS = 3000;

function css(el: Element, name: string, fallback: string): string {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

export default function PitchTraceExplainer({ settingId, variant, value, read }: ExplainerProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const lag = useRef<HTMLSpanElement>(null);
  const buffer = useRef<VoiceFrame[]>([]);
  const voice = useDemoVoice();
  const stream = usePitchStream(voice);
  const tau = variant === "smoothing" ? Number(value) : read("games.pitchSmoothingMs");
  const tolerance = GAME_DIFFICULTY_TOLERANCE_CENTS[read("games.difficulty")];

  useExplainerFrame((t) => {
    const buf = buffer.current;
    buf.push(...stream.pull(t));
    while (buf.length && buf[0].t < t - WINDOW_MS) buf.shift();
    const el = canvas.current;
    if (!el || typeof el.getContext !== "function") return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const { width, height, dpr } = fitCanvas(el);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const raw = buf.map((f) => ({ t: f.t, midi: f.midi }));
    const followed = followPath(raw, tau);
    setText(lag.current, `${Math.round(rmsCents(raw.map((f) => f.midi), followed))}¢`);
    const pitches = buf.flatMap((f) => (f.midi === null ? [] : [f.midi])).concat(buf.flatMap((f) => (f.target === null ? [] : [f.target])));
    if (pitches.length === 0) return;
    const lo = Math.floor(Math.min(...pitches)) - 1;
    const hi = Math.ceil(Math.max(...pitches)) + 1;
    const x = (ft: number) => width - ((t - ft) / WINDOW_MS) * width;
    const y = (m: number) => height - ((m - lo) / (hi - lo)) * height;
    // Semitone grid.
    ctx.strokeStyle = css(el, "--viz-grid-strong", "rgba(255,255,255,0.12)");
    ctx.lineWidth = 1;
    for (let m = lo; m <= hi; m++) {
      ctx.beginPath();
      ctx.moveTo(0, y(m));
      ctx.lineTo(width, y(m));
      ctx.stroke();
    }
    // Target lanes with the accepted band.
    ctx.fillStyle = css(el, "--viz-note", "rgba(110,231,210,0.18)");
    let runStart = 0;
    for (let i = 1; i <= buf.length; i++) {
      if (i === buf.length || buf[i].target !== buf[runStart].target) {
        const target = buf[runStart].target;
        if (target !== null) {
          const top = y(target + tolerance / 100);
          ctx.fillRect(x(buf[runStart].t), top, x(buf[i - 1].t) - x(buf[runStart].t), y(target - tolerance / 100) - top);
        }
        runStart = i;
      }
    }
    // Wobble envelope around the followed path.
    ctx.fillStyle = css(el, "--viz-pitch-dim", "rgba(110,231,210,0.35)");
    ctx.globalAlpha = 0.35;
    buf.forEach((f, i) => {
      const m = followed[i];
      if (m === null || f.stabilityCents === null) return;
      const r = f.stabilityCents / 100;
      ctx.fillRect(x(f.t) - 1, y(m + r), 2.5, y(m - r) - y(m + r));
    });
    ctx.globalAlpha = 1;
    const line = (values: (number | null)[], color: string, widthPx: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = widthPx;
      ctx.beginPath();
      let pen = false;
      values.forEach((m, i) => {
        if (m === null) {
          pen = false;
          return;
        }
        if (pen) ctx.lineTo(x(buf[i].t), y(m));
        else ctx.moveTo(x(buf[i].t), y(m));
        pen = true;
      });
      ctx.stroke();
    };
    line(raw.map((f) => f.midi), css(el, "--text-faint", "#646b82"), 1);
    line(followed, css(el, "--viz-pitch", "#6ee7d2"), 2.5);
  });

  return (
    <div className="explainer-trace">
      <canvas ref={canvas} className="explainer-canvas" role="img" aria-label={`Raw pitch and the path followed with ${tau} ms smoothing`} />
      <p className="explainer-caption">
        Thin line: the raw pitch. Thick line: what the game follows {variant === "smoothing" || settingId === "games.pitchSmoothingMs" ? `with ${tau} ms smoothing` : ""}. Shaded: the wobble. Band: ±{tolerance}¢ around the note. Raw vs followed differ by{" "}
        <span className="num" ref={lag}>
          —
        </span>{" "}
        on average; higher smoothing hides jitter but lags behind real changes.
      </p>
    </div>
  );
}
