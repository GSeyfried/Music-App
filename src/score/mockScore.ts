// Simulated music library and score follower for the browser (`npm run dev`)
// and tests. Seeded with the crate's test fixtures (converted to canonical
// JSON by `cargo run -p voiceloop-score --example score_json`). The follower
// is scripted, not real: while a session listens it "plays" the expected
// events at the score's tempo, with one wrong and one skipped note in the
// first pass, so every UI state can be seen without a microphone.
//
// Tests set `autoPlayMs = 0` and drive the script with `step()`.

import type { EngineError, EngineEvent } from "../engine/protocol";
import melodyScore from "./fixtures/melody.score.json";
import melodyExpected from "./fixtures/melody.expected.json";
import repeatsScore from "./fixtures/repeats.score.json";
import repeatsExpected from "./fixtures/repeats.expected.json";
import pianoScore from "./fixtures/piano.score.json";
import pianoExpected from "./fixtures/piano.expected.json";
import type {
  EventOutcome,
  ExpectedEvent,
  ExpectedSequence,
  FollowConfig,
  FollowUpdate,
  ImportReport,
  ListenSource,
  LiveMark,
  MeasureResult,
  NoteResult,
  PartSelection,
  PerformedNote,
  Score,
  ScoreStatus,
  SessionRecord,
  SessionSpec,
  SessionSummary,
  Summary,
  Work,
  WorkPatch,
  WorkSummary,
} from "./types";

export interface MockScoreHost {
  emit(event: EngineEvent): void;
}

interface Entry {
  work: Work;
  score: Score | null;
  expected: ExpectedSequence | null;
  sessions: SessionRecord[];
}

interface Live {
  spec: SessionSpec;
  listen: ListenSource;
  expected: ExpectedEvent[];
  cursor: number;
  pass: number;
  marks: LiveMark[];
  performed: PerformedNote[];
  /** Expected index the script plays next (differs from cursor after a skip). */
  step: number;
  startedMs: number;
  time: number;
  outcomes: Map<number, NoteResult>;
  wrongTries: number;
}

const invalid = (message: string): EngineError => ({ kind: "invalid", message });

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function workFor(id: string, title: string, score: Score | null, original: string, kind: Work["assets"][number]["kind"], now: number): Work {
  return {
    formatVersion: 1,
    id,
    title,
    composer: score?.metadata.composer ?? null,
    arranger: score?.metadata.arranger ?? null,
    tags: [],
    notes: "",
    createdMs: now,
    modifiedMs: now,
    lastPracticedMs: null,
    sessionCount: 0,
    assets: [{ id: `a-${id}`, kind, file: `assets/a-${id}-${original}`, originalName: original, bytes: 4096, importedMs: now }],
    arrangements: score
      ? [
          {
            id: `r-${id}`,
            name: score.parts.length === 1 ? score.parts[0].name : "Full score",
            origin: "imported",
            sourceAsset: `a-${id}`,
            scoreFile: `arrangements/r-${id}.score.json`,
            createdMs: now,
            parts: score.parts.map((p) => ({
              id: p.id,
              name: p.name,
              staves: p.staves,
              transpose: p.transpose.chromatic + 12 * p.transpose.octaveChange,
              voices: [1],
              range: null,
            })),
            measures: score.measures.length,
            unsupported: score.unsupported,
            warnings: [],
            verified: true,
          },
        ]
      : [],
    practice: null,
  };
}

function summaryOf(w: Work): WorkSummary {
  const first = w.arrangements[0];
  return {
    id: w.id,
    title: w.title,
    composer: w.composer,
    arranger: w.arranger,
    tags: w.tags,
    createdMs: w.createdMs,
    modifiedMs: w.modifiedMs,
    lastPracticedMs: w.lastPracticedMs,
    sessionCount: w.sessionCount,
    assetKinds: [...new Set(w.assets.map((a) => a.kind))],
    arrangements: w.arrangements.length,
    measures: first?.measures ?? 0,
    parts: first?.parts.map((p) => p.name) ?? [],
  };
}

