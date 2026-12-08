import { useEffect, useMemo, useRef, useState } from "react";
import { evenNotes, playPreview } from "../audio/instruments";
import { usePreviewToggle } from "../audio/usePreviewToggle";
import { Button, Segmented } from "../components/ui/controls";
import { Field, PageHeader, Select } from "../components/ui/primitives";
import { InputGate, useEnsureInput } from "../components/InputGate";
import { useLive } from "../engine/EngineContext";
import { useFrame } from "../lib/useFrame";
import { noteLabel } from "../lib/tuner";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import type { TheoryClef, TheoryListenInput } from "../settings/registry";
import type { ChordEvent } from "../engine/protocol";
import { DigitalKeyboard, keyStatesFrom } from "../components/DigitalKeyboard";
import { TheoryStaff } from "./TheoryStaff";
import { chordLongName, chordSymbol, chordToneNames, compareChord, CHORD_QUALITY_LABEL, type ChordQuality, type ChordSpec } from "../music/chords";
import { formatName, spellMidi, type Letter } from "../music/spelling";
import { chordChoices, chordPool, emptyPoolReason, gradeChordName, nextChordQuestion, type AccidentalKind, type ChordDirection, type ChordQuestion } from "./chordCurriculum";
import {
  INTERVAL_NAMES,
  PITCH_CLASS_NAMES,
  SCALE_PRESETS,
  THEORY_MODES,
  choicesAround,
  pitchClass,
  randomNote,
  sameNotes,
  scaleMidi,
  type TheoryMode,
} from "./trainerLogic";
import "./theory.css";

type Feedback = { complete: boolean; text: string } | null;

function useMidiAnswer(onNote: (midi: number) => void) {
  const live = useLive();
  const seen = useRef(live.midiTotal);
  const callback = useRef(onNote);
  callback.current = onNote;
  useFrame(() => {
    const fresh = live.midiTotal - seen.current;
    if (fresh <= 0) return;
    const count = Math.min(fresh, live.midi.length);
    for (let i = live.midi.length - count; i < live.midi.length; i++) {
      const event = live.midi.at(i) as { kind?: string; note?: number; velocity?: number } | undefined;
      if (event?.kind === "noteOn" && (event.velocity ?? 1) > 0 && event.note !== undefined) callback.current(event.note);
    }
    seen.current = live.midiTotal;
  });
}

function useMicrophoneAnswer(enabled: boolean, onNote: (midi: number) => void, onChord: (chord: ChordEvent) => void) {
  const live = useLive();
  const noteCallback = useRef(onNote);
  const chordCallback = useRef(onChord);
  const lastNote = useRef<number | null>(null);
  const chordAt = useRef(live.chordAt);
  noteCallback.current = onNote;
  chordCallback.current = onChord;
  useFrame((now) => {
    if (!enabled) {
      lastNote.current = null;
      chordAt.current = live.chordAt;
      return;
    }
    if (live.chord && live.chordAt > chordAt.current) {
      chordAt.current = live.chordAt;
      chordCallback.current(live.chord);
    }
    const frame = live.lastPitch;
    if (!frame || now - live.pitchAt > 180 || frame.midi === null || frame.clarity < 0.7) {
      lastNote.current = null;
      return;
    }
    const midi = Math.round(frame.midi);
    if (midi !== lastNote.current) {
      lastNote.current = midi;
      noteCallback.current(midi);
    }
  });
}

function Answer({ feedback }: { feedback: Feedback }) {
  if (!feedback) return null;
  return <p className="theory-feedback" data-complete={feedback.complete} role="status">{feedback.text}</p>;
}

