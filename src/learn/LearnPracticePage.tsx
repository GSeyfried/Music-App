import { useEffect, useMemo, useState } from "react";
import { chordRef, type ChordRoot } from "../library/chords";
import { useEngineClient } from "../engine/EngineContext";
import { TONIC_NAMES, SCALE_KINDS, SCALE_LABELS, scaleName } from "../practice/scales";
import { renderChord } from "../library/chords";
import type { ScaleKind } from "../practice/types";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { songChords, type SetChord } from "../theory/chordSources";
import type { WorkSummary } from "../score/types";
import { circleFrom, concatExercises, EXERCISE_CHORD_ROOTS, generateArpeggioExercise, generateProgressionExercise, generateScaleExercise, parseProgression, type ExerciseDirection, type ExerciseHands, type ExerciseNoteValue, type LeftHandPattern, type ProgressionId } from "./exercises";
import { LearnSurface, useLearn, useLearnController } from "./LearnPage";
import { PresetCards, type PresetCard } from "../components/ui/PresetCards";
import type { LearnStore } from "./learnStore";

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
  const custom = useAppSetting("learn.exercise.customProgression");
  const progressionHands = useAppSetting("learn.exercise.progressionHands");
  const everyKey = useAppSetting("learn.exercise.everyKey");
  const everyType = useAppSetting("learn.exercise.everyType");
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
    if (type === "scale") {
      const keys = everyKey ? circleFrom(tonic) : [tonic];
      const kinds = everyType ? SCALE_KINDS : [scaleKind];
      const parts = keys.flatMap((t) => kinds.map((kind) => ({ name: scaleName(t, kind), song: generateScaleExercise({ tonic: t, kind, octaves, direction, hands, noteValue, qpm }) })));
      return parts.length === 1 ? parts[0].song : concatExercises(parts, everyKey && everyType ? "Every scale in every key" : everyKey ? `${SCALE_LABELS[scaleKind]} scales in every key` : `Every scale on ${TONIC_NAMES[tonic]}`);
    }
    if (type === "arpeggio") {
      const rootPc = EXERCISE_CHORD_ROOTS.findIndex((r) => renderChord(chordRef(r, "major"))?.midis[0] === renderChord(chordRef(chordRoot, "major"))?.midis[0]);
      const roots = everyKey ? circleFrom(Math.max(0, rootPc)).map((pc) => EXERCISE_CHORD_ROOTS[pc]) : [chordRoot];
      const qualities = everyType ? (["major", "minor", "dominant-7"] as const) : [chordQuality];
      const parts = roots.flatMap((root) => qualities.map((q) => {
        const song = generateArpeggioExercise({ chord: chordRef(root, q), inversions: inversions === "all" ? "all" : Number(inversions), octaves, hands, noteValue, qpm });
        return { name: renderChord(chordRef(root, q))?.symbol ?? root, song };
      }));
      return parts.length === 1 ? parts[0].song : concatExercises(parts, everyKey && everyType ? "Every arpeggio in every key" : everyKey ? "Arpeggios in every key" : `Every chord on ${labelRoot(chordRoot)}`);
    }
    if (type === "progression") {
      // A custom progression with nothing readable yet: no song (the header shows why).
      if (progression === "custom" && !parseProgression(custom, tonic).chords.length) return null;
      return generateProgressionExercise({ tonic, progression, custom, leftHand, qpm });
    }
    if (type === "song" && songSet?.length) return generateProgressionExercise({ tonic, progression, leftHand, qpm }, songSet);
    return null;
  }, [type, tonic, scaleKind, octaves, direction, hands, noteValue, qpm, chordRoot, chordQuality, inversions, progression, custom, leftHand, songSet, everyKey, everyType]);

  useEffect(() => {
    if (!generated) return;
    const identity = type === "song" ? { type, workId, leftHand } : type === "scale" ? { type, tonic, scaleKind, octaves, direction, hands, noteValue, everyKey, everyType } : type === "arpeggio" ? { type, chordRoot, chordQuality, inversions, octaves, hands, noteValue, everyKey, everyType } : { type, tonic, progression, leftHand, ...(progression === "custom" ? { custom } : {}) };
    const id = `exercise:${JSON.stringify(identity)}`;
    store.openGenerated(id, generated.title, generated);
    store.setHands(type === "progression" || type === "song" ? progressionHands : hands);
  }, [store, generated, type, workId, leftHand, tonic, scaleKind, octaves, direction, hands, noteValue, chordRoot, chordQuality, inversions, progression, custom, progressionHands, everyKey, everyType]);

  const view = useAppSetting("learn.exercise.view");
  const viewSwitch = (
    <div className="fundamentals-views" role="tablist" aria-label="Practice view">
      <button type="button" role="tab" aria-selected={view === "presets"} onClick={() => setAppSetting("learn.exercise.view", "presets")}>Presets</button>
      <button type="button" role="tab" aria-selected={view === "practice"} onClick={() => setAppSetting("learn.exercise.view", "practice")}>Practice</button>
    </div>
  );
  if (view === "presets") {
    return (
      <div className="learn-practice-page">
        {viewSwitch}
        <div className="fundamentals-browse">
          <PracticePresets />
        </div>
      </div>
    );
  }

  return (
    <div className="learn-practice-page">
      {viewSwitch}
      <ExerciseHeader store={store} title={generated?.title ?? null} works={works} workId={workId} onWork={setWorkId} />
      {songError && <div className="learn-banner is-error">{songError}</div>}
      <LearnSurface store={store} ownsHands header={<strong className="learn-exercise-title">{generated?.title ?? "Choose a song with chords"}</strong>} />
    </div>
  );
}