const emptySummary = (): Summary => ({
  expected: 0,
  reached: 0,
  correct: 0,
  corrected: 0,
  wrong: 0,
  missed: 0,
  extra: 0,
  wrongTries: 0,
  noteAccuracy: null,
  completion: null,
  meanAbsCents: null,
  centsBias: null,
  timingMedianAbsMs: null,
  tempoRatio: null,
  tempoVariation: null,
  durationRatio: null,
});

function summarize(outcomes: EventOutcome[], extra: number): Summary {
  const s = emptySummary();
  s.expected = outcomes.length;
  s.extra = extra;
  for (const o of outcomes) {
    s.wrongTries += o.wrongTries;
    if (o.result === "notReached") continue;
    s.reached += 1;
    if (o.result === "correct") s.correct += 1;
    else if (o.result === "corrected") s.corrected += 1;
    else if (o.result === "wrongPitch") s.wrong += 1;
    else if (o.result === "missed") s.missed += 1;
  }
  const denom = s.reached + s.extra;
  s.noteAccuracy = s.reached > 0 && denom > 0 ? (100 * s.correct) / denom : null;
  s.completion = s.expected > 0 ? (100 * s.reached) / s.expected : null;
  return s;
}

export class MockScore {
  /** Script period in ms; 0 disables the timer (tests call `step()`). */
  autoPlayMs = 650;
  private entries: Entry[] = [];
  private live: Live | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private ids = 0;

  constructor(private host: MockScoreHost) {
    const now = Date.UTC(2026, 10, 20);
    const seed: [string, Score, ExpectedSequence, string][] = [
      ["wmelody", melodyScore as unknown as Score, melodyExpected as unknown as ExpectedSequence, "melody.musicxml"],
      ["wrepeats", repeatsScore as unknown as Score, repeatsExpected as unknown as ExpectedSequence, "repeats.musicxml"],
      ["wpiano", pianoScore as unknown as Score, pianoExpected as unknown as ExpectedSequence, "piano.musicxml"],
    ];
    seed.forEach(([id, score, expected, file], i) => {
      this.entries.push({ work: workFor(id, score.metadata.title, score, file, "musicXml", now - i * 1000), score, expected, sessions: [] });
    });
  }

  private nextId(prefix: string): string {
    this.ids += 1;
    return `${prefix}mock${this.ids}`;
  }

  private entry(workId: unknown): Entry {
    const e = this.entries.find((x) => x.work.id === workId);
    if (!e) throw invalid(`not found: ${String(workId)}`);
    return e;
  }

  private status(): ScoreStatus {
    const l = this.live;
    return {
      active: !!l,
      workId: l?.spec.workId ?? null,
      arrangementId: l?.spec.arrangementId ?? null,
      listen: l?.listen ?? null,
      mode: l ? (l.spec.follow.mode ?? "follow") : null,
      events: l?.expected.length ?? 0,
      cursor: l?.cursor ?? 0,
      pass: l?.pass ?? 0,
      hearing: !!l,
    };
  }

  /** The expected sequence for a selection and range (simulated from the first-part fixture). */
  expectedFor(entry: Entry, selection: PartSelection | undefined, range: [number, number] | null | undefined): ExpectedSequence {
    const base = entry.expected ?? { events: [], occurrences: [] };
    let events = base.events;
    let occurrences = base.occurrences;
    if (range) {
      const [a, b] = range;
      const firstOcc = occurrences.find((o) => o.measure === a);
      const run: typeof occurrences = [];
      if (firstOcc) {
        for (const o of occurrences.slice(firstOcc.order)) {
          if (o.measure < a || o.measure > b) break;
          run.push(o);
        }
      }
      const keep = new Set(run.map((o) => o.order));
      occurrences = run;
      events = events.filter((e) => keep.has(e.occurrence));
    }
    const t0 = events[0]?.time ?? 0;
    events = events.map((e, i) => {
      const pitches = selection?.topLineOnly && e.pitches.length > 1 ? [e.pitches[e.pitches.length - 1]] : e.pitches;
      return { ...e, index: i, time: e.time - t0, pitches };
    });
    return { events: clone(events), occurrences: clone(occurrences) };
  }

