// Global settings registry: every variable that affects the interface or the
// sound is defined here once, whether or not it is shown to the user
// (AGENTS.md "Settings principle"; docs/projects/settings/). The settings UI,
// the advanced pop-up and help text are generated from these entries.
//
// `source` says who owns the value:
//   "app"       — this frontend, persisted by src/settings/appSettings.ts
//   "transport" — the engine's TransportState (saved in the project file)
// Engine-owned values from other sources (audio devices, analysis, practice
// scoring) are still listed in SETTINGS_INDEX.md and join here as they move.

import { CHORD_CATALOG } from "../library/generatedChordCatalog";
import {
  DEFAULT_TRACK_LOOP,
  LOOP_RATIOS,
  type LoopFit,
  type OverdubStart,
  type TrackLoop,
  type TrackLoopMode,
  type TransportState,
} from "../models/domain";
import { DEFAULT_NOTE_COLORS, type AccuracyEncoding } from "./noteColors";
export type { AccuracyEncoding } from "./noteColors";
import type { ContourAlignment, GlideCurve, GlideLengthMode, GlidePlacement } from "../models/domain";
import { CLOSE_CENTS, CONFIDENT_CLARITY, IN_TUNE_CENTS, STALE_MS } from "../lib/tuner";
import { DEFAULT_NOISE_CONFIG, type NoiseClickBleed, type NoiseLearnMode } from "../noise/types";
import { EFFECT_DEFS, MAX_EFFECTS_PER_TRACK, effectParamSettingId, effectTableDefaults, type EffectKind, type EffectPreset } from "../effects/types";
import type { ScaleKind } from "../practice/types";

/** day-to-day controls are shown in place; the rest live in the advanced pop-up or Preferences. */
export type SettingTier = "daily" | "advanced" | "preferences" | "internal";
export type SettingScope = "app" | "project" | "track" | "session";

export type Difficulty = "superEasy" | "easy" | "medium" | "hard" | "custom";
/** How wide pages may grow: fill the window, or cap at a readable width. */
export type PageWidth = "fill" | "wide" | "comfortable";
/** CSS max width per PageWidth (applied as --page-max by useThemeEffects). */
export const PAGE_WIDTH_PX: Record<PageWidth, number | null> = { fill: null, wide: 1600, comfortable: 1100 };
export type ThemeMode = "system" | "light" | "dark";
// Sheet music practice (docs/projects/score-library/README.md)
export type ScoreMode = "follow" | "wait";
export type ScoreListen = "microphone" | "midi";
export type ScoreChordRule = "auto" | "any" | "top" | "all";
export type ScoreMeasureNumbers = "system" | "every" | "off";
export type ScoreCursorStyle = "line" | "highlight" | "both";
/** Play along views; "score" is shown as Sheet. */
export type ScoreDisplayMode = "score" | "piano" | "falling";
export type ScoreZoomMode = "fit" | "fixed";
export type ScoreKeyboard = "off" | "auto" | "25" | "37" | "49" | "61" | "76" | "88";
export type ScoreKeyboardScroll = "fit" | "follow";
export type ScaleDirection = "up" | "upDown";
export type TheoryClef = "grand" | "treble" | "bass";
export type TheoryListenInput = "midi" | "microphone";
export type TheoryEnharmonicAnswers = "contextual" | "strict" | "accept";
export type TheoryVoicingMatch = "exact" | "inversion";
export type TheoryChordSurface = "staff" | "name" | "piano" | "sound";
export type TheoryChordSource = "mix" | "key";
export type TheoryTopic = "notes" | "intervals" | "scales" | "chords";
export type MelodicDescent = "classical" | "jazz";
export type TheoryPanelId = "staff" | "name" | "piano" | "sound";
/** Saved page layouts (src/widgets/pageLayout.ts), keyed by page. */
export type StoredWidgetLayouts = Record<string, { order?: string[]; hidden?: string[]; widths?: Record<string, "wide" | "half"> }>;
/** What Esc does when nothing is open (src/widgets/escDashboard.ts). */
export type EscAction = "dashboard" | "back";
export type ExplainModeSetting = "all" | "quick" | "steps" | "visual" | "compare" | "listen" | "deep";
export type ExplainDisplay = "side" | "inline";
export type TheorySolveWhen = "any" | "all";
export type TheoryKeyLabels = "off" | "c" | "white" | "all";
export type TheoryPanelSize = "small" | "medium" | "large";
export type TheoryContrast = "normal" | "high";
export type TheoryPanelDoubleClick = "settings" | "width";
export type TheoryExplainMode = "auto" | "button" | "off";
export type TheoryOctaveMatch = "exact" | "any";
export type TheoryScaleDirection = "up" | "down" | "upDown";
export type BeatLabMetronome = "on" | "countIn" | "off";
export type BeatLabShowPattern = "always" | "beforeStart" | "never";
export type BeatLabGradeStyle = "letters" | "bands";
export type RhythmRecommendationMode = "nextUngraded" | "weakest";
export type FundamentalsStage = "learn" | "drill" | "test" | "integrate";
export type FundamentalsDifficulty = "beginner" | "developing" | "intermediate" | "advanced";
export type FundamentalsHands = "right" | "left" | "both";
export type FundamentalsDirection = "up" | "down" | "both";
export type FundamentalsSubdivision = "whole" | "half" | "quarter" | "eighth" | "triplet" | "sixteenth" | "swing";
export type FundamentalsOrdering = "sequential" | "random";
export type FundamentalsAccompaniment = "none" | "roots" | "chords" | "broken" | "arpeggio";
export type FundamentalsTexture = "block" | "quarters" | "broken" | "arpeggio" | "lhRootsRhChords" | "lhChordsRhMelody";
export type FundamentalsVoicing = "root" | "prescribed" | "closest";
export type FundamentalsJudging = "exercise" | "exact";
export type FundamentalsComplexity = "simple" | "moderate" | "complex";
export type FundamentalsMeter = "4/4" | "3/4" | "2/4" | "6/8" | "9/8" | "12/8" | "5/4" | "7/8";
export type TheoryKeyMode = "major" | "minor";
export type TheoryMinorKeyChords = "natural" | "harmonic";
export type TheoryChordSetOrder = "inOrder" | "shuffle";
/** Pitch Glider uses the same named progression as Practice (never Custom). */
export type GameDifficulty = "superEasy" | "easy" | "medium" | "hard";
export type GameRangeSource = "myRange" | "custom";
export type GameSpeed = "slow" | "normal" | "fast";
export type GameFreeTargetMode = "varied" | "fixed";
export type GameCoursePacing = "difficulty" | "written";
export type GrooveDifficulty = "easy" | "medium" | "hard";
export type GrooveInputMode = "pads" | "keyboard" | "microphone" | "midi";
export type GrooveMode = "practice" | "echo" | "freePlay";
export type GroovePracticePattern = "coconut-coconut" | "watermelon" | "watermelon-lemon" | "fruit-mix" | "rest-and-play" | "triplet-steps";
export type GroovePracticeLayer = "single" | "hatPulse" | "backbeat";
export type GroovePracticeTiming = "pulse" | "ownTempo";
export type GrooveKeyboardMap = "homeRow" | "leftHand" | "numberRow";
export type PocketSubdivision = "1/4" | "1/8" | "1/8T" | "1/16";
export type PitchCatcherOctaves = "single" | "range";
export type ReadingClef = "treble" | "bass" | "both";
export type ReadingAccidentals = "none" | "sharps" | "flats" | "mixed";
export type ReadingInputMode = "letters" | "midi" | "microphone";
export type ReadingRapidMode = "wait" | "hardcore";
export type NoteDefenceInputMode = "launcher" | "direct";
export type LibraryHighlight = "perLaunch" | "perDay" | "off";
/** Theory wiki (src/wiki/types.ts WIKI_CATEGORIES ids, or all). */
export type WikiCategorySetting = "all" | "pitch" | "intervals" | "scales" | "harmony" | "rhythm" | "form" | "expression";
export type WikiTermLinkTarget = "panel" | "wiki";
// PRODUCE (docs/projects/produce/README.md)
export type ProduceSnap = "off" | "bar" | "beat" | "1/8" | "1/16";
export type ProduceRegionColorMode = "lane" | "source" | "neutral";
export type ProduceWaveformStyle = "filled" | "line" | "off";
export const PRODUCE_SNAP_OPTIONS: { value: ProduceSnap; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "bar", label: "Bar" },
  { value: "beat", label: "Beat" },
  { value: "1/8", label: "1/8" },
  { value: "1/16", label: "1/16" },
];

export const GROOVE_MODE_OPTIONS: { value: GrooveMode; label: string }[] = [
  { value: "practice", label: "Beat Practice" },
  { value: "echo", label: "Echo" },
  { value: "freePlay", label: "Free drums" },
];

/**
 * Pitch-matching difficulty: one table for every pitch-matching tool
 * (docs/projects/settings/README.md "Settings consolidation (2026-12-09)").
 * Each level has a column per tool because the jobs differ on purpose:
 * Practice (Sing it back, Scales and every generated reference) scores notes
 * after the take, so it needs a tight in-tune band plus timing; the Pitch
 * Glider steers live, so its openings are wider and it has no timing window.
 * `practice.difficulty` and `games.difficulty` pick a row independently.
 * Easy/Hard practice values and the first three Glider rows are starting
 * guesses (PENDING: real-voice tuning).
 */
export interface PitchMatchLevel {
  practice: { wrongNoteCents: number; notePitchThresholdCents: number; noteTimingThresholdMs: number };
  /** Live target-hold tolerance shared by Scales Wait and Tuner Steady. */
  holdToleranceCents: number;
  glider: {
    /** Visible craft-centre clearance around a gate's target, ± cents. */
    toleranceCents: number;
    /** Live wobble (stabilityCents) at which the envelope reaches a pipe edge. */
    stabilityCents: number;
    /** Pipe width in play-field widths; wider pipes need a longer steady hold. */
    gateWidth: number;
    /** Course tempo multiplier when `games.coursePacing` is "difficulty". */
    courseFactor: number;
  };
}

export const PITCH_MATCH_DIFFICULTY: Record<GameDifficulty, PitchMatchLevel> = {
  // Super Easy accepts a note a sharp or flat away (a semitone is 100 cents).
  superEasy: {
    practice: { wrongNoteCents: 125, notePitchThresholdCents: 50, noteTimingThresholdMs: 150 },
    holdToleranceCents: 50,
    glider: { toleranceCents: 100, stabilityCents: 100, gateWidth: 0.1, courseFactor: 1 / 16 },
  },
  easy: {
    practice: { wrongNoteCents: 50, notePitchThresholdCents: 35, noteTimingThresholdMs: 100 },
    holdToleranceCents: 35,
    glider: { toleranceCents: 60, stabilityCents: 60, gateWidth: 0.13, courseFactor: 1 / 8 },
  },
  // Medium's practice values are the engine's defaults (DEFAULT_SCORING).
  medium: {
    practice: { wrongNoteCents: 50, notePitchThresholdCents: 25, noteTimingThresholdMs: 60 },
    holdToleranceCents: 25,
    glider: { toleranceCents: 40, stabilityCents: 40, gateWidth: 0.16, courseFactor: 1 / 2 },
  },
  hard: {
    practice: { wrongNoteCents: 35, notePitchThresholdCents: 12, noteTimingThresholdMs: 35 },
    holdToleranceCents: 12,
    glider: { toleranceCents: 25, stabilityCents: 25, gateWidth: 0.2, courseFactor: 1 },
  },
};

const gliderColumn = <K extends keyof PitchMatchLevel["glider"]>(k: K) =>
  Object.fromEntries(Object.entries(PITCH_MATCH_DIFFICULTY).map(([d, l]) => [d, l.glider[k]])) as Record<GameDifficulty, number>;

/** Pitch accuracy required to clear a Pitch Glider gate, in cents. */
export const GAME_DIFFICULTY_TOLERANCE_CENTS = gliderColumn("toleranceCents");
/** Live pitch wobble that expands the glider envelope to the pipe edge. */
export const GAME_DIFFICULTY_STABILITY_CENTS = gliderColumn("stabilityCents");
/** Horizontal pipe width per difficulty; wider pipes require a longer steady hold. */
export const GAME_GATE_WIDTHS = gliderColumn("gateWidth");
/** Drawn craft radius as a fraction of visible viewport height; also used for collision. */
export const GAME_CRAFT_RADIUS = 0.035;
/** Keep openings this far from the play-field edge where the range permits. */
export const GAME_GATE_EDGE_MARGIN = 0.06;
/** First pipe position beyond the right edge, in play-field widths. */
export const GAME_FIRST_GATE_DELAY = 0.6;
/** Smooth camera follow time for the next pipe target. */
export const GAME_VIEWPORT_PAN_SMOOTHING_MS = 180;
/** Nonlinear pitch-display curve: lower values magnify small cents changes. */
export const GAME_PITCH_WARP_EXPONENT = 0.55;
/** Pitch Glider scroll speed per setting, in play-field heights per second. */
export const GAME_SPEEDS: Record<GameSpeed, number> = { slow: 0.22, normal: 0.32, fast: 0.45 };
/** Pitch Glider distance between gates, in play-field heights. */
export const GAME_GATE_SPACING = 0.9;
/** Default melodic interval between consecutive Pitch Glider pipes. */
export const GAME_PIPE_DISTANCE_SEMITONES = 5;
/** Short interval phrases queued by Varied free flight; values are signed semitones. */
export const GAME_FREE_INTERVAL_PATTERNS: readonly (readonly number[])[] = [
  [2, 2, -1, 4],
  [5, -2, -2, 3],
  [-3, 2, -5, 4],
  [1, 3, -2, 5],
  [-5, 2, 1, -3],
];
/** Course tempo multiplier when difficulty pacing is enabled. */
export const GAME_DIFFICULTY_COURSE_FACTORS = gliderColumn("courseFactor");
/** Insert one visible breath after this many sung targets (0 disables rests). */
export const GAME_REST_EVERY_NOTES = 4;
/** Length of an inserted breath, in beats. */
export const GAME_REST_BEATS = 1;
/** Hands-free game start requires this long on the prompted pitch class. */
export const GAME_VOICE_START_HOLD_MS = 250;
/** Maximum distance from the prompted semitone during a hands-free start. */
export const GAME_VOICE_START_TOLERANCE_CENTS = 45;

// Effects (docs/projects/effects/README.md): one default per parameter,
// generated from the parameter table in src/effects/types.ts.
export type EffectParamSettingId = `effects.${EffectKind}.${string}`;
export type EffectParamSettings = { [K in EffectParamSettingId]: number | string };
export type EffectsPasteMode = "append" | "replace";
export type EffectsBoxLayout = "below" | "side";
export type EffectsControlStyle = "knob" | "slider";

/** Values owned by the frontend ("app" source), with their types. */
export type UiDensity = "compact" | "comfortable" | "large";

