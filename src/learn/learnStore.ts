// Play along: Falling notes, the controller. Owns the transport clock and
// ties it to everything else: sound (SongOutput, in segments), the judges
// (wait / play), count-in and metronome clicks, loops and passes, progress
// and saving per song. React reads a snapshot that changes only on discrete
// events (a hit, a pass, a control); the canvas reads the clock and the
// judge arrays directly every frame (position(), barStyle(), marks()).
//
//   open(work) → buildSong → fitToKeyboard → sections/selection from prefs
//   play → startPass: seek(start − count-in), judges reset, send a segment
//   tick (every TICK_MS): wait hold, misses, clicks, end of pass → recordPass → loop / stop
//   MIDI keys → echo guard → judge → marks + snapshot
//
// Segments: playback is sent from the clock position to the next point the
// clock may stop (the wait-mode step, or the end of the selection), and
// re-sent after anything that moves the clock (seek, tempo, release of a
// hold). Accompaniment notes never reach the judges.

import { engine, nativeAvailable } from "../engine/bridge";
import type { EngineClient } from "../engine/client";
import type { MidiEvent, MidiOutStatus } from "../engine/protocol";
import { playClickTrack } from "../audio/drums";
import { SnapshotStore } from "../lib/store";
import { KEYBOARD_RANGES, type KeyboardSize } from "../instruments-ui/keyboardGeometry";
import type { DigitalKeyState } from "../instruments-ui/DigitalKeyboard";
import type { BarStyle, KeyMark } from "../instruments-ui/FallingNotes";
import { getAppSetting, setAppSetting } from "../settings/appSettings";
import type { WorkSummary, Work } from "../score/types";
import { handsFilter, JUDGE_DEFAULTS, type JudgeMatch, NoteStatus, PlayJudge, WaitJudge, waitSteps, waitSummary, type JudgeOptions, type PassSummary } from "./judge";
import { harmonyOf, noteRoles, type Harmony, type NoteRole } from "./harmony";
import { diagnose, type Diagnosis, type ExtraNote, type NoteAttempt } from "./diagnosis";
import { SongOutput, type PlayNote, type Targets } from "./output";
import {
  chainNext,
  defaultSections,
  emptyPrefs,
  progressKey,
  readPrefs,
  recordPass,
  selectionTimes,
  stepSection,
  type HandsChoice,
  type LearnPrefs,
  type Section,
  type Selection,
} from "./sections";
import { buildSong, fitToKeyboard, measureAt, soundingAt, type LearnSong, type SongNote, backTarget, type SongMeasure } from "./song";
import { initialTransport, isHeld, pause, play, positionAt, seek, setHold, setRate, type TransportState } from "./transport";

export type LearnMode = "listen" | "wait" | "play";

/** Controller tick, ms (clock-driven work: holds, misses, clicks, pass end). */
export const TICK_MS = 15;
/** Marks (wrong keys) kept for drawing. */
const MAX_MARKS = 48;

export interface LearnSnapshot {
  works: WorkSummary[];
  loading: boolean;
  error: string | null;
  workId: string | null;
  title: string;
  song: LearnSong | null;
  /** Range warning: notes outside the keyboard and what was done about them. */
  rangeNote: string | null;
  range: [number, number];
  sections: Section[];
  selection: Selection;
  mode: LearnMode;
  hands: HandsChoice;
  /** Percent of the score tempo. */
  tempo: number;
  playing: boolean;
  /** Wait mode: the clock is stopped for the player. */
  waiting: boolean;
  countingIn: boolean;
  /** Count-in beat just clicked (1, 2, 3, 4), shown big on the stage. */
  countBeat: number | null;
  pass: number;
  live: { hits: number; wrong: number; missed: number; streak: number };
  lastPass: (PassSummary & { tempo: number; nextTempo: number }) | null;
  /** Teacher-style findings for the last pass (diagnosis.ts). */
  diagnosis: Diagnosis | null;
  keyStates: ReadonlyMap<number, DigitalKeyState>;
  keyColors: ReadonlyMap<number, string>;
  harmony: Harmony | null;
  /** Key at the playhead (key signature + mode) and the notes sounding there, named in that key. */
  keyNow: { fifths: number; minor: boolean } | null;
  roles: NoteRole[];
  /** Measure order under the playhead. */
  measure: number;
  midiOut: MidiOutStatus | null;
  prefs: LearnPrefs;
}

const EMPTY_MAP = new Map<never, never>();

export interface HandColors {
  right: string;
  left: string;
  correct: string;
  wrong: string;
}

/** Starting sections from the settings (learn.sectionMode, chunk size, motif lengths). */
export function startingSections(song: LearnSong): Section[] {
  return defaultSections(song, Number(getAppSetting("learn.chunkMeasures")), getAppSetting("learn.useMarkers"), getAppSetting("learn.sectionMode"), {
    minMeasures: getAppSetting("learn.motif.minMeasures"),
    maxMeasures: getAppSetting("learn.motif.maxMeasures"),
    preferMeasures: getAppSetting("learn.motif.preferMeasures"),
  });
}

/** Wrong keys this close to a "back on mistake" jump do not jump again (one smudged chord = one jump). */
export const BACK_DEBOUNCE_MS = 400;

/**
 * One full bar to count in before measure `first`: that measure, or the next
 * one when the first is a short pickup. Offsets are seconds from the bar's start.
 */
export function countInBar(song: LearnSong, first: number): { seconds: number; offsets: number[] } | null {
  const m0 = song.measures[first];
  if (!m0) return null;
  const m1 = song.measures[first + 1];
  const len = (m: SongMeasure) => m.end - m.start;
  const bar = m1 && len(m0) < len(m1) - 1e-6 ? m1 : m0;
  const offsets = (bar.beats.length ? bar.beats : [bar.start]).map((b) => b - bar.start);
  return { seconds: len(bar), offsets };
}

