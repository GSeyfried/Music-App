// Builds the current topic's adapter from settings, plus its options summary, difficulty
// presets and topic-specific extras (chord sources, Sing the arpeggio).

import { useMemo, type ReactNode } from "react";
import { Button } from "../components/ui/controls";
import type { RenderedChord } from "../library/chords";
import { useNavStore } from "../nav/NavContext";
import { arpeggioReference } from "../practice/arpeggio";
import { usePracticeStore } from "../practice/PracticeContext";
import type { ScaleKind } from "../practice/types";
import { useVoiceRange } from "../practice/voiceRange";
import { parsePitch, type Letter } from "../music/spelling";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import type { AppSettingId, AppSettings, TheoryTopic } from "../settings/registry";
import type { AccidentalKind } from "./chordCurriculum";
import { diatonicChords } from "./chordSources";
import { chordsAdapter } from "./topics/chords";
import { INTERVAL_LEVELS, intervalsAdapter, type IntervalDirection } from "./topics/intervals";
import { NOTE_LEVELS, notesAdapter } from "./topics/notes";
import { SCALE_LEVELS, scalesAdapter } from "./topics/scales";
import type { Surface, TopicAdapter } from "./topics/types";
import type { OpenedChordSet } from "./useOpenedChordSet";

export interface Level {
  id: string;
  label: string;
  values: Partial<AppSettings>;
}

/** Difficulty presets: choosing one writes the pools; editing a pool makes it “Custom”. */
export const LEVELS: Record<TheoryTopic, Level[]> = {
  notes: NOTE_LEVELS.map((l) => ({ id: l.id, label: l.label, values: { "practice.theory.notes.names": l.names, "practice.theory.notes.maxLedger": l.maxLedger } })),
  intervals: INTERVAL_LEVELS.map((l) => ({ id: l.id, label: l.label, values: { "practice.theory.intervals.set": l.intervals, "practice.theory.intervals.directions": l.directions, "practice.theory.intervals.roots": l.roots } })),
  scales: SCALE_LEVELS.map((l) => ({ id: l.id, label: l.label, values: { "practice.theory.scales.kinds": l.kinds, "practice.theory.scales.maxAccidentals": l.maxAccidentals } })),
  chords: [
    { id: "beginner", label: "Beginner", values: { "practice.theory.chordQualities": ["major", "minor"], "practice.theory.inversions": ["0"], "practice.theory.accidentals": ["natural"] } },
    { id: "intermediate", label: "Intermediate", values: { "practice.theory.chordQualities": ["major", "minor", "diminished"], "practice.theory.inversions": ["0", "1", "2"], "practice.theory.accidentals": ["natural", "sharp", "flat"] } },
    { id: "advanced", label: "Advanced", values: { "practice.theory.chordQualities": ["major", "minor", "diminished", "augmented", "sus2", "sus4", "major-7", "minor-7", "dominant-7", "half-diminished-7", "diminished-7"], "practice.theory.inversions": ["0", "1", "2", "3"], "practice.theory.accidentals": ["natural", "sharp", "flat"] } },
  ],
};

const same = (a: unknown, b: unknown) => JSON.stringify(Array.isArray(a) ? [...a].sort() : a) === JSON.stringify(Array.isArray(b) ? [...b].sort() : b);
export function currentLevel(topic: TheoryTopic, get: <K extends AppSettingId>(id: K) => AppSettings[K]): string {
  const match = LEVELS[topic].find((l) => Object.entries(l.values).every(([id, v]) => same(get(id as AppSettingId), v)));
  return match?.id ?? "custom";
}
export function applyLevel(topic: TheoryTopic, id: string) {
  const level = LEVELS[topic].find((l) => l.id === id);
  if (level) for (const [k, v] of Object.entries(level.values)) setAppSetting(k as AppSettingId, v as never);
}

const PROMPT_ID: Record<TheoryTopic, AppSettingId> = { notes: "practice.theory.notes.prompt", intervals: "practice.theory.intervals.prompt", scales: "practice.theory.scales.prompt", chords: "practice.theory.chordPromptSurface" };
const ANSWERS_ID: Record<TheoryTopic, AppSettingId> = { notes: "practice.theory.notes.answers", intervals: "practice.theory.intervals.answers", scales: "practice.theory.scales.answers", chords: "practice.theory.chordAnswerSurfaces" };

export interface TopicRuntime {
  adapter: TopicAdapter<unknown>;
  adapterKey: string;
  prompt: Surface;
  setPrompt: (s: Surface) => void;
  answers: Surface[];
  afterSolve?: (q: unknown) => ReactNode;
}

