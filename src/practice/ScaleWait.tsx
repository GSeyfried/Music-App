// Scales › Wait mode (REQUESTS_2026-12-09 #2): sing the scale on the card;
// each note waits until you hold it in tune for practice.scale.waitHoldMs.
// Pacing is session/waitRun.ts over the shared steady-note detector. Tempo
// mode (add to references, sing in Sing it back) is unchanged.

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../components/ui/controls";
import { useLive } from "../engine/EngineContext";
import { playPreview, stopPreview } from "../audio/instruments";
import { noteLabel } from "../lib/tuner";
import { useFrame } from "../lib/useFrame";
import { isTypingTarget } from "../lib/shortcuts";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { getAppSetting, resolveAppSetting, useAppSetting } from "../settings/appSettings";
import { scaleGlideFromSettings } from "./contourScoring";
import { ScaleCurve } from "./ScaleCurve";
import { skipWaitNote, startWaitRun, stepWaitRun, waitRunDone, type WaitRun } from "../session/waitRun";
import { TargetReadout, useTargetReadout } from "./TargetReadout";
import { useEnsureVoiceInput } from "./useEnsureVoiceInput";

const SKIP_KEY = "n";

const hear = (midi: number) =>
  playPreview([{ midi, start: 0, duration: getAppSetting("preview.noteSeconds") }], getAppSetting("practice.scale.instrument"));

const playNote = (midi: number) => {
  if (getAppSetting("practice.scale.waitPlayNote")) hear(midi);
};

export function ScaleWait({ notes, onClose }: { notes: number[]; onClose: () => void }) {
  const live = useLive();
  const ensureInput = useEnsureVoiceInput();
  const readout = useTargetReadout();
  const run = useRef<WaitRun | null>(null);
  const [index, setIndex] = useState<number | null>(null);
  const [result, setResult] = useState<{ seconds: number; skipped: number } | null>(null);
  // The glide curve is drawn only; holding each note in tune still moves on (session/hold.ts).
  const glideKey = [
    useAppSetting("practice.scale.glideCurve"),
    useAppSetting("practice.scale.glideLengthMode"),
    useAppSetting("practice.scale.glideMs"),
    useAppSetting("practice.scale.glideFraction"),
    useAppSetting("practice.scale.glideRadius"),
    useAppSetting("practice.scale.glidePlacement"),
  ].join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const glide = useMemo(() => scaleGlideFromSettings(), [glideKey]);
  const slotMs = (60_000 / useAppSetting("practice.scale.defaultBpm")) * useAppSetting("practice.scale.noteBeats");
  const gate = useAppSetting("practice.scale.noteGate");

  const sync = (r: WaitRun) => {
    setIndex(r.index);
    if (waitRunDone(r)) {
      setResult({ seconds: ((r.finishedMs ?? r.startedMs) - r.startedMs) / 1000, skipped: r.noteMs.filter((ms) => Number.isNaN(ms)).length });
      stopPreview();
    } else {
      playNote(r.notes[r.index]);
    }
  };

  const start = async () => {
    setResult(null);
    if (!(await ensureInput())) return;
    const r = startWaitRun(notes, performance.now());
    run.current = r;
    sync(r);
  };
  // Start as soon as the card opens (the button that opened it was the action).
  useEffect(() => {
    void start();
    return () => stopPreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes.join(",")]);

  const skip = () => {
    if (!run.current || waitRunDone(run.current)) return;
    run.current = skipWaitNote(run.current, performance.now());
    sync(run.current);
  };
  const skipRef = useRef(skip);
  skipRef.current = skip;

  usePageShortcuts("Scales", [{ keys: [SKIP_KEY.toUpperCase()], label: "Wait mode: skip to the next note" }]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (e.key.toLowerCase() === SKIP_KEY) skipRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useFrame((now) => {
    const r = run.current;
    if (!r || waitRunDone(r)) return;
    const frame = live.lastPitch && now - live.pitchAt <= getAppSetting("pitch.staleMs") ? live.lastPitch : null;
    const next = stepWaitRun(
      r,
      frame,
      now,
      {
        minClarity: getAppSetting("pitch.minClarity"),
        maxDriftCents: null,
        toleranceCents: resolveAppSetting("practice.scale.waitToleranceCents"),
        holdMs: getAppSetting("practice.scale.waitHoldMs"),
      },
      getAppSetting("practice.scale.waitAnyOctave"),
    );
    run.current = next;
    if (next.index !== r.index) sync(next);
    const target = waitRunDone(next) ? null : next.notes[next.index];
    readout.paint(target, next.hold, frame && frame.midi !== null && frame.clarity >= getAppSetting("pitch.minClarity") ? frame.midi : null, "Hold it…");
  });

  const current = index ?? 0;
  return (
    <div className="scale-wait" aria-label="Scale, wait mode">
      <ScaleCurve notes={notes} glide={glide} slotMs={slotMs} gate={gate} current={result ? null : current} />
      <ol className="scale-wait-notes" aria-label="Notes">
        {notes.map((m, i) => (
          <li key={i} className={i < current ? "is-done" : i === current && !result ? "is-on" : ""}>
            {noteLabel(m)}
          </li>
        ))}
      </ol>
      {result ? (
        <p className="scale-wait-result" role="status">
          Done in {result.seconds.toFixed(1)} s{result.skipped ? ` (${result.skipped} skipped)` : ""}.
        </p>
      ) : (
        <TargetReadout refs={readout.refs} label={`Note ${Math.min(current + 1, notes.length)} of ${notes.length}`} />
      )}
      <div className="pl-row">
        {result ? (
          <Button variant="solid" icon="restart" onPress={() => void start()}>
            Again
          </Button>
        ) : (
          <>
            <Button variant="outline" icon="play" onPress={() => run.current && !waitRunDone(run.current) && hear(run.current.notes[run.current.index])}>
              Hear note
            </Button>
            <Button variant="ghost" onPress={skip}>
              Skip note
            </Button>
          </>
        )}
        <Button variant="ghost" onPress={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}
