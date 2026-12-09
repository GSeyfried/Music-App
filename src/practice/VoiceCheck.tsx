// Practice › Voice check. Today: the Range Finder (moved from Games). Sing
// your lowest, then highest comfortable note; a note counts once it is held
// clearly and steadily for `voice.rangeFinder.holdMs`. The result is saved as
// voice.rangeLowMidi / voice.rangeHighMidi (practice/voiceRange.ts) for other
// features (Pitch Glider "My range", Scales "Fit my range"). The page always
// shows; "Find my range" starts input itself. Capture uses the shared
// steady-note detector (session/hold.ts); range helpers are ./voiceRange.ts.
// Styles live in practice.css. Later home of voice-progress (profiles, history).

import { useRef, useState } from "react";
import { useLive } from "../engine/EngineContext";
import { Button } from "../components/ui/controls";
import { InputGate } from "../components/InputGate";
import { Widget } from "../widgets/WidgetPage";
import { noteLabel } from "../lib/tuner";
import { setText, useFrame } from "../lib/useFrame";
import { getAppSetting, resolveAppSetting } from "../settings/appSettings";
import { normalizeRange, nudgeRange, saveVoiceRange, updateExtreme, useVoiceRange, type MidiRange, type RangePhase } from "./voiceRange";
import { useEnsureVoiceInput } from "./useEnsureVoiceInput";
import { HOLD_IDLE, stepHold, type HoldState } from "../session/hold";

type Step = "idle" | RangePhase | "review";

/** The ladder shows this many semitones around the current range. */
const LADDER_PAD = 6;

function RangeEnd({ label, midi, onNudge }: { label: string; midi: number; onNudge: (d: number) => void }) {
  return (
    <div className="rf-end">
      <span className="rf-end-label">{label}</span>
      <div className="rf-end-row">
        <button type="button" className="stepper-btn" aria-label={`${label} down a semitone`} onClick={() => onNudge(-1)}>
          −
        </button>
        <span className="rf-end-note num">{noteLabel(midi)}</span>
        <button type="button" className="stepper-btn" aria-label={`${label} up a semitone`} onClick={() => onNudge(1)}>
          +
        </button>
      </div>
    </div>
  );
}