export class LearnStore extends SnapshotStore<LearnSnapshot> {
  private lastBackMs = -Infinity;
  /** After a jump back, until the next step is played right: wrong keys neither jump nor count. */
  private reorienting = false;
  /** The playhead was skipped while stopped: Play starts a pass from there. */
  private skipped = false;
  /** This pass started after the selection's start (skipped to): not recorded as progress. */
  private partialPass = false;
  private tr: TransportState = initialTransport();
  private output = new SongOutput();
  private work: Work | null = null;
  /** Generated items persist in app settings rather than mutating a Library work. */
  private generatedId: string | null = null;
  /** How keys are matched for the open item (generated exercises can relax it). */
  private judging: { match: JudgeMatch; free: boolean } = { match: "exact", free: false };
  private rawSong: LearnSong | null = null;
  private practiced: SongNote[] = [];
  /** song note index → index in `practiced`, −1 when not practised in this pass. */
  private practicedIndex = new Int32Array(0);
  private waitJ: WaitJudge | null = null;
  private playJ: PlayJudge | null = null;
  private passTrouble: Record<number, number> = {};
  private passExtras: ExtraNote[] = [];
  private passStartMs = 0;
  private passTempo = 100;
  private held = new Set<number>();
  private recentHits = new Map<number, number>(); // midi → ms
  private recentWrong = new Map<number, number>();
  private markList: KeyMark[] = [];
  private clickTimes: { time: number; accent: boolean; count?: number }[] = [];
  private nextClick = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private restUntil = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private lastKeysSig = "";
  private lastHarmonySig = "";
  private outPoll = 0;
  colors: HandColors = { right: "#4f9cf9", left: "#f2994a", correct: "#22c55e", wrong: "#ef4444" };

  constructor(
    private client: EngineClient,
    private now: () => number = () => performance.now(),
  ) {
    super({
      works: [],
      loading: false,
      error: null,
      workId: null,
      title: "",
      song: null,
      rangeNote: null,
      range: KEYBOARD_RANGES["61"],
      sections: [],
      selection: { first: 0, last: 0 },
      mode: "wait",
      hands: "both",
      tempo: 100,
      playing: false,
      waiting: false,
      countingIn: false,
      countBeat: null,
      pass: 0,
      live: { hits: 0, wrong: 0, missed: 0, streak: 0 },
      lastPass: null,
      diagnosis: null,
      keyStates: EMPTY_MAP,
      keyColors: EMPTY_MAP,
      harmony: null,
      keyNow: null,
      roles: [],
      measure: 0,
      midiOut: null,
      prefs: emptyPrefs(),
    });
  }

  // ---- lifecycle -------------------------------------------------------------------

