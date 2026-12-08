import { useCallback, useEffect, useRef, useState } from "react";
import { playBeatPattern, playDrumHit, scheduleEchoRound, type EchoSchedule } from "../audio/drums";
import { Button, usePress } from "../components/ui/controls";
import { useEnsureInput } from "../components/InputGate";
import { Field, PageHeader, Select } from "../components/ui/primitives";
import { useLive } from "../engine/EngineContext";
import { useFrame } from "../lib/useFrame";
import { scoreBand, type ScoreBand } from "../lib/scoreBand";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { GROOVE_MODE_OPTIONS, settingById, type GrooveDifficulty, type GrooveMode, type SettingDef } from "../settings/registry";
import { SettingControl } from "../settings/SettingControl";
import {
  advanceChallenge,
  acceptsAcousticHit,
  choosePattern,
  drumLaneForMidi,
  scoreRhythm,
  scoreRhythmFlexible,
  type DrumLane,
  type PlayedHit,
  type RhythmHit,
  type RhythmPattern,
  type RhythmScore,
} from "./grooveLogic";
import {
  BEAT_CELLS,
  BEAT_KEYBOARD_MAPS,
  beatCourse,
  buildBeatPattern,
  drumLaneForKey,
  timingOnlyPattern,
  type BeatCourse,
} from "./beatEngine";

type EchoPhase = "ready" | "listen" | "remember" | "play" | "result";

const GROOVE_HEADLINE: Record<ScoreBand, string> = {
  great: "Locked in",
  good: "Groove found",
  fair: "Try the shape again",
  work: "Try the shape again",
};

function Setting({ id }: { id: string }) {
  return <SettingControl def={settingById(id) as SettingDef} />;
}

interface Round {
  pattern: RhythmPattern;
  scorePattern: RhythmPattern;
  bpm: number;
  difficulty: GrooveDifficulty;
  scoreLanes: boolean;
  flexible: boolean;
  mode: GrooveMode;
}

