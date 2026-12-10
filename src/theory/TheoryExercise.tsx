// The shared Theory exercise (docs/projects/music-theory README › Chord translation exercise):
// one question, shown in Staff / Name / Piano (/ Sound) panels. One panel is the prompt, the
// enabled others are answers; the question is solved when every answer panel is right.
// Mistakes never end a question: each gets short feedback plus an explanation, and the
// learner keeps going. Layout heights are reserved so a new question does not move the page.

import { pageKeyBlocked } from "../lib/shortcuts";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { playPreview } from "../audio/instruments";
import { usePreviewToggle } from "../audio/usePreviewToggle";
import { Button, Segmented } from "../components/ui/controls";
import { useEnsureInput } from "../components/InputGate";
import { DigitalKeyboard, keyStatesFrom } from "../instruments-ui/DigitalKeyboard";
import { getAppSetting, setAppSetting, useAppSetting, useResolvedSetting, resolveAppSetting } from "../settings/appSettings";
import { useMicrophoneAnswer, useMidiAnswer } from "./theoryInput";
import { TheoryStaff } from "./TheoryStaff";
import { PanelsMenu, TheoryPanel } from "./TheoryPanel";
import { useWidgets } from "../widgets/context";
import { isWide } from "../widgets/pageLayout";
import { widgetDecl } from "../widgets/pageWidgets";
import type { TheoryPanelId } from "../settings/registry";
import { useExplain } from "../explain/ExplainContext";
import { linesToBlocks, type ExplainBlock, type ExplainDoc } from "../explain/types";
import { articlesForQuestion } from "../wiki/theoryLinks";
import { spellMidi, type SpelledPitch } from "../music/spelling";
import { noteLabel } from "../lib/tuner";
import type { Explanation, Graded, Surface, TopicAdapter } from "./topics/types";

/** What the learner chose, for the compare text and diagrams. */
interface Yours {
  label: string;
  pitches?: SpelledPitch[];
  midis: number[];
  simultaneous?: boolean;
}
type PanelResult = Graded & { doc?: ExplainDoc };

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
  /** A new question started (for first-try scoring). */
  onQuestion?: () => void;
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

