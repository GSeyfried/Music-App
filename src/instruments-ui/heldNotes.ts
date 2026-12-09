// The one place that reads live MIDI and microphone notes for instruments:
// held-key tracking, per-frame MIDI event draining and "what is being played
// now". Used by the Sheet music keyboard, Theory answers, the hardware MIDI
// monitor, the drum games and Play along hotkeys (DRIFT_AUDIT.md step 2).

import { useEffect, useRef, useState } from "react";
import { useLive } from "../engine/EngineContext";
import type { MidiEvent, PitchFrame } from "../engine/protocol";
import { useFrame } from "../lib/useFrame";
import { getAppSetting } from "../settings/appSettings";

/** A note-like MIDI message (tests and callers may omit port and channel). */
export interface MidiNoteLike {
  kind: string;
  note?: number;
  velocity?: number;
  channel?: number;
  portId?: string;
}

export interface HeldNote {
  portId: string;
  channel: number;
  note: number;
  velocity: number;
}

const heldKey = (portId: string, channel: number, note: number) => `${portId}:${channel}:${note}`;

/**
 * Track held notes per port and channel; returns true if the set changed.
 * Note-on with velocity 0 is a note-off.
 */
export function applyMidi(held: Map<string, HeldNote>, ev: MidiNoteLike): boolean {
  if (ev.note === undefined) return false;
  const portId = ev.portId ?? "";
  const channel = ev.channel ?? 0;
  if (ev.kind === "noteOn" && (ev.velocity ?? 1) > 0) {
    held.set(heldKey(portId, channel, ev.note), { portId, channel, note: ev.note, velocity: ev.velocity ?? 100 });
    return true;
  }
  if (ev.kind === "noteOff" || ev.kind === "noteOn") return held.delete(heldKey(portId, channel, ev.note));
  return false;
}

/** Sorted, de-duplicated pitches of a held map. */
export function heldPitches(held: ReadonlyMap<string, HeldNote>): number[] {
  return [...new Set([...held.values()].map((h) => h.note))].sort((a, b) => a - b);
}

/** True for a note-on that starts a note (velocity above 0). */
export function isNoteStart(ev: MidiNoteLike): ev is MidiNoteLike & { note: number } {
  return ev.kind === "noteOn" && (ev.velocity ?? 1) > 0 && ev.note !== undefined;
}

/**
 * Call `onEvent` for every MIDI event that arrived since the last animation
 * frame. Events that arrive while `enabled()` is false are skipped, not queued.
 */
export function useMidiEvents(onEvent: (ev: MidiEvent) => void, enabled: () => boolean = () => true): void {
  const live = useLive();
  const seen = useRef(live.midiTotal);
  const callback = useRef(onEvent);
  const gate = useRef(enabled);
  callback.current = onEvent;
  gate.current = enabled;
  useEffect(() => {
    seen.current = live.midiTotal;
  }, [live]);
  useFrame(() => {
    const fresh = Math.min(live.midiTotal - seen.current, live.midi.length);
    seen.current = live.midiTotal;
    if (fresh <= 0 || !gate.current()) return;
    for (let i = live.midi.length - fresh; i < live.midi.length; i++) {
      const ev = live.midi.at(i);
      if (ev) callback.current(ev);
    }
  });
}

/** How long a pitch frame stays "current" (registry `pitch.staleMs`, shared with the tuner). */
export function pitchFreshMs(): number {
  return getAppSetting("pitch.staleMs");
}

/** The latest pitch frame if it is still current, else null. */
export function freshPitch(frame: PitchFrame | null | undefined, frameAt: number, now: number): PitchFrame | null {
  return frame && now - frameAt <= pitchFreshMs() ? frame : null;
}

function samePitches(a: readonly number[], b: readonly number[]) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export type PlayedInput = "midi" | "microphone" | null;

/**
 * Keys the player is pressing (held MIDI) or singing (the microphone's nearest
 * note while the pitch frame is fresh) right now, as sorted MIDI numbers.
 * Re-renders only when the set changes.
 */
export function usePlayedNotes(input: PlayedInput, minimumClarity = 0): number[] {
  const live = useLive();
  const [played, setPlayed] = useState<number[]>([]);
  const held = useRef(new Map<string, HeldNote>());
  useEffect(() => {
    held.current = new Map();
  }, [input, live]);
  useMidiEvents(
    (ev) => applyMidi(held.current, ev),
    () => input === "midi",
  );
  useFrame((now) => {
    let next: number[] = [];
    if (input === "midi") next = heldPitches(held.current);
    else if (input === "microphone") {
      const f = freshPitch(live.lastPitch, live.pitchAt, now);
      if (f && f.midi !== null && f.midi !== undefined && f.clarity >= minimumClarity) next = [Math.round(f.midi)];
    }
    setPlayed((prev) => (samePitches(prev, next) ? prev : next));
  });
  return played;
}