export function GrooveEcho() {
  const live = useLive();
  const ensureInput = useEnsureInput();
  const mode = useAppSetting("groove.mode");
  const difficulty = useAppSetting("groove.difficulty");
  const inputMode = useAppSetting("groove.inputMode");
  const practicePattern = useAppSetting("groove.practicePattern");
  const practiceLayer = useAppSetting("groove.practiceLayer");
  const practiceTiming = useAppSetting("groove.practiceTiming");
  const keyboardMap = useAppSetting("groove.keyboardMap");
  const midiLowNote = useAppSetting("groove.midiLowNote");
  const midiHighNote = useAppSetting("groove.midiHighNote");
  const midiHatNote = useAppSetting("groove.midiHatNote");
  const continuous = useAppSetting("groove.continuous");
  const bestScores = useAppSetting("groove.bestScores");
  const [phase, setPhase] = useState<EchoPhase>("ready");
  const [pattern, setPattern] = useState<RhythmPattern | null>(null);
  const [systemSeen, setSystemSeen] = useState<RhythmHit[]>([]);
  const [played, setPlayed] = useState<PlayedHit[]>([]);
  const [result, setResult] = useState<RhythmScore | null>(null);
  const [newBest, setNewBest] = useState(false);
  const [advanceMessage, setAdvanceMessage] = useState<string | null>(null);
  const phaseRef = useRef(phase);
  const modeRef = useRef(mode);
  const playedRef = useRef<PlayedHit[]>([]);
  const schedule = useRef<EchoSchedule | null>(null);
  const preview = useRef<{ stop(): void } | null>(null);
  const round = useRef<Round | null>(null);
  const freeStartMs = useRef(0);
  const timers = useRef<number[]>([]);
  const lastOnsetFrame = useRef<number | null>(null);
  const lastMidiTotal = useRef(0);
  const startEchoRef = useRef<() => void>(() => undefined);
  phaseRef.current = phase;
  modeRef.current = mode;

  const clearRound = useCallback(() => {
    schedule.current?.stop();
    preview.current?.stop();
    preview.current = null;
    schedule.current = null;
    round.current = null;
    for (const timer of timers.current) window.clearTimeout(timer);
    timers.current = [];
  }, []);

  useEffect(() => () => {
    schedule.current?.stop();
    preview.current?.stop();
    for (const timer of timers.current) window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    clearRound();
    playedRef.current = [];
    setPlayed([]);
    setPattern(null);
    setSystemSeen([]);
    setResult(null);
    setPhase("ready");
  }, [clearRound, mode]);

  const recordHit = (lane: DrumLane, atMs = performance.now()) => {
    if (phaseRef.current !== "play") return;
    const origin = modeRef.current === "freePlay" ? freeStartMs.current : schedule.current?.playerStartMs;
    if (origin === undefined) return;
    const hit = { lane, atMs: atMs - origin };
    playedRef.current = [...playedRef.current, hit];
    setPlayed(playedRef.current);
    if (["pads", "keyboard"].includes(getAppSetting("groove.inputMode"))) playDrumHit(lane);
  };
  const recordHitRef = useRef(recordHit);
  recordHitRef.current = recordHit;
  const kickPress = usePress(() => recordHitRef.current("kick"), phase !== "play" || inputMode !== "pads");
  const snarePress = usePress(() => recordHitRef.current("snare"), phase !== "play" || inputMode !== "pads");
  const hatPress = usePress(() => recordHitRef.current("hat"), phase !== "play" || inputMode !== "pads");

  useFrame(() => {
    const selectedInput = getAppSetting("groove.inputMode");
    const onset = live.onsets.last();
    if (onset && onset.frame !== lastOnsetFrame.current) {
      lastOnsetFrame.current = onset.frame;
      if (phaseRef.current === "play" && selectedInput === "microphone" && acceptsAcousticHit(
        onset.levelDb,
        onset.riseDb,
        getAppSetting("groove.micMinLevelDb"),
        getAppSetting("groove.micMinRiseDb"),
      )) recordHitRef.current("kick");
    }
    if (live.midiTotal !== lastMidiTotal.current) {
      const count = Math.max(0, live.midiTotal - lastMidiTotal.current);
      lastMidiTotal.current = live.midiTotal;
      if (phaseRef.current === "play" && selectedInput === "midi") {
        for (const event of live.midi.toArray().slice(-count)) {
          if (event.kind !== "noteOn" || event.velocity <= 0) continue;
          const lane = drumLaneForMidi(
            event.note,
            getAppSetting("groove.midiLowNote"),
            getAppSetting("groove.midiHighNote"),
            getAppSetting("groove.midiHatNote"),
          );
          if (lane) recordHitRef.current(lane);
        }
      }
    }
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || inputMode !== "keyboard" || phaseRef.current !== "play") return;
      const lane = drumLaneForKey(event.key, getAppSetting("groove.keyboardMap"));
      if (lane) recordHitRef.current(lane);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inputMode]);

  const finish = () => {
    const current = round.current;
    if (!current) return;
    const scorer = current.flexible ? scoreRhythmFlexible : scoreRhythm;
    const scored = scorer(current.scorePattern, playedRef.current, current.bpm, getAppSetting("groove.timingToleranceMs"), current.scoreLanes);
    setResult(scored);
    setPhase("result");
    const bests = getAppSetting("groove.bestScores");
    const beat = current.mode === "echo" && scored.score > bests[current.difficulty];
    setNewBest(beat);
    if (beat) setAppSetting("groove.bestScores", { ...bests, [current.difficulty]: scored.score });
    if (current.mode !== "echo") {
      setAdvanceMessage(current.flexible ? "Phrase fitted to your tempo — keep the subdivisions even." : `Compared with the ${current.bpm} BPM pulse.`);
      return;
    }
    const next = advanceChallenge(
      current.difficulty,
      current.bpm,
      scored.score,
      getAppSetting("groove.autoAdvance"),
      getAppSetting("groove.failureThreshold"),
      getAppSetting("groove.successThreshold"),
    );
    if (next.advanced) {
      setAppSetting("groove.difficulty", next.difficulty);
      setAppSetting("groove.bpm", next.bpm);
    }
    const level = `${next.difficulty[0].toUpperCase()}${next.difficulty.slice(1)} at ${next.bpm} BPM`;
    setAdvanceMessage(
      next.change === "harder"
        ? `Strong round — harder next: ${level}`
        : next.change === "easier"
          ? `Reset and recover — easier next: ${level}`
          : `Steady round — staying at ${level}`,
    );
    if (getAppSetting("groove.continuous")) {
      timers.current.push(window.setTimeout(() => startEchoRef.current(), getAppSetting("groove.nextRoundDelayMs")));
    }
  };

  const startEcho = () => {
    clearRound();
    const roundDifficulty = getAppSetting("groove.difficulty");
    const roundBpm = getAppSetting("groove.bpm");
    const selectedMode = getAppSetting("groove.mode");
    const roundPattern = selectedMode === "practice"
      ? buildBeatPattern(getAppSetting("groove.practicePattern"), getAppSetting("groove.practiceLayer"))
      : choosePattern(roundDifficulty, Math.random());
    const scoreLanes = getAppSetting("groove.inputMode") !== "microphone";
    const scorePattern = scoreLanes ? roundPattern : timingOnlyPattern(roundPattern);
    const flexible = selectedMode === "echo" || (selectedMode === "practice" && getAppSetting("groove.practiceTiming") === "ownTempo");
    const roundSchedule = scheduleEchoRound(roundPattern, roundBpm, { playerClick: selectedMode === "practice" && !flexible });
    const beatMs = 60_000 / roundBpm;
    schedule.current = roundSchedule;
    round.current = { pattern: roundPattern, scorePattern, bpm: roundBpm, difficulty: roundDifficulty, scoreLanes, flexible, mode: selectedMode };
    playedRef.current = [];
    setPlayed([]);
    setPattern(roundPattern);
    setSystemSeen([]);
    setResult(null);
    setNewBest(false);
    setAdvanceMessage(null);
    setPhase("listen");
    for (const event of roundPattern.hits) {
      const delay = roundSchedule.patternStartMs + event.beat * beatMs - performance.now();
      timers.current.push(window.setTimeout(() => setSystemSeen((seen) => [...seen, event]), Math.max(0, delay)));
    }
    const afterPattern = roundSchedule.patternStartMs + roundPattern.beats * beatMs - performance.now();
    timers.current.push(window.setTimeout(() => setPhase("remember"), Math.max(0, afterPattern)));
    timers.current.push(window.setTimeout(() => setPhase("play"), Math.max(0, roundSchedule.playerStartMs - performance.now())));
  };
  startEchoRef.current = startEcho;

  const startFree = () => {
    clearRound();
    playedRef.current = [];
    freeStartMs.current = performance.now();
    setPlayed([]);
    setSystemSeen([]);
    setResult(null);
    setPattern(null);
    setPhase("play");
  };

  // Acoustic drums need the microphone: the Start button starts input first.
  const start = async () => {
    if (getAppSetting("groove.inputMode") === "microphone" && !(await ensureInput())) return;
    (modeRef.current === "freePlay" ? startFree : startEcho)();
  };
  const best = bestScores[difficulty];
  const phaseTitle = phase === "listen" ? "Listen" : phase === "remember" ? (mode === "practice" ? "Count in — say the words" : "Count in — remember it") : phase === "play" ? "Your turn" : null;
  const title = mode === "practice" ? "GROOVE · Beat Practice" : mode === "echo" ? "GROOVE · Echo" : "GROOVE · Free drums";
  const selectedCourse = beatCourse(practicePattern);
  const keys = BEAT_KEYBOARD_MAPS[keyboardMap];

  const hearPractice = () => {
    preview.current?.stop();
    preview.current = playBeatPattern(buildBeatPattern(practicePattern, practiceLayer), getAppSetting("groove.bpm"));
  };

  return (
    <section className="card groove-echo" aria-label={title}>
      <PageHeader title={title} trailing={mode === "echo" ? <div className="groove-best num">Best <strong>{best}</strong></div> : undefined} />
      <p className="hint">
        {mode === "practice"
          ? "Say the fruit words evenly, hear the beat, then play it on drums, keys, MIDI, microphone, or touch."
          : mode === "echo"
          ? "Hear a phrase, then answer at any speed. Strong rounds get harder, failed rounds get easier, and steady rounds stay put."
          : "Play freely and see every accepted kick, snare, and hi-hat input."}
      </p>

      {mode === "practice" && <MnemonicCourse course={selectedCourse} />}

      <div className={`groove-stage is-${phase}`}>
        {phase === "ready" && (
          <div className="groove-message">
            <h3>{mode === "practice" ? selectedCourse.title : mode === "echo" ? "Listen. Remember. Answer." : "Visual drum input"}</h3>
            <p>
              {mode === "practice"
                ? `${selectedCourse.description} Hear it once, count in, then play.`
                : mode === "echo"
                  ? "Your answer begins with its first hit. Take it as slowly as you need, then press Done."
                  : "Use touch pads, mapped computer keys, a microphone, or external MIDI drums."}
            </p>
            {mode === "practice" && <Button variant="ghost" icon="play" onPress={hearPractice}>Hear phrase</Button>}
            <Button size="lg" icon="play" onPress={() => void start()}>{mode === "practice" ? "Start practice" : mode === "echo" ? "Start echo" : "Start free drums"}</Button>
          </div>
        )}
        {phaseTitle && (
          <div className="groove-message" aria-live="polite">
            <span className="groove-pulse" aria-hidden="true" />
            <h3>{mode === "freePlay" ? "Free drums" : phaseTitle}</h3>
            <p>
              {mode === "freePlay"
                ? `${played.length} accepted hits`
                : phase === "listen"
                  ? "Watch and hear the system's accepted beats."
                  : phase === "remember"
                    ? mode === "practice" ? "Speak each word with the count. Your turn follows four clicks." : "Keep the pattern in memory. Your turn follows four clicks."
                    : `${played.length} hits played · ${mode === "practice" && practiceTiming === "pulse" ? `follow ${getAppSetting("groove.bpm")} BPM` : "answer at your own tempo"}`}
            </p>
            {phase === "play" && mode !== "freePlay" && <Button size="lg" onPress={finish}>{mode === "practice" ? "Finish practice" : "Done answering"}</Button>}
            {phase === "play" && mode === "freePlay" && <Button variant="ghost" onPress={() => setPhase("ready")}>Stop</Button>}
          </div>
        )}
        {phase === "result" && result && pattern && (
          <div className="groove-result">
            <div className="groove-score num" data-band={scoreBand(result.score)}>{result.score}</div>
            <div>
              <h3>{GROOVE_HEADLINE[scoreBand(result.score)]}</h3>
              <p>{pattern.name} · {result.matched} matched · {result.missed} missed · {result.extra} extra</p>
              <p>
                {result.meanAbsErrorMs === null ? "No matched timing yet" : `Mean proportional timing error ${Math.round(result.meanAbsErrorMs)} ms`}
                {` · answered near ${Math.round(result.responseBpm)} BPM`}
                {result.laneAccuracy === null ? " · microphone timing mode" : ` · drum choice ${Math.round(result.laneAccuracy * 100)}%`}
              </p>
              {newBest && mode === "echo" && <p className="glider-best">New {round.current?.difficulty ?? difficulty} best!</p>}
              {advanceMessage && <p className="groove-advance">{advanceMessage}</p>}
            </div>
            <ResultTimeline pattern={pattern} result={result} />
            <Button size="lg" icon="restart" onPress={() => void start()}>{mode === "practice" ? "Practice again" : continuous ? "Next now" : "New phrase"}</Button>
          </div>
        )}
      </div>

      <BeatInputs system={systemSeen} player={played} showSystem={mode !== "freePlay"} />

      <div className="groove-pads" aria-label="Drum pads">
        <button type="button" className="groove-pad is-kick" disabled={phase !== "play" || inputMode !== "pads"} {...kickPress}>
          <span>Kick</span>{inputMode === "keyboard" && <kbd>{keys.kick.toUpperCase()}</kbd>}
        </button>
        <button type="button" className="groove-pad is-snare" disabled={phase !== "play" || inputMode !== "pads"} {...snarePress}>
          <span>Snare</span>{inputMode === "keyboard" && <kbd>{keys.snare.toUpperCase()}</kbd>}
        </button>
        <button type="button" className="groove-pad is-hat" disabled={phase !== "play" || inputMode !== "pads"} {...hatPress}>
          <span>Hi-hat</span>{inputMode === "keyboard" && <kbd>{keys.hat.toUpperCase()}</kbd>}
        </button>
      </div>
      {inputMode === "keyboard" && <p className="hint groove-mic-note">Computer keyboard: {keys.kick.toUpperCase()} kick · {keys.snare.toUpperCase()} snare · {keys.hat.toUpperCase()} hi-hat.</p>}
      {inputMode === "microphone" && <p className="hint groove-mic-note">Acoustic mode accepts attacks above both noise thresholds. It scores one combined timing line, not individual drum parts.</p>}
      {inputMode === "midi" && <p className="hint groove-mic-note">External drums: note {midiLowNote} kick · {midiHighNote} snare · {midiHatNote} hi-hat. Open the device in Settings › MIDI input.</p>}

      {(phase === "ready" || phase === "result") && (
        <div className="glider-settings">
          <Field label="GROOVE mode" className="glider-course-control">
            <Select<GrooveMode> value={mode} onChange={(value) => setAppSetting("groove.mode", value)} options={GROOVE_MODE_OPTIONS} />
          </Field>
          {mode === "practice" && <Setting id="groove.practicePattern" />}
          {mode === "practice" && <Setting id="groove.practiceLayer" />}
          {mode === "practice" && <Setting id="groove.practiceTiming" />}
          {mode === "echo" && <Setting id="groove.difficulty" />}
          <Setting id="groove.inputMode" />
          {mode !== "freePlay" && <Setting id="groove.bpm" />}
          {mode === "echo" && <Setting id="groove.autoAdvance" />}
          {mode === "echo" && <Setting id="groove.continuous" />}
          {mode !== "freePlay" && <Setting id="groove.timingToleranceMs" />}
          {inputMode === "keyboard" && <Setting id="groove.keyboardMap" />}
          {inputMode === "microphone" && <Setting id="groove.micMinLevelDb" />}
          {inputMode === "microphone" && <Setting id="groove.micMinRiseDb" />}
          {inputMode === "midi" && <Setting id="groove.midiLowNote" />}
          {inputMode === "midi" && <Setting id="groove.midiHighNote" />}
          {inputMode === "midi" && <Setting id="groove.midiHatNote" />}
        </div>
      )}
    </section>
  );
}

