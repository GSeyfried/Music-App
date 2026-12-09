// E6 level meter with a threshold (and its bar mode). Level mode: a demo
// signal of room noise with sharp taps and soft swells, the gate line, and
// each attack marked counted or rejected by the Groove drum input's real rule
// (grooveLogic.acceptsAcousticHit). Bar mode: the 0–100 score scale split
// into the Great / Good / Fair / Work zones scoreBand() uses.

import { useRef, type CSSProperties } from "react";
import { dbToFraction } from "../../components/LevelMeter";
import { SCORE_BAND_LABEL, SCORE_BAND_TOKEN, scoreBand, type ScoreBands } from "../../lib/scoreBand";
import { fitCanvas, setText } from "../../lib/useFrame";
import { DEFAULT_LEVEL, levelAt, levelEvent, passesGate } from "./demoSignals";
import { bandZones, unreachableBands } from "./explainerLogic";
import { useExplainerFrame, type ExplainerProps } from "./shell";

const WINDOW_MS = 3000;
/** Example scores placed on the bar. */
export const EXAMPLE_SCORES = [30, 55, 72, 90];

function css(el: Element, name: string, fallback: string): string {
  return getComputedStyle(el).getPropertyValue(name).trim() || fallback;
}

function LevelStrip({ minLevelDb, minRiseDb, focus }: { minLevelDb: number; minRiseDb: number; focus: "level" | "rise" }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tally = useRef<HTMLSpanElement>(null);
  const o = DEFAULT_LEVEL;
  useExplainerFrame((t) => {
    const el = canvas.current;
    // Tally of the attacks in view.
    const first = Math.ceil((t - WINDOW_MS) / o.periodMs);
    const last = Math.floor(t / o.periodMs);
    let taps = 0;
    let swells = 0;
    for (let s = Math.max(0, first); s <= last; s++) {
      if (!passesGate(o, s, minLevelDb, minRiseDb)) continue;
      if (s % 2 === 0) taps++;
      else swells++;
    }
    setText(tally.current, `${taps} taps and ${swells} swells counted`);
    if (!el || typeof el.getContext !== "function") return;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const { width, height, dpr } = fitCanvas(el);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const x = (ft: number) => width - ((t - ft) / WINDOW_MS) * width;
    const y = (db: number) => height - dbToFraction(db) * height;
    ctx.strokeStyle = css(el, "--viz-pitch", "#6ee7d2");
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let px = 0; px <= width; px += 2) {
      const ft = t - WINDOW_MS + (px / width) * WINDOW_MS;
      const db = levelAt(o, ft).db;
      if (px === 0) ctx.moveTo(px, y(db));
      else ctx.lineTo(px, y(db));
    }
    ctx.stroke();
    ctx.strokeStyle = css(el, "--caution", "#facc15");
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(0, y(minLevelDb));
    ctx.lineTo(width, y(minLevelDb));
    ctx.stroke();
    ctx.setLineDash([]);
    for (let s = Math.max(0, first); s <= last; s++) {
      const e = levelEvent(o, s);
      const ok = passesGate(o, s, minLevelDb, minRiseDb);
      ctx.fillStyle = css(el, ok ? "--good" : "--bad", ok ? "#4ade80" : "#fb7185");
      ctx.beginPath();
      ctx.arc(x(e.t), y(e.levelDb), 4, 0, Math.PI * 2);
      ctx.fill();
      if (focus === "rise") {
        // The rise bracket: background before → peak.
        ctx.strokeStyle = ctx.fillStyle;
        ctx.beginPath();
        ctx.moveTo(x(e.t) - 6, y(e.levelDb - e.riseDb));
        ctx.lineTo(x(e.t) - 6, y(e.levelDb));
        ctx.stroke();
      }
    }
  });
  return (
    <div className="explainer-level">
      <canvas ref={canvas} className="explainer-canvas" role="img" aria-label={`Level with a gate at ${minLevelDb} dB and a ${minRiseDb} dB rise`} />
      <p className="explainer-caption">
        Sharp taps alternate with soft swells over room noise. Dashed line: the {minLevelDb} dB gate. An attack counts (green) when it is above the gate{" "}
        <em>and</em> rose at least {minRiseDb} dB over the background{focus === "rise" ? " (the bracket)" : ""}. Now: <span ref={tally} />.
      </p>
    </div>
  );
}

function BandBar({ bands }: { bands: ScoreBands }) {
  const zones = bandZones(bands);
  const missing = unreachableBands(bands);
  return (
    <div className="explainer-bands">
      <div className="explainer-bar" role="img" aria-label={zones.map((z) => `${SCORE_BAND_LABEL[z.band]} ${z.from}–${z.to}`).join(", ")}>
        {zones.map((z) => (
          <span key={z.band + z.from} className="explainer-bar-zone" style={{ left: `${z.from}%`, width: `${z.to - z.from}%`, background: `var(${SCORE_BAND_TOKEN[z.band]})` } as CSSProperties}>
            {z.to - z.from >= 12 ? SCORE_BAND_LABEL[z.band] : ""}
          </span>
        ))}
        {EXAMPLE_SCORES.map((s) => (
          <span key={s} className="explainer-bar-mark num" style={{ left: `${s}%` }} title={`${s}: ${SCORE_BAND_LABEL[scoreBand(s, bands)]}`}>
            {s}
          </span>
        ))}
      </div>
      <p className="explainer-caption">
        Fair from {bands.fair}, Good from {bands.good}, Great from {bands.great}. Example scores sit where they land.
        {missing.length > 0 && <strong className="explainer-warn"> {missing.map((b) => SCORE_BAND_LABEL[b]).join(", ")} can't be reached with these numbers: keep Fair &lt; Good &lt; Great.</strong>}
      </p>
    </div>
  );
}

export default function LevelGateExplainer({ settingId, variant, value, read }: ExplainerProps) {
  if (variant === "scoreBands") {
    const bands: ScoreBands = {
      great: settingId === "scores.bandGreat" ? Number(value) : read("scores.bandGreat"),
      good: settingId === "scores.bandGood" ? Number(value) : read("scores.bandGood"),
      fair: settingId === "scores.bandFair" ? Number(value) : read("scores.bandFair"),
    };
    return <BandBar bands={bands} />;
  }
  const level = variant === "level" ? Number(value) : read("groove.micMinLevelDb");
  const rise = variant === "rise" ? Number(value) : read("groove.micMinRiseDb");
  return <LevelStrip minLevelDb={level} minRiseDb={rise} focus={variant === "rise" ? "rise" : "level"} />;
}