export function RangeFinder() {
  const live = useLive();
  const saved = useVoiceRange();
  const ensureInput = useEnsureVoiceInput();
  const [step, setStep] = useState<Step>("idle");
  const [low, setLow] = useState<number | null>(null);
  const [high, setHigh] = useState<number | null>(null);
  const hold = useRef<HoldState>(HOLD_IDLE);
  const captured = useRef<number | null>(null);
  const noteEl = useRef<HTMLSpanElement>(null);
  const hintEl = useRef<HTMLSpanElement>(null);
  const barEl = useRef<HTMLDivElement>(null);
  const markerEl = useRef<HTMLDivElement>(null);

  const shown: MidiRange =
    step === "idle" ? saved : { low: low ?? saved.low, high: high ?? (low !== null ? Math.max(low + 1, saved.high) : saved.high) };
  const ladder = { low: Math.min(shown.low, saved.low) - LADDER_PAD, high: Math.max(shown.high, saved.high) + LADDER_PAD };
  const pos = (m: number) => ((m - ladder.low) / (ladder.high - ladder.low)) * 100;

  useFrame((now) => {
    const frame = live.lastPitch && now - live.pitchAt <= getAppSetting("pitch.staleMs") ? live.lastPitch : null;
    // Any semitone counts (no centring tolerance); the tracker's wobble must be small.
    const cfg = {
      minClarity: resolveAppSetting("voice.rangeFinder.minClarity"),
      maxDriftCents: resolveAppSetting("voice.rangeFinder.wobbleLimitCents"),
      toleranceCents: Infinity,
      holdMs: resolveAppSetting("voice.rangeFinder.holdMs"),
    };
    const pitched = frame && frame.midi !== null ? frame.midi : null;
    setText(noteEl.current, pitched !== null ? noteLabel(pitched) : "–");
    if (markerEl.current) {
      markerEl.current.hidden = pitched === null;
      if (pitched !== null) {
        const p = Math.min(100, Math.max(0, pos(pitched)));
        markerEl.current.style.left = `${p.toFixed(2)}%`;
      }
    }
    if (step !== "low" && step !== "high") {
      hold.current = HOLD_IDLE;
      if (barEl.current) barEl.current.style.transform = "scaleX(0)";
      setText(hintEl.current, pitched !== null ? "" : "Sing to see your pitch");
      return;
    }
    const h = (hold.current = stepHold(hold.current, frame, now, cfg));
    if (barEl.current) barEl.current.style.transform = `scaleX(${h.progress.toFixed(3)})`;
    setText(
      hintEl.current,
      h.note !== null ? (h.status === "held" ? `Got ${noteLabel(h.note)}` : `Hold ${noteLabel(h.note)}…`) : "Waiting for a clear, steady note",
    );
    if (h.status === "held" && h.note !== null && captured.current !== h.note) {
      captured.current = h.note;
      const note = h.note;
      if (step === "low") setLow((cur) => updateExtreme("low", cur, note));
      else setHigh((cur) => updateExtreme("high", cur, note));
    }
  });

  const begin = async () => {
    if (!(await ensureInput())) return;
    setLow(null);
    setHigh(null);
    captured.current = null;
    hold.current = HOLD_IDLE;
    setStep("low");
  };
  const toHigh = () => {
    captured.current = null;
    hold.current = HOLD_IDLE;
    setStep("high");
  };
  const save = () => {
    if (low === null || high === null) return;
    saveVoiceRange(normalizeRange(low, high));
    setStep("idle");
  };
  const nudgeDraft = (end: "low" | "high", d: number) => {
    // Only the nudged end changes; an end not yet sung stays empty.
    if (end === "low" && low !== null) setLow(high !== null ? nudgeRange({ low, high }, "low", d).low : low + d);
    if (end === "high" && high !== null) setHigh(low !== null ? nudgeRange({ low, high }, "high", d).high : high + d);
  };

  let instruction: string;
  if (step === "idle") instruction = "Your saved range. Nudge either end, or find it again by singing.";
  else if (step === "low")
    instruction = "Sing your lowest comfortable note and hold it. Try a few — the lowest steady one is kept.";
  else if (step === "high")
    instruction = "Now sing your highest comfortable note and hold it. No straining — the highest steady one is kept.";
  else instruction = "Check your range, nudge it if needed, then save.";

  return (
    <Widget id="range-finder" className="range-finder">
      <div className="rf-head">
        <h2 className="card-title">Range Finder</h2>
        {step !== "idle" && (
          <ol className="rf-steps" aria-label="Steps">
            <li className={step === "low" ? "is-on" : low !== null ? "is-done" : ""}>Lowest</li>
            <li className={step === "high" ? "is-on" : high !== null ? "is-done" : ""}>Highest</li>
            <li className={step === "review" ? "is-on" : ""}>Save</li>
          </ol>
        )}
      </div>
      <p className="hint">{instruction}</p>

      <div className="rf-live">
        <span className="rf-live-note num" ref={noteEl} aria-live="off">
          –
        </span>
        <div className="rf-hold">
          <span className="rf-hold-text" ref={hintEl} />
          {(step === "low" || step === "high") && (
            <div className="mini-bar rf-hold-bar" aria-hidden="true">
              <div className="mini-bar-fill" ref={barEl} />
            </div>
          )}
        </div>
      </div>

      <div className="rf-ladder" aria-hidden="true">
        <div className="rf-ladder-span" style={{ left: `${pos(shown.low)}%`, width: `${pos(shown.high) - pos(shown.low)}%` }} />
        {Array.from({ length: ladder.high - ladder.low + 1 }, (_, i) => ladder.low + i)
          .filter((m) => m % 12 === 0)
          .map((m) => (
            <span key={m} className="rf-ladder-c" style={{ left: `${pos(m)}%` }}>
              {noteLabel(m)}
            </span>
          ))}
        <div className="rf-ladder-marker" ref={markerEl} hidden />
      </div>

      {step === "idle" ? (
        <div className="rf-ends">
          <RangeEnd label="Lowest" midi={saved.low} onNudge={(d) => saveVoiceRange(nudgeRange(saved, "low", d))} />
          <RangeEnd label="Highest" midi={saved.high} onNudge={(d) => saveVoiceRange(nudgeRange(saved, "high", d))} />
        </div>
      ) : (
        <div className="rf-ends">
          {low !== null ? (
            <RangeEnd label="Lowest" midi={shown.low} onNudge={(d) => nudgeDraft("low", d)} />
          ) : (
            <div className="rf-end is-empty">
              <span className="rf-end-label">Lowest</span>
              <span className="rf-end-note">—</span>
            </div>
          )}
          {high !== null ? (
            <RangeEnd label="Highest" midi={shown.high} onNudge={(d) => nudgeDraft("high", d)} />
          ) : (
            <div className="rf-end is-empty">
              <span className="rf-end-label">Highest</span>
              <span className="rf-end-note">—</span>
            </div>
          )}
        </div>
      )}

      <div className="rf-actions">
        {step === "idle" && (
          <Button variant="solid" icon="mic" onPress={() => void begin()}>
            Find my range
          </Button>
        )}
        {step === "low" && (
          <Button variant="solid" disabled={low === null} onPress={toHigh}>
            Next: highest note
          </Button>
        )}
        {step === "high" && (
          <Button variant="solid" disabled={high === null} onPress={() => setStep("review")}>
            Done
          </Button>
        )}
        {step === "review" && (
          <Button variant="solid" onPress={save}>
            Save range
          </Button>
        )}
        {step !== "idle" && (
          <>
            <Button variant="ghost" icon="restart" onPress={() => void begin()}>
              Redo
            </Button>
            <Button variant="ghost" onPress={() => setStep("idle")}>
              Cancel
            </Button>
          </>
        )}
      </div>
    </Widget>
  );
}

/** The range finder as a tab of Tuner & range (no page header of its own). */
export function VoiceCheck() {
  return (
    <>
      <InputGate needs={{ mic: true }} purpose="find your range" action="Find my range" />
      <RangeFinder />
    </>
  );
}
