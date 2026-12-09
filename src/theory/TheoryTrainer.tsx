// Theory: four topics (Notes, Intervals, Scales, Chords) on one shared exercise
// (docs/projects/practice-lab/CONSOLIDATION.md). Compact for small screens: the topic tabs
// and score share one header row, and every option lives in a drawer that collapses to a
// one-line summary once chosen.

import { useEffect, useRef, useState } from "react";
import { Button, Segmented } from "../components/ui/controls";
import { Field, Select } from "../components/ui/primitives";
import { InputGate, useEnsureInput } from "../components/InputGate";
import { useUi } from "../components/UiContext";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { SETTINGS, type AppSettingId, type TheoryChordSource, type TheoryClef, type TheoryKeyMode, type TheoryListenInput, type TheoryTopic } from "../settings/registry";
import { SettingRow } from "../components/ui/ToolOptions";
import { useExplain } from "../explain/ExplainContext";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { isInPopover } from "../components/ui/Popover";
import { WidgetsProvider } from "../widgets/WidgetPage";
import { LESSONS } from "./lessons";
import { TheoryExercise } from "./TheoryExercise";
import { useOpenedChordSet } from "./useOpenedChordSet";
import { LEVELS, TOPIC_ANSWERS_ID, applyLevel, currentLevel, useTheoryTopic } from "./useTheoryTopic";
import "./theory.css";

const TOPICS: { value: TheoryTopic; label: string }[] = [
  { value: "notes", label: "Notes" },
  { value: "intervals", label: "Intervals" },
  { value: "scales", label: "Scales" },
  { value: "chords", label: "Chords" },
];

/** Pool settings shown first in each topic's options; everything else is under “More”. */
const TOPIC_POOLS: Record<TheoryTopic, AppSettingId[]> = {
  notes: ["practice.theory.notes.names", "practice.theory.notes.maxLedger", "practice.theory.rangeLowMidi", "practice.theory.rangeHighMidi", "practice.theory.notes.pianoOctave"],
  intervals: ["practice.theory.intervals.set", "practice.theory.intervals.directions", "practice.theory.intervals.roots", "practice.theory.rangeLowMidi", "practice.theory.rangeHighMidi", "practice.theory.doubleAccidentals"],
  scales: ["practice.theory.scales.kinds", "practice.theory.scales.tonics", "practice.theory.scales.maxAccidentals", "practice.theory.scales.direction"],
  chords: ["practice.theory.chordRoots", "practice.theory.accidentals", "practice.theory.chordQualities", "practice.theory.inversions", "practice.theory.rareRoots", "practice.theory.doubleAccidentals", "practice.theory.chordVoicingMatch", "practice.theory.chordSetOrder"],
};
const COMMON: AppSettingId[] = ["practice.theory.panelDoubleClick", "practice.theory.choiceCount", "practice.theory.enharmonicAnswers", "practice.theory.explainOnMistake", "practice.theory.autoNextMs", "practice.theory.soundPanel", "practice.theory.keyboardNoteColors"];

const KEY_TONICS = (SETTINGS.find((d) => d.id === "practice.theory.chordKeyTonic") as { options: { value: string; label: string }[] }).options;
const LABEL: Record<string, string> = { staff: "Staff", name: "Name", piano: "Piano", sound: "Sound" };


const openOptions = () => setAppSetting("practice.theory.optionsOpen", true);

/** Theory on the shared page layout ("theory"): panels, dashboard; its page settings are the Options drawer. */
export function TheoryTrainer() {
  return (
    <WidgetsProvider page="theory" onPageSettings={openOptions}>
      <TheoryTrainerBody />
    </WidgetsProvider>
  );
}

