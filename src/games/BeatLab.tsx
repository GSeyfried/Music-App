// GROOVE · Beat Lab: pick a named beat type, hear it, play it along with the metronome for
// a few bars, get a grade. Every attempt runs to the end and is graded — mistakes never stop
// the game, and a grading problem falls back to a message instead of an error.

import { useEffect, useMemo, useRef, useState } from "react";
import { playDrumHit, scheduleBeatAttempt, type BeatAttemptSchedule } from "../audio/drums";
import { Button, usePress } from "../components/ui/controls";
import { useEnsureInput } from "../components/InputGate";
import { Field, PageHeader, Select } from "../components/ui/primitives";
import { scoreBand, type ScoreBand } from "../lib/scoreBand";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { settingById, type SettingDef } from "../settings/registry";
import { SettingControl } from "../settings/SettingControl";
import { BEAT_TYPES, attemptPattern, beatTypeById, gradeBeat, hitTone, letterFor, type BeatGrade, type BeatType } from "./beatLabLogic";
import { BEAT_KEYBOARD_MAPS } from "./beatEngine";
import type { DrumLane, PlayedHit, RhythmPattern } from "./grooveLogic";
import { useDrumInput } from "./useDrumInput";
import { BeatNotation } from "./BeatNotation";
import { assessRhythm } from "./rhythmAssessment";

type Phase = "ready" | "demo" | "countIn" | "play" | "result";

const BAND_WORD: Record<ScoreBand, string> = { great: "Great", good: "Good", fair: "Fair", work: "Keep working" };

function Setting({ id }: { id: string }) {
  return <SettingControl def={settingById(id) as SettingDef} />;
}

const thresholds = () => ({ a: getAppSetting("groove.beatLab.gradeA"), b: getAppSetting("groove.beatLab.gradeB"), c: getAppSetting("groove.beatLab.gradeC"), d: getAppSetting("groove.beatLab.gradeD") });