  invoke(command: string, args: Record<string, unknown>): unknown {
    switch (command) {
      case "library_list": {
        const q = String(args.query ?? "").trim().toLowerCase();
        return this.entries
          .map((e) => e.work)
          .filter(
            (w) =>
              !q ||
              [w.title, w.composer ?? "", w.arranger ?? "", w.notes, ...w.tags, ...w.arrangements.flatMap((a) => a.parts.map((p) => p.name))].some((t) =>
                t.toLowerCase().includes(q),
              ),
          )
          .sort((a, b) => b.modifiedMs - a.modifiedMs)
          .map(summaryOf);
      }
      case "library_seed_preinstalled":
        return { added: [], already: 0, failed: [] };
      case "library_get":
        return clone(this.entry(args.workId).work);
      case "library_import":
        return ((args.paths as string[]) ?? []).map((p) => this.importPath(p));
      case "library_add_asset": {
        const e = this.entry(args.workId);
        const name = String(args.path ?? "file").split(/[\\/]/).pop() ?? "file";
        e.work.assets.push({ id: this.nextId("a"), kind: "pdf", file: `assets/${name}`, originalName: name, bytes: 1000, importedMs: Date.now() });
        return { status: "storedOnly", fileName: name, work: summaryOf(e.work), warnings: [], unsupported: [], error: null } satisfies ImportReport;
      }
      case "library_update": {
        const e = this.entry(args.workId);
        const patch = (args.patch ?? {}) as WorkPatch;
        if (patch.title !== undefined) {
          if (!patch.title.trim()) throw invalid("the title cannot be empty");
          e.work.title = patch.title.trim();
        }
        const opt = (v: string) => (v.trim() ? v.trim() : null);
        if (patch.composer !== undefined) e.work.composer = opt(patch.composer);
        if (patch.arranger !== undefined) e.work.arranger = opt(patch.arranger);
        if (patch.tags !== undefined) e.work.tags = patch.tags.map((t) => t.trim()).filter(Boolean);
        if (patch.notes !== undefined) e.work.notes = patch.notes;
        if (patch.practice !== undefined) e.work.practice = patch.practice;
        else e.work.modifiedMs = Date.now();
        return clone(e.work);
      }
      case "library_remove": {
        this.entry(args.workId);
        this.entries = this.entries.filter((e) => e.work.id !== args.workId);
        return null;
      }
      case "library_score": {
        const e = this.entry(args.workId);
        if (!e.score || !e.work.arrangements.some((a) => a.id === args.arrangementId)) throw invalid(`not found: ${String(args.arrangementId)}`);
        return clone(e.score);
      }
      case "library_sessions": {
        const e = this.entry(args.workId);
        return e.sessions.map((r) => this.sessionSummary(r)).sort((a, b) => b.startedMs - a.startedMs);
      }
      case "library_session": {
        const r = this.entry(args.workId).sessions.find((s) => s.id === args.sessionId);
        if (!r) throw invalid(`not found: ${String(args.sessionId)}`);
        return clone(r);
      }
      case "library_delete_session": {
        const e = this.entry(args.workId);
        e.sessions = e.sessions.filter((s) => s.id !== args.sessionId);
        e.work.sessionCount = e.sessions.length;
        return null;
      }
      case "score_expected": {
        const e = this.entry(args.workId);
        return this.expectedFor(e, args.selection as PartSelection, args.range as [number, number] | null);
      }
      case "score_start":
        return this.start(args);
      case "score_stop":
        return this.stop(args.save !== false);
      case "score_cancel":
        this.stopTimer();
        this.live = null;
        this.emitStatus();
        return this.status();
      case "score_reposition": {
        const l = this.live;
        if (!l) throw invalid("no score session is running");
        let index: number;
        if (typeof args.measure === "number") {
          index = l.expected.findIndex((e) => e.measure === args.measure);
          if (index < 0) throw invalid(`measure ${args.measure} has nothing to play in this session`);
        } else if (typeof args.event === "number") index = Math.min(args.event, l.expected.length);
        else throw invalid("give a measure or an event");
        l.cursor = index;
        l.step = index;
        l.pass += 1;
        for (let k = index; k < l.marks.length; k++) l.marks[k] = "pending";
        this.emitUpdate({ played: null, marks: [], jumped: true });
        return this.status();
      }
      case "score_capture_next_midi":
        return this.status();
      case "score_status":
        return this.status();
      default:
        throw invalid(`the simulated engine has no command "${command}"`);
    }
  }

