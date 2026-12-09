// E4 metronome: pulse + click. Count-in bars shaded, played bars, silent bars
// (Pulse Gap), the downbeat accent and subdivision ticks; a playhead and a
// pulse that flash on every beat; note bars for scale note length and gate,
// and Theory's note spacing. ▶ plays the same Web Audio click the games use
// (audio/drums.ts playClickTrack) and any notes on the preview instrument.
// Sound never autoplays. Mode compare (Beat Lab metronome) draws on /
// count-in only / off side by side with the current one marked.

import { useEffect, useRef, useState } from "react";
import { playClickTrack } from "../../audio/drums";
import { playPreview, stopPreview } from "../../audio/instruments";
import { metronomePlan, type MetroClicks, type MetroPlan } from "./explainerLogic";
import { useExplainerFrame, type ExplainerProps } from "./shell";
import "./explainers-more.css";

const W = 300;
const ROW_H = 40;
const PAD = 8;

interface Row {
  label?: string;
  clicks: MetroClicks;
  current?: boolean;
}

export interface MetroSpec {
  rows: Row[];
  bpm: number;
  beatsPerBar: number;
  countInBars: number;
  playBars: number;
  silentBars: number;
  /** Note bars in beats (scale notes, Theory notes). */
  notes: { start: number; length: number; midi: number }[];
  caption: string;
}

const CLICK_LABEL: Record<MetroClicks, string> = { on: "On", countIn: "Count-in only", off: "Off" };

/** What the picture shows for each setting (pure; tested). */
export function metronomeSpec({ settingId, variant, value, read }: ExplainerProps): MetroSpec {
  const v = (id: Parameters<typeof read>[0]) => (settingId === id ? value : read(id)) as never;
  const base = { beatsPerBar: 4, countInBars: 0, playBars: 1, silentBars: 0, notes: [] as MetroSpec["notes"] };
  switch (variant) {
    case "beatLab": {
      const mode = v("groove.beatLab.metronome") as MetroClicks;
      const bars = Number(v("groove.beatLab.bars"));
      const compare = settingId === "groove.beatLab.metronome";
      return {
        ...base,
        rows: compare ? (["on", "countIn", "off"] as const).map((c) => ({ label: CLICK_LABEL[c], clicks: c, current: c === mode })) : [{ clicks: mode }],
        bpm: Number(v("groove.beatLab.bpm")),
        countInBars: 1,
        playBars: Math.min(bars, 3),
        caption: `A count-in bar, then ${bars} bar${bars === 1 ? "" : "s"} to play${bars > 3 ? " (3 shown)" : ""} at ${v("groove.beatLab.bpm")} BPM. Shaded: count-in. Faint ticks are pulses with no click.`,
      };
    }
    case "pulse": {
      const silent = Number(v("groove.pulse.silentBars"));
      const bpm = Number(v("groove.pulse.bpm"));
      return {
        ...base,
        rows: [{ clicks: "on" }],
        bpm,
        playBars: 1,
        silentBars: Math.min(silent, 4),
        caption: `One guide bar with the click, then ${silent} silent bar${silent === 1 ? "" : "s"}${silent > 4 ? " (4 shown)" : ""} where you keep the pulse yourself, at ${bpm} BPM.`,
      };
    }
    case "countIn": {
      const n = Number(v("looper.trackDefaults.countInBars"));
      return { ...base, rows: [{ clicks: "on" }], bpm: 100, countInBars: n, playBars: 1, caption: `${n} bar${n === 1 ? "" : "s"} of click (shaded) before recording starts, shown at 100 BPM.` };
    }
    case "score": {
      const pct = Number(v("score.tempoPercent"));
      const on = Boolean(v("score.metronome"));
      const bpm = Math.round((100 * pct) / 100);
      return {
        ...base,
        rows: [{ clicks: on ? "on" : "off" }],
        bpm,
        playBars: 2,
        caption: `A score written at 100 BPM plays at ${pct}% = ${bpm} BPM${on ? ", with the click" : "; the click is off (faint pulses only)"}.`,
      };
    }
    case "scale": {
      const bpm = Number(v("practice.scale.defaultBpm"));
      const noteBeats = Number(v("practice.scale.noteBeats"));
      const gate = Number(v("practice.scale.noteGate"));
      const count = Math.max(1, Math.floor(8 / noteBeats));
      const scale = [60, 62, 64, 65, 67, 69, 71, 72];
      return {
        ...base,
        rows: [{ clicks: "on" }],
        bpm,
        playBars: 2,
        notes: Array.from({ length: Math.min(count, 16) }, (_, i) => ({ start: i * noteBeats, length: noteBeats * gate, midi: scale[i % scale.length] })),
        caption: `Scale notes ${noteBeats} beat${noteBeats === 1 ? "" : "s"} long at ${bpm} BPM, each held for ${Math.round(gate * 100)}% of its slot (the gap is a breath).`,
      };
    }
    case "theory": {
      const step = Number(v("practice.theory.melodicStepMs"));
      const keyMs = Number(v("practice.theory.keyPreviewMs"));
      const bpm = 60_000 / step;
      return {
        ...base,
        rows: [{ clicks: "off" }],
        bpm,
        beatsPerBar: 3,
        notes: [60, 64, 67].map((midi, i) => ({ start: i, length: Math.min(3 - i, keyMs / step), midi })),
        caption: `Notes one at a time, ${step} ms apart (C E G). A key you press sounds for ${keyMs} ms (bar length).`,
      };
    }
    default: {
      // Tempo only: groove.bpm, groove.beatLab.bpm.
      const bpm = Number(settingId === "groove.beatLab.bpm" ? v("groove.beatLab.bpm") : v("groove.bpm"));
      return { ...base, rows: [{ clicks: "on" }], bpm, playBars: 1, caption: `${bpm} BPM: a beat every ${Math.round(60_000 / bpm)} ms. The first beat of the bar is accented.` };
    }
  }
}

