// The shared Theory exercise (docs/projects/music-theory README › Chord translation exercise):
// one question, shown in Staff / Name / Piano (/ Sound) panels. One panel is the prompt, the
// enabled others are answers; the question is solved when every answer panel is right.
// Mistakes never end a question: each gets short feedback plus an explanation, and the
// learner keeps going. Layout heights are reserved so a new question does not move the page.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { playPreview } from "../audio/instruments";
import { usePreviewToggle } from "../audio/usePreviewToggle";
import { Button, Segmented } from "../components/ui/controls";
import { useEnsureInput } from "../components/InputGate";
import { DigitalKeyboard, keyStatesFrom } from "../components/DigitalKeyboard";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { useMicrophoneAnswer, useMidiAnswer } from "./theoryInput";
import { TheoryStaff } from "./TheoryStaff";
import type { Explanation, Graded, Surface, TopicAdapter } from "./topics/types";

type PanelResult = Graded;

const SURFACE_LABEL: Record<Surface, string> = { staff: "Staff", name: "Name", piano: "Piano", sound: "Sound" };
const pc = (m: number) => ((m % 12) + 12) % 12;

export interface TheoryExerciseProps<Q> {
  adapter: TopicAdapter<Q>;
  /** Changing this starts a fresh question (new settings, new source). */
  adapterKey: string;
  prompt: Surface;
  onPrompt: (surface: Surface) => void;
  /** Enabled answer panels (the prompt is removed here). */
  answers: Surface[];
  soundOn: boolean;
  onAttempt: (solved: boolean) => void;
  /** Topic-specific controls above the panels (chord sources …). */
  header?: ReactNode;
  /** Extra actions once solved (Sing the arpeggio …). */
  afterSolve?: (q: Q) => ReactNode;
}

function ExplanationBox({ explain }: { explain: Explanation }) {
  return (
    <div className="theory-explain">
      <strong>{explain.title}</strong>
      <ul>
        {explain.lines.map((line, i) => <li key={i}>{line}</li>)}
      </ul>
    </div>
  );
}

