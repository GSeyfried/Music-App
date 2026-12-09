// Practice › Scales: pick a key and scale (or one from the Library), hear it,
// and add it to your references to sing back. Nav params: { scaleId? }, a
// library scale id "scale:<tonic>:<scaleKind>" (src/library/scales.ts).

import { renderChord } from "../library/chords";
import { pitchNameId, scaleTonicName } from "../music/spelling";
import { CURRICULUM_QUALITIES } from "../theory/chordCurriculum";
import { arpeggioNotes, arpeggioReference } from "./arpeggio";
import { useVoiceRange } from "./voiceRange";
import { useEffect, useRef, useState } from "react";
import { Button, Segmented } from "../components/ui/controls";
import { Field, PageHeader, Select } from "../components/ui/primitives";
import { InputStrip } from "../components/InputGate";
import { useEngineState, useLive } from "../engine/EngineContext";
import { evenNotes } from "../audio/instruments";
import { usePreviewToggle } from "../audio/usePreviewToggle";
import { noteLabel } from "../lib/tuner";
import { setText, useFrame } from "../lib/useFrame";
import { parseLibraryId } from "../library/catalog";
import { SCALE_ITEMS, scaleId } from "../library/scales";
import { useNavPage, useNavStore } from "../nav/NavContext";
import { getAppSetting, resolveAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { PageMenu, PageSettingsButton, Widget } from "../widgets/WidgetPage";
import { GLIDE_SETTINGS, WAIT_SETTINGS } from "../widgets/pageWidgets";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { isTypingTarget } from "../lib/shortcuts";
import type { AppSettingId } from "../settings/registry";
import { ToolOptions } from "../components/ui/ToolOptions";
import { ScaleWait } from "./ScaleWait";
import { usePractice, usePracticeStore } from "./PracticeContext";
import { SCALE_KINDS, SCALE_LABELS, TONIC_NAMES, scaleDefaults, scaleName, scaleNotes, scaleReference, tonicAndOctave } from "./scales";
import { HOLD_IDLE, stepHold, type HoldState } from "../session/hold";
import type { ScaleKind } from "./types";
import { useEnsureVoiceInput } from "./useEnsureVoiceInput";
import { octaveForRange } from "./voiceRange";

/** Octaves offered for scales (C2..C5 starting notes). */
const SCALE_OCTAVES = [2, 3, 4, 5];

/** The tonic and kind a library scale id names, or null. */
export function scaleFromLibraryId(id: unknown): { tonic: number; kind: ScaleKind } | null {
  if (typeof id !== "string") return null;
  const parsed = parseLibraryId(id);
  if (!parsed || parsed.kind !== "scale" || !(SCALE_KINDS as string[]).includes(parsed.scale)) return null;
  return { tonic: parsed.tonic, kind: parsed.scale as ScaleKind };
}

/** Listens for one steady sung note and reports it (scale "Start from my note"). */
function StartFromMyNote({ onFound }: { onFound: (midi: number) => void }) {
  const live = useLive();
  const capturing = useEngineState((s) => s.status.capturing);
  const ensureInput = useEnsureVoiceInput();
  const [listening, setListening] = useState(false);
  const [needsInput, setNeedsInput] = useState(false);
  const state = useRef<HoldState>(HOLD_IDLE);
  const status = useRef<HTMLSpanElement>(null);
  useFrame((now) => {
    if (!listening) return;
    const p = live.lastPitch && now - live.pitchAt <= getAppSetting("pitch.staleMs") ? live.lastPitch : null;
    state.current = stepHold(state.current, p, now, {
      minClarity: resolveAppSetting("practice.startNote.minClarity"),
      maxDriftCents: null,
      toleranceCents: resolveAppSetting("practice.startNote.centerToleranceCents"),
      holdMs: resolveAppSetting("practice.startNote.holdMs"),
    });
    const s = state.current;
    if (s.status === "held" && s.note !== null) {
      setListening(false);
      onFound(s.note);
      return;
    }
    setText(status.current, s.note === null ? "Sing and hold any comfortable note…" : `${noteLabel(s.note)} · hold it (${Math.round(s.progress * 100)}%)`);
  });
  const toggle = async () => {
    state.current = HOLD_IDLE;
    if (listening) {
      setListening(false);
      return;
    }
    const ok = await ensureInput();
    setNeedsInput(!ok);
    if (ok) setListening(true);
  };
  return (
    <>
      <div className="pl-startnote">
        <Button variant={listening ? "outline" : "ghost"} size="sm" icon="mic" onPress={() => void toggle()}>
          {listening ? "Cancel" : "Start from my note"}
        </Button>
        {listening && <span className="hint pl-small" ref={status} role="status" />}
      </div>
      {needsInput && !capturing && <InputStrip purpose="sing your starting note" action="Start from my note" />}
    </>
  );
}

function ScaleExerciseCard({ onAdded }: { onAdded: (referenceId: string, name: string) => void }) {
  const store = usePracticeStore();
  const busy = usePractice((s) => s.busy);
  const phase = usePractice((s) => s.status?.phase ?? "idle");
  const transport = useEngineState((s) => s.looper?.transport);
  const { page } = useNavPage("practice");
  const [tonic, setTonic] = useState(0);
  const [kind, setKind] = useState<ScaleKind>("major");
  // Re-read on change so the summary below follows the advanced pop-up.
  const octave = useAppSetting("practice.scale.octave");
  const direction = useAppSetting("practice.scale.direction");
  const noteBeats = useAppSetting("practice.scale.noteBeats");
  const fallbackBpm = useAppSetting("practice.scale.defaultBpm");
  const bpm = transport ? Math.round(transport.bpm) : fallbackBpm;
  const count = scaleNotes(tonic, kind, octave, direction).length;
  const rangeLow = useAppSetting("voice.rangeLowMidi");
  const rangeHigh = useAppSetting("voice.rangeHighMidi");
  const followRange = useAppSetting("practice.scale.followRange");
  const pace = useAppSetting("practice.scale.pace");
  const glideCurve = useAppSetting("practice.scale.glideCurve");
  const glideLengthMode = useAppSetting("practice.scale.glideLengthMode");
  // This card's settings popover: the scale's shape, then its glide (only the settings that apply).
  const glideIds = GLIDE_SETTINGS.filter(
    (id) =>
      id === "practice.scale.glideCurve" ||
      (glideCurve !== "step" &&
        (id === "practice.scale.glideLengthMode" ||
          id === "practice.scale.glidePlacement" ||
          (id === "practice.scale.glideMs" && glideLengthMode === "ms") ||
          (id === "practice.scale.glideFraction" && glideLengthMode !== "ms") ||
          (id === "practice.scale.glideRadius" && glideCurve === "radius"))),
  );
  const cardSettings: AppSettingId[] = ["practice.scale.direction", "practice.scale.noteBeats", "practice.scale.followRange", ...glideIds];
  const [waiting, setWaiting] = useState(false);
  const fitOctave = (t: number, k: ScaleKind = kind) => {
    const notes = scaleNotes(t, k, 4, "up");
    setAppSetting("practice.scale.octave", octaveForRange(t, Math.max(...notes) - Math.min(...notes), rangeLow, rangeHigh));
  };
  const choose = (t: number, k: ScaleKind = kind) => {
    setTonic(t);
    setKind(k);
    if (followRange) fitOctave(t, k);
  };
  // A deep link (Library › Use it in Scales) picks its scale.
  const linked = page?.id === "scales" ? page.params?.scaleId : undefined;
  useEffect(() => {
    const s = scaleFromLibraryId(linked);
    if (s) choose(s.tonic, s.kind);
    // Only when the link changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked]);
  const { playing, toggle: play } = usePreviewToggle(
    () => evenNotes(scaleNotes(tonic, kind, octave, direction), bpm, noteBeats, getAppSetting("practice.scale.noteGate")),
    () => getAppSetting("practice.scale.instrument"),
  );
  const add = async () => {
    const d = scaleDefaults();
    const reference = scaleReference({
      ...d,
      tonic,
      kind,
      bpm,
      beatsPerBar: transport?.timeSignature.numerator ?? 4,
      beatUnit: transport?.timeSignature.denominator ?? 4,
    });
    await store.addReference(reference);
    if (store.getSnapshot().selectedId === reference.id) onAdded(reference.id, reference.name);
  };
  const current = scaleId(tonic, kind);
  const inLibrary = SCALE_ITEMS.some((item) => item.id === current);
  return (
    <>
    <Widget id="scale" className="pl-scale" settings={cardSettings}>
      <div className="pl-head">
        <h2 className="card-title">Scale exercise</h2>
        <span className="spacer" />
      </div>
      <p className="hint">Pick a key and scale. It's added to your references, ready to sing.</p>
      <Field label="Pick from Library" className="pl-field">
        <Select
          className="pl-input"
          value={inLibrary ? current : ""}
          onChange={(id) => {
            const s = scaleFromLibraryId(id);
            if (s) choose(s.tonic, s.kind);
          }}
        >
          {!inLibrary && <option value="">{scaleName(tonic, kind).replace(/ scale$/, "")} (your choice)</option>}
          {SCALE_ITEMS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title}
            </option>
          ))}
        </Select>
      </Field>
      <div className="pl-scale-tonic">
        <Segmented<number> label="Key" value={tonic} options={TONIC_NAMES.map((n, i) => ({ value: i, label: n }))} onChange={(t) => choose(t)} />
      </div>
      <div className="pl-scale-octave">
        <Segmented<number>
          label="Octave"
          help="Which octave the scale starts in. Or sing a note and the scale starts there."
          value={octave}
          options={SCALE_OCTAVES.map((o) => ({ value: o, label: noteLabel(12 * (o + 1) + tonic) }))}
          onChange={(o) => setAppSetting("practice.scale.octave", o)}
        />
        <Button variant="ghost" size="sm" onPress={() => fitOctave(tonic)}>
          Fit my range
        </Button>
        <StartFromMyNote
          onFound={(midi) => {
            const t = tonicAndOctave(midi);
            setTonic(t.tonic);
            setAppSetting("practice.scale.octave", t.octave);
          }}
        />
      </div>
      <Field label="Scale" className="pl-field">
        <Select<ScaleKind> className="pl-input" value={kind} onChange={(k) => setKind(k)} options={SCALE_KINDS.map((k) => ({ value: k, label: SCALE_LABELS[k] }))} />
      </Field>
      <p className="hint pl-small">
        {count} notes from {noteLabel(scaleNotes(tonic, kind, octave, "up")[0])}, {direction === "up" ? "up" : "up and down"},{" "}
        {noteBeats === 1 ? "one beat" : `${noteBeats} beats`} each at {bpm} BPM.
      </p>
      <ToolOptions label="Pace" ids={["practice.scale.pace", pace === "wait" && "practice.scale.waitHoldMs", pace === "wait" && "practice.scale.waitAnyOctave"]} />
      <p className="hint pl-small">
        Glide: {glideCurve === "step" ? "none (steps)" : ({ linear: "straight", ease: "smooth", radius: "rounded" } as Record<string, string>)[glideCurve] ?? glideCurve}. Change it, the direction and note length in this card's settings (right-click, or ⋯).
      </p>
      <div className="pl-row">
        <Button variant="outline" icon={playing ? "stop" : "play"} onPress={() => play()}>
          {playing ? "Stop" : "Play scale"}
        </Button>
        {pace === "wait" ? (
          <Button variant="solid" icon="mic" disabled={waiting} onPress={() => setWaiting(true)}>
            Sing {scaleName(tonic, kind)}
          </Button>
        ) : (
          <Button variant="solid" icon="plus" disabled={busy || phase !== "idle"} onPress={() => void add()}>
            Add {scaleName(tonic, kind)}
          </Button>
        )}
      </div>
    </Widget>
    {pace === "wait" && waiting && (
      <Widget id="wait" settings={[...WAIT_SETTINGS, ...glideIds]}>
        <h2 className="card-title">Wait mode · {scaleName(tonic, kind)}</h2>
        <ScaleWait notes={scaleNotes(tonic, kind, octave, direction)} onClose={() => setWaiting(false)} />
      </Widget>
    )}
    </>
  );
}

