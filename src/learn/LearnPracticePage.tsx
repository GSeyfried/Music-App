import { useEffect, useMemo, useState } from "react";
import { chordRef, type ChordRoot } from "../library/chords";
import { useEngineClient } from "../engine/EngineContext";
import { TONIC_NAMES, SCALE_KINDS, SCALE_LABELS } from "../practice/scales";
import type { ScaleKind } from "../practice/types";
import { setAppSetting, useAppSetting } from "../settings/appSettings";
import { songChords, type SetChord } from "../theory/chordSources";
import type { WorkSummary } from "../score/types";
import { EXERCISE_CHORD_ROOTS, generateArpeggioExercise, generateProgressionExercise, generateScaleExercise, type ExerciseDirection, type ExerciseHands, type ExerciseNoteValue, type LeftHandPattern, type ProgressionId } from "./exercises";
import { LearnSurface, useLearn, useLearnController } from "./LearnPage";

const labelRoot = (root: string) => root.replace("b", "♭").replace("#", "♯");

export function LearnPracticePage() {
  const client = useEngineClient();
  const store = useLearnController("Play along: Practice");
  const works = useLearn(store, (snapshot) => snapshot.works);
  const type = useAppSetting("learn.exercise.type");
  const tonic = useAppSetting("learn.exercise.tonic");
  const scaleKind = useAppSetting("learn.exercise.scaleKind");
  const octaves = Number(useAppSetting("learn.exercise.octaves")) as 1 | 2;
  const hands = useAppSetting("learn.exercise.hands");
  const noteValue = useAppSetting("learn.exercise.noteValue");
  const direction = useAppSetting("learn.exercise.direction");
  const chordRoot = useAppSetting("learn.exercise.chordRoot") as ChordRoot;
  const chordQuality = useAppSetting("learn.exercise.chordQuality");
  const inversions = useAppSetting("learn.exercise.inversions");
  const progression = useAppSetting("learn.exercise.progression");
  const leftHand = useAppSetting("learn.exercise.leftHand");
  const qpm = useAppSetting("learn.exercise.qpm");
  const [workId, setWorkId] = useState("");
  const [songSet, setSongSet] = useState<readonly SetChord[] | null>(null);
  const [songError, setSongError] = useState<string | null>(null);

  useEffect(() => {
    if (!workId && works[0]) setWorkId(works[0].id);
  }, [workId, works]);

  useEffect(() => {
    if (type !== "song" || !workId) {
      setSongSet(null);
      setSongError(null);
      return;
    }
    let live = true;
    setSongError(null);
    void (async () => {
      try {
        const work = await client.call("library_get", { workId });
        const arrangement = work.arrangements.find((candidate) => candidate.verified) ?? work.arrangements[0];
        if (!arrangement) throw new Error("This work has no playable arrangement.");
        const score = await client.call("library_score", { workId, arrangementId: arrangement.id });
        const found = songChords(score);
        if (!found.chords.length) throw new Error("No chord symbols or playable written chords were found in this score.");
        if (live) setSongSet(found.chords);
      } catch (error) {
        if (live) {
          setSongSet(null);
          setSongError(error instanceof Error ? error.message : String(error));
        }
      }
    })();
    return () => { live = false; };
  }, [client, type, workId]);

  const generated = useMemo(() => {
    if (type === "scale") return generateScaleExercise({ tonic, kind: scaleKind, octaves, direction, hands, noteValue, qpm });
    if (type === "arpeggio") return generateArpeggioExercise({ chord: chordRef(chordRoot, chordQuality), inversions: inversions === "all" ? "all" : Number(inversions), octaves, hands, noteValue, qpm });
    if (type === "progression") return generateProgressionExercise({ tonic, progression, leftHand, qpm });
    if (type === "song" && songSet?.length) return generateProgressionExercise({ tonic, progression, leftHand, qpm }, songSet);
    return null;
  }, [type, tonic, scaleKind, octaves, direction, hands, noteValue, qpm, chordRoot, chordQuality, inversions, progression, leftHand, songSet]);

  useEffect(() => {
    if (!generated) return;
    const identity = type === "song" ? { type, workId, leftHand } : type === "scale" ? { type, tonic, scaleKind, octaves, direction, hands, noteValue } : type === "arpeggio" ? { type, chordRoot, chordQuality, inversions, octaves, hands, noteValue } : { type, tonic, progression, leftHand };
    const id = `exercise:${JSON.stringify(identity)}`;
    store.openGenerated(id, generated.title, generated);
    store.setHands(type === "progression" || type === "song" ? "both" : hands);
  }, [store, generated, type, workId, leftHand, tonic, scaleKind, octaves, direction, hands, noteValue, chordRoot, chordQuality, inversions, progression]);

  return (
    <div className="learn-practice-page">
      <ExercisePicker works={works} workId={workId} onWork={setWorkId} />
      {songError && <div className="learn-banner is-error">{songError}</div>}
      <LearnSurface store={store} header={<strong className="learn-exercise-title">{generated?.title ?? "Choose a song with chords"}</strong>} />
    </div>
  );
}

