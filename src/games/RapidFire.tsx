import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../components/ui/controls";
import { ToolOptions } from "../components/ui/ToolOptions";
import { Widget } from "../widgets/WidgetPage";
import { PageHeader } from "../components/ui/primitives";
import { SCORE_KEYS } from "../lib/scoreKeys";
import { useBestScore } from "../lib/useBestScore";
import { getAppSetting, useAppSetting } from "../settings/appSettings";
import { ReadingNotation } from "./ReadingNotation";
import { afterMiss, makeReadingNote, matchesReadingAnswer, rampDuration, readingNoteName, scoreWait, type ReadingAnswer, type ReadingNote } from "./readingLogic";
import { ReadingLetterButtons, useReadingInput } from "./useReadingInput";
type Phase = "idle" | "playing" | "feedback" | "complete";
interface Run {
  phase: Phase;
  note: ReadingNote | null;
  attempted: number;
  correct: number;
  totalResponseMs: number;
  lives: number;
  step: number;
  startedAt: number;
  reveal: string | null;
  endAfterFeedback: boolean;
}
const emptyRun = (): Run => ({ phase: "idle", note: null, attempted: 0, correct: 0, totalResponseMs: 0, lives: getAppSetting("reading.lives"), step: 0, startedAt: 0, reveal: null, endAfterFeedback: false });
const createNote = (id: number) => makeReadingNote(getAppSetting("reading.rangeLowMidi"), getAppSetting("reading.rangeHighMidi"), getAppSetting("reading.accidentals"), getAppSetting("reading.clef"), id);
export function RapidFire() {
  const mode = useAppSetting("reading.rapidMode");
  const input = useAppSetting("reading.inputMode");
  const exactOctave = useAppSetting("reading.exactOctave");
  const [run, setRun] = useState<Run>(emptyRun);
  const [waitBest, recordWaitBest] = useBestScore(SCORE_KEYS.readingRapidWait);
  const [hardBest, recordHardBest] = useBestScore(SCORE_KEYS.readingRapidHardcore);
  const feedbackTimer = useRef<number | null>(null);
  const start = () => setRun({ ...emptyRun(), phase: "playing", note: createNote(1), startedAt: performance.now() });
  const respond = useCallback((answer: ReadingAnswer | null) => {
    setRun((current) => {
      if (current.phase !== "playing" || !current.note) return current;
      const correct = answer !== null && matchesReadingAnswer(current.note, answer, exactOctave);
      const attempted = current.attempted + 1;
      const totalResponseMs = current.totalResponseMs + Math.max(0, performance.now() - current.startedAt);
      const correctCount = current.correct + (correct ? 1 : 0);
      const waitDone = mode === "wait" && attempted >= getAppSetting("reading.sessionNotes");
      const miss = mode === "hardcore" && !correct ? afterMiss(current.lives) : { livesLeft: current.lives, gameOver: false };
      const next: Run = { ...current, attempted, correct: correctCount, totalResponseMs, lives: miss.livesLeft, step: current.step + (correct ? 1 : 0) };
      if (!correct) return { ...next, phase: "feedback", reveal: readingNoteName(current.note, exactOctave), endAfterFeedback: waitDone || miss.gameOver };
      if (waitDone) return { ...next, phase: "complete", reveal: null };
      return { ...next, note: createNote(current.note.id + 1), startedAt: performance.now(), reveal: null };
    });
  }, [exactOctave, mode]);
  useReadingInput(input, run.phase === "playing", respond);
  useEffect(() => {
    if (run.phase !== "feedback") return;
    feedbackTimer.current = window.setTimeout(() => setRun((current) => current.phase !== "feedback" ? current : current.endAfterFeedback
      ? { ...current, phase: "complete" }
      : { ...current, phase: "playing", note: createNote((current.note?.id ?? 0) + 1), startedAt: performance.now(), reveal: null }), getAppSetting("reading.feedbackMs"));
    return () => { if (feedbackTimer.current !== null) window.clearTimeout(feedbackTimer.current); };
  }, [run.phase, run.note?.id]);
  useEffect(() => {
    if (run.phase !== "playing" || mode !== "hardcore") return;
    const duration = rampDuration(getAppSetting("reading.rapidStartMs"), getAppSetting("reading.rapidMinimumMs"), getAppSetting("reading.rapidRamp"), run.step);
    const timer = window.setTimeout(() => respond(null), duration);
    return () => window.clearTimeout(timer);
  }, [mode, respond, run.note?.id, run.phase, run.step]);
  useEffect(() => {
    if (run.phase !== "complete") return;
    if (mode === "wait") recordWaitBest(scoreWait(run.correct, run.attempted, run.totalResponseMs).points);
    else recordHardBest(run.correct);
  }, [mode, recordHardBest, recordWaitBest, run.attempted, run.correct, run.phase, run.totalResponseMs]);
  const waitScore = scoreWait(run.correct, run.attempted, run.totalResponseMs);
  const best = mode === "wait" ? waitBest : hardBest;
  return (
    <>
      <Widget id="game" className="reading-game">
        <PageHeader title="Rapid Fire" trailing={<div className="num">{mode === "wait" ? `${run.correct}/${run.attempted}` : `Score ${run.correct} · ${getAppSetting("reading.lives") === 0 ? "Sudden death" : `Lives ${run.lives}`}`} · Best {best ?? 0}</div>} />
        <p className="hint">{mode === "wait" ? "Read a set of notes at your own pace. Accuracy comes before response time." : "Name each note before time runs out. The answer window gets shorter as you score."}</p>
        {run.phase === "idle" ? <div className="reading-ready"><strong>One note at a time.</strong><Button size="lg" icon="play" onPress={start}>Start reading</Button></div> : <>
          {run.note && <ReadingNotation notes={[run.note]} label={`Rapid Fire ${run.note.clef} staff`} />}
          <div className="reading-feedback" aria-live="polite">{run.reveal ? `Correct answer: ${run.reveal}` : run.phase === "complete" ? (mode === "wait" ? `${Math.round(waitScore.accuracy * 100)}% · ${Math.round(waitScore.averageMs)} ms average` : `Run over · ${run.correct} correct`) : "Name the note"}</div>
          <ReadingLetterButtons disabled={run.phase !== "playing" || input !== "letters"} onAnswer={respond} />
          {run.phase === "complete" && <Button size="lg" icon="play" onPress={start}>Play again</Button>}
        </>}
      </Widget>
      {(run.phase === "idle" || run.phase === "complete") && (
        <Widget id="options" className="game-options">
          <ToolOptions ids={["reading.rapidMode", "reading.inputMode", "reading.clef", "reading.accidentals", "reading.rangeLowMidi", "reading.rangeHighMidi", input !== "letters" && "reading.exactOctave", mode === "wait" ? "reading.sessionNotes" : "reading.lives"]} />
          </Widget>
        )}
      </>
    );
  }
