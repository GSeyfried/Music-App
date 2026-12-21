// The one clock of Play along: Falling notes. Position is in song seconds
// (100% tempo); `rate` is the practice tempo (0.5 = 50%). Everything reads
// it: falling bars, the keyboard guide, playback scheduling, wait mode and
// evaluation, so they cannot drift apart. Pure (the caller passes `nowMs`);
// tested in transport.test.ts.
//
// Wait mode holds the clock at a point (`hold`): the position runs up to it
// and stops there until released, then continues from the hold without a
// jump. Seeking, tempo changes and pausing re-anchor the clock the same way.

export interface TransportState {
  playing: boolean;
  /** Song seconds at `anchorMs` (or the resting position while paused). */
  anchorPos: number;
  anchorMs: number;
  rate: number;
  /** The clock does not pass this song time while set (wait mode). */
  hold: number | null;
}

export const initialTransport = (pos = 0, rate = 1): TransportState => ({ playing: false, anchorPos: pos, anchorMs: 0, rate, hold: null });

/** Song position at `nowMs`. */
export function positionAt(s: TransportState, nowMs: number): number {
  const free = s.playing ? s.anchorPos + ((nowMs - s.anchorMs) / 1000) * s.rate : s.anchorPos;
  return s.hold !== null && free > s.hold && s.anchorPos <= s.hold ? s.hold : free;
}

/** True when the clock is playing but stopped at its hold point. */
export function isHeld(s: TransportState, nowMs: number): boolean {
  return s.playing && s.hold !== null && positionAt(s, nowMs) >= s.hold;
}

const anchor = (s: TransportState, nowMs: number, patch: Partial<TransportState>): TransportState => ({
  ...s,
  anchorPos: positionAt(s, nowMs),
  anchorMs: nowMs,
  ...patch,
});

export const play = (s: TransportState, nowMs: number): TransportState => (s.playing ? s : { ...s, playing: true, anchorMs: nowMs });
export const pause = (s: TransportState, nowMs: number): TransportState => anchor(s, nowMs, { playing: false });
export const seek = (s: TransportState, pos: number, nowMs: number): TransportState => ({ ...s, anchorPos: pos, anchorMs: nowMs, hold: null });
export const setRate = (s: TransportState, rate: number, nowMs: number): TransportState => anchor(s, nowMs, { rate: Math.max(0.05, rate) });

/** Set (or clear) the wait-mode hold. Re-anchors so a release continues from the hold. */
export function setHold(s: TransportState, hold: number | null, nowMs: number): TransportState {
  return anchor(s, nowMs, { hold });
}

/** Real milliseconds until the clock reaches song time `t` (Infinity when paused or held before it). */
export function msUntil(s: TransportState, t: number, nowMs: number): number {
  const pos = positionAt(s, nowMs);
  if (t <= pos) return 0;
  if (!s.playing || (s.hold !== null && t > s.hold)) return Infinity;
  return ((t - pos) / s.rate) * 1000;
}
