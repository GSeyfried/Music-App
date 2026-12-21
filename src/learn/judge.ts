// Judging the player in Play along: Falling notes. Pure and tested
// (judge.test.ts). Times are song seconds (100% tempo) unless named ms;
// timing windows are real milliseconds, converted with the practice rate,
// so 50% tempo is not twice as forgiving in real time.
//
// WaitJudge ("Wait for me"): the expected notes of the practised hands,
// grouped into steps (notes that start together). A step is armed once the
// clock is within `earlyMs` of it; only keys struck after arming count, so a
// repeated note needs a fresh attack and keys still held from the previous
// step never satisfy the next one. Chord notes may arrive in any order and
// at any spread (rolled chords are fine). Holding notes is not required
// unless `requireHeld`. Other keys are flagged wrong but never block.
//
// PlayJudge ("Play along"): continuous. A key matches the nearest unmatched
// expected note of the same pitch within `windowMs`; otherwise it is wrong
// (another expected note is near) or extra. Expected notes the clock passes
// by more than the window are missed. How long a hit is held is measured
// separately (heldRatio) and is never counted as a wrong note.

import type { Hand, SongNote } from "./song";

export interface JudgeOptions {
  /** Wait: a step accepts keys this early (real ms before it reaches the line). */
  earlyMs: number;
  /** Wait: chord notes must still be down when the last one arrives. */
  requireHeld: boolean;
  /** Wait: no wrong key may be held when the step completes (keys still sounding from earlier steps are fine). */
  strict: boolean;
  /** Wait, "keep going": a wrong key counts as an attempt; the step moves on once as many keys as it has notes were played. */
  keepGoing?: boolean;
  /** Play: a key this close (real ms) to an expected note of its pitch hits it. */
  windowMs: number;
  /** Play: hits within this are "perfect", within windowMs "early"/"late". */
  perfectMs: number;
}

export const JUDGE_DEFAULTS: JudgeOptions = { earlyMs: 400, requireHeld: true, strict: true, windowMs: 180, perfectMs: 75 };

export interface WaitStep {
  time: number;
  notes: SongNote[];
}

/** Group notes that start together (within `eps` song seconds) into steps. */
export function waitSteps(notes: readonly SongNote[], eps = 0.02): WaitStep[] {
  const steps: WaitStep[] = [];
  for (const n of [...notes].sort((a, b) => a.start - b.start || a.midi - b.midi)) {
    const last = steps[steps.length - 1];
    if (last && n.start - last.time <= eps) {
      if (!last.notes.some((m) => m.midi === n.midi)) last.notes.push(n);
    } else steps.push({ time: n.start, notes: [n] });
  }
  return steps;
}

export type WaitResult =
  | { kind: "hit"; note: SongNote; complete: boolean }
  | { kind: "wrong"; midi: number; expected: number[]; /** Keep going: this key finished the step anyway. */ advanced?: boolean }
  | { kind: "early"; midi: number };

export class WaitJudge {
  index = 0;
  /** Wrong keys on the current step, and in total. */
  wrongHere = 0;
  wrongTotal = 0;
  /** Steps cleared without a wrong key. */
  clean = 0;
  private struck = new Set<number>();
  private wrongStruck = new Set<number>();
  private held = new Set<number>();
  /** midi → song time the last correctly played note of that key ends (held past it = fine until then). */
  private hitEnds = new Map<number, number>();

  constructor(
    readonly steps: readonly WaitStep[],
    private opts: JudgeOptions = JUDGE_DEFAULTS,
  ) {}

  get current(): WaitStep | null {
    return this.steps[this.index] ?? null;
  }

  get done(): boolean {
    return this.index >= this.steps.length;
  }

  /** Pitches of the current step already struck. */
  get satisfied(): ReadonlySet<number> {
    return this.struck;
  }

  /** Is the current step accepting keys at song position `pos`? */
  armed(pos: number, rate: number): boolean {
    const step = this.current;
    return !!step && pos >= step.time - (this.opts.earlyMs / 1000) * rate;
  }

