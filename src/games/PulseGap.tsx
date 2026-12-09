// GROOVE · Pulse Gap: one audible count-in bar, then quarter-note taps in silence.
// It deliberately reuses Beat Lab's scheduler, shared drum adapters and grading.

import { useEffect, useRef, useState } from "react";
import { playDrumHit, scheduleBeatAttempt, type BeatAttemptSchedule } from "../audio/drums";
import { useEnsureInput } from "../components/InputGate";
import { Button, usePress } from "../components/ui/controls";
import { PageHeader } from "../components/ui/primitives";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { settingById, type SettingDef } from "../settings/registry";
import { SettingControl } from "../settings/SettingControl";
import { scoreBand } from "../lib/scoreBand";
import { attemptPattern, beatTypeById, gradeBeat, type BeatGrade } from "./beatLabLogic";
import { BEAT_KEYBOARD_MAPS } from "./beatEngine";
import type { DrumLane, PlayedHit, RhythmPattern } from "./grooveLogic";
import { useDrumInput } from "./useDrumInput";

type Phase = "ready" | "countIn" | "play" | "result";

const thresholds = () => ({
  a: getAppSetting("groove.beatLab.gradeA"),
  b: getAppSetting("groove.beatLab.gradeB"),
  c: getAppSetting("groove.beatLab.gradeC"),
  d: getAppSetting("groove.beatLab.gradeD"),
});

function Setting({ id }: { id: string }) {
  return <SettingControl def={settingById(id) as SettingDef} />;
}

