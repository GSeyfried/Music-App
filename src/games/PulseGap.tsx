// GROOVE · Pulse Gap: one audible count-in bar, then quarter-note taps in silence.
// It deliberately reuses Beat Lab's scheduler, shared drum adapters and grading.
import { useRef, useState } from "react";
import { scheduleBeatAttempt } from "../audio/drums";
import { useEnsureInput } from "../components/InputGate";
import { Button } from "../components/ui/controls";
import { Widget } from "../widgets/WidgetPage";
import { PageHeader } from "../components/ui/primitives";
import { getAppSetting, useAppSetting } from "../settings/appSettings";
import { SettingRow, ToolOptions } from "../components/ui/ToolOptions";
import { recordBestScore, useBestScore } from "../lib/useBestScore";
import { SCORE_KEYS } from "../lib/scoreKeys";
import { scoreBand } from "../lib/scoreBand";
import { attemptPattern, beatTypeById, gradeBeat, type BeatGrade } from "./beatLabLogic";
import { BEAT_KEYBOARD_MAPS } from "./beatEngine";
import type { RhythmPattern } from "./grooveLogic";
import { useBeatRound } from "./useBeatRound";
// Pulse Gap is graded on the shared score bands (scores.band*, lib/scoreBand.ts), not Beat
// Lab's letter thresholds, so changing Beat Lab grades never changes Pulse Gap.
export function PulseGap() {
  const ensureInput = useEnsureInput();
  const bpm = useAppSetting("groove.pulse.bpm");
  const bars = useAppSetting("groove.pulse.silentBars");
  const [best] = useBestScore(SCORE_KEYS.pulseGap);
  const keys = BEAT_KEYBOARD_MAPS[useAppSetting("groove.keyboardMap")];
  const [result, setResult] = useState<{ grade: BeatGrade; pattern: RhythmPattern; newBest: boolean } | null>(null);
  const pattern = useRef<RhythmPattern | null>(null);
  // Every hit counts as a pulse tap (kick).
  const { phase, setPhase, hits: hitCount, played, begin, at, clear, stop, busy, padsOff: padDisabled, kickPress: padPress } = useBeatRound(() => "kick");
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
      null,
    );
    const newBest = grade.score.score > 0 && recordBestScore(SCORE_KEYS.pulseGap, grade.score.score);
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
    begin(active);
    pattern.current = target;
    setResult(null);
    setPhase("countIn");
    at(active.playerStartMs, () => setPhase("play"));
    at(active.playerEndMs + getAppSetting("groove.timingToleranceMs"), () => finishRef.current());
  };
  return (
    <>
      <Widget id="game" className="groove-echo pulse-gap">
        <PageHeader title="GROOVE · Pulse Gap" trailing={best !== null && best > 0 ? <div className="groove-best num">Best <strong>{best}</strong></div> : undefined} />
        <p className="hint">Hear one guide bar, then keep the quarter-note pulse after the click disappears. Any drum or mapped key counts as a tap.</p>
        <div className={`groove-stage is-${phase === "countIn" ? "remember" : phase}`}>
          {phase === "ready" && <div className="groove-message"><h3>{bars} silent bar{bars === 1 ? "" : "s"} at {bpm} BPM</h3><Button size="lg" icon="play" onPress={() => void start()}>Start</Button></div>}
          {busy && (
            <div className="groove-message" aria-live="polite">
              {phase === "countIn" && <span className="groove-pulse" aria-hidden="true" />}
              <h3>{phase === "countIn" ? "Hear the guide" : "Keep the pulse"}</h3>
              <p>{phase === "countIn" ? "Four clicks, then continue without them." : `${hitCount} taps · trust your internal beat`}</p>
              <Button variant="ghost" onPress={stop}>Stop</Button>
            </div>
          )}
          {phase === "result" && result && <PulseResult {...result} onAgain={() => void start()} />}
        </div>
        <div className="groove-pads" aria-label="Pulse pad">
          <button type="button" className="groove-pad is-low" disabled={padDisabled} {...padPress}>
            <span>Tap pulse</span><kbd>{keys.kick.toUpperCase()}</kbd>
          </button>
        </div>
      </Widget>
      {!busy && (
        <Widget id="options" className="game-options">
          <ToolOptions>
            <SettingRow id="groove.inputMode" />
            <SettingRow id="groove.pulse.bpm" />
            <SettingRow id="groove.pulse.silentBars" />
            <SettingRow id="groove.latencyOffsetMs" />
          </ToolOptions>
        </Widget>
      )}
    </>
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