function TheoryTrainerBody() {
  const openedSet = useOpenedChordSet();
  const topicSetting = useAppSetting("practice.theory.topic");
  // Opening a song or chord from the Library goes straight to Chords.
  useEffect(() => {
    if (openedSet.loading || openedSet.opened) setAppSetting("practice.theory.topic", "chords");
  }, [openedSet.loading, openedSet.opened]);
  const topic: TheoryTopic = openedSet.loading || openedSet.opened ? "chords" : topicSetting;

  const clef = useAppSetting("practice.theory.clef");
  const listening = useAppSetting("practice.theory.listening");
  const listenInput = useAppSetting("practice.theory.listenInput");
  const soundOn = useAppSetting("practice.theory.soundPanel");
  const optionsOpen = useAppSetting("practice.theory.optionsOpen");
  const source = useAppSetting("practice.theory.chordSource");
  const keyTonic = useAppSetting("practice.theory.chordKeyTonic");
  const keyMode = useAppSetting("practice.theory.chordKeyMode");
  const keySevenths = useAppSetting("practice.theory.chordKeySevenths");
  const ensureInput = useEnsureInput();
  const ui = useUi();
  const explain = useExplain();
  const openLesson = () => explain.open(LESSONS[topic], { focus: true });
  const [score, setScore] = useState({ solved: 0, tries: 0, firstTry: 0, questions: 0 });
  const firstAttempt = useRef(true);
  // Page shortcuts: [ ] switch topic, O toggles Options, L opens the topic lesson, Esc closes Options (and doesn't go Back).
  const pageKeys = useRef<(e: KeyboardEvent) => void>(() => undefined);
  pageKeys.current = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || isInPopover(e.target)) return;
    const t = e.target instanceof HTMLElement ? e.target : null;
    if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.key === "Escape" && optionsOpen) {
      e.preventDefault();
      setAppSetting("practice.theory.optionsOpen", false);
      return;
    }
    if (!getAppSetting("practice.theory.letterShortcuts")) return;
    if (e.key === "[" || e.key === "]") {
      e.preventDefault();
      const i = TOPICS.findIndex((x) => x.value === topic);
      const nextTopic = TOPICS[(i + (e.key === "]" ? 1 : TOPICS.length - 1)) % TOPICS.length].value;
      if (openedSet.opened) openedSet.close();
      setAppSetting("practice.theory.topic", nextTopic);
    } else if (e.key.toLowerCase() === "l") {
      e.preventDefault();
      openLesson();
    } else if (e.key.toLowerCase() === "o") {
      e.preventDefault();
      setAppSetting("practice.theory.optionsOpen", !optionsOpen);
    }
  };
  // What the shortcut sheet (?) lists first on this page. Keep in step with the handlers here and in TheoryExercise.
  const letterKeys = useAppSetting("practice.theory.letterShortcuts");
  usePageShortcuts("Theory", [
    { keys: ["1–9"], label: "Choose an answer (in panel order)" },
    { keys: ["Enter"], label: "Next question, or check the keys you played" },
    { keys: ["Shift", "E"], label: "Explain this question" },
    { keys: ["⌫"], label: "Clear the keys you played" },
    ...(letterKeys
      ? [
          { keys: ["H"], label: "Hear the question (also Space)" },
          { keys: ["S"], label: "Skip" },
          { keys: ["W"], label: "Why was that wrong" },
          { keys: ["L"], label: "Topic lesson" },
          { keys: ["[", "]"], label: "Previous / next topic" },
          { keys: ["O"], label: "Options" },
        ]
      : []),
  ]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => pageKeys.current(e);
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, []);
  const runtime = useTheoryTopic(topic, openedSet.opened);
  useAppSetting(TOPIC_ANSWERS_ID[topic]); // re-render when answer panels change
  // Level shown in the summary/presets (recomputed on every render from the live settings).
  const level = currentLevel(topic, getAppSetting);

  const listenWith = (on: boolean, input: TheoryListenInput) => {
    setAppSetting("practice.theory.listening", on);
    setAppSetting("practice.theory.listenInput", input);
    if (on && input === "microphone") void ensureInput();
  };

  const levelLabel = LEVELS[topic].find((l) => l.id === level)?.label ?? "Custom";
  const sourceText = topic !== "chords" ? "" : openedSet.opened ? ` · ${openedSet.opened.kind === "song" ? "song" : "chord"}: ${openedSet.opened.title}` : source === "key" ? ` · key of ${keyTonic.replace("#", "♯").replace("b", "♭")} ${keyMode}${keySevenths ? " (7ths)" : ""}` : "";
  const summary = `${levelLabel}${sourceText} · ${LABEL[runtime.prompt]} → ${runtime.answers.filter((a) => a !== runtime.prompt && (a !== "sound" || soundOn)).map((a) => LABEL[a]).join(", ") || "—"} · ${clef} staff`;

  return (
    <section className="theory-trainer" aria-label="Theory trainer">
      <div className="theory-topbar">
        <h2 className="theory-title">Theory</h2>
        <Segmented<TheoryTopic> label="Topic" value={topic} options={TOPICS} onChange={(v) => { if (openedSet.opened) openedSet.close(); setAppSetting("practice.theory.topic", v); }} />
        <button type="button" className="theory-options-summary" title={`${summary} — click to change (O)`} onClick={() => setAppSetting("practice.theory.optionsOpen", !optionsOpen)}>{summary}</button>
        <div className="theory-score" title="Questions solved on the first try, this session" aria-label={`${score.firstTry} of ${score.questions} first try`}>
          <strong>{score.firstTry}/{score.questions}</strong>
          <span> first try{score.questions ? ` · ${Math.round((100 * score.firstTry) / score.questions)}%` : ""}</span>
        </div>
        <Button size="sm" variant="ghost" className="theory-lesson-toggle" title={`${LESSONS[topic].title}: a short lesson with diagrams and sounds (L)`} onPress={openLesson}>
          Lesson
        </Button>
        <Button
          size="sm"
          variant={optionsOpen ? "solid" : "ghost"}
          icon="settings"
          className="theory-options-toggle"
          aria-expanded={optionsOpen}
          title="Theory options: what to practise, levels, and how answers work"
          onPress={() => setAppSetting("practice.theory.optionsOpen", !optionsOpen)}
        >
          Options
        </Button>
      </div>

      <InputGate needs={{ mic: listening && listenInput === "microphone" }} purpose="hear your answers" action="Listen to me" />

      <div className="theory-options" data-open={optionsOpen} hidden={!optionsOpen && !openedSet.loading && !openedSet.error && !openedSet.opened}>
        {openedSet.loading && <p className="hint" role="status">Opening chords…</p>}
        {openedSet.error && <p className="hint" role="status">{openedSet.error}</p>}
        {openedSet.opened && (
          <div className="pl-row theory-source">
            <span>
              {openedSet.opened.kind === "song" ? "Song" : "Library chord"}: <strong>{openedSet.opened.title}</strong>
              {openedSet.opened.origin === "notes" && <span className="hint"> · chords read from the written notes (no chord symbols in this score)</span>}
            </span>
            <Button size="sm" variant="ghost" onPress={openedSet.close}>Back to my chord settings</Button>
          </div>
        )}
        {optionsOpen && (
          <div className="theory-options-body">
            <div className="pl-row theory-options-row">
              <Segmented<string> label="Level" help="Presets for what this topic asks. Changing any option below makes it Custom." value={level} options={[...LEVELS[topic].map((l) => ({ value: l.id, label: l.label })), { value: "custom", label: "Custom" }]} onChange={(id) => id !== "custom" && applyLevel(topic, id)} />
              <Segmented<TheoryClef> label="Staff" help="Grand staff, or only treble or bass clef." value={clef} options={[{ value: "grand", label: "Grand" }, { value: "treble", label: "Treble" }, { value: "bass", label: "Bass" }]} onChange={(v) => setAppSetting("practice.theory.clef", v)} />
              <Button size="sm" variant="toggle" pressed={listening} icon="mic" title="Answer by playing MIDI or singing/playing to the microphone" onPress={() => listenWith(!listening, listenInput)}>Listen to me</Button>
              {listening && <Segmented<TheoryListenInput> label="Listen with" value={listenInput} options={[{ value: "midi", label: "MIDI" }, { value: "microphone", label: "Mic" }]} onChange={(v) => listenWith(true, v)} />}
            </div>
            {topic === "chords" && !openedSet.opened && (
              <div className="pl-row theory-options-row">
                <Segmented<TheoryChordSource> label="Chords from" value={source} options={[{ value: "mix", label: "Settings mix" }, { value: "key", label: "A key" }]} onChange={(v) => setAppSetting("practice.theory.chordSource", v)} />
                {source === "key" && (
                  <>
                    <Field label="Key" className="pl-field">
                      <Select className="pl-input" value={keyTonic} onChange={(v) => setAppSetting("practice.theory.chordKeyTonic", v)} options={KEY_TONICS} />
                    </Field>
                    <Segmented<TheoryKeyMode> label="Mode" value={keyMode} options={[{ value: "major", label: "Major" }, { value: "minor", label: "Minor" }]} onChange={(v) => setAppSetting("practice.theory.chordKeyMode", v)} />
                    <Button size="sm" variant="toggle" pressed={keySevenths} onPress={() => setAppSetting("practice.theory.chordKeySevenths", !keySevenths)}>Sevenths</Button>
                  </>
                )}
              </div>
            )}
            <div className="theory-options-grid">
              {TOPIC_POOLS[topic].map((id) => <SettingRow key={id} id={id} />)}
              <SettingRow id={TOPIC_ANSWERS_ID[topic]} />
              <SettingRow id="practice.theory.solveWhen" />
            </div>
            <details className="theory-options-more">
              <summary>More options</summary>
              <div className="theory-options-grid">
                {COMMON.map((id) => <SettingRow key={id} id={id} />)}
                {topic === "chords" && <SettingRow id="practice.theory.minorKeyChords" />}
              </div>
            </details>
            <div className="pl-row">
              <Button size="sm" variant="solid" onPress={() => setAppSetting("practice.theory.optionsOpen", false)}>Done</Button>
              <Button size="sm" variant="ghost" title="Every Practice setting, in Advanced settings" onPress={() => ui.openAdvancedSettings("practice")}>All Practice settings…</Button>
            </div>
          </div>
        )}
      </div>

      <div className="theory-card">
        <TheoryExercise
          key={topic}
          adapter={runtime.adapter}
          adapterKey={runtime.adapterKey}
          prompt={runtime.prompt}
          onPrompt={runtime.setPrompt}
          answers={runtime.answers}
          soundOn={soundOn}
          afterSolve={runtime.afterSolve}
          onAttempt={(solved) => {
            const first = firstAttempt.current;
            firstAttempt.current = false;
            setScore((v) => ({ solved: v.solved + (solved ? 1 : 0), tries: v.tries + 1, firstTry: v.firstTry + (first && solved ? 1 : 0), questions: v.questions + (first ? 1 : 0) }));
          }}
          onQuestion={() => {
            firstAttempt.current = true;
          }}
        />
      </div>
    </section>
  );
}
