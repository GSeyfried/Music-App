// Music library and sheet music practice state, outside React (same pattern
// as src/practice/practiceStore.ts). The store subscribes to the engine
// client itself (`scoreSession` / `scoreFollow` events are ignored by
// EngineStore) and reports command errors through EngineStore's error list.
//
// Ordering: replies to slow requests (open a work, load an expected
// sequence, start/stop) apply only if nothing newer happened since they
// were sent, so a late reply never overwrites newer state.

import type { EngineClient } from "../engine/client";
import { toEngineError, type EngineEvent, type LooperCommand } from "../engine/protocol";
import type { EngineStore } from "../engine/store";
import { defaultTransport } from "../models/domain";
import { getAppSetting } from "../settings/appSettings";
import type {
  ExpectedEvent,
  FollowConfig,
  ImportReport,
  ListenSource,
  LiveMark,
  PartSelection,
  PerformedNote,
  Score,
  ScoreStatus,
  SessionRecord,
  SessionSpec,
  SessionSummary,
  Work,
  WorkPatch,
  WorkSummary,
} from "./types";
import { DEFAULT_QPM, TICKS_PER_QUARTER } from "./types";
import { loopDone } from "./hotkeys";
import { loopPassPercent, stepMeasure } from "./playAlongTransport";

export type ScoreViewName = "library" | "practice";

export interface MeasureRange {
  first: number;
  last: number;
}

export interface ScoreSnapshot {
  view: ScoreViewName;
  /** The engine has no library commands (an older engine build). */
  unsupported: boolean;
  works: WorkSummary[];
  query: string;
  /** Reports of the last import, until dismissed. */
  importReports: ImportReport[] | null;
  busy: boolean;
  work: Work | null;
  arrangementId: string | null;
  score: Score | null;
  selection: PartSelection;
  /** Selected measures (loop practice and the next session's range). */
  range: MeasureRange | null;
  /** Expected sequence for the selection and range. */
  expected: ExpectedEvent[] | null;
  status: ScoreStatus | null;
  /** Live marks per expected event. */
  marks: LiveMark[];
  /** Next expected event while following. */
  cursor: number | null;
  lastPlayed: PerformedNote | null;
  confidence: number;
  tempoRatio: number | null;
  wrongTries: number;
  pass: number;
  passesCompleted: number;
  /** Result being shown (just finished, or opened from history). */
  result: SessionRecord | null;
  /** Expected sequence the result refers to. */
  resultExpected: ExpectedEvent[] | null;
  history: SessionSummary[];
  /** Expected event index the playback cursor is on, while the score plays. */
  playbackIndex: number | null;
  /**
   * Playback clock while the score plays: score seconds from the first
   * expected event = (now − startedMs) / 1000 / scale. Falling notes read it
   * per frame; null when not playing. `offsetSec` is where this pass started
   * (score seconds from the first expected event), for playback from mid-piece.
   */
  playbackClock: { startedMs: number; scale: number; offsetSec?: number } | null;
  /** Expected index Listen starts from when not following (Back / Forward move it). */
  playStart: number;
  /** Listen's loop pass (0 = first) and its tempo percent while it plays. */
  listenPass: number;
  listenPercent: number | null;
}

const DEFAULT_SELECTION: PartSelection = { partId: "", staff: null, voice: null, topLineOnly: false };

/** Follow configuration from the app settings (engine defaults for the rest). */
export function followFromSettings(loop: boolean): Partial<FollowConfig> {
  const rule = getAppSetting("score.chordRule");
  return {
    mode: getAppSetting("score.mode"),
    octaveTolerant: getAppSetting("score.octaveTolerant"),
    transpose: getAppSetting("score.transpose"),
    chordRule: rule === "auto" ? null : rule,
    loopEnabled: loop,
  };
}

/** Quarter notes per minute at the start of the score. */
export function scoreQpm(score: Score | null): number {
  return score?.tempo[0]?.qpm ?? DEFAULT_QPM;
}

/** Notes to hear the expected events at `percent` of the score's tempo (seconds from the first event). */
export function playbackNotes(expected: ExpectedEvent[], score: Score | null, percent: number, transpose = 0) {
  const scale = 100 / Math.max(1, percent);
  const t0 = expected[0]?.time ?? 0;
  const qpm = scoreQpm(score);
  return expected.flatMap((e, i) => {
    const next = expected[i + 1];
    let dur: number;
    if (next && next.tick > e.tick) dur = (e.duration / (next.tick - e.tick)) * (next.time - e.time);
    else dur = (e.duration / TICKS_PER_QUARTER) * (60 / qpm);
    return e.pitches.map((p) => ({ midi: p + transpose, start: (e.time - t0) * scale, duration: Math.max(0.05, dur * scale * 0.95) }));
  });
}

