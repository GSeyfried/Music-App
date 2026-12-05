// Piano keyboard under the score: where to press now (accent, with a dot),
// what comes next (faint), the notes being played back, and what the player
// actually plays (held MIDI keys, or the microphone's nearest note) marked
// right or wrong. Geometry is in keyboard.ts.

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useLive } from "../engine/EngineContext";
import { useFrame } from "../lib/useFrame";
import { noteColor } from "../settings/noteColors";
import {
  applyMidi,
  BLACK_HEIGHT,
  followWindow,
  keyName,
  keyStates,
  layoutKeys,
  pressLabel,
  resolveRange,
  whiteCount,
  type KeyboardSetting,
} from "./keyboard";
import "./pianoKeyboard.css";

/** White key height in white-key widths. */
const WHITE_HEIGHT = 4.6;
/** The microphone's note counts as "played" only this long after the last pitch frame. */
const MIC_FRESH_MS = 150;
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

function samePitches(a: number[], b: number[]) {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** Keys the player is pressing or singing right now, updated per animation frame. */
function usePlayed(input: "midi" | "microphone" | null): number[] {
  const live = useLive();
  const [played, setPlayed] = useState<number[]>([]);
  const held = useRef(new Set<number>());
  const seen = useRef(live.midiTotal);
  useEffect(() => {
    held.current = new Set();
    seen.current = live.midiTotal;
  }, [input, live]);
  useFrame(() => {
    let now: number[] = [];
    if (input === "midi") {
      const fresh = live.midiTotal - seen.current;
      if (fresh > 0) {
        const n = Math.min(fresh, live.midi.length);
        const batch = [];
        for (let i = live.midi.length - n; i < live.midi.length; i++) {
          const e = live.midi.at(i);
          if (e) batch.push(e as { kind: string; note?: number; velocity?: number });
        }
        held.current = applyMidi(held.current, batch);
        seen.current = live.midiTotal;
      }
      now = [...held.current].sort((a, b) => a - b);
    } else if (input === "microphone") {
      const f = live.lastPitch;
      const fresh = f && performance.now() - live.pitchAt < MIC_FRESH_MS;
      if (fresh && f.midi !== null && f.midi !== undefined) now = [Math.round(f.midi)];
    }
    setPlayed((prev) => (samePitches(prev, now) ? prev : now));
  });
  return played;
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

export function PianoKeyboard(props: PianoKeyboardProps) {
  const { setting, partRange, targets, next, playback, input, labels, scroll, pressedNoteColors, octaveTolerant } = props;
  const wrap = useRef<HTMLDivElement>(null);
  const width = useWidth(wrap);
  const played = usePlayed(input);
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
  const keys = layoutKeys(lo, hi);
  const states = keyStates({ targets, next, playback, played, octaveTolerant });
  const W = whiteCount(lo, hi);
  const label = pressLabel(targets);
  const outside = targets.filter((t) => t < lo || t > hi);
  return (
    <div className="piano-keyboard" ref={wrap}>
      <svg
        viewBox={`-0.05 -0.05 ${W + 0.1} ${WHITE_HEIGHT + 0.1}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={label}
        className="piano-svg"
      >
        {keys.map((k) => {
          const state = states.get(k.midi);
          const h = k.black ? WHITE_HEIGHT * BLACK_HEIGHT : WHITE_HEIGHT;
          const showLabel = !k.black && (labels === "all" || (labels === "c" && k.midi % 12 === 0));
          const dot = state === "target" || state === "right";
          return (
            <g
              key={k.midi}
              className="piano-key"
              data-black={k.black}
              data-state={state ?? "idle"}
              data-note-colors={pressedNoteColors ? "on" : "off"}
              style={pressedNoteColors ? ({ "--pressed-note-color": noteColor(pressedNoteColors, k.midi) } as CSSProperties) : undefined}
            >
              <rect x={k.x} y={0} width={k.width} height={h} rx={k.black ? 0.06 : 0.08} />
              {dot && <circle cx={k.x + k.width / 2} cy={h - (k.black ? 0.45 : 0.6)} r={k.black ? 0.16 : 0.2} className="piano-dot" />}
              {showLabel && (
                <text x={k.x + 0.5} y={WHITE_HEIGHT - 0.18} textAnchor="middle" className="piano-label">
                  {labels === "all" ? keyName(k.midi).replace(/\d+$/, "") : keyName(k.midi)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {outside.length > 0 && (
        <p className="hint">
          {outside.map(keyName).join(", ")} {outside.length === 1 ? "is" : "are"} outside this keyboard.
        </p>
      )}
    </div>
  );
}
