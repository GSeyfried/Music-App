// Chord translation exercise (docs/projects/music-theory README › Chord translation
// exercise). One chord, several representations: exactly one panel is the prompt and the
// other enabled panels are where the learner answers. Switching the prompt keeps the chord.

import { useEffect, useMemo, useState } from "react";
import { playPreview } from "../audio/instruments";
import { usePreviewToggle } from "../audio/usePreviewToggle";
import { Button, Segmented } from "../components/ui/controls";
import { useEnsureInput } from "../components/InputGate";
import { DigitalKeyboard, keyStatesFrom } from "../components/DigitalKeyboard";
import { renderChord, type RenderedChord } from "../library/chords";
import type { ChordRef } from "../library/types";
import { formatName, spellMidi, type Letter } from "../music/spelling";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import type { TheoryChordSurface } from "../settings/registry";
import {
  CHORD_SURFACES,
  chordChoices,
  chordPool,
  chordTitle,
  compareChord,
  emptyPoolReason,
  gradeChoice,
  nextChord,
  toPitch,
  type AccidentalKind,
  type ChordSurface,
} from "./chordCurriculum";
import { useMicrophoneAnswer, useMidiAnswer } from "./theoryInput";
import { TheoryStaff } from "./TheoryStaff";

type PanelResult = { ok: boolean; text: string };

