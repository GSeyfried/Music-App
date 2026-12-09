// Tuner & range › Steady (REQUESTS_2026-12-09 #15): pitch-stability practice.
// Hold the target in tune for a random time between tuner.steady.minHoldMs and
// maxHoldMs; then it changes. There is no failure: drifting out restarts that
// target's hold. Skip moves on. Targets stay inside the saved voice range.
// Logic is session/steady.ts over the shared steady-note detector.

import { useEffect, useRef, useState } from "react";
import { Button } from "../components/ui/controls";
import { ToolOptions } from "../components/ui/ToolOptions";
import { useLive } from "../engine/EngineContext";
import { playPreview, stopPreview } from "../audio/instruments";
import { STALE_MS } from "../lib/tuner";
import { useFrame } from "../lib/useFrame";
import { isTypingTarget } from "../lib/shortcuts";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { getAppSetting } from "../settings/appSettings";
import { skipSteady, startSteady, stepSteady, type SteadyConfig, type SteadyState } from "../session/steady";
import { TargetReadout, useTargetReadout } from "./TargetReadout";
import { useEnsureVoiceInput } from "./useEnsureVoiceInput";

const SKIP_KEY = "n";

function steadyConfig(): SteadyConfig {
  return {
    minClarity: getAppSetting("practice.startNote.minClarity"),
    toleranceCents: getAppSetting("tuner.steady.toleranceCents"),
    minHoldMs: getAppSetting("tuner.steady.minHoldMs"),
    maxHoldMs: getAppSetting("tuner.steady.maxHoldMs"),
    low: getAppSetting("voice.rangeLowMidi"),
    high: getAppSetting("voice.rangeHighMidi"),
    maxLeapSemitones: getAppSetting("tuner.steady.maxLeapSemitones"),
  };
}

const hear = (midi: number) => playPreview([{ midi, start: 0, duration: getAppSetting("preview.noteSeconds") }]);

export function StabilityPractice() {
  const live = useLive();
  const ensureInput = useEnsureVoiceInput();
  const readout = useTargetReadout();
  const state = useRef<SteadyState | null>(null);
  const [counts, setCounts] = useState<{ matched: number; skipped: number } | null>(null);

  const announce = (s: SteadyState) => {
    setCounts({ matched: s.matched, skipped: s.skipped });
    if (getAppSetting("tuner.steady.playTarget")) hear(s.target);
  };
  const start = async () => {
    if (!(await ensureInput())) return;
    const s = startSteady(steadyConfig(), Math.random);
    state.current = s;
    announce(s);
  };
  const stop = () => {
    state.current = null;
    setCounts(null);
    stopPreview();
  };
  useEffect(() => () => stopPreview(), []);

  const skip = () => {
    if (!state.current) return;
    state.current = skipSteady(state.current, steadyConfig(), Math.random);
    announce(state.current);
  };
  const skipRef = useRef(skip);
  skipRef.current = skip;

  usePageShortcuts("Steady", [{ keys: [SKIP_KEY.toUpperCase()], label: "Skip to a new target" }]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (e.key.toLowerCase() === SKIP_KEY) skipRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useFrame((now) => {
    const s = state.current;
    if (!s) return;
    const cfg = steadyConfig();
    const frame = live.lastPitch && now - live.pitchAt <= STALE_MS ? live.lastPitch : null;
    const { state: next, changed } = stepSteady(s, frame, now, cfg, Math.random);
    state.current = next;
    if (changed) announce(next);
    const left = Math.max(0, (next.requiredMs * (1 - next.hold.progress)) / 1000);
    readout.paint(next.target, next.hold, frame && frame.midi !== null && frame.clarity >= cfg.minClarity ? frame.midi : null, `Hold it… ${left.toFixed(1)} s`);
  });

  const running = counts !== null;
  return (
    <section className="card steady-practice" aria-label="Steady practice">
      <div className="rf-head">
        <h2 className="card-title">Steady</h2>
        {running && (
          <span className="hint num" role="status">
            {counts.matched} held{counts.skipped ? ` · ${counts.skipped} skipped` : ""}
          </span>
        )}
      </div>
      <p className="hint">
        Sing the target and keep it in tune. After a random hold it changes to a new note in your range. Nothing fails; drifting out just restarts the hold.
      </p>
      {running && <TargetReadout refs={readout.refs} />}
      <div className="rf-actions">
        {running ? (
          <>
            <Button variant="outline" icon="play" onPress={() => state.current && hear(state.current.target)}>
              Hear target
            </Button>
            <Button variant="ghost" onPress={skip}>
              Skip
            </Button>
            <Button variant="ghost" onPress={stop}>
              Stop
            </Button>
          </>
        ) : (
          <Button variant="solid" icon="mic" onPress={() => void start()}>
            Start
          </Button>
        )}
      </div>
      <ToolOptions
        label="Steady options"
        ids={["tuner.steady.minHoldMs", "tuner.steady.maxHoldMs", "tuner.steady.toleranceCents", "tuner.steady.maxLeapSemitones", "tuner.steady.playTarget"]}
      />
    </section>
  );
}
