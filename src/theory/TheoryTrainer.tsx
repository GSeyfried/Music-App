import { useEffect, useMemo, useState } from "react";
import { evenNotes, playPreview } from "../audio/instruments";
import { usePreviewToggle } from "../audio/usePreviewToggle";
import { Button, Segmented } from "../components/ui/controls";
import { Field, PageHeader, Select } from "../components/ui/primitives";
import { InputGate, useEnsureInput } from "../components/InputGate";
import { noteLabel } from "../lib/tuner";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { type TheoryClef, type TheoryListenInput } from "../settings/registry";
import { DigitalKeyboard, keyStatesFrom } from "../components/DigitalKeyboard";
import { TheoryStaff } from "./TheoryStaff";
import { ChordTranslation } from "./ChordTranslation";
import { useOpenedChordSet } from "./useOpenedChordSet";
import { useMicrophoneAnswer, useMidiAnswer } from "./theoryInput";
import {
  INTERVAL_NAMES,
  PITCH_CLASS_NAMES,
  SCALE_PRESETS,
  THEORY_MODES,
  choicesAround,
  pitchClass,
  randomNote,
  scaleMidi,
  scaleSpelled,
  type TheoryMode,
} from "./trainerLogic";
import "./theory.css";

type Feedback = { complete: boolean; text: string } | null;