export function ChordTranslation({ onAttempt }: { onAttempt: (solved: boolean) => void }) {
  const clef = useAppSetting("practice.theory.clef");
  const roots = useAppSetting("practice.theory.chordRoots");
  const accidentals = useAppSetting("practice.theory.accidentals");
  const qualities = useAppSetting("practice.theory.chordQualities");
  const inversions = useAppSetting("practice.theory.inversions");
  const rareRoots = useAppSetting("practice.theory.rareRoots");
  const choiceCount = useAppSetting("practice.theory.choiceCount");
  const policy = useAppSetting("practice.theory.enharmonicAnswers");
  const voicingMatch = useAppSetting("practice.theory.chordVoicingMatch");
  const promptSetting = useAppSetting("practice.theory.chordPromptSurface");
  const answerSetting = useAppSetting("practice.theory.chordAnswerSurfaces");
  const soundOn = useAppSetting("practice.theory.chordSoundSurface");
  const listening = useAppSetting("practice.theory.listening");
  const listenInput = useAppSetting("practice.theory.listenInput");
  const keyboardNoteColors = useAppSetting("practice.theory.keyboardNoteColors");
  const ensureInput = useEnsureInput();
  const preview = usePreviewToggle();

  const pools = useMemo(
    () => ({ roots: roots as Letter[], accidentals: accidentals as AccidentalKind[], qualities, inversions: inversions.map(Number), rareRoots }),
    [roots, accidentals, qualities, inversions, rareRoots],
  );
  const pool = useMemo(() => chordPool(pools), [pools]);
  const bassTarget = () => (clef === "treble" ? 60 : clef === "bass" ? 48 : Math.random() < 0.5 ? 48 : 60);

  const prompt: ChordSurface = promptSetting === "sound" && !soundOn ? "staff" : promptSetting;
  const answers = (answerSetting as ChordSurface[]).filter((s) => s !== prompt && (s !== "sound" || soundOn));
  /** Staff and Name prompts show spelling; Piano and Sound cannot. */
  const spellingKnown = prompt === "staff" || prompt === "name";

  const [chord, setChord] = useState<RenderedChord | null>(() => nextChord(pool, bassTarget(), null));
  const [results, setResults] = useState<Partial<Record<ChordSurface, PanelResult>>>({});
  const [selected, setSelected] = useState<number[]>([]);
  const solved = !!chord && answers.length > 0 && answers.every((s) => results[s]?.ok);

  useEffect(() => {
    setChord(nextChord(pool, bassTarget(), null));
  }, [pool, clef]);
  // New chord or new roles: answers start over (the chord itself is kept on a role switch).
  useEffect(() => {
    setResults({});
    setSelected([]);
    preview.stop();
  }, [chord, prompt, answers.join()]);

  const nameChoices = useMemo(() => (chord ? chordChoices(chord.ref, pool, choiceCount, policy === "strict" && spellingKnown) : []), [chord, choiceCount, policy, spellingKnown]);
  const staffChoices = useMemo(
    () => (chord ? chordChoices(chord.ref, pool, Math.min(choiceCount, 4), prompt === "name" && policy !== "accept") : []),
    [chord, choiceCount, policy, prompt],
  );

  const record = (surface: ChordSurface, result: PanelResult) => {
    if (results[surface]?.ok) return;
    const next = { ...results, [surface]: result };
    setResults(next);
    const nowSolved = answers.every((s) => next[s]?.ok);
    if (!result.ok || nowSolved) onAttempt(nowSolved);
  };

  const pick = (surface: "name" | "staff", choice: ChordRef) => {
    if (!chord) return;
    const graded = gradeChoice(choice, chord.ref, policy, spellingKnown);
    record(surface, { ok: graded.correct, text: graded.text });
  };

  const gradeKeys = (keys: number[]): PanelResult => {
    if (!chord) return { ok: false, text: "" };
    const result = compareChord(keys, chord);
    const bass = formatName(toPitch(chord.tones[0]));
    const lenient = prompt !== "staff" || voicingMatch === "inversion";
    if (result.kind === "exact" || (result.kind === "voicing" && lenient)) return { ok: true, text: "Right keys." };
    if (result.kind === "voicing") return { ok: false, text: "Right notes and bass — now match the written octaves." };
    if (result.kind === "inversion") return { ok: false, text: prompt === "piano" || prompt === "sound" ? "Right chord, different inversion — check the lowest note." : `Right chord, different inversion — put ${bass} in the bass.` };
    const heard = result.heard ? `You built ${formatName(spellMidi(result.heard.rootPc))} ${renderChord({ root: "C", definitionId: result.heard.definitionId, inversion: 0 })?.definition.name.toLowerCase()}. ` : "";
    return { ok: false, text: `${heard}Keep going — ${prompt === "name" ? `${chord.symbol} is spelled ${chord.tones.map((t) => formatName(toPitch(t))).join(" – ")}` : "read each note, lowest first"}.` };
  };
  const pianoAnswers = answers.includes("piano") && !results.piano?.ok;
  const toggleKey = (midi: number) => {
    playPreview([{ midi, start: 0, duration: 0.7 }]);
    if (pianoAnswers) setSelected((notes) => (notes.includes(midi) ? notes.filter((n) => n !== midi) : [...notes, midi]));
  };
  useMidiAnswer((midi) => {
    if (!chord || !pianoAnswers) return;
    setSelected((notes) => {
      const next = notes.includes(midi) ? notes : [...notes, midi];
      if (listening && listenInput === "midi" && next.length === chord.midis.length) {
        const graded = gradeKeys(next);
        queueMicrotask(() => record("piano", graded));
        return graded.ok ? next : [];
      }
      return next;
    });
  });
  const [heard, setHeard] = useState("");
  useMicrophoneAnswer(
    soundOn && answers.includes("sound") && listening && listenInput === "microphone",
    () => undefined,
    (event) => {
      if (!chord || !event.chord || event.confidence < 0.5 || results.sound?.ok) return;
      const pcs = (xs: number[]) => [...new Set(xs.map((m) => ((m % 12) + 12) % 12))].sort((a, b) => a - b).join();
      const match = pcs(event.notes.map((n) => n.pitchClass)) === pcs(chord.midis) && event.chord.bass === ((chord.midis[0] % 12) + 12) % 12;
      // Only the analyser's reliable subset is graded; other chords are informational.
      if (!chord.definition.recognitionQuality) return setHeard(`Heard ${event.chord.name} — this chord type is not graded by microphone yet.`);
      setHeard(`Heard ${event.chord.name}.`);
      record("sound", match ? { ok: true, text: "Heard the right chord." } : { ok: false, text: `Heard ${event.chord.name} — keep going.` });
    },
  );
  const listenForSound = () => {
    setAppSetting("practice.theory.listening", true);
    setAppSetting("practice.theory.listenInput", "microphone");
    void ensureInput();
  };

  const playChord = () => preview.toggle(() => (chord?.midis ?? []).map((midi) => ({ midi, start: 0, duration: getAppSetting("library.chordPreviewSeconds") })));
  const next = () => setChord(nextChord(pool, bassTarget(), chord?.ref ?? null));

  if (!chord) {
    return (
      <div className="theory-prompt">
        <span>No chords to practise</span>
        <strong>{emptyPoolReason(pools)} Change the chord settings for Theory.</strong>
      </div>
    );
  }
  const reveal = (s: ChordSurface) => s === prompt || solved;
  const roleOptions = CHORD_SURFACES.filter((s) => s.value !== "sound" || soundOn);
  const status = (s: ChordSurface) => results[s] && <p className="theory-panel-status" data-ok={results[s]!.ok} role="status">{results[s]!.ok ? "✓ " : ""}{results[s]!.text}</p>;
  const panelHead = (s: ChordSurface, title: string) => (
    <div className="theory-panel-head">
      <strong>{title}</strong>
      <span className="theory-role" data-role={s === prompt ? "prompt" : answers.includes(s) ? "answer" : "off"}>{s === prompt ? "Prompt" : answers.includes(s) ? (results[s]?.ok ? "Solved" : "Your answer") : "Off"}</span>
    </div>
  );

  return (
    <div className="chord-translation">
      <div className="pl-row theory-roles">
        <Segmented<TheoryChordSurface> label="Show the chord as" value={prompt} options={roleOptions} onChange={(value) => setAppSetting("practice.theory.chordPromptSurface", value)} />
        <Button variant="outline" icon={preview.playing ? "stop" : "play"} onPress={playChord}>{preview.playing ? "Stop" : "Hear chord"}</Button>
      </div>
      {!answers.length && <p className="hint">Every answer panel is off or is the prompt. Turn on another answer panel in Theory settings.</p>}

      <div className="chord-panels">
        <section className="chord-panel" aria-label="Staff panel">
          {panelHead("staff", "Staff")}
          {reveal("staff") || !answers.includes("staff") ? (
            <TheoryStaff pitches={reveal("staff") ? chord.tones.map(toPitch) : []} simultaneous clef={clef} label={reveal("staff") ? `Staff: ${chordTitle(chord)}` : "Empty staff"} />
          ) : (
            <div className="theory-staff-choices" role="group" aria-label="Choose the written chord">
              {staffChoices.map((choice) => {
                const r = renderChord(choice, Math.round((chord.midis[0] - (renderChord(choice, 4)?.midis[0] ?? chord.midis[0])) / 12) + 4);
                return r ? (
                  <button key={`${choice.root}${choice.definitionId}${choice.inversion}`} type="button" className="theory-staff-choice" aria-label={`Written chord ${staffChoices.indexOf(choice) + 1}`} onClick={() => pick("staff", choice)}>
                    <TheoryStaff compact pitches={r.tones.map(toPitch)} simultaneous clef={clef} label={`Choice ${staffChoices.indexOf(choice) + 1}`} />
                  </button>
                ) : null;
              })}
            </div>
          )}
          {status("staff")}
        </section>

        <section className="chord-panel" aria-label="Name panel">
          {panelHead("name", "Name")}
          {reveal("name") || !answers.includes("name") ? (
            <p className="chord-name-reveal">{reveal("name") ? <><strong>{chord.symbol}</strong><span>{chord.name}, {chordTitle(chord).split(", ").pop()}</span></> : "—"}</p>
          ) : (
            <div className="theory-choice-grid" role="group" aria-label="Chord names">
              {nameChoices.map((choice) => {
                const r = renderChord(choice, 4);
                return r ? <Button key={`${choice.root}${choice.definitionId}${choice.inversion}`} variant="outline" onPress={() => pick("name", choice)}>{chordTitle(r)}</Button> : null;
              })}
            </div>
          )}
          {status("name")}
        </section>

        <section className="chord-panel chord-panel-wide" aria-label="Piano panel">
          {panelHead("piano", "Piano")}
          <DigitalKeyboard
            states={keyStatesFrom({
              playback: preview.playing ? chord.midis : [],
              target: !preview.playing && reveal("piano") ? chord.midis : [],
              pressed: pianoAnswers || results.piano?.ok ? selected : [],
            })}
            low={41}
            high={81}
            labels="all"
            useNoteColors={keyboardNoteColors}
            onPress={toggleKey}
          />
          {pianoAnswers && (
            <div className="pl-row">
              <Button variant="solid" disabled={selected.length !== chord.midis.length} onPress={() => { const graded = gradeKeys(selected); record("piano", graded); if (!graded.ok) setSelected([]); }}>Check keys</Button>
              <Button variant="ghost" icon="restart" disabled={!selected.length} onPress={() => setSelected([])}>Clear keys</Button>
            </div>
          )}
          {status("piano")}
        </section>

        {soundOn && (
          <section className="chord-panel" aria-label="Sound panel">
            {panelHead("sound", "Sound")}
            {prompt === "sound" ? (
              <p className="hint">Listen with “Hear chord”, then answer in the other panels.</p>
            ) : answers.includes("sound") && !results.sound?.ok ? (
              <>
                <Button variant="outline" icon="mic" onPress={listenForSound}>Play it to the mic</Button>
                <p className="hint" role="status">{heard || (listening && listenInput === "microphone" ? "Listening…" : "Play the chord on an acoustic instrument.")}</p>
              </>
            ) : null}
            {status("sound")}
          </section>
        )}
      </div>

      <div className="pl-row">
        {solved ? <Button variant="solid" onPress={next}>Next chord</Button> : <Button variant="ghost" onPress={next}>Skip</Button>}
      </div>
    </div>
  );
}
