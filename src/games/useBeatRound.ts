// The shared round shell for scheduled drum attempts (Beat Lab, Pulse Gap):
// ready → (demo) → count-in → play → result, with one schedule, its timers,
// hit recording relative to the downbeat, and the shared drum input. Each game
// keeps its own content, grading and result view. GROOVE Echo runs its own
// call-and-response scheduler and does not use this (drift audit step 4).

import { useEffect, useRef, useState } from "react";
import { playDrumHit, type BeatAttemptSchedule } from "../audio/drums";
import { usePress } from "../components/ui/controls";
import { getAppSetting, useAppSetting } from "../settings/appSettings";
import type { DrumLane, PlayedHit } from "./grooveLogic";
import { useDrumInput } from "./useDrumInput";

export type BeatRoundPhase = "ready" | "demo" | "countIn" | "play" | "result";

const listens = (p: BeatRoundPhase) => p === "countIn" || p === "play";

/**
 * `mapLane` rewrites incoming lanes (Pulse Gap counts every hit as a kick).
 * Call `begin(schedule)` to start a round, then `at(ms, fn)` for phase timers;
 * `played.current` holds hits in ms from the downbeat.
 */
export function useBeatRound(mapLane: (lane: DrumLane) => DrumLane = (lane) => lane) {
  const [phase, setPhase] = useState<BeatRoundPhase>("ready");
  const [hits, setHits] = useState(0);
  const phaseRef = useRef<BeatRoundPhase>("ready");
  phaseRef.current = phase;
  const schedule = useRef<BeatAttemptSchedule | null>(null);
  const played = useRef<PlayedHit[]>([]);
  const timers = useRef<number[]>([]);

  const clear = () => {
    schedule.current?.stop();
    schedule.current = null;
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clear, []);

  const record = (lane: DrumLane, atMs: number) => {
    const s = schedule.current;
    if (!s || !listens(phaseRef.current)) return;
    // Early first hits just before the downbeat still count (within the timing window).
    const rel = atMs - s.playerStartMs;
    if (rel < -getAppSetting("groove.timingToleranceMs")) return;
    const mapped = mapLane(lane);
    played.current = [...played.current, { lane: mapped, atMs: rel }];
    setHits(played.current.length);
    if (getAppSetting("groove.inputMode") === "pads") playDrumHit(mapped);
  };
  const recordRef = useRef(record);
  recordRef.current = record;
  useDrumInput(() => listens(phaseRef.current), (lane, at) => recordRef.current(lane, at));

  const inputMode = useAppSetting("groove.inputMode");
  const padsOff = !listens(phase) || inputMode !== "pads";
  const kickPress = usePress(() => recordRef.current("kick", performance.now()), padsOff);
  const snarePress = usePress(() => recordRef.current("snare", performance.now()), padsOff);

  /** Stop anything running, take `s` as the round's schedule and clear the hits. */
  const begin = (s: BeatAttemptSchedule) => {
    clear();
    schedule.current = s;
    played.current = [];
    setHits(0);
  };
  /** Run `fn` at performance-clock time `ms`; cleared with the round. */
  const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, Math.max(0, ms - performance.now())));
  const stop = () => {
    clear();
    setPhase("ready");
  };

  return { phase, setPhase, hits, played, begin, at, clear, stop, busy: phase === "demo" || listens(phase), padsOff, kickPress, snarePress };
}