export function BeatLab() {
  const ensureInput = useEnsureInput();
  const beatId = useAppSetting("groove.beatLab.beatId");
  const bpm = useAppSetting("groove.beatLab.bpm");
  const bars = useAppSetting("groove.beatLab.bars");
  const showPattern = useAppSetting("groove.beatLab.showPattern");
  const gradeStyle = useAppSetting("groove.beatLab.gradeStyle");
  const inputMode = useAppSetting("groove.inputMode");
  const best = useAppSetting("groove.beatLab.best");
  const recommendationMode = useAppSetting("groove.beatLab.recommendationMode");
  const beat = beatTypeById(beatId);

  const [phase, setPhase] = useState<Phase>("ready");
  const [hits, setHits] = useState(0);
  const [result, setResult] = useState<{ grade: BeatGrade | null; pattern: RhythmPattern; beat: BeatType; bpm: number; newBest: boolean } | null>(null);
  const phaseRef = useRef<Phase>("ready");
  phaseRef.current = phase;
  const schedule = useRef<BeatAttemptSchedule | null>(null);
  const attempt = useRef<{ pattern: RhythmPattern; beat: BeatType; bpm: number; scoreLanes: boolean } | null>(null);
  const played = useRef<PlayedHit[]>([]);
  const timers = useRef<number[]>([]);

  const clear = () => {
    schedule.current?.stop();
    schedule.current = null;
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const record = (lane: DrumLane, atMs: number) => {
    const s = schedule.current;
    if (!s || (phaseRef.current !== "countIn" && phaseRef.current !== "play")) return;
    // Early first hits just before the downbeat still count (within the timing window).
    const rel = atMs - s.playerStartMs;
    if (rel < -getAppSetting("groove.timingToleranceMs")) return;
    played.current = [...played.current, { lane, atMs: rel }];
    setHits(played.current.length);
    if (getAppSetting("groove.inputMode") === "pads") playDrumHit(lane);
  };
  const recordRef = useRef(record);
  recordRef.current = record;
  useDrumInput(() => phaseRef.current === "countIn" || phaseRef.current === "play", (lane, at) => recordRef.current(lane, at));
  const padsOff = !(phase === "countIn" || phase === "play") || inputMode !== "pads";
  const kickPress = usePress(() => recordRef.current("kick", performance.now()), padsOff);
  const snarePress = usePress(() => recordRef.current("snare", performance.now()), padsOff);
  const keys = BEAT_KEYBOARD_MAPS[useAppSetting("groove.keyboardMap")];

  const finish = () => {
    const a = attempt.current;
    clear();
    if (!a) return setPhase("ready");
    let grade: BeatGrade | null = null;
    try {
      grade = gradeBeat(a.pattern, played.current, a.bpm, getAppSetting("groove.timingToleranceMs"), a.scoreLanes, getAppSetting("groove.latencyOffsetMs"), thresholds());
    } catch (error) {
      console.error("[Beat Lab] grading failed", error);
    }
    const bests = getAppSetting("groove.beatLab.best");
    const newBest = !!grade && grade.score.score > (bests[a.beat.id] ?? -1);
    if (grade && newBest) setAppSetting("groove.beatLab.best", { ...bests, [a.beat.id]: grade.score.score });
    setResult({ grade, pattern: a.pattern, beat: a.beat, bpm: a.bpm, newBest });
    setPhase("result");
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  const start = async () => {
    if (getAppSetting("groove.inputMode") === "microphone" && !(await ensureInput())) return;
    clear();
    const chosen = beatTypeById(getAppSetting("groove.beatLab.beatId"));
    const tempo = getAppSetting("groove.beatLab.bpm");
    const pattern = attemptPattern(chosen, Math.max(1, getAppSetting("groove.beatLab.bars")));
    const demo = getAppSetting("groove.beatLab.demo") ? attemptPattern(chosen, 1) : null;
    const s = scheduleBeatAttempt(demo, pattern.beats, chosen.beatsPerBar, tempo, getAppSetting("groove.beatLab.metronome"));
    schedule.current = s;
    attempt.current = { pattern, beat: chosen, bpm: tempo, scoreLanes: getAppSetting("groove.inputMode") !== "microphone" };
    played.current = [];
    setHits(0);
    setResult(null);
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, Math.max(0, ms - performance.now())));
    setPhase(demo ? "demo" : "countIn");
    if (demo) at(s.playerStartMs - (chosen.beatsPerBar * 60_000) / tempo, () => setPhase("countIn"));
    at(s.playerStartMs, () => setPhase("play"));
    // Leave the timing window after the last beat for a late final hit.
    at(s.playerEndMs + getAppSetting("groove.timingToleranceMs"), () => finishRef.current());
  };

  const stop = () => {
    clear();
    setPhase("ready");
  };

  const chooseBeat = (id: string) => {
    setAppSetting("groove.beatLab.beatId", id);
    setAppSetting("groove.beatLab.bpm", beatTypeById(id).bpm);
  };
  const nextBeat = () => {
    const i = BEAT_TYPES.findIndex((b) => b.id === beat.id);
    chooseBeat(BEAT_TYPES[(i + 1) % BEAT_TYPES.length].id);
    setResult(null);
    setPhase("ready");
  };
  const recommendedBeat = () => {
    chooseBeat(assessRhythm(getAppSetting("groove.beatLab.best"), recommendationMode).recommended.id);
    setResult(null);
    setPhase("ready");
  };
  const nudgeTempo = (dir: 1 | -1) => setAppSetting("groove.beatLab.bpm", Math.max(40, Math.min(220, bpm + dir * getAppSetting("groove.beatLab.tempoStep"))));

  const gradeLabel = (score: number) => (gradeStyle === "letters" ? letterFor(score, thresholds()) : BAND_WORD[scoreBand(score)]);
  const options = useMemo(
    () => BEAT_TYPES.map((b) => ({ value: b.id, label: `${b.family} · ${b.name}${best[b.id] !== undefined ? ` — best ${gradeLabel(best[b.id])}` : ""}` })),
    [best, gradeStyle],
  );
  const busy = phase === "demo" || phase === "countIn" || phase === "play";
  const patternVisible = showPattern === "always" || (showPattern === "beforeStart" && !busy);

  return (
    <section className="card groove-echo beat-lab" aria-label="GROOVE · Beat Lab">
      <PageHeader title="GROOVE · Beat Lab" trailing={best[beat.id] !== undefined ? <div className="groove-best num">Best <strong>{gradeLabel(best[beat.id])}</strong></div> : undefined} />
      <p className="hint">Pick a beat type, hear it, then play it with the metronome. Every attempt is graded — keep playing through mistakes.</p>

      <div className="glider-settings">
        <Field label="Beat type" className="glider-course-control">
          <Select value={beat.id} onChange={chooseBeat} options={options} disabled={busy} />
        </Field>
      </div>

      <div className="beat-lab-about">
        <strong>{beat.name}</strong> <span className="hint">· {beat.meter} · suggested {beat.bpm} BPM</span>
        <p>{beat.tip}</p>
      </div>
      {patternVisible ? (
        <>
          <BeatNotation pattern={{ id: beat.id, name: beat.name, beats: beat.beatsPerBar, hits: beat.bar }} bpm={bpm} meter={beat.meter} stepsPerBeat={beat.stepsPerBeat} label={`${beat.name} drum score`} />
          <PatternGrid beat={beat} />
        </>
      ) : <p className="hint">Pattern hidden — {showPattern === "never" ? "learn it from the demo" : "play it from memory"}.</p>}

      <div className={`groove-stage is-${phase === "countIn" ? "remember" : phase === "demo" ? "listen" : phase}`}>
        {phase === "ready" && (
          <div className="groove-message">
            <h3>{bars} bar{bars === 1 ? "" : "s"} at {bpm} BPM</h3>
            <Button size="lg" icon="play" onPress={() => void start()}>Start</Button>
          </div>
        )}
        {busy && (
          <div className="groove-message" aria-live="polite">
            <span className="groove-pulse" aria-hidden="true" />
            <h3>{phase === "demo" ? "Listen" : phase === "countIn" ? "Count-in…" : "Play!"}</h3>
            <p>{phase === "play" ? `${hits} hits · keep going to the end` : phase === "demo" ? "Hear the beat once." : "Start on the next downbeat."}</p>
            <Button variant="ghost" onPress={stop}>Stop</Button>
          </div>
        )}
        {phase === "result" && result && <BeatResult result={result} gradeLabel={gradeLabel} onAgain={() => void start()} onSlower={() => nudgeTempo(-1)} onFaster={() => nudgeTempo(1)} onNext={nextBeat} onRecommended={recommendedBeat} bpm={bpm} />}
      </div>

      <div className="groove-pads" aria-label="Drum pads">
        <button type="button" className="groove-pad is-low" disabled={padsOff} {...kickPress}>
          <span>Kick</span><kbd>{keys.kick.toUpperCase()}</kbd>
        </button>
        <button type="button" className="groove-pad is-high" disabled={padsOff} {...snarePress}>
          <span>Snare</span><kbd>{keys.snare.toUpperCase()}</kbd>
        </button>
      </div>
      {inputMode === "microphone" && <p className="hint groove-mic-note">Microphone mode grades timing only (one drum). If grades always say “late”, set Rhythm latency offset.</p>}

      {!busy && (
        <div className="glider-settings">
          <Setting id="groove.inputMode" />
          <Setting id="groove.beatLab.bpm" />
          <Setting id="groove.beatLab.bars" />
          <Setting id="groove.beatLab.metronome" />
          <Setting id="groove.beatLab.demo" />
          <Setting id="groove.beatLab.showPattern" />
          <Setting id="groove.latencyOffsetMs" />
        </div>
      )}
    </section>
  );
}