// ---- Preset cards ---------------------------------------------------------------------------

interface Preset extends PresetCard {
  group: "Scales" | "Arpeggios" | "Chord progressions" | "Songs";
  apply: () => void;
}

const set = setAppSetting;
const scale = (kind: ScaleKind, everyKey = false, everyType = false) => () => {
  set("learn.exercise.type", "scale");
  set("learn.exercise.scaleKind", kind);
  set("learn.exercise.everyKey", everyKey);
  set("learn.exercise.everyType", everyType);
};
const arpeggio = (quality: "major" | "minor" | "dominant-7", everyKey = false, everyType = false) => () => {
  set("learn.exercise.type", "arpeggio");
  set("learn.exercise.chordQuality", quality);
  set("learn.exercise.everyKey", everyKey);
  set("learn.exercise.everyType", everyType);
};
const ARP_LABEL = { major: "Major", minor: "Minor", "dominant-7": "Dominant 7th" } as const;

/** Every quick-start preset of Play along: Practice (they set the same settings the header does). */
export const PRACTICE_PRESETS: readonly Preset[] = [
  ...SCALE_KINDS.map((k): Preset => ({ id: `scale:${k}`, group: "Scales", title: `${SCALE_LABELS[k]} scale`, blurb: "In the key you choose; up and down.", keywords: ["scale", k], apply: scale(k) })),
  ...(["major", "naturalMinor", "harmonicMinor"] as ScaleKind[]).map((k): Preset => ({ id: `scale:every-key:${k}`, group: "Scales", title: `${SCALE_LABELS[k]} scales in every key`, blurb: "All twelve keys round the circle of fifths, one section each.", keywords: ["scale", "all keys", "circle of fifths", k], apply: scale(k, true) })),
  { id: "scale:every-type", group: "Scales", title: "Every scale on one key", blurb: "Major, the minors, the modes, pentatonics, blues and chromatic in turn.", keywords: ["scale", "modes", "all scales"], apply: scale("major", false, true) },
  ...(["major", "minor", "dominant-7"] as const).map((q): Preset => ({ id: `arp:${q}`, group: "Arpeggios", title: `${ARP_LABEL[q]} arpeggios`, blurb: "Root position and inversions.", keywords: ["arpeggio", "broken chord", q], apply: arpeggio(q) })),
  ...(["major", "minor", "dominant-7"] as const).map((q): Preset => ({ id: `arp:every-key:${q}`, group: "Arpeggios", title: `${ARP_LABEL[q]} arpeggios in every key`, blurb: "All twelve roots round the circle of fifths.", keywords: ["arpeggio", "all keys", q], apply: arpeggio(q, true) })),
  { id: "arp:every-type", group: "Arpeggios", title: "Major, minor and 7th arpeggios", blurb: "All three chord types on one root.", keywords: ["arpeggio", "all chords"], apply: arpeggio("major", false, true) },
  ...[
    ["I-V-vi-IV", "I–V–vi–IV", "The pop progression."],
    ["ii-V-I", "ii–V–I", "The jazz cadence."],
    ["I-vi-IV-V", "I–vi–IV–V", "The fifties progression."],
    ["12-bar-blues", "12-bar blues", "Dominant sevenths on I, IV and V."],
    ["i-VI-III-VII", "i–VI–III–VII", "A minor-key loop."],
    ["custom", "Custom progression", "Type numerals (I vi ii V7) or chord names (C Am F G7)."],
  ].map(([id, title, blurb]): Preset => ({ id: `prog:${id}`, group: "Chord progressions", title, blurb, keywords: ["progression", "chords", id], apply: () => { set("learn.exercise.type", "progression"); set("learn.exercise.progression", id as ProgressionId); } })),
  { id: "song", group: "Songs", title: "A song's chords", blurb: "The chord chart of a song in your Library.", keywords: ["song", "chord chart", "library"], apply: () => set("learn.exercise.type", "song") },
];

