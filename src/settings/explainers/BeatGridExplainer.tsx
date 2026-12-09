// E5 timing window on a beat grid: one bar at the Groove tempo, a ±window
// around every expected hit, and a demo drummer's hits landing as dots
// coloured great / early / late / missed by Beat Lab's own grading
// (gradeBeat, hitTone). Latency variant: every hit arrives late by an input
// delay, and the offset setting pulls it back (faint dot → graded dot).
// A new bar of hits every bar; no sound.

import { useState } from "react";
import { syntheticHits } from "./demoSignals";
import { gradeDemoBar } from "./explainerLogic";
import { useExplainerFrame, type ExplainerProps } from "./shell";

const W = 300;
const H = 84;
const PAD = 14;
const BEATS = 4;

export default function BeatGridExplainer({ variant, read }: ExplainerProps) {
  const latency = variant === "latency";
  const bpm = read("groove.bpm");
  const toleranceMs = read("groove.timingToleranceMs");
  const offsetMs = read("groove.latencyOffsetMs");
  const greatMs = read("groove.beatLab.greatMs");
  // read() gives the edited value when one of these is the setting being explained.
  const jitterMs = read("explainers.hits.jitterMs");
  const biasMs = read("explainers.hits.biasMs");
  const demoLatency = read("explainers.hits.latencyMs");
  const barMs = (60_000 / bpm) * BEATS;
  const [bar, setBar] = useState(0);
  useExplainerFrame((t) => {
    const b = Math.floor(t / barMs);
    if (b !== bar) setBar(b);
  });
  const hits = syntheticHits({ beats: BEATS, step: 0.5, jitterMs, biasMs, latencyMs: latency ? demoLatency : 0, seed: 17 }, bpm, bar);
  const graded = gradeDemoBar(hits, bpm, toleranceMs, offsetMs, greatMs, BEATS);
  const x = (ms: number) => PAD + (ms / barMs) * (W - 2 * PAD);
  const counts = { great: 0, early: 0, late: 0, missed: 0 };
  for (const h of graded.hits) counts[h.tone]++;
  return (
    <div className="explainer-grid">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`One bar at ${bpm} BPM with a ±${toleranceMs} ms window around each hit`} className="explainer-grid-svg">
        <line className="explainer-grid-line" x1={PAD} x2={W - PAD} y1={H / 2} y2={H / 2} />
        {Array.from({ length: BEATS + 1 }, (_, b) => (
          <line key={b} className="explainer-grid-beat" x1={x((b * barMs) / BEATS)} x2={x((b * barMs) / BEATS)} y1={H / 2 - 22} y2={H / 2 + 22} />
        ))}
        {graded.hits.map((h, i) => (
          <g key={i}>
            <rect className="explainer-grid-window" x={x(h.expectedMs - toleranceMs)} width={x(h.expectedMs + toleranceMs) - x(h.expectedMs - toleranceMs)} y={H / 2 - 14} height={28} />
            <line className="explainer-grid-expected" x1={x(h.expectedMs)} x2={x(h.expectedMs)} y1={H / 2 - 14} y2={H / 2 + 14} />
            {latency && offsetMs !== 0 && (
              <>
                <circle className="explainer-grid-raw" cx={x(h.atMs)} cy={H / 2 - 20} r={3} />
                <line className="explainer-grid-shift" x1={x(h.atMs)} y1={H / 2 - 20} x2={x(h.gradedMs)} y2={H / 2} />
              </>
            )}
            <circle className="explainer-grid-hit" data-tone={h.tone} cx={x(h.gradedMs)} cy={H / 2} r={4.5} />
          </g>
        ))}
      </svg>
      <p className="explainer-caption">
        {latency
          ? `Every demo hit arrives ${demoLatency} ms late (a slow input). The offset of ${offsetMs} ms is taken off before grading (faint dot → graded dot), so hits land back on the beat when the offset matches the delay.`
          : `Shaded: ±${toleranceMs} ms around each hit at ${bpm} BPM (a beat is ${Math.round(60_000 / bpm)} ms). A hit outside it counts as missed.`}{" "}
        This bar: {counts.great} great (±{greatMs} ms), {counts.early} early, {counts.late} late, {counts.missed} missed · score {graded.score}.
      </p>
    </div>
  );
}
