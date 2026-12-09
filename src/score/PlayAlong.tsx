// Play along additions to the score page (REQUESTS #5): the Falling notes
// view and the control keys (hotkeys on the MIDI and computer keyboard).
// Drawing lives in instruments-ui (FallingNotes, keyboard geometry, held
// MIDI); the rules for hotkeys are pure in hotkeys.ts.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "../components/ui/controls";
import { ToolOptions } from "../components/ui/ToolOptions";
import { FallingNotes, type FallingNote } from "../instruments-ui/FallingNotes";
import { isNoteStart, useMidiEvents } from "../instruments-ui/heldNotes";
import { keyName } from "../instruments-ui/keyboardGeometry";
import { isTypingTarget } from "../lib/shortcuts";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { setAppSetting, useAppSetting, useResolvedSetting } from "../settings/appSettings";
import { noteColor } from "../settings/noteColors";
import type { AppSettingId } from "../settings/registry";
import { useScoreStore } from "./ScoreContext";
import { playbackNotes } from "./scoreStore";
import { eventStaves } from "./playAlongTransport";
import { pitchLabel } from "./text";
import type { ExpectedEvent, Score } from "./types";
import {
  actionForKey,
  actionForNote,
  autoHotkeyNotes,
  controlNotes,
  HOTKEY_ACTIONS,
  HOTKEY_KEYS,
  HOTKEY_LABEL,
  resolveHotkeyNotes,
  type HotkeyAction,
  type HotkeyNotes,
} from "./hotkeys";

/** How quickly the falling notes catch up with the follower's cursor (time constant, ms). */
const FOLLOW_SMOOTH_MS = 140;

// ---- Falling notes ---------------------------------------------------------------------

/**
 * The falling-notes stage: bars above, the keyboard (children) below. The
 * clock is the score's own: playback time while the part plays, the
 * follower's cursor while following (smoothed), else the selection's start.
 */
export function FallingView({
  expected,
  score,
  transpose,
  range,
  keyFifths,
  partId = "",
  children,
}: {
  expected: ExpectedEvent[];
  score: Score | null;
  transpose: number;
  range: [number, number];
  keyFifths?: number;
  /** The part being practised (for hand colours on two-staff parts). */
  partId?: string;
  children: ReactNode;
}) {
  const store = useScoreStore();
  const stage = useRef<HTMLDivElement>(null);
  const lookahead = useAppSetting("score.falling.lookaheadSeconds");
  const height = useAppSetting("score.falling.height");
  const names = useAppSetting("score.falling.noteNames");
  const colored = useResolvedSetting("score.falling.noteColors");
  const colorMap = useAppSetting("notes.colorMap");
  const byHand = useAppSetting("score.falling.handColors");
  const rightHand = useAppSetting("score.falling.rightHandColor");
  const leftHand = useAppSetting("score.falling.leftHandColor");
  const notes = useMemo<FallingNote[]>(() => {
    // Hand colours (two-staff parts): staff 1 = right hand, staff 2+ = left; playbackNotes keeps pitches order.
    const staves = byHand ? eventStaves(expected, score, partId).flat() : [];
    const hands = staves.some((st) => st !== null);
    return playbackNotes(expected, score, 100, transpose).map((n, i) => {
      const staff = hands ? staves[i] : null;
      return {
        midi: n.midi,
        start: n.start,
        duration: n.duration / 0.95, // playback shortens notes for articulation; bars show the written length
        label: names ? pitchLabel(n.midi, { keyFifths, octave: false }) : undefined,
        color: staff !== null && staff !== undefined ? (staff <= 1 ? rightHand : leftHand) : colored ? noteColor(colorMap, n.midi) : undefined,
      };
    });
  }, [expected, score, transpose, names, colored, colorMap, keyFifths, byHand, rightHand, leftHand, partId]);
  const t0 = expected[0]?.time ?? 0;
  const pos = useRef(0);
  const last = useRef<number | null>(null);
  const now = () => {
    const t = performance.now();
    const dt = last.current === null ? 1e9 : t - last.current;
    last.current = t;
    const s = store.getSnapshot();
    if (s.playbackClock) {
      pos.current = (s.playbackClock.offsetSec ?? 0) + (t - s.playbackClock.startedMs) / 1000 / s.playbackClock.scale;
      return pos.current;
    }
    // Not following: rest at Listen's start (Back / Forward move it).
    const index = s.status?.active && s.cursor !== null ? Math.min(s.cursor, expected.length - 1) : Math.min(s.playStart, expected.length - 1);
    const target = (expected[index]?.time ?? t0) - t0;
    pos.current += (target - pos.current) * Math.min(1, dt / FOLLOW_SMOOTH_MS);
    return pos.current;
  };
  return (
    <div className="falling-stage" ref={stage}>
      <FallingNotes
        notes={notes}
        low={range[0]}
        high={range[1]}
        now={now}
        lookahead={lookahead}
        height={height}
        alignTo={() => stage.current?.querySelector(".piano-digital svg") ?? null}
        label="Falling notes: bars reach the keyboard when each note starts; their length is the note's duration"
      />
      {children}
    </div>
  );
}