/** Chord arpeggios to sing (shares the arpeggio builder with Theory › Chords). */
function ArpeggioExerciseCard({ onAdded }: { onAdded: (referenceId: string, name: string) => void }) {
  const store = usePracticeStore();
  const busy = usePractice((s) => s.busy);
  const phase = usePractice((s) => s.status?.phase ?? "idle");
  const range = useVoiceRange();
  const [rootPc, setRootPc] = useState(0);
  const [definitionId, setDefinitionId] = useState("major");
  const root = pitchNameId(scaleTonicName(rootPc, /minor|dim|half/.test(definitionId) ? "minor" : "major"));
  const chord = renderChord({ root, definitionId, inversion: 0 }, 4);
  const notes = chord ? arpeggioNotes(chord, range) : [];
  const { playing, toggle: play } = usePreviewToggle(
    () => evenNotes(notes, getAppSetting("practice.scale.defaultBpm"), getAppSetting("practice.scale.noteBeats"), getAppSetting("practice.scale.noteGate")),
    () => getAppSetting("practice.scale.instrument"),
  );
  const add = async () => {
    if (!chord) return;
    const reference = arpeggioReference(chord, range);
    await store.addReference(reference);
    if (store.getSnapshot().selectedId === reference.id) onAdded(reference.id, reference.name);
  };
  return (
    <Widget id="arpeggio" className="pl-scale">
      <div className="pl-head">
        <h2 className="card-title">Arpeggio exercise</h2>
        <span className="spacer" />
      </div>
      <p className="hint">Pick a chord. Its arpeggio goes up to the octave and back, fitted to your voice range.</p>
      <div className="pl-scale-tonic">
        <Segmented<number> label="Root" value={rootPc} options={TONIC_NAMES.map((n, i) => ({ value: i, label: n }))} onChange={setRootPc} />
      </div>
      <Field label="Chord" className="pl-field">
        <Select className="pl-input" value={definitionId} onChange={setDefinitionId} options={CURRICULUM_QUALITIES.map((d) => ({ value: d.id, label: d.name }))} />
      </Field>
      <p className="hint pl-small">{chord ? `${chord.name}: ${notes.map((m) => noteLabel(m)).join(" ")}` : ""}</p>
      <div className="pl-row">
        <Button variant="outline" icon={playing ? "stop" : "play"} onPress={() => play()}>{playing ? "Stop" : "Play arpeggio"}</Button>
        <Button variant="solid" icon="plus" disabled={!chord || busy || phase !== "idle"} onPress={() => void add()}>
          Add {chord ? `${chord.symbol} arpeggio` : "arpeggio"}
        </Button>
      </div>
    </Widget>
  );
}

