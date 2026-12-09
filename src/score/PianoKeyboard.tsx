// Piano keyboard under the score: where to press now (accent, with a dot),
// what comes next (faint), the notes being played back, and what the player
// actually plays (held MIDI keys, or the microphone's nearest note) marked
// right or wrong. Geometry is in instruments-ui/keyboardGeometry.ts; the keys
// are drawn by the shared instruments-ui/DigitalKeyboard (display-only, so one role="img" named with what
// to press). This wrapper owns sizing and follow-scroll; live input comes from
// instruments-ui/heldNotes.

import { useEffect, useMemo, useRef, useState } from "react";
import { DigitalKeyboard, type DigitalKeyState } from "../instruments-ui/DigitalKeyboard";
import { usePlayedNotes } from "../instruments-ui/heldNotes";
import { followWindow, keyName, keyStates, pressLabel, resolveRange, type KeyboardSetting, type KeyState } from "../instruments-ui/keyboardGeometry";
import "./pianoKeyboard.css";

/** Below this container width, "follow" scrolling shows a two-octave window. */
const FOLLOW_BELOW_PX = 640;

export interface PianoKeyboardProps {
  setting: KeyboardSetting;
  /** Sounding range of the part (already transposed), for the automatic size. */
  partRange: [number, number] | null;
  /** Where to press now (sounding MIDI, transposition applied). */
  targets: number[];
  /** The event after it (faint). Empty to hide. */
  next: number[];
  /** Notes sounding in playback. */
  playback: number[];
  /** What the input shows: "midi" reads held keys, "microphone" the nearest detected note, null nothing. */
  input: "midi" | "microphone" | null;
  labels: "off" | "c" | "all";
  scroll: "fit" | "follow";
  /** App note-color map used only for keys the player is actively pressing. */
  pressedNoteColors?: string[] | null;
  octaveTolerant?: boolean;
}

function useWidth(el: React.RefObject<HTMLElement | null>) {
  const [w, setW] = useState(800);
  useEffect(() => {
    if (!el.current || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => setW(entries[0]?.contentRect.width ?? 800));
    ro.observe(el.current);
    return () => ro.disconnect();
  }, [el]);
  return w;
}

const SCORE_STATE: Record<KeyState, DigitalKeyState> = {
  target: "target",
  next: "next",
  playback: "playback",
  right: "correct",
  wrong: "wrong",
};

export function PianoKeyboard(props: PianoKeyboardProps) {
  const { setting, partRange, targets, next, playback, input, labels, scroll, pressedNoteColors, octaveTolerant } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const width = useWidth(wrap);
  const played = usePlayedNotes(input);
  const full = resolveRange(setting, partRange?.[0] ?? null, partRange?.[1] ?? null);
  const range = useMemo(() => {
    if (!full) return null;
    if (scroll === "follow" && width < FOLLOW_BELOW_PX) {
      const focus = targets.length ? targets : playback.length ? playback : next;
      return followWindow(full, focus);
    }
    return full;
  }, [full?.[0], full?.[1], scroll, width, targets.join(","), playback.join(","), next.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!range) return null;
  const [lo, hi] = range;
  const states = new Map<number, DigitalKeyState>();
  for (const [midi, st] of keyStates({ targets, next, playback, played, octaveTolerant })) states.set(midi, SCORE_STATE[st]);
  const outside = targets.filter((t) => t < lo || t > hi);
  return (
    <div className="piano-keyboard" ref={wrap}>
      <DigitalKeyboard
        className="piano-digital"
        low={lo}
        high={hi}
        states={states}
        labels={labels === "all" ? "white" : labels}
        useNoteColors={pressedNoteColors ? "played" : false}
        palette={pressedNoteColors}
        dots
        label={pressLabel(targets)}
      />
      {outside.length > 0 && (
        <p className="hint">
          {outside.map(keyName).join(", ")} {outside.length === 1 ? "is" : "are"} outside this keyboard.
        </p>
      )}
    </div>
  );
}