export class ScoreStore {
  private snapshot: ScoreSnapshot = {
    view: "library",
    unsupported: false,
    works: [],
    query: "",
    importReports: null,
    busy: false,
    work: null,
    arrangementId: null,
    score: null,
    selection: DEFAULT_SELECTION,
    range: null,
    expected: null,
    status: null,
    marks: [],
    cursor: null,
    lastPlayed: null,
    confidence: 1,
    tempoRatio: null,
    wrongTries: 0,
    pass: 0,
    passesCompleted: 0,
    result: null,
    resultExpected: null,
    history: [],
    playbackIndex: null,
    playbackClock: null,
    playStart: 0,
    listenPass: 0,
    listenPercent: null,
  };
  private listeners = new Set<() => void>();
  /** Bumps on every scoreSession event (orders start/stop replies against events). */
  private statusSeq = 0;
  /** Bumps on every open/selection change (drops stale expected/work replies). */
  private loadSeq = 0;
  private playbackStop: (() => void) | null = null;
  /** The audio starter Listen was started with (reused for later loop passes and Back/Forward). */
  private playAudio: ((notes: ReturnType<typeof playbackNotes>) => (() => void) | null) | null = null;

  constructor(
    private client: EngineClient,
    private engineStore: EngineStore,
  ) {}

