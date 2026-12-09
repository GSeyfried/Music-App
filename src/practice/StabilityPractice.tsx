// Tuner & range › Steady (REQUESTS_2026-12-09 #15): pitch-stability practice.
// Hold the target in tune for a random time between tuner.steady.minHoldMs and
// maxHoldMs; then it changes. There is no failure: drifting out restarts that
// target's hold. Skip moves on. Targets stay inside the saved voice range.
// Logic is session/steady.ts over the shared steady-note detector; the
// feedback (live average, per-note offset and wobble) is the shared contour
// evaluator (session/steadyStats.ts, D-025), behind tuner.steady.showStats.

import { useEffect, useRef, useState } from "react";
import { Button } from "../components/ui/controls";
import { ToolOptions } from "../components/ui/ToolOptions";
import { useLive } from "../engine/EngineContext";
import { playPreview, stopPreview } from "../audio/instruments";

import { setText, useFrame } from "../lib/useFrame";
import { formatCents, noteLabel } from "../lib/tuner";
import { DEFAULT_EVAL_PARAMS } from "../session/contour";
import { SteadyRecorder, type SteadyNoteStat, type SteadySummary } from "../session/steadyStats";
import { isTypingTarget } from "../lib/shortcuts";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { getAppSetting, resolveAppSetting, useAppSetting } from "../settings/appSettings";
import { skipSteady, startSteady, stepSteady, type SteadyConfig, type SteadyState } from "../session/steady";
import { TargetReadout, useTargetReadout } from "./TargetReadout";
import { useEnsureVoiceInput } from "./useEnsureVoiceInput";

const SKIP_KEY = "n";

function steadyConfig(): SteadyConfig {
  return {
    minClarity: getAppSetting("pitch.minClarity"),
    toleranceCents: resolveAppSetting("tuner.steady.toleranceCents"),
    minHoldMs: getAppSetting("tuner.steady.minHoldMs"),
    maxHoldMs: getAppSetting("tuner.steady.maxHoldMs"),
    low: getAppSetting("voice.rangeLowMidi"),
    high: getAppSetting("voice.rangeHighMidi"),
    maxLeapSemitones: getAppSetting("tuner.steady.maxLeapSemitones"),
  };
}

function newRecorder(): SteadyRecorder {
  return new SteadyRecorder({
    ...DEFAULT_EVAL_PARAMS,
    alignment: "fixed",
    minClarity: getAppSetting("pitch.minClarity"),
    residualSmoothMs: getAppSetting("practice.scoring.residualSmoothMs"),
  });
}

const cents = (c: number) => `${formatCents(c)}¢`;

function noteStatText(n: SteadyNoteStat): string {
  if (n.medianCents === null) return `${noteLabel(n.midi)}: too little clear singing to measure.`;
  return `${noteLabel(n.midi)}: ${cents(n.medianCents)} on average, wobble ±${Math.round(n.spreadCents ?? 0)}¢${n.held ? "" : " (skipped)"}.`;
}

function summaryText(s: SteadySummary): string {
  if (s.notes === 0 || s.typicalCents === null) return "Nothing clear enough to measure yet.";
  return `${s.notes} note${s.notes === 1 ? "" : "s"}: typically ${Math.round(s.typicalCents)}¢ from the target, wobble ±${Math.round(s.typicalSpreadCents ?? 0)}¢.`;
}

const hear = (midi: number) => playPreview([{ midi, start: 0, duration: getAppSetting("preview.noteSeconds") }]);

export function StabilityPractice() {
  const live = useLive();
  const ensureInput = useEnsureVoiceInput();
  const readout = useTargetReadout();
  const state = useRef<SteadyState | null>(null);
  const [counts, setCounts] = useState<{ matched: number; skipped: number } | null>(null);
  const showStats = useAppSetting("tuner.steady.showStats");
  const recorder = useRef<SteadyRecorder | null>(null);
  const lastPitchAt = useRef(0);
  const liveRef = useRef<HTMLSpanElement>(null);
  const [lastNote, setLastNote] = useState<SteadyNoteStat | null>(null);
  const [summary, setSummary] = useState<SteadySummary | null>(null);

  const announce = (s: SteadyState) => {
    setCounts({ matched: s.matched, skipped: s.skipped });
    if (getAppSetting("tuner.steady.playTarget")) hear(s.target);
  };
  const start = async () => {
    if (!(await ensureInput())) return;
    const s = startSteady(steadyConfig(), Math.random);
    state.current = s;
    recorder.current = newRecorder();
    setLastNote(null);
    setSummary(null);
    announce(s);
  };
  const stop = () => {
    const rec = recorder.current;
    if (rec) {
      rec.close(false);
      setSummary(rec.summary());
    }
    recorder.current = null;
    state.current = null;
    setCounts(null);
    stopPreview();
  };
  /** Close the current target in the recorder (held or skipped) and show its numbers. */
  const closeNote = (held: boolean) => {
    const stat = recorder.current?.close(held);
    if (stat) setLastNote(stat);
  };
  useEffect(() => () => stopPreview(), []);

  const skip = () => {
    if (!state.current) return;
    closeNote(false);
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
    const frame = live.lastPitch && now - live.pitchAt <= getAppSetting("pitch.staleMs") ? live.lastPitch : null;
    // Each fresh reading goes to the contour recorder against the current target.
    const rec = recorder.current;
    if (rec && frame && live.pitchAt > lastPitchAt.current) {
      lastPitchAt.current = live.pitchAt;
      const avg = rec.step(live.pitchAt, s.target, frame.midi, frame.clarity);
      setText(liveRef.current, avg === null ? "" : `Averaging ${cents(avg)}`);
    }
    const { state: next, changed } = stepSteady(s, frame, now, cfg, Math.random);
    state.current = next;
    if (changed) {
      closeNote(true);
      announce(next);
    }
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
      {showStats && running && (
        <p className="hint num steady-stats" aria-live="off">
          <span ref={liveRef} />
          {lastNote ? <span>{` · Last: ${noteStatText(lastNote)}`}</span> : null}
        </p>
      )}
      {showStats && !running && summary && (
        <p className="hint num steady-stats" role="status">
          Last session: {summaryText(summary)}
        </p>
      )}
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
        ids={["tuner.steady.minHoldMs", "tuner.steady.maxHoldMs", "tuner.steady.toleranceCents", "tuner.steady.maxLeapSemitones", "tuner.steady.playTarget", "tuner.steady.showStats"]}
      />
    </section>
  );
}