function planFor(spec: MetroSpec, row: Row): MetroPlan {
  return metronomePlan({ beatsPerBar: spec.beatsPerBar, countInBars: spec.countInBars, playBars: spec.playBars, silentBars: spec.silentBars, clicks: row.clicks });
}

export default function MetronomeExplainer(props: ExplainerProps) {
  const spec = metronomeSpec(props);
  const beatMs = 60_000 / Math.max(1, spec.bpm);
  const plans = spec.rows.map((r) => planFor(spec, r));
  const total = Math.max(1, plans[0]?.totalBeats ?? 1);
  const x = (beat: number) => PAD + (beat / total) * (W - 2 * PAD);
  const H = spec.rows.length * ROW_H + (spec.notes.length ? 16 : 0) + 4;
  const head = useRef<SVGLineElement>(null);
  const pulse = useRef<SVGCircleElement>(null);
  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);

  useExplainerFrame((t) => {
    const beat = (t / beatMs) % total;
    head.current?.setAttribute("x1", String(x(beat)));
    head.current?.setAttribute("x2", String(x(beat)));
    const since = beat - Math.floor(beat);
    pulse.current?.setAttribute("opacity", (1 - Math.min(1, since * 2.5)).toFixed(2));
    pulse.current?.setAttribute("data-accent", Math.floor(beat) % spec.beatsPerBar === 0 ? "true" : "false");
  });

  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    setPlaying(false);
  };
  useEffect(() => () => stopRef.current?.(), []);

  const play = () => {
    if (playing) return stop();
    const row = spec.rows.find((r) => r.current) ?? spec.rows[0];
    const plan = planFor(spec, row);
    const sec = beatMs / 1000;
    const clicks = playClickTrack(plan.ticks.filter((k) => k.audible).map((k) => ({ at: k.beat * sec, kind: k.kind })));
    const notes = spec.notes.length ? playPreview(spec.notes.map((n) => ({ midi: n.midi, start: n.start * sec, duration: n.length * sec }))) : null;
    const seconds = plan.totalBeats * sec + 0.3;
    const timer = setTimeout(stop, seconds * 1000);
    stopRef.current = () => {
      clearTimeout(timer);
      clicks?.stop();
      if (notes) stopPreview();
    };
    setPlaying(true);
  };

  return (
    <div className="explainer-metro">
      <svg viewBox={`0 0 ${W} ${H}`} className="explainer-metro-svg" role="img" aria-label={spec.caption}>
        {spec.rows.map((row, r) => {
          const y = r * ROW_H + 4;
          const plan = plans[r];
          return (
            <g key={r} data-current={row.current || undefined} className="explainer-metro-row">
              {plan.bars.map((b, i) => (
                <rect key={i} className="explainer-metro-bar" data-section={b.section} x={x(b.startBeat)} y={y} width={x(b.startBeat + spec.beatsPerBar) - x(b.startBeat)} height={ROW_H - 10} />
              ))}
              {plan.ticks.map((k, i) => {
                const h = k.kind === "accent" ? ROW_H - 10 : k.kind === "beat" ? (ROW_H - 10) * 0.65 : (ROW_H - 10) * 0.35;
                return <line key={i} className="explainer-metro-tick" data-kind={k.kind} data-audible={k.audible} x1={x(k.beat)} x2={x(k.beat)} y1={y + ROW_H - 10 - h} y2={y + ROW_H - 10} />;
              })}
              {row.label && (
                <text className="explainer-metro-label" x={PAD + 2} y={y + 10}>
                  {row.label}
                </text>
              )}
            </g>
          );
        })}
        {spec.notes.map((n, i) => (
          <rect key={`n${i}`} className="explainer-metro-note" x={x(n.start)} width={Math.max(1, x(n.start + n.length) - x(n.start))} y={spec.rows.length * ROW_H + 2} height={10} rx={2} />
        ))}
        <line ref={head} className="explainer-metro-head" x1={PAD} x2={PAD} y1={0} y2={H} />
        <circle ref={pulse} className="explainer-metro-pulse" cx={W - PAD - 5} cy={9} r={5} opacity={0} />
      </svg>
      <div className="explainer-metro-foot">
        <button type="button" className="btn btn-outline btn-sm" aria-pressed={playing} onClick={play}>
          {playing ? "■ Stop" : "▶ Play"}
        </button>
        <p className="explainer-caption">{spec.caption}</p>
      </div>
    </div>
  );
}
