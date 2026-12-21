// Play along: Fundamentals — generated curriculum exercises on the shared
// falling-notes player (LearnSurface / LearnStore). Only the content source
// differs from Play along: Practice; see docs/projects/learn-songs/FUNDAMENTALS.md.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "../components/ui/controls";
import { SCALE_KINDS, SCALE_LABELS, TONIC_NAMES } from "../practice/scales";
import type { ScaleKind } from "../practice/types";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import type { AppSettings } from "../settings/registry";
import {
  FUNDAMENTALS_MODULES,
  FUNDAMENTALS_REGISTRY,
  generateFundamental,
  getFundamentalsDefinition,
  judgingFor,
  nextSeed,
  normalizeFundamentalsConfig,
  readProgress,
  LESSON_DONE_ACCURACY,
  COURSE_TESTS,
  RECOMMENDED_PATH,
  recordFundamentalsPass,
  touchRecent,
  type CourseLesson,
  type RecentEntry,
  executionKey,
  type FundamentalsConfig,
  type FundamentalsDefinition,
  type FundamentalsOption,
} from "./fundamentals";
import { Modal } from "../components/ui/Modal";
import { ContextMenu } from "../components/ui/ContextMenu";
import { HelpTip } from "../components/ui/controls";
import { PresetCards, type PresetCard } from "../components/ui/PresetCards";
import { courseSteps, doneSet, FundamentalsCourse, stepAfter, upNext } from "./FundamentalsCourse";
import { LearnSurface, useLearn, useLearnController, type StageDisplay } from "./LearnPage";
import { songToScore } from "./songScore";
import { FeedbackCard, GuidedCoach, GuidedLessons } from "./GuidedLessons";
import { coachVerdict, type CoachAction, type CoachVerdict } from "./fundamentals/coachRules";
import { guidedKey, nextGuided, parseGuided, prevGuided, stepAt, type GuidedAt } from "./fundamentals/lessons";
import type { LearnSong } from "./song";
import "./fundamentals.css";

const STAGE_LABEL = { learn: "Learn", drill: "Drill", test: "Test", integrate: "Integrate" } as const;
const DIFFICULTY = ["beginner", "developing", "intermediate", "advanced"] as const;
const QUALITY_CHOICES: [string, string][] = [
  ["major", "Major"], ["minor", "Minor"], ["diminished", "Dim"], ["augmented", "Aug"], ["sus2", "Sus2"], ["sus4", "Sus4"],
  ["major-7", "Maj7"], ["minor-7", "m7"], ["dominant-7", "7"], ["half-diminished-7", "ø7"], ["diminished-7", "°7"], ["minor-major-7", "m(maj7)"],
  ["add-9", "add9"], ["minor-add-9", "m(add9)"], ["major-9", "Maj9"], ["minor-9", "m9"], ["dominant-9", "9"],
];
const MASTERY_LABEL = { introduced: "Introduced", developing: "Developing", fluent: "Fluent", integrated: "Integrated" } as const;

const csv = (value: string) => value.split(",").map((v) => v.trim()).filter(Boolean);
const nums = (value: string) => csv(value).map(Number).filter(Number.isFinite);

/** Settings that a definition's defaults can set (config field → setting id). */
function applyDefaults(defaults: Partial<FundamentalsConfig>) {
  const set = <K extends keyof AppSettings>(k: K, v: AppSettings[K]) => setAppSetting(k, v);
  if (defaults.hands) set("learn.fundamentals.hands", defaults.hands);
  if (defaults.scaleKind) set("learn.fundamentals.scaleKind", defaults.scaleKind);
  if (defaults.meter) set("learn.fundamentals.meter", defaults.meter);
  if (defaults.subdivision) set("learn.fundamentals.subdivision", defaults.subdivision);
  if (defaults.octaves) set("learn.fundamentals.octaveRange", String(defaults.octaves) as "1" | "2" | "3");
  if (defaults.ordering) set("learn.fundamentals.ordering", defaults.ordering);
  if (defaults.accompaniment) set("learn.fundamentals.accompaniment", defaults.accompaniment);
  if (defaults.voicing) set("learn.fundamentals.voicing", defaults.voicing);
  if (defaults.allowedInversions) set("learn.fundamentals.inversions", defaults.allowedInversions.join(","));
  if (defaults.holdCommonTones !== undefined) set("learn.fundamentals.holdCommonTones", defaults.holdCommonTones);
  if (defaults.chordQualities) set("learn.fundamentals.chordQualities", defaults.chordQualities.join(","));
  if (defaults.allowedDegrees) set("learn.fundamentals.scaleDegrees", defaults.allowedDegrees.join(","));
  if (defaults.measures) set("learn.fundamentals.measures", defaults.measures);
  if (defaults.texture) set("learn.fundamentals.texture", defaults.texture);
  if (defaults.direction) set("learn.fundamentals.direction", defaults.direction);
  if (defaults.melodyComplexity) set("learn.fundamentals.melodyComplexity", defaults.melodyComplexity);
  if (defaults.difficulty) set("learn.fundamentals.difficulty", (["beginner", "developing", "intermediate", "advanced"] as const)[defaults.difficulty - 1]);
}

function displaySong(song: LearnSong, noteNames: boolean, conceptLabels: boolean): LearnSong {
  return {
    ...song,
    notes: noteNames ? song.notes : song.notes.map(({ label: _label, ...note }) => note),
    ...(conceptLabels ? {} : { chords: undefined }),
  };
}