  private importPath(path: string): ImportReport {
    const name = path.split(/[\\/]/).pop() ?? path;
    const ext = (name.split(".").pop() ?? "").toLowerCase();
    const stem = name.replace(/\.[^.]+$/, "");
    const fail = (error: string): ImportReport => ({ status: "failed", fileName: name, work: null, warnings: [], unsupported: [], error });
    if (/broken|malformed/i.test(name)) return fail("MusicXML could not be read: not well-formed XML at byte 812: unexpected end of file");
    const now = Date.now();
    if (["musicxml", "xml", "mxl"].includes(ext)) {
      const score = clone(melodyScore as unknown as Score);
      score.metadata.title = stem;
      const id = this.nextId("w");
      const work = workFor(id, stem, score, name, ext === "mxl" ? "compressedMusicXml" : "musicXml", now);
      this.entries.push({ work, score, expected: clone(melodyExpected as unknown as ExpectedSequence), sessions: [] });
      return {
        status: "imported",
        fileName: name,
        work: summaryOf(work),
        warnings: [{ code: "noTempo", message: "The score has no tempo marking; 100 quarter notes per minute is assumed.", measure: null, part: null }],
        unsupported: [],
        error: null,
      };
    }
    const stored: Record<string, [Work["assets"][number]["kind"], string]> = {
      pdf: ["pdf", "PDF kept as the original sheet music. Reading notes from PDFs is not available yet."],
      png: ["image", "Image kept as the original sheet music. Reading notes from images is not available yet."],
      jpg: ["image", "Image kept as the original sheet music. Reading notes from images is not available yet."],
      jpeg: ["image", "Image kept as the original sheet music. Reading notes from images is not available yet."],
      wav: ["audio", "Recording kept as reference audio. Turning recordings into notation is not available yet."],
      mp3: ["audio", "Recording kept as reference audio. Turning recordings into notation is not available yet."],
      m4a: ["audio", "Recording kept as reference audio. Turning recordings into notation is not available yet."],
      flac: ["audio", "Recording kept as reference audio. Turning recordings into notation is not available yet."],
      mid: ["midi", "MIDI file kept. Converting MIDI to notation is not available yet."],
      midi: ["midi", "MIDI file kept. Converting MIDI to notation is not available yet."],
    };
    const kind = stored[ext];
    const work = workFor(this.nextId("w"), stem, null, name, kind ? kind[0] : "other", now);
    this.entries.push({ work, score: null, expected: null, sessions: [] });
    return {
      status: "storedOnly",
      fileName: name,
      work: summaryOf(work),
      warnings: kind ? [{ code: "storedOnly", message: kind[1], measure: null, part: null }] : [],
      unsupported: [],
      error: null,
    };
  }

  private start(args: Record<string, unknown>): ScoreStatus {
    const spec = args.spec as SessionSpec;
    const e = this.entry(spec.workId);
    if (!e.score || !e.work.arrangements.some((a) => a.id === spec.arrangementId)) throw invalid(`not found: ${spec.arrangementId}`);
    const expected = this.expectedFor(e, spec.selection, spec.range).events;
    if (expected.length === 0) throw invalid("the selected part has no notes to play in this range");
    this.stopTimer();
    this.live = {
      spec,
      listen: (args.listen as ListenSource) ?? "microphone",
      expected,
      cursor: 0,
      pass: 0,
      marks: expected.map(() => "pending" as LiveMark),
      performed: [],
      step: 0,
      startedMs: Date.now(),
      time: 0,
      outcomes: new Map(),
      wrongTries: 0,
    };
    this.emitStatus();
    if (this.autoPlayMs > 0) this.timer = setInterval(() => this.step(), this.autoPlayMs);
    return this.status();
  }

