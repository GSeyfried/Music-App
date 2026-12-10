  import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
  import { Button } from "../components/ui/controls";
  import { Widget } from "../widgets/WidgetPage";
  import { PageHeader } from "../components/ui/primitives";
  import { ToolOptions } from "../components/ui/ToolOptions";
  import { usePageShortcuts } from "../lib/pageShortcuts";
  import { SCORE_KEYS } from "../lib/scoreKeys";
  import { pageKeyBlocked } from "../lib/shortcuts";
  import { readCanvasTheme, themeVersion, type CanvasTheme } from "../lib/theme";
  import { fitCanvas, useFrame } from "../lib/useFrame";
  import { useBestScore } from "../lib/useBestScore";
  import { getAppSetting, useAppSetting } from "../settings/appSettings";
  import { noteColor } from "../settings/noteColors";
  import {
    advanceDefence,
    answerDefenceDirect,
    defenceAnswerName,
    defenceCrossingMs,
    defenceWaveSize,
    discardMissedAnswers,
    fireDefence,
    makeDefenceQueue,
    placeDefenceWave,
    rotateDefenceQueue,
    selectDefenceTarget,
    spendDefenceLife,
    type DefenceAnswer,
  } from "./noteDefenceLogic";
  import { ReadingNotation } from "./ReadingNotation";
  import { makeReadingNote, readingNoteName, type ReadingAnswer, type ReadingClef, type ReadingNote, type WaveNote } from "./readingLogic";
  import { ReadingLetterButtons, useReadingInput } from "./useReadingInput";
  type Phase = "idle" | "playing" | "break" | "complete";
  interface Run {
    phase: Phase;
    notes: WaveNote[];
    queue: DefenceAnswer[];
    wave: number;
    score: number;
    lives: number;
    selectedId: number | null;
    nextId: number;
    feedback: string;
  }
  interface ShotVisual { startedAt: number; target: WaveNote; color: string; correct: boolean }
  const blankRun = (): Run => ({
    phase: "idle",
    notes: [],
    queue: [],
    wave: 1,
    score: 0,
    lives: getAppSetting("reading.defenceLives"),
    selectedId: null,
    nextId: 1,
    feedback: "Aim at a note, load its answer, and fire.",
  });
  function waveClef(): ReadingClef {
    const configured = getAppSetting("reading.clef");
    if (configured !== "both") return configured;
    const low = getAppSetting("reading.rangeLowMidi");
    const high = getAppSetting("reading.rangeHighMidi");
    if (high < 60) return "bass";
    if (low >= 60) return "treble";
    return Math.random() < 0.5 ? "bass" : "treble";
  }
  function makeWave(wave: number, nextId: number): { notes: WaveNote[]; queue: DefenceAnswer[]; nextId: number } {
    const clef = waveClef();
    let low = getAppSetting("reading.rangeLowMidi");
    let high = getAppSetting("reading.rangeHighMidi");
    if (getAppSetting("reading.clef") === "both") {
      if (clef === "bass") high = Math.min(high, 59);
      else low = Math.max(low, 60);
    }
    const count = defenceWaveSize(
      getAppSetting("reading.defenceWaveStartNotes"),
      getAppSetting("reading.defenceWaveGrowth"),
      getAppSetting("reading.defenceWaveMaxNotes"),
      wave,
    );
    const raw: ReadingNote[] = Array.from({ length: count }, (_, index) =>
      makeReadingNote(low, high, getAppSetting("reading.accidentals"), clef, nextId + index),
    );
    return {
      notes: placeDefenceWave(raw, getAppSetting("reading.defenceWaveSpan")),
      queue: makeDefenceQueue(raw),
      nextId: nextId + count,
    };
  }
  /** Page keys yield to typing, modifiers, handled keys and popovers (the shared guard). */
  const blocked = (event: KeyboardEvent): boolean => pageKeyBlocked(event);
  function DirectInput({ enabled, onAnswer }: { enabled: boolean; onAnswer: (answer: ReadingAnswer) => void }) {
    const source = useAppSetting("reading.inputMode");
    useReadingInput(source, enabled, onAnswer);
    return source === "letters" ? <ReadingLetterButtons disabled={!enabled} onAnswer={onAnswer} /> : null;
  }
  function targetPoint(note: WaveNote, width: number, height: number): { x: number; y: number } {
    const x = 92 + note.x * Math.max(40, width - 116);
    const center = height * 0.48;
    const reference = note.clef === "bass" ? 48 : 71;
    return { x, y: Math.max(30, Math.min(height - 28, center - (note.midi - reference) * 3.1)) };
  }
  function drawLauncher(
    canvas: HTMLCanvasElement,
    theme: CanvasTheme,
    selected: WaveNote | null,
    shot: ShotVisual | null,
    now: number,
    shotMs: number,
  ): void {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const size = fitCanvas(canvas);
    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    ctx.clearRect(0, 0, size.width, size.height);
    const origin = { x: 48, y: size.height * 0.58 };
    const target = selected ? targetPoint(selected, size.width, size.height) : { x: 110, y: origin.y };
    ctx.save();
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = theme.textDim;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(origin.x, origin.y);
    ctx.rotate(Math.atan2(target.y - origin.y, target.x - origin.x));
    ctx.fillStyle = theme.pitch;
    ctx.fillRect(0, -6, 38, 12);
    ctx.restore();
    ctx.fillStyle = theme.gridStrong;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y + 12, 24, Math.PI, 0);
    ctx.fill();
    if (shot && shotMs > 0) {
      const progress = Math.max(0, Math.min(1, (now - shot.startedAt) / shotMs));
      if (progress < 1) {
        const end = targetPoint(shot.target, size.width, size.height);
        ctx.fillStyle = shot.correct ? shot.color : theme.off;
        ctx.beginPath();
        ctx.arc(origin.x + (end.x - origin.x) * progress, origin.y + (end.y - origin.y) * progress, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  export function NoteDefence() {
    const mode = useAppSetting("reading.defenceInputMode");
    const source = useAppSetting("reading.inputMode");
    const exactOctave = useAppSetting("reading.exactOctave");
    const noteColors = useAppSetting("notes.colorMap");
    const configuredLives = useAppSetting("reading.defenceLives");
    const previewCount = useAppSetting("reading.defenceQueuePreview");
    const [run, setRun] = useState<Run>(blankRun);
    const [best, recordBest] = useBestScore(SCORE_KEYS.readingDefence);
    const canvas = useRef<HTMLCanvasElement>(null);
    const lastFrame = useRef<number | null>(null);
    const lastMove = useRef(0);
    const shot = useRef<ShotVisual | null>(null);
    const canvasTheme = useRef<{ version: number; value: CanvasTheme } | null>(null);
    const reducedMotion = useRef(typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    const start = useCallback(() => {
      const wave = makeWave(1, 1);
      lastFrame.current = null;
      shot.current = null;
      setRun({ ...blankRun(), ...wave, phase: "playing", selectedId: wave.notes[0]?.id ?? null });
    }, []);
    const finishWave = (current: Run, notes: WaveNote[], queue: DefenceAnswer[], feedback: string): Run => ({
      ...current,
      phase: "break",
      notes,
      queue,
      selectedId: null,
      feedback,
    });
    const fire = useCallback(() => {
      if (mode !== "launcher") return;
      setRun((current) => {
        if (current.phase !== "playing") return current;
        const result = fireDefence(current.notes, current.queue, current.selectedId, current.lives, configuredLives);
        if (!result.answered) return current;
        shot.current = {
          startedAt: performance.now(),
          target: result.answered,
          color: noteColor(noteColors, current.queue[0]?.midi ?? result.answered.midi),
          correct: result.correct,
        };
        const feedback = result.correct
          ? `${defenceAnswerName(current.queue[0])} defended the staff.`
          : `${defenceAnswerName(current.queue[0])} missed ${readingNoteName(result.answered)}.`;
        if (result.gameOver) return { ...current, ...result, phase: "complete", feedback: `Defence over. ${feedback}` };
        if (!result.notes.length) return finishWave({ ...current, score: current.score + (result.correct ? 1 : 0), lives: result.lives }, result.notes, result.queue, `Wave ${current.wave} clear.`);
        return {
          ...current,
          notes: result.notes,
          queue: result.queue,
          lives: result.lives,
          score: current.score + (result.correct ? 1 : 0),
          selectedId: selectDefenceTarget(result.notes, current.selectedId, 1),
          feedback,
        };
      });
    }, [configuredLives, mode, noteColors]);
    const direct = useCallback((answer: ReadingAnswer) => {
      if (mode !== "direct") return;
      setRun((current) => {
        if (current.phase !== "playing") return current;
        const result = answerDefenceDirect(current.notes, answer, exactOctave, current.lives, configuredLives);
        const queue = result.answered ? discardMissedAnswers(current.queue, [result.answered]) : current.queue;
        const feedback = result.correct && result.answered
          ? `${readingNoteName(result.answered)} defended.`
          : "No matching target. Life lost.";
        if (result.gameOver) return { ...current, ...result, queue, phase: "complete", feedback: `Defence over. ${feedback}` };
        if (!result.notes.length) return finishWave({ ...current, score: current.score + (result.correct ? 1 : 0), lives: result.lives }, result.notes, queue, `Wave ${current.wave} clear.`);
        return {
          ...current,
          notes: result.notes,
          queue,
          lives: result.lives,
          score: current.score + (result.correct ? 1 : 0),
          selectedId: selectDefenceTarget(result.notes, current.selectedId, 1),
          feedback,
        };
      });
    }, [configuredLives, exactOctave, mode]);
    usePageShortcuts("Note Defence", mode === "launcher" ? [
      { keys: ["↑", "↓"], label: "Aim at a target" },
      { keys: ["Space"], label: "Fire the loaded answer" },
      { keys: ["Tab", "X"], label: "Swap the loaded answer" },
    ] : [{ keys: ["A–G"], label: "Hit the nearest matching note" }]);
    useEffect(() => {
      if (mode !== "launcher" || run.phase !== "playing") return;
      const onKey = (event: KeyboardEvent) => {
        if (blocked(event) || event.repeat) return;
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          event.preventDefault();
          setRun((current) => ({ ...current, selectedId: selectDefenceTarget(current.notes, current.selectedId, event.key === "ArrowUp" ? -1 : 1) }));
        } else if (event.code === "Space" || event.key === " ") {
          event.preventDefault();
          fire();
        } else if (event.key === "Tab" || event.key.toLowerCase() === "x") {
          event.preventDefault();
          setRun((current) => ({ ...current, queue: rotateDefenceQueue(current.queue), feedback: "Loaded answer swapped." }));
        }
      };
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, [fire, mode, run.phase]);
    useEffect(() => {
      if (run.phase !== "break") return;
      const timer = window.setTimeout(() => setRun((current) => {
        if (current.phase !== "break") return current;
        const waveNumber = current.wave + 1;
        const wave = makeWave(waveNumber, current.nextId);
        lastFrame.current = null;
        return { ...current, ...wave, phase: "playing", wave: waveNumber, selectedId: wave.notes[0]?.id ?? null, feedback: `Wave ${waveNumber}` };
      }), getAppSetting("reading.defenceBreakMs"));
      return () => window.clearTimeout(timer);
    }, [run.phase, run.wave]);
    useEffect(() => {
      if (run.phase === "complete") recordBest(run.score);
    }, [recordBest, run.phase, run.score]);
    useFrame((now) => {
      const el = canvas.current;
      if (el) {
        const version = themeVersion();
        if (!canvasTheme.current || canvasTheme.current.version !== version) canvasTheme.current = { version, value: readCanvasTheme(el) };
        const selected = run.notes.find((note) => note.id === run.selectedId) ?? null;
        drawLauncher(el, canvasTheme.current.value, selected, shot.current, now, reducedMotion.current ? 0 : getAppSetting("reading.defenceProjectileMs"));
      }
      if (run.phase !== "playing") {
        lastFrame.current = null;
        return;
      }
      if (lastFrame.current === null) {
        lastFrame.current = now;
        return;
      }
      const cadence = reducedMotion.current ? 120 : 50;
      if (now - lastMove.current < cadence) return;
      const elapsed = now - lastFrame.current;
      lastFrame.current = now;
      lastMove.current = now;
      setRun((current) => {
        if (current.phase !== "playing") return current;
        const crossing = defenceCrossingMs(
          getAppSetting("reading.defenceStartMs"),
          getAppSetting("reading.defenceMinimumMs"),
          getAppSetting("reading.defenceRamp"),
          current.wave,
        );
        const moved = advanceDefence(current.notes, elapsed / crossing);
        if (!moved.missed.length) return { ...current, notes: moved.remaining };
        let lives = current.lives;
        let gameOver = false;
        for (const _note of moved.missed) {
          const miss = spendDefenceLife(lives, configuredLives);
          lives = miss.lives;
          gameOver ||= miss.gameOver;
        }
        const queue = discardMissedAnswers(current.queue, moved.missed);
        const feedback = `${moved.missed.map((note) => readingNoteName(note)).join(", ")} reached the launcher.`;
        if (gameOver) return { ...current, notes: moved.remaining, queue, lives, phase: "complete", feedback: `Defence over. ${feedback}` };
        if (!moved.remaining.length) return finishWave({ ...current, lives }, moved.remaining, queue, feedback);
        return { ...current, notes: moved.remaining, queue, lives, selectedId: selectDefenceTarget(moved.remaining, current.selectedId, 1), feedback };
      });
    });
    const selected = run.notes.find((note) => note.id === run.selectedId) ?? null;
    const lifeText = configuredLives === 0 ? "Practice" : `Lives ${run.lives}`;
    const options = [
      "reading.defenceInputMode", "reading.inputMode", source !== "letters" && "reading.exactOctave",
      "reading.defenceLives", "reading.clef", "reading.accidentals", "reading.rangeLowMidi", "reading.rangeHighMidi",
      "reading.defenceWaveStartNotes", "reading.defenceQueuePreview",
    ];
    return (
      <>
        <Widget id="game" className="reading-game note-defence">
          <PageHeader title="Note Defence" trailing={<div className="num">Score {run.score} · Wave {run.wave} · {lifeText} · Best {best ?? 0}</div>} />
          <p className="hint">Stop each staff note before it reaches the launcher. Later waves are larger and faster.</p>
          {run.phase === "idle" ? (
            <div className="reading-ready">
              <strong>{mode === "launcher" ? "Aim, match the loaded color, and fire." : "Play or name any visible matching note."}</strong>
              <Button size="lg" icon="play" onPress={start}>Start defence</Button>
            </div>
          ) : (
            <>
              <div className="note-defence-stage">
                <ReadingNotation
                notes={run.notes}
                wave
                label="Note Defence moving staff"
                selectedId={run.selectedId}
                onSelect={run.phase === "playing" ? (id) => setRun((current) => ({ ...current, selectedId: id })) : undefined}
                />
                <canvas ref={canvas} className="note-defence-canvas" aria-hidden="true" />
                {run.phase === "break" && <div className="note-defence-break">Wave {run.wave + 1} incoming…</div>}
              </div>
              {mode === "launcher" ? (
                <div className="note-defence-controls">
                <div className="note-defence-queue" role="list" aria-label="Loaded answer queue">
                  {run.queue.slice(0, previewCount).map((answer, index) => (
                    <div key={`${answer.midi}-${index}`} role="listitem">
                      <button
                        type="button"
                        className={index === 0 ? "is-loaded" : ""}
                        style={{ "--answer-color": noteColor(noteColors, answer.midi) } as CSSProperties}
                        disabled={run.phase !== "playing"}
                        onClick={index === 0 ? fire : () => setRun((current) => ({ ...current, queue: rotateDefenceQueue(current.queue) }))}
                        aria-label={`${index === 0 ? "Fire loaded" : `Queue position ${index + 1}`} ${defenceAnswerName(answer)}`}
                      >
                        <strong>{defenceAnswerName(answer)}</strong><small>{index === 0 ? "Loaded" : `Next ${index}`}</small>
                      </button>
                    </div>
                  ))}
                </div>
                <div className="note-defence-actions">
                  <Button disabled={run.phase !== "playing" || !selected} onPress={fire}>Fire</Button>
                  <Button variant="ghost" disabled={run.phase !== "playing" || run.queue.length < 2} onPress={() => setRun((current) => ({ ...current, queue: rotateDefenceQueue(current.queue), feedback: "Loaded answer swapped." }))}>Swap</Button>
                  <span>{selected ? `Aiming at ${readingNoteName(selected, true)}` : "Waiting for the next wave"}</span>
                </div>
                </div>
              ) : <DirectInput enabled={run.phase === "playing"} onAnswer={direct} />}
              <div className="reading-feedback" aria-live="polite">{run.feedback}</div>
              {run.phase === "complete" && <Button size="lg" icon="play" onPress={start}>Play again</Button>}
            </>
          )}
        </Widget>
        {(run.phase === "idle" || run.phase === "complete") && (
          <Widget id="options" className="game-options">
            <ToolOptions ids={options} />
          </Widget>
        )}
      </>
    );
  }
