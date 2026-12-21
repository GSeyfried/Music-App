// Wire types for the music library and score following. Mirrors by hand
// (AGENTS.md "Domain types are mirrored by hand"):
//   crates/voiceloop-score/src/{model,timeline,perf,follow,evaluate,session,library,musicxml}.rs
//   crates/voiceloop-engine/src/score_follow.rs
//   src-tauri/src/lib.rs (library_* / score_* commands)
// Contract: docs/projects/score-library/INTERFACE.md

// ---- Score model (model.rs) ----------------------------------------------------

/** Ticks per quarter note: positions and durations are exact integers. */
export const TICKS_PER_QUARTER = 10080;
export const DEFAULT_QPM = 100;

export interface Score {
  formatVersion: number;
  metadata: ScoreMetadata;
  measures: MeasureInfo[];
  parts: Part[];
  tempo: TempoMark[];
  unsupported: Unsupported[];
  /** Named points (MIDI markers: "Intro", "Chorus"…); absent when none. */
  markers?: Marker[];
}

/** A named position on the written timeline (model.rs Marker). */
export interface Marker {
  tick: number;
  text: string;
}

export interface ScoreMetadata {
  title: string;
  subtitle: string | null;
  composer: string | null;
  lyricist: string | null;
  arranger: string | null;
  rights: string | null;
  sourceFormat: string;
  software: string | null;
}

export interface TimeSignature {
  beats: number;
  beatType: number;
}

export type KeyMode = "major" | "minor" | "other";
export interface KeySignature {
  fifths: number;
  mode: KeyMode;
}

export interface MeasureInfo {
  index: number;
  number: string;
  start: number;
  duration: number;
  time: TimeSignature;
  key: KeySignature;
  implicit: boolean;
  repeatStart: boolean;
  /** Total plays of the repeated section. */
  repeatEnd: number | null;
  ending: number[] | null;
  newSystem: boolean;
  /** Right barline the file asks for (MusicXML bar-style); absent = normal. */
  endBar?: "double" | "final";
}

export interface TempoMark {
  tick: number;
  qpm: number;
  text: string | null;
}

export interface Transpose {
  chromatic: number;
  diatonic: number;
  octaveChange: number;
}

export interface Part {
  id: string;
  name: string;
  abbreviation: string | null;
  midiProgram: number | null;
  staves: number;
  transpose: Transpose;
  /** Same length and order as Score.measures. */
  measures: PartMeasure[];
}

export interface PartMeasure {
  clefs: ClefChange[];
  events: ScoreEvent[];
  directions: Direction[];
  /** Chord symbols (MusicXML `<harmony>`), sorted by tick. Absent in scores saved before 2026-12-08. */
  harmonies?: Harmony[];
}

/** A spelled pitch class used by chord symbols (no octave). */
export interface PitchName {
  step: string;
  alter: number;
}

export interface HarmonyDegree {
  value: number;
  alter: number;
  /** "add" | "alter" | "subtract" */
  kind: string;
}

/** A chord symbol as written; `kind` is the MusicXML kind value ("major", "minor-seventh", "dominant", "none" …). */
export interface Harmony {
  tick: number;
  root: PitchName;
  kind: string;
  text: string | null;
  bass: PitchName | null;
  degrees: HarmonyDegree[];
}

export type ClefSign = "g" | "f" | "c" | "percussion" | "tab" | "none";

export interface ClefChange {
  tick: number;
  staff: number;
  sign: ClefSign;
  line: number;
  octaveChange: number;
}

export type DirectionKind =
  | { type: "dynamic"; value: string }
  | { type: "words"; value: string }
  | { type: "wedge"; value: string }
  /** Sustain pedal "down" / "up" (MIDI imports). */
  | { type: "pedal"; value: string };

export interface Direction {
  tick: number;
  staff: number;
  kind: DirectionKind;
}

export interface Tuplet {
  actual: number;
  normal: number;
  start: boolean;
  stop: boolean;
}