  start(): () => void {
    if (!this.timer) this.timer = setInterval(() => this.tick(), TICK_MS);
    void this.loadWorks();
    void this.pollMidiOut(true);
    return () => this.dispose();
  }

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.stop();
    this.flushSave();
  }

  async loadWorks(): Promise<void> {
    const works = await this.client.call("library_list", { query: null }).catch(() => [] as WorkSummary[]);
    this.set({ works: works.filter((w) => w.arrangements > 0).sort((a, b) => (b.lastPracticedMs ?? 0) - (a.lastPracticedMs ?? 0) || a.title.localeCompare(b.title)) });
    const last = getAppSetting("learn.lastWorkId");
    if (!this.snapshot.workId && last && works.some((w) => w.id === last)) await this.open(last);
  }

  /** Re-read the song with the current keyboard settings (size / out-of-range changed). */
  refit(): void {
    if (!this.rawSong) return;
    this.applySong(this.rawSong, false);
  }

  async open(workId: string): Promise<void> {
    this.stop();
    this.flushSave();
    this.set({ loading: true, error: null });
    try {
      const work = await this.client.call("library_get", { workId });
      const arr = work.arrangements.find((a) => a.verified) ?? work.arrangements[0];
      if (!arr) throw new Error("This work has no playable arrangement (only stored files).");
      const score = await this.client.call("library_score", { workId, arrangementId: arr.id });
      const part = score.parts.find((p) => p.staves >= 2) ?? score.parts[0];
      if (!part) throw new Error("The score has no parts.");
      const seq = await this.client.call("score_expected", { workId, arrangementId: arr.id, selection: { partId: part.id, staff: null, voice: null, topLineOnly: false }, range: null });
      const song = buildSong(score, seq.occurrences, part.id);
      if (song.notes.length === 0) throw new Error("The score has no notes to play.");
      this.work = work;
      this.generatedId = null;
      this.judging = { match: "exact", free: false };
      this.rawSong = song;
      const prefs = readPrefs(work.practice);
      setAppSetting("learn.lastWorkId", workId);
      this.set({ workId, title: work.title || song.title, prefs, mode: prefs.mode, hands: prefs.hands, tempo: prefs.tempo, lastPass: null, pass: 0 });
      this.applySong(song, true);
    } catch (e) {
      this.set({ error: e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e) });
    } finally {
      this.set({ loading: false });
    }
  }

  /** Open a virtual exercise without any Library calls. */
  openGenerated(id: string, title: string, song: LearnSong, judging: { match: JudgeMatch; free: boolean } = { match: "exact", free: false }): void {
    this.stop();
    this.judging = judging;
    this.flushSave();
    this.work = null;
    this.generatedId = id;
    this.rawSong = song;
    const registry = getAppSetting("learn.exerciseProgress") as Record<string, LearnPrefs>;
    const prefs = registry[id] ? readPrefs({ learn: registry[id] }) : emptyPrefs();
    this.set({ loading: false, error: null, workId: id, title: title || song.title, prefs, mode: prefs.mode, hands: prefs.hands, tempo: prefs.tempo, lastPass: null, diagnosis: null, pass: 0 });
    this.applySong(song, true);
  }

  /** Leave a generated item when returning to the Library-song page. */
  clearGenerated(): void {
    if (!this.generatedId) return;
    this.stop();
    this.flushSave();
    this.generatedId = null;
    this.rawSong = null;
    this.set({ workId: null, title: "", song: null, sections: [], selection: { first: 0, last: 0 }, prefs: emptyPrefs(), rangeNote: null, lastPass: null, diagnosis: null });
  }

  private applySong(raw: LearnSong, fresh: boolean): void {
    const size = getAppSetting("learn.keyboard");
    const mode = getAppSetting("learn.outOfRange");
    let range: [number, number];
    if (size === "auto") {
      const lo = raw.low ?? 48;
      const hi = raw.high ?? 72;
      const fit = (["25", "37", "49", "61", "76", "88"] as KeyboardSize[]).find((k) => lo >= KEYBOARD_RANGES[k][0] && hi <= KEYBOARD_RANGES[k][1]) ?? "88";
      range = KEYBOARD_RANGES[fit];
    } else range = KEYBOARD_RANGES[size];
    const fit = fitToKeyboard(raw, range[0], range[1], mode);
    let rangeNote: string | null = null;
    if (fit.outside > 0) {
      if (mode === "show") {
        range = [Math.min(range[0], raw.low ?? range[0]), Math.max(range[1], raw.high ?? range[1])];
        while (range[0] > 21 && [1, 3, 6, 8, 10].includes(range[0] % 12)) range[0]--;
        rangeNote = `${fit.outside} notes are outside your keyboard; the drawn keyboard is wider than your instrument.`;
      } else {
        const moved = fit.octaves ? `moved a hand ${Math.abs(fit.octaves)} octave${Math.abs(fit.octaves) > 1 ? "s" : ""} ${fit.octaves > 0 ? "up" : "down"}` : "";
        const folded = fit.folded ? `${moved ? " and " : ""}folded ${fit.folded} note${fit.folded > 1 ? "s" : ""} by an octave (dashed)` : "";
        rangeNote = `${fit.outside} notes are outside your ${size === "auto" ? "keyboard" : `${size}-key keyboard`}: ${moved}${folded}.`;
      }
    }
    const song = fit.song;
    const prefs = this.snapshot.prefs;
    // Sections the app made (never edited) follow the current split setting; edited ones are kept.
    const sections = prefs.sections && !prefs.sections.every((s) => /^(auto|mk|motif)-/.test(s.id)) ? prefs.sections : startingSections(song);
    const lastM = song.measures.length - 1;
    // Reapplying the same song (keyboard size…) keeps the selection; opening one follows learn.openSelection.
    const opening = getAppSetting("learn.openSelection");
    const keep = !fresh && this.snapshot.song ? this.snapshot.selection : opening === "remembered" ? prefs.selection : null;
    const whole = { first: 0, last: lastM };
    const selection = keep && keep.first <= lastM ? { first: keep.first, last: Math.min(keep.last, lastM) } : opening === "firstSection" && sections[0] ? { first: sections[0].first, last: sections[0].last } : whole;
    this.set({ song, range, rangeNote, sections, selection });
    this.restAt(selectionTimes(song, selection).start);
  }

  // ---- reading (canvas, every frame) ------------------------------------------------

  position(): number {
    return positionAt(this.tr, this.now());
  }

  get rate(): number {
    return this.tr.rate;
  }

  pressedKeys(): Iterable<number> {
    return this.held;
  }

  marks(): readonly KeyMark[] {
    return this.markList;
  }

  /** Bar style for song note `i`: practised notes show hit / missed; others are dimmed. */
  barStyle = (i: number): BarStyle | null => {
    const song = this.snapshot.song;
    if (!song) return null;
    const j = this.practicedIndex[i] ?? -1;
    if (j < 0) return this.snapshot.mode === "listen" ? null : { alpha: 0.38 };
    if (this.playJ) {
      const st = this.playJ.status[j];
      if (st === NoteStatus.Hit) return { alpha: 0.4, ring: this.colors.correct };
      if (st === NoteStatus.Missed) return { alpha: 0.45, ring: this.colors.wrong };
    } else if (this.waitJ) {
      const step = this.waitJ.current;
      const n = this.practiced[j];
      if (step && n.start < step.time - 1e-6) return { alpha: 0.4, ring: this.colors.correct };
      if (step && Math.abs(n.start - step.time) < 1e-6 && this.waitJ.satisfied.has(n.midi)) return { alpha: 0.55, ring: this.colors.correct };
      if (!step && this.waitJ.done) return { alpha: 0.4, ring: this.colors.correct };
    }
    return null;
  };

  // ---- controls --------------------------------------------------------------------

  setMode(mode: LearnMode): void {
    const playing = this.snapshot.playing;
    this.stop();
    this.set({ mode });
    this.savePrefs({ mode });
    if (playing) this.togglePlay();
  }

  setHands(hands: HandsChoice): void {
    const playing = this.snapshot.playing;
    this.stop();
    this.set({ hands });
    this.savePrefs({ hands });
    if (playing) this.togglePlay();
  }

  setTempo(percent: number): void {
    const tempo = Math.max(10, Math.min(getAppSetting("learn.tempoMax"), Math.round(percent)));
    this.set({ tempo });
    this.savePrefs({ tempo });
    if (this.snapshot.playing) {
      this.tr = setRate(this.tr, tempo / 100, this.now());
      this.passTempo = Math.min(this.passTempo, tempo);
      this.resync();
    } else this.tr = setRate(this.tr, tempo / 100, this.now());
  }

  setSelection(sel: Selection): void {
    const song = this.snapshot.song;
    if (!song) return;
    const last = song.measures.length - 1;
    const s = { first: Math.max(0, Math.min(sel.first, sel.last, last)), last: Math.min(last, Math.max(sel.first, sel.last)) };
    const playing = this.snapshot.playing;
    this.stop();
    this.skipped = false;
    this.set({ selection: s, lastPass: null });
    this.savePrefs({ selection: s });
    this.restAt(selectionTimes(song, s).start);
    if (playing) this.togglePlay();
  }

  selectSection(sec: Section): void {
    this.setSelection({ first: sec.first, last: sec.last });
  }

  stepSection(dir: 1 | -1): void {
    const next = stepSection(this.snapshot.sections, this.snapshot.selection, dir);
    if (next) this.selectSection(next);
  }

  chainNext(): void {
    this.setSelection(chainNext(this.snapshot.sections, this.snapshot.selection));
  }

  setSections(sections: Section[]): void {
    this.set({ sections });
    this.savePrefs({ sections });
  }

  resetSections(): void {
    const song = this.snapshot.song;
    if (!song) return;
    const sections = startingSections(song);
    this.set({ sections });
    this.savePrefs({ sections: null });
  }

  togglePlay(): void {
    if (this.snapshot.playing) {
      this.pauseAll();
      return;
    }
    if (!this.snapshot.song) return;
    // Resume where paused when inside the selection; else start a pass.
    const pos = this.position();
    const { start, end } = selectionTimes(this.snapshot.song, this.snapshot.selection);
    // After skipping (scroll / arrows): a new pass from that point.
    if (this.skipped) {
      this.skipped = false;
      this.startPass(true, pos >= start - 1e-6 && pos < end ? pos : null);
      return;
    }
    if (this.waitJ || this.playJ) {
      if (pos >= start - 1e-6 && pos < end) {
        this.tr = play(setRate(this.tr, this.snapshot.tempo / 100, this.now()), this.now());
        this.set({ playing: true });
        this.resync();
        return;
      }
    }
    this.startPass(true);
  }

  /**
   * Skip within the selection (scroll on the notes, Up/Down in full screen):
   * pauses and stays paused; Play then starts a pass from there.
   */
  /** The page's previous / next step (⌘← / ⌘→), registered by LearnSurface. */
  stepHandler: ((dir: 1 | -1) => void) | null = null;

  skipTo(pos: number): void {
    const song = this.snapshot.song;
    if (!song) return;
    const { start, end } = selectionTimes(song, this.snapshot.selection);
    const target = Math.max(start, Math.min(end - 0.01, pos));
    this.stop();
    this.skipped = true;
    this.restAt(target);
  }

  skipBy(seconds: number): void {
    this.skipTo(this.position() + seconds);
  }

  /** One measure forward (+1) or back (−1) from the playhead's measure. */
  skipMeasure(dir: 1 | -1): void {
    const song = this.snapshot.song;
    if (!song) return;
    const pos = this.position();
    const m = measureAt(song, pos + 1e-6);
    const here = song.measures[m];
    // Back from inside a measure goes to its start first.
    const target = dir < 0 && here && pos > here.start + 0.05 ? here.start : song.measures[Math.max(0, Math.min(song.measures.length - 1, m + dir))]?.start;
    if (target !== undefined) this.skipTo(target);
  }

  /** Back to the start of the selection (keeps playing if playing). */
  restart(): void {
    this.skipped = false;
    const playing = this.snapshot.playing;
    this.stop();
    if (playing) this.startPass(true);
    else if (this.snapshot.song) this.restAt(selectionTimes(this.snapshot.song, this.snapshot.selection).start);
  }

  stop(): void {
    this.reorienting = false;
    this.output.stop();
    this.tr = pause(setHold(this.tr, null, this.now()), this.now());
    this.waitJ = null;
    this.playJ = null;
    this.restUntil = 0;
    if (this.snapshot.playing || this.snapshot.waiting || this.snapshot.countingIn) this.set({ playing: false, waiting: false, countingIn: false, countBeat: null });
  }

  private pauseAll(): void {
    this.output.stop();
    this.tr = pause(this.tr, this.now());
    this.restUntil = 0;
    this.set({ playing: false, countingIn: false });
  }

  private restAt(pos: number): void {
    this.tr = seek({ ...this.tr, playing: false }, pos, this.now());
    this.updateKeys(true);
  }

  testNote(): void {
    if (!nativeAvailable()) return;
    void engine.call("midi_out_test_note", { midi: 60, velocity: 100, channel: getAppSetting("learn.midiOutChannel") - 1 }).catch(() => {});
  }

  async openMidiOut(portId: string | null): Promise<void> {
    if (!nativeAvailable()) return;
    if (portId) await engine.call("midi_out_open", { portId }).catch(() => {});
    else await engine.call("midi_out_close").catch(() => {});
    await this.pollMidiOut(false);
  }

  /** MIDI output status; auto-opens the output of a connected MIDI keyboard (hardware.midiAutoOpen). */
  async pollMidiOut(autoOpen: boolean): Promise<void> {
    if (!nativeAvailable()) return;
    let status = await engine.call("midi_out_status").catch(() => null);
    if (autoOpen && status && !status.port && !status.waitingFor && getAppSetting("hardware.midiAutoOpen")) {
      const ports = await engine.call("midi_out_list").catch(() => []);
      // Prefer a port named like an open input (the same keyboard), else the only port that is not a software bus.
      const inputs = await engine.call("list_midi_inputs").catch(() => []);
      const pick =
        ports.find((p) => inputs.some((i) => i.open && i.name === p.name)) ??
        (ports.filter((p) => !/IAC|Network|Session/i.test(p.name)).length === 1 ? ports.find((p) => !/IAC|Network|Session/i.test(p.name)) : undefined);
      if (pick) {
        await engine.call("midi_out_open", { portId: pick.id }).catch(() => {});
        status = await engine.call("midi_out_status").catch(() => status);
      }
    }
    this.set({ midiOut: status });
  }

  /** Where playback goes now. */
  targets(): Targets {
    const o = getAppSetting("learn.output");
    const kb = !!this.snapshot.midiOut?.port;
    if (o === "off") return { computer: false, keyboard: false };
    if (o === "both") return { computer: true, keyboard: kb };
    if (o === "computer") return { computer: true, keyboard: false };
    if (o === "keyboard") return { computer: false, keyboard: kb };
    return { computer: !kb, keyboard: kb };
  }

  // ---- passes ---------------------------------------------------------------------

  private judgeOptions(): JudgeOptions {
    return {
      ...JUDGE_DEFAULTS,
      earlyMs: getAppSetting("learn.wait.earlyMs"),
      requireHeld: getAppSetting("learn.wait.requireHeld"),
      strict: getAppSetting("learn.wait.strict") && getAppSetting("learn.wait.onMistake") !== "keep",
      keepGoing: getAppSetting("learn.wait.onMistake") === "keep",
      changeGraceMs: getAppSetting("learn.play.changeGraceMs"),
      windowMs: getAppSetting("learn.play.windowMs"),
      perfectMs: getAppSetting("learn.play.perfectMs"),
      match: this.judging.match,
      free: this.judging.free,
    };
  }

  private startPass(first: boolean, from: number | null = null): void {
    const song = this.snapshot.song;
    if (!song) return;
    const { mode, hands, selection, tempo } = this.snapshot;
    const sel = selectionTimes(song, selection);
    // A pass from a skipped-to point plays the rest of the selection; it does not count toward progress.
    const start = from !== null && from > sel.start + 1e-6 && from < sel.end ? from : sel.start;
    this.partialPass = start > sel.start + 1e-6;
    const end = sel.end;
    const rate = tempo / 100;
    const inSel = (n: SongNote) => n.start >= start - 1e-6 && n.start < end - 1e-6;
    const mine = handsFilter(hands);
    this.practiced = mode === "listen" ? [] : song.notes.filter((n) => inSel(n) && mine(n.hand));
    this.practicedIndex = new Int32Array(song.notes.length).fill(-1);
    this.practiced.forEach((n, j) => (this.practicedIndex[n.index] = j));
    const opts = this.judgeOptions();
    this.waitJ = mode === "wait" ? new WaitJudge(waitSteps(this.practiced), opts) : null;
    this.playJ = mode === "play" ? new PlayJudge(this.practiced, opts) : null;
    if (mode === "listen") this.playJ = null;
    this.passTrouble = {};
    this.passExtras = [];
    this.markList = [];
    this.passTempo = tempo;
    // Count-in: one full bar of clicks before the selection (Listen and Play along).
    const bar = countInBar(song, selection.first);
    // Only when you start, not between loop repeats (unless learn.countInEveryLoop).
    const countIn = getAppSetting("learn.countIn") && (first || getAppSetting("learn.countInEveryLoop")) && mode !== "wait" && bar ? bar.seconds : 0;
    const pos0 = start - countIn;
    this.clickTimes = [];
    if (countIn > 0 && bar) bar.offsets.forEach((o, i) => this.clickTimes.push({ time: pos0 + o, accent: i === 0, count: i + 1 }));
    if (getAppSetting("learn.metronome")) {
      for (let m = selection.first; m <= selection.last; m++) song.measures[m]?.beats.forEach((b, i) => b >= start - 1e-6 && this.clickTimes.push({ time: b, accent: i === 0 }));
    }
    this.clickTimes.sort((a, b) => a.time - b.time);
    this.nextClick = 0;
    this.output.stop();
    this.tr = play(seek(setRate(this.tr, rate, this.now()), pos0, this.now()), this.now());
    // Wait mode: hold at the first step before anything is sent, so nothing plays ahead.
    const firstStep = this.waitJ?.current;
    if (firstStep) this.tr = setHold(this.tr, firstStep.time, this.now());
    this.passStartMs = this.now();
    this.set({
      playing: true,
      waiting: false,
      countingIn: countIn > 0,
      countBeat: null,
      pass: first ? 0 : this.snapshot.pass + 1,
      live: { hits: 0, wrong: 0, missed: 0, streak: 0 },
      ...(first ? { lastPass: null } : {}),
    });
    this.resync();
  }

  /** Send playback from the clock to the next stop point (keep held notes). */
  private resync(): void {
    const song = this.snapshot.song;
    if (!song || !this.snapshot.playing) return;
    const now = this.now();
    const pos = positionAt(this.tr, now);
    const { start, end } = selectionTimes(song, this.snapshot.selection);
    const stopAt = Math.min(end, this.tr.hold ?? Infinity);
    const rate = this.tr.rate;
    const { mode, hands } = this.snapshot;
    const accompany = mode === "listen" || getAppSetting("learn.accompany");
    const guide = getAppSetting("learn.guideVelocity") / 100;
    const scale = getAppSetting("learn.playbackVelocity") / 100;
    const mine = handsFilter(hands);
    const notes: PlayNote[] = [];
    for (const n of song.notes) {
      if (n.start < Math.max(pos, start) - 1e-6) continue;
      if (n.start >= stopAt - 1e-6) break;
      const practised = mode !== "listen" && mine(n.hand);
      const level = practised ? guide : accompany ? 1 : 0;
      if (level <= 0) continue;
      notes.push({
        midi: n.midi,
        start: (n.start - pos) / rate,
        duration: Math.max(0.03, (Math.min(n.end, end) - n.start) / rate),
        velocity: n.velocity * scale * level,
      });
    }
    const pedals = song.pedals.filter((p) => p.time >= pos && p.time < stopAt).map((p) => ({ time: (p.time - pos) / rate, down: p.down }));
    const clicks = this.clickTimes.filter((c) => c.time >= pos - 1e-6 && c.time < stopAt).map((c) => ({ start: (c.time - pos) / rate, accent: c.accent }));
    const to = { ...this.targets(), keyboardClicks: getAppSetting("learn.clickOutput") !== "computer" && !!this.snapshot.midiOut?.port };
    void this.output.segment(notes, pedals, true, to, now, clicks);
  }

  private finishPass(): void {
    const song = this.snapshot.song;
    if (!song) return;
    const { mode, hands, selection } = this.snapshot;
    this.output.stop();
    let summary: PassSummary | null = null;
    if (this.playJ) {
      this.playJ.advance(Infinity, this.tr.rate);
      summary = this.playJ.summary();
    } else if (this.waitJ) summary = waitSummary(this.waitJ, this.waitJ.steps.length);
    let nextTempo = this.snapshot.tempo;
    if (summary && mode !== "listen" && !this.partialPass) {
      const key = progressKey(selection, hands);
      const prefs = this.snapshot.prefs;
      const r = recordPass(
        prefs.progress[key],
        { accuracy: summary.noteAccuracy, timing: summary.timingAccuracy, tempo: this.passTempo, seconds: (this.now() - this.passStartMs) / 1000, trouble: this.passTrouble },
        {
          enabled: getAppSetting("learn.ladder.enabled"),
          targetAccuracy: getAppSetting("learn.ladder.target"),
          repsToAdvance: getAppSetting("learn.ladder.reps"),
          stepPercent: getAppSetting("learn.ladder.step"),
          maxPercent: 100,
        },
        Date.now(),
      );
      nextTempo = r.nextTempo;
      // Chord change drill: a good Play along pass with chord changes tightens the allowance.
      if (mode === "play" && summary.changes && getAppSetting("learn.play.changeDrill") && summary.noteAccuracy >= getAppSetting("learn.ladder.target")) {
        const now = getAppSetting("learn.play.changeGraceMs");
        const next = Math.max(getAppSetting("learn.play.changeDrillMinMs"), now - getAppSetting("learn.play.changeDrillStepMs"));
        if (next !== now) setAppSetting("learn.play.changeGraceMs", next);
      }
      const sessions = [{ ms: Date.now(), key, tempo: this.passTempo, accuracy: summary.noteAccuracy, timing: summary.timingAccuracy, mode }, ...prefs.sessions].slice(0, 30);
      this.savePrefs({ progress: { ...prefs.progress, [key]: r.progress }, sessions, tempo: nextTempo });
      this.set({ lastPass: { ...summary, tempo: this.passTempo, nextTempo }, tempo: nextTempo, diagnosis: this.diagnosePass(song) });
      // Move on once this selection is mastered.
      if (getAppSetting("learn.autoAdvance") && r.progress.mastered) {
        const next = stepSection(this.snapshot.sections, selection, 1);
        if (next) {
          this.stop();
          this.selectSection(next);
          return;
        }
      }
    }
    const repeats = getAppSetting("learn.loopRepeats");
    const more = getAppSetting("learn.loop") && (repeats === 0 || this.snapshot.pass + 1 < repeats);
    if (!more) {
      this.stop();
      this.restAt(selectionTimes(song, selection).start);
      return;
    }
    const rest = getAppSetting("learn.restSeconds");
    if (rest > 0) {
      this.tr = pause(this.tr, this.now());
      this.restUntil = this.now() + rest * 1000;
      this.set({ waiting: false });
    } else this.startPass(false);
  }

  /** Feed the pass to the diagnosis (findings + a suggestion). */
  private diagnosePass(song: LearnSong): Diagnosis | null {
    const { mode, hands } = this.snapshot;
    if (mode === "listen" || this.practiced.length === 0) return null;
    const chordOf = new Map<string, number>();
    const attempts: NoteAttempt[] = this.practiced.map((n, j) => {
      const key = `${n.hand}:${n.start.toFixed(4)}`;
      if (!chordOf.has(key)) chordOf.set(key, chordOf.size);
      const hit = this.playJ ? this.playJ.status[j] === NoteStatus.Hit : true;
      const played = this.playJ && hit ? { playedStart: this.playJ.playedStart[j], playedDuration: Number.isNaN(this.playJ.playedDuration[j]) ? undefined : this.playJ.playedDuration[j] } : {};
      return {
        midi: n.midi,
        hand: n.hand,
        expectedStart: n.start,
        expectedDuration: n.end - n.start,
        measure: n.measure,
        measureLabel: song.measures[n.measure]?.label ?? String(n.measure + 1),
        beatValue: n.beats,
        chordId: chordOf.get(key)!,
        result: hit ? "hit" : "missed",
        velocity: n.velocity,
        ...played,
      };
    });
    try {
      return diagnose({ attempts, extras: this.passExtras, rate: this.passTempo / 100, qpm: song.qpm, mode: mode === "wait" ? "wait" : "play", hands });
    } catch {
      return null;
    }
  }

  /** Apply the diagnosis suggestion: tempo, focus measures, hand. */
  applySuggestion(): void {
    const d = this.snapshot.diagnosis?.suggestion;
    if (!d) return;
    if (d.focus) this.setSelection({ first: d.focus.first, last: d.focus.last });
    if (d.hand) this.setHands(d.hand);
    if (d.rate) this.setTempo(d.rate * 100);
  }

  // ---- the clock ------------------------------------------------------------------

  tick(): void {
    const now = this.now();
    if (this.restUntil) {
      if (now >= this.restUntil) {
        this.restUntil = 0;
        this.startPass(false);
      }
      return;
    }
    if (this.snapshot.midiOut !== null || nativeAvailable()) {
      if (now - this.outPoll > 2000) {
        this.outPoll = now;
        void this.pollMidiOut(true);
      }
    }
    const song = this.snapshot.song;
    if (!song) return;
    if (!this.snapshot.playing) {
      this.updateKeys(false);
      return;
    }
    const rate = this.tr.rate;
    let pos = positionAt(this.tr, now);
    const { start, end } = selectionTimes(song, this.snapshot.selection);
    // Wait mode: hold at the current step.
    if (this.waitJ) {
      const step = this.waitJ.current;
      const hold = step ? step.time : null;
      if (hold !== this.tr.hold) {
        this.tr = setHold(this.tr, hold, now);
        if (hold === null || hold > pos) this.resync();
      }
      const waiting = isHeld(this.tr, now);
      if (waiting !== this.snapshot.waiting) this.set({ waiting });
      pos = positionAt(this.tr, now);
    }
    if (this.snapshot.countingIn && pos >= start) this.set({ countingIn: false, countBeat: null });
    // Clicks (count-in, metronome): on the computer unless they go to the keyboard only.
    const computerClicks = getAppSetting("learn.clickOutput") !== "keyboard" || !this.snapshot.midiOut?.port;
    while (this.nextClick < this.clickTimes.length && this.clickTimes[this.nextClick].time <= pos) {
      const c = this.clickTimes[this.nextClick++];
      if (computerClicks && pos - c.time < 0.12 * rate) playClickTrack([{ at: 0, kind: c.accent ? "accent" : "beat" }]);
      if (c.count && this.snapshot.countingIn) this.set({ countBeat: c.count });
    }
    if (this.playJ) {
      const missed = this.playJ.advance(pos, rate);
      if (missed.length) {
        for (const n of missed) this.passTrouble[n.measure] = (this.passTrouble[n.measure] ?? 0) + 1;
        const l = this.snapshot.live;
        this.set({ live: { ...l, missed: l.missed + missed.length, streak: 0 } });
      }
    }
    if (pos >= end - 1e-6) {
      this.finishPass();
      return;
    }
    this.updateKeys(false);
  }

  // ---- input ----------------------------------------------------------------------

  midi(ev: MidiEvent): void {
    if (ev.kind !== "noteOn" && ev.kind !== "noteOff") return;
    const note = (ev as { note?: number }).note;
    if (note === undefined) return;
    const now = this.now();
    const down = ev.kind === "noteOn" && ((ev as { velocity?: number }).velocity ?? 1) > 0;
    if (down && this.output.isEcho(note, now)) return;
    if (!down) {
      this.held.delete(note);
      if (this.snapshot.playing && this.waitJ?.noteOff(note)) this.tick();
      this.playJ?.noteOff(note, this.position());
      this.updateKeys(true);
      return;
    }
    this.held.add(note);
    if (!this.snapshot.playing) this.autoStartWait(note);
    const pos = this.position();
    const rate = this.tr.rate;
    const live = this.snapshot.live;
    if (this.snapshot.playing && this.waitJ) {
      const r = this.waitJ.noteOn(note, pos, rate);
      if (r.kind === "hit") {
        this.recentHits.set(note, now);
        this.set({ live: { ...live, hits: live.hits + 1, streak: live.streak + 1 } });
        if (r.complete) {
          // Back on track after a jump back: mistakes count again.
          this.reorienting = false;
          // Release the hold now: the tick moves it to the next step and sends the next segment.
          this.tick();
        }
      } else if (r.kind === "wrong") {
        if (this.reorienting) {
          // Finding your place after a jump back: show the key, but no second jump or count.
          this.waitJ.forgiveWrong();
          this.recentWrong.set(note, now);
        } else {
          this.wrongKey(note, pos);
          this.backOnMistake();
        }
        if (r.advanced) this.tick();
      }
    } else if (this.snapshot.playing && this.playJ) {
      const r = this.playJ.noteOn(note, pos, rate);
      if (r.kind === "hit") {
        this.recentHits.set(note, now);
        this.set({ live: { ...live, hits: live.hits + 1, streak: live.streak + 1 } });
      } else if (!this.judging.free) this.wrongKey(note, pos);
    }
    this.updateKeys(true);
  }

  /**
   * Wait for me starts (or resumes) when you play the step it is waiting for
   * (learn.wait.autoStart); any other key leaves it stopped.
   */
  private autoStartWait(note: number): void {
    const { mode, song } = this.snapshot;
    if (mode !== "wait" || !song || !getAppSetting("learn.wait.autoStart")) return;
    if (this.waitJ && !this.waitJ.done) {
      if (this.waitJ.current?.notes.some((n) => n.midi === note)) this.togglePlay();
      return;
    }
    const from = this.skipped ? this.position() : null;
    this.startPass(true, from);
    const step = this.waitJ?.current;
    if (!step || !step.notes.some((n) => n.midi === note)) {
      this.stop();
      this.skipped = from !== null;
      this.restAt(from ?? selectionTimes(song, this.snapshot.selection).start);
      return;
    }
    this.skipped = false;
    // Go straight to the first step (skip leading rests) so this key counts.
    const now = this.now();
    this.tr = setHold(seek(this.tr, step.time, now), step.time, now);
    this.resync();
  }

  /**
   * Wait for me, on a mistake "Go back" (learn.wait.onMistake = "back"): a
   * wrong key sends the music back (learn.wait.backTo: beats, measure start
   * or selection start; never before the selection). One jump per mistake:
   * until a step is played right again, further wrong keys neither jump nor
   * count (reorienting); wrong keys within BACK_DEBOUNCE_MS (a smudged chord)
   * also count once.
   */
  private backOnMistake(): void {
    const song = this.snapshot.song;
    const j = this.waitJ;
    if (!song || !j?.current || getAppSetting("learn.wait.onMistake") !== "back") return;
    const now = this.now();
    if (now - this.lastBackMs < BACK_DEBOUNCE_MS) return;
    this.lastBackMs = now;
    const { start } = selectionTimes(song, this.snapshot.selection);
    const to = getAppSetting("learn.wait.backTo");
    const target = backTarget(song, j.current.time, start, to, getAppSetting("learn.wait.backBeats"));
    // Resets (measure / start): already on the first note there, so stay instead of going further back.
    const firstThere = j.steps.find((s) => s.time >= target - 1e-6);
    if (to !== "beats" && firstThere === j.current) return;
    j.reset(target);
    this.reorienting = true;
    const step = j.current;
    this.output.stop();
    this.tr = setHold(seek(this.tr, target, now), step ? step.time : null, now);
    this.resync();
  }

  private wrongKey(midi: number, pos: number): void {
    this.recentWrong.set(midi, this.now());
    this.markList = [...this.markList.slice(-(MAX_MARKS - 1)), { midi, time: pos, color: this.colors.wrong }];
    const m = this.snapshot.song ? measureAt(this.snapshot.song, pos) : 0;
    this.passTrouble[m] = (this.passTrouble[m] ?? 0) + 1;
    const song = this.snapshot.song;
    const near = this.practiced.filter((n) => Math.abs(n.start - pos) < 0.5 * this.tr.rate).sort((a, b) => Math.abs(a.start - pos) - Math.abs(b.start - pos))[0];
    this.passExtras.push({ midi, time: pos, measure: m, measureLabel: song?.measures[m]?.label ?? String(m + 1), nearestExpectedMidi: near?.midi, hand: near?.hand });
    const l = this.snapshot.live;
    this.set({ live: { ...l, wrong: l.wrong + 1, streak: 0 } });
  }

  // ---- keyboard guide ---------------------------------------------------------------

  /** Keys to show: what to press next (hand colours), what plays, what you press (right / wrong). */
  private updateKeys(force: boolean): void {
    const song = this.snapshot.song;
    if (!song) return;
    const now = this.now();
    const pos = positionAt(this.tr, now);
    const states = new Map<number, DigitalKeyState>();
    const colors = new Map<number, string>();
    const { mode, hands } = this.snapshot;
    const mine = handsFilter(hands);
    const soon = 0.25 * this.tr.rate;
    // Targets: the wait step, or notes reaching the line in the next quarter second.
    const targets: SongNote[] = this.waitJ?.current
      ? this.waitJ.current.notes.filter((n) => !this.waitJ!.satisfied.has(n.midi))
      : soundingAt(song, pos + soon).filter((n) => n.start >= pos - 0.05 && n.start <= pos + soon && (mode === "listen" || mine(n.hand)));
    const hideOther = mode !== "listen" && getAppSetting("learn.otherHandBars") === "hide";
    for (const n of soundingAt(song, pos)) {
      if (mode === "listen" || (!mine(n.hand) && !hideOther)) {
        states.set(n.midi, "playback");
        colors.set(n.midi, n.hand === "left" ? this.colors.left : this.colors.right);
      }
    }
    for (const n of targets) {
      states.set(n.midi, "target");
      colors.set(n.midi, n.hand === "left" ? this.colors.left : this.colors.right);
    }
    for (const m of this.held) {
      const hit = (this.recentHits.get(m) ?? -1e9) > (this.recentWrong.get(m) ?? -1e9);
      states.set(m, mode === "listen" || (!this.waitJ && !this.playJ) ? "pressed" : hit ? "correct" : "wrong");
      colors.delete(m);
    }
    const sig = [...states].map(([k, v]) => `${k}${v[0]}`).join(",");
    if (force || sig !== this.lastKeysSig) {
      this.lastKeysSig = sig;
      this.set({ keyStates: states, keyColors: colors, measure: measureAt(song, pos) });
    }
    if (getAppSetting("learn.theory")) {
      const sounding = soundingAt(song, Math.max(pos, 0)).map((n) => n.midi);
      const m = song.measures[measureAt(song, pos)];
      const fifths = m?.keyFifths ?? 0;
      const minor = m?.keyMinor ?? false;
      const hsig = `${sounding.join(",")}|${fifths}${minor}`;
      if (hsig !== this.lastHarmonySig) {
        this.lastHarmonySig = hsig;
        const key = this.snapshot.keyNow;
        this.set({
          harmony: harmonyOf(sounding, fifths, minor),
          roles: noteRoles(sounding, fifths, minor),
          keyNow: key && key.fifths === fifths && key.minor === minor ? key : { fifths, minor },
        });
      }
    }
  }

  // ---- saving ---------------------------------------------------------------------

  private savePrefs(patch: Partial<LearnPrefs>): void {
    const prefs = { ...this.snapshot.prefs, ...patch };
    this.set({ prefs });
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flushSave(), 800);
  }

  private flushSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    const generatedId = this.generatedId;
    if (generatedId && generatedId === this.snapshot.workId) {
      const registry = getAppSetting("learn.exerciseProgress") as Record<string, LearnPrefs>;
      setAppSetting("learn.exerciseProgress", { ...registry, [generatedId]: this.snapshot.prefs });
      return;
    }
    const work = this.work;
    if (!work || work.id !== this.snapshot.workId) return;
    const practice = { ...((work.practice as Record<string, unknown> | null) ?? {}), learn: this.snapshot.prefs };
    work.practice = practice;
    void this.client.call("library_update", { workId: work.id, patch: { practice } }).catch(() => {});
  }
}