function ExercisePicker({ works, workId, onWork }: { works: WorkSummary[]; workId: string; onWork: (id: string) => void }) {
  const type = useAppSetting("learn.exercise.type");
  const tonic = useAppSetting("learn.exercise.tonic");
  const scaleKind = useAppSetting("learn.exercise.scaleKind");
  const octaves = useAppSetting("learn.exercise.octaves");
  const hands = useAppSetting("learn.exercise.hands");
  const noteValue = useAppSetting("learn.exercise.noteValue");
  const direction = useAppSetting("learn.exercise.direction");
  const chordRoot = useAppSetting("learn.exercise.chordRoot");
  const chordQuality = useAppSetting("learn.exercise.chordQuality");
  const inversions = useAppSetting("learn.exercise.inversions");
  const progression = useAppSetting("learn.exercise.progression");
  const leftHand = useAppSetting("learn.exercise.leftHand");
  const qpm = useAppSetting("learn.exercise.qpm");
  return (
    <div className="learn-exercise-picker" role="region" aria-label="Exercise picker">
      <label>Exercise<select aria-label="Exercise" value={type} onChange={(event) => setAppSetting("learn.exercise.type", event.target.value as typeof type)}><option value="scale">Scale</option><option value="arpeggio">Arpeggio</option><option value="progression">Chord progression</option><option value="song">A song's chords</option></select></label>
      {type === "song" ? (
        <label>Song<select aria-label="Song chords" value={workId} onChange={(event) => onWork(event.target.value)}><option value="">Choose a song…</option>{works.map((work) => <option key={work.id} value={work.id}>{work.title}</option>)}</select></label>
      ) : type === "arpeggio" ? <>
        <label>Root<select aria-label="Chord root" value={chordRoot} onChange={(event) => setAppSetting("learn.exercise.chordRoot", event.target.value)}>{EXERCISE_CHORD_ROOTS.map((root) => <option key={root} value={root}>{labelRoot(root)}</option>)}</select></label>
        <label>Chord<select aria-label="Chord quality" value={chordQuality} onChange={(event) => setAppSetting("learn.exercise.chordQuality", event.target.value as typeof chordQuality)}><option value="major">Major</option><option value="minor">Minor</option><option value="dominant-7">Dominant 7</option></select></label>
        <label>Positions<select aria-label="Inversions" value={inversions} onChange={(event) => setAppSetting("learn.exercise.inversions", event.target.value as typeof inversions)}><option value="all">All inversions</option><option value="0">Root</option><option value="1">1st inversion</option><option value="2">2nd inversion</option><option value="3">3rd inversion</option></select></label>
      </> : <>
        <label>Key<select aria-label="Key" value={tonic} onChange={(event) => setAppSetting("learn.exercise.tonic", Number(event.target.value))}>{TONIC_NAMES.map((name, pc) => <option key={name} value={pc}>{name}</option>)}</select></label>
        {type === "scale" ? <>
          <label>Scale<select aria-label="Scale kind" value={scaleKind} onChange={(event) => setAppSetting("learn.exercise.scaleKind", event.target.value as ScaleKind)}>{SCALE_KINDS.map((kind) => <option key={kind} value={kind}>{SCALE_LABELS[kind]}</option>)}</select></label>
          <label>Direction<select aria-label="Direction" value={direction} onChange={(event) => setAppSetting("learn.exercise.direction", event.target.value as ExerciseDirection)}><option value="up">Up</option><option value="down">Down</option><option value="upDown">Up & down</option></select></label>
        </> : <label>Progression<select aria-label="Progression" value={progression} onChange={(event) => setAppSetting("learn.exercise.progression", event.target.value as ProgressionId)}><option value="I-V-vi-IV">I–V–vi–IV</option><option value="ii-V-I">ii–V–I</option><option value="I-vi-IV-V">I–vi–IV–V</option><option value="12-bar-blues">12-bar blues</option><option value="i-VI-III-VII">i–VI–III–VII</option></select></label>}
      </>}
      {(type === "scale" || type === "arpeggio") && <>
        <label>Octaves<select aria-label="Octaves" value={octaves} onChange={(event) => setAppSetting("learn.exercise.octaves", event.target.value as "1" | "2")}><option value="1">1</option><option value="2">2</option></select></label>
        <label>Hands<select aria-label="Exercise hands" value={hands} onChange={(event) => setAppSetting("learn.exercise.hands", event.target.value as ExerciseHands)}><option value="right">Right</option><option value="left">Left</option><option value="both">Both</option></select></label>
        <label>Notes<select aria-label="Note value" value={noteValue} onChange={(event) => setAppSetting("learn.exercise.noteValue", event.target.value as ExerciseNoteValue)}><option value="quarter">Quarters</option><option value="eighth">Eighths</option><option value="sixteenth">Sixteenths</option></select></label>
      </>}
      {(type === "progression" || type === "song") && <label>Left hand<select aria-label="Left-hand pattern" value={leftHand} onChange={(event) => setAppSetting("learn.exercise.leftHand", event.target.value as LeftHandPattern)}><option value="root">Bass root</option><option value="broken">Broken chord</option></select></label>}
      <label>Tempo<input aria-label="Exercise tempo" type="number" min={30} max={180} step={5} value={qpm} onChange={(event) => setAppSetting("learn.exercise.qpm", Number(event.target.value))} /> bpm</label>
    </div>
  );
}