export interface AppSettings extends EffectParamSettings {
  "keyboard.octave": number;
  "keyboard.noteLabels": boolean;
  "keyboard.colors.whiteKey": string;
  "keyboard.colors.blackKey": string;
  "keyboard.colors.pressed": string;
  "keyboard.colors.target": string;
  "keyboard.colors.correct": string;
  "keyboard.colors.wrong": string;
  "keyboard.colors.border": string;
  "keyboard.colors.whiteLabel": string;
  "keyboard.colors.blackLabel": string;
  "keyboard.colors.activeLabel": string;
  "keyboard.colors.background": string;
  "pocket.songBpm": number;
  "pocket.quantizeSubdivision": PocketSubdivision;
  /** 0 keeps natural timing; 1 moves events fully to the selected grid. */
  "pocket.quantizeStrength": number;
  "practice.difficulty": Difficulty;
  "practice.stopStudioOnEnter": boolean;
  /** What a top tab shows when you switch back to it (docs/projects/navigation). */
  "nav.tabOpensTo": "resume" | "hub";
  "nav.retapTabGoesToHub": boolean;
  "nav.escGoesBack": boolean;
  "nav.showContinueCard": boolean;
  "nav.practiceLiveWidgets": boolean;
  /** Density profile per tab group (docs/projects/navigation/COHESION.md). */
  "ui.density.make": UiDensity;
  "ui.density.train": UiDensity;
  /** Shared score bands (0–100) used by scoreBand() everywhere. */
  "scores.bandGreat": number;
  "scores.bandGood": number;
  "scores.bandFair": number;
  /** Internal data (no settings row in the UI): library item ids, most recent first. */
  "library.recent": string[];
  "study.records": string[];
  "study.resume": string;
  "study.history": string[];
  /** Internal data: last opened activity page per tab, for Continue cards. */
  "nav.lastActivity": Record<string, { id: string; title: string; params?: Record<string, unknown> }>;
  /** Internal data: best score per game/trainer key, used by useBestScore(). */
  "scores.best": Record<string, number>;
  /** Built-in library tempos and limits (read from APP_DEFAULTS at load; not user-facing yet). */
  "library.scaleBpm": number;
  "library.chromaticBpm": number;
  "library.melodyBpm": number;
  "library.referenceBpm": number;
  "library.recentCap": number;
  /** Root register and gate used by generated chord previews and diagrams. */
  "library.chordRootOctave": number;
  "library.chordPreviewSeconds": number;
  /** Shared fallback tempo and target length for Library rhythm previews. */
  "library.rhythmPreviewBpm": number;
  "library.rhythmPreviewBars": number;
  "library.highlight": LibraryHighlight;
  /** Theory wiki (docs/projects/music-theory/WIKI.md). */
  "library.wikiSection": boolean;
  "wiki.defaultCategory": WikiCategorySetting;
  "wiki.audioExamples": boolean;
  "wiki.termLinkTarget": WikiTermLinkTarget;
  "wiki.focusPractice": boolean;
  /** null follows nav.letterShortcuts. */
  "wiki.letterShortcuts": boolean | null;
  /** Internal: learning-path steps checked off ("<pathId>:<step>"). */
  "wiki.pathProgress": string[];
  /** Staff used when a theory exercise can choose its clef. */
  "practice.theory.clef": TheoryClef;
  /** Inclusive MIDI bounds for generated note-reading questions. */
  "practice.theory.rangeLowMidi": number;
  "practice.theory.rangeHighMidi": number;
  /** null follows keyboard.noteColors. */
  "practice.theory.keyboardNoteColors": boolean | null;
  "practice.theory.listening": boolean;
  "practice.theory.listenInput": TheoryListenInput;
  /** null follows pitch.minClarity; Theory keeps its former 0.7 gate by default. */
  "practice.theory.micMinClarity": number | null;
  /** Chord curriculum pools (docs/projects/music-theory). Set-valued: string ids. */
  "practice.theory.chordRoots": string[];
  "practice.theory.accidentals": string[];
  "practice.theory.chordQualities": string[];
  "practice.theory.inversions": string[];
  /** Chord translation roles: one prompt panel; enabled answer panels. */
  "practice.theory.chordPromptSurface": TheoryChordSurface;
  "practice.theory.chordAnswerSurfaces": string[];
  "practice.theory.soundPanel": boolean;
  "practice.theory.topic": TheoryTopic;
  "explain.display": ExplainDisplay;
  "explain.termLinks": boolean;
  "practice.theory.keyPreviewMs": number;
  "practice.theory.melodicStepMs": number;
  "practice.theory.keyboard.lowMidi": number;
  "practice.theory.keyboard.highMidi": number;
  "audio.keepAlive": boolean;
  "library.seedPreinstalled": boolean;
  "practice.scale.melodicDescent": MelodicDescent;
  "explain.width": number;
  "explain.mode": ExplainModeSetting;
  "practice.theory.solveWhen": TheorySolveWhen;
  /** null follows nav.letterShortcuts. */
  "practice.theory.letterShortcuts": boolean | null;
  "practice.theory.showAnswerName": boolean;
  "practice.theory.panelDoubleClick": TheoryPanelDoubleClick;
  /** null follows keyboard.keyLabels. */
  "practice.theory.keyboard.labels": TheoryKeyLabels | null;
  "practice.theory.keyboard.size": TheoryPanelSize;
  "practice.theory.keyboard.contrast": TheoryContrast;
  "practice.theory.staff.size": TheoryPanelSize;
  "practice.theory.staff.contrast": TheoryContrast;
  /** null follows notation.colorNotes. */
  "practice.theory.staff.noteColors": boolean | null;
  "practice.theory.staff.noteNames": boolean;
  "practice.theory.name.size": TheoryPanelSize;
  "practice.theory.name.detail": boolean;
  "practice.theory.explainOnMistake": TheoryExplainMode;
  "practice.theory.optionsOpen": boolean;
  "practice.theory.autoNextMs": number;
  "practice.theory.notes.names": string[];
  "practice.theory.notes.maxLedger": number;
  "practice.theory.notes.pianoOctave": TheoryOctaveMatch;
  "practice.theory.notes.prompt": TheoryChordSurface;
  "practice.theory.notes.answers": string[];
  "practice.theory.intervals.set": string[];
  "practice.theory.intervals.directions": string[];
  "practice.theory.intervals.roots": string[];
  "practice.theory.intervals.prompt": TheoryChordSurface;
  "practice.theory.intervals.answers": string[];
  "practice.theory.scales.kinds": string[];
  "practice.theory.scales.tonics": string[];
  "practice.theory.scales.maxAccidentals": number;
  "practice.theory.scales.direction": TheoryScaleDirection;
  "practice.theory.scales.prompt": TheoryChordSurface;
  "practice.theory.scales.answers": string[];
  "practice.theory.doubleAccidentals": boolean;
  /** Chord practice source when no song or Library chord was opened: settings mix or a key. */
  "practice.theory.chordSource": TheoryChordSource;
  "practice.theory.chordKeyTonic": string;
  "practice.theory.chordKeyMode": TheoryKeyMode;
  "practice.theory.chordKeySevenths": boolean;
  "practice.theory.minorKeyChords": TheoryMinorKeyChords;
  "practice.theory.chordSetOrder": TheoryChordSetOrder;
  "practice.theory.rareRoots": boolean;
  "practice.theory.choiceCount": number;
  "practice.theory.enharmonicAnswers": TheoryEnharmonicAnswers;
  "practice.theory.chordVoicingMatch": TheoryVoicingMatch;
  /** Octave of the tonic for generated scale exercises (4 = middle C's octave). */
  "practice.scale.octave": number;
  "practice.scale.direction": ScaleDirection;
  /** Length of each scale note, in beats. */
  "practice.scale.noteBeats": number;
  /** Tempo for scale exercises when the looper has no transport (BPM). */
  "practice.scale.defaultBpm": number;
  /** Fraction of each note's slot that sounds (the rest is a breath gap). */
  "practice.scale.noteGate": number;
  "view.loopRingLayers": boolean;
  "view.loopRingTicks": boolean;
  "view.playheadEmphasis": boolean;
  "view.timingReadout": boolean;
  "view.livePitchPanel": boolean;
  // ---- PRODUCE (src/produce) ----
  "produce.snap": ProduceSnap;
  /** Timeline zoom in pixels per second. */
  "produce.zoom": number;
  /** Zoom in/out multiplies or divides by this. */
  "produce.zoomStep": number;
  "produce.trackHeight": number;
  "produce.followPlayhead": boolean;
  "produce.defaultRepeats": number;
  "produce.bringInPerLayer": boolean;
  "produce.bringInAtPlayhead": boolean;
  "produce.regionColorMode": ProduceRegionColorMode;
  "produce.waveformStyle": ProduceWaveformStyle;
  "produce.mixerVisible": boolean;
  "produce.browserVisible": boolean;
  "produce.inspectorVisible": boolean;
  "produce.bounceLoopRange": boolean;
  "produce.syncDebounceMs": number;
  "produce.undoDepth": number;
  "produce.minRegionMs": number;
  "produce.nudgeMs": number;
  "produce.edgeHandlePx": number;
  "produce.tailBars": number;
  "produce.headerWidth": number;
  // ---- Effects (src/effects; per-parameter defaults come from EffectParamSettings) ----
  "effects.maxPerTrack": number;
  "effects.pasteMode": EffectsPasteMode;
  "effects.boxLayout": EffectsBoxLayout;
  "effects.controlStyle": EffectsControlStyle;
  "effects.stemsWet": boolean;
  /** Saved chains ("Save as preset"). */
  "effects.presets": EffectPreset[];
  "effects.sendIntervalMs": number;
  "effects.echoTimeoutMs": number;
  "effects.knobDragPixels": number;
  /** New tracks' loop settings (PER_TRACK_LOOPS.md); the engine default is "song". */
  "looper.trackDefaults.mode": TrackLoopMode;
  "looper.trackDefaults.bars": number;
  "looper.trackDefaults.beats": number;
  /** One of LOOP_RATIOS, as a string ("0.25" … "16"). */
  "looper.trackDefaults.ratio": string;
  "looper.trackDefaults.countInBars": number;
  "looper.trackDefaults.overdubStart": OverdubStart;
  "looper.trackDefaults.loopFit": LoopFit;
  "practice.scale.instrument": "piano";
  "practice.scale.followRange": boolean;
  /** Per-tool overrides: null follows the corresponding shared pitch/hold setting. */
  "practice.startNote.minClarity": number | null;
  "practice.startNote.centerToleranceCents": number | null;
  "practice.startNote.holdMs": number | null;
  /** Shared "confident pitch" clarity gate (0–1); tools may override. */
  "pitch.minClarity": number;
  /** Shared target-match tolerance; Medium comes from PITCH_MATCH_DIFFICULTY. */
  "pitch.matchToleranceCents": number;
  /** Shared "hold a note" detector: semitone centring, tracker wobble, and hold time. */
  "session.hold.centerToleranceCents": number;
  "session.hold.wobbleLimitCents": number;
  "session.hold.holdMs": number;
  /** Shared key names and note colours for on-screen keyboards; tools may override. */
  "keyboard.keyLabels": TheoryKeyLabels;
  "keyboard.noteColors": boolean;
  /** Tuner and live-pitch display thresholds (src/lib/tuner.ts defaults). */
  "pitch.staleMs": number;
  "tuner.inTuneCents": number;
  "tuner.closeCents": number;
  /** null follows pitch.minClarity. */
  "tuner.minClarity": number | null;
  "tuner.needleEasing": number;
  /** Level meter display (src/components/LevelMeter.tsx). */
  "meter.floorDb": number;
  "meter.peakHoldMs": number;
  "meter.staleMs": number;
  "meter.release": number;
  "meter.hotDb": number;
  "meter.clipDb": number;
  "audio.previewVolume": number;
  /** Concert pitch (A4, Hz) shared by the tuner, pitch and chord reading, and previews. */
  "tuning.referenceA4": number;
  "audio.previewThroughEngine": boolean;
  /** Mic only when needed: "whenNeeded" opens the microphone only for recording, tuner, live pitch, Practice. */
  "audio.micMode": "whenNeeded" | "alwaysOn";
  "input.autoStartOnAction": boolean;
  "audio.micIdleCloseSeconds": number;
  // ---- Noise reduction (src/noise, crates/voiceloop-engine/src/noise.rs) ----
  "noise.learnMode": NoiseLearnMode;
  "noise.learnSeconds": number;
  "noise.autoApply": boolean;
  "noise.defaultAmountDb": number;
  "noise.defaultSensitivity": number;
  "noise.defaultSmoothing": number;
  "noise.clickBleed": NoiseClickBleed;
  "noise.minAutoMs": number;
  "noise.autoMaxSeconds": number;
  "noise.onsetMarginMs": number;
  "noise.transientRejectDb": number;
  /** STFT size as a string ("1024" | "2048" | "4096"). */
  "noise.fftSize": string;
  "noise.layerIndicator": boolean;
  "theme.mode": ThemeMode;
  "ui.pageWidth": PageWidth;
  /** Bug/note reports (src/feedback, docs/projects/product-backlog). */
  "feedback.showButton": boolean;
  "feedback.submitKey": "enter" | "modEnter";
  "feedback.keepOpen": boolean;
  "feedback.recentClicks": number;
  "theme.pitchReactive": boolean;
  "theme.pitchReactiveStrength": number;
  /** 12 CSS colors, C first. */
  "notes.colorMap": string[];
  "notes.accuracyEncoding": AccuracyEncoding;
  "notation.view": "pianoRoll" | "staff" | "both";
  /** Grid steps per beat when turning sung timing into note values. */
  "notation.gridSubdivision": number;
  /** "auto" infers 3/4, 4/4 or 6/8 when the take has no beat grid (the grid's meter wins otherwise). */
  "notation.meter": "auto" | "4/4" | "3/4" | "6/8" | "2/4";
  /** "auto" (estimated from the notes) or a number of fifths, "-7".."7". */
  "notation.keySignature": string;
  "notation.clef": "auto" | "treble" | "treble8" | "bass";
  /** Color noteheads with the note color map (off: plain engraving ink). */
  "notation.colorNotes": boolean;
  /** Shortest sung note kept on the staff (value code or "off"); shorter ones merge into a neighbour. */
  "notation.minNote": string;
  /** Shortest gap shown as a rest (value code or "off"); shorter gaps are held over. */
  "notation.minRest": string;
  /** Size of the engraved staff (1 = VexFlow's default size). */
  "notation.scale": number;
  /** Lowest comfortable sung note (MIDI), set by the Range Finder. */
  "voice.rangeLowMidi": number;
  /** Highest comfortable sung note (MIDI), set by the Range Finder. */
  "voice.rangeHighMidi": number;
  "voice.rangeFinder.minClarity": number | null;
  "voice.rangeFinder.wobbleLimitCents": number | null;
  "voice.rangeFinder.holdMs": number | null;
  "games.difficulty": GameDifficulty;
  "games.range": GameRangeSource;
  "games.rangeLowMidi": number;
  "games.rangeHighMidi": number;
  "games.speed": GameSpeed;
  /** Free flight, a bundled course id, or `reference:<id>`. */
  "games.courseId": string;
  /** 1 follows the course's written BPM; 2 is twice as fast. */
  "games.courseSpeedFactor": number;
  /** Requested interval between consecutive pipe targets, in semitones. */
  "games.pipeDistanceSemitones": number;
  /** Varied free flight uses any jump up to the distance; fixed preserves exact jumps. */
  "games.freeTargetMode": GameFreeTargetMode;
  /** Allowed pitch classes for generated free-flight targets, C = 0. */
  "games.freeNotePitchClasses": number[];
  /** Whether selected difficulty slows authored courses or follows their written tempo. */
  "games.coursePacing": GameCoursePacing;
  /** Number of sung targets between visible breath rests; 0 disables rests. */
  "games.restEveryNotes": number;
  /** Duration of each breath rest, in beats. */
  "games.restBeats": number;
  "games.voiceStartHoldMs": number | null;
  "games.voiceStartToleranceCents": number;
  "games.viewportSemitones": number;
  /** Pitch smoothing time constant for the craft, ms. */
  "games.pitchSmoothingMs": number;
  /** How fast the craft sinks with no confident pitch, play-field heights per second. */
  "games.gravity": number;
  "games.minClarity": number | null;
  /** Best Pitch Glider score per difficulty. */
  "pitchCatcher.choiceCount": number;
  /** null follows games.adaptChallenge. */
  "pitchCatcher.autoAdvance": boolean | null;
  /** Consecutive correct answers needed before another choice is added. */
  "pitchCatcher.advanceStreak": number;
  "pitchCatcher.fallSeconds": number;
  /** Allowed pitch classes, C = 0. */
  "pitchCatcher.notePitchClasses": number[];
  "pitchCatcher.octaves": PitchCatcherOctaves;
  "reading.clef": ReadingClef;
  "reading.accidentals": ReadingAccidentals;
  "reading.rangeLowMidi": number;
  "reading.rangeHighMidi": number;
  "reading.inputMode": ReadingInputMode;
  "reading.exactOctave": boolean;
  "reading.sessionNotes": number;
  "reading.lives": number;
  "reading.feedbackMs": number;
  "reading.rapidMode": ReadingRapidMode;
  "reading.rapidStartMs": number;
  "reading.rapidMinimumMs": number;
  "reading.rapidRamp": number;
  "reading.waveNotes": number;
  "reading.waveStartMs": number;
  "reading.waveMinimumMs": number;
  "reading.waveRamp": number;
  "reading.waveSpacing": number;
  "reading.defenceInputMode": NoteDefenceInputMode;
  "reading.defenceLives": number;
  "reading.defenceStartMs": number;
  "reading.defenceMinimumMs": number;
  "reading.defenceRamp": number;
  "reading.defenceWaveStartNotes": number;
  "reading.defenceWaveGrowth": number;
  "reading.defenceWaveMaxNotes": number;
  "reading.defenceWaveSpan": number;
  "reading.defenceBreakMs": number;
  "reading.defenceQueuePreview": number;
  "reading.defenceProjectileMs": number;
  "groove.difficulty": GrooveDifficulty;
  "groove.mode": GrooveMode;
  "groove.inputMode": GrooveInputMode;
  "groove.practicePattern": GroovePracticePattern;
  "groove.practiceLayer": GroovePracticeLayer;
  "groove.practiceTiming": GroovePracticeTiming;
  "groove.keyboardMap": GrooveKeyboardMap;
  "groove.bpm": number;
  "games.adaptChallenge": boolean;
  "nav.letterShortcuts": boolean;
  "groove.timingToleranceMs": number;
  "groove.micMinLevelDb": number;
  "groove.micMinRiseDb": number;
  "groove.midiKickNote": number;
  "groove.midiSnareNote": number;
  "groove.midiHatNote": number;
  /** null follows games.adaptChallenge. */
  "groove.autoAdvance": boolean | null;
  "groove.continuous": boolean;
  "groove.failureThreshold": number;
  "groove.successThreshold": number;
  "groove.nextRoundDelayMs": number;
  /** Subtracted from every play-along hit (input/output latency compensation), ms. */
  "groove.latencyOffsetMs": number;
  "groove.beatLab.beatId": string;
  /** null follows groove.bpm. */
  "groove.beatLab.bpm": number | null;
  "groove.beatLab.bars": number;
  "groove.beatLab.demo": boolean;
  "groove.beatLab.metronome": BeatLabMetronome;
  "groove.beatLab.showPattern": BeatLabShowPattern;
  "groove.beatLab.gradeStyle": BeatLabGradeStyle;
  "groove.beatLab.gradeA": number;
  "groove.beatLab.gradeB": number;
  "groove.beatLab.gradeC": number;
  "groove.beatLab.gradeD": number;
  "groove.beatLab.greatMs": number;
  "groove.beatLab.tempoStep": number;
  "groove.beatLab.recommendationMode": RhythmRecommendationMode;
  /** Internal data: best score per beat type id. */
  /** null follows groove.bpm. */
  "groove.pulse.bpm": number | null;
  "groove.pulse.silentBars": number;
  "score.mode": ScoreMode;
  "score.listen": ScoreListen;
  /** Playback and metronome tempo as a percentage of the score's. */
  "score.tempoPercent": number;
  "score.metronome": boolean;
  /** Repeat a selected measure range while following. */
  "score.loopSelection": boolean;
  "score.octaveTolerant": boolean;
  "score.transpose": number;
  "score.chordRule": ScoreChordRule;
  "score.zoom": number;
  "score.showFeedbackColors": boolean;
  "score.colorCorrect": boolean;
  "score.autoScroll": boolean;
  "score.showLyrics": boolean;
  "score.showDynamics": boolean;
  "score.measureNumbers": ScoreMeasureNumbers;
  "score.cursorStyle": ScoreCursorStyle;
  "score.displayMode": ScoreDisplayMode;
  "score.keyboard": ScoreKeyboard;
  /** null follows keyboard.keyLabels. */
  "score.keyboardLabels": TheoryKeyLabels | null;
  "score.keyboardShowNext": boolean;
  "score.keyboardScroll": ScoreKeyboardScroll;
  /** null follows keyboard.noteColors. */
  "score.keyboardNoteColors": boolean | null;
  "score.keyboardCollapsed": boolean;
  // ---- Shared UI: widgets, popovers, setting details, explainers (backlog #7, #9, #10, #22) ----
  /** Widget heights keyed "<page>:<widget>" (width lives in widgets.layouts). */
  "widgets.sizes": Record<string, { height?: number; wide?: boolean }>;
  "widgets.rightClick": WidgetRightClick;
  "widgets.minHeightPx": number;
  "widgets.maxHeightPx": number;
  "widgets.wideSnapPx": number;
  "widgets.resizeStepPx": number;
  // ---- Page layouts and the Esc dashboard (REQUESTS #6, #12) ----
  "widgets.layouts": StoredWidgetLayouts;
  "nav.escAction": EscAction;
  // ---- Practice hub: Sing / Play / Read gallery (REQUESTS #20; src/nav/catalog.ts) ----
  "practice.hub.view": "sing" | "play" | "read" | "all";
  "practice.hub.kinds": string[];
  "practice.hub.searchAllViews": boolean;
  "practice.hub.groupByKind": boolean;
  "widgets.dashboard.showShortcuts": boolean;
  "widgets.dashboard.showSettings": boolean;
  "settings.details.openOn": SettingDetailsOpenOn;
  "settings.details.longPressMs": number;
  "settings.details.longPressSlopPx": number;
  "settings.details.applyMode": SettingDetailsApplyMode;
  "settings.details.demoSource": SettingDetailsDemoSource;
  "settings.details.showVisual": boolean;
  "settings.details.width": number;
  "settings.details.height": number;
  "explainers.voice.vibratoCents": number;
  "explainers.voice.vibratoHz": number;
  "explainers.voice.driftCents": number;
  "explainers.voice.jitterCents": number;
  "explainers.voice.settleMs": number;
  "explainers.hits.jitterMs": number;
  "explainers.hits.biasMs": number;
  "explainers.hits.latencyMs": number;
  // ---- Steady-note tools (session/hold.ts): Scales pace, Tuner › Steady, previews ----
  "practice.scale.pace": ScalePace;
  "practice.scale.waitHoldMs": number;
  "practice.scale.waitToleranceCents": number | null;
  "practice.scale.waitAnyOctave": boolean;
  "practice.scale.waitPlayNote": boolean;
  "tuner.steady.minHoldMs": number;
  "tuner.steady.maxHoldMs": number;
  "tuner.steady.toleranceCents": number | null;
  "tuner.steady.maxLeapSemitones": number;
  "tuner.steady.playTarget": boolean;
  "preview.noteSeconds": number;
  // ---- instruments-ui / Play along (drift consolidation) ----
  "hardware.midiMonitorKeys": Exclude<ScoreKeyboard, "off" | "auto">;
  "hardware.midiAutoOpen": boolean;
  // ---- Play along: Falling notes (src/learn) ----
  "learn.keyboard": "25" | "37" | "49" | "61" | "76" | "88" | "auto";
  "learn.outOfRange": "shift" | "fold" | "show";
  "learn.lookaheadSeconds": number;
  "learn.flowFollowsTempo": boolean;
  "learn.noteNames": boolean;
  "learn.measureLines": boolean;
  "learn.output": "auto" | "computer" | "keyboard" | "both" | "off";
  "learn.midiOutChannel": number;
  "learn.echoWindowMs": number;
  "learn.playbackVelocity": number;
  "learn.accompany": boolean;
  "learn.guideVelocity": number;
  "learn.countIn": boolean;
  "learn.metronome": boolean;
  "learn.loop": boolean;
  "learn.loopLine": boolean;
  "learn.nextAction": "section" | "shift";
  "learn.countInEveryLoop": boolean;
  "learn.openSelection": "all" | "remembered" | "firstSection";
  "learn.play.changeGraceMs": number;
  "learn.play.changeDrill": boolean;
  "learn.play.changeDrillStepMs": number;
  "learn.play.changeDrillMinMs": number;
  "learn.spaceKey": boolean;
  "learn.chordLabels": "both" | "name" | "numeral" | "off";
  "learn.scrollSkip": boolean;
  "learn.fullscreenArrows": boolean;
  "learn.loopLineGrabPx": number;
  "learn.clickOutput": "both" | "computer" | "keyboard";
  "learn.groupLines": "0" | "2" | "4" | "8";
  "learn.keyDetails": boolean;
  "learn.color.loopEnd": string;
  "learn.loopRepeats": number;
  "learn.restSeconds": number;
  "learn.autoAdvance": boolean;
  "learn.chunkMeasures": "2" | "4" | "8";
  "learn.sectionMode": "motifs" | "measures";
  "learn.motif.maxMeasures": number;
  "learn.motif.minMeasures": number;
  "learn.motif.preferMeasures": number;
  "learn.useMarkers": boolean;
  "learn.ladder.enabled": boolean;
  "learn.ladder.target": number;
  "learn.ladder.reps": number;
  "learn.ladder.step": number;
  "learn.wait.earlyMs": number;
  "learn.wait.requireHeld": boolean;
  "learn.wait.strict": boolean;
  "learn.wait.autoStart": boolean;
  "learn.wait.onMistake": "wait" | "back" | "keep";
  "learn.wait.backBeats": number;
  "learn.wait.backTo": "beats" | "measure" | "start";
  "learn.play.windowMs": number;
  "learn.play.perfectMs": number;
  "learn.theory": boolean;
  "learn.sidebar": boolean;
  "learn.doubleClickFullscreen": boolean;
  "learn.coach.wrongRateSlower": number;
  "learn.coach.changeSlowMs": number;
  "learn.coach.timingOk": number;
  "learn.coach.roughAccuracy": number;
  "learn.coach.greatAccuracy": number;
  "learn.coach.slowerStep": number;
  "learn.coach.fasterStep": number;
  /** Apply the coach's tempo / mode suggestion automatically before the next pass. */
  "learn.coach.auto": boolean;
  /** While looping, the feedback card hides after this many seconds (0 = stays). */
  "learn.coach.hideSeconds": number;
  /** Show the feedback card after passes outside guided lessons. */
  "learn.coach.feedback": boolean;
  "learn.fullscreenHeader": boolean;
  /** Fastest the play-along tempo goes (% of the written tempo). */
  "learn.tempoMax": number;
  /** Largest note-name size on the falling bars (px); names shrink to fit narrow bars. */
  "learn.noteLabelMaxPx": number;
  /** The keyboard under sheet music: hidden, only what you play (the right key shows after a mistake), or lit like falling notes. */
  "learn.scoreKeyboard": "hidden" | "played" | "guide";
  "learn.fullscreenLearnOpen": boolean;
  "learn.fullscreenHelp": boolean;
  "learn.helpPauses": boolean;
  "learn.otherHandBars": "hide" | "dim";
  "learn.fullscreenWindow": boolean;
  /** Internal: the song last opened in Play along: Falling notes. */
  "learn.lastWorkId": string;
  "learn.exercise.type": "scale" | "arpeggio" | "progression" | "song";
  "learn.exercise.tonic": number;
  "learn.exercise.scaleKind": ScaleKind;
  /** Scales / arpeggios: play every key (circle of fifths) one after another. */
  "learn.exercise.everyKey": boolean;
  /** Play along: Practice: preset cards or the player. */
  "learn.exercise.view": "presets" | "practice";
  /** Internal: preset ids opened recently, newest first. */
  "learn.exercise.recent": string[];
  /** Scales: every scale type; arpeggios: every chord type. */
  "learn.exercise.everyType": boolean;
  "learn.exercise.octaves": "1" | "2";
  "learn.exercise.hands": "right" | "left" | "both";
  "learn.exercise.noteValue": "quarter" | "eighth" | "sixteenth";
  "learn.exercise.direction": "up" | "down" | "upDown";
  "learn.exercise.chordRoot": string;
  "learn.exercise.chordQuality": "major" | "minor" | "dominant-7";
  "learn.exercise.inversions": "all" | "0" | "1" | "2" | "3";
  "learn.exercise.progression": "I-V-vi-IV" | "ii-V-I" | "I-vi-IV-V" | "12-bar-blues" | "i-VI-III-VII" | "custom";
  "learn.exercise.customProgression": string;
  "learn.exercise.progressionHands": "right" | "left" | "both";
  "learn.exercise.leftHand": "root" | "broken";
  "learn.exercise.qpm": number;
  /** Internal: LearnPrefs keyed by generated exercise id. */
  "learn.exerciseProgress": Record<string, unknown>;
  "learn.fundamentals.module": string;
  "learn.fundamentals.exercise": string;
  "learn.fundamentals.stage": FundamentalsStage | "all";
  "learn.fundamentals.meter": FundamentalsMeter;
  "learn.fundamentals.tonic": number;
  "learn.fundamentals.scaleKind": ScaleKind;
  "learn.fundamentals.difficulty": FundamentalsDifficulty;
  "learn.fundamentals.hands": FundamentalsHands;
  "learn.fundamentals.qpm": number;
  "learn.fundamentals.seed": number;
  "learn.fundamentals.advanced": boolean;
  "learn.fundamentals.octaveRange": "1" | "2" | "3";
  "learn.fundamentals.direction": FundamentalsDirection;
  "learn.fundamentals.chordQualities": string;
  "learn.fundamentals.scaleDegrees": string;
  "learn.fundamentals.inversions": string;
  "learn.fundamentals.subdivision": FundamentalsSubdivision;
  "learn.fundamentals.measures": number;
  "learn.fundamentals.ordering": FundamentalsOrdering;
  "learn.fundamentals.accompaniment": FundamentalsAccompaniment;
  "learn.fundamentals.melodyComplexity": FundamentalsComplexity;
  "learn.fundamentals.texture": FundamentalsTexture;
  "learn.fundamentals.voicing": FundamentalsVoicing;
  "learn.fundamentals.holdCommonTones": boolean;
  "learn.fundamentals.judging": FundamentalsJudging;
  "learn.fundamentals.view": "modules" | "browse" | "practice";
  "learn.fundamentals.atEnd": "loop" | "next";
  /** While looping: change the exercise after this many clean-or-not whole passes (0 = never). */
  "learn.fundamentals.changeAfter": number;
  /** What changes then. */
  "learn.fundamentals.changeMode": "smart" | "variation" | "key" | "mix" | "next";
  /** Internal: the guided step in progress, "training#step", or "" outside a guided lesson. */
  "learn.fundamentals.guided": string;
  /** Internal: guided steps passed ("training#step"). */
  "learn.fundamentals.guidedDone": string[];
  "learn.fundamentals.display": "auto" | "score" | "falling" | "both";
  "learn.fundamentals.noteNames": boolean;
  "learn.fundamentals.fingerings": boolean;
  "learn.fundamentals.conceptLabels": boolean;
  /** Internal: saved normalized configurations. */
  "learn.fundamentals.favorites": Array<Record<string, unknown>>;
  /** Internal: history and conceptual/key execution mastery. */
  "learn.fundamentals.progress": Record<string, unknown>;
  "ui.settingsShortcut": "full" | "sheet";
  /** Card pages show a search box when they have more cards than this. */
  "ui.presetSearchThreshold": number;
  /** Internal: MIDI input names the user closed by hand (auto-open skips them). */
  "hardware.midiClosedPorts": string[];
  "score.falling.lookaheadSeconds": number;
  /** null follows keyboard.noteColors. */
  "score.falling.noteColors": boolean | null;
  "score.falling.noteNames": boolean;
  "score.falling.height": number;
  "score.hotkeys.midi": boolean;
  "score.hotkeys.keys": boolean;
  "score.hotkeys.backNote": number;
  "score.hotkeys.forwardNote": number;
  "score.hotkeys.pauseNote": number;
  "score.hotkeys.loopNote": number;
  "score.loopRepeats": number;
  "score.zoomMode": ScoreZoomMode;
  "score.zoomFitMax": number;
  // ---- Target contour (session/contour.ts, voiceloop-analysis contour.rs; REQUESTS #1, #2) ----
  "practice.scoring.model": ScoringModelSetting;
  "practice.scoring.contourTarget": ContourTargetSetting;
  "practice.scoring.alignment": ContourAlignment;
  "practice.scoring.transitionWindowMs": number;
  "practice.scoring.transitionWeight": number;
  "practice.scoring.glideWeight": number;
  "practice.scoring.residualSmoothMs": number;
  "practice.scoring.dtwBandMs": number;
  "practice.scoring.curveSmoothMs": number;
  "practice.scoring.minCoverage": number;
  "practice.scale.glideCurve": GlideCurve;
  "practice.scale.glideLengthMode": GlideLengthMode;
  "practice.scale.glideMs": number;
  "practice.scale.glideFraction": number;
  "practice.scale.glideRadius": number;
  "practice.scale.glidePlacement": GlidePlacement;
  "practice.scale.glideMaxGapMs": number;
  // ---- Polish pass 2026-12-09 (contour follow-ups, explainers, Play along transport) ----
  "practice.scoring.skipShare": number;
  "practice.scoring.skipNeighbourCents": number;
  "practice.scoring.skipMinSpan": number;
  "tuner.steady.showStats": boolean;
  "score.loopSlowdownPercent": number;
  "score.loopSlowdownFloorPercent": number;
  "score.falling.handColors": boolean;
  "score.falling.rightHandColor": string;
  "score.falling.leftHandColor": string;
  // ---- end polish pass ----
}

/** Practice scoring: note by note, or frame by frame against the target curve. */
export type ScoringModelSetting = "notes" | "contour";
/** Contour target for a recorded reference: its curve, the curve centred on each note, or exact steps. */
export type ContourTargetSetting = "curve" | "centredCurve" | "steps";

/** Scales: Tempo = sing along at the tempo (scored in Sing it back); Wait = each note advances once held. */
export type ScalePace = "tempo" | "wait";

export type WidgetRightClick = "settings" | "menu";
export type SettingDetailsOpenOn = "both" | "rightClick" | "longPress" | "off";
export type SettingDetailsApplyMode = "live" | "preview";
export type SettingDetailsDemoSource = "synthetic" | "live";

export type AppSettingId = keyof AppSettings;


