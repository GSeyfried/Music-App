// Play along (was Sheet music): the score is primary; a compact toolbar starts
// following (microphone or MIDI, Follow or Wait), plays the part, loops
// selected measures; one feedback line while playing; results and history
// below, details collapsed.

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, HelpTip, Segmented, Stepper } from "../components/ui/controls";
import { Field, PageHeader, Select } from "../components/ui/primitives";
import { InputGate, useEnsureInput } from "../components/InputGate";
import { useEngineState, useLive } from "../engine/EngineContext";
import { useFrame } from "../lib/useFrame";
import { playPreview } from "../audio/instruments";
import { scoreBand } from "../lib/scoreBand";
import { setAppSetting, useAppSetting, useResolvedSetting } from "../settings/appSettings";
import { settingById, type AppSettingId } from "../settings/registry";
import { useScore, useScoreStore } from "./ScoreContext";
import { useNavStore } from "../nav/NavContext";
import { ScoreView } from "./ScoreView";
import { PianoKeyboard } from "./PianoKeyboard";
import { FallingView, HotkeyOptions, useHotkeyNotes, useLearn, usePlayAlongHotkeys } from "./PlayAlong";
import { loopDone, stepLoopMark, type HotkeyAction, type LoopMark } from "./hotkeys";
import { resolveRange } from "../instruments-ui/keyboardGeometry";
import { PageMenu, PageSettingsButton, Widget } from "../widgets/WidgetPage";
import { FALLING_SETTINGS, SCORE_KEYBOARD_SETTINGS, SHEET_VIEW_SETTINGS } from "../widgets/pageWidgets";
import {
  chordLabel,
  duration,
  limitationText,
  liveNoteMarks,
  measureLabel,
  pct,
  pitchLabel,
  rangeLabel,
  resultNoteMarks,
  signed,
  soundingKeyFifths,
  verdictText,
  weakestMeasures,
} from "./text";
import type { SessionRecord, Summary } from "./types";

const settingHelp = (id: AppSettingId) => settingById(id)?.description;

/** Detected pitch, written straight to the DOM every frame (no React renders). */
function PitchReadout({ keyFifths }: { keyFifths?: number }) {
  const live = useLive();
  const el = useRef<HTMLSpanElement>(null);
  useFrame(() => {
    const f = live.lastPitch;
    const text = f && f.midi !== null && f.midi !== undefined ? `${pitchLabel(f.midi, { keyFifths })} ${signed(((f.midi - Math.round(f.midi)) * 100), "¢")}` : "—";
    if (el.current && el.current.textContent !== text) el.current.textContent = text;
  });
  return (
    <span className="score-pitch" aria-label="Detected pitch">
      Hearing <span ref={el}>—</span>
    </span>
  );
}

function FeedbackLine() {
  const status = useScore((s) => s.status);
  const lastPlayed = useScore((s) => s.lastPlayed);
  const expected = useScore((s) => s.expected);
  const cursor = useScore((s) => s.cursor);
  const confidence = useScore((s) => s.confidence);
  const wrongTries = useScore((s) => s.wrongTries);
  const pass = useScore((s) => s.pass);
  const passes = useScore((s) => s.passesCompleted);
  const score = useScore((s) => s.score);
  const partId = useScore((s) => s.selection.partId);
  if (!status?.active) return null;
  const next = cursor !== null && expected ? expected[cursor] : null;
  // Spell in the key where the player is (sounding key: transposition applied).
  const keyFifths = soundingKeyFifths(score, next?.measure ?? 0, partId);
  const verdict = verdictText(lastPlayed, expected, keyFifths);
  const wait = status.mode === "wait";
  return (
    <div className="score-feedback" role="status" aria-live="polite">
      {status.listen === "microphone" && <PitchReadout keyFifths={keyFifths} />}
      <span className="score-verdict" data-live={lastPlayed?.live ?? "none"}>
        {verdict ?? (status.hearing ? "Listening… start playing." : "Waiting for the microphone…")}
      </span>
      {wait && next && (
        <span className="hint">
          Play {chordLabel(next.pitches, keyFifths)} (m. {measureLabel(score, next.measure)}){wrongTries > 0 ? ` · ${wrongTries} wrong ${wrongTries === 1 ? "try" : "tries"}` : ""}
        </span>
      )}
      {!wait && confidence < 0.4 && <span className="hint">Not sure where you are — keep playing.</span>}
      {next === null && cursor !== null && expected && cursor >= expected.length && <span className="hint">End reached.</span>}
      {(pass > 0 || passes > 0) && <span className="hint">Pass {pass + 1}</span>}
    </div>
  );
}

