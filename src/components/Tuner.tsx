// Live tuner: note + octave, a cents arc with a needle, clarity, stability.
// Display rules live in lib/tuner.ts (tested). Rendering is imperative inside
// an animation frame so ~100 pitch frames/s never re-render React.

import { useRef } from "react";
import { useEngineState, useLive } from "../engine/EngineContext";
import { centsToAngle, tunerDisplay, type TunerThresholds } from "../lib/tuner";
import { getAppSetting, resolveAppSetting, useAppSetting } from "../settings/appSettings";
import { setAttr, setText, useFrame } from "../lib/useFrame";
import { LevelMeter } from "./LevelMeter";
import { DIAL_SWEEP as SWEEP, needleTransform, TunerDial } from "./TunerDial";

const thresholds = (): TunerThresholds => ({
  staleMs: getAppSetting("pitch.staleMs"),
  confidentClarity: resolveAppSetting("tuner.minClarity"),
  inTuneCents: getAppSetting("tuner.inTuneCents"),
  closeCents: getAppSetting("tuner.closeCents"),
});

export function Tuner({ size = "large" }: { size?: "large" | "compact" }) {
  const live = useLive();
  const analysis = useEngineState((s) => s.status.analysis);
  const capturing = useEngineState((s) => s.status.capturing);
  const root = useRef<HTMLDivElement>(null);
  const needle = useRef<SVGGElement>(null);
  const name = useRef<HTMLSpanElement>(null);
  const octave = useRef<HTMLSpanElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const cents = useRef<HTMLSpanElement>(null);
  const hz = useRef<HTMLSpanElement>(null);
  const clarityFill = useRef<HTMLDivElement>(null);
  const clarityText = useRef<HTMLSpanElement>(null);
  const stability = useRef<HTMLSpanElement>(null);
  const angle = useRef(0);

  useFrame((now) => {
    const d = tunerDisplay({ analysis, frame: live.lastPitch, ageMs: now - live.pitchAt, thresholds: thresholds() });
    const el = root.current;
    if (!el) return;
    setAttr(el, "data-state", d.kind);
    if (d.kind === "pitched") {
      setAttr(el, "data-accuracy", d.accuracy);
      setAttr(el, "data-confident", String(d.confident));
      setText(name.current, d.name);
      setText(octave.current, String(d.octave));
      setText(status.current, d.confident ? "" : "probably");
      setText(cents.current, `${d.centsText}¢`);
      setText(hz.current, d.hzText);
      setText(stability.current, d.stability);
      const target = centsToAngle(d.cents, SWEEP);
      angle.current += (target - angle.current) * getAppSetting("tuner.needleEasing");
      if (clarityFill.current) clarityFill.current.style.transform = `scaleX(${d.clarity.toFixed(3)})`;
      setText(clarityText.current, `${Math.round(d.clarity * 100)}%`);
    } else {
      setAttr(el, "data-accuracy", "none");
      setAttr(el, "data-confident", "false");
      // Never hold the last note: show why there is no pitch instead.
      setText(name.current, "–");
      setText(octave.current, "");
      setText(status.current, d.kind === "off" ? (capturing ? "Analysis off" : "Start input to tune") : d.label);
      setText(cents.current, "");
      setText(hz.current, "");
      setText(stability.current, "—");
      angle.current = 0;
      const clarity = d.kind === "unpitched" ? d.clarity : 0;
      if (clarityFill.current) clarityFill.current.style.transform = `scaleX(${clarity.toFixed(3)})`;
      setText(clarityText.current, d.kind === "unpitched" && d.reason ? `${Math.round(clarity * 100)}%` : "—");
    }
    setAttr(needle.current, "transform", needleTransform(angle.current));
  });

  const inTuneCents = useAppSetting("tuner.inTuneCents");
  return (
    <div className={`tuner tuner-${size}`} ref={root} data-state="off" aria-live="off">
      <div className="tuner-dial">
        <TunerDial bands={[{ cents: inTuneCents, tone: "good" }]} needleRef={needle} />
        <div className="tuner-readout">
          <div className="tuner-note">
            <span className="note-name" ref={name}>
              –
            </span>
            <span className="note-octave" ref={octave} />
          </div>
          <span className="tuner-status" ref={status} />
          <div className="tuner-sub num">
            <span className="tuner-cents" ref={cents} />
            <span className="tuner-hz" ref={hz} />
          </div>
        </div>
      </div>
      <div className="tuner-stats">
        <div className="stat">
          <span className="stat-label">Clarity</span>
          <div className="mini-bar">
            <div className="mini-bar-fill" ref={clarityFill} />
          </div>
          <span className="stat-value num" ref={clarityText}>
            —
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Stability</span>
          <span className="stat-value" ref={stability}>
            —
          </span>
        </div>
        <LevelMeter compact label="Input level" />
      </div>
    </div>
  );
}