export function TheoryExercise<Q>({ adapter, adapterKey, prompt, onPrompt, answers: answerSurfaces, soundOn, onAttempt, onQuestion, header, afterSolve }: TheoryExerciseProps<Q>) {
  const clef = useAppSetting("practice.theory.clef");
  const explainMode = useAppSetting("practice.theory.explainOnMistake");
  const autoNextMs = useAppSetting("practice.theory.autoNextMs");
  const listening = useAppSetting("practice.theory.listening");
  const listenInput = useAppSetting("practice.theory.listenInput");
  const keyboardNoteColors = useResolvedSetting("practice.theory.keyboardNoteColors");
  const keyLabels = useResolvedSetting("practice.theory.keyboard.labels");
  const keySize = useAppSetting("practice.theory.keyboard.size");
  const keyContrast = useAppSetting("practice.theory.keyboard.contrast");
  const staffSize = useAppSetting("practice.theory.staff.size");
  const staffContrast = useAppSetting("practice.theory.staff.contrast");
  const staffColors = useResolvedSetting("practice.theory.staff.noteColors");
  const staffNames = useAppSetting("practice.theory.staff.noteNames");
  const nameSize = useAppSetting("practice.theory.name.size");
  const nameDetail = useAppSetting("practice.theory.name.detail");
  const solveWhen = useAppSetting("practice.theory.solveWhen");
  const widgets = useWidgets();
  const layout = widgets.layout;
  const keyboardSpanLow = useAppSetting("practice.theory.keyboard.lowMidi");
  const keyboardSpanHigh = useAppSetting("practice.theory.keyboard.highMidi");
  const ensureInput = useEnsureInput();
  const preview = usePreviewToggle();
  const explainPanel = useExplain();
  const explainDisplay = useAppSetting("explain.display");
  const showName = useAppSetting("practice.theory.showAnswerName");

  // Hidden panels are not answers; the prompt panel always shows.
  const answers = answerSurfaces.filter((s) => s !== prompt && (s !== "sound" || soundOn) && !layout.hidden.includes(s));
  const isSolved = (r: Partial<Record<Surface, PanelResult>>) => answers.length > 0 && (solveWhen === "any" ? answers.some((s) => r[s]?.correct) : answers.every((s) => r[s]?.correct));
  const spellingKnown = prompt === "staff" || prompt === "name";

  // The question belongs to the adapter (topic + settings) that made it: when the adapter
  // changes, a fresh question replaces it in the same render, so a new topic never sees
  // the old topic's question. `round` counts questions, so Next starts fresh even when
  // the pool holds a single question.
  const [slot, setSlot] = useState(() => ({ key: adapterKey, q: adapter.next(null) as Q | null, round: 0 }));
  let current = slot;
  if (slot.key !== adapterKey) {
    current = { key: adapterKey, q: adapter.next(null), round: slot.round + 1 };
    setSlot(current);
  }
  const { q, round } = current;
  // Results belong to the question (round) they were given for: a new question never shows
  // the previous one's results, even for the render before the reset effect runs. The ref
  // is updated synchronously so several answers in one frame (a MIDI chord) see each other.
  type Results = Partial<Record<Surface, PanelResult>>;
  const [rawResults, setRawResults] = useState<{ round: number; map: Results }>({ round: -1, map: {} });
  const resultsRef = useRef<{ round: number; map: Results }>(rawResults);
  const results: Results = rawResults.round === round ? rawResults.map : {};
  const setResults = (update: Results | ((r: Results) => Results)) => {
    const base = resultsRef.current.round === round ? resultsRef.current.map : {};
    const map = typeof update === "function" ? update(base) : update;
    resultsRef.current = { round, map };
    setRawResults(resultsRef.current);
  };
  const [openWhy, setOpenWhy] = useState<Partial<Record<Surface, boolean>>>({});
  const [keysState, setKeysState] = useState<number[]>([]);
  const keysRef = useRef<number[]>([]);
  /** Keys update synchronously in the ref (MIDI chords arrive several notes per frame). */
  const setKeys = (k: number[]) => {
    keysRef.current = k;
    setKeysState(k);
  };
  const keys = keysState;
  const [heard, setHeard] = useState<number[]>([]);
  const [learnOpen, setLearnOpen] = useState(false);
  const [giveUpState, setGiveUp] = useState(false);
  const solved = !!q && isSolved(results);
  /** Solved, or the learner asked to see the answer: either way the question is finished. */
  const done = solved || giveUpState;
  /** The last announcement for screen readers (one persistent live region). */
  const [announce, setAnnounce] = useState("");
  /** Keys of the last wrong piano answer, flashed red briefly. */
  const [wrongKeys, setWrongKeys] = useState<number[]>([]);
  const root = useRef<HTMLDivElement>(null);
  const wrongTimer = useRef<number | null>(null);
  // Leaving the exercise (topic switch, page change): stop timers, close its explanation.
  useEffect(
    () => () => {
      if (wrongTimer.current) window.clearTimeout(wrongTimer.current);
      explainPanel.close();
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const nextWrap = useRef<HTMLSpanElement>(null);
  const tried = Object.values(results).some((r) => r && !r.correct && r.explain);

  // New question or new roles → answers start over; the question is kept on a role switch.
  const qKey = q ? adapter.key(q) : "";
  useEffect(() => {
    setResults({});
    setOpenWhy({});
    setKeys([]);
    setHeard([]);
    setLearnOpen(false);
    setGiveUp(false);
    setWrongKeys([]);
    preview.stop();
  }, [qKey, round, prompt, answers.join()]);

  const rendering = q ? adapter.render(q) : null;
  const target = rendering?.midis ?? [];
  const keyKind = q ? adapter.keyAnswer(q).kind : "set";
  const nameChoices = useMemo(() => (q ? adapter.nameChoices(q, spellingKnown) : []), [qKey, round, spellingKnown, adapterKey]);
  const staffChoices = useMemo(() => (q ? adapter.staffChoices(q, spellingKnown) : []), [qKey, round, adapterKey, spellingKnown]);

  /** The explanation document for the panel: compare, the adapter's text/blocks, and diagrams. */
  const buildDoc = (explain: Explanation, yours: Yours | null, id: string): ExplainDoc => {
    const answer = q ? adapter.render(q) : null;
    const blocks: ExplainBlock[] = [];
    if (yours && q) blocks.push({ kind: "compare", mode: "compare", yours: { label: yours.label }, correct: { label: adapter.title(q) } });
    blocks.push(...(explain.blocks ?? linesToBlocks(explain.lines)));
    if (answer && !explain.blocks?.some((b) => b.kind === "staff")) {
      blocks.push({ kind: "staff", mode: "visual", pitches: answer.pitches, simultaneous: answer.simultaneous, caption: `Answer: ${q ? adapter.title(q) : ""}` });
      if (yours?.pitches?.length) blocks.push({ kind: "staff", mode: "compare", pitches: yours.pitches, simultaneous: yours.simultaneous ?? answer.simultaneous, caption: `Your choice: ${yours.label}` });
    }
    if (answer && !explain.blocks?.some((b) => b.kind === "listen")) {
      const clips: { label: string; midis: number[]; simultaneous: boolean; role: "correct" | "yours" }[] = [{ label: `Answer: ${q ? adapter.title(q) : ""}`, midis: answer.midis, simultaneous: answer.simultaneous, role: "correct" }];
      if (yours?.midis.length) clips.push({ label: `Yours: ${yours.label}`, midis: yours.midis, simultaneous: yours.simultaneous ?? answer.simultaneous, role: "yours" });
      blocks.push({ kind: "listen", mode: "listen", clips, caption: yours ? "Hear the difference." : "Hear it." });
    }
    if (answer && !explain.blocks?.some((b) => b.kind === "keyboard")) {
      const right = new Set(answer.midis);
      const mine = new Set(yours?.midis ?? []);
      const all = [...new Set([...right, ...mine])];
      blocks.push({
        kind: "keyboard",
        mode: yours ? "compare" : "visual",
        marks: all.map((midi) => ({ midi, role: right.has(midi) ? (mine.has(midi) ? "both" : "correct") : "yours" })),
        caption: yours ? "Keys of the answer and of your choice." : "Keys of the answer.",
      });
    }
    // The Theory wiki article for this question (“Open in wiki”) and further reading.
    const [wiki, ...related] = articlesForQuestion(adapter.id, q);
    return { id, title: explain.title, source: `Theory · ${adapter.label}`, blocks, wiki, related };
  };

  const record = (surface: Surface, graded: Graded, yours: Yours | null = null) => {
    const latest: Results = resultsRef.current.round === round ? resultsRef.current.map : {};
    if (latest[surface]?.correct || isSolved(latest) || giveUpState) return;
    const result: PanelResult = !graded.correct && graded.explain ? { ...graded, doc: buildDoc(graded.explain, yours, `${qKey}:${surface}:${round}`) } : graded;
    const next = { ...latest, [surface]: result };
    setResults(next);
    setAnnounce(`${result.correct ? "Correct" : "Not quite"}: ${result.text}`);
    if (!result.correct && yours && surface === "piano") {
      setWrongKeys(yours.midis);
      if (wrongTimer.current) window.clearTimeout(wrongTimer.current);
      wrongTimer.current = window.setTimeout(() => setWrongKeys([]), 900);
    }
    if (!result.correct && result.doc && explainMode === "auto") {
      if (explainDisplay === "side") explainPanel.open(result.doc);
      else setOpenWhy((o) => ({ ...o, [surface]: true }));
    }
    const nowSolved = isSolved(next);
    if (!result.correct || nowSolved) onAttempt(nowSolved);
  };

  const yoursOf = (choice: Q, label?: string): Yours => {
    const r = adapter.render(choice);
    return { label: label ?? adapter.title(choice), pitches: r.pitches, midis: r.midis, simultaneous: r.simultaneous };
  };
  const keysYours = (midis: number[]): Yours => ({ label: midis.map((m) => noteLabel(m)).join(" "), midis, pitches: midis.map((m) => spellMidi(m)) });

  const next = () => {
    explainPanel.close();
    setSlot((s) => ({ ...s, q: adapter.next(s.q), round: s.round + 1 }));
  };
  const giveUp = () => {
    if (done) return;
    setGiveUp(true);
    onAttempt(false);
    setAnnounce(`Answer shown: ${q ? adapter.title(q) : ""}`);
  };

  // Focus follows the question: Next after a solve, the first answer control on a new question.
  useEffect(() => {
    if (done) nextWrap.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [done]);
  useEffect(() => {
    onQuestion?.();
  }, [round]); // eslint-disable-line react-hooks/exhaustive-deps
  const firstRound = useRef(true);
  useEffect(() => {
    if (firstRound.current) {
      firstRound.current = false;
      return;
    }
    const target = root.current?.querySelector<HTMLElement>(".theory-choice-grid button, .theory-staff-choice, .theory-panel-piano .digital-key");
    target?.focus({ preventScroll: true });
  }, [round]);
  const nextRef = useRef(next);
  nextRef.current = next;

  // Optional auto-advance after a solve.
  useEffect(() => {
    if (!solved || autoNextMs <= 0) return;
    const t = window.setTimeout(() => nextRef.current(), autoNextMs);
    return () => window.clearTimeout(t);
  }, [solved, autoNextMs]);

  // ---- Piano answers -------------------------------------------------------------------
  const pianoActive = answers.includes("piano") && !results.piano?.correct && !done && !!q;
  const pressKey = (midi: number, fromInstrument: boolean) => {
    if (!q || !pianoActive) return;
    const current = keysRef.current;
    if (keyKind === "sequence") {
      const attempt = [...current, midi];
      const graded = adapter.gradeKeys(attempt, q, prompt);
      if (graded.correct) {
        setKeys(attempt);
        record("piano", graded);
      } else if (graded.explain) {
        // A wrong note: explain, keep the correct part, carry on.
        record("piano", graded, keysYours(attempt));
      } else {
        // Partway through (not wrong): the hint shows the count; clear any earlier mistake line.
        setKeys(attempt);
        setResults((r) => {
          const { piano: _old, ...rest } = r;
          return rest;
        });
      }
      return;
    }
    if (target.length === 1) {
      setKeys([midi]);
      record("piano", adapter.gradeKeys([midi], q, prompt), keysYours([midi]));
      return;
    }
    const attempt = current.includes(midi) ? current.filter((k) => k !== midi) : [...current, midi];
    setKeys(attempt);
    if (fromInstrument && listening && listenInput === "midi" && attempt.length === target.length) {
      const graded = adapter.gradeKeys(attempt, q, prompt);
      record("piano", graded, keysYours(attempt));
      if (!graded.correct) setKeys([]);
    }
  };
  const checkKeys = () => {
    if (!q) return;
    const graded = adapter.gradeKeys(keysRef.current, q, prompt);
    record("piano", graded, keysYours(keysRef.current));
    if (!graded.correct) setKeys([]);
  };
  const onScreenKey = (midi: number) => {
    playPreview([{ midi, start: 0, duration: getAppSetting("practice.theory.keyPreviewMs") / 1000 }]);
    pressKey(midi, false);
  };
  useMidiAnswer((midi) => pressKey(midi, true));

  // ---- Sound answers (microphone) --------------------------------------------------------
  const soundActive = soundOn && answers.includes("sound") && !results.sound?.correct && !done && !!q;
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
  // Number keys answer in the first unsolved choice panel, in the order the panels are laid out.
  const firstChoicePanel = (layout.order.find((x) => (x === "name" || x === "staff") && answers.includes(x) && !results[x as Surface]?.correct) ?? null) as "name" | "staff" | null;
  const shortcuts = useRef<(e: KeyboardEvent) => void>(() => undefined);
  shortcuts.current = (event: KeyboardEvent) => {
    if (pageKeyBlocked(event, { repeat: true, handled: false })) return;
    const t = event.target instanceof HTMLElement ? event.target : null;
    // Shortcuts pause while a panel's settings or a menu is open.
    if (t?.closest("[role='dialog'], [role='menu']")) return;
    const onControl = !!t && (t.tagName === "BUTTON" || t.getAttribute("role") === "button" || t.getAttribute("role") === "radio");
    // Let a focused control handle its own Enter/Space.
    if ((event.key === "Enter" || event.key === " ") && onControl && !done) return;
    // Shift+E: the explanation. Once answered (or tried) it opens the full explanation;
    // before that it opens "Explain this", which offers to show the answer, so it never spoils.
    if (event.shiftKey && (event.key === "E" || event.key === "e")) {
      event.preventDefault();
      if (q && (done || tried) && explainDisplay === "side") explainPanel.open(buildDoc(adapter.explain(q), null, `${qKey}:learn`), { focus: true });
      else {
        setLearnOpen((open) => !open);
        root.current?.querySelector<HTMLElement>(".theory-learn")?.scrollIntoView?.({ block: "nearest" });
      }
      return;
    }
    const letters = resolveAppSetting("practice.theory.letterShortcuts");
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (letters && (key === "h" || (key === " " && !onControl))) {
      event.preventDefault();
      playIt();
      return;
    }
    if (letters && key === "s" && !done) {
      event.preventDefault();
      next();
      return;
    }
    if (letters && (key === "w" || key === "?")) {
      const latest = (Object.values(results) as (PanelResult | undefined)[]).reverse().find((r) => r && !r.correct && r.doc);
      if (latest?.doc && explainDisplay === "side") {
        event.preventDefault();
        explainPanel.open(latest.doc, { focus: true });
      }
      return;
    }
    if (key === "Backspace" && pianoActive && keys.length) {
      event.preventDefault();
      setKeys([]);
      return;
    }
    if (event.key === "Enter" || key === "n") {
      if (done) {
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
        record(firstChoicePanel, firstChoicePanel === "name" ? adapter.gradeName(choice, q, spellingKnown) : adapter.gradeStaff(choice, q, spellingKnown), yoursOf(choice));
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
      const step = getAppSetting("practice.theory.melodicStepMs");
      return rendering.simultaneous ? rendering.midis.map((midi) => ({ midi, start: 0, duration: gate })) : rendering.midis.map((midi, i) => ({ midi, start: (i * step) / 1000, duration: (step * 0.9) / 1000 }));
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

  const reveal = (s: Surface) => s === prompt || done;
  const roleOptions = (["staff", "name", "piano", "sound"] as Surface[]).filter((s) => s !== "sound" || soundOn).map((s) => ({ value: s, label: SURFACE_LABEL[s] }));
  const status = (s: Surface) => {
    const r = results[s];
    if (!r) return <p className="theory-panel-status" aria-hidden="true">&nbsp;</p>;
    return (
      <>
        <p className="theory-panel-status" data-ok={r.correct} role="status">
          <span aria-hidden="true">{r.correct ? "✓ " : "✗ "}</span>
          {r.text}
          {!r.correct && r.doc && explainMode !== "off" && (
            explainDisplay === "side" ? (
              <Button size="sm" variant="ghost" title="Open the explanation beside the page" onPress={() => explainPanel.open(r.doc!, { focus: true })}>Why?</Button>
            ) : (
              <Button size="sm" variant="ghost" onPress={() => setOpenWhy((o) => ({ ...o, [s]: !o[s] }))}>{openWhy[s] ? "Hide why" : "Why?"}</Button>
            )
          )}
        </p>
        {!r.correct && r.explain && explainMode !== "off" && explainDisplay !== "side" && openWhy[s] && <ExplanationBox explain={r.explain} />}
      </>
    );
  };
  const role = (s: Surface) => (s === prompt ? "prompt" : answers.includes(s) ? "answer" : "off");
  const roleText = (s: Surface) => (s === prompt ? "Prompt" : answers.includes(s) ? (results[s]?.correct ? "Solved" : done ? "Answer shown" : "Answer") : done ? "Answer" : "Fills in when solved");
  const name = adapter.nameDisplay(q);
  const context = adapter.context?.(q) ?? null;
  const progress = adapter.progress?.() ?? null;
  // The keyboard always shows at least the configured span, widened to fit the question.
  const keyboardLow = Math.min(keyboardSpanLow, Math.min(...target) - 2);
  const keyboardHigh = Math.max(keyboardSpanHigh, Math.max(...target) + 2);
  const promptSound = prompt === "sound";
  const hideForSound = promptSound && !done;
  const staffProps = { clef, size: staffSize, contrast: staffContrast, noteColors: staffColors };
  const visible = (layout.order as TheoryPanelId[]).filter((s) => (s !== "sound" || soundOn) && (s === prompt || !layout.hidden.includes(s)));
  const choosePrompt = (s: Surface) => {
    if (layout.hidden.includes(s)) widgets.setHidden(s, false);
    onPrompt(s);
  };

  const content: Record<TheoryPanelId, () => ReactNode> = {
    staff: () => (
      <>
        {reveal("staff") || !answers.includes("staff") ? (
          <TheoryStaff {...staffProps} names={staffNames && done} pitches={reveal("staff") && !hideForSound ? rendering.pitches : []} simultaneous={rendering.simultaneous} label={reveal("staff") ? `Staff: ${adapter.title(q)}` : "Empty staff"} />
        ) : (
          <div className="theory-staff-choices" role="group" aria-label="Choose the written answer">
            {staffChoices.map((choice, i) => {
              const r = adapter.render(choice);
              return (
                <button key={adapter.key(choice) + i} type="button" className="theory-staff-choice" aria-label={`Written choice ${i + 1}`} onClick={() => record("staff", adapter.gradeStaff(choice, q, spellingKnown), yoursOf(choice))}>
                  <span className="theory-choice-number" aria-hidden="true">{i + 1}</span>
                  <TheoryStaff {...staffProps} compact pitches={r.pitches} simultaneous={r.simultaneous} label={`Choice ${i + 1}`} />
                </button>
              );
            })}
          </div>
        )}
        {status("staff")}
      </>
    ),
    name: () => (
      <>
        {reveal("name") || !answers.includes("name") ? (
          <p className="chord-name-reveal">
            {reveal("name") && !hideForSound ? (
              <>
                <strong>{name.big}{context ? <span className="theory-numeral"> · {context}</span> : null}</strong>
                {nameDetail && name.small && <span>{name.small}</span>}
              </>
            ) : "—"}
          </p>
        ) : (
          <div className="theory-choice-grid" role="group" aria-label="Choose the name">
            {nameChoices.map((choice, i) => (
              <Button key={adapter.key(choice.value) + i} variant="outline" onPress={() => record("name", adapter.gradeName(choice.value, q, spellingKnown), yoursOf(choice.value, choice.label))}>
                <span className="theory-choice-number" aria-hidden="true">{i + 1}</span>
                {choice.label}
              </Button>
            ))}
          </div>
        )}
        {status("name")}
      </>
    ),
    piano: () => (
      <>
        <DigitalKeyboard
          states={keyStatesFrom({
            playback: preview.playing ? rendering.midis : [],
            target: !preview.playing && reveal("piano") && !hideForSound ? rendering.midis : [],
            pressed: pianoActive ? keys : [],
            correct: results.piano?.correct ? keys : [],
            wrong: wrongKeys,
          })}
          low={keyboardLow}
          high={keyboardHigh}
          labels={keyLabels}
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
      </>
    ),
    sound: () => (
      <>
        {hideForSound ? (
          <p className="hint">Listen with “Hear it”, then answer in the other panels.</p>
        ) : soundActive ? (
          <>
            <Button variant="outline" icon="mic" onPress={listenForSound}>Sing or play it to the mic</Button>
            <p className="hint">{listening && listenInput === "microphone" ? `Listening… ${heard.length ? `${heard.length} of ${target.length}` : ""}` : "Microphone answers check pitch, any octave."}</p>
          </>
        ) : null}
        {status("sound")}
      </>
    ),
  };
  const panelData: Record<TheoryPanelId, Record<string, string>> = {
    staff: { size: staffSize, contrast: staffContrast },
    name: { size: nameSize },
    piano: { size: keySize, contrast: keyContrast },
    sound: {},
  };

  return (
    <div className="theory-exercise" ref={root}>
      <p className="sr-only" aria-live="polite" role="status">{announce}</p>
      {header}
      <div className="theory-roles">
        <Segmented<Surface> label="Question in" help="Which panel shows the question. The other visible panels are where you answer." value={prompt} options={roleOptions} onChange={choosePrompt} />
        <Button size="sm" variant="outline" icon={preview.playing ? "stop" : "play"} title="Play the question" onPress={playIt}>{preview.playing ? "Stop" : "Hear it"}</Button>
        <PanelsMenu prompt={prompt} soundOn={soundOn} />
        {progress && <span className="hint theory-set-progress" role="status">{progress}</span>}
      </div>
      {!answers.length && <p className="hint">No panel to answer in — show another panel (Panels menu) or turn one on in Options.</p>}

      <div className="chord-panels">
        {visible.map((s) => (
          <TheoryPanel key={s} id={s} label={SURFACE_LABEL[s]} role={role(s)} roleText={roleText(s)} wide={isWide(layout, s, widgetDecl("theory", s)?.wide ?? false)} visible={visible} data={panelData[s]}>
            {content[s]()}
          </TheoryPanel>
        ))}
      </div>

      <div className="pl-row theory-next-row">
        {done ? (
          <span key="next" ref={nextWrap} className="theory-next-wrap"><Button variant="solid" onPress={next}>Next <kbd>Enter</kbd></Button></span>
        ) : (
          <Button key="skip" variant="ghost" title="Skip this question (S)" onPress={next}>Skip</Button>
        )}
        {!done && <Button key="show" variant="ghost" title="Reveal the answer (counts as a try)" onPress={giveUp}>Show answer</Button>}
        {done && showName && <span className="theory-solved-name" role="status" data-shown={giveUpState && !solved ? "revealed" : "solved"}>{adapter.title(q)}</span>}
        {solved && afterSolve?.(q)}
        <span className="hint theory-shortcuts" title="1–9 choose · Enter next or check · H or Space hear · S skip · W why · Shift+E explain · Backspace clear keys · [ ] topic · O options · ? all shortcuts">Keys: 1–9 · Enter · H · S · W · ⇧E · ?</span>
      </div>

      <details className="theory-learn" open={learnOpen} onToggle={(e) => setLearnOpen((e.currentTarget as HTMLDetailsElement).open)}>
        <summary>Explain this</summary>
        {learnOpen && (solved || tried || giveUpState ? (
          explainDisplay === "side" ? (
            <Button size="sm" variant="outline" onPress={() => explainPanel.open(buildDoc(adapter.explain(q), null, `${qKey}:learn`), { focus: true })}>Open the explanation</Button>
          ) : (
            <ExplanationBox explain={adapter.explain(q)} />
          )
        ) : (
          <Button size="sm" variant="ghost" onPress={giveUp}>Show the answer and explanation</Button>
        ))}
      </details>
    </div>
  );
}