export interface ScoreEvent {
  /** Stable id `<part>-m<measure>-e<n>`. */
  id: string;
  kind: "note" | "rest";
  voice: number;
  staff: number;
  /** Offset within the measure, ticks. */
  tick: number;
  duration: number;
  /** "whole", "half", "quarter", "eighth", "16th", ... */
  noteType: string | null;
  dots: number;
  tuplet: Tuplet | null;
  grace: boolean;
  cue: boolean;
  measureRest: boolean;
  /** Chord tones, lowest written pitch first. */
  notes: ScoreNote[];
  articulations: string[];
  slurStart: boolean;
  slurStop: boolean;
  lyrics: Lyric[];
}

export interface ScoreNote {
  id: string;
  /** Written pitch. */
  pitch: Pitch;
  tieStart: boolean;
  tieStop: boolean;
  /** Key velocity 1–127 when the source has one (MIDI files). */
  velocity?: number;
}

export interface Pitch {
  /** "C".."B" */
  step: string;
  /** −2..2 semitones */
  alter: number;
  octave: number;
}

export interface Lyric {
  number: string;
  text: string;
  syllabic: string | null;
}

export interface Unsupported {
  kind: string;
  effect: string;
  count: number;
  firstMeasure: number | null;
  part: string | null;
}

const STEP_SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** MIDI number of a written pitch (C4 = 60). */
export function pitchMidi(p: Pitch): number {
  return (p.octave + 1) * 12 + (STEP_SEMITONES[p.step] ?? 0) + p.alter;
}

export function transposeSemitones(t: Transpose): number {
  return t.chromatic + 12 * t.octaveChange;
}

// ---- Timeline (timeline.rs) --------------------------------------------------------

export interface PartSelection {
  partId: string;
  staff: number | null;
  voice: number | null;
  topLineOnly: boolean;
}

export interface ExpectedEvent {
  index: number;
  occurrence: number;
  measure: number;
  tickInMeasure: number;
  tick: number;
  duration: number;
  time: number;
  pitches: number[];
  eventIds: string[];
  noteIds: string[];
}

export interface MeasureOccurrence {
  order: number;
  measure: number;
  pass: number;
  start: number;
  duration: number;
}

export interface ExpectedSequence {
  events: ExpectedEvent[];
  occurrences: MeasureOccurrence[];
}

// ---- Performance events and following (perf.rs, follow.rs) -----------------------

export type InputSource = "microphone" | "midi" | "synthetic" | "transcription";
export type FollowMode = "follow" | "wait";
export type ChordRule = "any" | "top" | "all";
export type LiveMark = "pending" | "correct" | "wrong" | "skipped";
export type LiveClass = "correct" | "wrong" | "extra" | "ignored";
export type PassReason = "start" | "loop" | "jump" | "reposition";

/** Engine defaults are in follow.rs `FollowConfig::default`; the UI's registry mirrors the user-facing ones. */
export interface FollowConfig {
  mode: FollowMode;
  chordRule: ChordRule | null;
  octaveTolerant: boolean;
  transpose: number;
  costWrong: number;
  costExtra: number;
  costSkip: number;
  costJump: number;
  costRestart: number;
  costJumpMeasure: number;
  costOctave: number;
  timingWeight: number;
  pauseSeconds: number;
  minConfidence: number;
  jumpMargin: number;
  localAhead: number;
  jumpStreak: number;
  chordWindowMs: number;
  loopEnabled: boolean;
  /** Play along control keys (hotkeys), ignored when played on a keyboard; −1 = unused. */
  controlNotes: [number, number, number, number];
}

export interface PerformedNote {
  index: number;
  ids: number[];
  time: number;
  pitches: number[];
  midi: number | null;
  duration: number | null;
  velocity: number | null;
  confidence: number;
  source: InputSource;
  live: LiveClass;
  expected: number | null;
  pass: number;
}

export interface FollowUpdate {
  cursor: number;
  current: number | null;
  confidence: number;
  tempoRatio: number | null;
  pass: number;
  played: PerformedNote | null;
  /** [expected index, mark] pairs. */
  marks: [number, LiveMark][];
  jumped: boolean;
  passComplete: boolean;
  wrongTries: number;
  revised: PerformedNote | null;
}