  private stopTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  private emitStatus() {
    this.host.emit({ type: "scoreSession", payload: this.status() });
  }

  private emitUpdate(u: Partial<FollowUpdate>) {
    const l = this.live;
    if (!l) return;
    const update: FollowUpdate = {
      cursor: l.cursor,
      current: l.cursor > 0 ? l.cursor - 1 : null,
      confidence: 0.9,
      tempoRatio: l.performed.length >= 3 ? 1.04 : null,
      pass: l.pass,
      played: null,
      marks: [],
      jumped: false,
      passComplete: false,
      wrongTries: l.wrongTries,
      revised: null,
      ...u,
    };
    this.host.emit({ type: "scoreFollow", payload: { ...update, workId: l.spec.workId } });
  }

  private record(pitches: number[], live: PerformedNote["live"], expected: number | null): PerformedNote {
    const l = this.live as Live;
    const p: PerformedNote = {
      index: l.performed.length,
      ids: [l.performed.length + 1],
      time: l.time,
      pitches,
      midi: l.listen === "microphone" ? pitches[0] - 0.08 : null,
      duration: 0.5,
      velocity: l.listen === "midi" ? 0.7 : null,
      confidence: 0.95,
      source: l.listen === "midi" ? "midi" : "microphone",
      live,
      expected,
      pass: l.pass,
    };
    l.performed.push(p);
    return p;
  }

  /** Play the next scripted onset. Returns false when the script has nothing more to play. */
  step(): boolean {
    const l = this.live;
    if (!l) return false;
    const n = l.expected.length;
    if (l.step >= n) {
      if (!l.spec.follow.loopEnabled) return false;
      l.pass += 1;
      l.step = 0;
      l.cursor = 0;
      l.marks = l.marks.map(() => "pending");
    }
    const k = l.step;
    const ev = l.expected[k];
    l.time += 0.6;
    const wait = l.spec.follow.mode === "wait";
    // Pass 0: event 2 is played wrong, event 5 is skipped (follow mode).
    if (l.pass === 0 && k === 2 && l.wrongTries === 0) {
      const p = this.record([ev.pitches[0] + 1], "wrong", k);
      l.marks[k] = "wrong";
      l.outcomes.set(k, "wrongPitch");
      if (wait) {
        l.wrongTries = 1;
        this.emitUpdate({ played: p, marks: [[k, "wrong"]] });
        return true;
      }
      l.cursor = k + 1;
      l.step = k + 1;
      this.emitUpdate({ played: p, marks: [[k, "wrong"]] });
      return true;
    }
    if (l.pass === 0 && !wait && k === 5 && n > 7) {
      l.marks[k] = "skipped";
      l.outcomes.set(k, "missed");
      const next = l.expected[k + 1];
      const p = this.record(next.pitches, "correct", k + 1);
      l.marks[k + 1] = "correct";
      l.outcomes.set(k + 1, "correct");
      l.cursor = k + 2;
      l.step = k + 2;
      this.emitUpdate({ played: p, marks: [[k, "skipped"], [k + 1, "correct"]], passComplete: l.cursor >= n });
      return true;
    }
    const mark: LiveMark = l.marks[k] === "wrong" ? "wrong" : "correct";
    if (!l.outcomes.has(k) || l.pass > 0) l.outcomes.set(k, wait && l.wrongTries > 0 ? "corrected" : "correct");
    const p = this.record(ev.pitches, "correct", k);
    l.marks[k] = mark;
    l.cursor = k + 1;
    l.step = k + 1;
    l.wrongTries = 0;
    this.emitUpdate({ played: p, marks: [[k, mark]], passComplete: l.cursor >= n });
    return true;
  }