/** Static one-bar grid: a column per step, kick and snare rows. No playhead. */
function PatternGrid({ beat }: { beat: BeatType }) {
  const steps = Math.round(beat.beatsPerBar * beat.stepsPerBeat);
  const at = (lane: DrumLane, step: number) => beat.bar.find((h) => h.lane === lane && Math.abs(h.beat * beat.stepsPerBeat - step) < 1e-6);
  const usesSnare = beat.bar.some((h) => h.lane === "snare");
  const usesKick = beat.bar.some((h) => h.lane === "kick");
  const lanes: DrumLane[] = [...(usesSnare ? (["snare"] as const) : []), ...(usesKick ? (["kick"] as const) : [])];
  return (
    <div className="beat-grid-wrap">
      <table className="beat-grid" aria-label={`${beat.name} pattern`}>
        <thead>
          <tr>
            <th scope="col" />
            {Array.from({ length: steps }, (_, step) => (
              <th key={step} scope="col" className={step % beat.stepsPerBeat === 0 ? "is-beat" : undefined}>
                {step % beat.stepsPerBeat === 0 ? (step / beat.stepsPerBeat) + 1 : beat.stepsPerBeat === 2 ? "&" : "·"}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lanes.map((lane) => (
            <tr key={lane}>
              <th scope="row">{lane === "kick" ? "Kick" : "Snare"}</th>
              {Array.from({ length: steps }, (_, step) => {
                const hit = at(lane, step);
                return (
                  <td key={step} className={`${step % beat.stepsPerBeat === 0 ? "is-beat " : ""}${hit ? `is-hit is-${lane}${hit.accent ? " is-accent" : ""}` : ""}`}>
                    {hit ? <span className="sr-only">hit</span> : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BeatResult({
  result,
  gradeLabel,
  onAgain,
  onSlower,
  onFaster,
  onNext,
  onRecommended,
  bpm,
}: {
  result: { grade: BeatGrade | null; pattern: RhythmPattern; beat: BeatType; bpm: number; newBest: boolean };
  gradeLabel: (score: number) => string;
  onAgain: () => void;
  onSlower: () => void;
  onFaster: () => void;
  onNext: () => void;
  onRecommended: () => void;
  bpm: number;
}) {
  const { grade, pattern, beat } = result;
  const greatMs = getAppSetting("groove.beatLab.greatMs");
  return (
    <div className="groove-result beat-result">
      {grade ? (
        <>
          <div className="groove-score num beat-letter" data-band={scoreBand(grade.score.score)} aria-label={`Grade ${gradeLabel(grade.score.score)}, ${grade.score.score} out of 100`}>
            {gradeLabel(grade.score.score)}
          </div>
          <div>
            <h3>{beat.name} · {grade.score.score}/100</h3>
            <p>{grade.score.matched} on the beat · {grade.score.missed} missed · {grade.score.extra} extra</p>
            <p>
              {grade.meanSignedMs === null ? "No matched hits to time." : `Average ${Math.abs(Math.round(grade.meanSignedMs))} ms ${grade.meanSignedMs < 0 ? "early" : "late"}`}
              {grade.spreadMs !== null && ` · steadiness ±${Math.round(grade.spreadMs)} ms`}
              {grade.score.laneAccuracy !== null && ` · right drum ${Math.round(grade.score.laneAccuracy * 100)}%`}
            </p>
            <p className="groove-advance">{grade.advice}</p>
            {result.newBest && <p className="glider-best">New best for {beat.name}!</p>}
          </div>
          <div className="groove-timeline" aria-label="Hit timing">
            <div className="groove-timeline-line" />
            {grade.score.hits.map((hit, i) => {
              const tone = hitTone(hit.errorMs, greatMs);
              return (
                <span
                  key={i}
                  className={`groove-timeline-hit is-${tone === "great" ? "great" : tone === "missed" ? "missed" : "near"} beat-tone-${tone} is-${hit.expected.lane}`}
                  style={{ left: `${(hit.expected.beat / pattern.beats) * 100}%` }}
                  title={hit.errorMs === null ? "Missed" : `${Math.round(hit.errorMs)} ms (${tone})`}
                />
              );
            })}
          </div>
          <p className="hint beat-legend"><span className="beat-tone-great">●</span> on time · <span className="beat-tone-early">●</span> early · <span className="beat-tone-late">●</span> late · <span className="beat-tone-missed">●</span> missed</p>
        </>
      ) : (
        <p>This attempt could not be graded. Try again — nothing was lost.</p>
      )}
      <div className="pl-row">
        <Button size="lg" icon="restart" onPress={onAgain}>Again</Button>
        <Button variant="outline" onPress={onSlower}>Slower</Button>
        <Button variant="outline" onPress={onFaster}>Faster</Button>
        <span className="hint">{bpm} BPM</span>
        <Button variant="ghost" onPress={onNext}>Next beat type</Button>
        <Button variant="ghost" onPress={onRecommended}>Recommended next</Button>
      </div>
    </div>
  );
}