export function PulseGap() {
  const ensureInput = useEnsureInput();
  const bpm = useAppSetting("groove.pulse.bpm");
  const bars = useAppSetting("groove.pulse.silentBars");
  const best = useAppSetting("groove.pulse.best");
  const inputMode = useAppSetting("groove.inputMode");
  const keys = BEAT_KEYBOARD_MAPS[useAppSetting("groove.keyboardMap")];
  const [phase, setPhase] = useState<Phase>("ready");
  const [hitCount, setHitCount] = useState(0);
  const [result, setResult] = useState<{ grade: BeatGrade; pattern: RhythmPattern; newBest: boolean } | null>(null);
  const phaseRef = useRef<Phase>("ready");
  phaseRef.current = phase;
  const schedule = useRef<BeatAttemptSchedule | null>(null);
  const pattern = useRef<RhythmPattern | null>(null);
  const played = useRef<PlayedHit[]>([]);
  const timers = useRef<number[]>([]);

  const clear = () => {
    schedule.current?.stop();
    schedule.current = null;
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const record = (_lane: DrumLane, atMs: number) => {
    const active = schedule.current;
    if (!active || (phaseRef.current !== "countIn" && phaseRef.current !== "play")) return;
    const relative = atMs - active.playerStartMs;
    if (relative < -getAppSetting("groove.timingToleranceMs")) return;
    played.current = [...played.current, { lane: "kick", atMs: relative }];
    setHitCount(played.current.length);
    if (getAppSetting("groove.inputMode") === "pads") playDrumHit("kick");
  };
  const recordRef = useRef(record);
  recordRef.current = record;
  useDrumInput(() => phaseRef.current === "countIn" || phaseRef.current === "play", (lane, atMs) => recordRef.current(lane, atMs));
  const padDisabled = inputMode !== "pads" || (phase !== "countIn" && phase !== "play");
  const padPress = usePress(() => recordRef.current("kick", performance.now()), padDisabled);

  const finish = () => {
    const target = pattern.current;
    clear();
    if (!target) return setPhase("ready");
    const grade = gradeBeat(
      target,
      played.current,
      getAppSetting("groove.pulse.bpm"),
      getAppSetting("groove.timingToleranceMs"),
      false,
      getAppSetting("groove.latencyOffsetMs"),
      thresholds(),
    );
    const newBest = grade.score.score > getAppSetting("groove.pulse.best");
    if (newBest) setAppSetting("groove.pulse.best", grade.score.score);
    setResult({ grade, pattern: target, newBest });
    setPhase("result");
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  const start = async () => {
    if (getAppSetting("groove.inputMode") === "microphone" && !(await ensureInput())) return;
    clear();
    const tempo = getAppSetting("groove.pulse.bpm");
    const silentBars = Math.max(1, getAppSetting("groove.pulse.silentBars"));
    const target = attemptPattern(beatTypeById("pulse"), silentBars);
    const active = scheduleBeatAttempt(null, target.beats, 4, tempo, "countIn");
    schedule.current = active;
    pattern.current = target;
    played.current = [];
    setHitCount(0);
    setResult(null);
    setPhase("countIn");
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, Math.max(0, ms - performance.now())));
    at(active.playerStartMs, () => setPhase("play"));
    at(active.playerEndMs + getAppSetting("groove.timingToleranceMs"), () => finishRef.current());
  };

  const busy = phase === "countIn" || phase === "play";
  return (
    <section className="card groove-echo pulse-gap" aria-label="GROOVE · Pulse Gap">
      <PageHeader title="GROOVE · Pulse Gap" trailing={best > 0 ? <div className="groove-best num">Best <strong>{best}</strong></div> : undefined} />
      <p className="hint">Hear one guide bar, then keep the quarter-note pulse after the click disappears. Any drum or mapped key counts as a tap.</p>
      <div className={`groove-stage is-${phase === "countIn" ? "remember" : phase}`}>
        {phase === "ready" && <div className="groove-message"><h3>{bars} silent bar{bars === 1 ? "" : "s"} at {bpm} BPM</h3><Button size="lg" icon="play" onPress={() => void start()}>Start</Button></div>}
        {busy && (
          <div className="groove-message" aria-live="polite">
            {phase === "countIn" && <span className="groove-pulse" aria-hidden="true" />}
            <h3>{phase === "countIn" ? "Hear the guide" : "Keep the pulse"}</h3>
            <p>{phase === "countIn" ? "Four clicks, then continue without them." : `${hitCount} taps · trust your internal beat`}</p>
            <Button variant="ghost" onPress={() => { clear(); setPhase("ready"); }}>Stop</Button>
          </div>
        )}
        {phase === "result" && result && <PulseResult {...result} onAgain={() => void start()} />}
      </div>
      <div className="groove-pads" aria-label="Pulse pad">
        <button type="button" className="groove-pad is-low" disabled={padDisabled} {...padPress}>
          <span>Tap pulse</span><kbd>{keys.kick.toUpperCase()}</kbd>
        </button>
      </div>
      {!busy && (
        <div className="glider-settings">
          <Setting id="groove.inputMode" />
          <Setting id="groove.pulse.bpm" />
          <Setting id="groove.pulse.silentBars" />
          <Setting id="groove.latencyOffsetMs" />
        </div>
      )}
    </section>
  );
}

function PulseResult({ grade, newBest, onAgain }: { grade: BeatGrade; pattern: RhythmPattern; newBest: boolean; onAgain: () => void }) {
  const drift = grade.meanSignedMs === null ? "No matched taps" : `${Math.abs(Math.round(grade.meanSignedMs))} ms ${grade.meanSignedMs < 0 ? "fast" : "slow"} on average`;
  return (
    <div className="groove-result beat-result">
      <div className="groove-score num beat-letter" data-band={scoreBand(grade.score.score)}>{grade.score.score}</div>
      <div>
        <h3>{drift}</h3>
        <p>{grade.score.matched} on pulse · {grade.score.missed} missed · {grade.score.extra} extra</p>
        <p>{grade.spreadMs === null ? "Tap more than once to measure steadiness." : `Steadiness ±${Math.round(grade.spreadMs)} ms`}</p>
        <p className="groove-advance">{grade.advice}</p>
        {newBest && <p className="glider-best">New internal-pulse best!</p>}
      </div>
      <Button size="lg" icon="restart" onPress={onAgain}>Again</Button>
    </div>
  );
}