/** Page keys: Enter sings (Wait) or adds (Tempo) the chosen scale; H hears it. */
function useScaleKeys() {
  usePageShortcuts("Scales & arpeggios", [
    { keys: ["Enter"], label: "Sing (Wait) or add (Tempo) the chosen scale, when no button has focus" },
    { keys: ["H"], label: "Hear the scale (Play scale / Stop)" },
  ]);
  useEffect(() => {
    const press = (match: (text: string) => boolean) => {
      const b = [...document.querySelectorAll<HTMLButtonElement>(".pl-scale[data-widget='scale'] button")].find((x) => match(x.textContent?.trim() ?? "") && !x.disabled);
      b?.click();
      return !!b;
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest(".popover")) return;
      if (e.key === "Enter" && !t?.closest("button, a, [role=button]")) {
        if (press((x) => /^(Sing|Add) /.test(x))) e.preventDefault();
      } else if (e.key.toLowerCase() === "h" && !e.shiftKey) {
        if (press((x) => x === "Play scale" || x === "Stop")) e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export function ScalesPage() {
  const nav = useNavStore();
  useScaleKeys();
  const onAdded = (referenceId: string, name: string) => nav.push("practice", { id: "sing-reference", title: name, params: { referenceId } });
  return (
    <>
      <PageHeader
        eyebrow="Practice"
        title="Scales & arpeggios"
        trailing={
          <div className="pl-row">
            <PageSettingsButton />
            <PageMenu />
          </div>
        }
      />
      <ScaleExerciseCard onAdded={onAdded} />
      <ArpeggioExerciseCard onAdded={onAdded} />
    </>
  );
}
