// What each widget page declares (REQUESTS #6): its widgets in default order,
// each widget's own settings (its settings popover: right-click, ⋯ › Settings,
// or the Esc dashboard), and the page's settings (the page Options popover and
// the dashboard). Three levels: widget, page, and All settings.
//
// Keys are layout keys in `widgets.layouts` and size prefixes in
// `widgets.sizes`. A page's layout is per view: Tuner & range has one layout
// per tab, Sing it back one per step (library, reference, result).
//
// A widget may render a different settings list at runtime (e.g. the Scales
// card adds Wait settings in Wait mode); the list here is what the dashboard
// offers when the widget is not on screen.

import { SETTINGS, type AppSettingId } from "../settings/registry";
import type { WidgetDecl } from "./pageLayout";

/** The user-facing (non-internal) registry settings of some categories. */
export function settingIdsIn(...categories: string[]): AppSettingId[] {
  return SETTINGS.filter((s) => s.source === "app" && s.tier !== "internal" && categories.includes(s.category)).map((s) => s.id as AppSettingId);
}

export interface PageWidgetDecl extends WidgetDecl {
  /** This widget's own settings. */
  settings?: readonly AppSettingId[];
  /** Listed in the dashboard only while it is on the page (or hidden): it comes and goes with a mode or a setting. */
  optional?: boolean;
}

export interface PageDecl {
  title: string;
  widgets: PageWidgetDecl[];
  /** The page's own settings (Options popover, dashboard). */
  settings: readonly AppSettingId[];
}

const NOTATION: AppSettingId[] = ["notation.gridSubdivision", "notation.meter", "notation.keySignature", "notation.clef", "notation.colorNotes", "notation.minNote", "notation.minRest", "notation.scale"];
const CONTOUR: AppSettingId[] = [
  "practice.scoring.contourTarget",
  "practice.scoring.alignment",
  "practice.scoring.transitionWindowMs",
  "practice.scoring.transitionWeight",
  "practice.scoring.glideWeight",
  "practice.scoring.residualSmoothMs",
];
const BANDS: AppSettingId[] = ["scores.bandGreat", "scores.bandGood", "scores.bandFair"];
const SING_PAGE: AppSettingId[] = ["practice.scoring.model", ...BANDS, "nav.practiceLiveWidgets", "practice.stopStudioOnEnter"];

export const GLIDE_SETTINGS: AppSettingId[] = [
  "practice.scale.glideCurve",
  "practice.scale.glideLengthMode",
  "practice.scale.glideMs",
  "practice.scale.glideFraction",
  "practice.scale.glideRadius",
  "practice.scale.glidePlacement",
];
export const WAIT_SETTINGS: AppSettingId[] = ["practice.scale.waitHoldMs", "practice.scale.waitToleranceCents", "practice.scale.waitAnyOctave", "practice.scale.waitPlayNote"];
export const STEADY_SETTINGS: AppSettingId[] = ["tuner.steady.minHoldMs", "tuner.steady.maxHoldMs", "tuner.steady.toleranceCents", "tuner.steady.maxLeapSemitones", "tuner.steady.playTarget", "tuner.steady.showStats"];
export const FALLING_SETTINGS: AppSettingId[] = ["score.falling.lookaheadSeconds", "score.falling.noteNames", "score.falling.noteColors", "score.falling.height"];
export const SHEET_VIEW_SETTINGS: AppSettingId[] = ["score.zoomMode", "score.zoom", "score.zoomFitMax", "score.showLyrics", "score.showDynamics", "score.measureNumbers", "score.cursorStyle", "score.autoScroll"];
export const SCORE_KEYBOARD_SETTINGS: AppSettingId[] = ["score.keyboard", "score.keyboardLabels", "score.keyboardShowNext", "score.keyboardScroll", "score.keyboardNoteColors", "score.keyboardCollapsed"];

/** The live tuner, chord and pitch widgets (Tuner & range; also under every Practice page with nav.practiceLiveWidgets). */
export const LIVE_WIDGETS: PageWidgetDecl[] = [
  { id: "tuner", label: "Tuner", settings: ["tuning.referenceA4", "tuner.inTuneCents", "tuner.closeCents", "tuner.minClarity", "tuner.needleEasing"], blurb: "The needle tuner" },
  { id: "chord", label: "Live chord", blurb: "The chord you are playing" },
  { id: "pitch", label: "Live pitch", wide: true, settings: settingIdsIn("Pitch detection"), blurb: "Your pitch over the last seconds" },
];
/** A game page: the play field ("game", full width, its gameplay settings) and the setup row ("options", between rounds). */
const game = (label: string, gameSettings: AppSettingId[], pageSettings: AppSettingId[], optionsLabel = "Options"): PageDecl => ({
  title: label.replace(/ (note )?reading( game)?$/, ""),
  widgets: [
    { id: "game", label, wide: true, settings: gameSettings, blurb: "The game" },
    { id: "options", label: optionsLabel, wide: true, optional: true, blurb: "Setup, between rounds" },
    ...LIVE_UNDER,
  ],
  settings: pageSettings,
});
const READING_INPUT: AppSettingId[] = ["reading.inputMode", "reading.clef", "reading.accidentals", "reading.rangeLowMidi", "reading.rangeHighMidi", "reading.exactOctave"];
const DRUM_INPUT: AppSettingId[] = ["groove.inputMode", "groove.latencyOffsetMs"];