  noteOn(midi: number, pos: number, rate: number): WaitResult {
    this.held.add(midi);
    const step = this.current;
    if (!step) return { kind: "wrong", midi, expected: [] };
    if (!this.armed(pos, rate)) return { kind: "early", midi };
    const note = step.notes.find((n) => n.midi === midi);
    if (!note) {
      this.wrongHere++;
      this.wrongTotal++;
      const expected = step.notes.map((n) => n.midi);
      if (this.opts.keepGoing) {
        this.wrongStruck.add(midi);
        if (this.struck.size + this.wrongStruck.size >= step.notes.length) {
          for (const n of step.notes) if (this.struck.has(n.midi)) this.hitEnds.set(n.midi, n.end);
          this.advance();
          return { kind: "wrong", midi, expected, advanced: true };
        }
      }
      return { kind: "wrong", midi, expected };
    }
    this.struck.add(midi);
    const complete = this.tryComplete();
    return { kind: "hit", note, complete };
  }

  /** Is the current step fully and only played right now? Advances when it is. */
  private tryComplete(): boolean {
    const step = this.current;
    if (!step) return false;
    const all = step.notes.every((n) => this.struck.has(n.midi) && (!this.opts.requireHeld || this.held.has(n.midi)));
    if (!all) return false;
    if (this.opts.strict) {
      const ok = (k: number) => step.notes.some((n) => n.midi === k) || (this.hitEnds.get(k) ?? -Infinity) > step.time - 1e-6;
      if (![...this.held].every(ok)) return false;
    }
    for (const n of step.notes) this.hitEnds.set(n.midi, n.end);
    this.advance();
    return true;
  }

  /** Take back the last wrong key (it happened while reorienting after a jump back). */
  forgiveWrong(): void {
    this.wrongHere = Math.max(0, this.wrongHere - 1);
    this.wrongTotal = Math.max(0, this.wrongTotal - 1);
  }

  /** A key went up; releasing a wrong key can complete the step (strict). Returns true when it did. */
  noteOff(midi: number): boolean {
    this.held.delete(midi);
    return this.struck.size > 0 && this.tryComplete();
  }

  /** Move to the next step (also used to skip). */
  advance(): void {
    if (this.wrongHere === 0) this.clean++;
    this.index++;
    this.wrongHere = 0;
    this.struck = new Set();
    this.wrongStruck = new Set();
  }

  /** Restart at the first step at or after `pos`. */
  reset(pos: number): void {
    this.index = Math.max(0, this.steps.findIndex((s) => s.time >= pos - 1e-6));
    if (this.steps.every((s) => s.time < pos - 1e-6)) this.index = this.steps.length;
    this.wrongHere = 0;
    this.struck = new Set();
    this.wrongStruck = new Set();
  }
}

// ---- Play along -----------------------------------------------------------------------

export const NoteStatus = { Pending: 0, Hit: 1, Missed: 2 } as const;

export type Grade = "perfect" | "early" | "late";

export interface PlayHit {
  note: SongNote;
  /** Real ms, negative = early. */
  offsetMs: number;
  grade: Grade;
  /** Song time the key went down. */
  at: number;
}

export type PlayResult = { kind: "hit"; hit: PlayHit } | { kind: "wrong"; midi: number; near: SongNote } | { kind: "extra"; midi: number };

export interface ExtraKey {
  midi: number;
  at: number;
  /** The expected note it most likely replaced. */
  near?: SongNote;
}

export class PlayJudge {
  /** Per expected note (index in `notes`): status, offset, held duration. */
  readonly status: Uint8Array;
  readonly offsetMs: Float64Array;
  readonly playedStart: Float64Array;
  readonly playedDuration: Float64Array;
  readonly extras: ExtraKey[] = [];
  private openHits = new Map<number, number>(); // midi → expected index held now
  private missCursor = 0;

  constructor(
    readonly notes: readonly SongNote[],
    private opts: JudgeOptions = JUDGE_DEFAULTS,
  ) {
    this.status = new Uint8Array(notes.length);
    this.offsetMs = new Float64Array(notes.length).fill(NaN);
    this.playedStart = new Float64Array(notes.length).fill(NaN);
    this.playedDuration = new Float64Array(notes.length).fill(NaN);
  }

  private windowSong(rate: number): number {
    return (this.opts.windowMs / 1000) * rate;
  }