export const APP_DEFAULTS: AppSettings = {
  "keyboard.octave": 4,
  "keyboard.noteLabels": true,
  "keyboard.colors.whiteKey": "#f4f1e8",
  "keyboard.colors.blackKey": "#151820",
  "keyboard.colors.pressed": "#6ee7d2",
  "keyboard.colors.target": "#f2c94c",
  "keyboard.colors.correct": "#4ade80",
  "keyboard.colors.wrong": "#fb7185",
  "keyboard.colors.border": "#596174",
  "keyboard.colors.whiteLabel": "#20242c",
  "keyboard.colors.blackLabel": "#f7f8fb",
  "keyboard.colors.activeLabel": "#0b0e14",
  "keyboard.colors.background": "#0e1118",
  "pocket.songBpm": 100,
  "pocket.quantizeSubdivision": "1/8",
  "pocket.quantizeStrength": 0.65,
  "practice.difficulty": "medium",
  "practice.stopStudioOnEnter": true,
  "nav.tabOpensTo": "resume",
  "nav.retapTabGoesToHub": true,
  "nav.escGoesBack": true,
  "nav.showContinueCard": true,
  "nav.practiceLiveWidgets": false,
  "ui.density.make": "compact",
  "ui.density.train": "comfortable",
  "scores.bandGreat": 85,
  "scores.bandGood": 65,
  "scores.bandFair": 40,
  "library.recent": [],
  "study.records": [],
  "study.resume": "",
  "study.history": [],
  "nav.lastActivity": {},
  "scores.best": {},
  "library.scaleBpm": 84,
  "library.chromaticBpm": 72,
  "library.melodyBpm": 92,
  "library.referenceBpm": 80,
  "library.recentCap": 20,
  "library.chordRootOctave": 4,
  "library.chordPreviewSeconds": 1.2,
  "library.rhythmPreviewBpm": 90,
  "library.rhythmPreviewBars": 2,
  "library.highlight": "perDay",
  "library.wikiSection": true,
  "wiki.defaultCategory": "all",
  "wiki.audioExamples": true,
  "wiki.termLinkTarget": "panel",
  "wiki.focusPractice": true,
  "wiki.letterShortcuts": null,
  "wiki.pathProgress": [],
  "practice.theory.clef": "grand",
  "practice.theory.rangeLowMidi": 43,
  "practice.theory.rangeHighMidi": 77,
  "practice.theory.keyboardNoteColors": true,
  "practice.theory.listening": false,
  "practice.theory.listenInput": "midi",
  "practice.theory.micMinClarity": 0.7,
  "practice.theory.chordRoots": ["C", "D", "E", "F", "G", "A", "B"],
  "practice.theory.accidentals": ["natural", "sharp", "flat"],
  "practice.theory.chordQualities": ["major", "minor", "diminished"],
  "practice.theory.inversions": ["0", "1", "2"],
  "practice.theory.chordPromptSurface": "staff",
  "practice.theory.chordAnswerSurfaces": ["staff", "name", "piano"],
  "practice.theory.soundPanel": false,
  "practice.theory.topic": "notes",
  "explain.display": "side",
  "explain.termLinks": true,
  "practice.theory.keyPreviewMs": 700,
  "practice.theory.melodicStepMs": 500,
  "practice.theory.keyboard.lowMidi": 41,
  "practice.theory.keyboard.highMidi": 81,
  "audio.keepAlive": true,
  "library.seedPreinstalled": true,
  "practice.scale.melodicDescent": "classical",
  "explain.width": 400,
  "explain.mode": "all",
  "practice.theory.solveWhen": "any",
  "practice.theory.letterShortcuts": null,
  "practice.theory.showAnswerName": true,
  "practice.theory.panelDoubleClick": "settings",
  "practice.theory.keyboard.labels": "off",
  "practice.theory.keyboard.size": "medium",
  "practice.theory.keyboard.contrast": "normal",
  "practice.theory.staff.size": "medium",
  "practice.theory.staff.contrast": "normal",
  "practice.theory.staff.noteColors": null,
  "practice.theory.staff.noteNames": false,
  "practice.theory.name.size": "medium",
  "practice.theory.name.detail": true,
  "practice.theory.explainOnMistake": "auto",
  "practice.theory.optionsOpen": false,
  "practice.theory.autoNextMs": 0,
  "practice.theory.notes.names": ["C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B"],
  "practice.theory.notes.maxLedger": 2,
  "practice.theory.notes.pianoOctave": "exact",
  "practice.theory.notes.prompt": "staff",
  "practice.theory.notes.answers": ["staff", "name", "piano"],
  "practice.theory.intervals.set": ["m2", "M2", "m3", "M3", "P4", "A4", "P5", "m6", "M6", "m7", "M7", "P8"],
  "practice.theory.intervals.directions": ["up"],
  "practice.theory.intervals.roots": ["C", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"],
  "practice.theory.intervals.prompt": "staff",
  "practice.theory.intervals.answers": ["staff", "name", "piano"],
  "practice.theory.scales.kinds": ["major", "naturalMinor", "harmonicMinor"],
  "practice.theory.scales.tonics": ["C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B"],
  "practice.theory.scales.maxAccidentals": 4,
  "practice.theory.scales.direction": "up",
  "practice.theory.scales.prompt": "staff",
  "practice.theory.scales.answers": ["staff", "name", "piano"],
  "practice.theory.doubleAccidentals": false,
  "practice.theory.chordSource": "mix",
  "practice.theory.chordKeyTonic": "C",
  "practice.theory.chordKeyMode": "major",
  "practice.theory.chordKeySevenths": false,
  "practice.theory.minorKeyChords": "harmonic",
  "practice.theory.chordSetOrder": "inOrder",
  "practice.theory.rareRoots": false,
  "practice.theory.choiceCount": 6,
  "practice.theory.enharmonicAnswers": "contextual",
  "practice.theory.chordVoicingMatch": "exact",
  "practice.scale.octave": 4,
  "practice.scale.direction": "upDown",
  "practice.scale.noteBeats": 1,
  "practice.scale.defaultBpm": 80,
  "practice.scale.noteGate": 0.9,
  "view.loopRingLayers": true,
  "view.loopRingTicks": true,
  "view.playheadEmphasis": true,
  "view.timingReadout": true,
  "view.livePitchPanel": false,
  "produce.snap": "beat",
  "produce.zoom": 80,
  "produce.zoomStep": 1.5,
  "produce.trackHeight": 88,
  "produce.followPlayhead": true,
  "produce.defaultRepeats": 4,
  "produce.bringInPerLayer": false,
  "produce.bringInAtPlayhead": true,
  "produce.regionColorMode": "lane",
  "produce.waveformStyle": "filled",
  "produce.mixerVisible": false,
  "produce.browserVisible": true,
  "produce.inspectorVisible": true,
  "produce.bounceLoopRange": false,
  "produce.syncDebounceMs": 150,
  "produce.undoDepth": 200,
  "produce.minRegionMs": 10,
  "produce.nudgeMs": 10,
  "produce.edgeHandlePx": 8,
  "produce.tailBars": 8,
  "produce.headerWidth": 232,
  ...(effectTableDefaults() as EffectParamSettings),
  "effects.maxPerTrack": MAX_EFFECTS_PER_TRACK,
  "effects.pasteMode": "append",
  "effects.boxLayout": "below",
  "effects.controlStyle": "knob",
  "effects.stemsWet": true,
  "effects.presets": [],
  "effects.sendIntervalMs": 30,
  "effects.echoTimeoutMs": 1500,
  "effects.knobDragPixels": 160,
  "looper.trackDefaults.mode": DEFAULT_TRACK_LOOP.mode,
  "looper.trackDefaults.bars": DEFAULT_TRACK_LOOP.bars,
  "looper.trackDefaults.beats": DEFAULT_TRACK_LOOP.beats,
  "looper.trackDefaults.ratio": String(DEFAULT_TRACK_LOOP.ratio),
  "looper.trackDefaults.countInBars": DEFAULT_TRACK_LOOP.countInBars,
  "looper.trackDefaults.overdubStart": DEFAULT_TRACK_LOOP.overdubStart,
  "looper.trackDefaults.loopFit": DEFAULT_TRACK_LOOP.loopFit,
  "practice.scale.instrument": "piano",
  "practice.scale.followRange": true,
  "practice.startNote.minClarity": 0.85,
  "practice.startNote.centerToleranceCents": null,
  "practice.startNote.holdMs": null,
  "pitch.minClarity": 0.8,
  "pitch.matchToleranceCents": PITCH_MATCH_DIFFICULTY.medium.holdToleranceCents,
  "session.hold.centerToleranceCents": 35,
  "session.hold.wobbleLimitCents": 35,
  "session.hold.holdMs": 600,
  "keyboard.keyLabels": "c",
  "keyboard.noteColors": false,
  "pitch.staleMs": STALE_MS,
  "tuner.inTuneCents": IN_TUNE_CENTS,
  "tuner.closeCents": CLOSE_CENTS,
  "tuner.minClarity": CONFIDENT_CLARITY,
  "tuner.needleEasing": 0.45,
  "meter.floorDb": -60,
  "meter.peakHoldMs": 1200,
  "meter.staleMs": 400,
  "meter.release": 0.25,
  "meter.hotDb": -12,
  "meter.clipDb": -3,
  "audio.previewVolume": 0.5,
  "tuning.referenceA4": 440,
  "audio.previewThroughEngine": true,
  "audio.micMode": "whenNeeded",
  "input.autoStartOnAction": true,
  "audio.micIdleCloseSeconds": 10,
  "noise.learnMode": DEFAULT_NOISE_CONFIG.learnMode,
  "noise.learnSeconds": DEFAULT_NOISE_CONFIG.learnSeconds,
  "noise.autoApply": DEFAULT_NOISE_CONFIG.autoApply,
  "noise.defaultAmountDb": DEFAULT_NOISE_CONFIG.defaultAmountDb,
  "noise.defaultSensitivity": DEFAULT_NOISE_CONFIG.defaultSensitivity,
  "noise.defaultSmoothing": DEFAULT_NOISE_CONFIG.defaultSmoothing,
  "noise.clickBleed": DEFAULT_NOISE_CONFIG.clickBleed,
  "noise.minAutoMs": DEFAULT_NOISE_CONFIG.minAutoMs,
  "noise.autoMaxSeconds": DEFAULT_NOISE_CONFIG.autoMaxSeconds,
  "noise.onsetMarginMs": DEFAULT_NOISE_CONFIG.onsetMarginMs,
  "noise.transientRejectDb": DEFAULT_NOISE_CONFIG.transientRejectDb,
  "noise.fftSize": String(DEFAULT_NOISE_CONFIG.fftSize),
  "noise.layerIndicator": true,
  "theme.mode": "system",
  "ui.pageWidth": "fill",
  "feedback.showButton": true,
  "feedback.submitKey": "enter",
  "feedback.keepOpen": false,
  "feedback.recentClicks": 5,
  "theme.pitchReactive": false,
  "theme.pitchReactiveStrength": 0.35,
  "notes.colorMap": DEFAULT_NOTE_COLORS,
  "notes.accuracyEncoding": "saturation",
  "notation.view": "pianoRoll",
  "notation.gridSubdivision": 4,
  "notation.meter": "auto",
  "notation.keySignature": "auto",
  "notation.clef": "auto",
  "notation.colorNotes": false,
  "notation.minNote": "32",
  "notation.minRest": "8",
  "notation.scale": 1.25,
  "voice.rangeLowMidi": 48,
  "voice.rangeHighMidi": 72,
  "voice.rangeFinder.minClarity": 0.85,
  "voice.rangeFinder.wobbleLimitCents": 30,
  "voice.rangeFinder.holdMs": 800,
  "games.difficulty": "medium",
  "games.range": "myRange",
  "games.rangeLowMidi": 48,
  "games.rangeHighMidi": 72,
  "games.speed": "normal",
  "games.courseId": "free",
  "games.courseSpeedFactor": 1,
  "games.pipeDistanceSemitones": GAME_PIPE_DISTANCE_SEMITONES,
  "games.freeTargetMode": "varied",
  "games.freeNotePitchClasses": Array.from({ length: 12 }, (_, index) => index),
  "games.coursePacing": "difficulty",
  "games.restEveryNotes": GAME_REST_EVERY_NOTES,
  "games.restBeats": GAME_REST_BEATS,
  "games.voiceStartHoldMs": GAME_VOICE_START_HOLD_MS,
  "games.voiceStartToleranceCents": GAME_VOICE_START_TOLERANCE_CENTS,
  "games.viewportSemitones": 12,
  "games.pitchSmoothingMs": 30,
  "games.gravity": 0.25,
  "games.minClarity": null,
  "pitchCatcher.choiceCount": 2,
  "pitchCatcher.autoAdvance": null,
  "pitchCatcher.advanceStreak": 3,
  "pitchCatcher.fallSeconds": 6,
  "pitchCatcher.notePitchClasses": Array.from({ length: 12 }, (_, index) => index),
  "pitchCatcher.octaves": "single",
  "reading.clef": "treble",
  "reading.accidentals": "none",
  "reading.rangeLowMidi": 48,
  "reading.rangeHighMidi": 84,
  "reading.inputMode": "letters",
  "reading.exactOctave": false,
  "reading.sessionNotes": 20,
  "reading.lives": 3,
  "reading.feedbackMs": 700,
  "reading.rapidMode": "wait",
  "reading.rapidStartMs": 5000,
  "reading.rapidMinimumMs": 900,
  "reading.rapidRamp": 0.94,
  "reading.waveNotes": 4,
  "reading.waveStartMs": 9000,
  "reading.waveMinimumMs": 2800,
  "reading.waveRamp": 0.97,
  "reading.waveSpacing": 0.22,
  "reading.defenceInputMode": "launcher",
  "reading.defenceLives": 3,
  "reading.defenceStartMs": 11_000,
  "reading.defenceMinimumMs": 3_500,
  "reading.defenceRamp": 0.92,
  "reading.defenceWaveStartNotes": 3,
  "reading.defenceWaveGrowth": 1,
  "reading.defenceWaveMaxNotes": 7,
  "reading.defenceWaveSpan": 0.42,
  "reading.defenceBreakMs": 1_400,
  "reading.defenceQueuePreview": 3,
  "reading.defenceProjectileMs": 220,
  "groove.difficulty": "easy",
  "groove.mode": "practice",
  "groove.inputMode": "pads",
  "groove.practicePattern": "coconut-coconut",
  "groove.practiceLayer": "single",
  "groove.practiceTiming": "pulse",
  "groove.keyboardMap": "homeRow",
  "groove.bpm": 92,
  "games.adaptChallenge": true,
  "nav.letterShortcuts": true,
  "groove.timingToleranceMs": 140,
  "groove.micMinLevelDb": -24,
  "groove.micMinRiseDb": 18,
  "groove.midiKickNote": 36,
  "groove.midiSnareNote": 38,
  "groove.midiHatNote": 42,
  "groove.autoAdvance": null,
  "groove.continuous": true,
  "groove.failureThreshold": 55,
  "groove.successThreshold": 80,
  "groove.nextRoundDelayMs": 1800,
  "groove.latencyOffsetMs": 0,
  "groove.beatLab.beatId": "pulse",
  "groove.beatLab.bpm": 80,
  "groove.beatLab.bars": 4,
  "groove.beatLab.demo": true,
  "groove.beatLab.metronome": "on",
  "groove.beatLab.showPattern": "always",
  "groove.beatLab.gradeStyle": "letters",
  "groove.beatLab.gradeA": 90,
  "groove.beatLab.gradeB": 80,
  "groove.beatLab.gradeC": 70,
  "groove.beatLab.gradeD": 60,
  "groove.beatLab.greatMs": 45,
  "groove.beatLab.tempoStep": 8,
  "groove.beatLab.recommendationMode": "nextUngraded",
  "groove.pulse.bpm": 80,
  "groove.pulse.silentBars": 2,
  "score.mode": "follow",
  "score.listen": "microphone",
  "score.tempoPercent": 100,
  "score.metronome": false,
  "score.loopSelection": true,
  "score.octaveTolerant": false,
  "score.transpose": 0,
  "score.chordRule": "auto",
  "score.zoom": 1,
  "score.showFeedbackColors": true,
  "score.colorCorrect": false,
  "score.autoScroll": true,
  "score.showLyrics": true,
  "score.showDynamics": true,
  "score.measureNumbers": "system",
  "score.cursorStyle": "both",
  "score.displayMode": "score",
  "score.keyboard": "auto",
  "score.keyboardLabels": null,
  "score.keyboardShowNext": true,
  "score.keyboardScroll": "fit",
  "score.keyboardNoteColors": null,
  "score.keyboardCollapsed": false,
  // ---- Shared UI: widgets, popovers, setting details, explainers ----
  "widgets.sizes": {},
  "widgets.rightClick": "settings",
  "widgets.minHeightPx": 80,
  "widgets.maxHeightPx": 1600,
  "widgets.wideSnapPx": 120,
  "widgets.resizeStepPx": 24,
  "widgets.layouts": {},
  "nav.escAction": "dashboard",
  "practice.hub.view": "all",
  "practice.hub.kinds": ["tool", "game", "widget"],
  "practice.hub.searchAllViews": true,
  "practice.hub.groupByKind": true,
  "widgets.dashboard.showShortcuts": true,
  "widgets.dashboard.showSettings": true,
  "settings.details.openOn": "both",
  "settings.details.longPressMs": 500,
  "settings.details.longPressSlopPx": 8,
  "settings.details.applyMode": "live",
  "settings.details.demoSource": "synthetic",
  "settings.details.showVisual": true,
  "settings.details.width": 340,
  "settings.details.height": 0,
  "explainers.voice.vibratoCents": 25,
  "explainers.voice.vibratoHz": 5.5,
  "explainers.voice.driftCents": 12,
  "explainers.voice.jitterCents": 4,
  "explainers.voice.settleMs": 120,
  "explainers.hits.jitterMs": 25,
  "explainers.hits.biasMs": 0,
  "explainers.hits.latencyMs": 45,
  "practice.scale.pace": "tempo",
  "practice.scale.waitHoldMs": 1000,
  "practice.scale.waitToleranceCents": null,
  "practice.scale.waitAnyOctave": false,
  "practice.scale.waitPlayNote": true,
  "tuner.steady.minHoldMs": 1000,
  "tuner.steady.maxHoldMs": 5000,
  "tuner.steady.toleranceCents": null,
  "tuner.steady.maxLeapSemitones": 7,
  "tuner.steady.playTarget": true,
  "preview.noteSeconds": 0.9,
  // ---- instruments-ui / Play along (drift consolidation) ----
  "hardware.midiMonitorKeys": "61",
  "hardware.midiAutoOpen": true,
  // ---- Play along: Falling notes ----
  "learn.keyboard": "61",
  "learn.outOfRange": "shift",
  "learn.lookaheadSeconds": 3,
  "learn.flowFollowsTempo": false,
  "learn.noteNames": true,
  "learn.measureLines": true,
  "learn.output": "auto",
  "learn.midiOutChannel": 1,
  "learn.echoWindowMs": 40,
  "learn.playbackVelocity": 100,
  "learn.accompany": false,
  "learn.guideVelocity": 0,
  "learn.countIn": true,
  "learn.metronome": false,
  "learn.loop": true,
  "learn.loopLine": true,
  "learn.nextAction": "section",
  "learn.countInEveryLoop": false,
  "learn.openSelection": "all",
  "learn.play.changeGraceMs": 150,
  "learn.play.changeDrill": false,
  "learn.play.changeDrillStepMs": 25,
  "learn.play.changeDrillMinMs": 0,
  "learn.spaceKey": true,
  "learn.chordLabels": "both",
  "learn.scrollSkip": true,
  "learn.fullscreenArrows": true,
  "learn.loopLineGrabPx": 48,
  "learn.clickOutput": "both",
  "learn.groupLines": "4",
  "learn.keyDetails": false,
  "learn.color.loopEnd": "#f5a524",
  "learn.loopRepeats": 0,
  "learn.restSeconds": 0,
  "learn.autoAdvance": false,
  "learn.chunkMeasures": "4",
  "learn.sectionMode": "motifs",
  "learn.motif.maxMeasures": 8,
  "learn.motif.minMeasures": 2,
  "learn.motif.preferMeasures": 4,
  "learn.useMarkers": true,
  "learn.ladder.enabled": true,
  "learn.ladder.target": 90,
  "learn.ladder.reps": 3,
  "learn.ladder.step": 5,
  "learn.wait.earlyMs": 400,
  "learn.wait.requireHeld": true,
  "learn.wait.strict": true,
  "learn.wait.autoStart": true,
  "learn.wait.onMistake": "wait",
  "learn.wait.backBeats": 1,
  "learn.wait.backTo": "beats",
  "learn.play.windowMs": 180,
  "learn.play.perfectMs": 75,
  "learn.theory": false,
  "learn.sidebar": true,
  "learn.doubleClickFullscreen": true,
  "learn.coach.wrongRateSlower": 5,
  "learn.coach.changeSlowMs": 200,
  "learn.coach.timingOk": 85,
  "learn.coach.roughAccuracy": 70,
  "learn.coach.greatAccuracy": 95,
  "learn.coach.slowerStep": 15,
  "learn.coach.fasterStep": 10,
  "learn.coach.auto": true,
  "learn.coach.hideSeconds": 5,
  "learn.coach.feedback": true,
  "learn.fullscreenHeader": true,
  "learn.tempoMax": 200,
  "learn.noteLabelMaxPx": 18,
  "learn.scoreKeyboard": "played",
  "learn.fullscreenLearnOpen": false,
  "learn.fullscreenHelp": true,
  "learn.helpPauses": true,
  "learn.otherHandBars": "hide",
  "learn.fullscreenWindow": true,
  "learn.lastWorkId": "",
  "learn.exercise.type": "scale",
  "learn.exercise.tonic": 0,
  "learn.exercise.scaleKind": "major",
  "learn.exercise.everyKey": false,
  "learn.exercise.view": "presets",
  "learn.exercise.recent": [],
  "learn.exercise.everyType": false,
  "learn.exercise.octaves": "1",
  "learn.exercise.hands": "right",
  "learn.exercise.noteValue": "quarter",
  "learn.exercise.direction": "upDown",
  "learn.exercise.chordRoot": "C",
  "learn.exercise.chordQuality": "major",
  "learn.exercise.inversions": "all",
  "learn.exercise.progression": "I-V-vi-IV",
  "learn.exercise.customProgression": "I vi ii V7",
  "learn.exercise.progressionHands": "both",
  "learn.exercise.leftHand": "root",
  "learn.exercise.qpm": 60,
  "learn.exerciseProgress": {},
  "learn.fundamentals.module": "02-scales",
  "learn.fundamentals.exercise": "scales.one-octave-ascending-and-descending",
  "learn.fundamentals.stage": "all",
  "learn.fundamentals.meter": "4/4",
  "learn.fundamentals.tonic": 0,
  "learn.fundamentals.scaleKind": "major",
  "learn.fundamentals.difficulty": "beginner",
  "learn.fundamentals.hands": "right",
  "learn.fundamentals.qpm": 60,
  "learn.fundamentals.seed": 1,
  "learn.fundamentals.advanced": false,
  "learn.fundamentals.octaveRange": "1",
  "learn.fundamentals.direction": "both",
  "learn.fundamentals.chordQualities": "major,minor",
  "learn.fundamentals.scaleDegrees": "1,2,3,4,5,6,7",
  "learn.fundamentals.inversions": "0,1,2",
  "learn.fundamentals.subdivision": "quarter",
  "learn.fundamentals.measures": 8,
  "learn.fundamentals.ordering": "sequential",
  "learn.fundamentals.accompaniment": "none",
  "learn.fundamentals.melodyComplexity": "simple",
  "learn.fundamentals.texture": "block",
  "learn.fundamentals.voicing": "closest",
  "learn.fundamentals.holdCommonTones": false,
  "learn.fundamentals.judging": "exercise",
  "learn.fundamentals.view": "modules",
  "learn.fundamentals.atEnd": "loop",
  "learn.fundamentals.changeAfter": 0,
  "learn.fundamentals.changeMode": "smart",
  "learn.fundamentals.guided": "",
  "learn.fundamentals.guidedDone": [],
  "learn.fundamentals.display": "auto",
  "learn.fundamentals.noteNames": true,
  "learn.fundamentals.fingerings": true,
  "learn.fundamentals.conceptLabels": true,
  "learn.fundamentals.favorites": [],
  "learn.fundamentals.progress": {},
  "ui.settingsShortcut": "full",
  "ui.presetSearchThreshold": 15,
  "hardware.midiClosedPorts": [],
  "score.falling.lookaheadSeconds": 4,
  "score.falling.noteColors": null,
  "score.falling.noteNames": true,
  "score.falling.height": 280,
  "score.hotkeys.midi": true,
  "score.hotkeys.keys": true,
  "score.hotkeys.backNote": 0,
  "score.hotkeys.forwardNote": 0,
  "score.hotkeys.pauseNote": 0,
  "score.hotkeys.loopNote": 0,
  "score.loopRepeats": 0,
  "score.zoomMode": "fit",
  "score.zoomFitMax": 1.6,
  // ---- Target contour ----
  "practice.scoring.model": "contour",
  "practice.scoring.contourTarget": "curve",
  "practice.scoring.alignment": "auto",
  "practice.scoring.transitionWindowMs": 120,
  "practice.scoring.transitionWeight": 0,
  "practice.scoring.glideWeight": 1,
  "practice.scoring.residualSmoothMs": 200,
  "practice.scoring.dtwBandMs": 300,
  "practice.scoring.curveSmoothMs": 50,
  "practice.scoring.minCoverage": 0.3,
  "practice.scale.glideCurve": "ease",
  "practice.scale.glideLengthMode": "ms",
  "practice.scale.glideMs": 120,
  "practice.scale.glideFraction": 0.25,
  "practice.scale.glideRadius": 0.5,
  "practice.scale.glidePlacement": "centred",
  "practice.scale.glideMaxGapMs": 300,
  // ---- Polish pass 2026-12-09 ----
  "practice.scoring.skipShare": 0.6,
  "practice.scoring.skipNeighbourCents": 50,
  "practice.scoring.skipMinSpan": 0.25,
  "tuner.steady.showStats": true,
  "score.loopSlowdownPercent": 0,
  "score.loopSlowdownFloorPercent": 50,
  "score.falling.handColors": true,
  "score.falling.rightHandColor": "#4f9cf9",
  "score.falling.leftHandColor": "#f2994a",
  // ---- end polish pass ----
};

interface Base {
  label: string;
  /** Shown on the basic Settings sheet as well as its Advanced settings tab (settingsTabs.ts). */
  basic?: boolean;
  /** User-facing help text (drafts for the in-app copy). */
  description: string;
  category: string;
  tier: SettingTier;
  scope: SettingScope;
  /**
   * Per-tool override of a shared setting (settings README "Shared settings
   * with per-tool overrides"): a stored null follows the shared value; any
   * other value overrides it for this tool only. Read with resolveAppSetting.
   */
  inherits?: AppSettingId;
}

export type Choice = { value: string; label: string };

export type SettingDef =
  | (Base & { id: AppSettingId; source: "app"; kind: "bool" })
  | (Base & { id: AppSettingId; source: "app"; kind: "choice"; options: Choice[] })
  | (Base & { id: AppSettingId; source: "app"; kind: "number"; min: number; max: number; step: number; editable?: boolean })
  | (Base & { id: AppSettingId; source: "app"; kind: "pitchClasses"; minSelected: number })
  /** A set of string ids chosen from `options` (value stored as string[]). */
  | (Base & { id: AppSettingId; source: "app"; kind: "multi"; options: Choice[]; minSelected: number })
  | (Base & { id: AppSettingId; source: "app"; kind: "colors" })
  | (Base & { id: AppSettingId; source: "app"; kind: "color" })
  | (Base & { id: `transport.${string}`; source: "transport"; key: keyof TransportState; kind: "choice"; options: Choice[] });

// ---- Per-track loop choices (PER_TRACK_LOOPS.md; also used by the transport bar) ----

export const TRACK_LOOP_MODE_OPTIONS: { value: TrackLoopMode; label: string }[] = [
  { value: "song", label: "Same as song" },
  { value: "bars", label: "Bars" },
  { value: "multiple", label: "Multiple" },
  { value: "free", label: "Free" },
];

/** LOOP_RATIOS as choices: "×¼", "×½", "×1" … "×16". */
export const RATIO_OPTIONS: Choice[] = LOOP_RATIOS.map((r) => ({
  value: String(r),
  label: r === 0.25 ? "×¼" : r === 0.5 ? "×½" : `×${r}`,
}));

export const OVERDUB_START_OPTIONS: { value: OverdubStart; label: string }[] = [
  { value: "loopStart", label: "Loop start" },
  { value: "nextBar", label: "Next bar" },
  { value: "immediate", label: "Now" },
];

export const LOOP_FIT_OPTIONS: { value: LoopFit; label: string }[] = [
  { value: "exact", label: "Exact" },
  { value: "nearestBeat", label: "Nearest" },
  { value: "roundDown", label: "Down" },
  { value: "roundUp", label: "Up" },
];

/** The loop settings a new track starts with, from the `looper.trackDefaults.*` settings. */
export function trackLoopDefaults(get: <K extends AppSettingId>(id: K) => AppSettings[K]): TrackLoop {
  const ratio = Number(get("looper.trackDefaults.ratio"));
  return {
    mode: get("looper.trackDefaults.mode"),
    bars: get("looper.trackDefaults.bars"),
    beats: get("looper.trackDefaults.beats"),
    ratio: (LOOP_RATIOS as readonly number[]).includes(ratio) ? ratio : DEFAULT_TRACK_LOOP.ratio,
    countInBars: get("looper.trackDefaults.countInBars"),
    overdubStart: get("looper.trackDefaults.overdubStart"),
    loopFit: get("looper.trackDefaults.loopFit"),
  };
}

export const sameTrackLoop = (a: TrackLoop, b: TrackLoop) =>
  a.mode === b.mode &&
  a.bars === b.bars &&
  a.beats === b.beats &&
  a.ratio === b.ratio &&
  a.countInBars === b.countInBars &&
  a.overdubStart === b.overdubStart &&
  a.loopFit === b.loopFit;

export const SETTINGS: SettingDef[] = [
  // ---- Pocket touch song sketcher ------------------------------------------
  {
    id: "keyboard.octave", source: "app", kind: "number", min: 1, max: 7, step: 1,
    label: "Pocket piano octave", description: "Lowest C on the one-octave Pocket piano. Recorded notes do not move when this changes.",
    category: "Pocket", tier: "daily", scope: "project",
  },
  {
    id: "keyboard.noteLabels", source: "app", kind: "bool",
    label: "Piano note labels", description: "Show note names on the Pocket piano. Accessible key names remain available when this is off.",
    category: "Pocket", tier: "preferences", scope: "app",
  },
  {
    id: "pocket.songBpm", source: "app", kind: "number", min: 40, max: 240, step: 1,
    label: "Pocket song tempo", description: "Established beat grid used to place Pocket notes and hits.",
    category: "Pocket", tier: "daily", scope: "project",
  },
  {
    id: "pocket.quantizeSubdivision", source: "app", kind: "choice",
    label: "Pocket beat grid", description: "Nearest rhythmic division used by Pocket timing correction.",
    category: "Pocket", tier: "daily", scope: "project",
    options: [{ value: "1/4", label: "Quarter" }, { value: "1/8", label: "Eighth" }, { value: "1/8T", label: "Triplet" }, { value: "1/16", label: "Sixteenth" }],
  },
  {
    id: "pocket.quantizeStrength", source: "app", kind: "number", min: 0, max: 1, step: 0.05,
    label: "Pocket tightness", description: "Blend notes toward the beat grid without replacing their original performance times.",
    category: "Pocket", tier: "daily", scope: "project",
  },
  // ---- Looper ---------------------------------------------------------------
  {
    id: "transport.overdubStart",
    source: "transport",
    key: "overdubStart",
    kind: "choice",
    label: "Overdub start",
    description:
      "When an overdub begins after you press Overdub. Loop start waits for the loop's 0 and counts down on the track; Next bar waits for the next bar line; Now starts at once (in Metronome mode, at the next bar).",
    category: "Looper",
    tier: "advanced",
    scope: "project",
    options: [
      { value: "loopStart", label: "Loop start" },
      { value: "nextBar", label: "Next bar" },
      { value: "immediate", label: "Now" },
    ],
  },
  // ---- New tracks (per-track loops, PER_TRACK_LOOPS.md) ---------------------
  {
    id: "looper.trackDefaults.mode",
    source: "app",
    kind: "choice",
    label: "New track loops",
    description:
      "How a new track loops. Same as song follows the song's loop; Bars uses its own number of bars on the song's grid; Multiple is a multiple of the first Multiple loop; Free is as long as its first take.",
    category: "New tracks",
    tier: "preferences",
    scope: "app",
    options: TRACK_LOOP_MODE_OPTIONS,
  },
  {
    id: "looper.trackDefaults.bars",
    source: "app",
    kind: "number",
    min: 0,
    max: 256,
    step: 1,
    label: "New track bars",
    description: "Loop length in whole bars for a new track in Bars mode (plus the extra beats below).",
    category: "New tracks",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "looper.trackDefaults.beats",
    source: "app",
    kind: "number",
    min: 0,
    max: 64,
    step: 1,
    label: "New track extra beats",
    description: "Beats added after the whole bars for a new track in Bars mode, for example 1 bar + 2 beats.",
    category: "New tracks",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "looper.trackDefaults.ratio",
    source: "app",
    kind: "choice",
    label: "New track multiple",
    description: "For a new track in Multiple mode: how many times the base loop it lasts (×¼ to ×16).",
    category: "New tracks",
    tier: "preferences",
    scope: "app",
    options: RATIO_OPTIONS,
  },
  {
    id: "looper.trackDefaults.countInBars",
    source: "app",
    kind: "number",
    min: 0,
    max: 8,
    step: 1,
    label: "New track count-in",
    description: "Bars of click before a new track starts recording from stopped (not used by Same as song tracks, which use the song's count-in).",
    category: "New tracks",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "looper.trackDefaults.overdubStart",
    source: "app",
    kind: "choice",
    label: "New track overdub start",
    description: "When an overdub on a new track begins: at its loop start, the next bar, or at once.",
    category: "New tracks",
    tier: "preferences",
    scope: "app",
    options: OVERDUB_START_OPTIONS,
  },
  {
    id: "looper.trackDefaults.loopFit",
    source: "app",
    kind: "choice",
    label: "New track fit",
    description: "How a new Free track's first take (or the first Multiple take) is fitted when you stop: exact, or to the nearest, lower or higher whole beat.",
    category: "New tracks",
    tier: "preferences",
    scope: "app",
    options: LOOP_FIT_OPTIONS,
  },
  // ---- Loop display ---------------------------------------------------------
  {
    id: "view.loopRingLayers",
    source: "app",
    kind: "bool",
    label: "Layer rings",
    description: "Show each loop layer's loudness as its own ring around the track circle.",
    category: "Loop display",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "view.loopRingTicks",
    source: "app",
    kind: "bool",
    label: "Beat and bar ticks",
    description: "Mark beats (short) and bars (long) around the track circle.",
    category: "Loop display",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "view.playheadEmphasis",
    source: "app",
    kind: "bool",
    label: "Playhead highlight",
    description: "Brighten and enlarge the part of each layer ring that is playing now.",
    category: "Loop display",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "view.timingReadout",
    source: "app",
    kind: "bool",
    label: "Timing readout",
    description: "After each take, show how far your hits landed from the beat.",
    category: "Loop display",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "view.livePitchPanel",
    source: "app",
    kind: "bool",
    label: "Live pitch panel",
    description:
      "Show the tuner and pitch curve beside the tracks in Studio. Pitch analysis only runs while something needs it (this panel, Practice Lab, Games, or pitch-reactive colors).",
    category: "Studio",
    tier: "daily",
    scope: "app",
  },
  // ---- Practice -------------------------------------------------------------
  {
    id: "practice.difficulty",
    source: "app",
    kind: "choice",
    label: "Difficulty",
    description:
      "Super Easy, Easy, Medium or Hard set how close pitch and timing must be. Super Easy accepts a note a sharp or flat away. Editing a tolerance under Tolerances shows the level the values match, or Custom; the Ignore key, tempo and octave switches never change it.",
    category: "Practice",
    tier: "daily",
    scope: "app",
    options: [
      { value: "superEasy", label: "Super Easy" },
      { value: "easy", label: "Easy" },
      { value: "medium", label: "Medium" },
      { value: "hard", label: "Hard" },
      { value: "custom", label: "Custom" },
    ],
  },
  {
    id: "nav.tabOpensTo", basic: true, source: "app", kind: "choice",
    label: "Tabs open to",
    description: "What a top tab shows when you switch back to it: the page you left, or its home page. Clicking the tab you are already on can always take you home (see the next setting).",
    category: "Navigation", tier: "preferences", scope: "app",
    options: [{ value: "resume", label: "Where I left off" }, { value: "hub", label: "Home page" }],
  },
  {
    id: "nav.letterShortcuts", source: "app", kind: "bool",
    label: "Letter shortcuts",
    description: "Single-letter page shortcuts (such as H to hear in Theory or / to search the wiki). Off leaves letters for typing and screen readers; Enter, numbers and ⌘ shortcuts always work. Theory and the wiki follow it unless set there.",
    category: "Navigation", tier: "preferences", scope: "app",
  },
  {
    id: "nav.retapTabGoesToHub", source: "app", kind: "bool",
    label: "Click a tab again to go home",
    description: "Clicking the tab you are already on returns to its home page.",
    category: "Navigation", tier: "preferences", scope: "app",
  },
  {
    id: "nav.escGoesBack", source: "app", kind: "bool",
    label: "Esc goes back",
    description: "Esc goes back one page when no panel, menu, editor, selection or full-screen view is open. ⌘[ always goes back.",
    category: "Navigation", tier: "preferences", scope: "app",
  },
  {
    id: "nav.showContinueCard", source: "app", kind: "bool",
    label: "Show Continue card",
    description: "Show a Continue card for your last activity (a tool or a game) at the top of the Practice home page.",
    category: "Navigation", tier: "preferences", scope: "app",
  },
  {
    id: "nav.practiceLiveWidgets", source: "app", kind: "bool",
    label: "Live tuner on every Practice page",
    description: "Also show the tuner, live chord and live pitch panels under Practice activities. They always have their own Tuner & pitch page.",
    category: "Navigation", tier: "preferences", scope: "app",
  },
  {
    id: "ui.density.make", source: "app", kind: "choice",
    label: "Density: Play and Produce",
    description: "Spacing and control size on the Play and Produce tabs.",
    category: "Appearance", tier: "preferences", scope: "app",
    options: [{ value: "compact", label: "Compact" }, { value: "comfortable", label: "Comfortable" }, { value: "large", label: "Large" }],
  },
  {
    id: "ui.density.train", source: "app", kind: "choice",
    label: "Density: Practice, Games and Library",
    description: "Spacing and control size on the Practice, Games and Library tabs.",
    category: "Appearance", tier: "preferences", scope: "app",
    options: [{ value: "compact", label: "Compact" }, { value: "comfortable", label: "Comfortable" }, { value: "large", label: "Large" }],
  },
  {
    id: "scores.bandGreat", source: "app", kind: "number", min: 50, max: 100, step: 1,
    label: "Score: great from",
    description: "Scores at or above this (out of 100) show as Great everywhere: practice attempts, sheet music measures and games.",
    category: "Practice", tier: "advanced", scope: "app",
  },
  {
    id: "scores.bandGood", source: "app", kind: "number", min: 30, max: 99, step: 1,
    label: "Score: good from",
    description: "Scores at or above this (and below Great) show as Good.",
    category: "Practice", tier: "advanced", scope: "app",
  },
  {
    id: "scores.bandFair", source: "app", kind: "number", min: 0, max: 98, step: 1,
    label: "Score: fair from",
    description: "Scores at or above this (and below Good) show as Fair; lower scores show as Work on it.",
    category: "Practice", tier: "advanced", scope: "app",
  },
  {
    id: "practice.stopStudioOnEnter",
    source: "app",
    kind: "bool",
    label: "Stop Studio in Practice",
    description: "Stop loop playback when you open Practice Lab.",
    category: "Practice",
    tier: "preferences",
    scope: "app",
  },

  {
    id: "practice.theory.clef",
    source: "app",
    kind: "choice",
    label: "Theory staff",
    description: "Use a grand staff by default, or focus generated questions on treble or bass clef.",
    category: "Theory trainer",
    tier: "daily",
    scope: "app",
    options: [
      { value: "grand", label: "Grand staff" },
      { value: "treble", label: "Treble" },
      { value: "bass", label: "Bass" },
    ],
  },
  {
    id: "practice.theory.rangeLowMidi",
    source: "app",
    kind: "number",
    min: 36,
    max: 60,
    step: 1,
    label: "Theory low note",
    description: "Lowest note used for grand-staff note-reading questions (MIDI note number).",
    category: "Theory trainer",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "practice.theory.rangeHighMidi",
    source: "app",
    kind: "number",
    min: 60,
    max: 84,
    step: 1,
    label: "Theory high note",
    description: "Highest note used for grand-staff note-reading questions (MIDI note number).",
    category: "Theory trainer",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "practice.theory.keyboardNoteColors",
    source: "app",
    kind: "bool",
    inherits: "keyboard.noteColors",
    label: "Color theory piano notes",
    description: "Use the saved global C–B note colors for selected, target, and played keys. Off uses the neutral accent color. On by default here; Shared follows the app-wide keyboard note colours.",
    category: "Theory trainer",
    tier: "daily",
    scope: "app",
  },
  {
    id: "practice.theory.listening",
    source: "app",
    kind: "bool",
    label: "Listen to my playing",
    description: "Let theory exercises follow notes played on a connected MIDI keyboard or heard through the microphone.",
    category: "Theory trainer",
    tier: "daily",
    scope: "app",
  },
  {
    id: "practice.theory.listenInput",
    source: "app",
    kind: "choice",
    label: "Theory listening input",
    description: "Use exact MIDI notes from a connected keyboard, or detected notes and chords from an acoustic instrument through the microphone.",
    category: "Theory trainer",
    tier: "daily",
    scope: "app",
    options: [
      { value: "midi", label: "MIDI keyboard" },
      { value: "microphone", label: "Microphone" },
    ],
  },
  {
    id: "practice.theory.micMinClarity",
    source: "app",
    kind: "number",
    min: 0.5,
    max: 0.99,
    step: 0.01,
    inherits: "pitch.minClarity",
    label: "Theory microphone clarity",
    description: "How clear a microphone pitch must be before Theory accepts it as an answer. Theory keeps its more permissive 0.7 gate by default; Shared follows Pitch clarity.",
    category: "Theory trainer",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "practice.theory.chordRoots", source: "app", kind: "multi", minSelected: 1,
    label: "Chord roots",
    description: "Root letters that may appear in chord and inversion exercises. Sharps and flats on these letters follow the Accidentals setting.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: ["C", "D", "E", "F", "G", "A", "B"].map((l) => ({ value: l, label: l })),
  },
  {
    id: "practice.theory.accidentals", source: "app", kind: "multi", minSelected: 1,
    label: "Accidentals",
    description: "Include naturals, sharps and/or flats. Naturals only gives the white-key chords (C, Dm, Em, F, G, Am, B°). Double sharps and flats are never used yet.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "natural", label: "Naturals" },
      { value: "sharp", label: "Sharps ♯" },
      { value: "flat", label: "Flats ♭" },
    ],
  },
  {
    id: "practice.theory.chordQualities", source: "app", kind: "multi", minSelected: 1,
    label: "Chord qualities",
    description: "Chord types that can appear as questions and answer choices.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    // Shared chord catalog (data/chords.json): stackable families only.
    options: CHORD_CATALOG.filter((d) => ["triad", "suspended", "sixth", "seventh"].includes(d.family)).map((d) => ({ value: d.id, label: d.name })),
  },
  {
    id: "practice.theory.inversions", source: "app", kind: "multi", minSelected: 1,
    label: "Inversions",
    description: "Which chord positions appear. Third inversion only applies to seventh chords.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "0", label: "Root" },
      { value: "1", label: "1st" },
      { value: "2", label: "2nd" },
      { value: "3", label: "3rd" },
    ],
  },
  {
    id: "practice.theory.chordPromptSurface", source: "app", kind: "choice",
    label: "Chord prompt",
    description: "Which panel shows the chord: the staff, its name, or the piano (or Sound, when enabled). The other panels are where you answer. The same toggle sits on the exercise.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "staff", label: "Staff" },
      { value: "name", label: "Name" },
      { value: "piano", label: "Piano" },
      { value: "sound", label: "Sound" },
    ],
  },
  {
    id: "practice.theory.chordAnswerSurfaces", source: "app", kind: "multi", minSelected: 1,
    label: "Chord answer panels",
    description: "Panels you answer in, besides the prompt. A question is solved when every enabled answer panel is right.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "staff", label: "Staff" },
      { value: "name", label: "Name" },
      { value: "piano", label: "Piano" },
      { value: "sound", label: "Sound" },
    ],
  },
  {
    id: "practice.scale.melodicDescent", source: "app", kind: "choice",
    label: "Melodic minor going down",
    description: "Classical: comes down as natural minor (6th and 7th lowered). Jazz: the same notes up and down. Used by Scales & arpeggios and Theory.",
    category: "Practice scales", tier: "preferences", scope: "app",
    options: [
      { value: "classical", label: "Classical (natural minor)" },
      { value: "jazz", label: "Jazz (same both ways)" },
    ],
  },
  {
    id: "library.seedPreinstalled", source: "app", kind: "bool",
    label: "Show bundled scores",
    description: "Put the sheet music that ships with VoiceLoop straight into your Library (no import). Each piece is added once; delete one and it stays deleted.",
    category: "Library", tier: "advanced", scope: "app",
  },
  {
    id: "library.rhythmPreviewBpm", source: "app", kind: "number", min: 40, max: 240, step: 1,
    label: "Beat preview tempo",
    description: "Tempo used when a Library rhythm has no tempo of its own.",
    category: "Library", tier: "preferences", scope: "app",
  },
  {
    id: "library.rhythmPreviewBars", source: "app", kind: "number", min: 1, max: 8, step: 1,
    label: "Beat preview bars",
    description: "How many bars a Library beat preview aims to play. Longer written patterns still play once through.",
    category: "Library", tier: "preferences", scope: "app",
  },
  {
    id: "library.highlight", source: "app", kind: "choice",
    label: "Featured Library item",
    description: "Choose a new featured item each launch, keep one deterministic item for the local day, or hide the feature.",
    category: "Library", tier: "preferences", scope: "app",
    options: [
      { value: "perDay", label: "Per day" },
      { value: "perLaunch", label: "Per launch" },
      { value: "off", label: "Off" },
    ],
  },
  {
    id: "library.wikiSection", source: "app", kind: "bool",
    label: "Theory wiki in the Library",
    description: "Show the Theory wiki section on the Library home (categories, the learning path) and wiki articles that match a Library search.",
    category: "Library", tier: "preferences", scope: "app",
  },
  {
    id: "wiki.defaultCategory", source: "app", kind: "choice",
    label: "Wiki opens on",
    description: "Which category the Theory wiki index shows when it opens without an article.",
    category: "Library", tier: "preferences", scope: "app",
    options: [
      { value: "all", label: "All categories" },
      { value: "pitch", label: "Pitch & notes" },
      { value: "intervals", label: "Intervals" },
      { value: "scales", label: "Scales & modes" },
      { value: "harmony", label: "Chords & harmony" },
      { value: "rhythm", label: "Rhythm & meter" },
      { value: "form", label: "Form" },
      { value: "expression", label: "Expression" },
    ],
  },
  {
    id: "wiki.audioExamples", source: "app", kind: "bool",
    label: "Wiki sound examples",
    description: "Show the play buttons (scales, chords, intervals, rhythms) in wiki articles. Off keeps articles silent and shorter.",
    category: "Library", tier: "preferences", scope: "app",
  },
  {
    id: "wiki.termLinkTarget", source: "app", kind: "choice",
    label: "Music terms open",
    description: "Clicking an underlined music term outside the wiki opens its wiki article in the side explanation panel (you stay on the page), or goes to the article in the Theory wiki.",
    category: "Practice", tier: "preferences", scope: "app",
    options: [
      { value: "panel", label: "In the side panel" },
      { value: "wiki", label: "In the wiki" },
    ],
  },
  {
    id: "wiki.focusPractice", source: "app", kind: "bool",
    label: "Practise links focus the tool",
    description: "A wiki “Practise this” link also narrows the tool to the article (e.g. Theory asks only that interval or that key's chords). Off opens the tool with your own settings.",
    category: "Library", tier: "preferences", scope: "app",
  },
  {
    id: "wiki.letterShortcuts", source: "app", kind: "bool", inherits: "nav.letterShortcuts",
    label: "Wiki letter shortcuts",
    description: "Single-key shortcuts in the Theory wiki: / search, [ ] back and forward, I index, P practise this, R related. Follows the app-wide letter shortcuts unless set here.",
    category: "Library", tier: "preferences", scope: "app",
  },
  {
    id: "audio.keepAlive", source: "app", kind: "bool",
    label: "Keep sound awake",
    description: "While the app is open, check every 20 s that the app's own sound (piano previews, drums) hasn't been paused by macOS, and resume it. No sound is played by the check.",
    category: "Audio input", tier: "advanced", scope: "app",
  },
  {
    id: "explain.display", source: "app", kind: "choice",
    label: "Explanations open",
    description: "Show explanations in a side panel (scrolls, resizes, goes full screen; the page moves over) or inline under the answer.",
    category: "Practice", tier: "daily", scope: "app",
    options: [
      { value: "side", label: "Side panel" },
      { value: "inline", label: "Inline" },
    ],
  },
  {
    id: "explain.termLinks", source: "app", kind: "bool",
    label: "Glossary links",
    description: "Underline music terms in explanations (inversion, enharmonic, tonic …): hover for a definition, click for more.",
    category: "Practice", tier: "preferences", scope: "app",
  },
  {
    id: "explain.width", source: "app", kind: "number", min: 280, max: 900, step: 20,
    label: "Explanation panel width",
    description: "Width of the side explanation panel in pixels. Drag its left edge to change it.",
    category: "Practice", tier: "preferences", scope: "app",
  },
  {
    id: "explain.mode", source: "app", kind: "choice",
    label: "Explanation style",
    description: "Which part of an explanation to show first: everything, the quick answer, step by step, the diagrams, a side-by-side comparison, or why the rule works. Remembered from the panel's tabs.",
    category: "Practice", tier: "preferences", scope: "app",
    options: [
      { value: "all", label: "All" },
      { value: "quick", label: "Quick" },
      { value: "steps", label: "Step by step" },
      { value: "visual", label: "Visual" },
      { value: "compare", label: "Compare" },
      { value: "listen", label: "Listen" },
      { value: "deep", label: "Why it works" },
    ],
  },
  {
    id: "practice.theory.solveWhen", source: "app", kind: "choice",
    label: "Answer in",
    description: "Any one answer panel solves the question (the others then show the answer), or every answer panel must be right.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "any", label: "Any panel" },
      { value: "all", label: "Every panel" },
    ],
  },
  {
    id: "practice.theory.letterShortcuts", source: "app", kind: "bool", inherits: "nav.letterShortcuts",
    label: "Letter shortcuts",
    description: "Single-key shortcuts in Theory: H or Space hear, S skip, W why, [ ] topic, O options. Enter, 1–9 and Backspace always work. Follows the app-wide letter shortcuts unless set here.",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.showAnswerName", source: "app", kind: "bool",
    label: "Name the answer by Next",
    description: "After a question is solved or revealed, show its name (chord, scale, interval or note) next to the Next button.",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.panelDoubleClick", source: "app", kind: "choice",
    label: "Double-click a panel",
    description: "What double-clicking an empty part of a Theory panel does: open that panel's settings, or switch it between half and full width.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "settings", label: "Panel settings" },
      { value: "width", label: "Half / full width" },
    ],
  },
  {
    id: "practice.theory.keyboard.labels", source: "app", kind: "choice", inherits: "keyboard.keyLabels",
    label: "Key names",
    description: "Note names printed on the Theory keyboard's keys. Off (the default here) keeps the keys blank, so the keyboard does not give answers away. Shared follows the app-wide key names.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "off", label: "Off" },
      { value: "c", label: "C only" },
      { value: "white", label: "White keys" },
      { value: "all", label: "All keys" },
    ],
  },
  {
    id: "practice.theory.keyboard.size", source: "app", kind: "choice",
    label: "Keyboard size",
    description: "Height of the Theory keyboard.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "small", label: "Small" },
      { value: "medium", label: "Medium" },
      { value: "large", label: "Large" },
    ],
  },
  {
    id: "practice.theory.keyboard.contrast", source: "app", kind: "choice",
    label: "Keyboard contrast",
    description: "High draws darker key outlines and bolder names.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "normal", label: "Normal" },
      { value: "high", label: "High" },
    ],
  },
  {
    id: "practice.theory.staff.size", source: "app", kind: "choice",
    label: "Staff size",
    description: "How large the Theory staff is drawn.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "small", label: "Small" },
      { value: "medium", label: "Medium" },
      { value: "large", label: "Large" },
    ],
  },
  {
    id: "practice.theory.staff.contrast", source: "app", kind: "choice",
    label: "Staff contrast",
    description: "High draws staff lines and ledger lines as dark as the notes.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "normal", label: "Normal" },
      { value: "high", label: "High" },
    ],
  },
  {
    id: "practice.theory.staff.noteColors", source: "app", kind: "bool", inherits: "notation.colorNotes",
    label: "Colour staff notes",
    description: "Colour each note head with its note colour (the same colours as the keyboard and pitch views). Follows Colored staff notes unless set here.",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.staff.noteNames", source: "app", kind: "bool",
    label: "Name staff notes",
    description: "Print each note's name under it once the question is answered (never before, so it doesn't give the answer away).",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.name.size", source: "app", kind: "choice",
    label: "Name size",
    description: "Text size of the Name panel and its answer buttons.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "small", label: "Small" },
      { value: "medium", label: "Medium" },
      { value: "large", label: "Large" },
    ],
  },
  {
    id: "practice.theory.name.detail", source: "app", kind: "bool",
    label: "Full name line",
    description: "Under the short name, also show the full description (e.g. “C major, 1st inversion”).",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.soundPanel", source: "app", kind: "bool",
    label: "Sound panel",
    description: "Add Sound to every Theory exercise: as the prompt (hear it, then answer) or as an answer (sing or play it to the microphone). Microphone answers check pitch, not spelling.",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.explainOnMistake", source: "app", kind: "choice",
    label: "Explanations",
    description: "After a wrong answer: open the explanation automatically, offer a “Why?” button, or show only the short feedback. The Learn section under each question is always available.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "auto", label: "Open automatically" },
      { value: "button", label: "Why? button" },
      { value: "off", label: "Off" },
    ],
  },
  {
    id: "practice.theory.keyPreviewMs", source: "app", kind: "number", min: 200, max: 2000, step: 100,
    label: "Key sound length",
    description: "How long a key sounds when you press it on the Theory piano (ms).",
    category: "Theory trainer", tier: "advanced", scope: "app",
  },
  {
    id: "practice.theory.melodicStepMs", source: "app", kind: "number", min: 200, max: 1200, step: 50,
    label: "Note spacing (one at a time)",
    description: "Time between notes when an interval, scale or arpeggio plays one note at a time (ms), in the Theory page and its explanations. Slower helps hearing each note.",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.keyboard.lowMidi", source: "app", kind: "number", min: 21, max: 60, step: 1,
    label: "Piano lowest key",
    description: "Lowest key the Theory piano always shows (MIDI number; 41 = F2). It widens further when a question needs it.",
    category: "Theory trainer", tier: "advanced", scope: "app",
  },
  {
    id: "practice.theory.keyboard.highMidi", source: "app", kind: "number", min: 60, max: 108, step: 1,
    label: "Piano highest key",
    description: "Highest key the Theory piano always shows (MIDI number; 81 = A5). It widens further when a question needs it.",
    category: "Theory trainer", tier: "advanced", scope: "app",
  },
  {
    id: "practice.theory.autoNextMs", source: "app", kind: "number", min: 0, max: 5000, step: 250,
    label: "Auto-advance",
    description: "Move to the next question this long after solving one (ms). 0 waits for Enter or Next.",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.notes.names", source: "app", kind: "multi", minSelected: 1,
    label: "Notes: note names",
    description: "Exactly which written note names can appear, including rare spellings like E♯ and C♭.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: ["C", "C#", "Cb", "D", "D#", "Db", "E", "E#", "Eb", "F", "F#", "Fb", "G", "G#", "Gb", "A", "A#", "Ab", "B", "B#", "Bb"].map((n) => ({ value: n, label: n.replace("#", "♯").replace("b", "♭") })),
  },
  {
    id: "practice.theory.notes.maxLedger", source: "app", kind: "number", min: 0, max: 5, step: 1,
    label: "Notes: ledger lines",
    description: "Most ledger lines a note may need above or below its staff.",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.notes.pianoOctave", source: "app", kind: "choice",
    label: "Notes: piano octave",
    description: "Piano answers must be in the written octave, or any octave counts. Sound answers always accept any octave.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "exact", label: "Written octave" },
      { value: "any", label: "Any octave" },
    ],
  },
  {
    id: "practice.theory.notes.prompt", source: "app", kind: "choice",
    label: "Notes: prompt panel",
    description: "Which panel shows the note — the others are where you answer. The same toggle sits on the exercise.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "staff", label: "Staff" },
      { value: "name", label: "Name" },
      { value: "piano", label: "Piano" },
      { value: "sound", label: "Sound" },
    ],
  },
  {
    id: "practice.theory.notes.answers", source: "app", kind: "multi", minSelected: 1,
    label: "Notes: answer panels",
    description: "Panels you answer in (the prompt panel is skipped). A question is solved when every one is right.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "staff", label: "Staff" },
      { value: "name", label: "Name" },
      { value: "piano", label: "Piano" },
      { value: "sound", label: "Sound" },
    ],
  },
  {
    id: "practice.theory.intervals.set", source: "app", kind: "multi", minSelected: 1,
    label: "Intervals: which intervals",
    description: "Intervals that can be asked. Augmented and diminished ones teach spelling (A4 vs d5 are the same keys).",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: ["P1", "m2", "M2", "A2", "m3", "M3", "d4", "P4", "A4", "d5", "P5", "A5", "m6", "M6", "d7", "m7", "M7", "P8"].map((v) => ({ value: v, label: v })),
  },
  {
    id: "practice.theory.intervals.directions", source: "app", kind: "multi", minSelected: 1,
    label: "Intervals: direction",
    description: "Melodic up, melodic down, or both notes together (harmonic).",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "up", label: "Up" },
      { value: "down", label: "Down" },
      { value: "together", label: "Together" },
    ],
  },
  {
    id: "practice.theory.intervals.roots", source: "app", kind: "multi", minSelected: 1,
    label: "Intervals: starting notes",
    description: "Written names the lower note may have.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: ["C", "C#", "Cb", "D", "D#", "Db", "E", "E#", "Eb", "F", "F#", "Fb", "G", "G#", "Gb", "A", "A#", "Ab", "B", "B#", "Bb"].map((n) => ({ value: n, label: n.replace("#", "♯").replace("b", "♭") })),
  },
  {
    id: "practice.theory.intervals.prompt", source: "app", kind: "choice",
    label: "Intervals: prompt panel",
    description: "Which panel shows the interval — the others are where you answer. The same toggle sits on the exercise.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "staff", label: "Staff" },
      { value: "name", label: "Name" },
      { value: "piano", label: "Piano" },
      { value: "sound", label: "Sound" },
    ],
  },
  {
    id: "practice.theory.intervals.answers", source: "app", kind: "multi", minSelected: 1,
    label: "Intervals: answer panels",
    description: "Panels you answer in (the prompt panel is skipped). A question is solved when every one is right.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "staff", label: "Staff" },
      { value: "name", label: "Name" },
      { value: "piano", label: "Piano" },
      { value: "sound", label: "Sound" },
    ],
  },
  {
    id: "practice.theory.scales.kinds", source: "app", kind: "multi", minSelected: 1,
    label: "Scales: scale types",
    description: "Scale types that can be asked.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      ["major", "Major"], ["naturalMinor", "Natural minor"], ["harmonicMinor", "Harmonic minor"], ["melodicMinor", "Melodic minor"],
      ["dorian", "Dorian"], ["phrygian", "Phrygian"], ["lydian", "Lydian"], ["mixolydian", "Mixolydian"], ["locrian", "Locrian"],
      ["majorPentatonic", "Major pentatonic"], ["minorPentatonic", "Minor pentatonic"], ["blues", "Blues"], ["chromatic", "Chromatic"],
    ].map(([value, label]) => ({ value, label })),
  },
  {
    id: "practice.theory.scales.tonics", source: "app", kind: "multi", minSelected: 1,
    label: "Scales: starting notes",
    description: "Written names the tonic may have.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: ["C", "C#", "Cb", "D", "D#", "Db", "E", "E#", "Eb", "F", "F#", "Fb", "G", "G#", "Gb", "A", "A#", "Ab", "B", "B#", "Bb"].map((n) => ({ value: n, label: n.replace("#", "♯").replace("b", "♭") })),
  },
  {
    id: "practice.theory.scales.maxAccidentals", source: "app", kind: "number", min: 0, max: 7, step: 1,
    label: "Scales: most accidentals",
    description: "Leave out scales that need more sharps or flats than this.",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.scales.direction", source: "app", kind: "choice",
    label: "Scales: direction",
    description: "Write and play the scale ascending, descending, or up and back down.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "up", label: "Up" },
      { value: "down", label: "Down" },
      { value: "upDown", label: "Up and down" },
    ],
  },
  {
    id: "practice.theory.scales.prompt", source: "app", kind: "choice",
    label: "Scales: prompt panel",
    description: "Which panel shows the scale — the others are where you answer. The same toggle sits on the exercise.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "staff", label: "Staff" },
      { value: "name", label: "Name" },
      { value: "piano", label: "Piano" },
      { value: "sound", label: "Sound" },
    ],
  },
  {
    id: "practice.theory.scales.answers", source: "app", kind: "multi", minSelected: 1,
    label: "Scales: answer panels",
    description: "Panels you answer in (the prompt panel is skipped). A question is solved when every one is right.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "staff", label: "Staff" },
      { value: "name", label: "Name" },
      { value: "piano", label: "Piano" },
      { value: "sound", label: "Sound" },
    ],
  },
  {
    id: "practice.theory.doubleAccidentals", source: "app", kind: "bool",
    label: "Double sharps and flats",
    description: "Allow chords whose notes need a double sharp or flat, such as D♯ major (D♯–F𝄪–A♯) or E♭ diminished 7th (E♭–G♭–B𝄫–D𝄫).",
    category: "Theory trainer", tier: "advanced", scope: "app",
  },
  {
    id: "practice.theory.chordSource", source: "app", kind: "choice",
    label: "Chords from",
    description: "Mix: random chords from your chord settings. Key: the chords of one key with Roman numerals. A song or a Library chord can also be opened from the Library.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "mix", label: "Settings mix" },
      { value: "key", label: "A key" },
    ],
  },
  {
    id: "practice.theory.chordKeyTonic", source: "app", kind: "choice",
    label: "Key",
    description: "Tonic of the key used when chords come from a key.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: ["C", "G", "D", "A", "E", "B", "F#", "C#", "G#", "D#", "A#", "F", "Bb", "Eb", "Ab", "Db", "Gb", "Cb"].map((t) => ({ value: t, label: t.replace("#", "♯").replace("b", "♭") })),
  },
  {
    id: "practice.theory.chordKeyMode", source: "app", kind: "choice",
    label: "Key mode",
    description: "Major or minor key.",
    category: "Theory trainer", tier: "daily", scope: "app",
    options: [
      { value: "major", label: "Major" },
      { value: "minor", label: "Minor" },
    ],
  },
  {
    id: "practice.theory.chordKeySevenths", source: "app", kind: "bool",
    label: "Key chords as sevenths",
    description: "Use the key's seventh chords (Imaj7, ii7, V7 …) instead of triads.",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.minorKeyChords", source: "app", kind: "choice",
    label: "Minor-key chords",
    description: "Harmonic: V and vii° use the raised leading note (i ii° III iv V VI vii°), as most textbooks teach. Natural: every chord comes from the natural minor scale (v and VII).",
    category: "Theory trainer", tier: "advanced", scope: "app",
    options: [
      { value: "harmonic", label: "Harmonic (V, vii°)" },
      { value: "natural", label: "Natural (v, VII)" },
    ],
  },
  {
    id: "practice.theory.chordSetOrder", source: "app", kind: "choice",
    label: "Chord set order",
    description: "Practise a key's, song's or Library chord's set in order, or shuffled.",
    category: "Theory trainer", tier: "preferences", scope: "app",
    options: [
      { value: "inOrder", label: "In order" },
      { value: "shuffle", label: "Shuffled" },
    ],
  },

  {
    id: "practice.theory.rareRoots", source: "app", kind: "bool",
    label: "Unusual chord roots",
    description: "Allow E♯, B♯, F♭ and C♭ as chord roots.",
    category: "Theory trainer", tier: "advanced", scope: "app",
  },
  {
    id: "practice.theory.choiceCount", source: "app", kind: "number", min: 2, max: 8, step: 1,
    label: "Answer choices",
    description: "How many answers to show in multiple-choice chord questions. Wrong answers are close confusions: another inversion, a similar quality, a nearby root.",
    category: "Theory trainer", tier: "preferences", scope: "app",
  },
  {
    id: "practice.theory.enharmonicAnswers", source: "app", kind: "choice",
    label: "Enharmonic answers",
    description: "Contextual: naming exercises need the written spelling (D♭ is not C♯), while piano answers only need the right keys. Strict: also offer same-keys spellings as wrong choices. Accept: a same-keys spelling counts as correct.",
    category: "Theory trainer", tier: "advanced", scope: "app",
    options: [
      { value: "contextual", label: "Contextual" },
      { value: "strict", label: "Strict" },
      { value: "accept", label: "Accept" },
    ],
  },
  {
    id: "practice.theory.chordVoicingMatch", source: "app", kind: "choice",
    label: "Staff chord matching",
    description: "When playing a chord read from the staff: Exact needs the written octaves; Inversion accepts any octave or spacing with the right bass note.",
    category: "Theory trainer", tier: "advanced", scope: "app",
    options: [
      { value: "exact", label: "Exact keys" },
      { value: "inversion", label: "Right inversion" },
    ],
  },
  // ---- Practice scales -----------------------------------------------------
  {
    id: "practice.scale.octave",
    source: "app",
    kind: "number",
    min: 2,
    max: 6,
    step: 1,
    label: "Scale octave",
    description: "Which octave scale exercises start in. 4 starts on middle C's octave.",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "practice.scale.direction",
    source: "app",
    kind: "choice",
    label: "Scale direction",
    description: "Sing scale exercises up only, or up and back down.",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "upDown", label: "Up and down" },
      { value: "up", label: "Up only" },
    ],
  },
  {
    id: "practice.scale.noteBeats",
    source: "app",
    kind: "number",
    min: 0.5,
    max: 4,
    step: 0.5,
    label: "Scale note length",
    description: "How long each scale note lasts, in beats (1 = quarter notes).",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "practice.scale.defaultBpm",
    source: "app",
    kind: "number",
    min: 40,
    max: 240,
    step: 1,
    label: "Scale tempo without looper",
    description: "Tempo for scale exercises when there is no looper tempo to use (audio output off).",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "practice.scale.noteGate",
    source: "app",
    kind: "number",
    min: 0.5,
    max: 1,
    step: 0.05,
    label: "Scale note gate",
    description: "How much of each note's beat the exercise holds the note; the rest is a short breath.",
    category: "Practice scales",
    tier: "internal",
    scope: "app",
  },
  {
    id: "notation.view",
    source: "app",
    kind: "choice",
    label: "Note display",
    description: "Show the reference, your live attempt and the results as a piano roll, on a staff (clef mode; while you sing, the note to sing now is highlighted), or both.",
    category: "Practice",
    tier: "daily",
    scope: "app",
    options: [
      { value: "pianoRoll", label: "Piano roll" },
      { value: "staff", label: "Staff" },
      { value: "both", label: "Both" },
    ],
  },
  {
    id: "notation.gridSubdivision",
    source: "app",
    kind: "number",
    min: 1,
    max: 8,
    step: 1,
    label: "Notation grid",
    description:
      "How finely sung timing is rounded for the staff: steps per beat. 4 rounds to sixteenth notes in 4/4; 2 to eighths (cleaner but less exact).",
    category: "Practice",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "notation.meter",
    source: "app",
    kind: "choice",
    label: "Time signature",
    description:
      "Time signature for the staff. Automatic uses the take's beat grid when it has one; otherwise it guesses 4/4, 3/4 or 6/8 from where the long notes fall.",
    category: "Practice",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "auto", label: "Automatic" },
      { value: "4/4", label: "4/4" },
      { value: "3/4", label: "3/4" },
      { value: "6/8", label: "6/8" },
      { value: "2/4", label: "2/4" },
    ],
  },
  {
    id: "notation.keySignature",
    source: "app",
    kind: "choice",
    label: "Key signature",
    description: "Key signature for the staff. Automatic estimates the key from the notes and spells sharps or flats to match.",
    category: "Practice",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "auto", label: "Automatic" },
      { value: "-6", label: "6♭ (G♭ / E♭m)" },
      { value: "-5", label: "5♭ (D♭ / B♭m)" },
      { value: "-4", label: "4♭ (A♭ / Fm)" },
      { value: "-3", label: "3♭ (E♭ / Cm)" },
      { value: "-2", label: "2♭ (B♭ / Gm)" },
      { value: "-1", label: "1♭ (F / Dm)" },
      { value: "0", label: "None (C / Am)" },
      { value: "1", label: "1♯ (G / Em)" },
      { value: "2", label: "2♯ (D / Bm)" },
      { value: "3", label: "3♯ (A / F♯m)" },
      { value: "4", label: "4♯ (E / C♯m)" },
      { value: "5", label: "5♯ (B / G♯m)" },
      { value: "6", label: "6♯ (F♯ / D♯m)" },
    ],
  },
  {
    id: "notation.clef",
    source: "app",
    kind: "choice",
    label: "Clef",
    description:
      "Clef for the staff. Automatic picks the one that needs the fewest ledger lines; tenor-range voices get the treble clef with an 8 below (sounds an octave lower).",
    category: "Practice",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "auto", label: "Automatic" },
      { value: "treble", label: "Treble" },
      { value: "treble8", label: "Treble, octave lower" },
      { value: "bass", label: "Bass" },
    ],
  },
  {
    id: "notation.colorNotes",
    source: "app",
    kind: "bool",
    label: "Colored staff notes",
    description: "Color notes on the staff with the note colors, shaded by accuracy. Off shows plain black-and-white notation. Theory's staff follows it unless set there.",
    category: "Practice",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "notation.minNote",
    source: "app",
    kind: "choice",
    label: "Shortest staff note",
    description:
      "Sung notes shorter than this are treated as pitch wobble and merged into the note next to them, so the staff isn't cluttered with tiny notes.",
    category: "Practice",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "off", label: "Keep all" },
      { value: "32", label: "32nd" },
      { value: "16", label: "16th" },
      { value: "8", label: "Eighth" },
    ],
  },
  {
    id: "notation.minRest",
    source: "app",
    kind: "choice",
    label: "Shortest staff rest",
    description: "Gaps between sung notes shorter than this (breaths, gaps between syllables) are held over by the earlier note instead of showing as rests.",
    category: "Practice",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "off", label: "Show all" },
      { value: "16", label: "16th" },
      { value: "8", label: "Eighth" },
      { value: "q", label: "Quarter" },
    ],
  },
  {
    id: "notation.scale",
    source: "app",
    kind: "number",
    min: 0.8,
    max: 2,
    step: 0.05,
    label: "Staff size",
    description: "How large staff notation is drawn.",
    category: "Practice",
    tier: "advanced",
    scope: "app",
  },
  // ---- Voice ---------------------------------------------------------------
  {
    id: "voice.rangeLowMidi",
    source: "app",
    kind: "number",
    min: 21,
    max: 107,
    step: 1,
    label: "Lowest note",
    description: "The lowest note you can sing comfortably (MIDI number; 48 = C3). Set it with the Range Finder in Games.",
    category: "Voice",
    tier: "internal",
    scope: "app",
  },
  {
    id: "voice.rangeHighMidi",
    source: "app",
    kind: "number",
    min: 22,
    max: 108,
    step: 1,
    label: "Highest note",
    description: "The highest note you can sing comfortably (MIDI number; 72 = C5). Set it with the Range Finder in Games.",
    category: "Voice",
    tier: "internal",
    scope: "app",
  },
  {
    id: "voice.rangeFinder.minClarity",
    source: "app",
    kind: "number",
    min: 0.5,
    max: 0.99,
    step: 0.01,
    inherits: "pitch.minClarity",
    label: "Range Finder clarity",
    description: "How clear your voice must be before the Range Finder counts a note (0–1; 1 is a pure tone, breathy or noisy sound scores lower). Set stricter here (0.85; the shared clarity is 0.8) so range extremes are real notes.",
    category: "Voice",
    tier: "internal",
    scope: "app",
  },
  {
    id: "voice.rangeFinder.wobbleLimitCents",
    source: "app",
    kind: "number",
    min: 5,
    max: 80,
    step: 5,
    inherits: "session.hold.wobbleLimitCents",
    label: "Range Finder wobble limit",
    description: "How much tracker wobble (cents standard deviation) is allowed while the Range Finder counts a held note. Tighter here (30¢; the shared value is 35¢) so a captured extreme is a held note, not a slide.",
    category: "Voice",
    tier: "internal",
    scope: "app",
  },
  {
    id: "voice.rangeFinder.holdMs",
    source: "app",
    kind: "number",
    min: 300,
    max: 3000,
    step: 100,
    inherits: "session.hold.holdMs",
    label: "Range Finder hold time",
    description: "How long, in ms, you must hold a note for the Range Finder to capture it. Longer here (800 ms; the shared hold is 600 ms) for the same reason.",
    category: "Voice",
    tier: "internal",
    scope: "app",
  },
  // ---- Games ---------------------------------------------------------------
  {
    id: "games.difficulty",
    source: "app",
    kind: "choice",
    label: "Game difficulty",
    description:
      "Super Easy, Easy, Medium or Hard, the same levels as Practice but chosen separately and with values made for live steering: pipe openings of ±100, ±60, ±40 or ±25 cents, with no timing window. Harder levels also widen the pipes (a longer hold) and, for courses, play faster.",
    category: "Games",
    tier: "daily",
    scope: "app",
    options: [
      { value: "superEasy", label: "Super Easy" },
      { value: "easy", label: "Easy" },
      { value: "medium", label: "Medium" },
      { value: "hard", label: "Hard" },
    ],
  },
  {
    id: "games.range",
    source: "app",
    kind: "choice",
    label: "Game range",
    description: "Which notes span the play field: your range from the Range Finder, or a custom range.",
    category: "Games",
    tier: "daily",
    scope: "app",
    options: [
      { value: "myRange", label: "My range" },
      { value: "custom", label: "Custom" },
    ],
  },
  {
    id: "games.rangeLowMidi",
    source: "app",
    kind: "number",
    min: 21,
    max: 107,
    step: 1,
    label: "Custom low note",
    description: "Bottom of the play field when Game range is Custom (MIDI number).",
    category: "Games",
    tier: "internal",
    scope: "app",
  },
  {
    id: "games.rangeHighMidi",
    source: "app",
    kind: "number",
    min: 22,
    max: 108,
    step: 1,
    label: "Custom high note",
    description: "Top of the play field when Game range is Custom (MIDI number).",
    category: "Games",
    tier: "internal",
    scope: "app",
  },
  {
    id: "games.speed",
    source: "app",
    kind: "choice",
    label: "Scroll speed",
    description: "How fast gates approach. Course rhythm follows the written BPM and speed factor.",
    category: "Games",
    tier: "daily",
    scope: "app",
    options: [
      { value: "slow", label: "Slow" },
      { value: "normal", label: "Normal" },
      { value: "fast", label: "Fast" },
    ],
  },
  {
    id: "games.courseId",
    source: "app",
    kind: "choice",
    label: "Glider course",
    description: "Free flight generates targets forever. A scale, melody, or saved Practice reference gives the round an exact note order and finish line.",
    category: "Games",
    tier: "daily",
    scope: "app",
    options: [
      { value: "free", label: "Free flight" },
      { value: "scale:0:major", label: "C major" },
      { value: "melody:twinkle", label: "Twinkle, Twinkle" },
    ],
  },
  {
    id: "games.courseSpeedFactor",
    source: "app",
    kind: "number",
    min: 0.05,
    max: 12,
    step: 0.01,
    editable: true,
    label: "Course speed factor",
    description: "Multiplies the course's written tempo: the pipes come faster or slower while keeping the melody's rhythmic spacing. Type any factor from 0.05× to 12×; 1× follows the written BPM and 0.5× is half speed.",
    category: "Games",
    tier: "daily",
    scope: "app",
  },
  {
    id: "games.pipeDistanceSemitones",
    source: "app",
    kind: "number",
    min: 1,
    max: 24,
    step: 1,
    label: "Maximum pitch jump",
    description: "In Varied free flight, targets can jump by any interval up to this many semitones. Fixed jumps use the nearest exact interval.",
    category: "Games",
    tier: "daily",
    scope: "app",
  },
  {
    id: "games.freeTargetMode",
    source: "app",
    kind: "choice",
    label: "Free-flight pattern",
    description: "Varied mixes small and large jumps without repeating one back-and-forth interval. Fixed keeps the old exact-jump pattern.",
    category: "Games",
    tier: "daily",
    scope: "app",
    options: [
      { value: "varied", label: "Varied" },
      { value: "fixed", label: "Fixed jumps" },
    ],
  },
  {
    id: "games.freeNotePitchClasses",
    source: "app",
    kind: "pitchClasses",
    minSelected: 2,
    label: "Free-flight notes",
    description: "Choose which note names may appear in generated free flight. Authored scales and songs keep their written notes.",
    category: "Games",
    tier: "daily",
    scope: "app",
  },
  {
    id: "games.coursePacing",
    source: "app",
    kind: "choice",
    label: "Song pacing",
    description: "Difficulty pacing spaces song notes out: Super Easy is 16× slower, Easy 8×, Medium 2×, and Hard follows written tempo. Written tempo ignores difficulty.",
    category: "Games",
    tier: "daily",
    scope: "app",
    options: [
      { value: "difficulty", label: "By difficulty" },
      { value: "written", label: "Written tempo" },
    ],
  },
  {
    id: "games.restEveryNotes",
    source: "app",
    kind: "number",
    min: 0,
    max: 12,
    step: 1,
    label: "Breath every notes",
    description: "Insert a visible, non-scoring rest after this many sung notes. Set to 0 for no automatic breath rests.",
    category: "Games",
    tier: "daily",
    scope: "app",
  },
  {
    id: "games.restBeats",
    source: "app",
    kind: "number",
    min: 0.5,
    max: 4,
    step: 0.5,
    label: "Breath length",
    description: "Length of each automatic breath rest in beats.",
    category: "Games",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "games.pitchSmoothingMs",
    source: "app",
    kind: "number",
    min: 0,
    max: 500,
    step: 10,
    label: "Glider smoothing",
    description: "How quickly the glider follows a clear sung pitch, in ms. The low default is intentionally fast; higher values feel calmer but respond later.",
    category: "Games",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "games.voiceStartHoldMs",
    source: "app",
    kind: "number",
    min: 100,
    max: 250,
    step: 25,
    inherits: "session.hold.holdMs",
    label: "Hands-free start hold",
    description: "How long to sing the randomized start note before a game begins, in ms. Much shorter here (250 ms; the shared hold is 600 ms) so a game starts quickly.",
    category: "Games",
    tier: "internal",
    scope: "app",
  },
  {
    id: "games.voiceStartToleranceCents",
    source: "app",
    kind: "number",
    min: 10,
    max: 50,
    step: 5,
    label: "Hands-free start tolerance",
    description: "How close the sung pitch must remain to the randomized start note.",
    category: "Games",
    tier: "internal",
    scope: "app",
  },
  {
    id: "games.viewportSemitones",
    source: "app",
    kind: "number",
    min: 5,
    max: 36,
    step: 1,
    label: "Pitch viewport",
    description: "How many semitones fill the Pitch Glider view. The camera follows the next pipe while keeping your full selected range eligible.",
    category: "Games",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "games.gravity",
    source: "app",
    kind: "number",
    min: 0,
    max: 1,
    step: 0.05,
    label: "Glider sink rate",
    description: "How fast the glider visibly sinks while you're not singing a clear note (play-field heights per second).",
    category: "Games",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "games.minClarity",
    source: "app",
    kind: "number",
    min: 0.5,
    max: 0.99,
    step: 0.01,
    inherits: "pitch.minClarity",
    label: "Glider clarity",
    description: "How clear your voice must be for the glider to follow it. Follows the shared pitch clarity unless set here.",
    category: "Games",
    tier: "internal",
    scope: "app",
  },
  {
    id: "pitchCatcher.choiceCount",
    source: "app",
    kind: "number",
    min: 2,
    max: 4,
    step: 1,
    label: "Note choices",
    description: "Choose between two, three, or four notes in each Pitch Catcher round.",
    category: "Pitch Catcher",
    tier: "daily",
    scope: "app",
  },
  {
    id: "pitchCatcher.autoAdvance",
    source: "app",
    kind: "bool",
    inherits: "games.adaptChallenge",
    label: "Automatically get harder",
    description: "Add another note choice after a streak of correct catches, up to four choices. Follows the shared Adapt challenge setting unless set here.",
    category: "Pitch Catcher",
    tier: "daily",
    scope: "app",
  },
  {
    id: "pitchCatcher.advanceStreak",
    source: "app",
    kind: "number",
    min: 1,
    max: 10,
    step: 1,
    label: "Catches to advance",
    description: "Consecutive correct catches required before Pitch Catcher adds another choice.",
    category: "Pitch Catcher",
    tier: "internal",
    scope: "app",
  },
  {
    id: "pitchCatcher.fallSeconds",
    source: "app",
    kind: "number",
    min: 2,
    max: 20,
    step: 0.5,
    label: "Fall time",
    description: "Seconds the colored notes take to reach the catch line. They wait there rather than failing the round.",
    category: "Pitch Catcher",
    tier: "daily",
    scope: "app",
  },
  {
    id: "pitchCatcher.notePitchClasses",
    source: "app",
    kind: "pitchClasses",
    minSelected: 2,
    label: "Notes to include",
    description: "Choose which colored note names may be heard or fall. Keep at least two selected.",
    category: "Pitch Catcher",
    tier: "daily",
    scope: "app",
  },
  {
    id: "pitchCatcher.octaves",
    source: "app",
    kind: "choice",
    label: "Octaves",
    description: "Keep each round inside one octave or allow choices from different octaves across your saved voice range.",
    category: "Pitch Catcher",
    tier: "daily",
    scope: "app",
    options: [
      { value: "single", label: "One octave per round" },
      { value: "range", label: "Different octaves" },
    ],
  },
  // ---- Reading games ------------------------------------------------------
  {
    id: "reading.clef", source: "app", kind: "choice", label: "Clef",
    description: "Choose treble, bass, or let the reading games use both clefs (bass below middle C, treble at and above it).",
    category: "Reading games", tier: "daily", scope: "app",
    options: [{ value: "treble", label: "Treble" }, { value: "bass", label: "Bass" }, { value: "both", label: "Both" }],
  },
  {
    id: "reading.accidentals", source: "app", kind: "choice", label: "Accidentals",
    description: "Natural notes only, sharps, flats, or a mixture of sharp and flat spellings for black-key pitches.",
    category: "Reading games", tier: "daily", scope: "app",
    options: [{ value: "none", label: "Naturals only" }, { value: "sharps", label: "Sharps" }, { value: "flats", label: "Flats" }, { value: "mixed", label: "Mixed" }],
  },
  {
    id: "reading.rangeLowMidi", source: "app", kind: "number", min: 21, max: 107, step: 1,
    label: "Reading low note", description: "Lowest written note in Rapid Fire and Wave (MIDI number; 48 = C3).",
    category: "Reading games", tier: "daily", scope: "app",
  },
  {
    id: "reading.rangeHighMidi", source: "app", kind: "number", min: 22, max: 108, step: 1,
    label: "Reading high note", description: "Highest written note in Rapid Fire and Wave (MIDI number; 84 = C6).",
    category: "Reading games", tier: "daily", scope: "app",
  },
  {
    id: "reading.inputMode", source: "app", kind: "choice", label: "Answer input",
    description: "Answer with letter keys and buttons, a MIDI keyboard, or the microphone's nearest clear note.",
    category: "Reading games", tier: "daily", scope: "app",
    options: [{ value: "letters", label: "Letters" }, { value: "midi", label: "MIDI" }, { value: "microphone", label: "Microphone" }],
  },
  {
    id: "reading.exactOctave", source: "app", kind: "bool", label: "Require exact octave",
    description: "For MIDI or microphone answers, require the written octave instead of accepting the right pitch class in any octave.",
    category: "Reading games", tier: "daily", scope: "app",
  },
  {
    id: "reading.sessionNotes", source: "app", kind: "number", min: 5, max: 100, step: 5,
    label: "Wait session notes", description: "Number of notes in a Rapid Fire Wait session.",
    category: "Reading games", tier: "daily", scope: "app",
  },
  {
    id: "reading.lives", source: "app", kind: "number", min: 0, max: 3, step: 1,
    label: "Lives", description: "Misses allowed in Rapid Fire Hardcore and Wave. Zero makes the first miss end the run.",
    category: "Reading games", tier: "daily", scope: "app",
  },
  {
    id: "reading.feedbackMs", source: "app", kind: "number", min: 200, max: 2000, step: 100,
    label: "Answer reveal", description: "How long a wrong answer shows the correct written name before the next note, in ms.",
    category: "Reading games", tier: "advanced", scope: "app",
  },
  {
    id: "reading.rapidMode", source: "app", kind: "choice", label: "Rapid Fire mode",
    description: "Wait has no time limit and ends after a set number of notes; Hardcore speeds up and ends when its lives are gone.",
    category: "Rapid Fire", tier: "daily", scope: "app",
    options: [{ value: "wait", label: "Wait" }, { value: "hardcore", label: "Hardcore" }],
  },
  {
    id: "reading.rapidStartMs", source: "app", kind: "number", min: 1000, max: 15000, step: 250,
    label: "Hardcore starting time", description: "Time allowed for the first Rapid Fire Hardcore note, in ms.",
    category: "Rapid Fire", tier: "advanced", scope: "app",
  },
  {
    id: "reading.rapidMinimumMs", source: "app", kind: "number", min: 300, max: 5000, step: 100,
    label: "Hardcore fastest time", description: "Shortest answer window Rapid Fire Hardcore reaches, in ms.",
    category: "Rapid Fire", tier: "advanced", scope: "app",
  },
  {
    id: "reading.rapidRamp", source: "app", kind: "number", min: 0.8, max: 1, step: 0.01,
    label: "Hardcore speed ramp", description: "Multiplier applied to the answer window after each correct note; lower speeds up sooner.",
    category: "Rapid Fire", tier: "advanced", scope: "app",
  },
  {
    id: "reading.waveNotes", source: "app", kind: "number", min: 2, max: 8, step: 1,
    label: "Notes in the wave", description: "How many notes are visible and moving across the Wave staff.",
    category: "Wave", tier: "daily", scope: "app",
  },
  {
    id: "reading.waveStartMs", source: "app", kind: "number", min: 3000, max: 20000, step: 500,
    label: "Wave starting crossing time", description: "Time a note takes to cross the Wave staff at the start of a run, in ms.",
    category: "Wave", tier: "advanced", scope: "app",
  },
  {
    id: "reading.waveMinimumMs", source: "app", kind: "number", min: 1000, max: 10000, step: 250,
    label: "Wave fastest crossing time", description: "Shortest staff-crossing time Wave reaches as the speed ramps up, in ms.",
    category: "Wave", tier: "advanced", scope: "app",
  },
  {
    id: "reading.waveRamp", source: "app", kind: "number", min: 0.85, max: 1, step: 0.01,
    label: "Wave speed ramp", description: "Multiplier applied to Wave's crossing time after each answer; lower speeds up sooner.",
    category: "Wave", tier: "advanced", scope: "app",
  },
  {
    id: "reading.waveSpacing", source: "app", kind: "number", min: 0.12, max: 0.4, step: 0.01,
    label: "Wave note spacing", description: "Horizontal spacing between newly generated Wave notes, as a fraction of the staff width.",
    category: "Wave", tier: "internal", scope: "app",
  },
  {
    id: "reading.defenceInputMode", source: "app", kind: "choice", label: "Note Defence input",
    description: "Aim and fire preset answers, or answer directly with the selected reading input.",
    category: "Note Defence", tier: "daily", scope: "app",
    options: [{ value: "launcher", label: "Launcher queue" }, { value: "direct", label: "Direct answers" }],
  },
  {
    id: "reading.defenceLives", source: "app", kind: "number", min: 0, max: 3, step: 1,
    label: "Note Defence lives", description: "Lives lost to wrong shots or escaped notes. Zero is endless practice with no game over.",
    category: "Note Defence", tier: "daily", scope: "app",
  },
  {
    id: "reading.defenceStartMs", source: "app", kind: "number", min: 4000, max: 20000, step: 500,
    label: "Starting crossing time", description: "Time a Note Defence target takes to cross the staff in wave one, in ms.",
    category: "Note Defence", tier: "advanced", scope: "app",
  },
  {
    id: "reading.defenceMinimumMs", source: "app", kind: "number", min: 1500, max: 10000, step: 250,
    label: "Fastest crossing time", description: "Shortest staff-crossing time reached by later Note Defence waves.",
    category: "Note Defence", tier: "advanced", scope: "app",
  },
  {
    id: "reading.defenceRamp", source: "app", kind: "number", min: 0.8, max: 1, step: 0.01,
    label: "Wave speed ramp", description: "Multiplier applied to crossing time after each wave; lower speeds up sooner.",
    category: "Note Defence", tier: "advanced", scope: "app",
  },
  {
    id: "reading.defenceWaveStartNotes", source: "app", kind: "number", min: 1, max: 8, step: 1,
    label: "First wave size", description: "Number of targets in the first Note Defence wave.",
    category: "Note Defence", tier: "daily", scope: "app",
  },
  {
    id: "reading.defenceWaveGrowth", source: "app", kind: "number", min: 0, max: 3, step: 1,
    label: "Wave growth", description: "Targets added after each completed wave.",
    category: "Note Defence", tier: "advanced", scope: "app",
  },
  {
    id: "reading.defenceWaveMaxNotes", source: "app", kind: "number", min: 1, max: 10, step: 1,
    label: "Largest wave", description: "Maximum number of targets in a Note Defence wave.",
    category: "Note Defence", tier: "advanced", scope: "app",
  },
  {
    id: "reading.defenceWaveSpan", source: "app", kind: "number", min: 0.2, max: 0.75, step: 0.01,
    label: "Wave spread", description: "Share of the staff occupied by a newly launched wave.",
    category: "Note Defence", tier: "internal", scope: "app",
  },
  {
    id: "reading.defenceBreakMs", source: "app", kind: "number", min: 300, max: 5000, step: 100,
    label: "Wave break", description: "Pause between Note Defence waves, in ms.",
    category: "Note Defence", tier: "advanced", scope: "app",
  },
  {
    id: "reading.defenceQueuePreview", source: "app", kind: "number", min: 1, max: 3, step: 1,
    label: "Queue preview", description: "How many preset answers are visible, including the loaded answer.",
    category: "Note Defence", tier: "daily", scope: "app",
  },
  {
    id: "reading.defenceProjectileMs", source: "app", kind: "number", min: 0, max: 1000, step: 20,
    label: "Shot travel time", description: "Duration of the launcher shot animation. Reduced motion makes shots instant.",
    category: "Note Defence", tier: "internal", scope: "app",
  },
  {
    id: "groove.difficulty",
    source: "app",
    kind: "choice",
    label: "Echo difficulty",
    description: "Controls phrase length and rhythmic density. Hard includes syncopation; the game still never displays upcoming hits.",
    category: "Groove",
    tier: "daily",
    scope: "app",
    options: [
      { value: "easy", label: "Easy" },
      { value: "medium", label: "Medium" },
      { value: "hard", label: "Hard" },
    ],
  },
  {
    id: "groove.mode",
    source: "app",
    kind: "choice",
    label: "GROOVE mode",
    description: "Beat Practice teaches named subdivision phrases, Echo tests memory, and Free drums gives unscored input feedback.",
    category: "Groove",
    tier: "daily",
    scope: "app",
    options: GROOVE_MODE_OPTIONS,
  },
  {
    id: "groove.inputMode",
    source: "app",
    kind: "choice",
    label: "Percussion input",
    description: "Use screen pads, a computer-keyboard map, acoustic attacks from the microphone, or an external MIDI drum/controller. Microphone mode scores timing only.",
    category: "Groove",
    tier: "daily",
    scope: "app",
    options: [
      { value: "pads", label: "Touch pads" },
      { value: "keyboard", label: "Computer keyboard" },
      { value: "microphone", label: "Microphone" },
      { value: "midi", label: "External MIDI drums" },
    ],
  },
  {
    id: "groove.practicePattern",
    source: "app",
    kind: "choice",
    label: "Practice phrase",
    description: "Choose a spoken rhythm course: Pear is one quarter, Lemon two eighths, Coconut two sixteenths plus an eighth, Watermelon four sixteenths, plus rests and triplets.",
    category: "Groove",
    tier: "daily",
    scope: "app",
    options: [
      { value: "coconut-coconut", label: "Coconut coconut" },
      { value: "watermelon", label: "Watermelon" },
      { value: "watermelon-lemon", label: "Watermelon lemon" },
      { value: "fruit-mix", label: "Fruit mix" },
      { value: "rest-and-play", label: "Play and rest" },
      { value: "triplet-steps", label: "Trip-o-let" },
    ],
  },
  {
    id: "groove.practiceLayer",
    source: "app",
    kind: "choice",
    label: "Practice parts",
    description: "Practice the kick phrase alone, add an eighth-note hi-hat pulse, or add both hi-hat and snare backbeats for coordination.",
    category: "Groove",
    tier: "daily",
    scope: "app",
    options: [
      { value: "single", label: "Kick phrase" },
      { value: "hatPulse", label: "Kick + hi-hat" },
      { value: "backbeat", label: "Kick + hi-hat + snare" },
    ],
  },
  {
    id: "groove.practiceTiming",
    source: "app",
    kind: "choice",
    label: "Practice timing",
    description: "Follow the sounding quarter-note pulse at the written tempo, or answer at your own tempo while preserving the phrase's proportions.",
    category: "Groove",
    tier: "daily",
    scope: "app",
    options: [
      { value: "pulse", label: "Follow the pulse" },
      { value: "ownTempo", label: "My own tempo" },
    ],
  },
  {
    id: "groove.keyboardMap",
    source: "app",
    kind: "choice",
    label: "Keyboard drum map",
    description: "Computer keys assigned in kick, snare, hi-hat order. The pads show the active keys.",
    category: "Groove",
    tier: "daily",
    scope: "app",
    options: [
      { value: "homeRow", label: "F / J / K" },
      { value: "leftHand", label: "A / S / D" },
      { value: "numberRow", label: "1 / 2 / 3" },
    ],
  },
  {
    id: "groove.bpm",
    source: "app",
    kind: "number",
    min: 50,
    max: 180,
    step: 2,
    label: "GROOVE tempo",
    description: "Tempo for the heard phrase, count-in, and Beat Practice pulse. Beat Lab and Pulse Gap keep their own tempo unless set to Shared.",
    category: "Groove",
    tier: "daily",
    scope: "app",
  },
  {
    id: "groove.latencyOffsetMs", source: "app", kind: "number", min: -200, max: 200, step: 5,
    label: "Rhythm latency offset",
    description: "If play-along grades say you are always late (or early) by the same amount, your input or speakers have delay. Set this to that amount (ms) to cancel it. Microphone and Bluetooth usually need 30–150 ms.",
    category: "Groove", tier: "advanced", scope: "app",
  },
  {
    id: "groove.beatLab.bpm", source: "app", kind: "number", min: 40, max: 220, step: 1, inherits: "groove.bpm",
    label: "Beat Lab tempo",
    description: "Metronome tempo for Beat Lab. Choosing a beat type sets its suggested tempo. Its own value by default (80); Shared uses the GROOVE tempo.",
    category: "Groove", tier: "daily", scope: "app",
  },
  {
    id: "groove.beatLab.bars", source: "app", kind: "number", min: 1, max: 16, step: 1,
    label: "Bars per attempt",
    description: "How many times the pattern repeats in one graded attempt (a two-bar clave counts as one).",
    category: "Groove", tier: "daily", scope: "app",
  },
  {
    id: "groove.beatLab.demo", source: "app", kind: "bool",
    label: "Play a demo first",
    description: "Hear the beat once before your count-in.",
    category: "Groove", tier: "daily", scope: "app",
  },
  {
    id: "groove.beatLab.metronome", source: "app", kind: "choice",
    label: "Beat Lab metronome",
    description: "Click through the whole attempt, only during the count-in (keep time yourself), or not at all.",
    category: "Groove", tier: "daily", scope: "app",
    options: [
      { value: "on", label: "Throughout" },
      { value: "countIn", label: "Count-in only" },
      { value: "off", label: "Off" },
    ],
  },
  {
    id: "groove.beatLab.showPattern", source: "app", kind: "choice",
    label: "Show the pattern",
    description: "Show the beat's grid while you play, only before you start (play from memory), or never (learn it by ear from the demo). It never shows a moving playhead.",
    category: "Groove", tier: "preferences", scope: "app",
    options: [
      { value: "always", label: "Always" },
      { value: "beforeStart", label: "Before start" },
      { value: "never", label: "Never" },
    ],
  },
  {
    id: "groove.beatLab.gradeStyle", source: "app", kind: "choice",
    label: "Grade style",
    description: "Letter grades (A–E), or the app's usual Great / Good / Fair / Keep working bands. The score out of 100 is always shown.",
    category: "Groove", tier: "preferences", scope: "app",
    options: [
      { value: "letters", label: "Letters" },
      { value: "bands", label: "Bands" },
    ],
  },
  {
    id: "groove.beatLab.recommendationMode", source: "app", kind: "choice",
    label: "Rhythm recommendation",
    description: "Recommend the next untried curriculum pattern, or revisit the least-developed rhythm family.",
    category: "Groove", tier: "preferences", scope: "app",
    options: [
      { value: "nextUngraded", label: "Build coverage" },
      { value: "weakest", label: "Strengthen weak spots" },
    ],
  },
  {
    id: "groove.pulse.bpm", source: "app", kind: "number", min: 40, max: 180, step: 1, inherits: "groove.bpm",
    label: "Pulse tempo",
    description: "Tempo for the audible guide bar and silent pulse challenge. Its own value by default (80); Shared uses the GROOVE tempo.",
    category: "Groove", tier: "daily", scope: "app",
  },
  {
    id: "groove.pulse.silentBars", source: "app", kind: "number", min: 1, max: 8, step: 1,
    label: "Silent bars",
    description: "How many bars to keep tapping after the one-bar click guide disappears.",
    category: "Groove", tier: "daily", scope: "app",
  },
  {
    id: "groove.timingToleranceMs",
    source: "app",
    kind: "number",
    min: 50,
    max: 250,
    step: 10,
    label: "Rhythm timing window",
    description: "Maximum early or late distance used to match a played hit to an expected one (Beat Practice, Echo and Beat Lab).",
    category: "Groove",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "groove.micMinLevelDb",
    source: "app",
    kind: "number",
    min: -60,
    max: -6,
    step: 1,
    label: "Microphone noise gate",
    description: "Reject acoustic attacks quieter than this level. Raise it toward -6 dB to ignore more background noise.",
    category: "Groove",
    tier: "daily",
    scope: "app",
  },
  {
    id: "groove.micMinRiseDb",
    source: "app",
    kind: "number",
    min: 3,
    max: 40,
    step: 1,
    label: "Attack contrast",
    description: "Reject sounds that do not rise sharply enough above recent background level.",
    category: "Groove",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "groove.midiKickNote",
    source: "app",
    kind: "number",
    min: 0,
    max: 127,
    step: 1,
    label: "External kick note",
    description: "MIDI note number used for the kick. General MIDI kick is 36.",
    category: "Groove",
    tier: "daily",
    scope: "app",
  },
  {
    id: "groove.midiSnareNote",
    source: "app",
    kind: "number",
    min: 0,
    max: 127,
    step: 1,
    label: "External snare note",
    description: "MIDI note number used for the snare. General MIDI snare is 38.",
    category: "Groove",
    tier: "daily",
    scope: "app",
  },
  {
    id: "groove.midiHatNote",
    source: "app",
    kind: "number",
    min: 0,
    max: 127,
    step: 1,
    label: "External hi-hat note",
    description: "MIDI note number used for the hi-hat. General MIDI closed hi-hat is 42.",
    category: "Groove",
    tier: "daily",
    scope: "app",
  },
  {
    id: "groove.autoAdvance",
    source: "app",
    kind: "bool",
    inherits: "games.adaptChallenge",
    label: "Echo: adapt challenge",
    description: "Strong rounds get harder, failed rounds get easier, and middle scores keep the same challenge. Follows the shared Adapt challenge setting unless set here.",
    category: "Groove",
    tier: "daily",
    scope: "app",
  },
  {
    id: "groove.continuous",
    source: "app",
    kind: "bool",
    label: "Keep going",
    description: "Automatically start the next Echo phrase after showing the result.",
    category: "Groove",
    tier: "daily",
    scope: "app",
  },
  {
    id: "groove.failureThreshold",
    source: "app",
    kind: "number",
    min: 0,
    max: 100,
    step: 1,
    label: "Easier below",
    description: "Scores below this value make the next GROOVE round easier.",
    category: "Groove",
    tier: "internal",
    scope: "app",
  },
  {
    id: "groove.successThreshold",
    source: "app",
    kind: "number",
    min: 0,
    max: 100,
    step: 1,
    label: "Harder at",
    description: "Scores at or above this value make the next GROOVE round harder.",
    category: "Groove",
    tier: "internal",
    scope: "app",
  },
  {
    id: "groove.nextRoundDelayMs",
    source: "app",
    kind: "number",
    min: 500,
    max: 5000,
    step: 100,
    label: "Next-round pause",
    description: "How long GROOVE shows a result before automatically starting the next phrase.",
    category: "Groove",
    tier: "internal",
    scope: "app",
  },
  {
    id: "practice.scale.instrument",
    source: "app",
    kind: "choice",
    label: "Scale sound",
    description: "The instrument used when you play a scale or reference to hear it. More instruments are coming.",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
    options: [{ value: "piano", label: "Piano" }],
  },
  {
    id: "practice.scale.followRange",
    source: "app",
    kind: "bool",
    label: "Fit scales to my range",
    description: "When you pick a key, start the scale in the octave that fits the range from the Range Finder (Games tab).",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "audio.previewVolume",
    source: "app",
    kind: "number",
    min: 0,
    max: 1,
    step: 0.05,
    label: "Preview volume",
    description: "Volume of scales and references played to hear them (not recorded into loops).",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "games.adaptChallenge",
    source: "app",
    kind: "bool",
    label: "Adapt challenge",
    description: "Games get harder after strong rounds (and GROOVE Echo easier after failed ones). Pitch Catcher and GROOVE Echo follow it unless set there.",
    category: "Games",
    tier: "daily",
    scope: "app",
  },
  // ---- Shared pitch detection and steady-note settings (tools may override) ----
  {
    id: "pitch.minClarity",
    source: "app",
    kind: "number",
    min: 0.5,
    max: 0.99,
    step: 0.01,
    label: "Pitch clarity",
    description:
      "How clear a sung or played sound must be (0–1) before the app trusts its pitch. 1 is a pure tone; breathy, noisy or very quiet sound scores lower. Lower accepts more sound but more wrong readings. Glider, Range Finder and the start-note capture follow it unless they set their own.",
    category: "Pitch detection",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "pitch.matchToleranceCents",
    source: "app",
    kind: "number",
    min: 5,
    max: 100,
    step: 1,
    label: "Pitch-match tolerance",
    description:
      "How close (cents) a live pitch must be to a target note while holding it. The default is the Medium live-hold value in the shared pitch-matching difficulty table; Scales Wait and Tuner Steady follow it unless overridden.",
    category: "Pitch detection",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "session.hold.centerToleranceCents",
    source: "app",
    kind: "number",
    min: 5,
    max: 80,
    step: 5,
    label: "Held-note centring tolerance",
    description:
      "How far a pitch may sit from the centre of its nearest semitone while a note is being chosen. Used by Scales “Start from my note”; this measures centring, not tracker wobble.",
    category: "Pitch detection",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "session.hold.wobbleLimitCents",
    source: "app",
    kind: "number",
    min: 5,
    max: 80,
    step: 5,
    label: "Held-note wobble limit",
    description:
      "How much recent tracker wobble (cents standard deviation) is allowed while a held note is captured. Used by the Range Finder; this measures variation over time, not distance from a semitone centre.",
    category: "Pitch detection",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "session.hold.holdMs",
    source: "app",
    kind: "number",
    min: 100,
    max: 3000,
    step: 50,
    label: "Steady note hold",
    description:
      "How long (ms) to hold a note before it is captured. Used wherever you hold a note to choose it (Scales start note; the Range Finder and the games' hands-free start set their own).",
    category: "Pitch detection",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "keyboard.keyLabels",
    source: "app",
    kind: "choice",
    label: "Key names",
    description:
      "Note names on on-screen keyboards: C keys only (with octave, such as C4), white keys, every key, or none. Sheet music follows it; Theory sets Off so the keys do not give answers away.",
    category: "Keyboard and staff",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "c", label: "C keys" },
      { value: "white", label: "White keys" },
      { value: "all", label: "All keys" },
      { value: "off", label: "Off" },
    ],
  },
  {
    id: "keyboard.noteColors",
    source: "app",
    kind: "bool",
    label: "Note colors on keys",
    description:
      "Color pressed, target and played keys with the C–B note colors. Off uses green for right, red for wrong and the accent color. Sheet music follows it; Theory sets On.",
    category: "Keyboard and staff",
    tier: "preferences",
    scope: "app",
  },
  // ---- Display thresholds (internal: registered so they are defined once and documented) ----
  {
    id: "pitch.staleMs", source: "app", kind: "number", min: 50, max: 2000, step: 10,
    label: "Pitch freshness",
    description: "A pitch reading older than this (ms) counts as no reading: the tuner shows Listening…, the glider sinks and the Range Finder stops counting.",
    category: "Pitch detection", tier: "internal", scope: "app",
  },
  {
    id: "tuner.inTuneCents", source: "app", kind: "number", min: 1, max: 25, step: 1,
    label: "Tuner in tune within",
    description: "The tuner (and live pitch colours) call a note in tune within this many cents. Stricter than Practice scoring on purpose: a tuner is for tuning, Practice for singing a line.",
    category: "Tuner", tier: "internal", scope: "app",
  },
  {
    id: "tuner.closeCents", source: "app", kind: "number", min: 2, max: 50, step: 1,
    label: "Tuner close within",
    description: "Beyond in tune but within this many cents the tuner shows Close; further is Off.",
    category: "Tuner", tier: "internal", scope: "app",
  },
  {
    id: "tuner.minClarity", source: "app", kind: "number", min: 0.5, max: 0.99, step: 0.01, inherits: "pitch.minClarity",
    label: "Tuner confident clarity",
    description: "Below this clarity the tuner marks its reading \"probably\" and dims it. Set stricter (0.9) than the shared pitch clarity.",
    category: "Tuner", tier: "internal", scope: "app",
  },
  {
    id: "tuner.needleEasing", source: "app", kind: "number", min: 0.05, max: 1, step: 0.05,
    label: "Tuner needle easing",
    description: "Fraction of the way the needle moves toward the new reading each frame (1 = jumps).",
    category: "Tuner", tier: "internal", scope: "app",
  },
  {
    id: "meter.floorDb", source: "app", kind: "number", min: -96, max: -20, step: 1,
    label: "Level meter floor",
    description: "Quietest level the input meters draw (dBFS, the left edge).",
    category: "Audio input", tier: "internal", scope: "app",
  },
  {
    id: "meter.peakHoldMs", source: "app", kind: "number", min: 0, max: 5000, step: 100,
    label: "Level meter peak hold",
    description: "How long (ms) the peak marker stays at the loudest recent level.",
    category: "Audio input", tier: "internal", scope: "app",
  },
  {
    id: "meter.staleMs", source: "app", kind: "number", min: 50, max: 2000, step: 50,
    label: "Level meter freshness",
    description: "A level reading older than this (ms) shows as no signal.",
    category: "Audio input", tier: "internal", scope: "app",
  },
  {
    id: "meter.release", source: "app", kind: "number", min: 0.05, max: 1, step: 0.05,
    label: "Level meter release",
    description: "Fraction of the way the bar falls toward a quieter level each frame (it rises at once).",
    category: "Audio input", tier: "internal", scope: "app",
  },
  {
    id: "meter.hotDb", source: "app", kind: "number", min: -40, max: 0, step: 1,
    label: "Level meter hot from",
    description: "Peaks above this (dBFS) colour the meter as hot.",
    category: "Audio input", tier: "internal", scope: "app",
  },
  {
    id: "meter.clipDb", source: "app", kind: "number", min: -20, max: 0, step: 0.5,
    label: "Level meter clip from",
    description: "Peaks above this (dBFS) colour the meter as clipping.",
    category: "Audio input", tier: "internal", scope: "app",
  },
  {
    id: "tuning.referenceA4",
    source: "app",
    kind: "number",
    min: 400,
    max: 480,
    step: 1,
    editable: true,
    label: "Reference A4 (Hz)",
    description:
      "The pitch of A above middle C. Most music uses 440 Hz; some orchestras tune to 442 and baroque ensembles to 415. The tuner, every pitch and chord reading, and the scales and references the app plays all follow this one value.",
    category: "Tuner",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "audio.previewThroughEngine",
    source: "app",
    kind: "bool",
    label: "Play previews on the output device",
    description:
      "Play scales and references with the sampled piano on the output device you picked, like the loops. Off, or while audio is stopped, they use a simpler built-in piano on the system's default output.",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "audio.micMode", basic: true,
    source: "app",
    kind: "choice",
    options: [
      { value: "whenNeeded", label: "Only when needed" },
      { value: "alwaysOn", label: "Always on" },
    ],
    label: "Microphone",
    description:
      "Only when needed: the microphone opens for recording, the tuner, live pitch, Practice Lab and games, and closes again afterwards, so the system's mic indicator stays off while you just listen to loops or previews. Always on: it stays open while audio runs.",
    category: "Audio input",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "input.autoStartOnAction", basic: true,
    source: "app",
    kind: "bool",
    label: "Start input when needed",
    description:
      "Pressing something that needs the microphone (Record, Start a game, Listen, Follow) starts audio input by itself. Off: input starts only from the Start input button, and pages show a one-line reminder.",
    category: "Audio input",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "audio.micIdleCloseSeconds",
    source: "app",
    kind: "number",
    min: 0,
    max: 120,
    step: 1,
    label: "Close the mic after",
    description:
      "Seconds the microphone stays open after the last thing that needed it ends, so it is ready again right away. 0 closes it at once.",
    category: "Audio input",
    tier: "advanced",
    scope: "app",
  },
  // ---- Noise reduction (docs/projects/effects/README.md "Noise reduction") ----
  {
    id: "noise.learnMode",
    source: "app",
    kind: "choice",
    options: [
      { value: "both", label: "Button and before each take" },
      { value: "button", label: "Learn room button only" },
      { value: "beforeTake", label: "Before each take only" },
    ],
    label: "Learn the room's noise",
    description:
      "How the app learns your room's background noise. Learn room records a few seconds of silence when you press it. Before each take uses the quiet moment between pressing record and your first sung note.",
    category: "Noise reduction",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "noise.learnSeconds",
    source: "app",
    kind: "number",
    min: 1,
    max: 10,
    step: 0.5,
    label: "Learn room length",
    description: "Seconds of room sound Learn room records (stay quiet; the click is muted meanwhile).",
    category: "Noise reduction",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "noise.autoApply",
    source: "app",
    kind: "bool",
    label: "Auto-apply to new layers",
    description:
      "Once a noise profile exists, every newly recorded layer gets noise reduction with the newest profile. The raw recording is kept and you can turn it off per layer.",
    category: "Noise reduction",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "noise.defaultAmountDb",
    source: "app",
    kind: "number",
    min: 0,
    max: 40,
    step: 1,
    label: "Default reduction",
    description: "How far noise is turned down (dB) when noise reduction is switched on for a layer.",
    category: "Noise reduction",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "noise.defaultSensitivity",
    source: "app",
    kind: "number",
    min: -6,
    max: 24,
    step: 1,
    label: "Default sensitivity",
    description:
      "How far above the learned noise a sound must be to count as wanted (dB). Higher removes more, but may thin quiet singing.",
    category: "Noise reduction",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "noise.defaultSmoothing",
    source: "app",
    kind: "number",
    min: 0,
    max: 1,
    step: 0.05,
    label: "Default smoothing",
    description: "Smooths the reduction over time and pitch: fewer watery artefacts, softer edges.",
    category: "Noise reduction",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "noise.clickBleed",
    source: "app",
    kind: "choice",
    options: [
      { value: "rejectTransients", label: "Skip clicks and knocks" },
      { value: "clickOffOnly", label: "Only when the click is off" },
    ],
    label: "Before-take learning with the click",
    description:
      "The metronome can leak into the mic before a take. Skip clicks and knocks ignores short loud moments; the other choice only learns before takes while the click is off.",
    category: "Noise reduction",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "noise.minAutoMs",
    source: "app",
    kind: "number",
    min: 100,
    max: 5000,
    step: 50,
    label: "Shortest before-take sample",
    description: "Room sound before a take shorter than this (ms) is not used to learn the noise.",
    category: "Noise reduction",
    tier: "internal",
    scope: "app",
  },
  {
    id: "noise.autoMaxSeconds",
    source: "app",
    kind: "number",
    min: 1,
    max: 30,
    step: 1,
    label: "Longest before-take sample",
    description: "At most this many seconds before a take are used to learn the noise.",
    category: "Noise reduction",
    tier: "internal",
    scope: "app",
  },
  {
    id: "noise.onsetMarginMs",
    source: "app",
    kind: "number",
    min: 0,
    max: 500,
    step: 10,
    label: "Margin before the first note",
    description: "Room sound this close (ms) to the first sung note is left out of the before-take sample.",
    category: "Noise reduction",
    tier: "internal",
    scope: "app",
  },
  {
    id: "noise.transientRejectDb",
    source: "app",
    kind: "number",
    min: 3,
    max: 24,
    step: 1,
    label: "Click rejection threshold",
    description: "Moments this much louder (dB) than the typical room level are skipped when learning before a take.",
    category: "Noise reduction",
    tier: "internal",
    scope: "app",
  },
  {
    id: "noise.fftSize",
    source: "app",
    kind: "choice",
    options: [
      { value: "1024", label: "1024" },
      { value: "2048", label: "2048" },
      { value: "4096", label: "4096" },
    ],
    label: "Analysis size",
    description:
      "STFT size for learning and reduction. Larger separates hum and tones more finely but smears short sounds. Profiles keep the size they were learned with.",
    category: "Noise reduction",
    tier: "internal",
    scope: "app",
  },
  {
    id: "noise.layerIndicator",
    source: "app",
    kind: "bool",
    label: "Show noise reduction on layer chips",
    description: "Mark layers that play a noise-reduced version with a small NR badge.",
    category: "Noise reduction",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "practice.startNote.minClarity",
    source: "app",
    kind: "number",
    min: 0.5,
    max: 1,
    step: 0.05,
    inherits: "pitch.minClarity",
    label: "Start note clarity",
    description: "How clear a sung note must be for \"Start from my note\" (0–1). Set stricter here (0.85; the shared clarity is 0.8).",
    category: "Practice scales",
    tier: "internal",
    scope: "app",
  },
  {
    id: "practice.startNote.centerToleranceCents",
    source: "app",
    kind: "number",
    min: 10,
    max: 50,
    step: 5,
    inherits: "session.hold.centerToleranceCents",
    label: "Start note centring tolerance",
    description: "How far (cents) the sung pitch may sit from the nearest semitone centre while it is captured. Follows the shared held-note centring tolerance unless set here.",
    category: "Practice scales",
    tier: "internal",
    scope: "app",
  },
  {
    id: "practice.startNote.holdMs",
    source: "app",
    kind: "number",
    min: 200,
    max: 2000,
    step: 50,
    inherits: "session.hold.holdMs",
    label: "Start note hold",
    description: "How long (ms) to hold the note for \"Start from my note\". Follows the shared hold time unless set here.",
    category: "Practice scales",
    tier: "internal",
    scope: "app",
  },
  // ---- PRODUCE (src/produce; docs/projects/produce/README.md) -------------
  {
    id: "produce.snap",
    source: "app",
    kind: "choice",
    label: "Snap",
    description: "Where moved, trimmed and split edits land: whole bars, beats, eighth or sixteenth notes, or anywhere (Off).",
    category: "Produce",
    tier: "daily",
    scope: "app",
    options: PRODUCE_SNAP_OPTIONS,
  },
  {
    id: "produce.zoom",
    source: "app",
    kind: "number",
    min: 5,
    max: 800,
    step: 1,
    label: "Timeline zoom",
    description: "How wide one second of the arrangement is, in pixels.",
    category: "Produce",
    tier: "daily",
    scope: "app",
  },
  {
    id: "produce.zoomStep",
    source: "app",
    kind: "number",
    min: 1.1,
    max: 4,
    step: 0.1,
    label: "Zoom step",
    description: "Zoom in and out multiply or divide the zoom by this.",
    category: "Produce",
    tier: "internal",
    scope: "app",
  },
  {
    id: "produce.trackHeight",
    source: "app",
    kind: "number",
    min: 48,
    max: 240,
    step: 4,
    label: "Lane height",
    description: "Height of each arrangement lane, in pixels.",
    category: "Produce",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "produce.followPlayhead",
    source: "app",
    kind: "bool",
    label: "Follow playhead",
    description: "Scroll the timeline to keep the playhead in view while playing.",
    category: "Produce",
    tier: "daily",
    scope: "app",
  },
  {
    id: "produce.defaultRepeats",
    source: "app",
    kind: "number",
    min: 1,
    max: 64,
    step: 1,
    label: "Bring-in repeats",
    description: "How many loop cycles a looper track fills when you bring it in from PLAY.",
    category: "Produce",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "produce.bringInPerLayer",
    source: "app",
    kind: "bool",
    label: "Bring in each layer",
    description: "Bring each overdub layer in as its own lane instead of one mixed lane per track.",
    category: "Produce",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "produce.bringInAtPlayhead",
    source: "app",
    kind: "bool",
    label: "Bring in at playhead",
    description: "Place brought-in loops at the playhead (off: at the start of the song).",
    category: "Produce",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "produce.regionColorMode",
    source: "app",
    kind: "choice",
    label: "Region colors",
    description: "Color regions by their lane, by the PLAY track they came from, or plainly.",
    category: "Produce",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "lane", label: "Lane" },
      { value: "source", label: "Source" },
      { value: "neutral", label: "Plain" },
    ],
  },
  {
    id: "produce.waveformStyle",
    source: "app",
    kind: "choice",
    label: "Waveform style",
    description: "How region waveforms are drawn.",
    category: "Produce",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "filled", label: "Filled" },
      { value: "line", label: "Outline" },
      { value: "off", label: "Off" },
    ],
  },
  {
    id: "produce.mixerVisible",
    source: "app",
    kind: "bool",
    label: "Show mixer",
    description: "Show the mixer (a channel strip per lane) under the timeline.",
    category: "Produce",
    tier: "daily",
    scope: "app",
  },
  {
    id: "produce.browserVisible",
    source: "app",
    kind: "bool",
    label: "Show browser",
    description: "Show the browser (PLAY tracks and project audio) beside the timeline.",
    category: "Produce",
    tier: "daily",
    scope: "app",
  },
  {
    id: "produce.inspectorVisible",
    source: "app",
    kind: "bool",
    label: "Show inspector",
    description: "Show the inspector for the selected region or lane.",
    category: "Produce",
    tier: "daily",
    scope: "app",
  },
  {
    id: "produce.bounceLoopRange",
    source: "app",
    kind: "bool",
    label: "Bounce the loop range",
    description: "Bounce only the loop range when one is set (off: the whole arrangement).",
    category: "Produce",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "produce.syncDebounceMs",
    source: "app",
    kind: "number",
    min: 0,
    max: 2000,
    step: 10,
    label: "Arrangement sync delay",
    description: "Edits are sent to the engine after this many ms without another edit.",
    category: "Produce",
    tier: "internal",
    scope: "app",
  },
  {
    id: "produce.undoDepth",
    source: "app",
    kind: "number",
    min: 10,
    max: 1000,
    step: 10,
    label: "Undo steps",
    description: "How many arrangement edits Undo remembers.",
    category: "Produce",
    tier: "internal",
    scope: "app",
  },
  {
    id: "produce.minRegionMs",
    source: "app",
    kind: "number",
    min: 1,
    max: 1000,
    step: 1,
    label: "Shortest region",
    description: "Trimming never makes a region shorter than this many ms.",
    category: "Produce",
    tier: "internal",
    scope: "app",
  },
  {
    id: "produce.nudgeMs",
    source: "app",
    kind: "number",
    min: 1,
    max: 1000,
    step: 1,
    label: "Nudge step",
    description: "Arrow keys move a selected region by this many ms when Snap is Off.",
    category: "Produce",
    tier: "internal",
    scope: "app",
  },
  {
    id: "produce.edgeHandlePx",
    source: "app",
    kind: "number",
    min: 4,
    max: 24,
    step: 1,
    label: "Edge handle width",
    description: "Width of the trim zone at a region's edges, in pixels.",
    category: "Produce",
    tier: "internal",
    scope: "app",
  },
  {
    id: "produce.tailBars",
    source: "app",
    kind: "number",
    min: 1,
    max: 64,
    step: 1,
    label: "Space after the end",
    description: "Empty bars shown after the last region.",
    category: "Produce",
    tier: "internal",
    scope: "app",
  },
  {
    id: "produce.headerWidth",
    source: "app",
    kind: "number",
    min: 160,
    max: 400,
    step: 4,
    label: "Lane header width",
    description: "Width of the lane headers, in pixels.",
    category: "Produce",
    tier: "internal",
    scope: "app",
  },
  // ---- Effects (docs/projects/effects/README.md) -----------------------------
  {
    id: "effects.maxPerTrack",
    source: "app",
    kind: "number",
    min: 1,
    max: MAX_EFFECTS_PER_TRACK,
    step: 1,
    label: "Filters per track",
    description: `Most filters one track can hold (the engine reserves room for ${MAX_EFFECTS_PER_TRACK}).`,
    category: "Effects",
    tier: "internal",
    scope: "app",
  },
  {
    id: "effects.pasteMode",
    source: "app",
    kind: "choice",
    label: "Paste filters",
    description: "Pasting filters onto a track adds them after its own filters, or replaces its chain.",
    category: "Effects",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "append", label: "Add to the end" },
      { value: "replace", label: "Replace the chain" },
    ],
  },
  {
    id: "effects.boxLayout",
    source: "app",
    kind: "choice",
    label: "Filter boxes",
    description: "Show a track's filter boxes under its controls, or beside them.",
    category: "Effects",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "below", label: "Below" },
      { value: "side", label: "Beside" },
    ],
  },
  {
    id: "effects.controlStyle",
    source: "app",
    kind: "choice",
    label: "Filter controls",
    description: "Turn knobs (drag up/down or use the arrow keys) or slide faders.",
    category: "Effects",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "knob", label: "Knobs" },
      { value: "slider", label: "Sliders" },
    ],
  },
  {
    id: "effects.stemsWet",
    source: "app",
    kind: "bool",
    label: "Stems include filters",
    description: "Exported stems are rendered with each track's filters (on) or dry (off). Mixdowns and bounces always include them.",
    category: "Effects",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "effects.sendIntervalMs",
    source: "app",
    kind: "number",
    min: 0,
    max: 200,
    step: 5,
    label: "Filter drag update interval",
    description: "While a filter control is dragged, changes reach the engine at most this often (ms).",
    category: "Effects",
    tier: "internal",
    scope: "app",
  },
  {
    id: "effects.echoTimeoutMs",
    source: "app",
    kind: "number",
    min: 200,
    max: 10000,
    step: 100,
    label: "Filter edit confirm timeout",
    description: "How long an edited chain is shown before falling back to the engine's copy if the engine never confirms it (ms).",
    category: "Effects",
    tier: "internal",
    scope: "app",
  },
  {
    id: "effects.knobDragPixels",
    source: "app",
    kind: "number",
    min: 40,
    max: 600,
    step: 10,
    label: "Knob drag distance",
    description: "Pixels of vertical drag that turn a knob through its whole range (Shift drags 10x finer).",
    category: "Effects",
    tier: "internal",
    scope: "app",
  },
  // Defaults for every filter parameter, generated from src/effects/types.ts.
  ...EFFECT_DEFS.flatMap((d): SettingDef[] => [
    {
      id: effectParamSettingId(d.kind, "mix") as EffectParamSettingId,
      source: "app",
      kind: "number",
      min: 0,
      max: 1,
      step: 0.01,
      label: `${d.label} mix`,
      description: `Dry/wet a new ${d.label} starts with.`,
      category: "Effect defaults",
      tier: "internal",
      scope: "app",
    },
    ...d.params.map(
      (p): SettingDef =>
        p.type === "choice"
          ? {
              id: effectParamSettingId(d.kind, p.key) as EffectParamSettingId,
              source: "app",
              kind: "choice",
              options: p.choices.map((ch) => ({ value: String(ch.value), label: ch.label })),
              label: `${d.label} ${p.label.toLowerCase()}`,
              description: `${p.label} a new ${d.label} starts with.`,
              category: "Effect defaults",
              tier: "internal",
              scope: "app",
            }
          : {
              id: effectParamSettingId(d.kind, p.key) as EffectParamSettingId,
              source: "app",
              kind: "number",
              min: p.min,
              max: p.max,
              step: p.step ?? 0.001,
              label: `${d.label} ${p.label.toLowerCase()}`,
              description: `${p.label} a new ${d.label} starts with (${p.min}..${p.max}${p.unit ? ` ${p.unit}` : ""}).`,
              category: "Effect defaults",
              tier: "internal",
              scope: "app",
            },
    ),
  ]),
  // ---- Appearance -----------------------------------------------------------
  ...([
    ["keyboard.colors.whiteKey", "Unpressed white keys", "Base color of unpressed white piano keys."],
    ["keyboard.colors.blackKey", "Unpressed black keys", "Base color of unpressed black piano keys."],
    ["keyboard.colors.pressed", "Pressed keys", "Fallback color for a key you press when per-note colors are off."],
    ["keyboard.colors.target", "Target keys", "Color marking the next key an exercise expects."],
    ["keyboard.colors.correct", "Correct keys", "Feedback color for a correctly played key."],
    ["keyboard.colors.wrong", "Wrong keys", "Feedback color for an incorrect key."],
    ["keyboard.colors.border", "Key outlines", "Outline color separating adjacent piano keys."],
    ["keyboard.colors.whiteLabel", "White-key labels", "Text color for note names on white piano keys."],
    ["keyboard.colors.blackLabel", "Black-key labels", "Text color for note names on black piano keys."],
    ["keyboard.colors.activeLabel", "Active-key labels", "Text color for note names on pressed, target, correct, wrong, and playback keys."],
    ["keyboard.colors.background", "Keyboard background", "Color behind and around the digital keyboard."],
  ] as const).map(
    ([id, label, description]): SettingDef => ({
      id,
      source: "app",
      kind: "color",
      label,
      description,
      category: "Digital keyboard colors",
      tier: "preferences",
      scope: "app",
    }),
  ),
  {
    id: "theme.mode", basic: true,
    source: "app",
    kind: "choice",
    label: "Theme",
    description: "Light, dark, or follow the system setting.",
    category: "Appearance",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "system", label: "System" },
      { value: "light", label: "Light" },
      { value: "dark", label: "Dark" },
    ],
  },
  {
    id: "feedback.showButton", source: "app", kind: "bool",
    label: "Show the Report button",
    description: "A bug button in the top bar opens a quick note box. ⌘B opens it either way. Each note is saved with the page you were on.",
    category: "Reports", tier: "preferences", scope: "app",
  },
  {
    id: "feedback.submitKey", source: "app", kind: "choice",
    label: "Send a report with",
    description: "Enter sends at once (Shift+Enter for a new line). ⌘Enter leaves Enter for new lines.",
    category: "Reports", tier: "preferences", scope: "app",
    options: [{ value: "enter", label: "Enter" }, { value: "modEnter", label: "⌘Enter" }],
  },
  {
    id: "feedback.keepOpen", source: "app", kind: "bool",
    label: "Keep the box open after sending",
    description: "Clear the note and stay open for the next one, instead of closing.",
    category: "Reports", tier: "preferences", scope: "app",
  },
  {
    id: "feedback.recentClicks", source: "app", kind: "number", min: 0, max: 20, step: 1,
    label: "Recent clicks to include",
    description: "How many of the last buttons and controls you pressed are listed with each report (their labels only). 0 leaves them out.",
    category: "Reports", tier: "advanced", scope: "app",
  },
  {
    id: "ui.pageWidth",
    source: "app",
    kind: "choice",
    label: "Page width",
    description: "Fill window: pages grow with the window, including full screen. Wide and Comfortable cap the content (1600 px / 1100 px) and centre it.",
    category: "Appearance",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "fill", label: "Fill window" },
      { value: "wide", label: "Wide (1600 px)" },
      { value: "comfortable", label: "Comfortable (1100 px)" },
    ],
  },
  {
    id: "theme.pitchReactive",
    source: "app",
    kind: "bool",
    label: "Pitch-reactive colors",
    description: "Tint the app's accent colors with the note you're singing. Text colors never change.",
    category: "Appearance",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "theme.pitchReactiveStrength",
    source: "app",
    kind: "number",
    min: 0.1,
    max: 1,
    step: 0.05,
    label: "Reactive color strength",
    description: "How strongly pitch-reactive colors tint the app.",
    category: "Appearance",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "notes.colorMap",
    source: "app",
    kind: "colors",
    label: "Note colors",
    description: "The color for each of the 12 note names, used wherever notes are drawn.",
    category: "Appearance",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "notes.accuracyEncoding",
    source: "app",
    kind: "choice",
    label: "Accuracy shading",
    description:
      "How accuracy and stability show on note colors. Saturation and opacity read the same in light and dark themes.",
    category: "Appearance",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "saturation", label: "Saturation" },
      { value: "opacity", label: "Opacity" },
      { value: "brightness", label: "Brightness" },
    ],
  },
  // ---- Sheet music (score following) -----------------------------------------
  {
    id: "score.displayMode",
    source: "app",
    kind: "choice",
    label: "View",
    description: "Sheet shows the notation with a piano that stays in place while the score scrolls. Piano hides the notation and gives the keyboard the whole view. Falling notes drops bars onto the keyboard: length is duration.",
    category: "Sheet music",
    tier: "daily",
    scope: "app",
    options: [
      { value: "score", label: "Sheet" },
      { value: "piano", label: "Piano" },
      { value: "falling", label: "Falling notes" },
    ],
  },
  {
    id: "score.mode",
    source: "app",
    kind: "choice",
    label: "Following mode",
    description: "Follow keeps up with you at your own tempo and recovers from mistakes. Wait holds on each note or chord until you play it right.",
    category: "Sheet music",
    tier: "daily",
    scope: "app",
    options: [
      { value: "follow", label: "Follow" },
      { value: "wait", label: "Wait" },
    ],
  },
  {
    id: "score.listen",
    source: "app",
    kind: "choice",
    label: "Listen to",
    description: "Where your playing comes from: the microphone (single notes plus conservative chord detection) or a MIDI keyboard (exact keys and voicings).",
    category: "Sheet music",
    tier: "daily",
    scope: "app",
    options: [
      { value: "microphone", label: "Microphone" },
      { value: "midi", label: "MIDI" },
    ],
  },
  {
    id: "score.tempoPercent",
    source: "app",
    kind: "number",
    min: 25,
    max: 200,
    step: 5,
    label: "Tempo",
    description: "Speed of score playback and the metronome, as a percentage of the score's tempo. Following itself adapts to however fast you play.",
    category: "Sheet music",
    tier: "daily",
    scope: "app",
  },
  {
    id: "score.metronome",
    source: "app",
    kind: "bool",
    label: "Metronome",
    description: "Click at the score's tempo (times the Tempo percentage) while you play.",
    category: "Sheet music",
    tier: "daily",
    scope: "app",
  },
  {
    id: "score.loopSelection",
    source: "app",
    kind: "bool",
    label: "Loop selection",
    description: "With measures selected, start again from the first selected measure after the last one, and count each time through.",
    category: "Sheet music",
    tier: "daily",
    scope: "app",
  },
  {
    id: "score.octaveTolerant",
    source: "app",
    kind: "bool",
    label: "Any octave",
    description: "Count a note sung or played an octave away as right (for singers reading a part written in another register).",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.transpose",
    source: "app",
    kind: "number",
    min: -12,
    max: 12,
    step: 1,
    label: "Transpose (semitones)",
    description: "Expect every note this many semitones higher or lower than written, for example to sing a part in another key.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.chordRule",
    source: "app",
    kind: "choice",
    label: "Chords",
    description: "How a played chord is judged. Automatic requires every detected pitch class from a fresh microphone attack, or every exact key from MIDI. Any tone and Top note remain available for single-line parts.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "auto", label: "Automatic" },
      { value: "any", label: "Any chord tone" },
      { value: "top", label: "Top note only" },
      { value: "all", label: "Every tone" },
    ],
  },
  {
    id: "score.zoom",
    source: "app",
    kind: "number",
    min: 0.6,
    max: 2,
    step: 0.05,
    label: "Score size",
    description: "How large the sheet music is drawn.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.showFeedbackColors",
    source: "app",
    kind: "bool",
    label: "Mark mistakes on the score",
    description: "Color wrong and missed notes on the sheet music while you play and in results.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.colorCorrect",
    source: "app",
    kind: "bool",
    label: "Tint right notes",
    description: "Also tint the notes you played right. Off keeps the notation in plain ink.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.autoScroll",
    source: "app",
    kind: "bool",
    label: "Scroll with the cursor",
    description: "Keep the current position in view while you play.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.showLyrics",
    source: "app",
    kind: "bool",
    label: "Show lyrics",
    description: "Show lyrics under the notes when the score has them.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.showDynamics",
    source: "app",
    kind: "bool",
    label: "Show dynamics",
    description: "Show dynamics (p, mf, f...) and written directions.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.measureNumbers",
    source: "app",
    kind: "choice",
    label: "Measure numbers",
    description: "Number the first measure of each line, every measure, or none.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "system", label: "Each line" },
      { value: "every", label: "Every measure" },
      { value: "off", label: "Off" },
    ],
  },
  {
    id: "score.cursorStyle",
    source: "app",
    kind: "choice",
    label: "Cursor",
    description: "Show your position as a line, by highlighting the notes to play, or both.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "line", label: "Line" },
      { value: "highlight", label: "Highlight" },
      { value: "both", label: "Both" },
    ],
  },
  {
    id: "score.keyboard",
    source: "app",
    kind: "choice",
    label: "Piano keyboard",
    description:
      "Show a piano under the score with the keys to press. Automatic picks the smallest standard keyboard that fits the part (61 keys is the common home keyboard size).",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "auto", label: "Automatic" },
      { value: "25", label: "25 keys" },
      { value: "37", label: "37 keys" },
      { value: "49", label: "49 keys" },
      { value: "61", label: "61 keys" },
      { value: "76", label: "76 keys" },
      { value: "88", label: "88 keys" },
      { value: "off", label: "Off" },
    ],
  },
  {
    id: "score.keyboardLabels",
    source: "app",
    kind: "choice",
    inherits: "keyboard.keyLabels",
    label: "Key names",
    description: "Name the C keys (with their octave, such as C4), every white key, every key, or none. Follows the app-wide key names unless set here.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "c", label: "C keys" },
      { value: "white", label: "White keys" },
      { value: "all", label: "All keys" },
      { value: "off", label: "Off" },
    ],
  },
  {
    id: "score.keyboardShowNext",
    source: "app",
    kind: "bool",
    label: "Show the next keys",
    description: "Faintly mark the keys after the ones to press now.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.keyboardScroll",
    source: "app",
    kind: "choice",
    label: "Keyboard on small screens",
    description: "Fit the whole keyboard, or on a narrow window show two octaves around the keys to press.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "fit", label: "Whole keyboard" },
      { value: "follow", label: "Two octaves around the notes" },
    ],
  },
  {
    id: "score.keyboardNoteColors",
    source: "app",
    kind: "bool",
    inherits: "keyboard.noteColors",
    label: "Note colors on pressed keys",
    description: "Color a key you press or sing with the app's C–B note color. Off uses green for right and red for wrong. Follows the app-wide keyboard note colours unless set here.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.keyboardCollapsed",
    source: "app",
    kind: "bool",
    label: "Start with piano collapsed",
    description: "In Score view, replace the frozen piano with a small vertical Piano pill until you open it.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  // ---- Shared UI: widgets, popovers, setting details, explainers (backlog #7, #9, #10, #22) ----
  {
    id: "widgets.rightClick", source: "app", kind: "choice",
    options: [
      { value: "settings", label: "Settings" },
      { value: "menu", label: "Menu" },
    ],
    label: "Right-click a widget",
    description: "What right-clicking a widget or Theory panel opens at the pointer: its settings, or its menu (enlarge, hide, size). The other is always one click away: the ⋯ button opens the menu, and the menu has Settings….",
    category: "Widgets & details", tier: "preferences", scope: "app",
  },
  {
    id: "widgets.minHeightPx", source: "app", kind: "number", min: 40, max: 400, step: 10,
    label: "Smallest widget height", description: "How short dragging a widget's corner can make it, in pixels.",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "widgets.maxHeightPx", source: "app", kind: "number", min: 400, max: 4000, step: 50,
    label: "Tallest widget height", description: "How tall dragging a widget's corner can make it, in pixels.",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "widgets.wideSnapPx", source: "app", kind: "number", min: 40, max: 400, step: 10,
    label: "Drag for full width", description: "How far to drag a widget's corner sideways to switch between half and full width, in pixels.",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "widgets.resizeStepPx", source: "app", kind: "number", min: 4, max: 200, step: 4,
    label: "Resize step", description: "How much the arrow keys change a widget's height when its resize corner has focus, in pixels.",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  // ---- Practice hub: Sing / Play / Read gallery (REQUESTS #20; src/nav/catalog.ts) ----
  {
    id: "practice.hub.view", source: "app", kind: "choice",
    options: [
      { value: "sing", label: "Sing" },
      { value: "play", label: "Play" },
      { value: "read", label: "Read" },
      { value: "all", label: "All" },
    ],
    label: "Practice opens on",
    description: "Which view the Practice home shows: Sing, Play, Read, or everything. It remembers the last one you picked.",
    category: "Navigation", tier: "preferences", scope: "app",
  },
  {
    id: "practice.hub.kinds", source: "app", kind: "multi", minSelected: 0,
    options: [
      { value: "tool", label: "Tools" },
      { value: "game", label: "Games" },
      { value: "widget", label: "Widgets" },
    ],
    label: "Practice shows",
    description: "Which kinds of cards the Practice home lists: practice tools, games and live widgets. None selected shows all. The filter buttons on the home page change it.",
    category: "Navigation", tier: "preferences", scope: "app",
  },
  {
    id: "practice.hub.searchAllViews", source: "app", kind: "bool",
    label: "Search every view",
    description: "Searching on the Practice home finds tools in every view (Sing, Play and Read), not only the one shown.",
    category: "Navigation", tier: "preferences", scope: "app",
  },
  {
    id: "practice.hub.groupByKind", source: "app", kind: "bool",
    label: "Group Practice cards by kind",
    description: "On the Practice home, list Tools, Games and Widgets in their own sections. Off: one grid in table order.",
    category: "Navigation", tier: "preferences", scope: "app",
  },
  // ---- Page layouts and the Esc dashboard (REQUESTS #6, #12; src/widgets/) ----
  {
    id: "nav.escAction", source: "app", kind: "choice",
    options: [
      { value: "dashboard", label: "Page dashboard" },
      { value: "back", label: "Go back" },
    ],
    label: "Esc on a page",
    description: "What Esc does when nothing is open on a page with widgets: show the page dashboard (its widgets, settings and shortcuts, with Back), or go back a page (when Esc goes back is on). Pages without widgets always go back. ⌘[ always goes back.",
    category: "Navigation", tier: "preferences", scope: "app",
  },
  {
    id: "widgets.dashboard.showShortcuts", source: "app", kind: "bool",
    label: "Dashboard lists shortcuts",
    description: "The page dashboard (Esc, or the Page button) lists the page's own keys under its widgets.",
    category: "Widgets & details", tier: "advanced", scope: "app",
  },
  {
    id: "widgets.dashboard.showSettings", source: "app", kind: "bool",
    label: "Dashboard shows page settings",
    description: "The page dashboard shows the page's own settings inline. Off: a Page settings… button opens them in their own popover.",
    category: "Widgets & details", tier: "advanced", scope: "app",
  },
  {
    id: "settings.details.openOn", source: "app", kind: "choice",
    options: [
      { value: "both", label: "Both" },
      { value: "rightClick", label: "Right-click" },
      { value: "longPress", label: "Long-press" },
      { value: "off", label: "Off" },
    ],
    label: "Open setting details", description: "How a setting's details open: right-click (or Ctrl+click), a long press, both, or neither. Shift+F10 and the More… link in a setting's ? help always work.",
    category: "Widgets & details", tier: "preferences", scope: "app",
  },
  {
    id: "settings.details.longPressMs", source: "app", kind: "number", min: 200, max: 2000, step: 50, editable: true,
    label: "Long-press time", description: "How long to hold a setting before its details open, in milliseconds.",
    category: "Widgets & details", tier: "advanced", scope: "app",
  },
  {
    id: "settings.details.longPressSlopPx", source: "app", kind: "number", min: 2, max: 40, step: 1,
    label: "Long-press movement", description: "Moving the pointer further than this (pixels) cancels a long press.",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "settings.details.applyMode", source: "app", kind: "choice",
    options: [
      { value: "live", label: "Live" },
      { value: "preview", label: "Preview" },
    ],
    label: "Changes in details", description: "Live applies a change in setting details straight away. Preview lets you try values on the picture first, then Apply or Cancel.",
    category: "Widgets & details", tier: "preferences", scope: "app",
  },
  {
    id: "settings.details.demoSource", source: "app", kind: "choice",
    options: [
      { value: "synthetic", label: "Demo voice" },
      { value: "live", label: "My input" },
    ],
    label: "Explainer signal", description: "What the pictures in setting details follow: a generated demo voice (no microphone needed), or your own microphone.",
    category: "Widgets & details", tier: "preferences", scope: "app",
  },
  {
    id: "settings.details.showVisual", source: "app", kind: "bool",
    label: "Explainer pictures", description: "Show a live picture of what the setting does in setting details. Off shows the text only.",
    category: "Widgets & details", tier: "preferences", scope: "app",
  },
  {
    id: "settings.details.width", source: "app", kind: "number", min: 260, max: 900, step: 10,
    label: "Details width", description: "Width of the setting details popover in pixels. Remembered when you resize it.",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "settings.details.height", source: "app", kind: "number", min: 0, max: 1200, step: 10,
    label: "Details height", description: "Height of the setting details popover in pixels; 0 fits the content. Remembered when you resize it.",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "explainers.voice.vibratoCents", source: "app", kind: "number", min: 0, max: 100, step: 1,
    label: "Demo vibrato depth", description: "How far the demo voice in explainer pictures swings around its note (± cents).",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "explainers.voice.vibratoHz", source: "app", kind: "number", min: 0, max: 10, step: 0.5,
    label: "Demo vibrato rate", description: "How many times a second the demo voice swings (Hz).",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "explainers.voice.driftCents", source: "app", kind: "number", min: 0, max: 100, step: 1,
    label: "Demo drift", description: "How far the demo voice slowly wanders off its note (± cents).",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "explainers.voice.jitterCents", source: "app", kind: "number", min: 0, max: 50, step: 1,
    label: "Demo jitter", description: "Frame-to-frame roughness of the demo voice (± cents).",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "explainers.voice.settleMs", source: "app", kind: "number", min: 0, max: 1000, step: 10,
    label: "Demo scoop", description: "How long the demo voice takes to slide into each new note (ms).",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "explainers.hits.jitterMs", source: "app", kind: "number", min: 0, max: 200, step: 5,
    label: "Demo hit spread", description: "How far the demo drummer's hits wander around the beat in the timing pictures (± ms).",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "explainers.hits.biasMs", source: "app", kind: "number", min: -200, max: 200, step: 5,
    label: "Demo hit lean", description: "How early (−) or late (+) the demo drummer plays on average (ms).",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  {
    id: "explainers.hits.latencyMs", source: "app", kind: "number", min: 0, max: 300, step: 5,
    label: "Demo input delay", description: "The delay the latency picture adds to every demo hit, as a slow input would (ms).",
    category: "Widgets & details", tier: "internal", scope: "app",
  },
  // ---- Steady-note tools (session/hold.ts; REQUESTS_2026-12-09 #2, #15) ----
  // Clarity for both is the shared pitch.minClarity; freshness is pitch.staleMs.
  {
    id: "practice.scale.pace",
    source: "app",
    kind: "choice",
    options: [
      { value: "tempo", label: "Tempo" },
      { value: "wait", label: "Wait" },
    ],
    label: "Pace",
    description: "Tempo: add the scale to your references and sing it in time (scored in Sing it back). Wait: sing it here; each note waits until you hold it in tune.",
    category: "Practice scales",
    tier: "daily",
    scope: "app",
  },
  {
    id: "practice.scale.waitHoldMs",
    source: "app",
    kind: "number",
    min: 200,
    max: 5000,
    step: 100,
    label: "Wait: hold time",
    description: "How long (ms) each note must be held in tune before Wait mode moves on.",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "practice.scale.waitToleranceCents",
    source: "app",
    kind: "number",
    min: 5,
    max: 100,
    step: 5,
    inherits: "pitch.matchToleranceCents",
    label: "Wait: in-tune range",
    description: "How far (cents) from the note still counts as holding it in Wait mode. Shared follows the live-hold tolerance in the pitch-matching difficulty table.",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "practice.scale.waitAnyOctave",
    source: "app",
    kind: "bool",
    label: "Wait: any octave",
    description: "Accept the right note in any octave, not only the written one.",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "practice.scale.waitPlayNote",
    source: "app",
    kind: "bool",
    label: "Wait: play each note",
    description: "Play each note when it becomes the target, so you hear it before singing.",
    category: "Practice scales",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "tuner.steady.minHoldMs",
    source: "app",
    kind: "number",
    min: 200,
    max: 20000,
    step: 100,
    label: "Steady: shortest hold",
    description: "The shortest time (ms) a target must be held before it changes. Each target picks a random time between the shortest and longest.",
    category: "Voice",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "tuner.steady.maxHoldMs",
    source: "app",
    kind: "number",
    min: 200,
    max: 20000,
    step: 100,
    label: "Steady: longest hold",
    description: "The longest time (ms) a target may ask you to hold.",
    category: "Voice",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "tuner.steady.toleranceCents",
    source: "app",
    kind: "number",
    min: 5,
    max: 100,
    step: 5,
    inherits: "pitch.matchToleranceCents",
    label: "Steady: in-tune range",
    description: "How far (cents) from the target still counts as holding it. Shared follows the live-hold tolerance in the pitch-matching difficulty table. Drifting out restarts that target's hold; nothing fails.",
    category: "Voice",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "tuner.steady.maxLeapSemitones",
    source: "app",
    kind: "number",
    min: 1,
    max: 24,
    step: 1,
    label: "Steady: largest jump",
    description: "The largest step (semitones) between one target and the next. Targets stay inside your saved voice range.",
    category: "Voice",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "tuner.steady.playTarget",
    source: "app",
    kind: "bool",
    label: "Steady: play each target",
    description: "Play each new target note so you hear it before singing.",
    category: "Voice",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "preview.noteSeconds",
    source: "app",
    kind: "number",
    min: 0.2,
    max: 3,
    step: 0.1,
    label: "Note preview length",
    description: "How long (seconds) a single played note lasts in Pitch Catcher, Scales Wait mode and Steady practice.",
    category: "Practice",
    tier: "advanced",
    scope: "app",
  },
  // ---- instruments-ui / Play along (drift consolidation) ----
  {
    id: "learn.keyboard",
    source: "app",
    kind: "choice",
    label: "Keyboard size",
    description: "The keys drawn under the falling notes. Match your instrument (a Casio CT-S1 has 61 keys, C2–C7). Songs reaching outside it are warned about and fitted (see Notes outside the keyboard).",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "25", label: "25 keys (C3–C5)" },
      { value: "37", label: "37 keys (C3–C6)" },
      { value: "49", label: "49 keys (C2–C6)" },
      { value: "61", label: "61 keys (C2–C7) · Casio CT-S1" },
      { value: "76", label: "76 keys (E1–G7)" },
      { value: "88", label: "88 keys (A0–C8)" },
      { value: "auto", label: "Fit the song" },
    ],
  },
  {
    id: "learn.outOfRange",
    source: "app",
    kind: "choice",
    label: "Notes outside the keyboard",
    description: "When a song has notes your keyboard cannot play: move the whole song by octaves so most notes fit and fold any leftovers by octave, fold only the outside notes, or widen the drawn keyboard instead.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "shift", label: "Shift the song by octaves, fold the rest" },
      { value: "fold", label: "Fold only the outside notes" },
      { value: "show", label: "Show them (widen the keyboard)" },
    ],
  },
  {
    id: "learn.lookaheadSeconds",
    source: "app",
    kind: "number",
    min: 1,
    max: 10,
    step: 0.5,
    label: "Flow speed (seconds of warning)",
    description: "How many seconds before you play a note it appears at the top. Fewer seconds = faster falling bars. The speed stays the same in Wait and Play along, and while waiting the bars simply stop.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.flowFollowsTempo",
    source: "app",
    kind: "bool",
    label: "Flow slows with the tempo",
    description: "Off: bars fall at the same speed at any tempo (a slower tempo spreads notes further apart). On: the picture is fixed and a slower tempo makes everything fall more slowly.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.noteNames",
    source: "app",
    kind: "bool",
    label: "Note names on bars",
    description: "Write each note's name at the foot of its bar (key-aware spelling).",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.measureLines",
    source: "app",
    kind: "bool",
    label: "Measure and beat lines",
    description: "Draw a line at each barline (with the measure number) and fainter lines on the beats.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.output",
    source: "app",
    kind: "choice",
    label: "Play the song on",
    description: "Where playback sounds: the computer's piano, your MIDI keyboard's own sounds (needs a MIDI output), both, or nowhere.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "auto", label: "Automatic (keyboard if connected, else computer)" },
      { value: "computer", label: "Computer" },
      { value: "keyboard", label: "MIDI keyboard" },
      { value: "both", label: "Both" },
      { value: "off", label: "Silent" },
    ],
  },
  {
    id: "learn.midiOutChannel",
    source: "app",
    kind: "number",
    min: 1,
    max: 16,
    step: 1,
    label: "MIDI output channel",
    description: "Channel notes are sent on. Channel 1 plays the keyboard's main sound on most instruments.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.echoWindowMs",
    source: "app",
    kind: "number",
    min: 0,
    max: 200,
    step: 5,
    label: "Ignore echoed notes (ms)",
    description: "A key matching a note the app sent to your keyboard within this many milliseconds is treated as the keyboard echoing it back, never as your playing. 0 = off.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.playbackVelocity",
    source: "app",
    kind: "number",
    min: 10,
    max: 150,
    step: 5,
    label: "Playback loudness",
    description: "Velocity of played-back notes as a percent of the song's own.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.accompany",
    source: "app",
    kind: "bool",
    label: "Play the other hand",
    description: "While you practise one hand, the app plays the other (on your keyboard or the computer). Off by default: nothing plays unless you choose Listen. It never counts as your playing.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.guideVelocity",
    source: "app",
    kind: "number",
    min: 0,
    max: 100,
    step: 5,
    label: "Play my hand quietly (guide)",
    description: "Also play the hand you are practising at this percent loudness, as a guide. 0 = off.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.countIn",
    source: "app",
    kind: "bool",
    label: "Count-in",
    description: "One measure of clicks before each pass in Listen and Play along.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.metronome",
    source: "app",
    kind: "bool",
    label: "Metronome",
    description: "Click on every beat while the song plays.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.loop",
    source: "app",
    kind: "bool",
    label: "Loop the selection",
    description: "Repeat the selected measures until you stop (or for Repeats passes).",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.loopRepeats",
    source: "app",
    kind: "number",
    min: 0,
    max: 50,
    step: 1,
    label: "Repeats",
    description: "Passes before the loop stops. 0 = until you stop.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.restSeconds",
    source: "app",
    kind: "number",
    min: 0,
    max: 10,
    step: 0.5,
    label: "Rest between repeats",
    description: "Seconds of pause between loop passes.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.autoAdvance",
    source: "app",
    kind: "bool",
    label: "Move on when mastered",
    description: "After a pass at 100% tempo at the target accuracy, select the next section.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.keyDetails",
    source: "app",
    kind: "bool",
    label: "Key panel expanded",
    description: "Show the whole scale, why notes are named as they are, and every sounding note's place in the scale under Key in the falling-notes side panel.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.groupLines",
    source: "app",
    kind: "choice",
    label: "Measure markers",
    description: "Every few measures the falling notes show a thicker barline with the measure number on the right, so you can keep your place.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "0", label: "Off" },
      { value: "2", label: "Every 2 measures" },
      { value: "4", label: "Every 4 measures" },
      { value: "8", label: "Every 8 measures" },
    ],
  },
  {
    id: "learn.clickOutput",
    source: "app",
    kind: "choice",
    label: "Count-in and click sound on",
    description: "Where the count-in and metronome clicks sound: the computer, your keyboard (General MIDI woodblocks on channel 10, when its output is open), or both.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "both", label: "Computer and keyboard" },
      { value: "computer", label: "Computer" },
      { value: "keyboard", label: "Keyboard" },
    ],
  },
  {
    id: "learn.scrollSkip",
    source: "app",
    kind: "bool",
    label: "Scroll to skip",
    description: "Scrolling on the falling notes skips through the selection (down = ahead) in every mode. It pauses and stays paused; Play (or your first note in Wait for me) goes on from there. A pass started after skipping does not count toward progress.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.fullscreenArrows",
    source: "app",
    kind: "bool",
    label: "Arrow keys skip in full screen",
    description: "In full screen, Up skips a measure ahead and Down a measure back (pausing, like scrolling).",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.loopLineGrabPx",
    source: "app",
    kind: "number",
    min: 8,
    max: 160,
    step: 4,
    label: "Loop end line double-click reach (px)",
    description: "Double-clicking within this distance of the loop end line adds the next measure (farther away, double-click toggles full screen).",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.chordLabels",
    source: "app",
    kind: "choice",
    label: "Chord labels on the falling notes",
    description: "In chord charts (Play along: Practice progressions), each chord's name and its number in the key (Am · vi) fall with it, just right of its top note.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "both", label: "Name and number" },
      { value: "name", label: "Name (Am)" },
      { value: "numeral", label: "Number (vi)" },
      { value: "off", label: "Off" },
    ],
  },
  {
    id: "learn.spaceKey",
    source: "app",
    kind: "bool",
    label: "Space plays and pauses",
    description: "On the Play along pages, Space plays / pauses and Shift+Space restarts the selection (instead of the looper's play / stop). Off: Space keeps its app-wide meaning; K still plays / pauses.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.openSelection", source: "app", kind: "choice", label: "Selection when a song opens", description: "What is selected when a song or practice exercise opens: the whole piece, the selection you left it with, or its first section.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "all", label: "Whole piece" }, { value: "remembered", label: "Last selection" }, { value: "firstSection", label: "First section" }],
  },
  {
    id: "learn.countInEveryLoop",
    source: "app",
    kind: "bool",
    label: "Count in before every loop",
    description: "Off: the count-in plays only when you start; looping keeps going without one. On: it counts in before every repeat.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.play.changeGraceMs",
    source: "app",
    kind: "number",
    min: 0,
    max: 500,
    step: 10,
    label: "Play along: chord change allowance (ms)",
    description: "Extra late time for notes right after your hand moves to a new chord or position (or leaps a 5th or more). Landing inside it counts as on time; how long you took is shown as chord-change speed. 150 ms suits an advanced player; raise it while learning the changes.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.play.changeDrill",
    source: "app",
    kind: "bool",
    label: "Chord change drill",
    description: "Each Play along pass at or above the target accuracy shrinks the chord change allowance by a step, so the changes have to get quicker (alongside the tempo ladder).",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.play.changeDrillStepMs",
    source: "app",
    kind: "number",
    min: 5,
    max: 100,
    step: 5,
    label: "Chord change drill step (ms)",
    description: "How much the chord change drill shrinks the allowance after a good pass.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.play.changeDrillMinMs",
    source: "app",
    kind: "number",
    min: 0,
    max: 300,
    step: 10,
    label: "Chord change drill floor (ms)",
    description: "The chord change drill never shrinks the allowance below this.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.nextAction",
    source: "app",
    kind: "choice",
    label: "Full-screen Next goes to",
    description: "What the full-screen Next button does: the next section, or forward by as many measures as are selected now (right-click it for either).",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "section", label: "Next section" },
      { value: "shift", label: "Forward by the selection's length" },
    ],
  },
  {
    id: "learn.loopLine",
    source: "app",
    kind: "bool",
    label: "Show where the loop ends",
    description: "While Loop is on, a bold line falls with the notes at the end of the selection, so you can see the turnaround coming.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.color.loopEnd",
    source: "app",
    kind: "color",
    label: "Loop end line colour",
    description: "Colour of the loop end line on the falling notes.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.sectionMode",
    source: "app",
    kind: "choice",
    label: "Split songs into",
    description: "Motifs: sections start where the music repeats or breathes (rests, long notes, cadences), so each loop is a musical phrase, labelled A, A′, B… by how alike they sound. Measures: equal chunks of Section size.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "motifs", label: "Motifs (musical phrases)" },
      { value: "measures", label: "Equal chunks of measures" },
    ],
  },
  {
    id: "learn.motif.preferMeasures",
    source: "app",
    kind: "number",
    min: 1,
    max: 8,
    step: 1,
    label: "Motif length to aim for",
    description: "The phrase length (measures) the motif split leans towards when the music does not clearly decide.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.motif.minMeasures",
    source: "app",
    kind: "number",
    min: 1,
    max: 8,
    step: 1,
    label: "Shortest motif",
    description: "No motif section is shorter than this many measures (a marked part shorter than this stays whole).",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.motif.maxMeasures",
    source: "app",
    kind: "number",
    min: 2,
    max: 16,
    step: 1,
    label: "Longest motif",
    description: "No motif section is longer than this many measures.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.chunkMeasures",
    source: "app",
    kind: "choice",
    label: "Section size",
    description: "Length of the automatic sections when a song has no named sections.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "2", label: "2 measures" },
      { value: "4", label: "4 measures" },
      { value: "8", label: "8 measures" },
    ],
  },
  {
    id: "learn.useMarkers",
    source: "app",
    kind: "bool",
    label: "Use the song's section names",
    description: "Songs with markers (Intro, Verse, Chorus…) are split there instead of into equal chunks.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.ladder.enabled",
    source: "app",
    kind: "bool",
    label: "Raise the tempo as I improve",
    description: "After enough good passes in a row, the tempo goes up a step.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.ladder.target",
    source: "app",
    kind: "number",
    min: 50,
    max: 100,
    step: 1,
    label: "Good pass: accuracy at least",
    description: "Accuracy (percent) a pass needs to count toward the next tempo step.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.ladder.reps",
    source: "app",
    kind: "number",
    min: 1,
    max: 10,
    step: 1,
    label: "Good passes per step",
    description: "Good passes in a row before the tempo rises.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.ladder.step",
    source: "app",
    kind: "number",
    min: 1,
    max: 25,
    step: 1,
    label: "Tempo step",
    description: "Percent added to the tempo at each step (up to 100%).",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.wait.earlyMs",
    source: "app",
    kind: "number",
    min: 0,
    max: 1500,
    step: 50,
    label: "Wait: accept keys early (ms)",
    description: "In Wait for me, a note can be played this long before its bar reaches the line.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.wait.requireHeld",
    source: "app",
    kind: "bool",
    label: "Wait: hold chords together",
    description: "In Wait for me, every note of a chord must be down together before the music moves on (you may still roll it). Off: each note only has to be struck once.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.wait.onMistake",
    source: "app",
    kind: "choice",
    label: "Wait: on a mistake",
    description: "What Wait for me does on a wrong key. Wait for the right key; Go back (how far: Back on mistake goes to), one jump per mistake, and wrong keys while you find your place again are not counted; or Keep going: a wrong key still counts as your attempt and the music moves on (mistakes are counted).",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "wait", label: "Wait for the right key" },
      { value: "back", label: "Go back" },
      { value: "keep", label: "Keep going" },
    ],
  },
  {
    id: "learn.wait.backTo",
    source: "app",
    kind: "choice",
    label: "Back on mistake goes to",
    description: "How far a wrong key sends Wait for me back: a few beats (Beats back on mistake), the start of the measure, or the start of the selection (the song's start when nothing smaller is selected). The resets never go further back when you are already on their first note.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "beats", label: "A few beats" },
      { value: "measure", label: "Start of the measure" },
      { value: "start", label: "Start of the selection" },
    ],
  },
  {
    id: "learn.wait.backBeats",
    source: "app",
    kind: "number",
    min: 1,
    max: 8,
    step: 1,
    label: "Beats back on mistake",
    description: "How many beats Back on mistake goes back (from the beat of the note you missed; never before the selection).",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.wait.autoStart",
    source: "app",
    kind: "bool",
    label: "Wait: start when I play",
    description: "In Wait for me, playing the first note of the selection starts it (no Start needed), and playing the awaited note resumes a paused pass. Other keys do nothing.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.wait.strict",
    source: "app",
    kind: "bool",
    label: "Wait: only when all right",
    description: "In Wait for me, the music moves on only when exactly the right keys are down: a wrong key held at the same time stops it until you let go. Keys still sounding from earlier notes are fine.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.play.windowMs",
    source: "app",
    kind: "number",
    min: 60,
    max: 500,
    step: 10,
    label: "Play along: timing window (ms)",
    description: "How far (real milliseconds) from its time a key can be and still count for a note.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.play.perfectMs",
    source: "app",
    kind: "number",
    min: 20,
    max: 200,
    step: 5,
    label: "Play along: on-time window (ms)",
    description: "Hits within this are on time; others are early or late.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.theory",
    source: "app",
    kind: "bool",
    label: "Show harmony",
    description: "Show the chord at the playhead (root, quality, inversion, intervals, Roman numeral) in the side panel.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.sidebar",
    source: "app",
    kind: "bool",
    label: "Side panel",
    description: "Show progress, harmony and settings beside the falling notes.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.otherHandBars",
    source: "app",
    kind: "choice",
    label: "Other hand while practising one",
    description: "Practising one hand: hide the other hand's falling notes and key lights (you still hear it if Other hand is on), or show them dimmed.",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "hide", label: "Hide" },
      { value: "dim", label: "Show dimmed" },
    ],
  },
  {
    id: "learn.scoreKeyboard", source: "app", kind: "choice", label: "Keyboard with sheet music", description: "With sheet music alone the point is reading: Hidden removes the keyboard; What you played shows only the keys you press, and the right key only after a mistake; Guide lights the next notes as with falling notes.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "played", label: "What you played" }, { value: "hidden", label: "Hidden" }, { value: "guide", label: "Guide (lit next notes)" }],
  },
  {
    id: "learn.coach.wrongRateSlower", source: "app", kind: "number", min: 0, max: 50, step: 1, label: "Coach: slow down when wrong keys reach", description: "After a pass, the coach suggests slowing down when wrong keys are at least this % of the notes.", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.coach.changeSlowMs", source: "app", kind: "number", min: 50, max: 1000, step: 10, label: "Coach: late chord changes", description: "Chord / hand-position changes landing this many ms late on average count as slow transitions: slow down and loop the slowest change.", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.coach.timingOk", source: "app", kind: "number", min: 0, max: 100, step: 1, label: "Coach: timing good enough", description: "In Play, timing below this % in time suggests slowing down.", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.coach.roughAccuracy", source: "app", kind: "number", min: 0, max: 100, step: 1, label: "Coach: rough pass below", description: "Note accuracy below this % is a rough pass: much slower, Wait for me, loop the trouble spot.", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.coach.greatAccuracy", source: "app", kind: "number", min: 50, max: 100, step: 1, label: "Coach: great pass from", description: "Note accuracy from this % (with few wrong keys and good changes) is a great pass: faster, next step or a new key.", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.coach.slowerStep", source: "app", kind: "number", min: 5, max: 50, step: 5, label: "Coach: slow-down step", description: "Tempo points the coach takes off (twice this for a rough pass).", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.coach.fasterStep", source: "app", kind: "number", min: 5, max: 50, step: 5, label: "Coach: speed-up step", description: "Tempo points the coach adds after a great pass.", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.coach.feedback", source: "app", kind: "bool", label: "Feedback after each pass", description: "Outside guided lessons too, Fundamentals shows how the pass went (great / good / getting there / rough), why (wrong keys, late chord changes, timing) and what to do next.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.coach.hideSeconds", source: "app", kind: "number", min: 0, max: 30, step: 1, label: "Feedback hides after (s)", description: "Starting to play hides the feedback card. While looping (no stop between passes) it hides after this many seconds; 0 keeps it until you start again.", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.coach.auto", source: "app", kind: "bool", label: "Coach adjusts automatically", description: "After each pass in Fundamentals, apply the coach's suggestion (slower, faster, Play, Wait for me) before the next one; the card says what changed. Off: the suggestions are buttons only.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.noteLabelMaxPx", source: "app", kind: "number", min: 10, max: 32, step: 1, label: "Note name size on falling notes", description: "The largest size for note names on the falling bars; names shrink to fit narrow bars. Fingers show in a round badge above the name.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.tempoMax", source: "app", kind: "number", min: 110, max: 400, step: 10, label: "Fastest tempo (%)", description: "How far above the written tempo the play-along tempo can go (slider, − / = keys, the full-screen stepper and the coach).", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.fullscreenHeader", source: "app", kind: "bool", label: "Header in full screen", description: "A thin line on top in full screen: the exercise and key with quick controls, the chord now (name and numeral) and next, the chord you are holding, the measure, mode and tempo.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.fullscreenLearnOpen", source: "app", kind: "bool", label: "Learn panel open in full screen", description: "Generated exercises show a Learn pill in full screen; on keeps its panel (the exercise, the key, what to practise and the chord you are playing) open.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.fullscreenHelp",
    source: "app",
    kind: "bool",
    label: "Help pill in full screen",
    description: "In full screen (no side panel), a small Help pill appears after a pass with mistakes; it opens the feedback and suggestion (e.g. try again slower, with Do that).",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
  },
  {
    id: "learn.helpPauses",
    source: "app",
    kind: "bool",
    label: "Opening Help pauses",
    description: "Opening the full-screen Help box pauses the music (a looping pass) so you can read it.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.doubleClickFullscreen",
    source: "app",
    kind: "bool",
    label: "Double-click for full screen",
    description: "Double-click the falling notes to practise full screen (only the notes, the keyboard and the controls). Double-click again or press Esc to leave.",
    category: "Falling notes",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "learn.fullscreenWindow",
    source: "app",
    kind: "bool",
    label: "Full screen fills the display",
    description: "On: full-screen practice also puts the app window into macOS full screen. Off: it fills the app window only.",
    category: "Falling notes",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "learn.exercise.type", source: "app", kind: "choice", label: "Practice exercise", description: "The generated material shown on Play along: Practice.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "scale", label: "Scale" }, { value: "arpeggio", label: "Arpeggio" }, { value: "progression", label: "Chord progression" }, { value: "song", label: "A song's chords" }],
  },
  {
    id: "learn.exercise.tonic", source: "app", kind: "number", min: 0, max: 11, step: 1, label: "Exercise key", description: "Pitch class of the generated scale or progression (0 = C, 11 = B).", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.exercise.everyKey", source: "app", kind: "bool", label: "Every key", description: "Scales and arpeggios: play the exercise in all twelve keys around the circle of fifths, one section per key.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.exercise.everyType", source: "app", kind: "bool", label: "Every scale / chord type", description: "Scales: play every scale type on the key one after another. Arpeggios: major, minor and dominant 7th in turn. One section each.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.exercise.scaleKind", source: "app", kind: "choice", label: "Exercise scale", description: "Scale or mode generated for keyboard practice.", category: "Falling notes", tier: "daily", scope: "app",
    options: [
      ["major", "Major"], ["naturalMinor", "Natural minor"], ["harmonicMinor", "Harmonic minor"], ["melodicMinor", "Melodic minor"],
      ["dorian", "Dorian"], ["phrygian", "Phrygian"], ["lydian", "Lydian"], ["mixolydian", "Mixolydian"], ["locrian", "Locrian"],
      ["majorPentatonic", "Major pentatonic"], ["minorPentatonic", "Minor pentatonic"], ["blues", "Blues"], ["chromatic", "Chromatic"],
    ].map(([value, label]) => ({ value, label })),
  },
  {
    id: "learn.exercise.octaves", source: "app", kind: "choice", label: "Exercise octaves", description: "One or two octaves for generated scales and arpeggios.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "1", label: "1 octave" }, { value: "2", label: "2 octaves" }],
  },
  {
    id: "learn.exercise.hands", source: "app", kind: "choice", label: "Exercise hands", description: "Generate the right hand, left hand one octave lower, or parallel octaves in both hands.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "right", label: "Right" }, { value: "left", label: "Left" }, { value: "both", label: "Both" }],
  },
  {
    id: "learn.exercise.noteValue", source: "app", kind: "choice", label: "Exercise note value", description: "Rhythmic value used by generated scale and arpeggio notes.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "quarter", label: "Quarter notes" }, { value: "eighth", label: "Eighth notes" }, { value: "sixteenth", label: "Sixteenth notes" }],
  },
  {
    id: "learn.exercise.direction", source: "app", kind: "choice", label: "Scale direction", description: "Generate a scale ascending, descending, or in both directions.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "up", label: "Up" }, { value: "down", label: "Down" }, { value: "upDown", label: "Up and down" }],
  },
  {
    id: "learn.exercise.chordRoot", source: "app", kind: "choice", label: "Arpeggio root", description: "Written root of the generated chord arpeggio.", category: "Falling notes", tier: "daily", scope: "app",
    options: ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"].map((value) => ({ value, label: value.replace("b", "♭").replace("#", "♯") })),
  },
  {
    id: "learn.exercise.chordQuality", source: "app", kind: "choice", label: "Arpeggio chord", description: "Chord quality used for the generated arpeggio.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "major", label: "Major" }, { value: "minor", label: "Minor" }, { value: "dominant-7", label: "Dominant 7" }],
  },
  {
    id: "learn.exercise.inversions", source: "app", kind: "choice", label: "Arpeggio inversions", description: "Practise every valid inversion or one selected position.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "all", label: "All inversions" }, { value: "0", label: "Root position" }, { value: "1", label: "1st inversion" }, { value: "2", label: "2nd inversion" }, { value: "3", label: "3rd inversion" }],
  },
  {
    id: "learn.exercise.progressionHands",
    source: "app",
    kind: "choice",
    label: "Chord chart hands",
    description: "Which hand you play in chord progressions and song chords: both, right (the chords) or left (the bass). The other hand still shows and can play for you (Other hand).",
    category: "Falling notes",
    tier: "daily",
    scope: "app",
    options: [
      { value: "both", label: "Both" },
      { value: "right", label: "Right (chords)" },
      { value: "left", label: "Left (bass)" },
    ],
  },
  {
    id: "learn.exercise.progression", source: "app", kind: "choice", label: "Chord progression", description: "Common progression generated as one chord per measure.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "I-V-vi-IV", label: "I–V–vi–IV" }, { value: "ii-V-I", label: "ii–V–I" }, { value: "I-vi-IV-V", label: "I–vi–IV–V" }, { value: "12-bar-blues", label: "12-bar blues" }, { value: "i-VI-III-VII", label: "i–VI–III–VII" }, { value: "custom", label: "Custom…" }],
  },
  {
    id: "learn.exercise.leftHand", source: "app", kind: "choice", label: "Progression left hand", description: "Play a held bass root or a root–fifth–octave broken-chord pattern.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "root", label: "Bass root" }, { value: "broken", label: "Broken chord" }],
  },
  {
    id: "learn.exercise.qpm", source: "app", kind: "number", min: 30, max: 180, step: 5, label: "Exercise tempo", description: "Quarter-note tempo of generated practice material before the learning page's tempo percentage is applied.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.fundamentals.stage", source: "app", kind: "choice", label: "Fundamentals stage", description: "Learn introduces the idea; Drill repeats it; Test removes predictability; Integrate combines it with earlier skills.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "all", label: "All stages" }, { value: "learn", label: "Learn" }, { value: "drill", label: "Drill" }, { value: "test", label: "Test" }, { value: "integrate", label: "Integrate" }],
  },
  {
    id: "learn.fundamentals.tonic", source: "app", kind: "number", min: 0, max: 11, step: 1, label: "Fundamentals tonic", description: "Pitch class of the generated Fundamentals exercise (0 = C, 11 = B).", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.fundamentals.scaleKind", source: "app", kind: "choice", label: "Fundamentals scale", description: "Scale system used by the selected Fundamentals exercise.", category: "Falling notes", tier: "daily", scope: "app",
    options: [
      ["major", "Major"], ["naturalMinor", "Natural minor"], ["harmonicMinor", "Harmonic minor"], ["melodicMinor", "Melodic minor"],
      ["dorian", "Dorian"], ["phrygian", "Phrygian"], ["lydian", "Lydian"], ["mixolydian", "Mixolydian"], ["locrian", "Locrian"],
      ["majorPentatonic", "Major pentatonic"], ["minorPentatonic", "Minor pentatonic"], ["blues", "Blues"], ["chromatic", "Chromatic"],
    ].map(([value, label]) => ({ value, label })),
  },
  {
    id: "learn.fundamentals.difficulty", source: "app", kind: "choice", label: "Fundamentals difficulty", description: "Controls register, phrase complexity and variation without locking any exercise.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "beginner", label: "Beginner" }, { value: "developing", label: "Developing" }, { value: "intermediate", label: "Intermediate" }, { value: "advanced", label: "Advanced" }],
  },
  {
    id: "learn.fundamentals.hands", source: "app", kind: "choice", label: "Fundamentals hands", description: "Generate a right-hand, left-hand or two-hand version when the exercise supports it.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "right", label: "Right" }, { value: "left", label: "Left" }, { value: "both", label: "Both" }],
  },
  {
    id: "learn.fundamentals.qpm", source: "app", kind: "number", min: 30, max: 200, step: 5, label: "Fundamentals tempo", description: "Base quarter-note tempo before the player tempo percentage is applied.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.fundamentals.meter", source: "app", kind: "choice", label: "Fundamentals meter", description: "Written time signature and main-beat grouping for generated measures, count-in and metronome clicks.", category: "Falling notes", tier: "daily", scope: "app",
    options: ["4/4", "3/4", "2/4", "6/8", "9/8", "12/8", "5/4", "7/8"].map((value) => ({ value, label: value })),
  },
  {
    id: "learn.fundamentals.seed", source: "app", kind: "number", min: 1, max: 2147483647, step: 1, editable: true, label: "Fundamentals variation seed", description: "Replay keeps this seed; Regenerate chooses a new one so the same configuration can produce a new deterministic variation.", category: "Falling notes", tier: "internal", scope: "app",
  },
  {
    id: "learn.fundamentals.advanced", source: "app", kind: "bool", label: "Show Fundamentals advanced controls", description: "Shows only the advanced options supported by the selected exercise.", category: "Falling notes", tier: "internal", scope: "app",
  },
  {
    id: "learn.fundamentals.octaveRange", source: "app", kind: "choice", label: "Fundamentals octave range", description: "Number of octaves available to applicable generated exercises.", category: "Falling notes", tier: "advanced", scope: "app",
    options: [{ value: "1", label: "1 octave" }, { value: "2", label: "2 octaves" }, { value: "3", label: "3 octaves" }],
  },
  {
    id: "learn.fundamentals.direction", source: "app", kind: "choice", label: "Fundamentals direction", description: "Generate ascending, descending or both directions when supported.", category: "Falling notes", tier: "advanced", scope: "app",
    options: [{ value: "up", label: "Ascending" }, { value: "down", label: "Descending" }, { value: "both", label: "Both" }],
  },
  {
    id: "learn.fundamentals.subdivision", source: "app", kind: "choice", label: "Fundamentals subdivision", description: "Rhythmic subdivision used independently from the pitch pattern when supported.", category: "Falling notes", tier: "advanced", scope: "app",
    options: [{ value: "whole", label: "Whole" }, { value: "half", label: "Half" }, { value: "quarter", label: "Quarter" }, { value: "eighth", label: "Eighth" }, { value: "triplet", label: "Triplet" }, { value: "sixteenth", label: "Sixteenth" }, { value: "swing", label: "Swing eighths" }],
  },
  {
    id: "learn.fundamentals.measures", source: "app", kind: "number", min: 4, max: 16, step: 1, label: "Fundamentals measures", description: "Length of generated exercises; presets default between four and sixteen measures.", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.fundamentals.ordering", source: "app", kind: "choice", label: "Fundamentals ordering", description: "Use the concept's teaching order or a deterministic seeded shuffle.", category: "Falling notes", tier: "advanced", scope: "app",
    options: [{ value: "sequential", label: "Sequential" }, { value: "random", label: "Randomized" }],
  },
  {
    id: "learn.fundamentals.accompaniment", source: "app", kind: "choice", label: "Fundamentals accompaniment", description: "Generated supporting part, routed through the existing player and Other hand behavior.", category: "Falling notes", tier: "advanced", scope: "app",
    options: [{ value: "none", label: "None" }, { value: "roots", label: "Bass roots" }, { value: "chords", label: "Block chords" }, { value: "broken", label: "Broken chords" }, { value: "arpeggio", label: "Arpeggio" }],
  },
  {
    id: "learn.fundamentals.texture", source: "app", kind: "choice", label: "Fundamentals texture", description: "How progression exercises are played: whole-note chords, repeated quarters, broken chords, arpeggios, LH roots with RH chords, or LH chords with a RH melody.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "block", label: "Whole-note chords" }, { value: "quarters", label: "Quarter-note chords" }, { value: "broken", label: "Broken chords" }, { value: "arpeggio", label: "Arpeggios" }, { value: "lhRootsRhChords", label: "LH roots, RH chords" }, { value: "lhChordsRhMelody", label: "LH chords, RH melody" }],
  },
  {
    id: "learn.fundamentals.voicing", source: "app", kind: "choice", label: "Fundamentals voicing", description: "Root position, the inversions a progression prescribes (v6, iv6 …), or the closest voicing to the previous chord.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "root", label: "Root position" }, { value: "prescribed", label: "Prescribed inversions" }, { value: "closest", label: "Closest voicing" }],
  },
  {
    id: "learn.fundamentals.holdCommonTones", source: "app", kind: "bool", label: "Hold common tones", description: "In chord progressions, a note shared by two chords in a row is held instead of played again.", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.fundamentals.display", source: "app", kind: "choice", label: "Fundamentals view", description: "Automatic: each exercise picks sheet music (easy reading), falling notes (harder material) or both (a regular glimpse of the score). Or always use one view. Right-click the notes to change it.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "auto", label: "Automatic" }, { value: "score", label: "Sheet music" }, { value: "falling", label: "Falling notes" }, { value: "both", label: "Both" }],
  },
  {
    id: "learn.fundamentals.changeAfter", source: "app", kind: "number", min: 0, max: 20, step: 1, label: "Change after loops", description: "While looping, change the exercise after this many whole passes (0 = keep looping the same one). What changes is set by Change to.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.fundamentals.changeMode", source: "app", kind: "choice", label: "Change to", description: "Smart: shape drills (scales, chords, arpeggios, intervals) move to the next key round the circle of fifths; musical exercises (progressions, melodies, rhythm) get new notes first, then a new key. New notes: same key, new variation. Next key: circle of fifths. Mix it up: random key and new notes. Next step: the next lesson step or exercise.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "smart", label: "Smart" }, { value: "variation", label: "New notes, same key" }, { value: "key", label: "Next key (circle of fifths)" }, { value: "mix", label: "Mix it up" }, { value: "next", label: "Next step" }],
  },
  {
    id: "learn.fundamentals.atEnd", source: "app", kind: "choice", label: "At the end of an exercise", description: "Loop the exercise, or continue to the next lesson (the course order, else the next exercise in the module) and start it.", category: "Falling notes", tier: "daily", scope: "app",
    options: [{ value: "loop", label: "Loop" }, { value: "next", label: "Continue to next" }],
  },
  {
    id: "learn.fundamentals.judging", source: "app", kind: "choice", label: "Fundamentals judging", description: "Judge each exercise its own way (any octave for chord tones, any key for rhythm, extra notes free in improvisation) or always require the exact keys.", category: "Falling notes", tier: "advanced", scope: "app",
    options: [{ value: "exercise", label: "Per exercise" }, { value: "exact", label: "Exact keys" }],
  },
  {
    id: "learn.fundamentals.melodyComplexity", source: "app", kind: "choice", label: "Fundamentals melody complexity", description: "Controls motif development, leaps and chromatic approaches in applicable exercises.", category: "Falling notes", tier: "advanced", scope: "app",
    options: [{ value: "simple", label: "Simple" }, { value: "moderate", label: "Moderate" }, { value: "complex", label: "Complex" }],
  },
  {
    id: "learn.fundamentals.noteNames", source: "app", kind: "bool", label: "Fundamentals note names", description: "Show generated key-aware note-name hints independently of the practice mode.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "learn.fundamentals.fingerings", source: "app", kind: "bool", label: "Fundamentals fingerings", description: "Show conventional fingering next to note names: major and minor scales (one and two octaves) and triad, dominant 7th and diminished 7th arpeggios, from the fingering research (verified or single-source entries). Patterns without a standard fingering show none.", category: "Falling notes", tier: "advanced", scope: "app",
  },
  {
    id: "learn.fundamentals.conceptLabels", source: "app", kind: "bool", label: "Fundamentals concept labels", description: "Show the current chord, Roman numeral, scale degree or interval when the exercise supplies it.", category: "Falling notes", tier: "daily", scope: "app",
  },
  {
    id: "ui.presetSearchThreshold", source: "app", kind: "number", min: 0, max: 200, step: 1, label: "Search box on card pages after", description: "Card pages (Play along: Practice presets, Fundamentals Browse) show a keyword search when they have more cards than this. Search accepts words in any order, partial words and small typos.", category: "Interface", tier: "advanced", scope: "app",
  },
  {
    id: "ui.settingsShortcut",
    source: "app",
    kind: "choice",
    label: "D opens",
    description: "What the D key opens: every setting in the full settings window, or the quick settings sheet. Press D again to close it.",
    category: "Navigation",
    tier: "preferences",
    scope: "app",
    options: [
      { value: "full", label: "Full settings" },
      { value: "sheet", label: "Quick settings sheet" },
    ],
  },
  {
    id: "hardware.midiAutoOpen",
    source: "app",
    kind: "bool",
    label: "Open MIDI inputs automatically",
    description: "Open every MIDI keyboard or controller as soon as it is connected, so it works on every page without a trip to Settings. A port you close by hand stays closed until you open it again.",
    category: "Audio input",
    tier: "preferences",
    scope: "app",
  },
  {
    id: "hardware.midiMonitorKeys",
    source: "app",
    kind: "choice",
    label: "MIDI monitor keyboard",
    description: "Key range of the held-note keyboard under the MIDI inputs (settings drawer).",
    category: "Audio input",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "25", label: "25 keys (C3–C5)" },
      { value: "37", label: "37 keys (C3–C6)" },
      { value: "49", label: "49 keys (C2–C6)" },
      { value: "61", label: "61 keys (C2–C7)" },
      { value: "76", label: "76 keys (E1–G7)" },
      { value: "88", label: "88 keys (A0–C8)" },
    ],
  },
  {
    id: "score.falling.lookaheadSeconds",
    source: "app",
    kind: "number",
    min: 1,
    max: 12,
    step: 0.5,
    label: "Falling notes: seconds shown",
    description: "How many seconds of music fall above the keyboard in the Falling notes view. Fewer seconds make longer, faster bars.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.falling.noteColors",
    source: "app",
    kind: "bool",
    inherits: "keyboard.noteColors",
    label: "Falling notes: note colours",
    description: "Colour each falling bar with its C–B note colour. Off uses the accent colour. Follows the app-wide keyboard note colours unless set here.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.falling.noteNames",
    source: "app",
    kind: "bool",
    label: "Falling notes: note names",
    description: "Write the note name at the foot of each falling bar (spelled in the piece's key).",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.falling.height",
    source: "app",
    kind: "number",
    min: 160,
    max: 640,
    step: 20,
    label: "Falling notes: height",
    description: "Height (px) of the falling-notes area above the keyboard.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.hotkeys.midi",
    source: "app",
    kind: "bool",
    label: "Control keys on the MIDI keyboard",
    description: "Notes the song does not use act as Back, Forward, Start/stop and Loop while following with MIDI. They are never scored.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.hotkeys.keys",
    source: "app",
    kind: "bool",
    label: "Control keys on the computer keyboard",
    description: "[ and ] move back and forward one measure, K starts or stops, L sets a loop (start, end, clear).",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.hotkeys.backNote",
    source: "app",
    kind: "number",
    min: 0,
    max: 127,
    step: 1,
    label: "Back key",
    description: "MIDI note that moves back one measure in Play along. 0 = automatic (one of the lowest white keys the song does not use). Use Learn to press the key instead.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.hotkeys.forwardNote",
    source: "app",
    kind: "number",
    min: 0,
    max: 127,
    step: 1,
    label: "Forward key",
    description: "MIDI note that moves forward one measure in Play along. 0 = automatic (one of the lowest white keys the song does not use). Use Learn to press the key instead.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.hotkeys.pauseNote",
    source: "app",
    kind: "number",
    min: 0,
    max: 127,
    step: 1,
    label: "Start/stop key",
    description: "MIDI note that starts or stops following in Play along. 0 = automatic (one of the lowest white keys the song does not use). Use Learn to press the key instead.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.hotkeys.loopNote",
    source: "app",
    kind: "number",
    min: 0,
    max: 127,
    step: 1,
    label: "Loop key",
    description: "MIDI note that marks a loop start, then its end, then clears the loop in Play along. 0 = automatic (one of the lowest white keys the song does not use). Use Learn to press the key instead.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.loopRepeats",
    source: "app",
    kind: "number",
    min: 0,
    max: 50,
    step: 1,
    label: "Loop repeats",
    description: "How many times a looped selection is played before following stops. 0 loops until you stop.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  {
    id: "score.zoomMode",
    source: "app",
    kind: "choice",
    label: "Score size",
    description: "Fit scales the sheet so a short piece or selection fills the width (up to the largest fit size); Fixed always uses the score size.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
    options: [
      { value: "fit", label: "Fit the notes" },
      { value: "fixed", label: "Fixed size" },
    ],
  },
  {
    id: "score.zoomFitMax",
    source: "app",
    kind: "number",
    min: 1,
    max: 3,
    step: 0.1,
    label: "Largest fit size",
    description: "Fit never draws the sheet larger than this many times the normal size.",
    category: "Sheet music",
    tier: "advanced",
    scope: "app",
  },
  // ---- Target contour (session/contour.ts, voiceloop-analysis contour.rs; REQUESTS_2026-12-09 #1, #2) ----
  // The practice.scoring.* values go to the engine's ScoringConfig (practice/contourScoring.ts).
  {
    id: "practice.scoring.model", source: "app", kind: "choice",
    options: [
      { value: "contour", label: "Pitch curve" },
      { value: "notes", label: "Note by note" },
    ],
    label: "Score by",
    description: "Pitch curve: your voice is compared with the reference curve moment by moment, so sliding between notes is not an error. Note by note: each sung note is matched to a reference note and judged on its centre (for exact-note drills).",
    category: "Practice", tier: "daily", scope: "app",
  },
  {
    id: "practice.scoring.contourTarget", source: "app", kind: "choice",
    options: [
      { value: "curve", label: "As sung" },
      { value: "centredCurve", label: "Centred on notes" },
      { value: "steps", label: "Exact notes" },
    ],
    label: "Curve to match",
    description: "Pitch-curve scoring of a recorded reference: its curve as sung (slides, vibrato and all), the same curve with each note moved onto its semitone, or exact notes as steps. Generated scales always use their own steps and glides.",
    category: "Practice", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scoring.alignment", source: "app", kind: "choice",
    options: [
      { value: "auto", label: "Automatic" },
      { value: "dtw", label: "Follow my timing" },
      { value: "fixed", label: "Fixed time" },
    ],
    label: "Curve alignment",
    description: "How your take is lined up with the reference curve. Automatic uses fixed time when both were recorded with the click from the bar line, and follows your timing otherwise.",
    category: "Practice", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scoring.transitionWindowMs", source: "app", kind: "number", min: 0, max: 400, step: 10,
    label: "Note-change window",
    description: "Around each jump between notes (and each start or end of a note), this much time (ms) counts as a transition, scored at the transition weight.",
    category: "Practice", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scoring.transitionWeight", source: "app", kind: "number", min: 0, max: 1, step: 0.05,
    label: "Transition weight",
    description: "How much the moments inside a note-change window count (0 = ignored, 1 = like any other moment).",
    category: "Practice", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scoring.glideWeight", source: "app", kind: "number", min: 0, max: 1, step: 0.05,
    label: "Glide weight",
    description: "How much moments on a target glide count. They are scored against the curve, so 1 rewards following the glide.",
    category: "Practice", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scoring.residualSmoothMs", source: "app", kind: "number", min: 0, max: 500, step: 10,
    label: "Vibrato averaging",
    description: "Pitch-curve credit is taken on your distance from the curve averaged over this window (ms, within one note), so vibrato around the note is not counted as error. 0 scores every moment as it is.",
    category: "Practice", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scoring.dtwBandMs", source: "app", kind: "number", min: 50, max: 2000, step: 50,
    label: "Timing freedom",
    description: "When following your timing: how far (ms) your take may drift from an even stretch of the reference.",
    category: "Practice", tier: "internal", scope: "app",
  },
  {
    id: "practice.scoring.curveSmoothMs", source: "app", kind: "number", min: 0, max: 200, step: 10,
    label: "Reference curve smoothing",
    description: "Running-median window (ms) applied to a recorded reference curve before matching. Gaps stay gaps.",
    category: "Practice", tier: "internal", scope: "app",
  },
  {
    id: "practice.scoring.minCoverage", source: "app", kind: "number", min: 0, max: 1, step: 0.05,
    label: "Missed below",
    description: "A note sung for less than this share of its length counts as missed in pitch-curve scoring.",
    category: "Practice", tier: "internal", scope: "app",
  },
  {
    id: "practice.scale.glideCurve", source: "app", kind: "choice",
    options: [
      { value: "step", label: "Step" },
      { value: "linear", label: "Straight" },
      { value: "ease", label: "Smooth" },
      { value: "radius", label: "Rounded" },
    ],
    label: "Glide shape",
    description: "How the target moves from one scale note to the next: a jump, a straight slide, a smooth S-curve, or a straight slide with rounded corners. Tempo mode scores you against this curve; Wait mode draws it.",
    category: "Practice scales", tier: "daily", scope: "app",
  },
  {
    id: "practice.scale.glideLengthMode", source: "app", kind: "choice",
    options: [
      { value: "ms", label: "Milliseconds" },
      { value: "fraction", label: "Share of the note" },
    ],
    label: "Glide length in",
    description: "Give the glide length in milliseconds, or as a share of the shorter of the two notes.",
    category: "Practice scales", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scale.glideMs", source: "app", kind: "number", min: 0, max: 1000, step: 10,
    label: "Glide length",
    description: "How long (ms) each glide between notes takes. Never more than half of either note.",
    category: "Practice scales", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scale.glideFraction", source: "app", kind: "number", min: 0, max: 1, step: 0.05,
    label: "Glide share",
    description: "Glide length as a share of the shorter of the two notes (when the length is given as a share).",
    category: "Practice scales", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scale.glideRadius", source: "app", kind: "number", min: 0, max: 1, step: 0.05,
    label: "Corner rounding",
    description: "For the rounded shape: how much of the glide the two rounded corners take (0 = a straight slide, 1 = all curve).",
    category: "Practice scales", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scale.glidePlacement", source: "app", kind: "choice",
    options: [
      { value: "centred", label: "Across the change" },
      { value: "arrive", label: "Arrive on the beat" },
    ],
    label: "Glide timing",
    description: "Centre each glide on the note change, or finish it as the next note starts (leave early, arrive on time).",
    category: "Practice scales", tier: "advanced", scope: "app",
  },
  {
    id: "practice.scale.glideMaxGapMs", source: "app", kind: "number", min: 0, max: 2000, step: 50,
    label: "Join notes across gaps up to",
    description: "Notes separated by a longer silence (ms) are not joined by a glide; the silence stays a gap.",
    category: "Practice scales", tier: "internal", scope: "app",
  },
  // ---- Polish pass 2026-12-09 (contour follow-ups, explainers, Play along transport) ----
  {
    id: "practice.scoring.skipShare", source: "app", kind: "number", min: 0, max: 1, step: 0.05,
    label: "Left out: on a neighbour",
    description: "Pitch-curve scoring that follows your timing: a note whose sung part sits on the note before or after for at least this share was left out, and counts as missed rather than off. 0 turns this check off.",
    category: "Practice", tier: "internal", scope: "app",
  },
  {
    id: "practice.scoring.skipNeighbourCents", source: "app", kind: "number", min: 1, max: 200, step: 5,
    label: "Left out: neighbour within",
    description: "How close (cents) a sung pitch must be to the neighbouring note to count as that note for the left-out check.",
    category: "Practice", tier: "internal", scope: "app",
  },
  {
    id: "practice.scoring.skipMinSpan", source: "app", kind: "number", min: 0, max: 1, step: 0.05,
    label: "Left out: squeezed below",
    description: "Pitch-curve scoring that follows your timing: a note matched to less than this share of its expected length (a passing moment of a slide) was left out and counts as missed. 0 turns this check off.",
    category: "Practice", tier: "internal", scope: "app",
  },
  {
    id: "tuner.steady.showStats", source: "app", kind: "bool",
    label: "Steady: show steadiness numbers",
    description: "Steady: show your pitch averaged over a short window while you hold, and after each note its average offset and wobble (measured like Sing it back's pitch curve). Nothing fails either way.",
    category: "Voice", tier: "advanced", scope: "app",
  },
  {
    id: "score.loopSlowdownPercent", source: "app", kind: "number", min: 0, max: 50, step: 1,
    label: "Slow down each loop by",
    description: "Play along: each time a looped selection repeats, Listen and the click play this many percent (of the score's tempo) slower, down to the floor below. 0 keeps the tempo. Following still adapts to however fast you play.",
    category: "Sheet music", tier: "advanced", scope: "app",
  },
  {
    id: "score.loopSlowdownFloorPercent", source: "app", kind: "number", min: 10, max: 100, step: 5,
    label: "Slow down no further than",
    description: "Play along: the slowest tempo (percent of the score's) that slowing down per loop reaches.",
    category: "Sheet music", tier: "advanced", scope: "app",
  },
  {
    id: "score.falling.handColors", source: "app", kind: "bool",
    label: "Falling notes: colour by hand",
    description: "When the part has two staves (piano), bars from the upper staff take the right-hand colour and bars from the lower staff the left-hand colour, instead of note colours.",
    category: "Sheet music", tier: "advanced", scope: "app",
  },
  {
    id: "score.falling.rightHandColor", source: "app", kind: "color",
    label: "Right hand (upper staff)",
    description: "Falling-notes bar colour for the upper staff when colouring by hand.",
    category: "Sheet music", tier: "preferences", scope: "app",
  },
  {
    id: "score.falling.leftHandColor", source: "app", kind: "color",
    label: "Left hand (lower staff)",
    description: "Falling-notes bar colour for the lower staff when colouring by hand.",
    category: "Sheet music", tier: "preferences", scope: "app",
  },
  // ---- end polish pass ----
];

export const settingsByTier = (tier: SettingTier) => SETTINGS.filter((s) => s.tier === tier);
export const settingById = (id: string) => SETTINGS.find((s) => s.id === id);

// Study snapshots inherit these defaults when a field is added.
export const STUDY = {
 action:"Build chord",length:"Quarter",beats:1,steps:[] as {notes:number[],beats:number}[],
 notes:[60,64,67], root:"C",key:"C",scale:"major",view:"Chromatic",
 rings:1,branches:12,step:7,reverse:false,mirror:false,rotation:0,
 links:"Outline",color:"Accent",weight:1.4,opacity:0.65,
 seeds:"", bpm:90, play:"Block", trails:2,octaves:false,spin:false,particles:false,
 labels:"Names",showChord:true,formula:true,relationships:true,extensions:true,keyboard:true,
 left:true,right:true, source:""
}
export const STUDY_LIMITS={velocity:102,seconds:120,lengths:{Whole:4,Half:2,Quarter:1,Eighth:.5,Sixteenth:.25,"Dotted quarter":1.5,"Eighth triplet":1/3},history:12,trailCount:8,spinSeconds:90,rings:6,branches:12,gate:0.88}