function Num({ label, value, help }: { label: string; value: string; help?: string }) {
  return (
    <div className="score-num" title={help}>
      <span className="score-num-value">{value}</span>
      <span className="score-num-label">{label}</span>
    </div>
  );
}

function SummaryNumbers({ s }: { s: Summary }) {
  return (
    <div className="score-nums">
      <Num label="Right" value={`${s.correct}${s.corrected ? ` (+${s.corrected} after retries)` : ""}`} />
      <Num label="Wrong" value={String(s.wrong)} />
      <Num label="Missed" value={String(s.missed)} />
      <Num label="Extra" value={String(s.extra)} />
      <Num label="Note accuracy" value={pct(s.noteAccuracy)} help="Right notes out of the notes you reached plus extra notes." />
      <Num label="Played through" value={pct(s.completion)} help="How much of the selection you reached." />
      {s.meanAbsCents !== null && (
        <Num label="Intonation" value={`±${Math.round(s.meanAbsCents)}¢`} help={s.centsBias !== null ? `Typically ${signed(s.centsBias, "cents")} (negative = flat)` : undefined} />
      )}
      {s.timingMedianAbsMs !== null && <Num label="Timing" value={`±${Math.round(s.timingMedianAbsMs)} ms`} help="Relative to your own steady tempo." />}
      {s.tempoRatio !== null && <Num label="Your tempo" value={`${Math.round((1 / s.tempoRatio) * 100)}%`} help="Of the score's tempo." />}
      {s.tempoVariation !== null && <Num label="Tempo steadiness" value={`±${Math.round(s.tempoVariation * 100)}%`} />}
      {s.wrongTries > 0 && <Num label="Wrong tries" value={String(s.wrongTries)} />}
    </div>
  );
}