export interface PassStart {
  pass: number;
  performed: number;
  expected: number;
  reason: PassReason;
}

export interface MicTrackerConfig {
  confirmFrames: number;
  minClarity: number;
  splitOnOnsets: boolean;
  minReattackMs: number;
  polyphonicChords: boolean;
  chordSettleMs: number;
  chordMaxAgeMs: number;
  chordConfirmFrames: number;
  chordMinSalience: number;
  chordAttackRatio: number;
  chordMinFreshFraction: number;
}

// ---- Evaluation and sessions (evaluate.rs, session.rs) -----------------------------

export type NoteResult = "correct" | "corrected" | "wrongPitch" | "missed" | "notReached";

export interface EventOutcome {
  index: number;
  measure: number;
  result: NoteResult;
  performed: number | null;
  played: number[];
  cents: number | null;
  timingMs: number | null;
  durationRatio: number | null;
  wrongTries: number;
}

export interface Summary {
  expected: number;
  reached: number;
  correct: number;
  corrected: number;
  wrong: number;
  missed: number;
  extra: number;
  wrongTries: number;
  noteAccuracy: number | null;
  completion: number | null;
  meanAbsCents: number | null;
  centsBias: number | null;
  timingMedianAbsMs: number | null;
  tempoRatio: number | null;
  tempoVariation: number | null;
  durationRatio: number | null;
}

export interface MeasureResult {
  measure: number;
  passes: number;
  /** Expected events played through (not-reached excluded). */
  expected: number;
  correct: number;
  wrong: number;
  missed: number;
  extra: number;
  wrongTries: number;
  noteAccuracy: number | null;
  meanAbsCents: number | null;
  timingMedianAbsMs: number | null;
}

export interface PassResult {
  pass: number;
  reason: PassReason;
  startTime: number | null;
  endTime: number | null;
  first: number;
  outcomes: EventOutcome[];
  extras: number[];
  summary: Summary;
  measures: MeasureResult[];
}

/** Limitation codes: "monophonic", "noIntonation", "timingRelativeToOwnTempo", "noTimingInWaitMode", "uncertainNotesIgnored". */
export interface Evaluation {
  passes: PassResult[];
  summary: Summary;
  measures: MeasureResult[];
  limitations: string[];
}

export interface SessionSpec {
  workId: string;
  arrangementId: string;
  selection: PartSelection;
  /** Written measure indices [first, last], inclusive. */
  range: [number, number] | null;
  follow: Partial<FollowConfig>;
  tempoPercent: number;
}

export interface SessionRecord {
  formatVersion: number;
  id: string;
  startedMs: number;
  endedMs: number;
  durationS: number;
  spec: SessionSpec;
  sources: InputSource[];
  expectedEvents: number;
  evaluation: Evaluation;
  performed: PerformedNote[];
  passes: PassStart[];
}

export interface SessionSummary {
  id: string;
  arrangementId: string;
  startedMs: number;
  durationS: number;
  mode: FollowMode;
  range: [number, number] | null;
  partId: string;
  passes: number;
  summary: Summary;
}

// ---- Library (library.rs, musicxml.rs) ---------------------------------------------

export type AssetKind = "musicXml" | "compressedMusicXml" | "midi" | "pdf" | "image" | "audio" | "other";
export type ArrangementOrigin = "imported" | "generated" | "edited";
export type ImportStatus = "imported" | "storedOnly" | "failed";

export interface Asset {
  id: string;
  kind: AssetKind;
  file: string;
  originalName: string;
  bytes: number;
  importedMs: number;
}

export interface ImportIssue {
  code: string;
  message: string;
  measure: number | null;
  part: string | null;
}

export interface PartSummary {
  id: string;
  name: string;
  staves: number;
  transpose: number;
  voices: number[];
  range: [number, number] | null;
}

