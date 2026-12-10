  import { useCallback, useEffect, useRef, useState } from "react";
  import { Button } from "../components/ui/controls";
  import { ToolOptions } from "../components/ui/ToolOptions";
  import { Widget } from "../widgets/WidgetPage";
  import { PageHeader } from "../components/ui/primitives";
  import { useFrame } from "../lib/useFrame";
  import { SCORE_KEYS } from "../lib/scoreKeys";
  import { useBestScore } from "../lib/useBestScore";
  import { getAppSetting, useAppSetting } from "../settings/appSettings";
  import { ReadingNotation } from "./ReadingNotation";
  import { advanceWave, afterMiss, answerWave, fillWave, makeReadingNote, rampDuration, readingNoteName, type ReadingAnswer, type ReadingClef, type ReadingNote, type WaveNote } from "./readingLogic";
  import { ReadingLetterButtons, useReadingInput } from "./useReadingInput";
  type Phase = "idle" | "playing" | "feedback" | "complete";
  interface WaveRun { phase: Phase; notes: WaveNote[]; nextId: number; clef: ReadingClef; score: number; attempted: number; lives: number; step: number; reveal: string | null; endAfterFeedback: boolean }
  const emptyRun = (): WaveRun => ({ phase: "idle", notes: [], nextId: 1, clef: "treble", score: 0, attempted: 0, lives: getAppSetting("reading.lives"), step: 0, reveal: null, endAfterFeedback: false });
  const makeNote = (id: number, clef: ReadingClef): ReadingNote => {
    let low = getAppSetting("reading.rangeLowMidi");
    let high = getAppSetting("reading.rangeHighMidi");
    if (getAppSetting("reading.clef") === "both") {
      if (clef === "bass" && low < 60) high = Math.min(high, 59);
      if (clef === "treble" && high >= 60) low = Math.max(low, 60);
    }
    return makeReadingNote(low, high, getAppSetting("reading.accidentals"), clef, id);
  };
  function initialWave(): { notes: WaveNote[]; nextId: number; clef: ReadingClef } {
    const count = getAppSetting("reading.waveNotes");
    const spacing = getAppSetting("reading.waveSpacing");
    const configured = getAppSetting("reading.clef");
    const low = getAppSetting("reading.rangeLowMidi");
    const high = getAppSetting("reading.rangeHighMidi");
    const clef = configured !== "both" ? configured : high < 60 ? "bass" : low >= 60 ? "treble" : Math.random() < 0.5 ? "bass" : "treble";
    const start = Math.max(0.18, 1 - spacing * (count - 1));
    return { notes: Array.from({ length: count }, (_, index) => ({ ...makeNote(index + 1, clef), x: start + index * spacing })), nextId: count + 1, clef };
  }
  export function ReadingWave() {
    const input = useAppSetting("reading.inputMode");
    const exactOctave = useAppSetting("reading.exactOctave");
    const [run, setRun] = useState<WaveRun>(emptyRun);
    const [best, recordBest] = useBestScore(SCORE_KEYS.readingWave);
    const lastFrame = useRef<number | null>(null);
    const lastPaint = useRef(0);
    const start = () => {
      const wave = initialWave();
      lastFrame.current = null;
      setRun({ ...emptyRun(), phase: "playing", ...wave });
    };
    const refill = (notes: readonly WaveNote[], nextId: number, clef: ReadingClef) => fillWave(notes, getAppSetting("reading.waveNotes"), getAppSetting("reading.waveSpacing"), (id) => makeNote(id, clef), nextId);
    const respond = useCallback((answer: ReadingAnswer) => {
      setRun((current) => {
        if (current.phase !== "playing") return current;
        const result = answerWave(current.notes, answer, exactOctave);
        if (!result.answered) return current;
        const attempted = current.attempted + 1;
        if (result.correct) {
          const filled = refill(result.remaining, current.nextId, current.clef);
          return { ...current, notes: filled.notes, nextId: filled.nextId, score: current.score + 1, attempted, step: current.step + 1 };
        }
        const miss = afterMiss(current.lives);
        return { ...current, notes: result.remaining, attempted, lives: miss.livesLeft, phase: "feedback", reveal: readingNoteName(result.answered, exactOctave), endAfterFeedback: miss.gameOver };
      });
    }, [exactOctave]);
    useReadingInput(input, run.phase === "playing", respond);
    useFrame((now) => {
      const previous = lastFrame.current;
      if (run.phase !== "playing") {
        lastFrame.current = null;
        return;
      }
      if (previous === null) {
        lastFrame.current = now;
        return;
      }
      if (now - lastPaint.current < 50) return;
      const elapsed = now - previous;
      lastFrame.current = now;
      lastPaint.current = now;
      setRun((current) => {
        if (current.phase !== "playing") return current;
        const crossing = rampDuration(getAppSetting("reading.waveStartMs"), getAppSetting("reading.waveMinimumMs"), getAppSetting("reading.waveRamp"), current.step);
        const moved = advanceWave(current.notes, elapsed / crossing);
        if (!moved.missed.length) return { ...current, notes: moved.remaining };
        let lives = current.lives;
        let gameOver = false;
        for (const _note of moved.missed) {
          const miss = afterMiss(lives);
          lives = miss.livesLeft;
          gameOver ||= miss.gameOver;
        }
        return { ...current, notes: moved.remaining, attempted: current.attempted + moved.missed.length, lives, phase: "feedback", reveal: readingNoteName(moved.missed[0], exactOctave), endAfterFeedback: gameOver };
      });
    });
    useEffect(() => {
      if (run.phase !== "feedback") return;
      const timer = window.setTimeout(() => setRun((current) => {
        if (current.phase !== "feedback") return current;
        if (current.endAfterFeedback) return { ...current, phase: "complete" };
        const filled = refill(current.notes, current.nextId, current.clef);
        lastFrame.current = null;
        return { ...current, ...filled, phase: "playing", reveal: null };
      }), getAppSetting("reading.feedbackMs"));
      return () => window.clearTimeout(timer);
    }, [run.phase, run.reveal]);
    useEffect(() => {
      if (run.phase === "complete") recordBest(run.score);
    }, [recordBest, run.phase, run.score]);
    return (
      <>
        <Widget id="game" className="reading-game">
          <PageHeader title="Wave" trailing={<div className="num">Score {run.score} · {getAppSetting("reading.lives") === 0 ? "Sudden death" : `Lives ${run.lives}`} · Best {best ?? 0}</div>} />
          <p className="hint">Answer the leftmost note first. The wave moves faster after every correct answer.</p>
          {run.phase === "idle" ? <div className="reading-ready"><strong>Keep your eyes on the miss line.</strong><Button size="lg" icon="play" onPress={start}>Start wave</Button></div> : <>
            <ReadingNotation notes={run.notes} wave label="Scrolling note-reading staff" />
            <div className="reading-feedback" aria-live="polite">{run.reveal ? `Correct answer: ${run.reveal}` : run.phase === "complete" ? `Wave over · ${run.score} correct` : "Read from left to right"}</div>
            <ReadingLetterButtons disabled={run.phase !== "playing" || input !== "letters"} onAnswer={respond} />
            {run.phase === "complete" && <Button size="lg" icon="play" onPress={start}>Play again</Button>}
          </>}
        </Widget>
        {(run.phase === "idle" || run.phase === "complete") && (
          <Widget id="options" className="game-options">
            <ToolOptions ids={["reading.inputMode", "reading.clef", "reading.accidentals", "reading.rangeLowMidi", "reading.rangeHighMidi", input !== "letters" && "reading.exactOctave", "reading.lives", "reading.waveNotes"]} />
          </Widget>
        )}
      </>
    );
  }
