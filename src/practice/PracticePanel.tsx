// Practice › Sing it back: reference library → reference (attempt, history) →
// result (scores, piano roll, note table, feedback). The three views are nav
// pages (./singNav.ts); NavBar Back moves between them. Every action has a
// visible touch control (docs/projects/ios/TOUCH_UI.md); Stop acts on press.
// Record and Start attempt start input themselves (useEnsureVoiceInput).

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { takeToStaff } from "../notation/fromTake";
import { Staff } from "../notation/Staff";
import { SettingControl } from "../settings/SettingControl";
import { useEngineActions, useEngineState } from "../engine/EngineContext";
import { nativeAvailable, projectDialogs } from "../engine/bridge";
import { Button, ConfirmButton, Segmented, Stepper } from "../components/ui/controls";
import { noteLabel, pitchClassName } from "../lib/tuner";
import { InputGate } from "../components/InputGate";
import { PageHeader, ScoreBadge } from "../components/ui/primitives";
import { useNavPage, useNavStore } from "../nav/NavContext";
import { setText, useFrame } from "../lib/useFrame";
import { LiveOverlay, ReferenceCurve, ResultRoll } from "./canvas";
import { ContourDetail, ScoringModelToggle, contourCountsLine, contourSummary } from "./ContourResult";
import { displayOctaveShift } from "./geometry";
import { usePractice, usePracticeStore } from "./PracticeContext";
import {
  centsTone,
  pitchLegend,
  cents as fmtCents,
  ms as fmtMs,
  msTone,
  namerFor,
  phraseFeedback,
  phraseLimitation,
  trendText,
  verdictLabel,
  type Tone,
} from "./text";
import type { AttemptRecord, AttemptSummary, CaptureOptions, ReferenceDetail, ReferenceSummary, Scores, Take, TakeGrid, Trend } from "./types";
import { scoreBand } from "../lib/scoreBand";
import { PageMenu, PageSettingsButton, Widget } from "../widgets/WidgetPage";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { isTypingTarget } from "../lib/shortcuts";
import type { GlideShape } from "../models/domain";
import { scaleGlideFromSettings } from "./contourScoring";
import { isGeneratedReference, sameGlide, takeGlide } from "./scales";
import { getAppSetting, useAppSetting } from "../settings/appSettings";
import { usePreviewToggle } from "../audio/usePreviewToggle";
import { octavesToFit } from "./voiceRange";
import { settingById, type Difficulty } from "../settings/registry";
import { TOLERANCE_KEYS, TOLERANCE_LIMITS } from "./difficulty";
import { navSingKey, singStack, storeSingKey } from "./singNav";
import type { PracticeStore } from "./practiceStore";
import { useEnsureVoiceInput } from "./useEnsureVoiceInput";

type Mode = "free" | "click";

// ---- small helpers ----------------------------------------------------------------------