export function TheoryTrainer() {
  const [mode, setMode] = useState<TheoryMode>("noteMatch");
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
  const chordRoots = useAppSetting("practice.theory.chordRoots");
  const accidentals = useAppSetting("practice.theory.accidentals");
  const chordQualities = useAppSetting("practice.theory.chordQualities");
  const inversions = useAppSetting("practice.theory.inversions");
  const directions = useAppSetting("practice.theory.exerciseDirections");
  const rareRoots = useAppSetting("practice.theory.rareRoots");
  const choiceCount = useAppSetting("practice.theory.choiceCount");
  const enharmonicAnswers = useAppSetting("practice.theory.enharmonicAnswers");
  const voicingMatch = useAppSetting("practice.theory.chordVoicingMatch");
  const chordPools = useMemo(
    () => ({ roots: chordRoots as Letter[], accidentals: accidentals as AccidentalKind[], qualities: chordQualities as ChordQuality[], inversions: inversions.map(Number), rareRoots }),
    [chordRoots, accidentals, chordQualities, inversions, rareRoots],
  );
  const pool = useMemo(() => chordPool(chordPools), [chordPools]);
  const bassTarget = () => (clef === "treble" ? 60 : clef === "bass" ? 48 : Math.random() < 0.5 ? 48 : 60);
  const makeChordQuestion = (previous: ChordSpec | null) => nextChordQuestion(pool, directions as ChordDirection[], bassTarget(), previous);
  const [chordQ, setChordQ] = useState<ChordQuestion | null>(() => makeChordQuestion(null));
  const [selected, setSelected] = useState<number[]>([]);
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
  const scaleChoices = useMemo(() => choicesAround(SCALE_PRESETS, scale, 4), [scale]);
  const intervalChoices = useMemo(() => choicesAround([...INTERVAL_NAMES], INTERVAL_NAMES[interval.semitones], 6), [interval]);
  const chord = chordQ?.chord ?? null;
  const direction = chordQ?.direction ?? "staffToKeyboard";
  const chordName = chord ? `${chordLongName(chord)} (${chordSymbol(chord)})` : "";
  const chordChoiceList = useMemo(
    () => (chord && direction === "staffToName" ? chordChoices(chord, pool, choiceCount, enharmonicAnswers === "strict") : []),
    [chordQ, choiceCount, enharmonicAnswers],
  );
  const commonName = (pc: number) => formatName(spellMidi(pc));
  /** Grade keys pressed for the current chord (staff→keys or name→keys). */
  const gradeKeys = (keys: number[]): { correct: boolean; text: string } => {
    if (!chord) return { correct: false, text: "" };
    const result = compareChord(keys, chord);
    const bass = formatName(chord.pitches[0]);
    const lenient = direction === "nameToKeyboard" || voicingMatch === "inversion";
    if (result.kind === "exact" || (result.kind === "voicing" && lenient)) return { correct: true, text: `You found it — ${chordName}.` };
    if (result.kind === "voicing") return { correct: false, text: "Right notes and bass — now match the written octaves on the staff." };
    if (result.kind === "inversion") return { correct: false, text: `Right chord, different inversion — put ${bass} in the bass.` };
    const heard = result.heard ? `You built ${commonName(result.heard.rootPc)} ${CHORD_QUALITY_LABEL[result.heard.quality]}. ` : "";
    return direction === "nameToKeyboard"
      ? { correct: false, text: `${heard}Keep going — ${chordSymbol(chord)} is spelled ${chordToneNames(chord.root, chord.quality).map(formatName).join(" – ")}, with ${bass} in the bass.` }
      : { correct: false, text: `${heard}Keep going — read each note's letter and accidental on the staff, lowest first.` };
  };

  const respond = (complete: boolean, text: string) => {
    if (feedback?.complete) return;
    setFeedback({ complete, text });
    setScore((value) => ({ solved: value.solved + (complete ? 1 : 0), tries: value.tries + 1 }));
  };

  const next = () => {
    setFeedback(null);
    setSelected([]);
    setScaleProgress(0);
    setListenStatus("");
    if (mode === "noteMatch" || mode === "noteConstruct") {
      const nextNote = randomNote(range[0], range[1], note);
      setNote(nextNote);
      setConstructed(nextNote < 60 ? 48 : 60);
    } else if (mode === "chordInversions") {
      setChordQ(makeChordQuestion(chord));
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
    setSelected([]);
    preview.stop();
    setScaleProgress(0);
    setListenStatus("");
  }, [mode]);

  // A changed curriculum (or staff) means the current chord may no longer belong to it.
  useEffect(() => {
    setChordQ(makeChordQuestion(null));
    setFeedback(null);
    setSelected([]);
  }, [pool, directions.join(), clef]);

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
    if (mode === "chordInversions") {
      if (!chord || direction === "staffToName") return;
      setSelected((notes) => {
        const nextNotes = notes.includes(midi) ? notes : [...notes, midi];
        if (listening && listenInput === source && nextNotes.length === chord.midis.length) {
          const graded = gradeKeys(nextNotes);
          queueMicrotask(() => {
            respond(graded.correct, graded.text);
            if (!graded.correct) setSelected([]);
          });
        }
        return nextNotes;
      });
    } else if (mode === "noteConstruct") setConstructed(midi);
    else answerNote(midi);
  };
  useMidiAnswer((midi) => performedNote(midi, "midi"));
  useMicrophoneAnswer(
    listening && listenInput === "microphone",
    (midi) => performedNote(midi, "microphone"),
    (event) => {
      if (mode !== "chordInversions" || !chord || direction === "staffToName" || feedback?.complete || !event.chord || event.confidence < 0.5) return;
      const targetPcs = [...new Set(chord.midis.map(pitchClass))].sort((a, b) => a - b);
      const heardPcs = [...new Set(event.notes.map((note) => note.pitchClass))].sort((a, b) => a - b);
      const correct = sameNotes(heardPcs, targetPcs) && event.chord.bass === pitchClass(chord.midis[0]);
      // The microphone proves sounding pitch classes and bass only, never the written octave or spelling.
      respond(correct, correct ? `You found it — microphone heard ${chordName}.` : `Keep going — heard ${event.chord.name}. Put ${formatName(chord.pitches[0])} in the bass.`);
    },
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

  const toggleChordNote = (midi: number) => setSelected((notes) => notes.includes(midi) ? notes.filter((note) => note !== midi) : [...notes, midi]);
  const startAgain = () => {
    setFeedback(null);
    setSelected([]);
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
    if (mode === "chordInversions") {
      if (direction !== "staffToName") toggleChordNote(midi);
    }
    else if (mode === "noteConstruct") setConstructed(midi);
    else if (mode === "scalePractice") {
      if (listening) performedNote(midi, listenInput);
    } else answerNote(midi);
  };
  const playScale = () => preview.toggle(() => evenNotes(scaleNotes, getAppSetting("practice.scale.defaultBpm"), 1, getAppSetting("practice.scale.noteGate")));
  const playChord = () => preview.toggle(() => (chord?.midis ?? []).map((midi) => ({ midi, start: 0, duration: 1.2 })));
  const chordOnStaff = !!chord && (direction !== "nameToKeyboard" || !!feedback);

  const notation = mode === "chordInversions" ? [] : mode === "scalePractice" || mode === "scaleIdentify" ? scaleNotes : mode === "intervalIdentify" ? [interval.root, interval.root + interval.semitones] : [mode === "noteConstruct" ? constructed : note];
  const simultaneous = mode === "chordInversions";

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
          {mode === "chordInversions" && !chord && <><span>No chords to practise</span><strong>{emptyPoolReason(chordPools)} Change the chord settings for Theory.</strong></>}
          {mode === "chordInversions" && chord && direction === "staffToKeyboard" && <><span>Play this chord</span><strong>Read the staff, then press the exact keys.</strong></>}
          {mode === "chordInversions" && chord && direction === "staffToName" && <><span>Name this chord</span><strong>Find the root and quality, then check which tone is in the bass.</strong></>}
          {mode === "chordInversions" && chord && direction === "nameToKeyboard" && <><span>Build this chord</span><strong>{chordName}</strong></>}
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

        <TheoryStaff midis={notation} pitches={mode === "chordInversions" ? (chordOnStaff && chord ? chord.pitches : []) : undefined} simultaneous={simultaneous} clef={clef} label={`${THEORY_MODES.find((item) => item.value === mode)?.label} notation`} />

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

        {mode === "chordInversions" && chord && direction === "staffToName" && (
          <div className="theory-choice-grid" role="group" aria-label="Chord names">
            {chordChoiceList.map((choice) => (
              <Button key={`${chordSymbol(choice)}-${choice.quality}`} variant="outline" disabled={!!feedback?.complete} onPress={() => { const graded = gradeChordName(choice, chord, enharmonicAnswers); respond(graded.correct, graded.text); }}>
                {chordSymbol(choice)} · {chordLongName(choice)}
              </Button>
            ))}
          </div>
        )}

        {((mode === "chordInversions" && chord && direction !== "staffToName") || mode === "noteConstruct" || mode === "scalePractice" || (mode === "noteMatch" && (answerMode === "both" || answerMode === "piano"))) && (
          <DigitalKeyboard
            states={keyStatesFrom({
              target: mode === "scalePractice" && listening && scaleProgress < scaleNotes.length ? [scaleNotes[scaleProgress]] : feedback?.complete ? (mode === "chordInversions" ? (chord?.midis ?? []) : [note]) : [],
              pressed: mode === "chordInversions" ? selected : mode === "noteConstruct" ? [constructed] : mode === "scalePractice" ? scaleNotes.slice(0, scaleProgress) : [],
            })}
            low={mode === "chordInversions" ? 41 : 43}
            high={mode === "chordInversions" ? 81 : 77}
            labels="all"
            useNoteColors={keyboardNoteColors}
            onPress={pressKeyboard}
          />
        )}

        {mode === "chordInversions" && chord && (
          <div className="pl-row">
            <Button variant="outline" icon={playing ? "stop" : "play"} onPress={playChord}>{playing ? "Stop" : "Hear chord"}</Button>
            {direction !== "staffToName" && <Button variant="solid" disabled={selected.length !== chord.midis.length || !!feedback?.complete} onPress={() => { const graded = gradeKeys(selected); respond(graded.correct, graded.text); }}>Check chord</Button>}
            {!feedback?.complete && <Button variant="ghost" onPress={next}>Skip</Button>}
          </div>
        )}
        {mode === "noteConstruct" && <Button variant="solid" disabled={!!feedback?.complete} onPress={() => respond(constructed === note, constructed === note ? `You found it — ${noteLabel(note)}.` : `Keep going — you placed ${noteLabel(constructed)}. Move to ${noteLabel(note)}.`)}>Check note</Button>}
        {mode === "scalePractice" && <Button variant="outline" icon={playing ? "stop" : "play"} onPress={playScale}>{playing ? "Stop" : "Play scale"}</Button>}

        {(mode === "scalePractice" || mode === "chordInversions" || mode === "noteConstruct") && (
          <div className="pl-row theory-recovery" aria-label="Practice recovery controls">
            {mode === "scalePractice" && <Button variant="ghost" disabled={scaleProgress === 0} onPress={goBack}>Back one note</Button>}
            <Button variant="ghost" icon="restart" onPress={startAgain}>Start from beginning</Button>
          </div>
        )}

        {listening && (mode === "scalePractice" || mode === "chordInversions") && <p className="hint theory-listen" role="status">{listenStatus || `Listening to your ${listenInput === "midi" ? "MIDI keyboard" : "microphone"}…`}</p>}

        <Answer feedback={feedback} />
        {feedback?.complete && <Button variant="solid" onPress={next}>Next question</Button>}
      </div>
    </section>
  );
}