export interface Arrangement {
  id: string;
  name: string;
  origin: ArrangementOrigin;
  sourceAsset: string | null;
  scoreFile: string;
  createdMs: number;
  parts: PartSummary[];
  measures: number;
  unsupported: Unsupported[];
  warnings: ImportIssue[];
  verified: boolean;
}

export interface Work {
  formatVersion: number;
  id: string;
  title: string;
  composer: string | null;
  arranger: string | null;
  tags: string[];
  notes: string;
  createdMs: number;
  modifiedMs: number;
  lastPracticedMs: number | null;
  sessionCount: number;
  assets: Asset[];
  arrangements: Arrangement[];
  /** Opaque practice preferences remembered per work (see ScorePracticePrefs). */
  practice: unknown;
}

export interface WorkSummary {
  id: string;
  title: string;
  composer: string | null;
  arranger: string | null;
  tags: string[];
  createdMs: number;
  modifiedMs: number;
  lastPracticedMs: number | null;
  sessionCount: number;
  assetKinds: AssetKind[];
  arrangements: number;
  measures: number;
  parts: string[];
}

export interface WorkPatch {
  title?: string;
  composer?: string;
  arranger?: string;
  tags?: string[];
  notes?: string;
  practice?: unknown;
}

/** Mirrors voiceloop_score::SeedReport. */
export interface SeedReport {
  added: string[];
  already: number;
  failed: [string, string][];
}

export interface ImportReport {
  status: ImportStatus;
  fileName: string;
  work: WorkSummary | null;
  warnings: ImportIssue[];
  unsupported: Unsupported[];
  error: string | null;
}

// ---- Engine contract (score_follow.rs, src-tauri) ---------------------------------

export type ListenSource = "microphone" | "midi";

export interface ScoreStatus {
  active: boolean;
  workId: string | null;
  arrangementId: string | null;
  listen: ListenSource | null;
  mode: FollowMode | null;
  events: number;
  cursor: number;
  pass: number;
  /** Microphone sessions: analysis is feeding the follower. */
  hearing: boolean;
}

export interface ScoreFollowEvent extends FollowUpdate {
  workId: string;
}

export interface ScoreCommands {
  library_list: { args: { query?: string | null }; result: WorkSummary[] };
  /** Add bundled scores to the library once each (no import step). */
  library_seed_preinstalled: { args: Record<string, never>; result: SeedReport };
  library_get: { args: { workId: string }; result: Work };
  library_import: { args: { paths: string[] }; result: ImportReport[] };
  library_add_asset: { args: { workId: string; path: string }; result: ImportReport };
  library_update: { args: { workId: string; patch: WorkPatch }; result: Work };
  library_remove: { args: { workId: string }; result: null };
  library_score: { args: { workId: string; arrangementId: string }; result: Score };
  library_sessions: { args: { workId: string }; result: SessionSummary[] };
  library_session: { args: { workId: string; sessionId: string }; result: SessionRecord };
  library_delete_session: { args: { workId: string; sessionId: string }; result: null };
  /** Pure: the expected sequence for a selection/range of a stored arrangement. */
  score_expected: {
    args: { workId: string; arrangementId: string; selection: PartSelection; range?: [number, number] | null };
    result: ExpectedSequence;
  };
  score_start: { args: { spec: SessionSpec; listen: ListenSource; mic?: Partial<MicTrackerConfig> | null }; result: ScoreStatus };
  /** Ends the session; saved to history unless `save` is false or nothing was played. */
  score_stop: { args: { save?: boolean }; result: SessionRecord };
  score_cancel: { args: undefined; result: ScoreStatus };
  score_reposition: { args: { measure?: number | null; event?: number | null }; result: ScoreStatus };
  /** Consume the next MIDI note before an active follower sees it (control-key Learn). */
  score_capture_next_midi: { args: { enabled: boolean }; result: ScoreStatus };
  score_status: { args: undefined; result: ScoreStatus };
}

export type ScoreEngineEvent =
  | { type: "scoreSession"; payload: ScoreStatus }
  | { type: "scoreFollow"; payload: ScoreFollowEvent };
