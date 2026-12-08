// Play/Stop toggle for the preview instrument: one pattern for every "Play
// scale", "Hear chord", "Hear course" button. Only one preview sounds at a
// time app-wide (playPreview stops the previous one).

import { useCallback, useEffect, useRef, useState } from "react";
import { playPreview, type PreviewInstrument, type PreviewNote } from "./instruments";

type Notes = readonly PreviewNote[] | (() => readonly PreviewNote[]);

export interface PreviewToggle {
  /** True from start until the notes finish (or stop() / a second toggle). */
  playing: boolean;
  /** Start (with `notes`, or an override) or, while playing, stop. */
  toggle: (override?: Notes) => void;
  stop: () => void;
}

/**
 * `notes` may be a function so the list is built only when playback starts.
 * `instrument` may also be a function (read a setting at press time).
 */
export function usePreviewToggle(notes?: Notes, instrument?: PreviewInstrument | (() => PreviewInstrument)): PreviewToggle {
  const [playing, setPlaying] = useState(false);
  const handle = useRef<{ stop(): void } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef({ notes, instrument });
  latest.current = { notes, instrument };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    handle.current?.stop();
    handle.current = null;
    setPlaying(false);
  }, []);

  const toggle = useCallback(
    (override?: Notes) => {
      if (handle.current) {
        stop();
        return;
      }
      const src = override ?? latest.current.notes;
      const list = typeof src === "function" ? src() : src ?? [];
      const inst = latest.current.instrument;
      const h = playPreview([...list], typeof inst === "function" ? inst() : inst);
      if (!h) return;
      handle.current = h;
      setPlaying(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        if (handle.current !== h) return;
        handle.current = null;
        setPlaying(false);
      }, h.seconds * 1000);
    },
    [stop],
  );

  return { playing, toggle, stop };
}
