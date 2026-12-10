// The shared explainer shell (SETTING_EXPLAINERS.md 1.4): a clock that only
// runs while the popover is open (useFrame), one still frame plus a Step
// button under prefers-reduced-motion, and the pitch stream every pitch
// visual reads: the synthetic demo voice by default, or live input.

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useEnsureInput } from "../../components/InputGate";
import { useLive } from "../../engine/EngineContext";
import { useFrame } from "../../lib/useFrame";
import { useAppSetting } from "../appSettings";
import type { AppSettingId, AppSettings } from "../registry";
import { DEFAULT_VOICE, VoiceRun, type VoiceFrame, type VoiceOptions } from "./demoSignals";

export type Source = "synthetic" | "live";

export interface ExplainerProps {
  settingId: AppSettingId;
  variant?: string;
  /** This setting's value as the popover shows it (live, preview draft, or text being typed). */
  value: unknown;
  /** Any setting, with this one replaced by `value`. */
  read: <K extends AppSettingId>(id: K) => NonNullable<AppSettings[K]>;
}

// ---- Clock -----------------------------------------------------------------

/** A still frame's time, and how far Step moves it. */
export const STILL_FRAME_MS = 2500;
export const STEP_MS = 400;

interface Clock {
  reduced: boolean;
  /** Time of the still frame (reduced motion). */
  t: number;
}

const ClockContext = createContext<Clock>({ reduced: false, t: STILL_FRAME_MS });

export function prefersReducedMotion(): boolean {
  try {
    return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/**
 * Calls `draw(t)` with explainer time in ms: every animation frame normally,
 * or once per Step under reduced motion.
 */
export function useExplainerFrame(draw: (t: number) => void): void {
  const clock = useContext(ClockContext);
  const ref = useRef(draw);
  ref.current = draw;
  const start = useRef<number | null>(null);
  useFrame((now) => {
    if (clock.reduced) return;
    start.current ??= now;
    ref.current(now - start.current);
  });
  useEffect(() => {
    if (clock.reduced) ref.current(clock.t);
  }, [clock.reduced, clock.t]);
}

// ---- Pitch stream ----------------------------------------------------------

/** Demo voice options from the explainers.voice.* settings. */
export function useDemoVoice(): VoiceOptions {
  const vibratoCents = useAppSetting("explainers.voice.vibratoCents");
  const vibratoHz = useAppSetting("explainers.voice.vibratoHz");
  const driftCents = useAppSetting("explainers.voice.driftCents");
  const jitterCents = useAppSetting("explainers.voice.jitterCents");
  const settleMs = useAppSetting("explainers.voice.settleMs");
  return useMemo(
    () => ({ ...DEFAULT_VOICE, vibratoCents, vibratoHz, driftCents, jitterCents, settleMs }),
    [vibratoCents, vibratoHz, driftCents, jitterCents, settleMs],
  );
}

export interface PitchStream {
  /** Frames since the last pull, up to explainer time `t`. */
  pull(t: number): VoiceFrame[];
}

interface StreamCtx {
  source: Source;
  /** Live frames land here (LiveFeed). */
  liveQueue: VoiceFrame[];
}
const StreamContext = createContext<StreamCtx>({ source: "synthetic", liveQueue: [] });

/**
 * The pitch stream for a visual: the demo voice (from the explainers.voice.*
 * settings unless `voice` is given), or live frames. Restarts when the voice
 * changes.
 */
export function usePitchStream(voice?: VoiceOptions): PitchStream {
  const { source, liveQueue } = useContext(StreamContext);
  const demo = useDemoVoice();
  const v = voice ?? demo;
  return useMemo(() => {
    if (source === "live") return { pull: () => liveQueue.splice(0, liveQueue.length) };
    const run = new VoiceRun(v);
    return { pull: (t: number) => run.advanceTo(t) };
  }, [source, liveQueue, v]);
}

/** Which signal the frame's switch selects (visuals with their own demo use it). */
export function usePitchSource(): Source {
  return useContext(StreamContext).source;
}

/** Copies live pitch frames into the queue; starts input when allowed (no input gating). */
function LiveFeed({ queue }: { queue: VoiceFrame[] }) {
  const live = useLive();
  const ensure = useEnsureInput();
  const lastAt = useRef(0);
  const start = useRef<number | null>(null);
  useEffect(() => {
    void ensure();
  }, [ensure]);
  useFrame((now) => {
    start.current ??= now;
    const f = live.lastPitch;
    if (!f || live.pitchAt === lastAt.current) return;
    lastAt.current = live.pitchAt;
    const midi = f.midi;
    queue.push({ t: now - start.current, target: midi === null ? null : Math.round(midi), midi, clarity: f.clarity, smoothed: midi, stabilityCents: f.stabilityCents });
    if (queue.length > 400) queue.splice(0, queue.length - 400);
  });
  return null;
}

// ---- Frame -----------------------------------------------------------------

/**
 * The box around every visual: the picture, a caption, the Demo voice / My
 * input switch (pitch visuals), Step under reduced motion, and the demo
 * voice's own wobble settings.
 */
export function ExplainerFrame({
  title,
  caption,
  pitch = false,
  children,
  demoControls,
}: {
  title: string;
  caption?: ReactNode;
  /** Shows the signal switch (visuals that follow a voice). */
  pitch?: boolean;
  children: ReactNode;
  /** The collapsed "Demo signal" settings (rendered by the caller to avoid an import cycle). */
  demoControls?: ReactNode;
}) {
  const defaultSource = useAppSetting("settings.details.demoSource");
  const [source, setSource] = useState<Source>(defaultSource);
  const [reduced] = useState(prefersReducedMotion);
  const [t, setT] = useState(STILL_FRAME_MS);
  const queue = useMemo<VoiceFrame[]>(() => [], []);
  const stream = useMemo(() => ({ source: pitch ? source : "synthetic", liveQueue: queue }), [pitch, source, queue]);
  return (
    <figure className="explainer" aria-label={title}>
      <ClockContext.Provider value={useMemo(() => ({ reduced, t }), [reduced, t])}>
        <StreamContext.Provider value={stream}>
          {pitch && source === "live" && <LiveFeed queue={queue} />}
          <div className="explainer-visual">{children}</div>
        </StreamContext.Provider>
      </ClockContext.Provider>
      {caption && <figcaption className="explainer-caption">{caption}</figcaption>}
      {(pitch || reduced) && (
        <div className="explainer-controls">
          {pitch && (
            <div className="segmented-row explainer-source" role="radiogroup" aria-label="Signal">
              {(
                [
                  ["synthetic", "Demo voice"],
                  ["live", "My input"],
                ] as const
              ).map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={source === v} className={source === v ? "seg is-on" : "seg"} onClick={() => setSource(v)}>
                  {l}
                </button>
              ))}
            </div>
          )}
          {reduced && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setT((x) => x + STEP_MS)}>
              Step
            </button>
          )}
        </div>
      )}
      {pitch && source === "synthetic" && demoControls}
    </figure>
  );
}
