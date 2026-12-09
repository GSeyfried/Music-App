// The one steady-note detector ("hold a note"). Pure and tested
// (hold.test.ts); callers feed it live pitch frames and read the state.
//
// Used by Scales "Start from my note" and Wait mode, the Range Finder, the
// Pitch Glider's hands-free start and Tuner › Steady. Thresholds are passed in
// (each caller reads its own settings today; see the drift audit's
// `session.hold.*` plan), so this module reads no settings itself.
//
// States:
//   idle     — nothing qualifying since the last reset
//   tracking — a qualifying note is being held; progress < 1
//   held     — held for `holdMs`; stays held while the note keeps qualifying
//   lost     — a tracked/held note stopped qualifying; waits for a new one

/** One pitch reading. `stabilityCents` is the tracker's recent wobble (std dev). */
export interface HoldFrame {
  midi: number | null;
  clarity: number;
  stabilityCents?: number | null;
}

/** What to hold: an exact note, a pitch class in any octave, or (null) any note. */
export type HoldTarget = { midi: number } | { pitchClass: number } | null;

export interface HoldConfig {
  /** Frames below this clarity do not count. */
  minClarity: number;
  /** Max wobble (the frame's `stabilityCents`). null = not checked; when set, frames without a value fail. */
  maxDriftCents: number | null;
  /** Max distance in cents from the target (or the nearest semitone when there is no target). */
  toleranceCents: number;
  /** How long the note must be held, in ms (0 = at once). */
  holdMs: number;
}

export type HoldStatus = "idle" | "tracking" | "held" | "lost";

export interface HoldState {
  status: HoldStatus;
  /** The sung semitone (rounded) of the last qualifying frame, or null. */
  note: number | null;
  /** What keeps the hold going: the target midi, the pitch class, or the sung semitone. */
  key: number | null;
  /** When the current hold began. */
  sinceMs: number | null;
  /** 0..1 toward holdMs. */
  progress: number;
  /** Signed cents from the target (or nearest semitone) of the last frame, or null. */
  cents: number | null;
}

export const HOLD_IDLE: HoldState = { status: "idle", note: null, key: null, sinceMs: null, progress: 0, cents: null };

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** Signed cents from the target and the hold key, or null when the frame cannot match it. */
export function centsFromTarget(midi: number, target: HoldTarget): { cents: number; key: number } | null {
  if (target && "midi" in target) return { cents: (midi - target.midi) * 100, key: target.midi };
  const nearest = Math.round(midi);
  if (target && "pitchClass" in target) {
    if (mod12(nearest) !== mod12(target.pitchClass)) return null;
    return { cents: (midi - nearest) * 100, key: mod12(target.pitchClass) };
  }
  return { cents: (midi - nearest) * 100, key: nearest };
}

/** Advance the detector by one reading (or null for no/stale reading) at `nowMs`. */
export function stepHold(
  state: HoldState,
  frame: HoldFrame | null,
  nowMs: number,
  cfg: HoldConfig,
  target: HoldTarget = null,
): HoldState {
  const fail = (cents: number | null = null): HoldState => ({ ...HOLD_IDLE, status: state.status === "idle" ? "idle" : "lost", cents });
  if (!frame || frame.midi === null || !Number.isFinite(frame.midi) || frame.clarity < cfg.minClarity) return fail();
  const match = centsFromTarget(frame.midi, target);
  if (!match) return fail();
  if (Math.abs(match.cents) > cfg.toleranceCents) return fail(match.cents);
  if (cfg.maxDriftCents !== null && (frame.stabilityCents == null || frame.stabilityCents > cfg.maxDriftCents)) {
    return fail(match.cents);
  }
  const note = Math.round(frame.midi);
  const continuing = (state.status === "tracking" || state.status === "held") && state.key === match.key;
  const sinceMs = continuing && state.sinceMs !== null ? state.sinceMs : nowMs;
  const progress = cfg.holdMs <= 0 ? 1 : Math.min(1, Math.max(0, (nowMs - sinceMs) / cfg.holdMs));
  return { status: progress >= 1 ? "held" : "tracking", note, key: match.key, sinceMs, progress, cents: match.cents };
}

/** Elapsed hold time in ms (0 unless tracking or held). */
export function heldMs(state: HoldState, nowMs: number): number {
  return (state.status === "tracking" || state.status === "held") && state.sinceMs !== null ? Math.max(0, nowMs - state.sinceMs) : 0;
}