const RECOMMENDED_PRESETS = ["scale:major", "arp:major", "prog:I-V-vi-IV", "scale:every-key:major", "prog:ii-V-I", "arp:every-type"];
const RECENT_LIMIT = 12;

/** Open a preset: apply it, remember it and go to the player. */
export function openPreset(id: string) {
  const p = PRACTICE_PRESETS.find((x) => x.id === id);
  if (!p) return;
  p.apply();
  set("learn.exercise.recent", [id, ...getAppSetting("learn.exercise.recent").filter((x) => x !== id)].slice(0, RECENT_LIMIT));
  set("learn.exercise.view", "practice");
}

function PracticePresets() {
  const recentIds = useAppSetting("learn.exercise.recent");
  const byId = (id: string) => PRACTICE_PRESETS.find((p) => p.id === id);
  const recent = recentIds.map(byId).filter((p): p is Preset => !!p).slice(0, 6);
  const recommended = RECOMMENDED_PRESETS.filter((id) => !recentIds.includes(id)).map(byId).filter((p): p is Preset => !!p);
  const groups = (["Scales", "Arpeggios", "Chord progressions", "Songs"] as const).map((g) => ({ title: g, cards: PRACTICE_PRESETS.filter((p) => p.group === g) }));
  return <PresetCards label="Practice presets" recent={recent} recommended={recommended} groups={groups} onOpen={openPreset} />;
}

const EXERCISES: { value: "scale" | "arpeggio" | "progression" | "song"; label: string }[] = [
  { value: "scale", label: "Scale" },
  { value: "arpeggio", label: "Arpeggio" },
  { value: "progression", label: "Chord progression" },
  { value: "song", label: "A song's chords" },
];
const PROGRESSIONS: { value: ProgressionId; label: string }[] = [
  { value: "I-V-vi-IV", label: "I–V–vi–IV" },
  { value: "ii-V-I", label: "ii–V–I" },
  { value: "I-vi-IV-V", label: "I–vi–IV–V" },
  { value: "12-bar-blues", label: "12-bar blues" },
  { value: "i-VI-III-VII", label: "i–VI–III–VII" },
  { value: "custom", label: "Custom…" },
];
const HAND_LABEL: Record<ExerciseHands, string> = { right: "Right hand", left: "Left hand", both: "Both hands" };

/**
 * The header: what you are practising, in one line, with each part changeable
 * right there: Exercise, Key, Progression (or scale / chord), Hands, Tempo.
 */