export function useTheoryTopic(topic: TheoryTopic, opened: OpenedChordSet | null): TopicRuntime {
  // Read every setting the adapters use, so any change rebuilds them.
  const clef = useAppSetting("practice.theory.clef");
  const choiceCount = useAppSetting("practice.theory.choiceCount");
  const enharmonic = useAppSetting("practice.theory.enharmonicAnswers");
  const low = useAppSetting("practice.theory.rangeLowMidi");
  const high = useAppSetting("practice.theory.rangeHighMidi");
  const doubles = useAppSetting("practice.theory.doubleAccidentals");
  const notesNames = useAppSetting("practice.theory.notes.names");
  const maxLedger = useAppSetting("practice.theory.notes.maxLedger");
  const pianoOctave = useAppSetting("practice.theory.notes.pianoOctave");
  const ivSet = useAppSetting("practice.theory.intervals.set");
  const ivDirs = useAppSetting("practice.theory.intervals.directions");
  const ivRoots = useAppSetting("practice.theory.intervals.roots");
  const scKinds = useAppSetting("practice.theory.scales.kinds");
  const scTonics = useAppSetting("practice.theory.scales.tonics");
  const scMax = useAppSetting("practice.theory.scales.maxAccidentals");
  const scDir = useAppSetting("practice.theory.scales.direction");
  const roots = useAppSetting("practice.theory.chordRoots");
  const accidentals = useAppSetting("practice.theory.accidentals");
  const qualities = useAppSetting("practice.theory.chordQualities");
  const inversions = useAppSetting("practice.theory.inversions");
  const rareRoots = useAppSetting("practice.theory.rareRoots");
  const voicingMatch = useAppSetting("practice.theory.chordVoicingMatch");
  const source = useAppSetting("practice.theory.chordSource");
  const keyTonic = useAppSetting("practice.theory.chordKeyTonic");
  const keyMode = useAppSetting("practice.theory.chordKeyMode");
  const keySevenths = useAppSetting("practice.theory.chordKeySevenths");
  const minorChords = useAppSetting("practice.theory.minorKeyChords");
  const setOrder = useAppSetting("practice.theory.chordSetOrder");
  const prompt = useAppSetting(PROMPT_ID[topic]) as Surface;
  const answers = useAppSetting(ANSWERS_ID[topic]) as Surface[];
  const soundOn = useAppSetting("practice.theory.soundPanel");

  const deps = [topic, clef, choiceCount, enharmonic, low, high, doubles, notesNames, maxLedger, pianoOctave, ivSet, ivDirs, ivRoots, scKinds, scTonics, scMax, scDir, roots, accidentals, qualities, inversions, rareRoots, voicingMatch, source, keyTonic, keyMode, keySevenths, minorChords, setOrder, opened];
  const adapterKey = JSON.stringify(deps.slice(0, -1)) + (opened ? `${opened.kind}:${opened.title}` : "");
  const adapter = useMemo((): TopicAdapter<unknown> => {
    const base = { clef, choiceCount, enharmonic };
    switch (topic) {
      case "notes":
        return notesAdapter({ ...base, names: notesNames, low, high, maxLedger, pianoOctave }) as TopicAdapter<unknown>;
      case "intervals":
        return intervalsAdapter({ ...base, intervals: ivSet, directions: ivDirs as IntervalDirection[], roots: ivRoots, low, high, doubleAccidentals: doubles }) as TopicAdapter<unknown>;
      case "scales":
        return scalesAdapter({ ...base, kinds: scKinds as ScaleKind[], tonics: scTonics, maxAccidentals: scMax, direction: scDir }) as TopicAdapter<unknown>;
      case "chords": {
        const tonic = parsePitch(keyTonic, 4);
        const set = opened ? opened.chords : source === "key" && tonic ? diatonicChords(tonic, keyMode, keySevenths, minorChords) : null;
        return chordsAdapter({
          pools: { roots: roots as Letter[], accidentals: accidentals as AccidentalKind[], qualities, inversions: inversions.map(Number), rareRoots, doubleAccidentals: doubles },
          set,
          setOrder,
          voicingMatch,
          enharmonic,
          choiceCount,
          bassTarget: () => (getAppSetting("practice.theory.clef") === "treble" ? 60 : getAppSetting("practice.theory.clef") === "bass" ? 48 : Math.random() < 0.5 ? 48 : 60),
        }) as TopicAdapter<unknown>;
      }
    }
  }, [adapterKey]);

  // Chords → Sing it back: the solved chord as an arpeggio in the saved range.
  const practice = usePracticeStore();
  const nav = useNavStore();
  const range = useVoiceRange();
  const afterSolve =
    topic === "chords"
      ? (q: unknown) => (
          <Button
            variant="outline"
            icon="mic"
            onPress={() => {
              const reference = arpeggioReference(q as RenderedChord, range);
              void practice.addReference(reference).then(() => nav.push("practice", { id: "sing-reference", title: reference.name, params: { referenceId: reference.id } }));
            }}
          >
            Sing the arpeggio
          </Button>
        )
      : undefined;

  return {
    adapter,
    adapterKey,
    prompt: prompt === "sound" && !soundOn ? "staff" : prompt,
    setPrompt: (v) => setAppSetting(PROMPT_ID[topic], v as never),
    answers,
    afterSolve,
  };
}

export const TOPIC_PROMPT_ID = PROMPT_ID;
export const TOPIC_ANSWERS_ID = ANSWERS_ID;
