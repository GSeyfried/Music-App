// The shared "sing this note and hold it" readout: target note, the note you
// are singing with its cents from the target, and a hold bar. Used by Scales
// Wait mode and Tuner & range › Steady. Painted from useFrame through refs
// (no re-render per frame); state comes from session/hold.ts.

import { useRef } from "react";
import { formatCents, noteLabel } from "../lib/tuner";
import { setText } from "../lib/useFrame";
import type { HoldState } from "../session/hold";

export function useTargetReadout() {
  const target = useRef<HTMLSpanElement>(null);
  const sung = useRef<HTMLSpanElement>(null);
  const status = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const refs = { target, sung, status, bar, root };

  /** Paint one frame. `targetMidi` null clears the target; `sungMidi` is the fresh pitch or null. */
  const paint = (targetMidi: number | null, hold: HoldState, sungMidi: number | null, holdingText: string) => {
    setText(target.current, targetMidi === null ? "–" : noteLabel(targetMidi));
    const cents = targetMidi !== null && sungMidi !== null ? (sungMidi - targetMidi) * 100 : null;
    setText(sung.current, sungMidi === null ? "Sing…" : `${noteLabel(sungMidi)}${cents !== null && Math.abs(cents) < 1200 ? ` · ${formatCents(cents)}¢` : ""}`);
    const holding = hold.status === "tracking" || hold.status === "held";
    setText(status.current, holding ? holdingText : hold.status === "lost" ? "Lost it, find it again" : "Find the note and hold it");
    if (bar.current) bar.current.style.transform = `scaleX(${hold.progress.toFixed(3)})`;
    if (root.current) root.current.dataset.state = hold.status;
  };
  return { refs, paint };
}

export function TargetReadout({ refs, label = "Target" }: { refs: ReturnType<typeof useTargetReadout>["refs"]; label?: string }) {
  return (
    <div className="target-readout" ref={refs.root} data-state="idle">
      <div className="target-readout-note">
        <span className="target-readout-label">{label}</span>
        <span className="target-readout-target num" ref={refs.target} aria-live="polite">
          –
        </span>
      </div>
      <div className="target-readout-hold">
        <span className="target-readout-sung num" ref={refs.sung} aria-live="off" />
        <span className="hint pl-small" ref={refs.status} role="status" />
        <div className="mini-bar target-readout-bar" aria-hidden="true">
          <div className="mini-bar-fill" ref={refs.bar} />
        </div>
      </div>
    </div>
  );
}