function Results({ record }: { record: SessionRecord }) {
  const store = useScoreStore();
  const score = useScore((s) => s.score);
  const ev = record.evaluation;
  const weak = weakestMeasures(ev.measures);
  return (
    <div className="score-results">
      <div className="score-row">
        <h3 className="card-title">
          Results · {duration(record.durationS)}
          {ev.passes.length > 1 ? ` · ${ev.passes.length} passes` : ""}
        </h3>
        <Button size="sm" variant="ghost" icon="close" aria-label="Close results" onPress={() => store.closeResult()} />
      </div>
      <SummaryNumbers s={ev.summary} />
      {weak.length > 0 && (
        <p className="score-weak">
          Work on:{" "}
          {weak.map((m, i) => (
            <span key={m.measure}>
              {i > 0 && ", "}
              <button type="button" className="link" onClick={() => void store.setRange({ first: m.measure, last: m.measure })}>
                m. {measureLabel(score, m.measure)}
              </button>
            </span>
          ))}
        </p>
      )}
      <details>
        <summary>Measure by measure</summary>
        <div className="score-strip" role="list" aria-label="Measure accuracy">
          {ev.measures.map((m) => (
            <button
              key={m.measure}
              type="button"
              role="listitem"
              className="score-strip-cell"
              data-band={m.noteAccuracy === null ? "none" : scoreBand(m.noteAccuracy)}
              title={`m. ${measureLabel(score, m.measure)}: ${m.correct}/${m.expected} right${m.extra ? `, ${m.extra} extra` : ""}${m.wrongTries ? `, ${m.wrongTries} wrong tries` : ""}`}
              aria-label={`Measure ${measureLabel(score, m.measure)}: ${pct(m.noteAccuracy)}. Select to loop.`}
              onClick={() => void store.setRange({ first: m.measure, last: m.measure })}
            >
              {measureLabel(score, m.measure)}
            </button>
          ))}
        </div>
        {ev.passes.length > 1 && (
          <ol className="score-passes">
            {ev.passes.map((p) => (
              <li key={p.pass}>
                Pass {p.pass + 1} ({p.reason === "loop" ? "loop" : p.reason === "jump" ? "restart" : p.reason === "reposition" ? "from a chosen measure" : "start"}): {p.summary.correct}/
                {p.summary.reached} right, {pct(p.summary.noteAccuracy)}
              </li>
            ))}
          </ol>
        )}
      </details>
      {ev.limitations.length > 0 && (
        <ul className="score-limits">
          {ev.limitations.map((l) => (
            <li key={l}>{limitationText(l)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The music widget's settings follow its view (sheet, piano, falling notes). */
function stageSettings(view: string, zoomMode: string): AppSettingId[] {
  if (view === "falling") return [...FALLING_SETTINGS, "score.keyboardLabels", "score.keyboardNoteColors"];
  const keyboard = SCORE_KEYBOARD_SETTINGS.filter((id) => view === "score" || id !== "score.keyboardCollapsed");
  if (view === "piano") return keyboard;
  return [...SHEET_VIEW_SETTINGS.filter((id) => id !== "score.zoomFitMax" || zoomMode === "fit"), ...keyboard];
}

function History() {
  const store = useScoreStore();
  const history = useScore((s) => s.history);
  const score = useScore((s) => s.score);
  const open = useScore((s) => s.result?.id ?? null);
  if (history.length === 0) return null;
  return (
    <details className="score-history">
      <summary>Practice history ({history.length})</summary>
      <ul className="score-list" aria-label="Practice history">
        {history.map((h) => (
          <li key={h.id} className="score-row">
            <button type="button" className="link" aria-current={open === h.id || undefined} onClick={() => void store.openSession(h.id)}>
              {new Date(h.startedMs).toLocaleString()} · {h.mode === "wait" ? "Wait" : "Follow"}
              {h.range ? ` · ${rangeLabel(score, { first: h.range[0], last: h.range[1] })}` : ""} · {h.summary.correct}/{h.summary.reached} right ·{" "}
              {duration(h.durationS)}
            </button>
            <Button size="sm" variant="ghost" icon="trash" aria-label="Delete this session" onPress={() => void store.deleteSession(h.id)} />
          </li>
        ))}
      </ul>
    </details>
  );
}

export function ScorePractice() {
  const store = useScoreStore();
  const work = useScore((s) => s.work);
  const score = useScore((s) => s.score);
  const arrangementId = useScore((s) => s.arrangementId);
  const selection = useScore((s) => s.selection);
  const range = useScore((s) => s.range);
  const expected = useScore((s) => s.expected);
  const status = useScore((s) => s.status);
  const marks = useScore((s) => s.marks);
  const cursor = useScore((s) => s.cursor);
  const result = useScore((s) => s.result);
  const resultExpected = useScore((s) => s.resultExpected);
  const playbackIndex = useScore((s) => s.playbackIndex);
  const playStart = useScore((s) => s.playStart);
  const listenPass = useScore((s) => s.listenPass);
  const listenPercent = useScore((s) => s.listenPercent);
  const busy = useScore((s) => s.busy);
  const midiPorts = useEngineState((s) => s.midiPorts);
  const ensureInput = useEnsureInput();
  const mode = useAppSetting("score.mode");
  const displayMode = useAppSetting("score.displayMode");
  const listen = useAppSetting("score.listen");
  const tempo = useAppSetting("score.tempoPercent");
  const metronome = useAppSetting("score.metronome");
  const loopSelection = useAppSetting("score.loopSelection");
  const colors = useAppSetting("score.showFeedbackColors");
  const zoom = useAppSetting("score.zoom");
  const zoomMode = useAppSetting("score.zoomMode");
  const zoomFitMax = useAppSetting("score.zoomFitMax");
  const showLyrics = useAppSetting("score.showLyrics");
  const showDynamics = useAppSetting("score.showDynamics");
  const measureNumbers = useAppSetting("score.measureNumbers");
  const cursorStyle = useAppSetting("score.cursorStyle");
  const autoScroll = useAppSetting("score.autoScroll");
  const colorCorrect = useAppSetting("score.colorCorrect");

  const following = !!status?.active && status.workId === work?.id;
  const otherSession = !!status?.active && status.workId !== work?.id;
  const part = score?.parts.find((p) => p.id === selection.partId) ?? null;
  const arrangement = work?.arrangements.find((a) => a.id === arrangementId) ?? null;
  const midiOpen = midiPorts.some((p) => p.open);

  const noteMarks = useMemo(() => {
    if (result && resultExpected && !following) return colors ? resultNoteMarks(resultExpected, result.evaluation.passes[result.evaluation.passes.length - 1]?.outcomes ?? []) : {};
    return liveNoteMarks(expected, marks, following ? cursor : null, colors);
  }, [result, resultExpected, following, expected, marks, cursor, colors]);

  const keyboard = useAppSetting("score.keyboard");
  const keyboardLabels = useResolvedSetting("score.keyboardLabels");
  const keyboardShowNext = useAppSetting("score.keyboardShowNext");
  const keyboardScroll = useAppSetting("score.keyboardScroll");
  const keyboardNoteColors = useResolvedSetting("score.keyboardNoteColors");
  const keyboardCollapsed = useAppSetting("score.keyboardCollapsed");
  const noteColors = useAppSetting("notes.colorMap");
  const transpose = useAppSetting("score.transpose");
  const octaveTolerant = useAppSetting("score.octaveTolerant");
  const partSummary = arrangement?.parts.find((p) => p.id === selection.partId) ?? null;
  const partRange = useMemo<[number, number] | null>(() => {
    const r = partSummary?.range ?? null;
    if (r) return [r[0] + transpose, r[1] + transpose];
    const all = expected?.flatMap((e) => e.pitches) ?? [];
    return all.length ? [Math.min(...all) + transpose, Math.max(...all) + transpose] : null;
  }, [partSummary, expected, transpose]);
  // Where to press: the follower's next event while following; otherwise the start of the selection.
  const guideIndex = following ? cursor : playbackIndex === null && expected?.length ? Math.min(playStart, expected.length - 1) : null;
  const shift = (e: { pitches: number[] } | undefined) => (e ? e.pitches.map((p) => p + transpose) : []);
  const keyTargets = guideIndex !== null ? shift(expected?.[guideIndex]) : [];
  const keyNext = keyboardShowNext && guideIndex !== null ? shift(expected?.[guideIndex + 1]) : [];
  const keyPlayback = playbackIndex !== null ? shift(expected?.[playbackIndex]) : [];

  const cursorIndex = playbackIndex ?? (following ? cursor : null);
  const cursorEventIds = cursorIndex !== null && expected?.[cursorIndex] ? expected[cursorIndex].eventIds : null;
  const practiceMeasures = useMemo(() => [...new Set((expected ?? []).map((event) => event.measure))], [expected]);
  const currentEvent = cursor !== null && expected?.length ? expected[Math.min(cursor, expected.length - 1)] : null;
  const currentMeasure = currentEvent?.measure ?? practiceMeasures[0] ?? null;
  const currentMeasureIndex = currentMeasure === null ? -1 : practiceMeasures.indexOf(currentMeasure);
  const previousMeasure = currentMeasureIndex > 0 ? practiceMeasures[currentMeasureIndex - 1] : null;
  const firstMeasure = practiceMeasures[0] ?? null;
  const nextMeasure = currentMeasureIndex >= 0 && currentMeasureIndex < practiceMeasures.length - 1 ? practiceMeasures[currentMeasureIndex + 1] : null;

  // ---- Play along: control keys, A–B loop, repeats (REQUESTS #5) ----
  const passesCompleted = useScore((s) => s.passesCompleted);
  const loopRepeats = useAppSetting("score.loopRepeats");
  const songPitches = useMemo(() => [...new Set((expected ?? []).flatMap((e) => e.pitches.map((p) => p + transpose)))], [expected, transpose]);
  const keyRange = useMemo(
    () => resolveRange(keyboard === "off" ? "auto" : keyboard, partRange?.[0] ?? null, partRange?.[1] ?? null),
    [keyboard, partRange],
  );
  const hotkeyNotes = useHotkeyNotes(keyRange, songPitches);
  const [learning, setLearning] = useLearn();
  // While Learn waits for a MIDI key during a MIDI follow, the engine swallows
  // that one note so the follower does not score it as an extra note. Armed
  // whenever Learn is open, including when following starts after Learn.
  const midiFollowing = following && listen === "midi";
  useEffect(() => {
    if (midiFollowing) void store.captureNextMidi(learning !== null);
  }, [store, midiFollowing, learning]);
  useEffect(() => () => void store.captureNextMidi(false), [store]);
  const [loopMark, setLoopMark] = useState<LoopMark>({ stage: "idle" });
  const [hotkeyHint, setHotkeyHint] = useState<string | null>(null);
  const startFollowing = async () => {
    // MIDI follow needs no microphone; the mic starts input first.
    if (listen === "microphone" && !(await ensureInput())) return;
    void store.start(listen);
  };
  const onHotkey = (action: HotkeyAction) => {
    switch (action) {
      case "back":
      case "forward": {
        const target = action === "back" ? previousMeasure : nextMeasure;
        if (following) {
          if (target !== null) void store.reposition(target);
          return;
        }
        // Not following: move where Listen starts (and restart it there while it plays).
        const at = store.movePlayStart(action === "back" ? -1 : 1);
        const m = expected?.[at]?.measure;
        if (m !== undefined) setHotkeyHint(`Listen starts at m. ${measureLabel(score, m)}.`);
        return;
      }
      case "pause":
        if (playbackIndex !== null) store.stopPlayback();
        else if (following) void store.stop();
        else if (expected?.length && !otherSession && !busy) void startFollowing();
        return;
      case "loop": {
        const measure = playbackIndex !== null ? (expected?.[playbackIndex]?.measure ?? currentMeasure) : currentMeasure;
        if (measure === null) return;
        const step = stepLoopMark(loopMark, measure, !!range);
        setLoopMark(step.mark);
        if (step.range === "keep") {
          setHotkeyHint(`Loop from m. ${measureLabel(score, measure)}: press Loop again at its last measure.`);
          return;
        }
        const next = step.range;
        setHotkeyHint(next ? `Looping ${rangeLabel(score, next)}.` : "Loop cleared.");
        if (next) setAppSetting("score.loopSelection", true);
        const restart = following;
        void (async () => {
          if (restart) await store.cancel();
          await store.setRange(next);
          if (restart) await store.start(listen);
        })();
      }
    }
  };
  usePlayAlongHotkeys(hotkeyNotes, onHotkey, learning, () => setLearning(null));
  // Stop after the chosen number of loop passes.
  useEffect(() => {
    if (following && range && loopSelection && loopDone(passesCompleted, loopRepeats)) void store.stop();
  }, [following, range, loopSelection, passesCompleted, loopRepeats, store]);

  const nav = useNavStore();
  const history = useScore((s) => s.history);
  if (!work) return null;
  const playing = playbackIndex !== null;
  return (
    <div className="score-practice">
      <PageHeader
        eyebrow="Practice · Play along"
        title={
          <>
            {work.title}
            {work.composer && <span className="score-composer"> · {work.composer}</span>}
          </>
        }
        trailing={
          <div className="pl-row">
            <Button size="sm" variant="outline" disabled={following} onPress={() => nav.navigate("practice", [{ id: "theory", title: "Theory", params: { chords: "song", workId: work.id } }])}>
              Practise its chords
            </Button>
            <PageSettingsButton extra={<HotkeyOptions notes={hotkeyNotes} learning={learning} onLearn={setLearning} />} />
            <PageMenu />
          </div>
        }
      />
      <InputGate needs={{ mic: listen === "microphone", midiOk: true }} purpose="follow your singing or playing" action="Start" />

      <Widget id="music" variant="bar" className="score-toolbar">
        <Segmented
          label="View"
          help={settingHelp("score.displayMode")}
          value={displayMode}
          options={[
            { value: "score", label: "Sheet" },
            { value: "piano", label: "Piano" },
            { value: "falling", label: "Falling notes" },
          ]}
          onChange={(v) => setAppSetting("score.displayMode", v)}
        />
        <Button size="sm" variant="ghost" onPress={() => { nav.push("games", { id: "rapid", title: "Rapid Fire" }); nav.selectTab("games"); }}>Reading games</Button>
        {work.arrangements.length > 1 && (
          <Field label="Arrangement" className="score-field">
            <Select
              value={arrangementId ?? ""}
              disabled={following}
              onChange={(v) => void store.openArrangement(v)}
              options={work.arrangements.map((a) => ({ value: a.id, label: a.name }))}
            />
          </Field>
        )}
        {score && score.parts.length > 1 && (
          <Field label="Part" className="score-field">
            <Select
              value={selection.partId}
              disabled={following}
              onChange={(v) => void store.setSelection({ partId: v, staff: null, voice: null })}
              options={score.parts.map((p) => ({ value: p.id, label: p.name }))}
            />
          </Field>
        )}
        {part && part.staves > 1 && (
          <Field label="Staff" className="score-field">
            <Select
              value={selection.staff === null ? "" : String(selection.staff)}
              disabled={following}
              onChange={(v) => void store.setSelection({ staff: v ? Number(v) : null })}
              options={[
                { value: "", label: "Both hands" },
                ...Array.from({ length: part.staves }, (_, i) => ({
                  value: String(i + 1),
                  label: i === 0 ? "Upper staff" : i === 1 ? "Lower staff" : `Staff ${i + 1}`,
                })),
              ]}
            />
          </Field>
        )}
        {part && (part.staves > 1 || (arrangement?.parts.find((p) => p.id === part.id)?.voices.length ?? 1) > 1) && (
          <label className="score-check">
            <input type="checkbox" checked={selection.topLineOnly} disabled={following} onChange={(e) => void store.setSelection({ topLineOnly: e.currentTarget.checked })} />
            Melody only
          </label>
        )}
      </Widget>
      <Widget id="follow" variant="bar" className="score-toolbar">
        <Segmented
          label="Mode"
          help={settingHelp("score.mode")}
          value={mode}
          options={[
            { value: "follow", label: "Follow" },
            { value: "wait", label: "Wait" },
          ]}
          disabled={following}
          disabledReason="Stop to change"
          onChange={(v) => setAppSetting("score.mode", v)}
        />
        <Segmented
          label="Listen to"
          help={settingHelp("score.listen")}
          value={listen}
          options={[
            { value: "microphone", label: "Mic" },
            { value: "midi", label: "MIDI" },
          ]}
          disabled={following}
          disabledReason="Stop to change"
          onChange={(v) => setAppSetting("score.listen", v)}
        />
        {following ? (
          <Button variant="record" icon="stop" onPress={() => void store.stop()}>
            Stop
          </Button>
        ) : (
          <Button
            variant="play"
            icon={listen === "microphone" ? "mic" : "keyboard"}
            disabled={!expected || expected.length === 0 || otherSession || busy}
            onPress={() => void startFollowing()}
          >
            Start
          </Button>
        )}
        {following && (
          <>
            <Button variant="ghost" size="sm" disabled={previousMeasure === null} onPress={() => previousMeasure !== null && void store.reposition(previousMeasure)}>
              Back one measure
            </Button>
            <Button variant="ghost" size="sm" icon="restart" disabled={firstMeasure === null || currentMeasure === firstMeasure} onPress={() => firstMeasure !== null && void store.reposition(firstMeasure)}>
              Start from beginning
            </Button>
            <Button variant="ghost" size="sm" onPress={() => void store.cancel()}>
              Discard
            </Button>
          </>
        )}
        {hotkeyHint && (
          <p className="hint score-hotkey-hint" role="status">
            {hotkeyHint}
          </p>
        )}
      </Widget>
      <Widget id="playback" variant="bar" className="score-toolbar">
        <Stepper
          label="Tempo"
          help={settingHelp("score.tempoPercent")}
          value={tempo}
          min={25}
          max={200}
          step={5}
          format={(v) => `${v}%`}
          onChange={(v) => setAppSetting("score.tempoPercent", v)}
        />
        <span className="score-control-with-help">
          <Button variant="toggle" size="sm" icon="metronome" pressed={metronome} onPress={() => setAppSetting("score.metronome", !metronome)}>
            Click
          </Button>
          <HelpTip label="Metronome" text={settingHelp("score.metronome") ?? "Play a click while you practise."} />
        </span>
        {playing ? (
          <Button size="sm" icon="stop" onPress={() => store.stopPlayback()}>
            {listenPass > 0 && listenPercent !== null ? `Stop playback (pass ${listenPass + 1}, ${listenPercent}%)` : "Stop playback"}
          </Button>
        ) : (
          <Button
            size="sm"
            icon="speaker"
            disabled={following || !expected || expected.length === 0}
            onPress={() =>
              store.startPlayback((notes) => {
                const h = playPreview(notes);
                return h ? () => h.stop() : null;
              })
            }
          >
            Listen
          </Button>
        )}
      </Widget>

      <Widget id="selection" variant="bar" className="score-row score-selection">
        {range ? (
          <>
            <span>
              Selected {rangeLabel(score, range)}
              {loopSelection ? " · loops" : ""}
            </span>
            <label className="score-check">
              <input type="checkbox" checked={loopSelection} disabled={following} onChange={(e) => setAppSetting("score.loopSelection", e.currentTarget.checked)} />
              Loop
              <HelpTip label="Loop selection" text={settingHelp("score.loopSelection") ?? "Repeat the selected measures."} />
            </label>
            <Button size="sm" variant="ghost" disabled={following} onPress={() => void store.setRange(null)}>
              Clear selection
            </Button>
          </>
        ) : (
          <span className="hint">{following ? "Click a measure to continue from there." : "Click a measure to practice it; shift-click to select several."}</span>
        )}
        {listen === "midi" && !midiOpen && !following && <span className="inline-warning">No MIDI keyboard is open. Open one in Settings › MIDI.</span>}
        {otherSession && <span className="inline-warning">Another piece is being followed. Stop it first.</span>}
        {listen === "microphone" && <span className="hint">Headphones keep playback and the click out of the microphone.</span>}
      </Widget>

      <Widget id="stage" label={displayMode === "falling" ? "Falling notes" : displayMode === "piano" ? "Piano" : "Sheet"} settings={stageSettings(displayMode, zoomMode)}>
      <FeedbackLine />

      {score && (
        <div className="score-reading-stage" data-view={displayMode}>
          {displayMode === "falling" && expected && keyRange && (
            <FallingView expected={expected} score={score} transpose={transpose} range={keyRange} partId={selection.partId} keyFifths={soundingKeyFifths(score, currentMeasure ?? 0, selection.partId)}>
              <PianoKeyboard
                setting={keyboard === "off" ? "auto" : keyboard}
                partRange={partRange}
                targets={keyTargets}
                next={keyNext}
                playback={keyPlayback}
                input={following ? (status?.listen ?? null) : null}
                labels={keyboardLabels}
                scroll="fit"
                pressedNoteColors={keyboardNoteColors ? noteColors : null}
                octaveTolerant={octaveTolerant}
              />
            </FallingView>
          )}
          {displayMode !== "falling" && (displayMode === "piano" || keyboard !== "off") &&
            (displayMode === "score" && keyboardCollapsed ? (
              <Button
                className="score-keyboard-pill"
                variant="outline"
                size="sm"
                aria-label="Open frozen piano"
                onPress={() => setAppSetting("score.keyboardCollapsed", false)}
              >
                Piano
              </Button>
            ) : (
              <section className="score-keyboard-dock" aria-label="Piano guide">
                {displayMode === "score" && (
                  <div className="score-keyboard-dock-head">
                    <span>Piano guide</span>
                    <Button variant="ghost" size="sm" onPress={() => setAppSetting("score.keyboardCollapsed", true)}>
                      Collapse
                    </Button>
                  </div>
                )}
                <PianoKeyboard
                  setting={displayMode === "piano" && keyboard === "off" ? "auto" : keyboard}
                  partRange={partRange}
                  targets={keyTargets}
                  next={keyNext}
                  playback={keyPlayback}
                  input={following ? (status?.listen ?? null) : null}
                  labels={keyboardLabels}
                  scroll={keyboardScroll}
                  pressedNoteColors={keyboardNoteColors ? noteColors : null}
                  octaveTolerant={octaveTolerant}
                />
              </section>
            ))}

          {displayMode === "score" && (
            <div className="score-reading-scroll">
              <ScoreView
                score={score}
                partId={selection.partId}
                cursorEventIds={cursorEventIds}
                noteMarks={noteMarks}
                selection={range}
                onMeasureClick={(m, extend) => void store.clickMeasure(m, extend)}
                zoom={zoom}
                fitMax={zoomMode === "fit" ? zoomFitMax : null}
                showLyrics={showLyrics}
                showDynamics={showDynamics}
                measureNumbers={measureNumbers}
                cursorStyle={cursorStyle}
                autoScroll={autoScroll}
                colorCorrect={colorCorrect}
                label={`Sheet music: ${work.title}`}
              />
            </div>
          )}
        </div>
      )}

      {arrangement && arrangement.unsupported.length > 0 && (
        <details className="score-unsupported">
          <summary>Parts of this score VoiceLoop does not follow yet ({arrangement.unsupported.length})</summary>
          <ul>
            {arrangement.unsupported.map((u) => (
              <li key={`${u.kind}-${u.part ?? ""}`}>
                {u.effect}
                {u.firstMeasure !== null ? ` First in m. ${measureLabel(score, u.firstMeasure)}.` : ""}
              </li>
            ))}
          </ul>
        </details>
      )}
      </Widget>

      {result && !following && (
        <Widget id="results" label="Session results">
          <Results record={result} />
        </Widget>
      )}
      {history.length > 0 && (
        <Widget id="history">
          <History />
        </Widget>
      )}
    </div>
  );
}
