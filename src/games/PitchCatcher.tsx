import { pageKeyBlocked } from "../lib/shortcuts";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { playPreview, stopPreview } from "../audio/instruments";
import { Button } from "../components/ui/controls";
import { Widget } from "../widgets/WidgetPage";
import { PageHeader } from "../components/ui/primitives";
import { useBestScore } from "../lib/useBestScore";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { SCORE_KEYS } from "../lib/scoreKeys";
import { noteLabel } from "../lib/tuner";
import { getAppSetting, setAppSetting, useAppSetting, resolveAppSetting } from "../settings/appSettings";
import { noteColor } from "../settings/noteColors";
import { SettingRow, ToolOptions } from "../components/ui/ToolOptions";
import { makePitchQuestion, nextChoiceCount, type PitchQuestion } from "./pitchCatcherLogic";
function newQuestion(): PitchQuestion {
  return makePitchQuestion(
    getAppSetting("voice.rangeLowMidi"),
    getAppSetting("voice.rangeHighMidi"),
    getAppSetting("pitchCatcher.choiceCount"),
    Array.from({ length: 64 }, () => Math.random()),
    getAppSetting("pitchCatcher.notePitchClasses"),
    getAppSetting("pitchCatcher.octaves") === "range",
  );
}
export function PitchCatcher() {
  const choiceCount = useAppSetting("pitchCatcher.choiceCount");
  const fallSeconds = useAppSetting("pitchCatcher.fallSeconds");
  const noteColors = useAppSetting("notes.colorMap");
  const [question, setQuestion] = useState<PitchQuestion | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const timer = useRef<number | null>(null);
  // Best = most catches in one sitting (scores.best["catcher"]).
  const [best, recordBest] = useBestScore(SCORE_KEYS.catcher);
  const hear = (midi = question?.targetMidi) => {
    if (midi === undefined) return;
    playPreview([{ midi, start: 0, duration: getAppSetting("preview.noteSeconds") }]);
  };
  const next = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    const created = newQuestion();
    setQuestion(created);
    setPicked(null);
    timer.current = window.setTimeout(() => hear(created.targetMidi), 80);
  };
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    stopPreview();
  }, []);
  const choose = (midi: number) => {
    if (!question || picked !== null) return;
    setPicked(midi);
    const correct = midi === question.targetMidi;
    const nextStreak = correct ? streak + 1 : 0;
    setStreak(nextStreak);
    if (correct) {
      const nextScore = score + 1;
      setScore(nextScore);
      recordBest(nextScore);
    }
    const nextCount = nextChoiceCount(
      choiceCount,
      nextStreak,
      resolveAppSetting("pitchCatcher.autoAdvance"),
      getAppSetting("pitchCatcher.advanceStreak"),
    );
    if (nextCount !== choiceCount) {
      setAppSetting("pitchCatcher.choiceCount", nextCount);
      setStreak(0);
    }
  };
  // Page keys (listed in the ? sheet and the Esc dashboard); the handler is just below.
  usePageShortcuts("Pitch Catcher", [
    { keys: ["1–4"], label: "Catch the first … fourth falling note" },
    { keys: ["R"], label: "Hear the pitch again" },
  ]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!question || picked !== null || pageKeyBlocked(event, { repeat: true, handled: false })) return;
      const index = Number(event.key) - 1;
      if (index >= 0 && index < question.choices.length) choose(question.choices[index]);
      if (event.key.toLowerCase() === "r") hear();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  return (
    <>
      <Widget id="game" className="pitch-catcher">
        <PageHeader
          title="Pitch Catcher"
          trailing={
            <div className="pitch-catcher-score num">
              Score <strong>{score}</strong> · Streak <strong>{streak}</strong> · Best <strong>{best ?? 0}</strong>
            </div>
          }
        />
        <p className="hint">Hear one pitch, then catch the matching colored note as the choices fall.</p>
        {!question ? (
          <div className="pitch-catcher-ready">
            <div className="pitch-catcher-orb" aria-hidden="true">♪</div>
            <h3>Ready to listen?</h3>
            <p>The first round plays as soon as you start. Click a falling note or use keys 1–4.</p>
            <Button size="lg" icon="play" onPress={next}>Start catching</Button>
          </div>
        ) : (
          <>
            <div className="pitch-catcher-prompt">
              <Button variant="ghost" icon="play" shortcut={["R"]} onPress={() => hear()}>Hear pitch again</Button>
              {picked !== null && (
                <p className={picked === question.targetMidi ? "is-correct" : "is-wrong"} aria-live="polite">
                  {picked === question.targetMidi ? `Caught it — ${noteLabel(question.targetMidi)}` : `That was ${noteLabel(question.targetMidi)}`}
                </p>
              )}
            </div>
            <div className={`pitch-catcher-arena${picked === null ? " is-falling" : " is-caught"}`} role="group" aria-label="Pitch choices">
              <div className="pitch-catcher-sky" aria-hidden="true">Listen, then catch</div>
              <div className="pitch-catcher-catch-line" aria-hidden="true" />
              {question.choices.map((midi, index) => {
                const answered = picked !== null;
                const tone = answered && midi === question.targetMidi ? " is-answer" : answered && midi === picked ? " is-missed" : "";
                const style = {
                  "--catcher-color": noteColor(noteColors, midi),
                  "--catcher-left": `${((index + 0.5) / question.choices.length) * 100}%`,
                  "--catcher-delay": `${index * 0.12}s`,
                  "--catcher-fall": `${fallSeconds}s`,
                } as CSSProperties;
                return (
                  <button key={midi} type="button" style={style} className={`pitch-catcher-choice${tone}`} disabled={answered} onClick={() => choose(midi)}>
                    <kbd>{index + 1}</kbd><strong>{noteLabel(midi)}</strong>
                  </button>
                );
              })}
            </div>
            {picked !== null && (
              <div className="pitch-catcher-reveal" aria-label="Caught pitch colors">
                <span><i style={{ background: noteColor(noteColors, picked) }} />Caught {noteLabel(picked)}</span>
                <span><i style={{ background: noteColor(noteColors, question.targetMidi) }} />Heard {noteLabel(question.targetMidi)}</span>
              </div>
            )}
            {picked !== null && <Button size="lg" icon="play" onPress={next}>Next pitch</Button>}
          </>
        )}
      </Widget>
      {(question === null || picked !== null) && (
        <Widget id="options" className="game-options">
          <ToolOptions>
            <SettingRow id="pitchCatcher.choiceCount" />
            <SettingRow id="pitchCatcher.autoAdvance" />
            <SettingRow id="pitchCatcher.fallSeconds" />
            <SettingRow id="pitchCatcher.octaves" />
            <SettingRow id="pitchCatcher.notePitchClasses" />
          </ToolOptions>
        </Widget>
      )}
    </>
  );
}
