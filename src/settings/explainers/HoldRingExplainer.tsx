// E3 hold timer: a ring that fills while the demo voice holds the note
// (steady and clear enough, or within ±N¢ for the voice start) and resets
// when it slips. Uses the same rules the tools use (games/logic stepHold /
// stepVoiceStart).

import { useRef } from "react";
import { setAttr, setText } from "../../lib/useFrame";
import { noteLabel } from "../../lib/tuner";
import { HOLD_IDLE, stepHoldRing, type HoldRules, type HoldState } from "./explainerLogic";
import { useDemoVoice, useExplainerFrame, usePitchStream, type ExplainerProps } from "./shell";

const R = 42;
const C = 2 * Math.PI * R;

function rulesFor({ variant, value, read }: ExplainerProps): { rules: HoldRules; caption: string } {
  const holdMs = Number(value);
  switch (variant) {
    case "voiceStart": {
      const tol = read("games.voiceStartToleranceCents");
      return { rules: { kind: "voiceStart", holdMs, toleranceCents: tol }, caption: `Fills while the voice stays within ±${tol}¢ of the note for ${holdMs} ms.` };
    }
    case "startNote": {
      const maxStabilityCents = read("practice.startNote.maxDriftCents");
      const minClarity = read("practice.startNote.minClarity");
      return { rules: { kind: "steady", holdMs, maxStabilityCents, minClarity }, caption: `Fills while the voice is clear and wobbles less than ±${maxStabilityCents}¢, for ${holdMs} ms.` };
    }
    default: {
      const maxStabilityCents = read("voice.rangeFinder.maxStabilityCents");
      const minClarity = read("voice.rangeFinder.minClarity");
      return { rules: { kind: "steady", holdMs, maxStabilityCents, minClarity }, caption: `Fills while the voice is clear and wobbles less than ±${maxStabilityCents}¢, for ${holdMs} ms. A new note or a wobble starts it over.` };
    }
  }
}

export default function HoldRingExplainer(props: ExplainerProps) {
  const { rules, caption } = rulesFor(props);
  const voice = useDemoVoice();
  const stream = usePitchStream(voice);
  const state = useRef<HoldState>(HOLD_IDLE);
  const arc = useRef<SVGCircleElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const note = useRef<HTMLSpanElement>(null);

  useExplainerFrame((t) => {
    let progress: number | null = null;
    let steady = false;
    let target: number | null = null;
    for (const f of stream.pull(t)) {
      const r = stepHoldRing(state.current, f, rules);
      state.current = r.state;
      progress = r.progress;
      steady = r.steady;
      target = f.target;
    }
    if (progress === null) return;
    setAttr(arc.current as Element, "stroke-dashoffset", (C * (1 - progress)).toFixed(1));
    setAttr(root.current as Element, "data-state", progress >= 1 ? "done" : steady ? "holding" : "idle");
    setText(text.current, progress >= 1 ? "Got it" : `${Math.round(progress * 100)}%`);
    setText(note.current, target === null ? "breath" : noteLabel(target));
  });

  return (
    <div className="explainer-hold" ref={root} data-state="idle">
      <svg viewBox="0 0 100 100" role="img" aria-label={`Hold progress: ${rules.holdMs} ms`} className="explainer-ring">
        <circle className="explainer-ring-track" cx="50" cy="50" r={R} />
        <circle className="explainer-ring-fill" ref={arc} cx="50" cy="50" r={R} strokeDasharray={C.toFixed(1)} strokeDashoffset={C.toFixed(1)} transform="rotate(-90 50 50)" />
      </svg>
      <div className="explainer-hold-text">
        <span className="num" ref={text}>
          0%
        </span>
        <span className="explainer-hold-note" ref={note} />
      </div>
      <p className="explainer-caption">{caption}</p>
    </div>
  );
}