function ExerciseHeader({ store, title, works, workId, onWork }: { store: LearnStore; title: string | null; works: WorkSummary[]; workId: string; onWork: (id: string) => void }) {
  const type = useAppSetting("learn.exercise.type");
  const tonic = useAppSetting("learn.exercise.tonic");
  const scaleKind = useAppSetting("learn.exercise.scaleKind");
  const octaves = useAppSetting("learn.exercise.octaves");
  const exHands = useAppSetting("learn.exercise.hands");
  const noteValue = useAppSetting("learn.exercise.noteValue");
  const direction = useAppSetting("learn.exercise.direction");
  const chordRoot = useAppSetting("learn.exercise.chordRoot");
  const chordQuality = useAppSetting("learn.exercise.chordQuality");
  const inversions = useAppSetting("learn.exercise.inversions");
  const progression = useAppSetting("learn.exercise.progression");
  const custom = useAppSetting("learn.exercise.customProgression");
  const leftHand = useAppSetting("learn.exercise.leftHand");
  const qpm = useAppSetting("learn.exercise.qpm");
  const everyKey = useAppSetting("learn.exercise.everyKey");
  const everyType = useAppSetting("learn.exercise.everyType");
  const cycles = type === "scale" || type === "arpeggio";
  const tempo = useLearn(store, (s) => s.tempo);
  const playing = useLearn(store, (s) => s.hands);
  const chords = type === "progression" || type === "song";
  // Chord charts: the hand you play (the store's, which the full-screen menu can change too).
  // Scales / arpeggios: the hands the exercise is written for.
  const hands = chords ? playing : exHands;
  const parsed = type === "progression" && progression === "custom" ? parseProgression(custom, tonic) : null;
  const keyLabel = cycles && everyKey ? "Every key" : parsed?.minor || (type === "progression" && progression === "i-VI-III-VII") ? `${TONIC_NAMES[tonic]} minor` : `${TONIC_NAMES[tonic]} major`;
  const what =
    type === "scale" ? (everyType ? "Every scale" : SCALE_LABELS[scaleKind]) : type === "arpeggio" ? `${everyKey ? "Every root" : labelRoot(chordRoot)} · ${everyType ? "every chord" : chordQuality.replace("-7", " 7th")}` : type === "song" ? works.find((w) => w.id === workId)?.title ?? "a song" : PROGRESSIONS.find((p) => p.value === progression)?.label.replace("…", "");
  const summary = [EXERCISES.find((e) => e.value === type)?.label, type === "arpeggio" || type === "song" ? null : keyLabel, what, HAND_LABEL[hands], `${Math.round((qpm * tempo) / 100)} bpm`].filter(Boolean).join(" · ");
  return (
    <header className="learn-exercise-header" aria-label="What you are practising">
      <p className="learn-exercise-summary" title={title ?? undefined}>
        {summary}
      </p>
      <div className="learn-exercise-picker" role="region" aria-label="Exercise picker">
        <label>
          Exercise
          <select aria-label="Exercise" value={type} onChange={(e) => setAppSetting("learn.exercise.type", e.target.value as typeof type)}>
            {EXERCISES.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        {type === "song" ? (
          <label>
            Song
            <select aria-label="Song chords" value={workId} onChange={(e) => onWork(e.target.value)}>
              <option value="">Choose a song…</option>
              {works.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.title}
                </option>
              ))}
            </select>
          </label>
        ) : type === "arpeggio" ? (
          <>
            <label>
              Root
              <select aria-label="Chord root" value={everyKey ? "every" : chordRoot} onChange={(e) => (e.target.value === "every" ? setAppSetting("learn.exercise.everyKey", true) : (setAppSetting("learn.exercise.everyKey", false), setAppSetting("learn.exercise.chordRoot", e.target.value)))}>
                <option value="every">Every root (circle of fifths)</option>
                {EXERCISE_CHORD_ROOTS.map((root) => (
                  <option key={root} value={root}>
                    {labelRoot(root)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Chord
              <select aria-label="Chord quality" value={everyType ? "every" : chordQuality} onChange={(e) => (e.target.value === "every" ? setAppSetting("learn.exercise.everyType", true) : (setAppSetting("learn.exercise.everyType", false), setAppSetting("learn.exercise.chordQuality", e.target.value as typeof chordQuality)))}>
                <option value="every">Every chord (major, minor, 7th)</option>
                <option value="major">Major</option>
                <option value="minor">Minor</option>
                <option value="dominant-7">Dominant 7</option>
              </select>
            </label>
            <label>
              Positions
              <select aria-label="Inversions" value={inversions} onChange={(e) => setAppSetting("learn.exercise.inversions", e.target.value as typeof inversions)}>
                <option value="all">All inversions</option>
                <option value="0">Root</option>
                <option value="1">1st inversion</option>
                <option value="2">2nd inversion</option>
                <option value="3">3rd inversion</option>
              </select>
            </label>
          </>
        ) : (
          <>
            <label>
              Key
              <select aria-label="Key" value={type === "scale" && everyKey ? "every" : tonic} onChange={(e) => (e.target.value === "every" ? setAppSetting("learn.exercise.everyKey", true) : (setAppSetting("learn.exercise.everyKey", false), setAppSetting("learn.exercise.tonic", Number(e.target.value))))}>
                {type === "scale" && <option value="every">Every key (circle of fifths)</option>}
                {TONIC_NAMES.map((name, pc) => (
                  <option key={name} value={pc}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            {type === "scale" ? (
              <>
                <label>
                  Scale
                  <select aria-label="Scale kind" value={everyType ? "every" : scaleKind} onChange={(e) => (e.target.value === "every" ? setAppSetting("learn.exercise.everyType", true) : (setAppSetting("learn.exercise.everyType", false), setAppSetting("learn.exercise.scaleKind", e.target.value as ScaleKind)))}>
                    <option value="every">Every scale</option>
                    {SCALE_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {SCALE_LABELS[kind]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Direction
                  <select aria-label="Direction" value={direction} onChange={(e) => setAppSetting("learn.exercise.direction", e.target.value as ExerciseDirection)}>
                    <option value="up">Up</option>
                    <option value="down">Down</option>
                    <option value="upDown">Up & down</option>
                  </select>
                </label>
              </>
            ) : (
              <label>
                Progression
                <select aria-label="Progression" value={progression} onChange={(e) => setAppSetting("learn.exercise.progression", e.target.value as ProgressionId)}>
                  {PROGRESSIONS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {parsed && <CustomProgression value={custom} errors={parsed.errors} count={parsed.chords.length} />}
          </>
        )}
        <label>
          Hands
          <select
            aria-label="Exercise hands"
            value={hands}
            onChange={(e) => {
              const h = e.target.value as ExerciseHands;
              setAppSetting(chords ? "learn.exercise.progressionHands" : "learn.exercise.hands", h);
              store.setHands(h);
            }}
            title={chords ? "Which hand you play (the other is shown and can be played for you with Other hand)" : "Which hands the exercise is written for"}
          >
            {chords ? (
              <>
                <option value="both">Both</option>
                <option value="right">Right (chords)</option>
                <option value="left">Left (bass)</option>
              </>
            ) : (
              <>
                <option value="right">Right</option>
                <option value="left">Left</option>
                <option value="both">Both</option>
              </>
            )}
          </select>
        </label>
        <label>
          Tempo
          <span className="learn-exercise-tempo">
            <input aria-label="Exercise tempo" type="number" min={30} max={300} step={5} value={qpm} onChange={(e) => setAppSetting("learn.exercise.qpm", Number(e.target.value))} /> bpm
            {tempo !== 100 && (
              <span className="hint" title="The tempo slider in the bar below plays it slower or faster">
                {" "}
                × {tempo}% = {Math.round((qpm * tempo) / 100)}
              </span>
            )}
          </span>
        </label>
        {(type === "scale" || type === "arpeggio") && (
          <>
            <label>
              Octaves
              <select aria-label="Octaves" value={octaves} onChange={(e) => setAppSetting("learn.exercise.octaves", e.target.value as "1" | "2")}>
                <option value="1">1</option>
                <option value="2">2</option>
              </select>
            </label>
            <label>
              Notes
              <select aria-label="Note value" value={noteValue} onChange={(e) => setAppSetting("learn.exercise.noteValue", e.target.value as ExerciseNoteValue)}>
                <option value="quarter">Quarters</option>
                <option value="eighth">Eighths</option>
                <option value="sixteenth">Sixteenths</option>
              </select>
            </label>
          </>
        )}
        {chords && (
          <label>
            Left hand
            <select aria-label="Left-hand pattern" value={leftHand} onChange={(e) => setAppSetting("learn.exercise.leftHand", e.target.value as LeftHandPattern)}>
              <option value="root">Bass root</option>
              <option value="broken">Broken chord</option>
            </select>
          </label>
        )}
      </div>
    </header>
  );
}

/** Custom progression: type numerals or chord names; applied as you type (debounced). */
function CustomProgression({ value, errors, count }: { value: string; errors: string[]; count: number }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (draft === value) return;
    const t = window.setTimeout(() => setAppSetting("learn.exercise.customProgression", draft), 400);
    return () => window.clearTimeout(t);
  }, [draft, value]);
  return (
    <label className="learn-custom-progression">
      Custom progression
      <input
        aria-label="Custom progression"
        type="text"
        value={draft}
        placeholder="I vi ii V7  or  C Am F G7"
        spellCheck={false}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && setAppSetting("learn.exercise.customProgression", draft)}
      />
      <span className={errors.length ? "learn-custom-error" : "hint"}>
        {errors.length ? `Not understood: ${errors.join(", ")}` : count ? `${count} chord${count === 1 ? "" : "s"}, one per measure` : "Numerals (I vi ii V7, i ♭VI ♭III ♭VII) or chord names (C Am F G7)"}
      </span>
    </label>
  );
}