export function ago(then: number, now: number = Date.now()): string {
  const s = Math.max(0, Math.round((now - then) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(then).toLocaleDateString();
}

function range(summary: ReferenceSummary): string {
  const { lowestNote: lo, highestNote: hi } = summary.take;
  if (lo === null || hi === null) return "no notes";
  return lo === hi ? noteLabel(lo) : `${noteLabel(lo)}–${noteLabel(hi)}`;
}

/** The key, only when the estimate is clear (margin ≥ 0.1). */
export function keyText(summary: ReferenceSummary): string | null {
  const k = summary.take.key;
  if (!k || k.margin < 0.1) return null;
  const kind = k.scale.kind === "major" ? "major" : k.scale.kind === "naturalMinor" ? "minor" : k.scale.kind;
  return `${pitchClassName(k.scale.tonic)} ${kind}`;
}

function Score({ label, value, big = false }: { label: string; value: number | null; big?: boolean }) {
  if (value === null) return null;
  const v = Math.round(value);
  return (
    <div className={big ? "pl-score pl-score-big" : "pl-score"} data-band={scoreBand(v)}>
      <span className="pl-score-value">{v}</span>
      <span className="pl-score-label">{label}</span>
    </div>
  );
}

function ScoreRow({ scores, grid }: { scores: Scores; grid: boolean }) {
  return (
    <div className="pl-scores" role="group" aria-label="Scores out of 100">
      <Score label="Overall" value={scores.overall} big />
      <Score label="Notes" value={scores.accuracy} />
      <Score label="Pitch" value={scores.intonation} />
      <Score label={grid ? "Timing vs reference" : "Timing"} value={scores.timing} />
      {grid && <Score label="On the click" value={scores.gridTiming} />}
    </div>
  );
}

function Sparkline({ attempts }: { attempts: AttemptSummary[] }) {
  const pts = attempts.map((a, i) => ({ i, v: a.scores.overall })).filter((p): p is { i: number; v: number } => p.v !== null);
  if (pts.length < 2) return null;
  const n = Math.max(1, attempts.length - 1);
  const d = pts.map((p, k) => `${k === 0 ? "M" : "L"}${((p.i / n) * 100).toFixed(1)},${(40 - (p.v / 100) * 36 - 2).toFixed(1)}`).join(" ");
  return (
    <svg className="pl-spark" viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label="Overall score per attempt">
      <path d={d} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function TrendLine({ trend }: { trend: Trend }) {
  return (
    <p className="pl-trend" data-direction={trend.direction}>
      {trendText(trend)}
      {trend.best !== null && <span className="pl-dim"> Best {Math.round(trend.best)}.</span>}
    </p>
  );
}

// ---- capture options --------------------------------------------------------------------

function CaptureControls({
  mode,
  setMode,
  bars,
  setBars,
}: {
  mode: Mode;
  setMode: (m: Mode) => void;
  bars: number;
  setBars: (b: number) => void;
}) {
  const looper = useEngineState((s) => s.looper);
  const actions = useEngineActions();
  const t = looper?.transport;
  const click = mode === "click";
  return (
    <div className="pl-options">
      <Segmented<Mode>
        label="Start"
        value={mode}
        options={[
          { value: "free", label: "Free" },
          { value: "click", label: "With click" },
        ]}
        disabled={!looper}
        onChange={setMode}
      />
      {click && t && (
        <>
          <Stepper label="Tempo" value={Math.round(t.bpm)} min={40} max={240} onChange={(bpm) => actions.patchTransport({ bpm, mode: "synced" })} format={(v) => `${v} BPM`} />
          <Stepper
            label="Count-in"
            value={t.metronome.countInBars}
            min={0}
            max={4}
            onChange={(countInBars) => actions.patchTransport({ mode: "synced", metronome: { ...t.metronome, countInBars } })}
            format={(v) => (v === 0 ? "None" : `${v} bar${v > 1 ? "s" : ""}`)}
          />
          <Stepper label="Length" value={bars} min={1} max={16} onChange={setBars} format={(v) => `${v} bar${v > 1 ? "s" : ""}`} />
        </>
      )}
      {!looper && <p className="hint">“With click” needs the looper output (start audio with an output device).</p>}
      {click && t && t.mode !== "synced" && <p className="hint">The transport switches to Metronome mode when you change tempo here.</p>}
    </div>
  );
}

function captureOptions(mode: Mode, bars: number | null, name?: string): CaptureOptions {
  return mode === "click" ? { useTransport: true, bars, name: name || null } : { useTransport: false, name: name || null };
}

// ---- difficulty ---------------------------------------------------------------------------

const DIFFICULTY_DEF = settingById("practice.difficulty");

/** Easy / Medium / Hard (registry `practice.difficulty`); Custom shows only after a tolerance edit. */
function DifficultyControl() {
  const store = usePracticeStore();
  const value = useAppSetting("practice.difficulty");
  const busy = usePractice((s) => s.busy);
  const phase = usePractice((s) => s.status?.phase ?? "idle");
  const scoring = usePractice((s) => s.config.scoring);
  const hasTake = usePractice((s) => Boolean(s.result?.take));
  if (!DIFFICULTY_DEF || DIFFICULTY_DEF.kind !== "choice") return null;
  const options = DIFFICULTY_DEF.options
    .filter((o) => o.value !== "custom" || value === "custom")
    .map((o) => ({ value: o.value as Difficulty, label: o.label }));
  return (
    <div className="pl-difficulty">
      <Segmented<Difficulty>
        label={DIFFICULTY_DEF.label}
        help={DIFFICULTY_DEF.description}
        value={value}
        options={options}
        disabled={busy || phase !== "idle"}
        onChange={(d) => void store.applyDifficulty(d)}
      />
      <details className="pl-tolerances">
        <summary>Tolerances</summary>
        {TOLERANCE_KEYS.map((k) => {
          const lim = TOLERANCE_LIMITS[k];
          return (
            <Stepper
              key={k}
              label={lim.label}
              help={lim.help}
              value={scoring[k]}
              min={lim.min}
              max={lim.max}
              step={lim.step}
              editable
              format={(v) => `${v}${lim.unit}`}
              disabled={busy || phase !== "idle"}
              onChange={(v) => void (hasTake ? store.rescore({ [k]: v }) : store.setScoring({ [k]: v }))}
            />
          );
        })}
      </details>
    </div>
  );
}

// ---- take banner (arming / capturing / finishing) ----------------------------------------

function TakeBanner({ reference }: { reference: ReferenceDetail | null }) {
  const status = usePractice((s) => s.status);
  const legend = pitchLegend(usePractice((s) => s.config.scoring));
  const notationView = useAppSetting("notation.view");
  const store = usePracticeStore();
  const elapsedRef = useRef<HTMLSpanElement>(null);
  const posRef = useRef<HTMLSpanElement>(null);
  useFrame(() => {
    const p = store.live.progress;
    const t = (p?.elapsedMs ?? 0) / 1000;
    setText(elapsedRef.current, `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`);
    setText(posRef.current, p?.position ? `Bar ${p.position.bar} · beat ${p.position.beat}` : "");
  });
  if (!status || status.phase === "idle") return null;
  const what = status.kind === "attempt" ? `Attempt — ${reference?.summary.name ?? "reference"}` : `New reference${status.name ? ` — ${status.name}` : ""}`;
  const phaseText =
    status.phase === "arming" ? "Get ready — count-in" : status.phase === "finishing" ? "Analysing…" : status.kind === "attempt" ? "Sing it back" : "Recording";
  return (
    <section className="card pl-take" aria-label="Take in progress" data-phase={status.phase}>
      <div className="pl-take-head">
        <span className="pl-rec-dot" aria-hidden="true" />
        <div className="grow">
          <h2 className="pl-take-title">{what}</h2>
          <p className="hint" role="status">
            {phaseText}
            {status.bars ? ` · stops after ${status.bars} bar${status.bars > 1 ? "s" : ""}` : ""}{" "}
            <span ref={elapsedRef} className="pl-mono" /> <span ref={posRef} className="pl-dim" />
          </p>
        </div>
        <Button variant="record" size="lg" icon="stop" instant disabled={status.phase === "finishing"} onPress={() => void store.stop()}>
          Stop
        </Button>
        {status.kind === "attempt" && (
          <Button variant="ghost" icon="restart" disabled={status.phase === "finishing"} onPress={() => void store.restartAttempt()}>
            Start from beginning
          </Button>
        )}
        <Button variant="ghost" disabled={status.phase === "finishing"} onPress={() => void store.cancel()}>
          Cancel
        </Button>
      </div>
      {status.phase !== "arming" && status.kind === "attempt" && reference && notationView !== "pianoRoll" && (
        <LiveStaff take={reference.take} />
      )}
      {status.phase !== "arming" && (status.kind !== "attempt" || notationView !== "staff") && (
        <LiveOverlay reference={status.kind === "attempt" ? (reference?.take ?? null) : null} />
      )}
      {status.kind === "attempt" && (
        <p className="legend">
          <span className="lg lg-target">Expected note</span>
          <span className="lg lg-good">{legend.good}</span>
          <span className="lg lg-close">{legend.close}</span>
          <span className="lg lg-off">{legend.off}</span>
        </p>
      )}
      {status.useTransport && (
        <p className="hint pl-small">
          {status.clock.mapped
            ? `Click timing locked${status.clock.uncertaintyMs !== null ? ` (±${status.clock.uncertaintyMs.toFixed(1)} ms)` : ""}${status.clock.latencySource === "none" ? "; latency not compensated" : ""}.`
            : "Waiting for the click timing…"}
        </p>
      )}
    </section>
  );
}

// ---- library ---------------------------------------------------------------------------

function RecordReferenceCard() {
  const store = usePracticeStore();
  const ensureInput = useEnsureVoiceInput();
  const busy = usePractice((s) => s.busy);
  const [name, setName] = useState("");
  const [mode, setMode] = useState<Mode>("free");
  const [bars, setBars] = useState(2);
  return (
    <Widget id="record-reference" label="Record a reference">
      <h2 className="card-title">Record a reference</h2>
      <p className="hint">Sing or play the phrase you want to learn. You'll then sing it back and see what to work on.</p>
      <label className="pl-field">
        <span className="stepper-label">Name</span>
        <input className="pl-input" value={name} maxLength={200} placeholder="e.g. Verse melody" onChange={(e) => setName(e.currentTarget.value)} />
      </label>
      <CaptureControls mode={mode} setMode={setMode} bars={bars} setBars={setBars} />
      <Button
        variant="record"
        size="lg"
        icon="record"
        instant
        disabled={busy}
        onPress={async () => {
          if (!(await ensureInput())) return;
          void store.recordReference(captureOptions(mode, bars, name.trim()));
          setName("");
        }}
      >
        Record reference
      </Button>
      {mode === "free" && <p className="hint pl-small">Press Stop when you've finished the phrase.</p>}
    </Widget>
  );
}

/** Hear a reference's notes on the preview instrument (practice.scale.instrument). */
function PlayTakeButton({ take }: { take: Take }) {
  const { playing, toggle } = usePreviewToggle(() => {
    const sr = take.sampleRate || 48_000;
    const t0 = take.notes[0].startFrame;
    return take.notes.map((n) => ({ midi: n.note, start: (n.startFrame - t0) / sr, duration: (n.endFrame - n.startFrame) / sr }));
  }, () => getAppSetting("practice.scale.instrument"));
  if (take.notes.length === 0) return null;
  return (
    <Button variant="outline" size="sm" icon={playing ? "stop" : "play"} onPress={() => toggle()}>
      {playing ? "Stop" : "Play"}
    </Button>
  );
}

/** Move a reference to another key or octave so it sits in your range. */
function TransposeControl({ referenceId, notes, disabled }: { referenceId: string; notes: number[]; disabled?: boolean }) {
  const store = usePracticeStore();
  const busy = usePractice((s) => s.busy);
  const low = useAppSetting("voice.rangeLowMidi");
  const high = useAppSetting("voice.rangeHighMidi");
  const fit = octavesToFit(notes, low, high);
  const off = disabled || busy;
  const move = (n: number) => void store.transposeReference(referenceId, n);
  return (
    <div className="pl-transpose" role="group" aria-label="Move reference">
      <span className="stepper-label">Move</span>
      <Button variant="outline" size="sm" disabled={off} aria-label="Down an octave" onPress={() => move(-12)}>
        −8va
      </Button>
      <Button variant="outline" size="sm" disabled={off} aria-label="Down a semitone" onPress={() => move(-1)}>
        −½
      </Button>
      <Button variant="outline" size="sm" disabled={off} aria-label="Up a semitone" onPress={() => move(1)}>
        +½
      </Button>
      <Button variant="outline" size="sm" disabled={off} aria-label="Up an octave" onPress={() => move(12)}>
        +8va
      </Button>
      <Button
        variant="ghost"
        size="sm"
        disabled={off || fit === 0}
        title={fit === 0 ? "Already in your range" : undefined}
        onPress={() => move(fit)}
      >
        Fit my range
      </Button>
    </div>
  );
}

const GLIDE_NAMES: Record<GlideShape["curve"], string> = { step: "steps", linear: "straight glides", ease: "smooth glides", radius: "rounded glides" };

/**
 * Generated scales and arpeggios keep the glide they were added with. When the
 * Glide settings have changed since, offer to rebuild the curve (explicit, so
 * the reference attempts are compared with only changes when asked).
 */
function GlideUpdateControl({ referenceId, take, disabled }: { referenceId: string; take: Take; disabled?: boolean }) {
  const store = usePracticeStore();
  const busy = usePractice((s) => s.busy);
  const key = [
    useAppSetting("practice.scale.glideCurve"),
    useAppSetting("practice.scale.glideLengthMode"),
    useAppSetting("practice.scale.glideMs"),
    useAppSetting("practice.scale.glideFraction"),
    useAppSetting("practice.scale.glideRadius"),
    useAppSetting("practice.scale.glidePlacement"),
    useAppSetting("practice.scale.glideMaxGapMs"),
  ].join("|");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const want = useMemo(() => scaleGlideFromSettings(), [key]);
  if (!isGeneratedReference({ id: referenceId, take })) return null;
  const have = takeGlide(take);
  if (sameGlide(have, want)) return null;
  return (
    <p className="hint pl-row">
      This curve uses {GLIDE_NAMES[have?.curve ?? "step"]}; your Glide settings now use {GLIDE_NAMES[want.curve]}.
      <Button variant="outline" size="sm" disabled={disabled || busy} onPress={() => void store.reglideReference(referenceId, want)}>
        Update curve
      </Button>
    </p>
  );
}

function Library() {
  const refs = usePractice((s) => s.references);
  const store = usePracticeStore();
  return (
    <>
      <RecordReferenceCard />
      <Widget id="references" label="References">
        <h2 className="card-title">Your references</h2>
        {refs.length === 0 ? (
          <p className="hint">No references yet. Record one above.</p>
        ) : (
          <ul className="pl-list">
            {refs.map((r) => (
              <li key={r.id}>
                <button type="button" className="pl-ref" onClick={() => void store.select(r.id)} aria-label={`Open ${r.name}`}>
                  <span className="pl-ref-name">{r.name}</span>
                  <span className="pl-ref-meta">
                    {r.take.notes} notes · {range(r)}
                    {r.bpm ? ` · ${Math.round(r.bpm)} BPM` : ""} · {r.attempts} attempt{r.attempts === 1 ? "" : "s"}
                  </span>
                  {r.trend.latest !== null && <ScoreBadge className="pl-ref-score" score={r.trend.latest} label="Latest" />}
                </button>
              </li>
            ))}
          </ul>
        )}
        <PracticeDataRow />
      </Widget>
    </>
  );
}

/** Export / import the whole Practice library as JSON (debugging and backup). */
function PracticeDataRow() {
  const store = usePracticeStore();
  const [message, setMessage] = useState<string | null>(null);
  const count = (s: { references: number; attempts: number }) =>
    `${s.references} reference${s.references === 1 ? "" : "s"} and ${s.attempts} attempt${s.attempts === 1 ? "" : "s"}`;
  const exportData = async () => {
    const path = await projectDialogs.savePracticeData();
    if (!path) return;
    const s = await store.exportToFile(path);
    setMessage(s ? `Exported ${count(s)} to ${path}.` : "Export failed.");
  };
  const importData = async () => {
    const path = await projectDialogs.openPracticeData();
    if (!path) return;
    const s = await store.importFromFile(path);
    setMessage(s ? `Imported ${count(s)}.` : "Import failed.");
  };
  return (
    <div className="pl-row pl-data">
      <Button variant="ghost" size="sm" disabled={!nativeAvailable()} onPress={() => void exportData()}>
        Export practice data…
      </Button>
      <Button variant="ghost" size="sm" disabled={!nativeAvailable()} onPress={() => void importData()}>
        Import practice data…
      </Button>
      {message && (
        <p className="hint pl-small" role="status">
          {message}
        </p>
      )}
    </div>
  );
}

// ---- reference view ----------------------------------------------------------------------

function RenameControl({ summary }: { summary: ReferenceSummary }) {
  const store = usePracticeStore();
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null)
    return (
      <Button variant="ghost" size="sm" onPress={() => setDraft(summary.name)}>
        Rename
      </Button>
    );
  const save = () => {
    const v = draft.trim();
    if (v && v !== summary.name) void store.rename(summary.id, v);
    setDraft(null);
  };
  return (
    <form
      className="pl-rename"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <input className="pl-input" aria-label="Reference name" value={draft} maxLength={200} autoFocus onChange={(e) => setDraft(e.currentTarget.value)} />
      <Button variant="solid" size="sm" onPress={save}>
        Save
      </Button>
      <Button variant="ghost" size="sm" onPress={() => setDraft(null)}>
        Cancel
      </Button>
    </form>
  );
}

function ToleranceToggles({ value, onChange, disabled }: { value: { transposition: boolean; tempoTolerant: boolean; octaveInvariant: boolean }; onChange: (patch: Partial<typeof value>) => void; disabled?: boolean }) {
  return (
    <div className="pl-toggles" role="group" aria-label="Compare options">
      <Button variant="toggle" size="sm" pressed={value.transposition} disabled={disabled} onPress={() => onChange({ transposition: !value.transposition })}>
        Ignore key
      </Button>
      <Button variant="toggle" size="sm" pressed={value.tempoTolerant} disabled={disabled} onPress={() => onChange({ tempoTolerant: !value.tempoTolerant })}>
        Ignore tempo
      </Button>
      <Button variant="toggle" size="sm" pressed={value.octaveInvariant} disabled={disabled} onPress={() => onChange({ octaveInvariant: !value.octaveInvariant })}>
        Ignore octave
      </Button>
    </div>
  );
}

function History({ detail }: { detail: ReferenceDetail }) {
  const store = usePracticeStore();
  const attempts = detail.attempts;
  return (
    <Widget id="history" label="Attempt history">
      <h2 className="card-title">History</h2>
      <TrendLine trend={detail.summary.trend} />
      <Sparkline attempts={attempts} />
      {attempts.length === 0 ? (
        <p className="hint">No attempts yet.</p>
      ) : (
        <ul className="pl-list">
          {[...attempts].reverse().map((a) => (
            <li key={a.attemptId} className="pl-attempt">
              <button type="button" className="pl-ref" onClick={() => void store.openAttempt(a.attemptId)} aria-label={`Open attempt ${a.number}`}>
                <span className="pl-ref-name">Attempt {a.number}</span>
                <span className="pl-ref-meta">
                  {ago(a.recordedAtMs)} · {a.matched} matched{a.missed ? ` · ${a.missed} missed` : ""}
                  {a.medianAbsCents !== null ? ` · typical pitch error ${Math.round(a.medianAbsCents)}¢` : ""}
                </span>
                {a.scores.overall !== null && <ScoreBadge className="pl-ref-score" score={a.scores.overall} label="Overall" />}
              </button>
              <ConfirmButton size="sm" icon="trash" label="Delete" confirmLabel="Delete?" onConfirm={() => void store.deleteAttempt(a.attemptId)} />
            </li>
          ))}
        </ul>
      )}
    </Widget>
  );
}

function ReferenceView() {
  const store = usePracticeStore();
  const ensureInput = useEnsureVoiceInput();
  const detail = usePractice((s) => s.detail);
  const busy = usePractice((s) => s.busy);
  const phase = usePractice((s) => s.status?.phase ?? "idle");
  const scoring = usePractice((s) => s.config.scoring);
  const notationView = useAppSetting("notation.view");
  const [mode, setMode] = useState<Mode | null>(null);
  const [bars, setBars] = useState(2);
  if (!detail)
    return (
      <section className="card">
        <p className="hint">Loading…</p>
      </section>
    );
  const s = detail.summary;
  const effectiveMode: Mode = mode ?? (s.startAligned ? "click" : "free");
  const key = keyText(s);
  return (
    <>
      <Widget id="reference" label={`Reference ${s.name}`}>
        <div className="pl-head">
          <h3 className="card-title">Reference</h3>
          <span className="spacer" />
          <RenameControl summary={s} />
          <ConfirmButton size="sm" icon="trash" label="Delete" confirmLabel="Delete reference?" disabled={phase !== "idle"} onConfirm={() => void store.deleteReference(s.id)} />
        </div>
        <p className="hint">
          {s.take.notes} notes · {range(s)} · {(s.take.durationMs / 1000).toFixed(1)} s{s.bpm ? ` · ${Math.round(s.bpm)} BPM on the click` : " · free time"}
          {key ? ` · probably ${key}` : ""}
          {s.take.uncertainNotes > 0 ? ` · ${s.take.uncertainNotes} unclear note${s.take.uncertainNotes > 1 ? "s" : ""}` : ""}
        </p>
        <div className="pl-row">
          <PlayTakeButton take={detail.take} />
          <TransposeControl referenceId={s.id} notes={detail.take.notes.map((n) => n.note)} disabled={phase !== "idle"} />
        </div>
        <GlideUpdateControl referenceId={s.id} take={detail.take} disabled={phase !== "idle"} />
        {phase === "idle" && (
          <>
            <NotationViewPicker />
            {notationView !== "staff" && (
              <ReferenceCurve take={detail.take} label={`Pitch of ${s.name}: ${detail.take.notes.map((n) => noteLabel(n.note)).join(" ")}`} />
            )}
            {notationView !== "pianoRoll" && <TakeStaff take={detail.take} grid={detail.take.grid} label="Reference" />}
          </>
        )}
      </Widget>
      {phase === "idle" && (
        <Widget id="attempt" label="Attempt">
          <h2 className="card-title">Your turn</h2>
          <CaptureControls mode={effectiveMode} setMode={setMode} bars={bars} setBars={setBars} />
          <ToleranceToggles value={scoring} onChange={(patch) => void store.setScoring(patch)} />
          <Button
            variant="play"
            size="lg"
            icon="mic"
            instant
            disabled={busy}
            onPress={async () => {
              if (!(await ensureInput())) return;
              void store.startAttempt(effectiveMode === "click" ? { useTransport: true, bars: s.startAligned ? null : bars } : { useTransport: false });
            }}
          >
            Start attempt
          </Button>
          <p className="hint pl-small">
            {effectiveMode === "click"
              ? s.startAligned
                ? "Starts on the next bar and stops after the reference's length."
                : "Starts on the next bar; press Stop when done."
              : "Starts now; press Stop when you've finished."}
          </p>
        </Widget>
      )}
      <History detail={detail} />
    </>
  );
}

// ---- result view -------------------------------------------------------------------------

const TONE_LABEL: Record<Tone, string> = { good: "Strength", info: "Note", work: "Work on" };

function NoteTable({ result, detail }: { result: AttemptRecord; detail: ReferenceDetail }) {
  // With "Ignore octave", show the expected note in the octave you sang.
  const octaveShift = displayOctaveShift(result.report);
  const grid = result.report.timing.basis === "grid";
  return (
    <div className="pl-table-wrap">
      <table className="pl-table">
        <caption className="sr-only">Note by note</caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Expected</th>
            <th scope="col">Sung</th>
            <th scope="col">Pitch</th>
            <th scope="col">Timing</th>
            {grid && <th scope="col">Click</th>}
            <th scope="col">Length</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {result.report.notes.map((r, i) => {
            const uncertain = r.uncertain !== null;
            return (
              <tr key={i} data-status={r.status} data-verdict={r.verdict}>
                <td>{r.referenceIndex !== null ? r.referenceIndex + 1 : "·"}</td>
                <td>{r.targetMidi !== null ? noteLabel(r.targetMidi + octaveShift) : "—"}</td>
                <td>{r.sungMidi !== null ? noteLabel(r.sungMidi) : "—"}</td>
                <td data-tone={centsTone(r.pitchErrorCents, uncertain, result.report.config)}>
                  {r.status !== "matched" ? "—" : uncertain ? "unclear" : fmtCents(r.pitchErrorCents ?? 0)}
                </td>
                <td data-tone={msTone(r.onsetErrorMs)}>{r.onsetErrorMs !== null ? fmtMs(r.onsetErrorMs) : "—"}</td>
                {grid && <td data-tone={msTone(r.gridErrorMs)}>{r.gridErrorMs !== null ? fmtMs(r.gridErrorMs) : "—"}</td>}
                <td>{r.durationRatio !== null ? `${Math.round(r.durationRatio * 100)}%` : "—"}</td>
                <td>{verdictLabel(r)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {detail.take.notes.length === 0 && <p className="hint">The reference has no notes.</p>}
    </div>
  );
}

/** Piano roll / staff / both (setting notation.view), shown above the result. */
function NotationViewPicker() {
  const def = settingById("notation.view");
  return def ? <SettingControl def={def} /> : null;
}

function TakeStaff({ take, grid, label, highlight = null }: { take: Take; grid: TakeGrid | null; label: string; highlight?: number | null }) {
  const subdivision = useAppSetting("notation.gridSubdivision");
  const staff = useMemo(() => takeToStaff(take, subdivision, grid), [take, subdivision, grid]);
  return (
    <div className="pl-staff">
      <h3 className="pl-staff-label">{label}</h3>
      <Staff notes={staff.notes} options={staff.options} label={`${label} in notation`} highlight={highlight} />
    </div>
  );
}

/**
 * The reference on a staff while you sing it, with the note to sing now in
 * the accent colour (the first note until you start). Re-engraves only when
 * that note changes, a few times a second at most.
 */
function LiveStaff({ take }: { take: Take }) {
  const store = usePracticeStore();
  const [current, setCurrent] = useState<number>(0);
  useFrame(() => {
    const i = store.live.progress?.expected?.referenceIndex ?? store.live.anchor?.referenceIndex ?? 0;
    if (i !== current) setCurrent(i);
  });
  const note = take.notes[current];
  return (
    <div className="pl-live-staff">
      <TakeStaff take={take} grid={take.grid} label="Sing" highlight={current} />
      {note && (
        <p className="hint" aria-live="polite">
          Now: <strong>{noteLabel(note.note)}</strong>
        </p>
      )}
    </div>
  );
}

function ResultView() {
  const store = usePracticeStore();
  const ensureInput = useEnsureVoiceInput();
  const result = usePractice((s) => s.result);
  const detail = usePractice((s) => s.detail);
  const trend = usePractice((s) => s.resultTrend);
  const busy = usePractice((s) => s.busy);
  const phase = usePractice((s) => s.status?.phase ?? "idle");
  const notationView = useAppSetting("notation.view");
  if (!result || !detail) return null;
  const rep = result.report;
  const name = namerFor(detail.take.notes);
  const phrases = rep.feedback.map((f) => phraseFeedback(f, name, { octaveInvariant: rep.config.octaveInvariant }));
  const work = phrases.filter((p) => p.tone === "work");
  const other = phrases.filter((p) => p.tone !== "work");
  const c = rep.counts;
  return (
    <>
      <Widget id="result" label={`Result of attempt ${result.number}`}>
        <div className="pl-head">
          <h3 className="card-title">{detail.summary.name}</h3>
          <span className="spacer" />
          <Button
            variant="play"
            icon="restart"
            instant
            disabled={busy || phase !== "idle"}
            onPress={async () => {
              if (await ensureInput()) void store.tryAgain();
            }}
          >
            Try again
          </Button>
        </div>
        <ScoreRow scores={rep.scores} grid={rep.timing.basis === "grid"} />
        <ScoringModelToggle result={result} />
        {rep.contour && <p className="hint">{contourSummary(rep.contour)}</p>}
        {rep.contour ? (
          // Curve mode: counts from the same regions as the curve table (the note model's
          // matching can disagree); the typical pitch error is in the summary above.
          <p className="hint">
            {contourCountsLine(rep.contour)}
            {rep.timing.medianAbsOnsetErrorMs !== null ? ` Typical timing error ${Math.round(rep.timing.medianAbsOnsetErrorMs)} ms.` : ""}
          </p>
        ) : (
          <p className="hint">
            {c.matched} of {c.referenceNotes} notes sung{c.missed ? `, ${c.missed} missed` : ""}
            {c.extra ? `, ${c.extra} extra` : ""}
            {c.uncertain ? `, ${c.uncertain} with unclear pitch (not scored)` : ""}.
            {rep.pitch.medianAbsErrorCents !== null ? ` Typical pitch error ${Math.round(rep.pitch.medianAbsErrorCents)}¢.` : ""}
            {rep.timing.medianAbsOnsetErrorMs !== null ? ` Typical timing error ${Math.round(rep.timing.medianAbsOnsetErrorMs)} ms.` : ""}
          </p>
        )}
        {trend && <TrendLine trend={trend} />}
      </Widget>

      <Widget id="feedback" label="Feedback">
        <h2 className="card-title">What to work on</h2>
        {work.length === 0 ? <p className="hint">Nothing stood out. Try it faster, or with the click.</p> : null}
        <ul className="pl-feedback">
          {[...work, ...other].map((p, i) => (
            <li key={`${p.code}-${i}`} data-tone={p.tone}>
              <span className="pl-fb-tag">{TONE_LABEL[p.tone]}</span>
              <strong>{p.title}.</strong> {p.detail}
            </li>
          ))}
        </ul>
        <ToleranceToggles value={rep.config} disabled={busy || !result.take} onChange={(patch) => void store.rescore(patch)} />
        {!result.take && <p className="hint pl-small">This attempt is too old to re-score with different options.</p>}
      </Widget>

      {rep.contour ? (
        <Widget id="pitch-curve">
          <h2 className="card-title">Pitch curve</h2>
          <ContourDetail result={result} detail={detail} />
          <ul className="pl-limits" aria-label="About these measurements">
            {rep.limitations.map((l, i) => (
              <li key={`${l.code}-${i}`}>{phraseLimitation(l)}</li>
            ))}
          </ul>
        </Widget>
      ) : (
      <Widget id="note-by-note">
        <h2 className="card-title">Note by note</h2>
        <NotationViewPicker />
        {notationView !== "staff" && <ResultRoll report={rep} reference={detail.take} />}
        {notationView !== "pianoRoll" && (
          <div className="pl-staves">
            {result.take && <TakeStaff take={result.take} grid={detail.take.grid} label="Your take" />}
            <TakeStaff take={detail.take} grid={detail.take.grid} label="Reference" />
          </div>
        )}
        <p className="legend">
          <span className="lg lg-target">Reference note</span>
          <span className="lg lg-good">{pitchLegend(rep.config).good}</span>
          <span className="lg lg-close">{pitchLegend(rep.config).close}</span>
          <span className="lg lg-off">{pitchLegend(rep.config).off}</span>
          <span className="lg lg-unclear">Pitch unclear</span>
        </p>
        <NoteTable result={result} detail={detail} />
        <ul className="pl-limits" aria-label="About these measurements">
          {rep.limitations.map((l, i) => (
            <li key={`${l.code}-${i}`}>{phraseLimitation(l)}</li>
          ))}
        </ul>
      </Widget>
      )}
    </>
  );
}

// ---- nav sync ------------------------------------------------------------------------------

/** Make the store show what a nav key asks for ("lib", "ref:<id>", "res:<id>:<attemptId>"). */
async function applySingKey(store: PracticeStore, key: string): Promise<void> {
  const s = store.getSnapshot();
  if (key === "lib") {
    store.showLibrary();
    return;
  }
  const [kind, referenceId, attemptId] = key.split(":");
  if (s.selectedId !== referenceId) await store.select(referenceId);
  if (kind === "ref") {
    if (store.getSnapshot().view !== "reference") store.showReference();
    return;
  }
  const now = store.getSnapshot();
  if (now.result?.id !== attemptId || now.view !== "result") await store.openAttempt(attemptId);
}

/**
 * Keep the nav stack and the practice store's view in step (./singNav.ts).
 * A nav change (Back, breadcrumb, card, deep link) drives the store; a store
 * change (take finished, reference opened or deleted) rewrites the stack.
 */
function useSingNavSync() {
  const nav = useNavStore();
  const store = usePracticeStore();
  const { page } = useNavPage("practice");
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const storeKey = storeSingKey(snapshot);
  const navKey = navSingKey(page);
  const last = useRef<{ store: string; nav: string | null } | null>(null);
  const applying = useRef(false);
  useEffect(() => {
    const followStore = () => nav.replace("practice", singStack(nav.getSnapshot().stacks.practice, store.getSnapshot()));
    const prev = last.current;
    last.current = { store: storeKey, nav: navKey };
    if (applying.current || navKey === null) return;
    if (storeKey === navKey) {
      // Same view: settle titles and the chain's shape (e.g. a deep link's params).
      followStore();
      return;
    }
    if (!prev || prev.nav !== navKey) {
      applying.current = true;
      void applySingKey(store, navKey).finally(() => {
        applying.current = false;
        followStore();
      });
    } else if (prev.store !== storeKey) {
      followStore();
    }
  });
}

// ---- root --------------------------------------------------------------------------------

/** Sing it back's page key (listed first in the ? sheet and the Esc dashboard): Enter presses the view's main button. */
function useSingKeys(view: "library" | "reference" | "result") {
  const action = view === "library" ? "Record reference" : view === "reference" ? "Start attempt" : "Try again";
  usePageShortcuts("Sing it back", [{ keys: ["Enter"], label: `${action} (when no button has focus)` }]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest("button, a, [role=button], .popover")) return;
      const button = [...document.querySelectorAll<HTMLButtonElement>(".pl button")].find((b) => b.textContent?.trim() === action && !b.disabled);
      if (!button) return;
      e.preventDefault();
      button.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [action]);
}

export function PracticePanel() {
  useSingNavSync();
  const title = useNavPage("practice").page?.title ?? "Sing it back";
  const selectedId = usePractice((s) => s.selectedId);
  const storeView = usePractice((s) => s.view);
  const view = selectedId ? storeView : "library";
  const unsupported = usePractice((s) => s.unsupported);
  const detail = usePractice((s) => s.detail);
  const message = usePractice((s) => (s.status?.phase === "idle" ? s.status.message : null));
  useSingKeys(view === "result" ? "result" : view === "reference" ? "reference" : "library");
  if (unsupported)
    return (
      <section className="card">
        <h2 className="card-title">Practice Lab</h2>
        <p className="hint">This engine build has no Practice Lab commands yet. Update the app to record references and attempts.</p>
      </section>
    );
  return (
    <div className="pl">
      <PageHeader
        eyebrow="Practice"
        title={title}
        trailing={
          <div className="pl-row">
            <PageSettingsButton />
            <PageMenu />
          </div>
        }
      />
      <InputGate needs={{ mic: true }} purpose={view === "library" ? "record a reference" : "sing it back"} action={view === "library" ? "Record reference" : view === "result" ? "Try again" : "Start attempt"} />
      <TakeBanner reference={detail} />
      <DifficultyControl />
      {message && (
        <p className="hint pl-message" role="status">
          Last take: {message}.
        </p>
      )}
      {view === "result" ? <ResultView /> : view === "reference" ? <ReferenceView /> : <Library />}
    </div>
  );
}