  noteOn(midi: number, pos: number, rate: number): PlayResult {
    const w = this.windowSong(rate);
    let best = -1;
    let bestDist = Infinity;
    let near = -1;
    let nearDist = Infinity;
    for (let i = this.missCursor; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.start > pos + w) break;
      const d = Math.abs(n.start - pos);
      if (d > w) continue;
      if (this.status[i] === NoteStatus.Pending && n.midi === midi && d < bestDist) {
        best = i;
        bestDist = d;
      } else if (n.midi !== midi && d < nearDist) {
        near = i;
        nearDist = d;
      }
    }
    // Notes already marked missed (window passed) are not searched: missCursor only moves past settled notes.
    if (best >= 0) {
      const n = this.notes[best];
      const offsetMs = ((pos - n.start) / rate) * 1000;
      this.status[best] = NoteStatus.Hit;
      this.offsetMs[best] = offsetMs;
      this.playedStart[best] = pos;
      this.openHits.set(midi, best);
      const grade: Grade = Math.abs(offsetMs) <= this.opts.perfectMs ? "perfect" : offsetMs < 0 ? "early" : "late";
      return { kind: "hit", hit: { note: n, offsetMs, grade, at: pos } };
    }
    const extra: ExtraKey = { midi, at: pos, near: near >= 0 ? this.notes[near] : undefined };
    this.extras.push(extra);
    return near >= 0 ? { kind: "wrong", midi, near: this.notes[near] } : { kind: "extra", midi };
  }

  noteOff(midi: number, pos: number): void {
    const i = this.openHits.get(midi);
    if (i === undefined) return;
    this.openHits.delete(midi);
    this.playedDuration[i] = Math.max(0, pos - this.playedStart[i]);
  }

  /** Mark notes the clock has passed by more than the window as missed. Returns newly missed notes. */
  advance(pos: number, rate: number): SongNote[] {
    const w = this.windowSong(rate);
    const missed: SongNote[] = [];
    while (this.missCursor < this.notes.length) {
      const n = this.notes[this.missCursor];
      if (n.start + w >= pos) break;
      if (this.status[this.missCursor] === NoteStatus.Pending) {
        this.status[this.missCursor] = NoteStatus.Missed;
        missed.push(n);
      }
      this.missCursor++;
    }
    return missed;
  }

  /** Expected notes reached so far (hit or missed). */
  reached(): number {
    let r = 0;
    for (const s of this.status) if (s !== NoteStatus.Pending) r++;
    return r;
  }

  summary(): PassSummary {
    let hits = 0;
    let missed = 0;
    let onTime = 0;
    let early = 0;
    let late = 0;
    let absSum = 0;
    let longHolds = 0;
    for (let i = 0; i < this.notes.length; i++) {
      if (this.status[i] === NoteStatus.Hit) {
        hits++;
        const o = this.offsetMs[i];
        absSum += Math.abs(o);
        if (Math.abs(o) <= this.opts.perfectMs) onTime++;
        else if (o < 0) early++;
        else late++;
        const exp = this.notes[i].end - this.notes[i].start;
        if (exp > 0 && this.playedDuration[i] / exp > 1.5) longHolds++;
      } else if (this.status[i] === NoteStatus.Missed) missed++;
    }
    const wrong = this.extras.length;
    const denom = hits + missed + wrong;
    return {
      hits,
      missed,
      wrong,
      early,
      late,
      longHolds,
      noteAccuracy: denom ? Math.round((100 * hits) / denom) : 100,
      timingAccuracy: hits ? Math.round((100 * onTime) / hits) : null,
      meanAbsMs: hits ? Math.round(absSum / hits) : null,
    };
  }
}

export interface PassSummary {
  hits: number;
  missed: number;
  wrong: number;
  early: number;
  late: number;
  /** Notes held more than 1.5× their length: reported, never wrong. */
  longHolds: number;
  noteAccuracy: number;
  timingAccuracy: number | null;
  meanAbsMs: number | null;
}

/** Wait-mode summary of a pass. */
export function waitSummary(j: WaitJudge, stepsInPass: number): PassSummary {
  const total = Math.max(1, stepsInPass);
  return {
    hits: j.index,
    missed: 0,
    wrong: j.wrongTotal,
    early: 0,
    late: 0,
    longHolds: 0,
    noteAccuracy: Math.round((100 * j.clean) / total),
    timingAccuracy: null,
    meanAbsMs: null,
  };
}

/** Practised notes for a hands choice. */
export function handsFilter(hands: "left" | "right" | "both"): (h: Hand) => boolean {
  return hands === "both" ? () => true : (h) => h === hands;
}