  private stop(save: boolean): SessionRecord {
    const l = this.live;
    if (!l) throw invalid("no score session is running");
    this.stopTimer();
    this.live = null;
    const outcomes: EventOutcome[] = l.expected.map((e, i) => {
      const result = l.outcomes.get(i) ?? "notReached";
      const perf = l.performed.find((p) => p.expected === i && p.pass === l.pass) ?? l.performed.find((p) => p.expected === i);
      return {
        index: e.index,
        measure: e.measure,
        result,
        performed: perf?.index ?? null,
        played: perf?.pitches ?? [],
        cents: result === "correct" && l.listen === "microphone" ? -8 : null,
        timingMs: result === "correct" ? (i % 3) * 12 - 10 : null,
        durationRatio: null,
        wrongTries: result === "corrected" ? 1 : 0,
      };
    });
    const summary = summarize(outcomes, 0);
    if (l.listen === "microphone" && summary.correct > 0) {
      summary.meanAbsCents = 8;
      summary.centsBias = -8;
    }
    if (summary.correct >= 3) {
      summary.timingMedianAbsMs = 12;
      summary.tempoRatio = 1.04;
      summary.tempoVariation = 0.06;
    }
    const measures: MeasureResult[] = [];
    for (const o of outcomes) {
      if (o.result === "notReached") continue;
      let m = measures.find((x) => x.measure === o.measure);
      if (!m) {
        m = { measure: o.measure, passes: 1, expected: 0, correct: 0, wrong: 0, missed: 0, extra: 0, wrongTries: 0, noteAccuracy: null, meanAbsCents: null, timingMedianAbsMs: null };
        measures.push(m);
      }
      m.expected += 1;
      if (o.result === "correct") m.correct += 1;
      else if (o.result === "missed") m.missed += 1;
      else m.wrong += 1;
      m.noteAccuracy = (100 * m.correct) / (m.expected + m.extra);
    }
    const now = Date.now();
    const follow: Partial<FollowConfig> = l.spec.follow;
    const limitations = [l.listen === "microphone" ? "monophonic" : "noIntonation", follow.mode === "wait" ? "noTimingInWaitMode" : "timingRelativeToOwnTempo"];
    const record: SessionRecord = {
      formatVersion: 1,
      id: this.nextId("s"),
      startedMs: l.startedMs,
      endedMs: Math.max(now, l.startedMs + 1),
      durationS: Math.max(0.001, (now - l.startedMs) / 1000),
      spec: l.spec,
      sources: [l.listen === "midi" ? "midi" : "microphone"],
      expectedEvents: l.expected.length,
      evaluation: {
        passes: [{ pass: l.pass, reason: "start", startTime: 0, endTime: l.time, first: 0, outcomes, extras: [], summary, measures }],
        summary,
        measures,
        limitations,
      },
      performed: l.performed,
      passes: [{ pass: 0, performed: 0, expected: 0, reason: "start" }],
    };
    if (save && l.performed.length > 0) {
      const e = this.entries.find((x) => x.work.id === l.spec.workId);
      if (e) {
        e.sessions.push(record);
        e.work.sessionCount = e.sessions.length;
        e.work.lastPracticedMs = record.endedMs;
      }
    }
    this.emitStatus();
    return clone(record);
  }

  private sessionSummary(r: SessionRecord): SessionSummary {
    return {
      id: r.id,
      arrangementId: r.spec.arrangementId,
      startedMs: r.startedMs,
      durationS: r.durationS,
      mode: r.spec.follow.mode ?? "follow",
      range: r.spec.range,
      partId: r.spec.selection.partId,
      passes: r.evaluation.passes.length,
      summary: r.evaluation.summary,
    };
  }

  /** The audio stopped in the simulator: keep the session (as the engine does). */
  dispose() {
    this.stopTimer();
  }
}