export function FallingOptions() {
  const byHand = useAppSetting("score.falling.handColors");
  return (
    <ToolOptions
      label="Falling notes options"
      ids={[
        "score.falling.lookaheadSeconds",
        "score.falling.noteNames",
        "score.falling.noteColors",
        "score.falling.handColors",
        byHand && "score.falling.rightHandColor",
        byHand && "score.falling.leftHandColor",
        "score.falling.height",
      ]}
    />
  );
}

// ---- Control keys ----------------------------------------------------------------------

const NOTE_SETTING: Record<HotkeyAction, AppSettingId & `score.hotkeys.${string}Note`> = {
  back: "score.hotkeys.backNote",
  forward: "score.hotkeys.forwardNote",
  pause: "score.hotkeys.pauseNote",
  loop: "score.hotkeys.loopNote",
};

/** The control notes in effect for this song and keyboard range. */
export function useHotkeyNotes(range: [number, number] | null, songPitches: readonly number[]): HotkeyNotes {
  const back = useAppSetting("score.hotkeys.backNote");
  const forward = useAppSetting("score.hotkeys.forwardNote");
  const pause = useAppSetting("score.hotkeys.pauseNote");
  const loop = useAppSetting("score.hotkeys.loopNote");
  const key = songPitches.join(",");
  return useMemo(
    () => resolveHotkeyNotes({ back, forward, pause, loop }, autoHotkeyNotes(range, songPitches), songPitches),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [back, forward, pause, loop, range?.[0], range?.[1], key],
  );
}

/**
 * Wire the control keys: MIDI notes (also tells the follower to ignore them)
 * and the computer keys, listed in the shortcut sheet while mounted.
 * `learning` captures the next MIDI note for that action instead.
 */
export function usePlayAlongHotkeys(
  notes: HotkeyNotes,
  onAction: (action: HotkeyAction) => void,
  learning: HotkeyAction | null,
  onLearned: () => void,
): void {
  const store = useScoreStore();
  const midiOn = useAppSetting("score.hotkeys.midi");
  const keysOn = useAppSetting("score.hotkeys.keys");
  const act = useRef(onAction);
  act.current = onAction;
  useEffect(() => {
    store.setControlNotes(midiOn ? controlNotes(notes) : [-1, -1, -1, -1]);
  }, [store, midiOn, notes]);
  useMidiEvents((ev) => {
    if (!isNoteStart(ev)) return;
    if (learning) {
      setAppSetting(NOTE_SETTING[learning], ev.note);
      onLearned();
      return;
    }
    if (!midiOn) return;
    const action = actionForNote(notes, ev.note);
    if (action) act.current(action);
  });
  useEffect(() => {
    if (!keysOn) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      const action = actionForKey(e);
      if (!action) return;
      e.preventDefault();
      act.current(action);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keysOn]);
  usePageShortcuts(
    "Play along",
    keysOn ? HOTKEY_ACTIONS.map((a) => ({ keys: [HOTKEY_KEYS[a]], label: HOTKEY_LABEL[a] })) : [],
  );
}

/** Options: which keys do what, with Learn (press a key) and Auto per action. */
export function HotkeyOptions({
  notes,
  learning,
  onLearn,
}: {
  notes: HotkeyNotes;
  learning: HotkeyAction | null;
  onLearn: (action: HotkeyAction | null) => void;
}) {
  const stored = {
    back: useAppSetting("score.hotkeys.backNote"),
    forward: useAppSetting("score.hotkeys.forwardNote"),
    pause: useAppSetting("score.hotkeys.pauseNote"),
    loop: useAppSetting("score.hotkeys.loopNote"),
  };
  return (
    <ToolOptions label="Control keys" ids={["score.hotkeys.midi", "score.hotkeys.keys", "score.loopRepeats", "score.loopSlowdownPercent", "score.loopSlowdownFloorPercent"]}>
      <ul className="hotkey-list" aria-label="Control keys">
        {HOTKEY_ACTIONS.map((a) => (
          <li key={a} className="hotkey-row">
            <span className="hotkey-action">{HOTKEY_LABEL[a]}</span>
            <kbd>{HOTKEY_KEYS[a]}</kbd>
            <span className="hotkey-note" data-auto={stored[a] === 0 || undefined}>
              {learning === a ? "Press a key…" : notes[a] !== null ? `${keyName(notes[a] as number)}${stored[a] === 0 ? " (auto)" : ""}` : "No free key"}
            </span>
            <Button size="sm" variant="ghost" pressed={learning === a} onPress={() => onLearn(learning === a ? null : a)}>
              {learning === a ? "Cancel" : "Learn"}
            </Button>
            {stored[a] !== 0 && (
              <Button size="sm" variant="ghost" onPress={() => setAppSetting(NOTE_SETTING[a], 0)}>
                Auto
              </Button>
            )}
          </li>
        ))}
      </ul>
    </ToolOptions>
  );
}

/** Learn state shared by the options and the MIDI handler. */
export function useLearn(): [HotkeyAction | null, (a: HotkeyAction | null) => void] {
  return useState<HotkeyAction | null>(null);
}