export function TheoryExercise<Q>({ adapter, adapterKey, prompt, onPrompt, answers: answerSurfaces, soundOn, onAttempt, header, afterSolve }: TheoryExerciseProps<Q>) {
  const clef = useAppSetting("practice.theory.clef");
  const explainMode = useAppSetting("practice.theory.explainOnMistake");
  const autoNextMs = useAppSetting("practice.theory.autoNextMs");
  const listening = useAppSetting("practice.theory.listening");
  const listenInput = useAppSetting("practice.theory.listenInput");
  const keyboardNoteColors = useAppSetting("practice.theory.keyboardNoteColors");
  const ensureInput = useEnsureInput();
  const preview = usePreviewToggle();

  const answers = answerSurfaces.filter((s) => s !== prompt && (s !== "sound" || soundOn));
  const spellingKnown = prompt === "staff" || prompt === "name";

  const [q, setQ] = useState<Q | null>(() => adapter.next(null));
  /** Counts questions, so Next starts fresh even when the pool holds a single question. */
  const [round, setRound] = useState(0);
  const [results, setResults] = useState<Partial<Record<Surface, PanelResult>>>({});
  const [openWhy, setOpenWhy] = useState<Partial<Record<Surface, boolean>>>({});
  const [keys, setKeys] = useState<number[]>([]);
  const [heard, setHeard] = useState<number[]>([]);
  const [learnOpen, setLearnOpen] = useState(false);
  const [giveUp, setGiveUp] = useState(false);
  const solved = !!q && answers.length > 0 && answers.every((s) => results[s]?.correct);
  const tried = Object.values(results).some((r) => r && !r.correct && r.explain);

  // New settings/source → a new question from the new adapter.
  useEffect(() => {
    setQ(adapter.next(null));
    setRound((r) => r + 1);
  }, [adapterKey]);
  // New question or new roles → answers start over; the question is kept on a role switch.
  const qKey = q ? adapter.key(q) : "";
  useEffect(() => {
    setResults({});
    setOpenWhy({});
    setKeys([]);
    setHeard([]);
    setLearnOpen(false);
    setGiveUp(false);
    preview.stop();
  }, [qKey, round, prompt, answers.join()]);

  const rendering = q ? adapter.render(q) : null;
  const target = rendering?.midis ?? [];
  const keyKind = q ? adapter.keyAnswer(q).kind : "set";
  const nameChoices = useMemo(() => (q ? adapter.nameChoices(q, spellingKnown) : []), [qKey, round, spellingKnown, adapterKey]);
  const staffChoices = useMemo(() => (q ? adapter.staffChoices(q) : []), [qKey, round, adapterKey]);

  const record = (surface: Surface, result: PanelResult) => {
    if (results[surface]?.correct) return;
    const next = { ...results, [surface]: result };
    setResults(next);
    if (!result.correct && result.explain) setOpenWhy((o) => ({ ...o, [surface]: explainMode === "auto" }));
    const nowSolved = answers.every((s) => next[s]?.correct);
    if (!result.correct || nowSolved) onAttempt(nowSolved);
  };

  const next = () => {
    setQ((current) => adapter.next(current));
    setRound((r) => r + 1);
  };
  const nextRef = useRef(next);
  nextRef.current = next;

  // Optional auto-advance after a solve.
  useEffect(() => {
    if (!solved || autoNextMs <= 0) return;
    const t = window.setTimeout(() => nextRef.current(), autoNextMs);
    return () => window.clearTimeout(t);
  }, [solved, autoNextMs]);

  // ---- Piano answers -------------------------------------------------------------------
  const pianoActive = answers.includes("piano") && !results.piano?.correct && !!q;
  const pressKey = (midi: number, fromInstrument: boolean) => {
    if (!q || !pianoActive) return;
    if (keyKind === "sequence") {
      const attempt = [...keys, midi];
      const graded = adapter.gradeKeys(attempt, q, prompt);
      if (graded.correct) {
        setKeys(attempt);
        record("piano", graded);
      } else if (graded.explain) {
        // A wrong note: explain, keep the correct part, carry on.
        record("piano", graded);
      } else {
        setKeys(attempt);
        setResults((r) => ({ ...r, piano: { correct: false, text: graded.text } }));
      }
      return;
    }
    if (target.length === 1) {
      setKeys([midi]);
      record("piano", adapter.gradeKeys([midi], q, prompt));
      return;
    }
    const attempt = keys.includes(midi) ? keys.filter((k) => k !== midi) : [...keys, midi];
    setKeys(attempt);
    if (fromInstrument && listening && listenInput === "midi" && attempt.length === target.length) {
      const graded = adapter.gradeKeys(attempt, q, prompt);
      record("piano", graded);
      if (!graded.correct) setKeys([]);
    }
  };
  const checkKeys = () => {
    if (!q) return;
    const graded = adapter.gradeKeys(keys, q, prompt);
    record("piano", graded);
    if (!graded.correct) setKeys([]);
  };
  const onScreenKey = (midi: number) => {
    playPreview([{ midi, start: 0, duration: 0.7 }]);
    pressKey(midi, false);
  };
  useMidiAnswer((midi) => pressKey(midi, true));

  // ---- Sound answers (microphone) --------------------------------------------------------
  const soundActive = soundOn && answers.includes("sound") && !results.sound?.correct && !!q;
  useMicrophoneAnswer(
    soundActive && listening && listenInput === "microphone",
    (midi) => {
      if (!q || !rendering || (rendering.simultaneous && target.length > 2)) return;
      const order = rendering.simultaneous ? [...target].sort((a, b) => a - b) : target;
      const i = heard.length;
      if (i >= order.length) return;
      if (pc(midi) === pc(order[i])) {
        const nextHeard = [...heard, midi];
        setHeard(nextHeard);
        if (nextHeard.length === order.length) record("sound", { correct: true, text: "Heard every note." });
      } else if (i > 0 || heard.length === 0) {
        setResults((r) => ({ ...r, sound: { correct: false, text: `Heard ${midi} — aim for note ${i + 1} again.` } }));
      }
    },
    (event) => {
      if (!q || !rendering || !rendering.simultaneous || target.length < 3 || !event.chord || event.confidence < 0.5) return;
      const want = [...new Set(target.map(pc))].sort((a, b) => a - b).join();
      const got = [...new Set(event.notes.map((n) => n.pitchClass))].sort((a, b) => a - b).join();
      const ok = want === got && event.chord.bass === pc(Math.min(...target));
      record("sound", ok ? { correct: true, text: "Heard the right chord." } : { correct: false, text: `Heard ${event.chord.name} — keep going.` });
    },
  );
  const listenForSound = () => {
    setAppSetting("practice.theory.listening", true);
    setAppSetting("practice.theory.listenInput", "microphone");
    void ensureInput();
  };

  // ---- Keyboard shortcuts: Enter/N next or check, 1–9 choose ---------------------------
  const firstChoicePanel: "name" | "staff" | null = answers.includes("name") && !results.name?.correct ? "name" : answers.includes("staff") && !results.staff?.correct ? "staff" : null;
  const shortcuts = useRef<(e: KeyboardEvent) => void>(() => undefined);
  shortcuts.current = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    const t = event.target as HTMLElement | null;
    if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    // Let a focused button handle its own Enter.
    if (event.key === "Enter" && t?.tagName === "BUTTON" && !solved) return;
    if (event.key === "Enter" || event.key.toLowerCase() === "n") {
      if (solved) {
        event.preventDefault();
        next();
      } else if (event.key === "Enter" && pianoActive && keyKind === "set" && target.length > 1 && keys.length === target.length) {
        event.preventDefault();
        checkKeys();
      }
      return;
    }
    const n = Number(event.key);
    if (Number.isInteger(n) && n >= 1 && n <= 9 && firstChoicePanel && q) {
      const list = firstChoicePanel === "name" ? nameChoices.map((c) => c.value) : staffChoices;
      const choice = list[n - 1];
      if (choice !== undefined) {
        event.preventDefault();
        record(firstChoicePanel, firstChoicePanel === "name" ? adapter.gradeName(choice, q, spellingKnown) : adapter.gradeStaff(choice, q, spellingKnown));
      }
    }
  };
  useEffect(() => {
    const handler = (e: KeyboardEvent) => shortcuts.current(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const playIt = () =>
    preview.toggle(() => {
      if (!rendering) return [];
      const gate = getAppSetting("library.chordPreviewSeconds");
      return rendering.simultaneous ? rendering.midis.map((midi) => ({ midi, start: 0, duration: gate })) : rendering.midis.map((midi, i) => ({ midi, start: i * 0.5, duration: 0.45 }));
    });

  if (!q || !rendering) {
    return (
      <div className="theory-exercise">
        {header}
        <div className="theory-prompt" role="status">
          <span>Nothing to practise</span>
          <strong>{adapter.emptyReason()} Change the {adapter.label} options above.</strong>
        </div>
      </div>
    );
  }

  const reveal = (s: Surface) => s === prompt || solved;
  const roleOptions = (["staff", "name", "piano", "sound"] as Surface[]).filter((s) => s !== "sound" || soundOn).map((s) => ({ value: s, label: SURFACE_LABEL[s] }));
  const status = (s: Surface) => {
    const r = results[s];
    if (!r) return <p className="theory-panel-status" aria-hidden="true">&nbsp;</p>;
    return (
      <>
        <p className="theory-panel-status" data-ok={r.correct} role="status">
          {r.correct ? "✓ " : ""}
          {r.text}
          {!r.correct && r.explain && explainMode !== "off" && (
            <Button size="sm" variant="ghost" onPress={() => setOpenWhy((o) => ({ ...o, [s]: !o[s] }))}>{openWhy[s] ? "Hide why" : "Why?"}</Button>
          )}
        </p>
        {!r.correct && r.explain && explainMode !== "off" && openWhy[s] && <ExplanationBox explain={r.explain} />}
      </>
    );
  };
  const role = (s: Surface) => (s === prompt ? "prompt" : answers.includes(s) ? "answer" : "off");
  const roleText = (s: Surface) => (s === prompt ? "Prompt" : answers.includes(s) ? (results[s]?.correct ? "Solved" : "Answer") : "Off");
  const panelHead = (s: Surface) => (
    <div className="theory-panel-head">
      <strong>{SURFACE_LABEL[s]}</strong>
      <span className="theory-role" data-role={role(s)}>{roleText(s)}</span>
    </div>
  );
  const name = adapter.nameDisplay(q);
  const context = adapter.context?.(q) ?? null;
  const progress = adapter.progress?.() ?? null;
  const keyboardLow = Math.min(41, Math.min(...target) - 2);
  const keyboardHigh = Math.max(81, Math.max(...target) + 2);
  const promptSound = prompt === "sound";

  return (
    <div className="theory-exercise">
      {header}
      <div className="theory-roles">
        <Segmented<Surface> label="Show it as" value={prompt} options={roleOptions} onChange={onPrompt} />
        <Button size="sm" variant="outline" icon={preview.playing ? "stop" : "play"} onPress={playIt}>{preview.playing ? "Stop" : "Hear it"}</Button>
        {progress && <span className="hint theory-set-progress" role="status">{progress}</span>}
      </div>
      {!answers.length && <p className="hint">Every answer panel is off or is the prompt — turn another one on in the options.</p>}

      <div className="chord-panels">
        <section className="chord-panel theory-panel-staff" aria-label="Staff panel" data-role={role("staff")}>
          {panelHead("staff")}
          {reveal("staff") || !answers.includes("staff") ? (
            <TheoryStaff pitches={reveal("staff") && !(promptSound && !solved) ? rendering.pitches : []} simultaneous={rendering.simultaneous} clef={clef} label={reveal("staff") ? `Staff: ${adapter.title(q)}` : "Empty staff"} />
          ) : (
            <div className="theory-staff-choices" role="group" aria-label="Choose the written answer">
              {staffChoices.map((choice, i) => {
                const r = adapter.render(choice);
                return (
                  <button key={adapter.key(choice) + i} type="button" className="theory-staff-choice" aria-label={`Written choice ${i + 1}`} onClick={() => record("staff", adapter.gradeStaff(choice, q, spellingKnown))}>
                    <span className="theory-choice-number" aria-hidden="true">{i + 1}</span>
                    <TheoryStaff compact pitches={r.pitches} simultaneous={r.simultaneous} clef={clef} label={`Choice ${i + 1}`} />
                  </button>
                );
              })}
            </div>
          )}
          {status("staff")}
        </section>

        <section className="chord-panel theory-panel-name" aria-label="Name panel" data-role={role("name")}>
          {panelHead("name")}
          {reveal("name") || !answers.includes("name") ? (
            <p className="chord-name-reveal">
              {reveal("name") && !(promptSound && !solved) ? (
                <>
                  <strong>{name.big}{context ? <span className="theory-numeral"> · {context}</span> : null}</strong>
                  {name.small && <span>{name.small}</span>}
                </>
              ) : "—"}
            </p>
          ) : (
            <div className="theory-choice-grid" role="group" aria-label="Choose the name">
              {nameChoices.map((choice, i) => (
                <Button key={adapter.key(choice.value) + i} variant="outline" onPress={() => record("name", adapter.gradeName(choice.value, q, spellingKnown))}>
                  <span className="theory-choice-number" aria-hidden="true">{i + 1}</span>
                  {choice.label}
                </Button>
              ))}
            </div>
          )}
          {status("name")}
        </section>

        <section className="chord-panel chord-panel-wide theory-panel-piano" aria-label="Piano panel" data-role={role("piano")}>
          {panelHead("piano")}
          <DigitalKeyboard
            states={keyStatesFrom({
              playback: preview.playing ? rendering.midis : [],
              target: !preview.playing && reveal("piano") && !(promptSound && !solved) ? rendering.midis : [],
              pressed: pianoActive || results.piano?.correct ? keys : [],
            })}
            low={keyboardLow}
            high={keyboardHigh}
            labels="all"
            useNoteColors={keyboardNoteColors}
            onPress={onScreenKey}
          />
          <div className="pl-row theory-piano-actions">
            {pianoActive && keyKind === "set" && target.length > 1 && (
              <>
                <Button variant="solid" disabled={keys.length !== target.length} onPress={checkKeys}>Check keys</Button>
                <Button variant="ghost" disabled={!keys.length} onPress={() => setKeys([])}>Clear</Button>
              </>
            )}
            {pianoActive && keyKind === "sequence" && <span className="hint">Play the notes in order · {keys.length} of {target.length}</span>}
            {pianoActive && target.length === 1 && <span className="hint">Press the key{listening && listenInput === "midi" ? " (or play it on MIDI)" : ""}.</span>}
          </div>
          {status("piano")}
        </section>

        {soundOn && (
          <section className="chord-panel theory-panel-sound" aria-label="Sound panel" data-role={role("sound")}>
            {panelHead("sound")}
            {promptSound && !solved ? (
              <p className="hint">Listen with “Hear it”, then answer in the other panels.</p>
            ) : soundActive ? (
              <>
                <Button variant="outline" icon="mic" onPress={listenForSound}>Sing or play it to the mic</Button>
                <p className="hint">{listening && listenInput === "microphone" ? `Listening… ${heard.length ? `${heard.length} of ${target.length}` : ""}` : "Microphone answers check pitch, any octave."}</p>
              </>
            ) : null}
            {status("sound")}
          </section>
        )}
      </div>

      <div className="pl-row theory-next-row">
        {solved ? (
          <Button variant="solid" onPress={next}>Next <kbd>Enter</kbd></Button>
        ) : (
          <Button variant="ghost" onPress={next}>Skip</Button>
        )}
        {solved && afterSolve?.(q)}
        <span className="hint theory-shortcuts">Keys: 1–9 choose · Enter next</span>
      </div>

      <details className="theory-learn" open={learnOpen} onToggle={(e) => setLearnOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>Learn</summary>
        {learnOpen && (solved || tried || giveUp ? (
          <ExplanationBox explain={adapter.explain(q)} />
        ) : (
          <Button size="sm" variant="ghost" onPress={() => setGiveUp(true)}>Show the answer and explanation</Button>
        ))}
      </details>
    </div>
  );
}