/** A live widget alone on its page (the widget gallery's pages, layout key "widget-<id>"). */
const standalone = (id: string): PageDecl => {
  const w = LIVE_WIDGETS.find((x) => x.id === id)!;
  return { title: w.label, widgets: [{ ...w, wide: true }], settings: ["tuning.referenceA4", "pitch.minClarity"] };
};
const LIVE_UNDER: PageWidgetDecl[] = LIVE_WIDGETS.map((w) => ({ ...w, optional: true }));

export const PAGE_WIDGETS = {
  theory: {
    title: "Theory",
    widgets: [
      { id: "staff", label: "Staff", settings: ["practice.theory.staff.size", "practice.theory.staff.contrast", "practice.theory.staff.noteNames", "practice.theory.staff.noteColors", "practice.theory.clef"] },
      { id: "name", label: "Name", settings: ["practice.theory.name.size", "practice.theory.name.detail"] },
      {
        id: "piano",
        label: "Piano",
        wide: true,
        settings: [
          "practice.theory.keyboard.labels",
          "practice.theory.keyboard.size",
          "practice.theory.keyboard.contrast",
          "practice.theory.keyboardNoteColors",
          "practice.theory.keyPreviewMs",
          "practice.theory.keyboard.lowMidi",
          "practice.theory.keyboard.highMidi",
        ],
      },
      { id: "sound", label: "Sound", settings: ["practice.theory.melodicStepMs"], optional: true },
    ],
    settings: ["practice.theory.panelDoubleClick", "practice.theory.choiceCount", "practice.theory.enharmonicAnswers", "practice.theory.explainOnMistake", "practice.theory.autoNextMs", "practice.theory.soundPanel", "practice.theory.letterShortcuts"],
  },
  sing: {
    title: "Sing it back",
    widgets: [
      { id: "record-reference", label: "Record a reference", blurb: "Sing a phrase to learn" },
      { id: "references", label: "Your references", blurb: "Open one to sing it back" },
      ...LIVE_UNDER,
    ],
    settings: SING_PAGE,
  },
  "sing-reference": {
    title: "Reference",
    widgets: [
      { id: "reference", label: "Reference", settings: NOTATION, blurb: "The phrase: play, move, notation" },
      { id: "attempt", label: "Your turn", settings: ["practice.scoring.model", ...CONTOUR], blurb: "Start an attempt" },
      { id: "history", label: "Attempt history", blurb: "Scores over time" },
      ...LIVE_UNDER,
    ],
    settings: SING_PAGE,
  },
  "sing-result": {
    title: "Result",
    widgets: [
      { id: "result", label: "Result", settings: ["practice.scoring.model"], blurb: "Scores and Try again" },
      { id: "feedback", label: "What to work on" },
      { id: "pitch-curve", label: "Pitch curve", wide: true, settings: CONTOUR, optional: true, blurb: "Target and your pitch (Pitch curve scoring)" },
      { id: "note-by-note", label: "Note by note", wide: true, settings: NOTATION, optional: true, blurb: "Note table (Note by note scoring)" },
      ...LIVE_UNDER,
    ],
    settings: SING_PAGE,
  },
  scales: {
    title: "Scales & arpeggios",
    widgets: [
      { id: "scale", label: "Scale exercise", settings: ["practice.scale.direction", "practice.scale.noteBeats", "practice.scale.followRange", ...GLIDE_SETTINGS], blurb: "Pick, hear and sing a scale" },
      { id: "wait", label: "Wait mode", wide: true, settings: [...WAIT_SETTINGS, ...GLIDE_SETTINGS], optional: true, blurb: "The scale's curve and the note to hold" },
      { id: "arpeggio", label: "Arpeggio exercise", settings: ["practice.scale.noteBeats", "practice.scale.defaultBpm"], blurb: "Chord arpeggios fitted to your range" },
      ...LIVE_UNDER,
    ],
    settings: ["practice.scale.pace", "practice.scale.instrument", "practice.scale.defaultBpm", "practice.scale.melodicDescent", "audio.previewVolume", "audio.previewThroughEngine", "nav.practiceLiveWidgets"],
  },
  sheet: {
    title: "Play along",
    widgets: [
      { id: "music", label: "Music & view", blurb: "View, arrangement, part, staff" },
      { id: "follow", label: "Follow", settings: ["score.octaveTolerant", "score.chordRule"], blurb: "Mode, listen to, Start" },
      { id: "playback", label: "Tempo & playback", settings: ["audio.previewVolume", "audio.previewThroughEngine"], blurb: "Tempo, click, Listen" },
      { id: "selection", label: "Selection & loop", settings: ["score.loopRepeats"], blurb: "Selected measures and the loop" },
      { id: "stage", label: "Music", wide: true, settings: [...SHEET_VIEW_SETTINGS, ...SCORE_KEYBOARD_SETTINGS, ...FALLING_SETTINGS], blurb: "Sheet, piano or falling notes" },
      { id: "results", label: "Results", optional: true, blurb: "The last session's results" },
      { id: "history", label: "Practice history", optional: true },
      ...LIVE_UNDER,
    ],
    settings: ["score.transpose", "score.showFeedbackColors", "score.colorCorrect", "score.loopRepeats", "score.hotkeys.midi", "score.hotkeys.keys", "nav.practiceLiveWidgets"],
  },
  tuner: {
    title: "Tuner",
    widgets: LIVE_WIDGETS,
    settings: ["tuning.referenceA4", "pitch.minClarity", "nav.practiceLiveWidgets"],
  },
  range: {
    title: "Range",
    widgets: [{ id: "range-finder", label: "Range Finder", settings: ["voice.rangeFinder.holdMs", "voice.rangeFinder.minClarity", "voice.rangeFinder.wobbleLimitCents"], blurb: "Find and save your voice range" }, ...LIVE_UNDER],
    settings: ["tuning.referenceA4", "pitch.minClarity", "nav.practiceLiveWidgets"],
  },
  steady: {
    title: "Steady",
    widgets: [{ id: "steady", label: "Steady practice", settings: STEADY_SETTINGS, blurb: "Hold random targets in tune" }, ...LIVE_UNDER],
    settings: ["tuning.referenceA4", "pitch.minClarity", "pitch.matchToleranceCents", "nav.practiceLiveWidgets"],
  },
  // The Theory wiki (Library › Theory wiki; Practice › Read › Theory wiki; REQUESTS #14).
  wiki: {
    title: "Theory wiki",
    widgets: [
      { id: "article", label: "Article", wide: true, settings: ["wiki.audioExamples", "explain.termLinks"], blurb: "The article, or the index" },
      { id: "links", label: "Links & practice", settings: ["wiki.focusPractice"], blurb: "Practise this, related, what links here" },
      { id: "browse", label: "Categories", settings: ["wiki.defaultCategory"], blurb: "Browse by category" },
      { id: "path", label: "Learning path", blurb: "Learn → practise → check" },
    ],
    settings: ["wiki.defaultCategory", "wiki.audioExamples", "wiki.focusPractice", "wiki.termLinkTarget", "wiki.letterShortcuts", "library.wikiSection"],
  },
  // The widget gallery (REQUESTS #20): one live widget on its own small page.
  "widget-tuner": standalone("tuner"),
  "widget-chord": standalone("chord"),
  "widget-pitch": standalone("pitch"),
  // ---- Games (REQUESTS #20): the play field is the "game" widget (its settings: how the game
  // plays); "options" is the setup row shown between rounds; page settings are the input setup.
  glider: game("Pitch Glider", ["games.difficulty", "games.speed", "games.viewportSemitones"], ["games.range", "games.restEveryNotes", "games.restBeats"], "Course & options"),
  catcher: game("Pitch Catcher", ["pitchCatcher.choiceCount", "pitchCatcher.fallSeconds", "pitchCatcher.autoAdvance"], ["pitchCatcher.octaves", "pitchCatcher.notePitchClasses"]),
  rapid: game("Rapid Fire note reading", ["reading.rapidMode", "reading.sessionNotes", "reading.lives"], READING_INPUT),
  wave: game("Wave note reading", ["reading.lives", "reading.waveNotes"], READING_INPUT),
  defence: game("Note Defence reading game", ["reading.defenceLives", "reading.defenceWaveStartNotes", "reading.defenceQueuePreview"], ["reading.defenceInputMode", ...READING_INPUT]),
  groove: game("GROOVE · Beat Practice", ["groove.bpm", "groove.timingToleranceMs", "groove.difficulty"], [...DRUM_INPUT, "groove.keyboardMap", "groove.micMinLevelDb", "groove.micMinRiseDb", "groove.midiKickNote", "groove.midiSnareNote", "groove.midiHatNote"]),
  beats: game("GROOVE · Beat Lab", ["groove.beatLab.bpm", "groove.beatLab.bars", "groove.beatLab.metronome", "groove.beatLab.demo", "groove.beatLab.showPattern"], DRUM_INPUT),
  pulse: game("GROOVE · Pulse Gap", ["groove.pulse.bpm", "groove.pulse.silentBars"], DRUM_INPUT),
  "rhythm-assessment": game("Rhythm assessment", ["groove.beatLab.recommendationMode"], []),
} satisfies Record<string, PageDecl>;

export type PageKey = keyof typeof PAGE_WIDGETS;

export const pageDecl = (page: string): PageDecl | null => (PAGE_WIDGETS as Record<string, PageDecl>)[page] ?? null;
export const pageWidgetIds = (page: string): string[] => pageDecl(page)?.widgets.map((w) => w.id) ?? [];
export const widgetDecl = (page: string, id: string): PageWidgetDecl | null => pageDecl(page)?.widgets.find((w) => w.id === id) ?? null;