function Answer({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return <p className="theory-feedback" data-complete={feedback.complete} role="status">{feedback.text}</p>;
}

export function TheoryTrainer() {
  const openedSet = useOpenedChordSet();
  // Opening a song or chord from the Library goes straight to chord practice.
  const [mode, setMode] = useState<TheoryMode>(() => (openedSet.loading || openedSet.opened ? "chordInversions" : "noteMatch"));
  useEffect(() => {
    if (openedSet.loading || openedSet.opened) setMode("chordInversions");
  }, [openedSet.loading, openedSet.opened]);
  const clef = useAppSetting("practice.theory.clef");
  const answerMode = useAppSetting("practice.theory.answerMode");
  const lowSetting = useAppSetting("practice.theory.rangeLowMidi");
  const highSetting = useAppSetting("practice.theory.rangeHighMidi");
  const keyboardNoteColors = useAppSetting("practice.theory.keyboardNoteColors");
  const listening = useAppSetting("practice.theory.listening");
  const listenInput = useAppSetting("practice.theory.listenInput");
  // Opening Theory never starts the mic; "Listen to me" with the mic does (input.autoStartOnAction).
  const ensureInput = useEnsureInput();
  const listenWith = (on: boolean, input: TheoryListenInput) => {
    setAppSetting("practice.theory.listening", on);
    setAppSetting("practice.theory.listenInput", input);
    if (on && input === "microphone") void ensureInput();
  };
  const range: [number, number] = clef === "treble" ? [Math.max(60, lowSetting), highSetting] : clef === "bass" ? [lowSetting, Math.min(60, highSetting)] : [lowSetting, highSetting];
  const [note, setNote] = useState(() => randomNote(range[0], range[1], null));
  const [constructed, setConstructed] = useState(60);
  const [scaleIndex, setScaleIndex] = useState(0);
  const [interval, setInterval] = useState({ root: 60, semitones: 7 });
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [score, setScore] = useState({ solved: 0, tries: 0 });
  const preview = usePreviewToggle();
  const playing = preview.playing;
  const [scaleProgress, setScaleProgress] = useState(0);
  const [listenStatus, setListenStatus] = useState("");

  const scale = SCALE_PRESETS[scaleIndex % SCALE_PRESETS.length];
  const scaleNotes = useMemo(() => scaleMidi(scale), [scale]);
  const scaleWritten = useMemo(() => scaleSpelled(scale), [scale]);
  const scaleChoices = useMemo(() => choicesAround(SCALE_PRESETS, scale, 4), [scale]);
  const intervalChoices = useMemo(() => choicesAround([...INTERVAL_NAMES], INTERVAL_NAMES[interval.semitones], 6), [interval]);

  const respond = (complete: boolean, text: string) => {
    if (feedback?.complete) return;
    setFeedback({ complete, text });
    setScore((value) => ({ solved: value.solved + (complete ? 1 : 0), tries: value.tries + 1 }));
  };

  const next = () => {
    setFeedback(null);
    setScaleProgress(0);
    setListenStatus("");
    if (mode === "noteMatch" || mode === "noteConstruct") {
      const nextNote = randomNote(range[0], range[1], note);
      setNote(nextNote);
      setConstructed(nextNote < 60 ? 48 : 60);
    } else if (mode === "scaleIdentify") {
      setScaleIndex((value) => (value + 1 + Math.floor(Math.random() * (SCALE_PRESETS.length - 1))) % SCALE_PRESETS.length);
    } else if (mode === "intervalIdentify") {
      const semitones = Math.floor(Math.random() * 13);
      const root = 48 + Math.floor(Math.random() * (72 - 48 - semitones));
      setInterval({ root, semitones });
    }
  };

  useEffect(() => {
    setFeedback(null);
    preview.stop();
    setScaleProgress(0);
    setListenStatus("");
  }, [mode]);

  useEffect(() => {
    setNote((previous) => randomNote(range[0], range[1], previous));
    setFeedback(null);
  }, [range[0], range[1]]);

  const answerNote = (midi: number, pitchOnly = false) => {
    if (mode !== "noteMatch" || feedback?.complete) return;
    const correct = pitchOnly ? pitchClass(midi) === pitchClass(note) : midi === note;
    respond(correct, correct ? `You found it — ${noteLabel(note)}.` : `Keep going — that was ${noteLabel(midi)}. Aim for ${noteLabel(note)}.`);
  };
  const performedNote = (midi: number, source: TheoryListenInput) => {
    if (feedback?.complete) return;
    if (mode === "scalePractice" && listening && listenInput === source) {
      const expected = scaleNotes[scaleProgress];
      if (midi !== expected) {
        setListenStatus(`Heard ${noteLabel(midi)} — try ${noteLabel(expected)}.`);
        return;
      }
      const nextProgress = scaleProgress + 1;
      setScaleProgress(nextProgress);
      setListenStatus(nextProgress === scaleNotes.length ? `Complete — ${scale.label}.` : `${nextProgress} of ${scaleNotes.length} · next ${noteLabel(scaleNotes[nextProgress])}`);
      if (nextProgress === scaleNotes.length) respond(true, `Complete — you played ${scale.label}.`);
      return;
    }
    if (mode === "noteConstruct") setConstructed(midi);
    else answerNote(midi);
  };
  useMidiAnswer((midi) => performedNote(midi, "midi"));
  useMicrophoneAnswer(
    listening && listenInput === "microphone",
    (midi) => performedNote(midi, "microphone"),
    () => undefined,
  );

  useEffect(() => {
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
      const index = ["c", "d", "e", "f", "g", "a", "b"].indexOf(event.key.toLowerCase());
      if (index < 0 || mode !== "noteMatch") return;
      const naturalPc = [0, 2, 4, 5, 7, 9, 11][index];
      answerNote(naturalPc, true);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const startAgain = () => {
    setFeedback(null);
    setScaleProgress(0);
    setListenStatus("");
  };
  const goBack = () => {
    setFeedback(null);
    setScaleProgress((value) => Math.max(0, value - 1));
    setListenStatus("");
  };
  const pressKeyboard = (midi: number) => {
    playPreview([{ midi, start: 0, duration: 0.7 }]);
    if (mode === "noteConstruct") setConstructed(midi);
    else if (mode === "scalePractice") {
      if (listening) performedNote(midi, listenInput);
    } else answerNote(midi);
  };
  const playScale = () => preview.toggle(() => evenNotes(scaleNotes, getAppSetting("practice.scale.defaultBpm"), 1, getAppSetting("practice.scale.noteGate")));

  const notation = mode === "scalePractice" || mode === "scaleIdentify" ? scaleNotes : mode === "intervalIdentify" ? [interval.root, interval.root + interval.semitones] : [mode === "noteConstruct" ? constructed : note];

  return (
    <section className="theory-trainer" aria-label="Theory trainer">
      <PageHeader
        className="theory-header"
        eyebrow="Practice"
        title="Read it. Name it. Build it."
        trailing={
          <div className="theory-score" aria-label={`${score.solved} solved in ${score.tries} tries`}>
            <strong>{score.solved}</strong><span> solved · {score.tries} tries</span>
          </div>
        }
      />
      <InputGate needs={{ mic: listening && listenInput === "microphone" }} purpose="hear your answers" action="Listen to me" />

      <div className="theory-toolbar">
        <Field label="Exercise" className="pl-field">
          <Select<TheoryMode> className="pl-input" value={mode} onChange={setMode} options={THEORY_MODES} />
        </Field>
        <Segmented<TheoryClef>
          label="Staff"
          value={clef}
          options={[{ value: "grand", label: "Grand" }, { value: "treble", label: "Treble" }, { value: "bass", label: "Bass" }]}
          onChange={(value) => setAppSetting("practice.theory.clef", value)}
        />
        <Button
          variant="toggle"
          pressed={listening}
          icon="mic"
          onPress={() => listenWith(!listening, listenInput)}
        >
          Listen to me
        </Button>
        {listening && (
          <Segmented<TheoryListenInput>
            label="Listen with"
            value={listenInput}
            options={[{ value: "midi", label: "MIDI" }, { value: "microphone", label: "Mic" }]}
            onChange={(value) => listenWith(true, value)}
          />
        )}
      </div>

      <div className="theory-card">
        <div className="theory-prompt">
          {mode === "noteMatch" && <><span>Match this note</span><strong>Use a letter, piano key, computer key A–G, or connected MIDI.</strong></>}
          {mode === "chordInversions" && <><span>Read it, name it, play it</span><strong>One panel shows the chord; answer in the others.</strong></>}
          {mode === "scalePractice" && <><span>Scale preset</span><strong>{scale.label}</strong></>}
          {mode === "scaleIdentify" && <><span>Name this scale</span><strong>Choose the tonic and scale type.</strong></>}
          {mode === "intervalIdentify" && <><span>Name this interval</span><strong>Read from the lower note upward.</strong></>}
          {mode === "noteConstruct" && <><span>Construct this note</span><strong>{noteLabel(note)}</strong></>}
        </div>

        {mode === "scalePractice" && (
          <Field label="Preset" className="pl-field theory-preset">
            <Select className="pl-input" value={String(scaleIndex)} onChange={(v) => setScaleIndex(Number(v))} options={SCALE_PRESETS.map((item, index) => ({ value: String(index), label: item.label }))} />
          </Field>
        )}

        {mode === "chordInversions" ? <>
          {openedSet.loading && <p className="hint" role="status">Opening chords…</p>}
          {openedSet.error && <p className="hint" role="status">{openedSet.error}</p>}
          <ChordTranslation opened={openedSet.opened} onCloseOpened={openedSet.close} onAttempt={(solved) => setScore((value) => ({ solved: value.solved + (solved ? 1 : 0), tries: value.tries + 1 }))} />
        </> : <TheoryStaff
          midis={notation}
          pitches={mode === "scalePractice" || mode === "scaleIdentify" ? scaleWritten : undefined}
          clef={clef}
          label={`${THEORY_MODES.find((item) => item.value === mode)?.label} notation`}
        />}

        {mode === "noteMatch" && (answerMode === "both" || answerMode === "letters") && (
          <div className="theory-letter-grid" role="group" aria-label="Note letters">
            {PITCH_CLASS_NAMES.map((name, pc) => <Button key={name} variant="outline" onPress={() => answerNote(pc, true)}>{name}</Button>)}
          </div>
        )}

        {mode === "scaleIdentify" && (
          <div className="theory-choice-grid">
            {scaleChoices.map((choice) => <Button key={choice.label} variant="outline" disabled={!!feedback?.complete} onPress={() => respond(choice === scale, choice === scale ? `You found it — ${scale.label}.` : `Keep looking — compare the tonic and the notes that make this ${scale.kind === "major" ? "major" : "minor or modal"}.`)}>{choice.label}</Button>)}
          </div>
        )}

        {mode === "intervalIdentify" && (
          <div className="theory-choice-grid">
            {intervalChoices.map((choice) => <Button key={choice} variant="outline" disabled={!!feedback?.complete} onPress={() => respond(choice === INTERVAL_NAMES[interval.semitones], choice === INTERVAL_NAMES[interval.semitones] ? `You found it — ${choice}.` : "Keep looking — count the staff steps from the lower note, then check whether the upper note makes it major, minor, or perfect.")}>{choice}</Button>)}
          </div>
        )}

        {(mode === "noteConstruct" || mode === "scalePractice" || (mode === "noteMatch" && (answerMode === "both" || answerMode === "piano"))) && (
          <DigitalKeyboard
            states={keyStatesFrom({
              playback: playing && mode === "scalePractice" ? scaleNotes : [],
              target: playing ? [] : mode === "scalePractice" && listening && scaleProgress < scaleNotes.length ? [scaleNotes[scaleProgress]] : feedback ? [note] : [],
              pressed: mode === "noteConstruct" ? [constructed] : mode === "scalePractice" ? scaleNotes.slice(0, scaleProgress) : [],
            })}
            low={43}
            high={77}
            labels="all"
            useNoteColors={keyboardNoteColors}
            onPress={pressKeyboard}
          />
        )}

        {mode === "noteConstruct" && <Button variant="solid" disabled={!!feedback?.complete} onPress={() => respond(constructed === note, constructed === note ? `You found it — ${noteLabel(note)}.` : `Keep going — you placed ${noteLabel(constructed)}. Move to ${noteLabel(note)}.`)}>Check note</Button>}
        {mode === "scalePractice" && <Button variant="outline" icon={playing ? "stop" : "play"} onPress={playScale}>{playing ? "Stop" : "Play scale"}</Button>}

        {(mode === "scalePractice" || mode === "noteConstruct") && (
          <div className="pl-row theory-recovery" aria-label="Practice recovery controls">
            {mode === "scalePractice" && <Button variant="ghost" disabled={scaleProgress === 0} onPress={goBack}>Back one note</Button>}
            <Button variant="ghost" icon="restart" onPress={startAgain}>Start from beginning</Button>
          </div>
        )}

        {listening && mode === "scalePractice" && <p className="hint theory-listen" role="status">{listenStatus || `Listening to your ${listenInput === "midi" ? "MIDI keyboard" : "microphone"}…`}</p>}

        <Answer feedback={feedback} />
        {feedback?.complete && <Button variant="solid" onPress={next}>Next question</Button>}
      </div>
    </section>
  );
}