function MnemonicCourse({ course }: { course: BeatCourse }) {
  return (
    <div className="groove-words" aria-label={`Rhythm words: ${course.cells.map((id) => BEAT_CELLS[id].word).join(", ")}`}>
      {course.cells.map((cellId, index) => {
        const cell = BEAT_CELLS[cellId];
        return (
          <div key={`${cellId}-${index}`} className={`groove-word is-${cellId}`}>
            <strong>{cell.word}</strong>
            <span>{cell.syllables.map((syllable, syllableIndex) => <i key={`${syllable}-${syllableIndex}`}>{syllable}</i>)}</span>
          </div>
        );
      })}
    </div>
  );
}

function BeatInputs({ system, player, showSystem }: { system: RhythmHit[]; player: PlayedHit[]; showSystem: boolean }) {
  return (
    <div className="groove-input-visuals" aria-label="Accepted drum beat inputs">
      {showSystem && <BeatTrail label="System" hits={system.map((hit) => hit.lane)} />}
      <BeatTrail label="You" hits={player.map((hit) => hit.lane)} />
    </div>
  );
}

function BeatTrail({ label, hits }: { label: string; hits: DrumLane[] }) {
  return (
    <div className="groove-beat-trail">
      <strong>{label}</strong>
      <div className="groove-beat-events">
        {hits.length === 0 ? <span className="groove-no-beats">No accepted beats yet</span> : hits.map((lane, index) => (
          <span key={`${index}-${lane}`} className={`groove-beat-dot is-${lane}`} title={`${index + 1}: ${lane}`}><span className="sr-only">{lane}</span></span>
        ))}
      </div>
    </div>
  );
}

function ResultTimeline({ pattern, result }: { pattern: RhythmPattern; result: RhythmScore }) {
  return (
    <div className="groove-timeline" aria-label="Played rhythm result">
      <div className="groove-timeline-line" />
      {result.hits.map((hit, index) => {
        const left = (hit.expected.beat / pattern.beats) * 100;
        const tone = hit.played === null ? "missed" : Math.abs(hit.errorMs ?? 0) <= 45 ? "great" : "near";
        return <span key={`${hit.expected.beat}-${index}`} className={`groove-timeline-hit is-${tone} is-${hit.expected.lane}`} style={{ left: `${left}%` }} title={hit.errorMs === null ? "Missed" : `${Math.round(hit.errorMs)} ms`} />;
      })}
    </div>
  );
}