  getSnapshot = (): ScoreSnapshot => this.snapshot;

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  private set(patch: Partial<ScoreSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const l of [...this.listeners]) l();
  }

  async connect(): Promise<() => void> {
    const unsubscribe = await this.client.subscribe((e) => this.applyEvent(e));
    if (this.client.kind !== "unavailable") {
      // Bundled scores appear in the Library without an import step (library.seedPreinstalled).
      if (getAppSetting("library.seedPreinstalled")) {
        const seeded = await this.client.call("library_seed_preinstalled", {}).catch(() => undefined);
        if (seeded?.failed.length) console.warn("Some bundled scores could not be added", seeded.failed);
      }
      await this.refresh();
      const status = await this.client.call("score_status").catch(() => undefined);
      if (status) this.set({ status });
    }
    return () => {
      unsubscribe();
      this.stopPlayback();
    };
  }

  private async attempt<T>(op: () => Promise<T>): Promise<T | undefined> {
    this.set({ busy: true });
    try {
      return await op();
    } catch (e) {
      const err = toEngineError(e);
      if (err.kind === "invalid" && /no command "(library|score)_/.test(err.message ?? "")) this.set({ unsupported: true });
      else this.engineStore.pushError(err);
      return undefined;
    } finally {
      this.set({ busy: false });
    }
  }

  applyEvent(e: EngineEvent): void {
    switch (e.type) {
      case "scoreSession": {
        this.statusSeq += 1;
        this.set({ status: e.payload });
        return;
      }
      case "scoreFollow": {
        const u = e.payload;
        const s = this.snapshot;
        if (!s.work || u.workId !== s.work.id) return;
        let marks = s.marks;
        const passChanged = u.pass !== s.pass;
        if (passChanged) {
          // A new pass (loop, restart, reposition) starts with clean marks from its start.
          marks = s.marks.map(() => "pending" as LiveMark);
        }
        if (u.marks.length > 0 || passChanged) {
          marks = [...marks];
          for (const [i, m] of u.marks) if (i >= 0 && i < marks.length) marks[i] = m;
        }
        const lastPlayed = u.revised && s.lastPlayed && u.revised.index === s.lastPlayed.index ? u.revised : (u.played ?? s.lastPlayed);
        this.set({
          marks,
          cursor: u.cursor,
          lastPlayed: u.played ?? lastPlayed,
          confidence: u.confidence,
          tempoRatio: u.tempoRatio,
          wrongTries: u.wrongTries,
          pass: u.pass,
          passesCompleted: s.passesCompleted + (u.passComplete ? 1 : 0),
        });
        // Slow-down per loop pass: the follower follows the player, so only the click changes.
        if (u.passComplete && getAppSetting("score.metronome") && getAppSetting("score.loopSlowdownPercent") > 0 && s.range && getAppSetting("score.loopSelection")) {
          void this.metronome(true, this.snapshot.passesCompleted);
        }
        return;
      }
      default:
        return;
    }
  }

  // ---- library -------------------------------------------------------------------

  async refresh(): Promise<void> {
    const query = this.snapshot.query;
    const works = await this.attempt(() => this.client.call("library_list", { query: query || null }));
    if (works && query === this.snapshot.query) this.set({ works });
  }

  async search(query: string): Promise<void> {
    this.set({ query });
    await this.refresh();
  }

  async importFiles(paths: string[]): Promise<ImportReport[] | undefined> {
    if (paths.length === 0) return undefined;
    const reports = await this.attempt(() => this.client.call("library_import", { paths }));
    if (reports) {
      this.set({ importReports: reports });
      await this.refresh();
    }
    return reports;
  }

  dismissImport(): void {
    this.set({ importReports: null });
  }

  async updateWork(workId: string, patch: WorkPatch): Promise<boolean> {
    const work = await this.attempt(() => this.client.call("library_update", { workId, patch }));
    if (!work) return false;
    if (this.snapshot.work?.id === workId) this.set({ work });
    await this.refresh();
    return true;
  }

  async removeWork(workId: string): Promise<void> {
    const done = await this.attempt(async () => {
      await this.client.call("library_remove", { workId });
      return true;
    });
    if (!done) return;
    if (this.snapshot.work?.id === workId) this.closeWork();
    await this.refresh();
  }

  /** Open a work in the practice view (its first arrangement, first part). */
  async openWork(workId: string): Promise<void> {
    const seq = ++this.loadSeq;
    const work = await this.attempt(() => this.client.call("library_get", { workId }));
    if (!work || seq !== this.loadSeq) return;
    this.set({
      view: "practice",
      work,
      arrangementId: null,
      score: null,
      expected: null,
      range: null,
      result: null,
      resultExpected: null,
      marks: [],
      cursor: null,
      lastPlayed: null,
      history: [],
    });
    void this.loadHistory();
    const arr = work.arrangements[0];
    if (arr) await this.openArrangement(arr.id);
  }

  async openArrangement(arrangementId: string): Promise<void> {
    const work = this.snapshot.work;
    if (!work) return;
    const seq = ++this.loadSeq;
    const score = await this.attempt(() => this.client.call("library_score", { workId: work.id, arrangementId }));
    if (!score || seq !== this.loadSeq) return;
    const remembered = (work.practice as { partId?: string } | null)?.partId;
    const partId = score.parts.some((p) => p.id === remembered) ? (remembered as string) : (score.parts[0]?.id ?? "");
    this.set({ arrangementId, score, selection: { ...DEFAULT_SELECTION, partId }, range: null });
    await this.loadExpected();
  }

  closeWork(): void {
    this.loadSeq += 1;
    this.stopPlayback();
    this.set({ view: "library", work: null, score: null, arrangementId: null, expected: null, result: null, resultExpected: null, range: null, marks: [], cursor: null });
    // Session counts and last-practiced times may have changed.
    void this.refresh();
  }

  private async loadExpected(): Promise<void> {
    const s = this.snapshot;
    if (!s.work || !s.arrangementId) return;
    const seq = ++this.loadSeq;
    const range: [number, number] | null = s.range ? [s.range.first, s.range.last] : null;
    const seqResult = await this.attempt(() =>
      this.client.call("score_expected", { workId: s.work!.id, arrangementId: s.arrangementId!, selection: s.selection, range }),
    );
    if (!seqResult || seq !== this.loadSeq) return;
    this.set({ expected: seqResult.events, marks: seqResult.events.map(() => "pending" as LiveMark), cursor: null, playStart: 0 });
  }

  async setSelection(patch: Partial<PartSelection>): Promise<void> {
    const selection = { ...this.snapshot.selection, ...patch };
    this.set({ selection, result: null });
    const work = this.snapshot.work;
    if (work && patch.partId) {
      // Remember the part per work (does not reorder the library).
      void this.client.call("library_update", { workId: work.id, patch: { practice: { ...((work.practice as object) ?? {}), partId: patch.partId } } }).catch(() => {});
    }
    await this.loadExpected();
  }

  /**
   * A measure was clicked. While following, the follower continues from there.
   * Otherwise the click selects it (with `extend`, from the current selection's start).
   */
  async clickMeasure(measure: number, extend: boolean): Promise<void> {
    if (this.snapshot.status?.active && !extend) {
      await this.reposition(measure);
      return;
    }
    const cur = this.snapshot.range;
    const range: MeasureRange =
      extend && cur ? { first: Math.min(cur.first, measure), last: Math.max(cur.last, measure) } : { first: measure, last: measure };
    await this.setRange(range);
  }

  /** Move an active follower without ending the take. */
  async reposition(measure: number): Promise<void> {
    if (!this.snapshot.status?.active) return;
    await this.attempt(() => this.client.call("score_reposition", { measure }));
  }

  /** Arm/cancel one-note capture while learning a Play along MIDI control key. */
  async captureNextMidi(enabled: boolean): Promise<boolean> {
    if (!this.snapshot.status?.active) return true;
    return (await this.attempt(() => this.client.call("score_capture_next_midi", { enabled }))) !== undefined;
  }

  async setRange(range: MeasureRange | null): Promise<void> {
    this.set({ range, result: null });
    await this.loadExpected();
  }

  // ---- following -------------------------------------------------------------------

  /** Play along control keys (score/hotkeys.ts); the follower ignores them when played on a keyboard. */
  private controls: [number, number, number, number] = [-1, -1, -1, -1];

  setControlNotes(notes: [number, number, number, number]): void {
    this.controls = notes;
  }

  specFor(): SessionSpec | null {
    const s = this.snapshot;
    if (!s.work || !s.arrangementId) return null;
    const loop = !!s.range && getAppSetting("score.loopSelection");
    return {
      workId: s.work.id,
      arrangementId: s.arrangementId,
      selection: s.selection,
      range: s.range ? [s.range.first, s.range.last] : null,
      follow: { ...followFromSettings(loop), controlNotes: this.controls },
      tempoPercent: getAppSetting("score.tempoPercent"),
    };
  }

  async start(listen: ListenSource): Promise<boolean> {
    const spec = this.specFor();
    if (!spec) return false;
    this.stopPlayback();
    const seq = this.statusSeq;
    this.set({
      marks: (this.snapshot.expected ?? []).map(() => "pending" as LiveMark),
      cursor: 0,
      lastPlayed: null,
      wrongTries: 0,
      pass: 0,
      passesCompleted: 0,
      tempoRatio: null,
      confidence: 1,
      result: null,
      resultExpected: null,
    });
    const status = await this.attempt(() => this.client.call("score_start", { spec, listen }));
    if (!status) return false;
    if (seq === this.statusSeq) this.set({ status });
    if (getAppSetting("score.metronome")) await this.metronome(true);
    return true;
  }

  async stop(save = true): Promise<SessionRecord | undefined> {
    const seq = this.statusSeq;
    const record = await this.attempt(() => this.client.call("score_stop", { save }));
    if (getAppSetting("score.metronome")) await this.metronome(false);
    if (!record) return undefined;
    if (seq === this.statusSeq) this.set({ status: { ...(this.snapshot.status as ScoreStatus), active: false } });
    this.set({ result: record, resultExpected: this.snapshot.expected, cursor: null });
    await this.loadHistory();
    return record;
  }

  async cancel(): Promise<void> {
    const status = await this.attempt(() => this.client.call("score_cancel"));
    if (getAppSetting("score.metronome")) await this.metronome(false);
    if (status) this.set({ status, cursor: null });
  }

  /** Start or stop the looper's click at the score's tempo × the Tempo setting (slowed for loop pass `pass`). */
  private async metronome(on: boolean, pass = 0): Promise<void> {
    const score = this.snapshot.score;
    const sendLooper = (command: LooperCommand) => this.client.looper(command).catch((e) => this.engineStore.pushError(toEngineError(e)));
    if (!on) {
      await sendLooper({ type: "stop" });
      return;
    }
    const time = score?.measures[0]?.time ?? { beats: 4, beatType: 4 };
    const percent = loopPassPercent(getAppSetting("score.tempoPercent"), pass, getAppSetting("score.loopSlowdownPercent"), getAppSetting("score.loopSlowdownFloorPercent"));
    const bpm = scoreQpm(score) * (percent / 100) * (time.beatType / 4);
    await sendLooper({
      type: "setTransport",
      transport: {
        bpm: Math.round(bpm * 10) / 10,
        timeSignature: { numerator: time.beats, denominator: time.beatType },
        mode: "synced",
        metronome: { ...(this.engineStore.getSnapshot().looper?.transport.metronome ?? defaultTransport.metronome), enabled: true },
      },
    });
    if (pass === 0) await sendLooper({ type: "play" });
  }

  // ---- history -----------------------------------------------------------------------

  async loadHistory(): Promise<void> {
    const work = this.snapshot.work;
    if (!work) return;
    const history = await this.client.call("library_sessions", { workId: work.id }).catch(() => undefined);
    if (history && this.snapshot.work?.id === work.id) this.set({ history });
  }

  async openSession(sessionId: string): Promise<void> {
    const work = this.snapshot.work;
    if (!work) return;
    const record = await this.attempt(() => this.client.call("library_session", { workId: work.id, sessionId }));
    if (!record || this.snapshot.work?.id !== work.id) return;
    const { workId, arrangementId, selection, range } = record.spec;
    const expected = await this.attempt(() => this.client.call("score_expected", { workId, arrangementId, selection, range }));
    if (!expected) return;
    this.set({ result: record, resultExpected: expected.events });
  }

  async deleteSession(sessionId: string): Promise<void> {
    const work = this.snapshot.work;
    if (!work) return;
    await this.attempt(() => this.client.call("library_delete_session", { workId: work.id, sessionId }));
    if (this.snapshot.result?.id === sessionId) this.set({ result: null, resultExpected: null });
    await this.loadHistory();
  }

  closeResult(): void {
    this.set({ result: null, resultExpected: null });
  }

  // ---- playback ----------------------------------------------------------------------

  /** Listen loops when a selection is set to loop (same rule as following). */
  private listenLoops(): boolean {
    return !!this.snapshot.range && getAppSetting("score.loopSelection");
  }

  /**
   * Play the selected part from `playStart` (Back / Forward move it). `play`
   * starts the audio (the preview piano) and returns its stop function; the
   * playback cursor follows the clock. With a looping selection, Listen
   * repeats it (`score.loopRepeats` passes, 0 = endless), each pass slower by
   * `score.loopSlowdownPercent` down to `score.loopSlowdownFloorPercent`.
   */
  startPlayback(play: (notes: ReturnType<typeof playbackNotes>) => (() => void) | null, now: () => number = () => performance.now()): void {
    this.playAudio = play;
    this.runPass(this.snapshot.playStart, 0, now);
  }

  private runPass(from: number, pass: number, now: () => number): void {
    const { expected, score } = this.snapshot;
    const play = this.playAudio;
    if (!expected || expected.length === 0 || !play) return;
    this.stopAudioOnly();
    const start = Math.max(0, Math.min(from, expected.length - 1));
    const slice = expected.slice(start);
    const percent = loopPassPercent(getAppSetting("score.tempoPercent"), pass, getAppSetting("score.loopSlowdownPercent"), getAppSetting("score.loopSlowdownFloorPercent"));
    const notes = playbackNotes(slice, score, percent, getAppSetting("score.transpose"));
    const stopAudio = play(notes);
    const scale = 100 / percent;
    const t0 = slice[0].time;
    const offsetSec = t0 - expected[0].time;
    const started = now();
    const end = Math.max(...notes.map((n) => n.start + n.duration));
    const timer = setInterval(() => {
      const elapsed = (now() - started) / 1000;
      if (elapsed > end) {
        if (this.listenLoops() && !loopDone(pass + 1, getAppSetting("score.loopRepeats"))) this.runPass(0, pass + 1, now);
        else this.stopPlayback();
        return;
      }
      let i = 0;
      while (i + 1 < slice.length && (slice[i + 1].time - t0) * scale <= elapsed) i++;
      if (start + i !== this.snapshot.playbackIndex) this.set({ playbackIndex: start + i });
    }, 40);
    this.set({ playbackIndex: start, playbackClock: { startedMs: started, scale, offsetSec }, listenPass: pass, listenPercent: percent });
    this.playbackStop = () => {
      clearInterval(timer);
      stopAudio?.();
    };
  }

  private stopAudioOnly(): void {
    const stop = this.playbackStop;
    this.playbackStop = null;
    stop?.();
  }

  /**
   * Back (-1) / Forward (+1) one measure while not following: moves where
   * Listen starts and, while it plays, restarts it from there.
   */
  movePlayStart(dir: -1 | 1, now: () => number = () => performance.now()): number {
    const { expected, playbackIndex } = this.snapshot;
    if (!expected?.length) return 0;
    const next = stepMeasure(expected, playbackIndex ?? this.snapshot.playStart, dir);
    this.set({ playStart: next });
    if (playbackIndex !== null) this.runPass(next, this.snapshot.listenPass, now);
    return next;
  }

  stopPlayback(): void {
    const stop = this.playbackStop;
    this.playbackStop = null;
    stop?.();
    if (this.snapshot.playbackIndex !== null || this.snapshot.playbackClock !== null) this.set({ playbackIndex: null, playbackClock: null, listenPercent: null });
  }
}