export function FundamentalsPage() {
  const store = useLearnController("Play along: Fundamentals");
  const s = {
    module: useAppSetting("learn.fundamentals.module"),
    exercise: useAppSetting("learn.fundamentals.exercise"),
    stage: useAppSetting("learn.fundamentals.stage"),
    tonic: useAppSetting("learn.fundamentals.tonic"),
    scaleKind: useAppSetting("learn.fundamentals.scaleKind"),
    difficulty: useAppSetting("learn.fundamentals.difficulty"),
    hands: useAppSetting("learn.fundamentals.hands"),
    qpm: useAppSetting("learn.fundamentals.qpm"),
    meter: useAppSetting("learn.fundamentals.meter"),
    seed: useAppSetting("learn.fundamentals.seed"),
    octaves: useAppSetting("learn.fundamentals.octaveRange"),
    direction: useAppSetting("learn.fundamentals.direction"),
    qualities: useAppSetting("learn.fundamentals.chordQualities"),
    degrees: useAppSetting("learn.fundamentals.scaleDegrees"),
    inversions: useAppSetting("learn.fundamentals.inversions"),
    subdivision: useAppSetting("learn.fundamentals.subdivision"),
    measures: useAppSetting("learn.fundamentals.measures"),
    ordering: useAppSetting("learn.fundamentals.ordering"),
    accompaniment: useAppSetting("learn.fundamentals.accompaniment"),
    complexity: useAppSetting("learn.fundamentals.melodyComplexity"),
    texture: useAppSetting("learn.fundamentals.texture"),
    voicing: useAppSetting("learn.fundamentals.voicing"),
    hold: useAppSetting("learn.fundamentals.holdCommonTones"),
    judging: useAppSetting("learn.fundamentals.judging"),
    noteNames: useAppSetting("learn.fundamentals.noteNames"),
    fingerings: useAppSetting("learn.fundamentals.fingerings"),
    conceptLabels: useAppSetting("learn.fundamentals.conceptLabels"),
    favorites: useAppSetting("learn.fundamentals.favorites"),
    progress: useAppSetting("learn.fundamentals.progress"),
    advanced: useAppSetting("learn.fundamentals.advanced"),
    view: useAppSetting("learn.fundamentals.view"),
    atEnd: useAppSetting("learn.fundamentals.atEnd"),
    display: useAppSetting("learn.fundamentals.display"),
    guided: useAppSetting("learn.fundamentals.guided"),
    changeAfter: useAppSetting("learn.fundamentals.changeAfter"),
    changeMode: useAppSetting("learn.fundamentals.changeMode"),
    guidedDone: useAppSetting("learn.fundamentals.guidedDone"),
  };
  const mod = FUNDAMENTALS_MODULES.find((m) => m.id === s.module) ?? FUNDAMENTALS_MODULES[0];
  const inModule = FUNDAMENTALS_REGISTRY.filter((d) => d.module === mod.module);
  const listed = s.stage === "all" ? inModule : inModule.filter((d) => d.stage === s.stage);
  const definition = getFundamentalsDefinition(s.exercise) ?? listed[0] ?? inModule[0];
  const options = new Set<FundamentalsOption>(definition.options);

  const config = useMemo(
    () =>
      normalizeFundamentalsConfig({
        exerciseId: definition.id,
        tonic: s.tonic,
        scaleKind: s.scaleKind,
        difficulty: (DIFFICULTY.indexOf(s.difficulty) + 1) as FundamentalsConfig["difficulty"],
        hands: s.hands,
        tempo: s.qpm,
        meter: s.meter,
        octaves: Number(s.octaves) as 1 | 2 | 3,
        direction: s.direction,
        chordQualities: csv(s.qualities),
        allowedDegrees: nums(s.degrees),
        allowedInversions: nums(s.inversions),
        subdivision: s.subdivision,
        measures: s.measures,
        ordering: s.ordering,
        accompaniment: s.accompaniment,
        melodyComplexity: s.complexity,
        texture: s.texture,
        voicing: s.voicing,
        holdCommonTones: s.hold,
        fingerings: s.fingerings,
        seed: s.seed,
      }),
    [definition.id, s.tonic, s.scaleKind, s.difficulty, s.hands, s.qpm, s.meter, s.octaves, s.direction, s.qualities, s.degrees, s.inversions, s.subdivision, s.measures, s.ordering, s.accompaniment, s.complexity, s.texture, s.voicing, s.hold, s.fingerings, s.seed],
  );
  const result = useMemo(() => {
    try {
      return { generated: generateFundamental(config), error: null };
    } catch (e) {
      return { generated: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [config]);
  const generated = result.generated;
  // Sheet music of the exercise (from the raw song, so spelling uses the generator's names).
  const sheet = useMemo(() => {
    if (!generated) return null;
    try {
      return songToScore(generated.song);
    } catch {
      return null;
    }
  }, [generated]);
  const display: StageDisplay = s.display === "auto" ? definition.display : s.display;

  // Guided lesson: the step in progress, active while its exercise is the one open.
  const guidedAt = parseGuided(s.guided);
  const guidedStep = guidedAt ? stepAt(guidedAt) : null;
  const guidedActive = !!guidedStep && guidedStep.id === definition.id;
  const [coachResult, setCoachResult] = useState<{ accuracy: number; good: boolean } | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [setsOpen, setSetsOpen] = useState(false);
  const [learnOpen, setLearnOpen] = useState(false);
  const [headMenu, setHeadMenu] = useState<{ x: number; y: number } | null>(null);
  const [verdict, setVerdict] = useState<CoachVerdict | null>(null);
  const [applied, setApplied] = useState<string | null>(null);
  const coachThresholds = {
    wrongRateSlower: useAppSetting("learn.coach.wrongRateSlower"),
    changeSlowMs: useAppSetting("learn.coach.changeSlowMs"),
    timingOk: useAppSetting("learn.coach.timingOk"),
    roughAccuracy: useAppSetting("learn.coach.roughAccuracy"),
    greatAccuracy: useAppSetting("learn.coach.greatAccuracy"),
    slowerStep: useAppSetting("learn.coach.slowerStep"),
    fasterStep: useAppSetting("learn.coach.fasterStep"),
    minTempo: 40,
    maxTempo: 150,
  };
  const coachAuto = useAppSetting("learn.coach.auto");
  const feedbackOn = useAppSetting("learn.coach.feedback");

  // Open the exercise on the shared player. Visual hints never change its identity.
  useEffect(() => {
    if (!generated) return;
    const { exerciseId, tonic, scaleKind, seed, ...rest } = generated.config;
    const id = `fundamentals:${JSON.stringify({ exerciseId, tonic, scaleKind, seed, ...rest, fingerings: undefined })}`;
    const judging = guidedActive && guidedStep?.free ? { match: "any" as const, free: true } : s.judging === "exact" ? { match: "exact" as const, free: false } : judgingFor(generated.validation);
    store.openGenerated(id, `${generated.definition.title} · ${generated.keyName}`, displaySong(generated.song, s.noteNames, s.conceptLabels), judging);
    store.setHands(generated.config.hands);
  }, [store, generated, s.noteNames, s.conceptLabels, s.judging, guidedActive && guidedStep?.free]);

  // Record finished passes into Fundamentals progress (concept mastery + per-key execution).
  const lastPass = useLearn(store, (snap) => snap.lastPass);
  const recorded = useRef<unknown>(null);
  useEffect(() => {
    if (!lastPass || !generated || recorded.current === lastPass) return;
    recorded.current = lastPass;
    const next = recordFundamentalsPass(
      readProgress(getAppSetting("learn.fundamentals.progress")),
      { at: Date.now(), exerciseId: generated.definition.id, tonic: generated.config.tonic, scaleKind: generated.config.scaleKind, hands: generated.config.hands, bpm: Math.round((generated.config.tempo * lastPass.tempo) / 100), accuracy: lastPass.noteAccuracy, timing: lastPass.timingAccuracy, seed: generated.seed },
      generated.transitions,
      generated.definition.stage === "integrate",
    );
    setAppSetting("learn.fundamentals.progress", next as unknown as Record<string, unknown>);
    {
      const snap = store.getSnapshot();
      const v = coachVerdict(lastPass, { tempo: snap.tempo, mode: snap.mode, diagnosis: snap.diagnosis, free: guidedActive && !!guidedStep?.free, hasNext: !!(guidedActive ? guidedAt && nextGuided(guidedAt) : nextTarget) }, coachThresholds);
      setVerdict(v);
      // Dynamic: apply the tempo / mode suggestion for the next pass, and say so.
      const first = v.actions[0];
      if (coachAuto && (first.kind === "tempo" || first.kind === "mode") && v.grade !== "good") {
        runAction(first, true);
        setApplied(`Changed for the next pass: ${first.label}.`);
      } else setApplied(null);
    }
    if (guidedActive && guidedAt) {
      const good = !!guidedStep?.free || lastPass.noteAccuracy >= LESSON_DONE_ACCURACY;
      setCoachResult({ accuracy: lastPass.noteAccuracy, good });
      const key = guidedKey(guidedAt);
      const done = getAppSetting("learn.fundamentals.guidedDone");
      if (good && !done.includes(key)) setAppSetting("learn.fundamentals.guidedDone", [...done, key]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastPass, generated]);

  // Looping: after N whole passes, change the exercise (Smart / new notes / key / mix / next).
  const loops = useRef({ id: "", count: 0, changes: 0 });
  const looped = useRef<unknown>(null);
  useEffect(() => {
    if (!lastPass || looped.current === lastPass || s.atEnd !== "loop" || s.changeAfter <= 0 || !generated) return;
    looped.current = lastPass;
    const snap = store.getSnapshot();
    const whole = !!snap.song && snap.selection.first === 0 && snap.selection.last === snap.song.measures.length - 1;
    if (!whole) return;
    const id = `${generated.definition.id}|${generated.config.tonic}|${generated.seed}`;
    if (loops.current.id !== id) loops.current = { id, count: 0, changes: loops.current.changes };
    if (++loops.current.count < s.changeAfter) return;
    loops.current.count = 0;
    const n = ++loops.current.changes;
    const kind = generated.definition.spec.kind;
    const shapeDrill = ["scale", "arpeggio", "chords", "diatonic", "interval", "dyad", "tendency"].includes(kind);
    const mode = s.changeMode === "smart" ? (shapeDrill || n % 2 === 0 ? "key" : "variation") : s.changeMode;
    const wasPlaying = snap.playing;
    if (mode === "next") return goNext(true);
    if (mode === "variation" || mode === "mix") setAppSetting("learn.fundamentals.seed", nextSeed(s.seed));
    if (mode === "key") setAppSetting("learn.fundamentals.tonic", (s.tonic + 7) % 12);
    if (mode === "mix") setAppSetting("learn.fundamentals.tonic", [0, 7, 5, 2, 10, 9, 3, 4, 8, 11, 1, 6].filter((k) => k !== s.tonic)[Math.floor(Math.random() * 11)]);
    setApplied(`Changed after ${s.changeAfter} loop${s.changeAfter > 1 ? "s" : ""}: ${mode === "key" ? "next key" : mode === "mix" ? "new key and notes" : "new notes"}.`);
    if (wasPlaying) window.setTimeout(() => !store.getSnapshot().playing && store.togglePlay(), 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastPass]);

  // At the end of a whole-exercise pass: continue to the next lesson when chosen.
  const ended = useRef<unknown>(null);
  useEffect(() => {
    if (!lastPass || ended.current === lastPass || s.atEnd !== "next") return;
    ended.current = lastPass;
    // In a lesson, move on only after a good pass; otherwise stay and try again.
    if (guidedActive && !guidedStep?.free && lastPass.noteAccuracy < LESSON_DONE_ACCURACY) return;
    const snap = store.getSnapshot();
    const whole = !!snap.song && snap.selection.first === 0 && snap.selection.last === snap.song.measures.length - 1;
    if (whole && !snap.playing) goNext(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastPass, s.atEnd]);

  // Note what you actually play, for Resume.
  const playing = useLearn(store, (snap) => snap.playing);
  // Starting to play clears the last pass's feedback (the lesson card folds to its pill).
  useEffect(() => {
    if (!playing) return;
    setVerdict(null);
    setCoachResult(null);
  }, [playing]);
  // Looping keeps playing between passes: the feedback then fades after a few seconds.
  const hideAfter = useAppSetting("learn.coach.hideSeconds");
  useEffect(() => {
    if (!playing || (!verdict && !coachResult) || hideAfter <= 0) return;
    const t = window.setTimeout(() => {
      setVerdict(null);
      setCoachResult(null);
    }, hideAfter * 1000);
    return () => window.clearTimeout(t);
  }, [playing, verdict, coachResult, hideAfter]);
  useEffect(() => {
    if (!playing || !generated) return;
    const p = readProgress(getAppSetting("learn.fundamentals.progress"));
    if (p.recent[0]?.exerciseId === generated.definition.id && p.recent[0]?.tonic === generated.config.tonic && p.recent[0]?.seed === generated.seed) return;
    setAppSetting("learn.fundamentals.progress", touchRecent(p, { exerciseId: generated.definition.id, tonic: generated.config.tonic, scaleKind: generated.config.scaleKind, hands: generated.config.hands, seed: generated.seed, at: Date.now() }) as unknown as Record<string, unknown>);
  }, [playing, generated]);

  const progress = readProgress(s.progress);
  const concept = progress.concepts[definition.id];
  const exec = generated ? progress.execution[executionKey({ exerciseId: definition.id, tonic: config.tonic, scaleKind: config.scaleKind, hands: config.hands })] : undefined;

  const chooseExercise = (d: FundamentalsDefinition) => {
    setAppSetting("learn.fundamentals.exercise", d.id);
    applyDefaults(d.defaults);
  };
  const chooseModule = (id: string) => {
    setAppSetting("learn.fundamentals.module", id);
    const first = FUNDAMENTALS_REGISTRY.find((d) => d.module === FUNDAMENTALS_MODULES.find((m) => m.id === id)?.module);
    if (first) chooseExercise(first);
  };
  /** Open a course lesson or library exercise on the player (with the lesson's suggested key). */
  const openLesson = (lesson: CourseLesson) => {
    const d = getFundamentalsDefinition(lesson.id);
    if (!d) return;
    const m = FUNDAMENTALS_MODULES.find((x) => x.module === d.module);
    if (m) setAppSetting("learn.fundamentals.module", m.id);
    chooseExercise(d);
    if (lesson.tonic !== undefined) setAppSetting("learn.fundamentals.tonic", lesson.tonic);
    if (lesson.scaleKind) setAppSetting("learn.fundamentals.scaleKind", lesson.scaleKind);
    if (lesson.hands) setAppSetting("learn.fundamentals.hands", lesson.hands);
    setAppSetting("learn.fundamentals.view", "practice");
  };
  const resume = (r: RecentEntry) => {
    openLesson({ id: r.exerciseId, tonic: r.tonic, scaleKind: r.scaleKind as ScaleKind, hands: r.hands as FundamentalsConfig["hands"] });
    setAppSetting("learn.fundamentals.seed", r.seed);
  };
  const nextLesson = stepAfter(definition.id);
  // Skip / continue target: the course's next step, else the next exercise in the module.
  const nextTarget: CourseLesson | null = nextLesson ?? (() => {
    const list = FUNDAMENTALS_REGISTRY.filter((d) => d.module === definition.module);
    const i = list.findIndex((d) => d.id === definition.id);
    return i >= 0 && list[i + 1] ? { id: list[i + 1].id } : null;
  })();
  /** Open a guided step: its exercise, key, hands and options, freshly seeded. */
  const openGuided = (at: GuidedAt) => {
    const st = stepAt(at);
    if (!st) return;
    openLesson({ id: st.id, tonic: st.tonic, scaleKind: st.scaleKind, hands: st.hands });
    if (st.config) applyDefaults(st.config);
    setAppSetting("learn.fundamentals.seed", nextSeed(Math.floor(Math.random() * 2 ** 31)));
    setAppSetting("learn.fundamentals.guided", guidedKey(at));
    setCoachResult(null);
  };
  const guidedNext = guidedActive && guidedAt ? nextGuided(guidedAt) : null;
  /** Carry out a coach suggestion. */
  const runAction = (a: CoachAction, auto = false) => {
    if (a.kind === "tempo") store.setTempo(a.tempo);
    else if (a.kind === "mode") store.setMode(a.mode);
    else if (a.kind === "focus") store.setSelection({ first: a.first, last: a.last });
    else if (a.kind === "again") setAppSetting("learn.fundamentals.seed", nextSeed(s.seed));
    else if (a.kind === "next") goNext(false);
    else if (a.kind === "newKey") {
      const keys = [0, 7, 5, 2, 10, 9, 3, 4, 8, 11, 1, 6].filter((k) => k !== s.tonic);
      setAppSetting("learn.fundamentals.tonic", keys[Math.floor(Math.random() * Math.min(keys.length, 6))]);
    }
    if (!auto) {
      setVerdict(null);
      setCoachResult(null);
      setApplied(null);
    }
  };
  const goNext = (start: boolean) => {
    if (guidedNext) {
      openGuided(guidedNext);
      if (start) window.setTimeout(() => store.getSnapshot().mode !== "wait" && !store.getSnapshot().playing && store.togglePlay(), 400);
      return;
    }
    if (!nextTarget) return;
    openLesson(nextTarget);
    // Start the next one once it has opened (Wait for me starts on your first key anyway).
    if (start) window.setTimeout(() => store.getSnapshot().mode !== "wait" && !store.getSnapshot().playing && store.togglePlay(), 400);
  };
  const setAtEnd = (v: "loop" | "next") => {
    setAppSetting("learn.fundamentals.atEnd", v);
    setAppSetting("learn.loop", v === "loop");
  };

  const saveFavorite = () => {
    const serialized = JSON.stringify(config);
    if (s.favorites.some((f) => JSON.stringify(f) === serialized)) return;
    setAppSetting("learn.fundamentals.favorites", [...s.favorites, { ...config, title: definition.title } as unknown as Record<string, unknown>]);
  };
  const loadFavorite = (index: number) => {
    const f = s.favorites[index] as unknown as FundamentalsConfig | undefined;
    if (!f) return;
    const d = getFundamentalsDefinition(f.exerciseId);
    if (!d) return;
    setAppSetting("learn.fundamentals.module", FUNDAMENTALS_MODULES.find((m) => m.module === d.module)!.id);
    setAppSetting("learn.fundamentals.exercise", d.id);
    setAppSetting("learn.fundamentals.tonic", f.tonic);
    setAppSetting("learn.fundamentals.scaleKind", f.scaleKind);
    setAppSetting("learn.fundamentals.hands", f.hands);
    setAppSetting("learn.fundamentals.qpm", f.tempo);
    setAppSetting("learn.fundamentals.seed", f.seed);
    applyDefaults(f);
  };

  const multi = (setting: "learn.fundamentals.chordQualities" | "learn.fundamentals.scaleDegrees" | "learn.fundamentals.inversions", current: string, value: string) => {
    const list = csv(current);
    const next = list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
    if (next.length) setAppSetting(setting, next.join(","));
  };

  const tempo = useLearn(store, (snap) => snap.tempo);
  const summary = [STAGE_LABEL[definition.stage], { right: "Right hand", left: "Left hand", both: "Both hands" }[s.hands], `${Math.round((s.qpm * tempo) / 100)} bpm`].join(" · ");

  const viewSwitch = (
    <div className="fundamentals-views" role="tablist" aria-label="Fundamentals view">
      <button type="button" role="tab" aria-selected={s.view === "modules"} onClick={() => setAppSetting("learn.fundamentals.view", "modules")}>Modules</button>
      <button type="button" role="tab" aria-selected={s.view === "browse"} onClick={() => setAppSetting("learn.fundamentals.view", "browse")}>Browse</button>
      <button type="button" role="tab" aria-selected={s.view === "practice"} onClick={() => setAppSetting("learn.fundamentals.view", "practice")}>Practice</button>
    </div>
  );

  if (s.view === "browse") {
    const done = doneSet(progress);
    const toCard = (d: FundamentalsDefinition): PresetCard => ({
      id: d.id,
      title: d.title,
      blurb: d.description.endsWith(`${d.title}.`) ? undefined : d.description,
      meta: `${d.category} · ${STAGE_LABEL[d.stage]}${progress.concepts[d.id] ? ` · ${MASTERY_LABEL[progress.concepts[d.id].mastery]}` : ""}`,
      badge: done.has(d.id) ? "✓" : d.spec.kind === "mix" ? "Test" : undefined,
      keywords: [d.category, STAGE_LABEL[d.stage], d.spec.kind, d.theory.slice(0, 160), ...(d.defaults.meter ? [d.defaults.meter] : [])],
    });
    const defs = (ids: string[]) => [...new Set(ids)].map((id) => getFundamentalsDefinition(id)).filter((d): d is FundamentalsDefinition => !!d);
    const next = upNext(progress);
    const steps = courseSteps();
    const ni = next ? steps.findIndex((x) => x.id === next.id) : -1;
    const recommended = defs([...(ni >= 0 ? steps.slice(ni, ni + 3).map((x) => x.id) : []), ...RECOMMENDED_PATH.filter((id) => !done.has(id))]).slice(0, 8);
    const recentDefs = defs(progress.recent.map((r) => r.exerciseId)).slice(0, 8);
    return (
      <div className="learn-practice-page fundamentals-page">
        {viewSwitch}
        <div className="fundamentals-browse">
          <PresetCards
            label="Fundamentals exercises"
            recent={recentDefs.map(toCard)}
            recommended={recommended.map(toCard)}
            groups={[
              ...FUNDAMENTALS_MODULES.map((m) => ({ title: m.label, cards: FUNDAMENTALS_REGISTRY.filter((d) => d.module === m.module).map(toCard) })),
              { title: "Course tests", cards: COURSE_TESTS.map(toCard) },
            ]}
            onOpen={(id) => {
              const r = progress.recent.find((x) => x.exerciseId === id);
              if (r) resume(r);
              else openLesson({ id });
            }}
          />
        </div>
      </div>
    );
  }

  if (s.view === "modules") {
    return (
      <div className="learn-practice-page fundamentals-page">
        {viewSwitch}
        <GuidedLessons done={s.guidedDone} current={guidedActive ? guidedAt : null} onOpen={openGuided} />
        <div className="fx-more">
          <button type="button" className="fx-btn" onClick={() => setSetsOpen(true)} title="The older unit lists: each unit's exercises in order, with unit tests">Practice sets…</button>
          <button type="button" className="fx-btn" onClick={() => setAppSetting("learn.fundamentals.view", "browse")}>Browse all exercises</button>
        </div>
        {setsOpen && (
          <Modal title="Practice sets" subtitle="Exercise lists by unit, with unit tests and reviews." width={860} onClose={() => setSetsOpen(false)}>
            <FundamentalsCourse progress={progress} currentId={definition.id} onOpen={(l) => { setSetsOpen(false); openLesson(l); }} onResume={(r) => { setSetsOpen(false); resume(r); }} />
          </Modal>
        )}
      </div>
    );
  }

  return (
    <div className="learn-practice-page fundamentals-page">
      {viewSwitch}
      <header className="fx-head" aria-label="Fundamentals exercise configuration" onContextMenu={(e) => { e.preventDefault(); setHeadMenu({ x: e.clientX, y: e.clientY }); }}>
        <div className="fx-top">
          <div className="fx-title">
            <span className="fx-module">{mod.label}</span>
            <h2>{definition.title}</h2>
            {generated && <span className="fx-key">{generated.keyName}</span>}
            <span className="fx-stat">{summary}</span>
            {concept && <span className={`fx-badge is-${concept.mastery}`}>{MASTERY_LABEL[concept.mastery]}</span>}
            {exec?.bestConsistentBpm ? <span className="fx-stat">best {exec.bestConsistentBpm} bpm</span> : null}
            {exec?.recent.length ? <span className="fx-stat">recent {Math.round(exec.recent.reduce((a, b) => a + b, 0) / exec.recent.length)}%</span> : null}
          </div>
          <div className="fx-actions">
            <button type="button" className="fx-btn" onClick={() => setAppSetting("learn.fundamentals.seed", nextSeed(s.seed))} title="A new variation of the same exercise (the current one replays until you press this)">↻ New variation</button>
            {generated && <button type="button" className="fx-btn" onClick={() => setLearnOpen(true)} title="What it is, how it's built, what to practise, this key">ⓘ Learn</button>}
            <button type="button" className="fx-btn" onClick={() => setOptionsOpen(true)} title="Texture, voicing, meter, rhythm, inversions… for this exercise">⚙ Options</button>
            <button type="button" className="fx-btn" onClick={saveFavorite} title="Save this exercise with its key and options">☆ Save</button>
            {s.favorites.length > 0 && (
              <select className="fx-btn" aria-label="Favorites" value="" onChange={(e) => loadFavorite(Number(e.target.value))}>
                <option value="">★ Favorites</option>
                {s.favorites.map((f, i) => <option key={i} value={i}>{String((f as { title?: string }).title ?? f.exerciseId)} · {TONIC_NAMES[Number(f.tonic)]}</option>)}
              </select>
            )}
            {nextLesson && (
              <button type="button" className="fx-btn is-primary" onClick={() => openLesson(nextLesson)} title="The next step of the course">
                Next lesson: {getFundamentalsDefinition(nextLesson.id)?.title} →
              </button>
            )}
          </div>
        </div>
        <div className="fx-fields" role="region" aria-label="Fundamentals picker">
          <Field label="Module" help="The 20 topic modules. Lessons (Modules view) put them in teaching order.">
            <select aria-label="Module" value={mod.id} onChange={(e) => chooseModule(e.target.value)}>
              {FUNDAMENTALS_MODULES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          </Field>
          <Field label="Stage" help="Learn: meet it slowly. Drill: repeat it. Integrate: combine it. Test: show it without help.">
            <select aria-label="Stage" value={s.stage} onChange={(e) => setAppSetting("learn.fundamentals.stage", e.target.value as typeof s.stage)}>
              <option value="all">All</option>
              {Object.entries(STAGE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="Exercise" help="The exercise in this module. Each one is generated fresh from the key and options.">
            <select aria-label="Exercise" value={definition.id} onChange={(e) => chooseExercise(getFundamentalsDefinition(e.target.value)!)}>
              {(listed.some((d) => d.id === definition.id) ? listed : [definition, ...listed]).map((d) => {
                const m = progress.concepts[d.id]?.mastery;
                return <option key={d.id} value={d.id}>{d.title}{m ? ` — ${MASTERY_LABEL[m]}` : ""}</option>;
              })}
            </select>
          </Field>
          <Field label="Key" help="The key (tonic) the exercise is written in.">
            <select aria-label="Tonic" value={s.tonic} onChange={(e) => setAppSetting("learn.fundamentals.tonic", Number(e.target.value))}>
              {TONIC_NAMES.map((n, pc) => <option key={n} value={pc}>{n}</option>)}
            </select>
          </Field>
          {options.has("scale") && (
            <Field label="Scale" help="The scale or mode the exercise uses.">
              <select aria-label="Scale type" value={s.scaleKind} onChange={(e) => setAppSetting("learn.fundamentals.scaleKind", e.target.value as ScaleKind)}>
                {SCALE_KINDS.map((k) => <option key={k} value={k}>{SCALE_LABELS[k]}</option>)}
              </select>
            </Field>
          )}
          <Field label="Difficulty" help="How hard the generator makes it: roots, rhythms, strikes per chord.">
            <select aria-label="Difficulty" value={s.difficulty} onChange={(e) => setAppSetting("learn.fundamentals.difficulty", e.target.value as typeof s.difficulty)}>
              {DIFFICULTY.map((d) => <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)}</option>)}
            </select>
          </Field>
          <Field label="Hands" help="Which hand plays. Both: two parts at once; Other hand can play the one you don't.">
            <select aria-label="Fundamentals hands" value={s.hands} onChange={(e) => setAppSetting("learn.fundamentals.hands", e.target.value as typeof s.hands)} title={definition.twoHand ? "Which part you play; the other is shown and can be played for you with Other hand" : "Which hand the exercise is written for"}>
              <option value="right">Right</option>
              <option value="left">Left</option>
              <option value="both">Both</option>
            </select>
          </Field>
          <Field label="Tempo" help="The written tempo; the player's tempo % scales it.">
            <span className="learn-exercise-tempo">
              <input aria-label="Fundamentals tempo" type="number" min={30} max={200} step={5} value={s.qpm} onChange={(e) => setAppSetting("learn.fundamentals.qpm", Number(e.target.value))} /> bpm
            </span>
          </Field>
        </div>
        <div className="fx-toggles" role="group" aria-label="Exercise hints">
          <Toggle on={s.noteNames} onChange={(v) => setAppSetting("learn.fundamentals.noteNames", v)} label="Note names" help="Names on the falling bars and keys." />
          <Toggle on={s.fingerings} onChange={(v) => setAppSetting("learn.fundamentals.fingerings", v)} label="Fingers" help="Conventional fingering from the research table: scales (1–2 octaves) and arpeggios." />
          <Toggle on={s.conceptLabels} onChange={(v) => setAppSetting("learn.fundamentals.conceptLabels", v)} label="Chord names" help="Chord name and numeral falling with each chord, and in the header." />
          <span className="fx-sep" />
          <span className="fx-inline" title="While looping, change the exercise after this many passes">
            Change after
            <select aria-label="Change after loops" value={s.changeAfter} onChange={(e) => setAppSetting("learn.fundamentals.changeAfter", Number(e.target.value))}>
              {[0, 1, 2, 3, 4, 6, 8, 12].map((n) => <option key={n} value={n}>{n === 0 ? "never" : `${n} loop${n > 1 ? "s" : ""}`}</option>)}
            </select>
            {s.changeAfter > 0 && (
              <select aria-label="Change to" value={s.changeMode} onChange={(e) => setAppSetting("learn.fundamentals.changeMode", e.target.value as typeof s.changeMode)}>
                <option value="smart">Smart</option>
                <option value="variation">New notes, same key</option>
                <option value="key">Next key</option>
                <option value="mix">Mix it up</option>
                <option value="next">Next step</option>
              </select>
            )}
            <HelpTip label="Change after loops" text="Smart: scales, chords, arpeggios and intervals move to the next key (circle of fifths); progressions, melodies and rhythms get new notes first, then a new key. Needs At the end: Loop." />
          </span>
          <span className="fx-sep" />
          <span className="fx-seg" role="radiogroup" aria-label="View">
            {(["auto", "score", "falling", "both"] as const).map((v) => (
              <button key={v} type="button" role="radio" aria-checked={s.display === v} onClick={() => setAppSetting("learn.fundamentals.display", v)} title={v === "auto" ? "Each exercise picks: easy reading → sheet music, harder → falling notes" : undefined}>
                {{ auto: "Auto view", score: "Sheet music", falling: "Falling notes", both: "Both" }[v]}
              </button>
            ))}
          </span>
          <HelpTip label="View" text="Sheet music teaches reading; falling notes show timing and hands. Right-click the notes for the same choices." />
        </div>
        {result.error && <div className="learn-banner is-error" role="alert">{result.error}</div>}
      </header>
      {optionsOpen && (
        <Modal title={`Options · ${definition.title}`} subtitle="These change how this exercise is generated. They're saved and apply to every exercise that uses them." onClose={() => setOptionsOpen(false)}>
          <div className="fx-fields fx-fields-modal">
            {options.has("texture") && (
              <Field label="Texture">
                <select aria-label="Texture" value={s.texture} onChange={(e) => setAppSetting("learn.fundamentals.texture", e.target.value as typeof s.texture)}>
                  <option value="block">Whole-note chords</option>
                  <option value="quarters">Quarter-note chords</option>
                  <option value="broken">Broken chords</option>
                  <option value="arpeggio">Arpeggios</option>
                  <option value="lhRootsRhChords">LH roots, RH chords</option>
                  <option value="lhChordsRhMelody">LH chords, RH melody</option>
                </select>
              </Field>
            )}
            {options.has("voicing") && (
              <Field label="Voicing">
                <select aria-label="Voicing" value={s.voicing} onChange={(e) => setAppSetting("learn.fundamentals.voicing", e.target.value as typeof s.voicing)}>
                  <option value="root">Root position</option>
                  <option value="prescribed">Prescribed inversions</option>
                  <option value="closest">Closest voicing</option>
                </select>
              </Field>
            )}
            {options.has("octaves") && (
              <Field label="Octaves">
                <select aria-label="Octave range" value={s.octaves} onChange={(e) => setAppSetting("learn.fundamentals.octaveRange", e.target.value as typeof s.octaves)}>
                  <option value="1">1</option><option value="2">2</option><option value="3">3</option>
                </select>
              </Field>
            )}
            {options.has("direction") && (
              <Field label="Direction">
                <select aria-label="Direction" value={s.direction} onChange={(e) => setAppSetting("learn.fundamentals.direction", e.target.value as typeof s.direction)}>
                  <option value="up">Ascending</option><option value="down">Descending</option><option value="both">Both</option>
                </select>
              </Field>
            )}
            {options.has("meter") && (
              <Field label="Meter">
                <select aria-label="Meter" value={s.meter} onChange={(e) => setAppSetting("learn.fundamentals.meter", e.target.value as typeof s.meter)}>
                  {["4/4", "3/4", "2/4", "6/8", "9/8", "12/8", "5/4", "7/8"].map((meter) => <option key={meter} value={meter}>{meter}</option>)}
                </select>
              </Field>
            )}
            {options.has("subdivision") && (
              <Field label="Rhythm">
                <select aria-label="Subdivision" value={s.subdivision} onChange={(e) => setAppSetting("learn.fundamentals.subdivision", e.target.value as typeof s.subdivision)}>
                  {[["whole", "Whole"], ["half", "Half"], ["quarter", "Quarter"], ["eighth", "Eighth"], ["triplet", "Triplet"], ["sixteenth", "Sixteenth"], ["swing", "Swing eighths"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
            )}
            <Field label="Measures">
              <input aria-label="Measures" type="number" min={4} max={16} value={s.measures} onChange={(e) => setAppSetting("learn.fundamentals.measures", Number(e.target.value))} />
            </Field>
            {options.has("ordering") && (
              <Field label="Order">
                <select aria-label="Ordering" value={s.ordering} onChange={(e) => setAppSetting("learn.fundamentals.ordering", e.target.value as typeof s.ordering)}>
                  <option value="sequential">Sequential</option><option value="random">Randomized</option>
                </select>
              </Field>
            )}
            {options.has("accompaniment") && (
              <Field label="Accompaniment">
                <select aria-label="Accompaniment" value={s.accompaniment} onChange={(e) => setAppSetting("learn.fundamentals.accompaniment", e.target.value as typeof s.accompaniment)}>
                  <option value="none">None</option><option value="roots">Bass roots</option><option value="chords">Block chords</option><option value="broken">Broken chords</option><option value="arpeggio">Arpeggio</option>
                </select>
              </Field>
            )}
            {options.has("melodyComplexity") && (
              <Field label="Melody">
                <select aria-label="Melody complexity" value={s.complexity} onChange={(e) => setAppSetting("learn.fundamentals.melodyComplexity", e.target.value as typeof s.complexity)}>
                  <option value="simple">Simple</option><option value="moderate">Moderate</option><option value="complex">Complex</option>
                </select>
              </Field>
            )}
            {options.has("chordQualities") && (
              <Checks label="Chord qualities" items={QUALITY_CHOICES} selected={csv(s.qualities)} onToggle={(v) => multi("learn.fundamentals.chordQualities", s.qualities, v)} />
            )}
            {options.has("degrees") && (
              <Checks label="Scale degrees" items={[1, 2, 3, 4, 5, 6, 7].map((d) => [String(d), String(d)])} selected={csv(s.degrees)} onToggle={(v) => multi("learn.fundamentals.scaleDegrees", s.degrees, v)} />
            )}
            {options.has("inversions") && (
              <Checks label="Inversions" items={[["0", "Root"], ["1", "1st"], ["2", "2nd"], ["3", "3rd"]]} selected={csv(s.inversions)} onToggle={(v) => multi("learn.fundamentals.inversions", s.inversions, v)} />
            )}
            {(definition.spec.kind === "progression" || definition.spec.kind === "diatonic") && (
              <label className="fundamentals-check"><input type="checkbox" checked={s.hold} onChange={(e) => setAppSetting("learn.fundamentals.holdCommonTones", e.target.checked)} />Hold common tones</label>
            )}
          </div>
        </Modal>
      )}
      {learnOpen && generated && (
        <Modal title={`Learn · ${definition.title}`} subtitle={generated.keyName} onClose={() => setLearnOpen(false)}>
          <div className="fx-learn">
            <section><h3>What it is</h3><p>{generated.learn.concept}</p></section>
            <section><h3>How it is built</h3><p>{generated.learn.construction}</p></section>
            <section><h3>What to practise</h3><p>{generated.learn.practice}</p></section>
            <section><h3>In this key</h3><p>{generated.learn.example}</p>{generated.learn.tension && <p>{generated.learn.tension}</p>}</section>
          </div>
        </Modal>
      )}
      {headMenu && (
        <ContextMenu
          label="Exercise"
          x={headMenu.x}
          y={headMenu.y}
          onClose={() => setHeadMenu(null)}
          items={[
            { id: "new", label: "New variation", enabled: true },
            { id: "learn", label: "Learn…", enabled: !!generated },
            { id: "options", label: "Options…", enabled: true },
            { id: "save", label: "Save as favorite", enabled: true },
            ...(nextLesson ? [{ id: "next", label: "Next lesson", enabled: true }] : []),
            { id: "lessons", label: "Lessons", enabled: true, separatorBefore: true },
            { id: "browse", label: "Browse all exercises", enabled: true },
          ]}
          onSelect={(id) => {
            if (id === "new") setAppSetting("learn.fundamentals.seed", nextSeed(s.seed));
            else if (id === "learn") setLearnOpen(true);
            else if (id === "options") setOptionsOpen(true);
            else if (id === "save") saveFavorite();
            else if (id === "next" && nextLesson) openLesson(nextLesson);
            else if (id === "lessons") setAppSetting("learn.fundamentals.view", "modules");
            else if (id === "browse") setAppSetting("learn.fundamentals.view", "browse");
          }}
        />
      )}
      <LearnSurface
        store={store}
        ownsHands
        header={<strong className="learn-exercise-title">{definition.title}</strong>}
        controlsExtra={
          <span className="fundamentals-end" role="group" aria-label="At the end">
            <span className="hint">At the end:</span>
            <Button size="sm" variant={s.atEnd === "loop" ? "solid" : "outline"} pressed={s.atEnd === "loop"} onPress={() => setAtEnd("loop")}>Loop</Button>
            <Button size="sm" variant={s.atEnd === "next" ? "solid" : "outline"} pressed={s.atEnd === "next"} onPress={() => setAtEnd("next")} disabled={!nextTarget}>Continue to next</Button>
            <Button size="sm" variant="ghost" disabled={!nextTarget} onPress={() => goNext(false)} title={nextTarget ? `Skip to: ${getFundamentalsDefinition(nextTarget.id)?.title}` : "This is the last one"}>Skip to next ⏭</Button>
          </span>
        }
        view={{ score: sheet, display, auto: s.display === "auto", onDisplay: (d) => setAppSetting("learn.fundamentals.display", d) }}
        fullscreenHeader={
          <>
            <strong>{definition.title}</strong>
            <span>{generated?.keyName}</span>
            <select aria-label="Full-screen key" value={s.tonic} onChange={(e) => setAppSetting("learn.fundamentals.tonic", Number(e.target.value))} title="Key">
              {TONIC_NAMES.map((n, pc) => <option key={n} value={pc}>{n}</option>)}
            </select>
            <select aria-label="Full-screen hands" value={s.hands} onChange={(e) => setAppSetting("learn.fundamentals.hands", e.target.value as typeof s.hands)} title="Hands">
              <option value="right">RH</option><option value="left">LH</option><option value="both">Both</option>
            </select>
            <select aria-label="Full-screen view" value={s.display} onChange={(e) => setAppSetting("learn.fundamentals.display", e.target.value as typeof s.display)} title="View (also on right-click)">
              <option value="auto">Auto view</option><option value="score">Sheet music</option><option value="falling">Falling notes</option><option value="both">Both</option>
            </select>
            <select aria-label="Full-screen change after loops" value={s.changeAfter} onChange={(e) => setAppSetting("learn.fundamentals.changeAfter", Number(e.target.value))} title="While looping, change after this many passes (mode in the page header)">
              {[0, 1, 2, 3, 4, 6, 8].map((n) => <option key={n} value={n}>{n === 0 ? "Loop forever" : `Change every ${n}`}</option>)}
            </select>
            <button type="button" onClick={() => setAppSetting("learn.fundamentals.seed", nextSeed(s.seed))} title="A new variation">↻ New</button>
            {nextTarget && <button type="button" onClick={() => goNext(false)} title={`Next: ${getFundamentalsDefinition(nextTarget.id)?.title}`}>Next ⏭</button>}
          </>
        }
        coach={
          guidedActive && guidedAt && guidedStep ? (
            <GuidedCoach
              at={guidedAt}
              done={s.guidedDone}
              result={coachResult}
              playing={playing}
              verdict={verdict}
              applied={applied}
              onAction={(a) => runAction(a)}
              hasNext={!!guidedNext}
              onAgain={() => {
                setCoachResult(null);
                setAppSetting("learn.fundamentals.seed", nextSeed(s.seed));
              }}
              onNext={() => goNext(false)}
              onLeave={() => setAppSetting("learn.fundamentals.guided", "")}
            />
          ) : verdict && feedbackOn ? (
            <FeedbackCard verdict={verdict} applied={applied} onAction={(a) => runAction(a)} onClose={() => setVerdict(null)} />
          ) : undefined
        }
        onStep={(dir) => {
          if (dir > 0) return goNext(false);
          if (guidedActive && guidedAt) {
            const p = prevGuided(guidedAt);
            if (p) openGuided(p);
            return;
          }
          const list = FUNDAMENTALS_REGISTRY.filter((d) => d.module === definition.module);
          const i = list.findIndex((d) => d.id === definition.id);
          if (i > 0) openLesson({ id: list[i - 1].id });
        }}
        fullscreenNav={{
          label: "Lessons",
          render: (close) => (
            <>
            <GuidedLessons done={s.guidedDone} current={guidedActive ? guidedAt : null} onOpen={(at) => { openGuided(at); close(); }} />
            </>
          ),
        }}
        fullscreenInfo={
          generated && (
            <>
              <h4>{definition.title} · {generated.keyName}</h4>
              <p>{generated.learn.concept}</p>
              <h4>How it is built</h4>
              <p>{generated.learn.construction}</p>
              <h4>What to practise</h4>
              <p>{generated.learn.practice}</p>
              <h4>In this key</h4>
              <p>{generated.learn.example}</p>
              {generated.learn.tension && <p>{generated.learn.tension}</p>}
            </>
          )
        }
      />
    </div>
  );
}

function Field({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <label className="fx-field">
      <span className="fx-field-label">
        {label}
        {help ? <HelpTip label={label} text={help} /> : null}
      </span>
      {children}
    </label>
  );
}

/** A pill that is on or off. */
function Toggle({ on, onChange, label, help }: { on: boolean; onChange: (v: boolean) => void; label: string; help?: string }) {
  return (
    <button type="button" className="fx-toggle" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} title={help}>
      <span className="fx-toggle-dot" aria-hidden />
      {label}
    </button>
  );
}

function Checks({ label, items, selected, onToggle }: { label: string; items: [string, string][]; selected: string[]; onToggle: (v: string) => void }) {
  return (
    <fieldset className="fundamentals-checks">
      <legend>{label}</legend>
      {items.map(([v, l]) => (
        <label key={v}><input type="checkbox" checked={selected.includes(v)} onChange={() => onToggle(v)} />{l}</label>
      ))}
    </fieldset>
  );
}
