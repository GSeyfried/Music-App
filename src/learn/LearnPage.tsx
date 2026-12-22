// Play along: Falling notes ("Learn a song"): pick a song from the library,
// select measures or a section, listen, then practise one hand or both in
// Wait for me or Play along, with the tempo ladder and per-section progress.
// The controller is learnStore.ts; drawing reuses FallingNotes and the one
// DigitalKeyboard (aligned key for key). Docs: docs/projects/learn-songs/.

import { createPortal } from "react-dom";
import { ContextMenu, type MenuItem } from "../components/ui/ContextMenu";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { useEngineClient, useEngineState } from "../engine/EngineContext";
import { useNavPage } from "../nav/NavContext";
import { Button, Segmented } from "../components/ui/controls";
import { ToolOptions } from "../components/ui/ToolOptions";
import { DigitalKeyboard, type DigitalKeyState } from "../instruments-ui/DigitalKeyboard";
import { FallingNotes, type ChordLabel, type FallingNote, type GridLine } from "../instruments-ui/FallingNotes";
import { useMidiEvents } from "../instruments-ui/heldNotes";
import { pageKeyBlocked } from "../lib/shortcuts";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { nativeAvailable, engine, setWindowFullscreen } from "../engine/bridge";
import type { MidiOutPort } from "../engine/protocol";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { pitchLabel } from "../score/text";
import { LearnStore, type LearnMode, type LearnSnapshot } from "./learnStore";
import { keyInfo } from "./harmony";
import { chordInfo, numeralRole } from "./chordInfo";
import type { Diagnosis } from "./diagnosis";
import { mergeWithNext, progressKey, rangeName, renameSection, sectionAt, selectionTimes, splitSection, troubleMeasures, type HandsChoice, trimOrExtend, unchainLast, extendBy, shiftForward } from "./sections";
import { ScoreView } from "../score/ScoreView";
import { cursorAt, type SongScore } from "./songScore";
import "./learn.css";

const MODES: { value: LearnMode; label: string }[] = [
  { value: "listen", label: "Listen" },
  { value: "wait", label: "Wait for me" },
  { value: "play", label: "Play along" },
];
const HANDS: { value: HandsChoice; label: string }[] = [
  { value: "left", label: "Left" },
  { value: "both", label: "Both" },
  { value: "right", label: "Right" },
];

const stores = new WeakMap<object, LearnStore>();

export function useLearn<T>(store: LearnStore, pick: (s: LearnSnapshot) => T): T {
  return useSyncExternalStore(store.subscribe, () => pick(store.getSnapshot()));
}

export function useLearnController(shortcutName: string) {
  const client = useEngineClient();
  const store = useMemo(() => {
    let s = stores.get(client);
    if (!s) stores.set(client, (s = new LearnStore(client)));
    return s;
  }, [client]);
  useEffect(() => store.start(), [store]);
  const right = useAppSetting("score.falling.rightHandColor");
  const left = useAppSetting("score.falling.leftHandColor");
  store.colors = { ...store.colors, right, left };
  useMidiEvents((ev) => store.midi(ev));
  const playing = useLearn(store, (s) => s.playing);
  const keys = useAppSetting("learn.keyboard");
  const fitMode = useAppSetting("learn.outOfRange");
  const chunk = useAppSetting("learn.chunkMeasures");
  const sectionMode = useAppSetting("learn.sectionMode");
  const motifMax = useAppSetting("learn.motif.maxMeasures");
  const motifMin = useAppSetting("learn.motif.minMeasures");
  const motifPrefer = useAppSetting("learn.motif.preferMeasures");
  useEffect(() => store.refit(), [store, keys, fitMode]);
  useEffect(() => {
    if (!store.getSnapshot().prefs.sections) store.resetSections();
  }, [store, chunk, sectionMode, motifMax, motifMin, motifPrefer]);
  // Space = play / pause here (Shift+Space restarts the selection), ahead of the app-wide
  // looper Space (learn.spaceKey). Steps aside in text fields and open menus.
  const spaceKey = useAppSetting("learn.spaceKey");
  useEffect(() => {
    if (!spaceKey) return;
    const isSpace = (e: KeyboardEvent) => e.code === "Space" || e.key === " ";
    const busy = (e: KeyboardEvent) => pageKeyBlocked(e) || !!(e.target as Element | null)?.closest?.('[role="menu"], [role="dialog"], select');
    const onDown = (e: KeyboardEvent) => {
      if (!isSpace(e) || busy(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.shiftKey) store.restart();
      else store.togglePlay();
    };
    const onUp = (e: KeyboardEvent) => {
      if (!isSpace(e) || busy(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onDown, true);
    window.addEventListener("keyup", onUp, true);
    return () => {
      window.removeEventListener("keydown", onDown, true);
      window.removeEventListener("keyup", onUp, true);
    };
  }, [store, spaceKey]);
  // K = play / pause, [ ] = previous / next section, J = restart (page keys).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pageKeyBlocked(e)) return;
      const k = e.key.toLowerCase();
      if (k === "k") store.togglePlay();
      else if (e.key === "[") store.stepSection(-1);
      else if (e.key === "]") store.stepSection(1);
      else if (k === "j") store.restart();
      else if ((e.key === "-" || e.key === "_") && !e.metaKey && !e.ctrlKey) store.setTempo(store.getSnapshot().tempo - 5);
      else if ((e.key === "=" || e.key === "+") && !e.metaKey && !e.ctrlKey) store.setTempo(store.getSnapshot().tempo + 5);
      else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        // ⌘ = previous / next step; ⇧ = start / last measure; ⌥ = measure start / next measure.
        const dir = e.key === "ArrowRight" ? 1 : -1;
        const song = store.getSnapshot().song;
        if (e.metaKey || e.ctrlKey) {
          if (!store.stepHandler) return;
          store.stepHandler(dir);
        } else if (e.shiftKey && song) {
          const { start } = selectionTimes(song, store.getSnapshot().selection);
          const last = song.measures[store.getSnapshot().selection.last] ?? song.measures[song.measures.length - 1];
          store.skipTo(dir < 0 ? start : last.start);
        } else if (e.altKey) store.skipMeasure(dir);
        else return;
      } else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [store]);
  usePageShortcuts(shortcutName, [
    ...(spaceKey ? [{ keys: ["Space"], label: playing ? "Pause" : "Play" }, { keys: ["Shift", "Space"], label: "Restart the selection" }] : []),
    { keys: ["K"], label: playing ? "Pause" : "Play" },
    { keys: ["J"], label: "Restart the selection" },
    { keys: ["⌘", "←"], label: "Previous step (lessons, exercises)" },
    { keys: ["⌘", "→"], label: "Next step" },
    { keys: ["⇧", "←"], label: "Back to the start" },
    { keys: ["⇧", "→"], label: "To the last measure" },
    { keys: ["⌥", "←"], label: "Start of the measure (again: previous measure)" },
    { keys: ["⌥", "→"], label: "Next measure" },
    { keys: ["−"], label: "Slower (5%)" },
    { keys: ["="], label: "Faster (5%)" },
    { keys: ["["], label: "Previous section" },
    { keys: ["]"], label: "Next section" },
  ]);
  return store;
}

export function LearnPage() {
  const store = useLearnController("Falling notes");
  // Opened from the Library ("Use it in › Play along: Falling notes"): load that song.
  const { page } = useNavPage("practice");
  const wanted = typeof page?.params?.workId === "string" ? page.params.workId : null;
  useEffect(() => {
    const current = store.getSnapshot().workId;
    if (wanted && current !== wanted) void store.open(wanted);
    else if (!wanted && current?.startsWith("exercise:")) {
      const last = getAppSetting("learn.lastWorkId");
      if (last) void store.open(last);
      else store.clearGenerated();
    }
  }, [store, wanted]);
  return <LearnSurface store={store} header={<LibraryPicker store={store} />} />;
}

/** `ownsHands`: the page header has its own Hands control, so the toolbar's is hidden. */
/**
 * `fullscreenInfo`: a collapsible "Learn" panel shown on the stage in full screen (what the
 * exercise is and what to do), alongside what you are playing right now.
 */
export type StageDisplay = "falling" | "score" | "both";

export interface StageView {
  score: SongScore | null;
  display: StageDisplay;
  onDisplay: (d: StageDisplay | "auto") => void;
  /** True when the display follows the exercise's own default. */
  auto: boolean;
}

export function LearnSurface({
  store,
  header,
  ownsHands = false,
  fullscreenInfo,
  controlsExtra,
  fullscreenNav,
  view,
  fullscreenHeader,
  coach,
  onStep,
}: {
  store: LearnStore;
  header: ReactNode;
  ownsHands?: boolean;
  fullscreenInfo?: ReactNode;
  /** Extra controls at the end of the bottom bar (in and out of full screen). */
  controlsExtra?: ReactNode;
  /** A navigator opened from the full-screen right-click menu ("Lessons…") as a modal. */
  fullscreenNav?: { label: string; render: (close: () => void) => ReactNode };
  /** Sheet music of the song, and how the stage shows it (falling notes, score, or both). */
  view?: StageView;
  /** Left side of the thin full-screen header (title, key, page controls). */
  fullscreenHeader?: ReactNode;
  /** A teaching card over the stage (guided lessons), in and out of full screen. */
  coach?: ReactNode;
  /** ⌘← / ⌘→: the page's previous / next step (lesson step, exercise…). */
  onStep?: (dir: 1 | -1) => void;
}) {
  useEffect(() => {
    store.stepHandler = onStep ?? null;
    return () => {
      if (store.stepHandler === onStep) store.stepHandler = null;
    };
  }, [store, onStep]);
  const sidebar = useAppSetting("learn.sidebar");
  const [full, setFull] = useFullscreen();
  const surface = (
    <div className="learn" data-sidebar={sidebar} data-full={full || undefined}>
      {full && <FullscreenHeader store={store}>{fullscreenHeader}</FullscreenHeader>}
      {!full && <Toolbar store={store} leading={header} showHands={!ownsHands} onFullscreen={() => setFull(true)} />}
      {!full && <RangeNote store={store} />}
      {!full && <SectionBar store={store} />}
      <div className="learn-body">
        <Stage store={store} full={full} onToggleFull={() => setFull(!full)} info={fullscreenInfo} nav={fullscreenNav} view={view} coach={coach} />
        {sidebar && !full && <Sidebar store={store} />}
      </div>
      <Controls store={store} full={full} onExitFull={() => setFull(false)} extra={controlsExtra} />
    </div>
  );
  // Full screen renders over everything (app side panels included), not inside the page.
  return full ? createPortal(surface, document.body) : surface;
}

/**
 * Full-screen practice: the page covers the app window (stage, keyboard, controls only) and,
 * with learn.fullscreenWindow, the window goes macOS full screen. Esc leaves.
 */
function useFullscreen(): [boolean, (on: boolean) => void] {
  const [full, setFullState] = useState(false);
  const fillDisplay = useAppSetting("learn.fullscreenWindow");
  const set = (on: boolean) => {
    setFullState(on);
    if (fillDisplay) void setWindowFullscreen(on);
  };
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // An open navigator closes first (its own Esc handler).
      if (document.querySelector(".learn-nav-modal")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      set(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full, fillDisplay]);
  // Leaving the page leaves full screen.
  useEffect(() => () => void (fillDisplay && setWindowFullscreen(false)), [fillDisplay]);
  return [full, set];
}

// ---- toolbar -----------------------------------------------------------------------------

function LibraryPicker({ store }: { store: LearnStore }) {
  const works = useLearn(store, (s) => s.works);
  const workId = useLearn(store, (s) => s.workId);
  const loading = useLearn(store, (s) => s.loading);
  return <>
    <label className="learn-song">
      <span className="sr-only">Song</span>
      <select value={workId ?? ""} onChange={(e) => e.target.value && void store.open(e.target.value)} disabled={loading} aria-label="Song">
        <option value="">{works.length ? "Choose a song…" : "No songs in the Library yet"}</option>
        {works.map((w) => <option key={w.id} value={w.id}>{w.title}{w.composer ? ` — ${w.composer}` : ""}</option>)}
      </select>
    </label>
    <Button size="sm" variant="ghost" icon="refresh" title="Reload the song list" onPress={() => void store.loadWorks()} />
  </>;
}

function Toolbar({ store, leading, onFullscreen, showHands = true }: { store: LearnStore; leading: ReactNode; onFullscreen: () => void; showHands?: boolean }) {
  const mode = useLearn(store, (s) => s.mode);
  const hands = useLearn(store, (s) => s.hands);
  const tempoMax = useAppSetting("learn.tempoMax");
  const tempo = useLearn(store, (s) => s.tempo);
  const midiPorts = useEngineState((s) => s.midiPorts);
  const midiIn = midiPorts.filter((p) => p.open).map((p) => p.name);
  return (
    <div className="learn-toolbar">
      {leading}
      <Segmented label="Mode" value={mode} options={MODES} onChange={(m) => store.setMode(m)} />
      {showHands && <Segmented label="Hands" value={hands} options={HANDS} onChange={(h) => store.setHands(h)} />}
      <div className="learn-tempo" role="group" aria-label="Tempo">
        <Button size="sm" variant="ghost" icon="minus" title="Slower (5%)" onPress={() => store.setTempo(tempo - 5)} />
        <input
          type="range"
          min={20}
          max={tempoMax}
          step={5}
          value={tempo}
          aria-label="Tempo percent"
          title="Double-click for 100%"
          onChange={(e) => store.setTempo(Number(e.target.value))}
          onDoubleClick={() => store.setTempo(100)}
        />
        <Button size="sm" variant="ghost" icon="plus" title="Faster (5%)" onPress={() => store.setTempo(tempo + 5)} />
        <span className="learn-tempo-value" title="Double-click for 100%" onDoubleClick={() => store.setTempo(100)}>
          {tempo}%
        </span>
      </div>
      <span className="learn-midi" title={midiIn.length ? `MIDI in: ${midiIn.join(", ")}` : "No MIDI keyboard open"} data-on={midiIn.length > 0}>
        <span className="learn-dot" /> {midiIn.length ? midiIn[0] : "No MIDI in"}
      </span>
      <Button
        size="sm"
        variant="ghost"
        title="Full-screen practice (or double-click the notes; Esc leaves)"
        onPress={onFullscreen}
      >
        ⛶
      </Button>
    </div>
  );
}

function RangeNote({ store }: { store: LearnStore }) {
  const note = useLearn(store, (s) => s.rangeNote);
  const error = useLearn(store, (s) => s.error);
  if (error) return <div className="learn-banner is-error">{error}</div>;
  if (!note) return null;
  return (
    <div className="learn-banner" role="status">
      ⚠ {note}{" "}
      <select aria-label="Notes outside the keyboard" value={useAppSetting("learn.outOfRange")} onChange={(e) => setAppSetting("learn.outOfRange", e.target.value as "shift" | "fold" | "show")}>
        <option value="shift">Shift the song + fold the rest</option>
        <option value="fold">Fold only outside notes</option>
        <option value="show">Widen the keyboard</option>
      </select>
    </div>
  );
}

// ---- sections and measures -----------------------------------------------------------------

const SECTION_MODES: { value: "motifs" | "measures"; label: string }[] = [
  { value: "motifs", label: "Motifs" },
  { value: "measures", label: "Measures" },
];
const CHUNKS: { value: "2" | "4" | "8"; label: string }[] = [
  { value: "2", label: "2" },
  { value: "4", label: "4" },
  { value: "8", label: "8" },
];

/** Split by motif or by equal chunks of measures; switching rebuilds the sections. */
function SectionModeSwitch({ store }: { store: LearnStore }) {
  const mode = useAppSetting("learn.sectionMode");
  const chunk = useAppSetting("learn.chunkMeasures");
  return (
    <>
      <Segmented
        label="Split by"
        value={mode}
        options={SECTION_MODES}
        onChange={(m) => {
          setAppSetting("learn.sectionMode", m);
          store.resetSections();
        }}
      />
      {mode === "measures" && (
        <Segmented
          label="Measures per section"
          value={chunk}
          options={CHUNKS}
          onChange={(c) => {
            setAppSetting("learn.chunkMeasures", c);
            store.resetSections();
          }}
        />
      )}
    </>
  );
}

function SectionBar({ store }: { store: LearnStore }) {
  const song = useLearn(store, (s) => s.song);
  const sections = useLearn(store, (s) => s.sections);
  const sel = useLearn(store, (s) => s.selection);
  const current = useLearn(store, (s) => s.measure);
  const prefs = useLearn(store, (s) => s.prefs);
  const hands = useLearn(store, (s) => s.hands);
  const drag = useRef<number | null>(null);
  const [preview, setPreview] = useState<{ first: number; last: number } | null>(null);
  if (!song) return <div className="learn-sections is-empty">Pick a song to see its sections.</div>;
  const n = song.measures.length;
  const shown = preview ?? sel;
  const trouble = new Set(troubleMeasures(prefs.progress[progressKey(sel, hands)], 3));
  const onDown = (m: number, e: ReactPointerEvent) => {
    if (e.shiftKey) {
      store.setSelection(trimOrExtend(sel, m));
      return;
    }
    drag.current = m;
    setPreview({ first: m, last: m });
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: ReactPointerEvent) => {
    if (drag.current === null) return;
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-measure]");
    if (!el) return;
    const m = Number(el.dataset.measure);
    setPreview({ first: Math.min(drag.current, m), last: Math.max(drag.current, m) });
  };
  const onUp = () => {
    if (drag.current === null) return;
    const p = preview;
    drag.current = null;
    setPreview(null);
    if (p) store.setSelection(p);
  };
  const sec = sectionAt(sections, sel.first);
  return (
    <div className="learn-sections">
      <div className="learn-section-row">
        <Button size="sm" variant="ghost" icon="back" title="Previous section ([)" onPress={() => store.stepSection(-1)} />
        <div className="learn-chips" role="list">
          {sections.map((s) => {
            const p = prefs.progress[progressKey({ first: s.first, last: s.last }, hands)];
            const active = s.first === sel.first && s.last === sel.last;
            return (
              <button
                key={s.id}
                role="listitem"
                className="learn-chip"
                data-active={active}
                data-mastered={p?.mastered || undefined}
                title={`${rangeName(song, s.first, s.last)}${p ? ` · best ${p.bestTempo}% · ${p.reps} passes` : ""} — double-click to rename`}
                onClick={() => store.selectSection(s)}
                onDoubleClick={() => {
                  const name = window.prompt("Section name", s.name);
                  if (name) store.setSections(renameSection(sections, s.id, name));
                }}
              >
                {s.name}
                {p?.mastered ? " ✓" : p?.bestTempo ? ` · ${p.bestTempo}%` : ""}
              </button>
            );
          })}
        </div>
        <Button size="sm" variant="ghost" icon="forward" title="Next section (])" onPress={() => store.stepSection(1)} />
        <Button size="sm" variant="outline" icon="plus" title="Add the next section to the selection (chain sections together)" onPress={() => store.chainNext()}>
          Add next
        </Button>
        <Button
          size="sm"
          variant="outline"
          icon="minus"
          disabled={!unchainLast(sections, sel)}
          title="Remove the last section (or measure) from the selection. Shift-click a selected measure to unselect it and everything after it."
          onPress={() => {
            const next = unchainLast(sections, sel);
            if (next) store.setSelection(next);
          }}
        >
          Remove last
        </Button>
        <SectionModeSwitch store={store} />
        <details className="learn-section-menu">
          <summary className="btn btn-ghost btn-sm">Edit</summary>
          <div className="learn-menu">
            <Button size="sm" variant="ghost" disabled={!sec || sel.first === sec.first} onPress={() => sec && store.setSections(splitSection(sections, sec.id, sel.first, song))}>
              Split section at selection
            </Button>
            <Button size="sm" variant="ghost" disabled={!sec} onPress={() => sec && store.setSections(mergeWithNext(sections, sec.id))}>
              Merge with next section
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onPress={() => {
                const name = window.prompt("Name for the selected measures", rangeName(song, sel.first, sel.last));
                if (!name) return;
                const filtered = sections.filter((s) => s.last < sel.first || s.first > sel.last);
                const before = sections.filter((s) => s.first < sel.first && s.last >= sel.first).map((s) => ({ ...s, last: sel.first - 1 }));
                const after = sections.filter((s) => s.last > sel.last && s.first <= sel.last).map((s) => ({ ...s, first: sel.last + 1 }));
                store.setSections(
                  [...filtered, ...before, ...after, { id: `u${Date.now().toString(36)}`, name, first: sel.first, last: sel.last }].sort((a, b) => a.first - b.first),
                );
              }}
            >
              Make the selection a section…
            </Button>
            <Button size="sm" variant="ghost" onPress={() => store.resetSections()}>
              Reset sections
            </Button>
          </div>
        </details>
      </div>
      <div className="learn-measures" onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} role="group" aria-label="Measures: click or drag to select; shift-click to extend, or shift-click a selected measure to unselect it and the rest">
        {song.measures.map((m) => {
          const inSel = m.order >= shown.first && m.order <= shown.last;
          const start = sections.some((s) => s.first === m.order);
          return (
            <button
              key={m.order}
              data-measure={m.order}
              className="learn-measure"
              data-selected={inSel}
              data-current={m.order === current || undefined}
              data-section-start={start || undefined}
              data-trouble={trouble.has(m.order) || undefined}
              style={{ flexGrow: Math.max(0.5, m.end - m.start) }}
              title={`Measure ${m.label}${trouble.has(m.order) ? " (trouble spot)" : ""}`}
              onPointerDown={(e) => onDown(m.order, e)}
            >
              {n <= 48 || Number(m.label) % 4 === 1 ? m.label : ""}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---- the stage ---------------------------------------------------------------------------

function Stage({ store, onToggleFull, full, info, nav, view, coach }: { store: LearnStore; onToggleFull: () => void; full: boolean; info?: ReactNode; nav?: { label: string; render: (close: () => void) => ReactNode }; view?: StageView; coach?: ReactNode }) {
  const display: StageDisplay = view?.score ? view.display : "falling";
  // Sheet music alone is reading practice: the keyboard must not give the answer away.
  const reading = display === "score";
  const scoreKeys = useAppSetting("learn.scoreKeyboard");
  const [navOpen, setNavOpen] = useState(false);
  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      setNavOpen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [navOpen]);
  const dblFull = useAppSetting("learn.doubleClickFullscreen");
  const song = useLearn(store, (s) => s.song);
  const range = useLearn(store, (s) => s.range);
  const keyStates = useLearn(store, (s) => s.keyStates);
  const keyColors = useLearn(store, (s) => s.keyColors);
  const tempo = useLearn(store, (s) => s.tempo);
  const waiting = useLearn(store, (s) => s.waiting);
  const countingIn = useLearn(store, (s) => s.countingIn);
  const countBeat = useLearn(store, (s) => s.countBeat);
  const stage = useRef<HTMLDivElement>(null);
  const lookahead = useAppSetting("learn.lookaheadSeconds");
  const followsTempo = useAppSetting("learn.flowFollowsTempo");
  const names = useAppSetting("learn.noteNames");
  const lines = useAppSetting("learn.measureLines");
  const byHand = useAppSetting("score.falling.handColors");
  const right = useAppSetting("score.falling.rightHandColor");
  const left = useAppSetting("score.falling.leftHandColor");
  const mode = useLearn(store, (s) => s.mode);
  const hands = useLearn(store, (s) => s.hands);
  const otherHand = useAppSetting("learn.otherHandBars");
  // Practising one hand: the other hand's bars are hidden (or dimmed, learn.otherHandBars).
  const shownIdx = useMemo(() => {
    const all = song?.notes ?? [];
    if (mode === "listen" || hands === "both" || otherHand !== "hide") return null;
    return all.filter((n) => n.hand === hands).map((n) => n.index);
  }, [song, mode, hands, otherHand]);
  const barStyle = useMemo(() => (shownIdx ? (i: number) => store.barStyle(shownIdx[i]) : store.barStyle), [shownIdx, store]);
  const notes = useMemo<FallingNote[]>(
    () =>
      (shownIdx ? shownIdx.map((i) => song!.notes[i]) : song?.notes ?? []).map((n) => ({
        midi: n.midi,
        start: n.start,
        duration: Math.max(0.02, n.end - n.start),
        label: names ? n.label ?? pitchLabel(n.midi, { keyFifths: song?.measures[n.measure]?.keyFifths, octave: false }) : undefined,
        color: byHand ? (n.hand === "left" ? left : right) : undefined,
        outlined: !!n.shifted,
      })),
    [song, shownIdx, names, byHand, right, left],
  );
  const selection = useLearn(store, (s) => s.selection);
  const loopOn = useAppSetting("learn.loop");
  const loopLine = useAppSetting("learn.loopLine");
  const loopColor = useAppSetting("learn.color.loopEnd");
  const groupLines = Number(useAppSetting("learn.groupLines"));
  const grid = useMemo<GridLine[]>(() => {
    if (!song) return [];
    const out: GridLine[] = [];
    if (lines) {
      for (const m of song.measures) {
        // Every `groupLines` measures: a thicker barline with the measure count on the right.
        const group = groupLines > 0 && m.order % groupLines === 0;
        m.beats.forEach((b, i) =>
          out.push({
            time: b,
            strong: i === 0,
            label: i === 0 ? m.label : undefined,
            ...(i === 0 && group ? { width: 2, rightLabel: `m.${m.label}` } : {}),
          }),
        );
      }
    }
    // Where the loop ends (and starts again), so you can feel the turnaround coming.
    if (loopOn && loopLine && mode !== "listen") {
      const { end } = selectionTimes(song, selection);
      out.push({ time: end, strong: true, label: "Loop end", color: loopColor, width: 3 });
    }
    return out;
  }, [song, lines, loopOn, loopLine, loopColor, selection, mode, groupLines]);
  // Seconds of song visible: a constant fall speed in real time unless it should follow the tempo.
  const visible = followsTempo ? lookahead : lookahead * (tempo / 100);
  const fall = useRef<HTMLDivElement>(null);
  const chordLabelMode = useAppSetting("learn.chordLabels");
  // Chord chart labels: name and / or number, falling with the chord (its highest shown note).
  const chordLabels = useMemo<ChordLabel[]>(() => {
    if (!song?.chords?.length || chordLabelMode === "off") return [];
    return song.chords.map((c) => {
      const inChord = song.notes.filter((n) => n.start >= c.time - 1e-3 && n.start < c.end - 1e-3 && n.start <= c.time + 1e-3);
      const high = inChord.length ? Math.max(...inChord.map((n) => n.midi)) : range[1];
      const text = chordLabelMode === "name" ? c.name : chordLabelMode === "numeral" ? c.numeral || c.name : c.numeral ? `${c.name} · ${c.numeral}` : c.name;
      return { time: c.time, text, high };
    });
  }, [song, chordLabelMode, range]);
  const scrollSkip = useAppSetting("learn.scrollSkip");
  const arrows = useAppSetting("learn.fullscreenArrows");
  const lineGrab = useAppSetting("learn.loopLineGrabPx");
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  // Scroll on the notes skips through the selection (down = ahead), pausing; it stays paused.
  useEffect(() => {
    const el = fall.current;
    if (!el || !scrollSkip) return;
    const onWheel = (e: WheelEvent) => {
      if (!store.getSnapshot().song) return;
      // Wheels over a modal, card or the sheet music scroll that, not the song.
      if ((e.target as Element | null)?.closest?.('[role="dialog"], .learn-nav-modal, .learn-coach-slot, .learn-info-box, .learn-chord-info, .learn-score-pane')) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * el.clientHeight : e.deltaY;
      store.skipBy((px / Math.max(1, el.clientHeight)) * visible);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [store, scrollSkip, visible, song]);
  // Full screen: Up / Down arrows skip a measure ahead / back.
  useEffect(() => {
    if (!full || !arrows) return;
    const onKey = (e: KeyboardEvent) => {
      if (pageKeyBlocked(e) || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      store.skipMeasure(e.key === "ArrowUp" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [store, full, arrows]);
  // Double-click near the loop end line adds the next measure; elsewhere it toggles full screen.
  const onDoubleClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    const s = store.getSnapshot();
    const el = fall.current;
    if (s.song && el && loopOn && loopLine && mode !== "listen") {
      const r = el.getBoundingClientRect();
      const end = selectionTimes(s.song, s.selection).end;
      const y = r.height - (end - store.position()) * (r.height / Math.max(0.25, visible));
      if (Math.abs(e.clientY - r.top - y) <= lineGrab) {
        store.setSelection(extendBy(s.selection, 1, s.song.measures.length));
        return;
      }
    }
    if (dblFull) onToggleFull();
  };
  return (
    <div className="learn-stage" ref={stage} data-waiting={waiting || undefined}>
      <div
        className="learn-fall"
        ref={fall}
        onDoubleClick={onDoubleClick}
        onContextMenu={(e) => {
          // Full screen always; otherwise only when there is a view choice to offer.
          if (!full && !view?.score) return;
          e.preventDefault();
          setMenu({ x: e.clientX, y: e.clientY });
        }}
        title={[dblFull ? "Double-click for full screen" : "", loopOn && loopLine ? "double-click the loop end line to add a measure" : "", scrollSkip ? "scroll to skip" : "", full ? "right-click for more" : ""].filter(Boolean).join("; ")}
      >
        {menu && <FullscreenMenu store={store} at={menu} onClose={() => setMenu(null)} onExitFull={onToggleFull} navLabel={nav?.label} onNav={() => setNavOpen(true)} view={view?.score ? view : undefined} full={full} />}
        {full && nav && navOpen && (
          <div className="learn-nav-modal" role="dialog" aria-label={nav.label} onClick={(e) => { e.stopPropagation(); setNavOpen(false); }} onDoubleClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
            <div className="learn-nav-box" onClick={(e) => e.stopPropagation()}>
              <div className="learn-help-head">
                <h3>{nav.label}</h3>
                <Button size="sm" variant="ghost" icon="close" title="Close (Esc)" onPress={() => setNavOpen(false)} />
              </div>
              {nav.render(() => setNavOpen(false))}
            </div>
          </div>
        )}
        {song && view?.score && display !== "falling" && (
          <div className="learn-score-pane" data-display={display}>
            <ScoreCursor store={store} score={view.score} large={display === "score"} />
          </div>
        )}
        {song && display !== "score" ? (
          <div className="learn-fall-notes" data-display={display}>
          <FallingNotes
            chordLabels={chordLabels}
            notes={notes}
            sorted
            fill
            low={range[0]}
            high={range[1]}
            now={() => store.position()}
            lookahead={visible}
            grid={grid}
            barStyle={barStyle}
            pressed={() => store.pressedKeys()}
            marks={() => store.marks()}
            strikeWidth={3}
            alignTo={() => stage.current?.querySelector(".learn-keys svg") ?? null}
            label="Falling notes: each bar reaches the keys when its note should be played; its length is how long to hold it"
          />
          </div>
        ) : song ? null : (
          <div className="learn-empty">Choose a song above. Songs come from the Library (MIDI, MusicXML).</div>
        )}
        {waiting && <div className="learn-flag">Waiting for you…</div>}
        {countingIn && <div className="learn-flag">Count-in…</div>}
        {countingIn && countBeat !== null && (
          <div className="learn-count" aria-live="assertive" key={countBeat}>
            {countBeat}
          </div>
        )}
        {coach && <div className="learn-coach-slot" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>{coach}</div>}
        {full && <FullscreenHelp store={store} />}
        {full && info && <FullscreenLearn store={store}>{info}</FullscreenLearn>}
      </div>
      {!(reading && scoreKeys === "hidden") && (
        <DigitalKeyboard
          className="learn-keys"
          low={range[0]}
          high={range[1]}
          states={reading && scoreKeys === "played" ? playedOnly(keyStates) : keyStates}
          keyColors={reading && scoreKeys === "played" ? undefined : keyColors}
          labels="c"
          label={reading ? "Keyboard: the keys you play; after a wrong note, the right one" : "Keyboard: lit keys are the next notes (left/right hand colours)"}
        />
      )}
    </div>
  );
}

/** Keyboard states for reading: pressed / right / wrong keys only; the target shows only after a wrong key. */
function playedOnly(states: ReadonlyMap<number, DigitalKeyState>): ReadonlyMap<number, DigitalKeyState> {
  const out = new Map<number, DigitalKeyState>();
  const missed = [...states.values()].includes("wrong");
  for (const [k, v] of states) if (v === "pressed" || v === "correct" || v === "wrong" || (missed && v === "target")) out.set(k, v);
  return out;
}

/**
 * Full screen: one thin line on top: the page's own items (title, key, quick controls),
 * then the chord at the playhead (name · numeral), the chord you are holding, the
 * measure, tempo and mode. learn.fullscreenHeader hides it.
 */
function FullscreenHeader({ store, children }: { store: LearnStore; children?: ReactNode }) {
  const enabled = useAppSetting("learn.fullscreenHeader");
  const song = useLearn(store, (s) => s.song);
  const harmony = useLearn(store, (s) => s.harmony);
  const measure = useLearn(store, (s) => s.measure);
  const tempo = useLearn(store, (s) => s.tempo);
  const mode = useLearn(store, (s) => s.mode);
  const [chord, setChord] = useState<{ index: number; name: string; numeral: string; next?: string } | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  useEffect(() => {
    if (!song?.chords?.length) {
      setChord(null);
      return;
    }
    let last = "";
    const tick = () => {
      const pos = store.position();
      const chords = song.chords!;
      let i = chords.findIndex((c) => pos >= c.time - 0.05 && pos < c.end - 0.05);
      if (i < 0) i = chords.findIndex((c) => c.time > pos);
      const now = i >= 0 ? chords[i] : null;
      const after = i >= 0 ? chords[i + 1] : null;
      const key = `${i}|${now?.name}|${after?.name}`;
      if (key === last) return;
      last = key;
      setChord(now ? { index: i, name: now.name, numeral: now.numeral, next: after?.name } : null);
    };
    tick();
    const t = window.setInterval(tick, 100);
    return () => window.clearInterval(t);
  }, [store, song]);
  // Everything the theory library knows about the chord now (from its notes), on click.
  const info = useMemo(() => {
    if (!infoOpen || !song?.chords || !chord) return null;
    const c = song.chords[chord.index];
    const midis = song.notes.filter((n) => n.start >= c.time - 0.01 && n.start < c.end - 0.01).map((n) => n.midi);
    const m = song.measures.find((x) => x.start <= c.time + 1e-6 && x.end > c.time) ?? song.measures[0];
    return chordInfo(midis, m?.keyFifths ?? 0, c.numeral);
  }, [infoOpen, song, chord]);
  if (!enabled) return null;
  const role = numeralRole(chord?.numeral)?.role;
  const keyM = song?.measures[Math.min(measure, (song?.measures.length ?? 1) - 1)];
  const progress = song ? (measure + 1) / song.measures.length : 0;
  return (
    <div className="learn-fs-header" role="banner" aria-label="Exercise">
      <span className="learn-fs-left">{children}</span>
      {chord ? (
        <button type="button" className="learn-fs-chord" data-role={role} aria-expanded={infoOpen} onClick={() => setInfoOpen(!infoOpen)} title="About this chord: notes, variants, related chords">
          <span className="learn-fs-chordname">{chord.name}</span>
          {chord.numeral && chord.numeral !== chord.name ? <span className="learn-fs-numeral">{chord.numeral}</span> : null}
          {chord.next && chord.next !== chord.name ? <span className="learn-fs-next">→ {chord.next}</span> : null}
          <span className="learn-fs-more" aria-hidden>ⓘ</span>
        </button>
      ) : (
        <span className="learn-fs-chord" data-empty>{keyM ? keyInfo(keyM.keyFifths, keyM.keyMinor)?.name ?? "" : ""}</span>
      )}
      <span className="learn-fs-right">
        {harmony && (
          <span className="learn-fs-chip" data-tone="you" title="The chord you are holding">
            You <strong>{harmony.name}</strong>
            {harmony.roman ? <em>{harmony.roman}</em> : null}
          </span>
        )}
        {song && (
          <span className="learn-fs-chip" title={`Measure ${measure + 1} of ${song.measures.length}`}>
            <span className="learn-fs-meter" style={{ ["--p" as string]: progress }} />
            {measure + 1}/{song.measures.length}
          </span>
        )}
        <span className="learn-fs-chip" data-tone={mode}>
          {MODES.find((m) => m.value === mode)?.label}
          {tempo !== 100 ? <em>{tempo}%</em> : null}
        </span>
      </span>
      {infoOpen && (
        <div className="learn-chord-info" role="dialog" aria-label="About this chord" onClick={(e) => e.stopPropagation()}>
          {info ? (
            <>
              <div className="learn-chord-info-head">
                <span className="learn-fs-chordname">{info.symbol}</span>
                <span>{info.quality}</span>
                <button type="button" className="learn-coach-mini" onClick={() => setInfoOpen(false)}>Close</button>
              </div>
              <dl>
                <dt>Notes</dt><dd>{info.notes}</dd>
                <dt>Built</dt><dd>{info.intervals} half steps</dd>
                <dt>Played as</dt><dd>{info.position}</dd>
                {info.role && (<><dt>In the key</dt><dd>{chord?.numeral} · {info.role}</dd></>)}
              </dl>
              <h5>Change one thing</h5>
              <ul>{info.variants.map((v) => <li key={v.label}><b>{v.symbol}</b> <span>{v.label}</span> <i>{v.notes}</i></li>)}</ul>
              <h5>Neighbours</h5>
              <ul>{info.related.map((v) => <li key={v.label}><b>{v.symbol}</b> <span>{v.label}</span> <i>{v.notes}</i></li>)}</ul>
            </>
          ) : (
            <p className="hint">No chord sounding here.</p>
          )}
        </div>
      )}
    </div>
  );
}

/** The sheet music with a cursor on the next notes to play (follows the clock ~10×/s). */
function ScoreCursor({ store, score, large }: { store: LearnStore; score: SongScore; large: boolean }) {
  const [ids, setIds] = useState<string[] | null>(null);
  const selection = useLearn(store, (s) => s.selection);
  useEffect(() => {
    let last = "";
    const tick = () => {
      const next = cursorAt(score.timeline, store.position());
      const key = next?.join(",") ?? "";
      if (key !== last) {
        last = key;
        setIds(next);
      }
    };
    tick();
    const t = window.setInterval(tick, 100);
    return () => window.clearInterval(t);
  }, [store, score]);
  return (
    <ScoreView
      score={score.score}
      partId={score.score.parts[0].id}
      cursorEventIds={ids}
      noteMarks={{}}
      selection={selection}
      onMeasureClick={(m, extend) => store.setSelection(extend ? { first: Math.min(selection.first, m), last: Math.max(selection.last, m) } : { first: m, last: m })}
      fitMax={large ? 2.2 : 1.4}
      showLyrics={false}
      showDynamics={false}
      label="Sheet music of the exercise; the cursor marks the next notes to play"
    />
  );
}

/** Full screen's tempo: − / value / + (5% steps; click the value for 100%). Keys − and =. */
function TempoStepper({ store }: { store: LearnStore }) {
  const tempo = useLearn(store, (s) => s.tempo);
  const song = useLearn(store, (s) => s.song);
  const bpm = song ? Math.round((song.qpm * tempo) / 100) : null;
  return (
    <span className="learn-tempo-step" role="group" aria-label="Tempo">
      <button type="button" onClick={() => store.setTempo(tempo - 5)} title="Slower 5% (−)" aria-label="Slower">−</button>
      <button type="button" className="learn-tempo-step-value" onClick={() => store.setTempo(100)} title="Back to 100%">
        {tempo}%{bpm ? <small> {bpm} bpm</small> : null}
      </button>
      <button type="button" onClick={() => store.setTempo(tempo + 5)} title="Faster 5% (=)" aria-label="Faster">+</button>
    </span>
  );
}

// ---- controls ------------------------------------------------------------------------------

function Controls({ store, full, onExitFull, extra }: { store: LearnStore; full: boolean; onExitFull: () => void; extra?: ReactNode }) {
  const playing = useLearn(store, (s) => s.playing);
  const live = useLearn(store, (s) => s.live);
  const pass = useLearn(store, (s) => s.pass);
  const mode = useLearn(store, (s) => s.mode);
  const song = useLearn(store, (s) => s.song);
  const sel = useLearn(store, (s) => s.selection);
  const loop = useAppSetting("learn.loop");
  const countIn = useAppSetting("learn.countIn");
  const metronome = useAppSetting("learn.metronome");
  const accompany = useAppSetting("learn.accompany");
  const onMistake = useAppSetting("learn.wait.onMistake");
  const changeDrill = useAppSetting("learn.play.changeDrill");
  const grace = useAppSetting("learn.play.changeGraceMs");
  const backBeats = useAppSetting("learn.wait.backBeats");
  const backTo = useAppSetting("learn.wait.backTo");
  return (
    <div className="learn-controls">
      <Button size="lg" icon={playing ? "pause" : "play"} disabled={!song} onPress={() => store.togglePlay()} title="Play / pause (K)">
        {playing ? "Pause" : mode === "listen" ? "Listen" : "Start"}
      </Button>
      <Button icon="restart" variant="outline" disabled={!song} title="Restart the selection (J)" onPress={() => store.restart()} />
      <span className="learn-selection">{song ? rangeName(song, sel.first, sel.last) : ""}</span>
      {full && <TempoStepper store={store} />}
      <Button size="sm" variant={loop ? "solid" : "outline"} pressed={loop} onPress={() => setAppSetting("learn.loop", !loop)}>
        Loop
      </Button>
      <Button size="sm" variant={countIn ? "solid" : "outline"} pressed={countIn} onPress={() => setAppSetting("learn.countIn", !countIn)}>
        Count-in
      </Button>
      <Button size="sm" icon="metronome" variant={metronome ? "solid" : "outline"} pressed={metronome} onPress={() => setAppSetting("learn.metronome", !metronome)}>
        Click
      </Button>
      <Button size="sm" variant={accompany ? "solid" : "outline"} pressed={accompany} title="Play the hand you are not practising" onPress={() => setAppSetting("learn.accompany", !accompany)}>
        Other hand
      </Button>
      {mode === "play" && (
        <Button
          size="sm"
          variant={changeDrill ? "solid" : "outline"}
          pressed={changeDrill}
          title={`Chord change allowance: ${grace} ms after each hand move counts as on time. Drill: each good pass shrinks it.`}
          onPress={() => setAppSetting("learn.play.changeDrill", !changeDrill)}
        >
          Change drill · {grace} ms
        </Button>
      )}
      {mode === "wait" && (
        <label className="learn-on-mistake" title="What Wait for me does when you play a wrong key">
          On a mistake
          <select className="learn-back-to" value={onMistake} onChange={(e) => setAppSetting("learn.wait.onMistake", e.target.value as "wait" | "back" | "keep")}>
            <option value="wait">Wait for the right key</option>
            <option value="back">Go back</option>
            <option value="keep">Keep going</option>
          </select>
        </label>
      )}
      {mode === "wait" && onMistake === "back" && (
        <select className="learn-back-to" aria-label="How far back on a mistake" value={backTo} onChange={(e) => setAppSetting("learn.wait.backTo", e.target.value as "beats" | "measure" | "start")}>
          <option value="beats">{backBeats} beat{backBeats === 1 ? "" : "s"}</option>
          <option value="measure">Start of the measure</option>
          <option value="start">Start of the selection</option>
        </select>
      )}
      {extra}
      {full && <FullscreenSteps store={store} />}
      {full && (
        <Button size="sm" variant="ghost" title="Leave full screen (Esc)" onPress={onExitFull}>
          Exit full screen
        </Button>
      )}
      {mode !== "listen" && (
        <span className="learn-live" aria-live="polite">
          {pass > 0 ? `Pass ${pass + 1} · ` : ""}✓ {live.hits} · ✗ {live.wrong}
          {mode === "play" ? ` · missed ${live.missed}` : ""}
          {live.streak >= 5 ? ` · streak ${live.streak}` : ""}
        </span>
      )}
    </div>
  );
}

// ---- sidebar -------------------------------------------------------------------------------

/** The key and scale, in plain words; expanded: the whole scale, why the names, and every sounding note's role. */
function KeyPanel({ store }: { store: LearnStore }) {
  const keyNow = useLearn(store, (s) => s.keyNow);
  const roles = useLearn(store, (s) => s.roles);
  const open = useAppSetting("learn.keyDetails");
  if (!keyNow) return null;
  const k = keyInfo(keyNow.fifths, keyNow.minor);
  return (
    <section className="learn-key">
      <h3>Key: {k.name}</h3>
      <p>
        Home note (tonic) <b>{k.tonic}</b>: phrases tend to come to rest there. {k.minor ? "Minor: darker, built on a lowered 3rd." : "Major: bright, built on a major 3rd."} Same notes as {k.relative}.
      </p>
      <details open={open} onToggle={(e) => setAppSetting("learn.keyDetails", (e.currentTarget as HTMLDetailsElement).open)}>
        <summary>Scale and note names</summary>
        <p className="learn-scale">
          {k.scale.map((n, i) => (
            <span key={n} data-tonic={i === 0 || undefined}>
              <b>{n}</b>
              <small>{i + 1}</small>
            </span>
          ))}
        </p>
        <p className="hint">
          Steps: {k.pattern}. Key signature: {k.signature}. Every letter A–G is used once, so a note is named for its place in the scale
          {k.enharmonics.length ? ` (that is why ${k.enharmonics.join(", ")} here)` : ""}.
        </p>
        {roles.length > 0 ? (
          <ul className="learn-roles">
            {roles.map((r) => (
              <li key={r.midi} data-outside={r.degree === null || undefined}>
                <b>{r.name}</b> {r.degree ? `· ${r.degree} · ${r.role}` : `· ${r.role}`}
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">Notes sounding at the playhead appear here with their place in the scale.</p>
        )}
      </details>
    </section>
  );
}

/** Full screen: right-click on the notes for the controls the full-screen bar does not show. */
function FullscreenMenu({ store, at, onClose, onExitFull, navLabel, onNav, view, full = true }: { store: LearnStore; at: { x: number; y: number }; onClose: () => void; onExitFull: () => void; navLabel?: string; onNav?: () => void; view?: StageView; full?: boolean }) {
  const s = store.getSnapshot();
  const scoreKeys = getAppSetting("learn.scoreKeyboard");
  const song = s.song;
  const n = song?.measures.length ?? 0;
  const len = s.selection.last - s.selection.first + 1;
  const flag = (id: "learn.loop" | "learn.countIn" | "learn.metronome" | "learn.accompany") => getAppSetting(id);
  const onMistake = getAppSetting("learn.wait.onMistake");
  const viewItems: MenuItem[] = view
    ? [
        { id: "view:auto", label: "Automatic (per exercise)", enabled: true, checked: view.auto, heading: "View" },
        { id: "view:score", label: "Sheet music", enabled: true, checked: !view.auto && view.display === "score" },
        { id: "view:falling", label: "Falling notes", enabled: true, checked: !view.auto && view.display === "falling" },
        { id: "view:both", label: "Both", enabled: true, checked: !view.auto && view.display === "both" },
        ...(view.display === "score"
          ? ([["played", "Keyboard: what you played"], ["hidden", "Keyboard: hidden"], ["guide", "Keyboard: light the next notes"]] as const).map(([v, label], i) => ({ id: `keys:${v}`, label, enabled: true, checked: scoreKeys === v, separatorBefore: i === 0 }))
          : []),
      ]
    : [];
  // Outside full screen the menu only offers the view.
  if (!full) {
    return (
      <ContextMenu
        label="View"
        x={at.x}
        y={at.y}
        items={viewItems}
        onSelect={(id) => {
          const [k, v] = id.split(":");
          if (k === "keys") setAppSetting("learn.scoreKeyboard", v as "played" | "hidden" | "guide");
          else view?.onDisplay(v as StageDisplay | "auto");
        }}
        onClose={onClose}
      />
    );
  }
  const items: MenuItem[] = [
    ...(navLabel ? [{ id: "nav", label: `${navLabel}…`, enabled: true }] : []),
    ...viewItems.map((v, i) => (i === 0 ? { ...v, separatorBefore: !!navLabel } : v)),
    ...MODES.map((m, i) => ({ id: `mode:${m.value}`, label: m.label, enabled: true, checked: s.mode === m.value, heading: i === 0 ? "Mode" : undefined, separatorBefore: i === 0 && !!navLabel })),
    ...HANDS.map((h, i) => ({ id: `hands:${h.value}`, label: h.label, enabled: true, checked: s.hands === h.value, heading: i === 0 ? "Hands" : undefined, separatorBefore: i === 0 })),
    { id: "tempo:-5", label: `Slower (now ${s.tempo}%)`, enabled: s.tempo > 10, heading: "Tempo", separatorBefore: true },
    { id: "tempo:+5", label: "Faster", enabled: s.tempo < getAppSetting("learn.tempoMax") },
    { id: "tempo:100", label: "Back to 100%", enabled: s.tempo !== 100 },
    { id: "restart", label: "Restart the selection", enabled: !!song, heading: "Selection", separatorBefore: true, shortcut: ["J"] },
    { id: "prev", label: "Previous section", enabled: !!song, shortcut: ["["] },
    { id: "next", label: "Next section", enabled: !!song, shortcut: ["]"] },
    { id: "shift", label: `Forward ${len} measure${len === 1 ? "" : "s"}`, enabled: !!shiftForward(s.selection, n) },
    { id: "chain", label: "Add the next section", enabled: !!song },
    { id: "unchain", label: "Remove the last section", enabled: !!unchainLast(s.sections, s.selection) },
    { id: "loop", label: "Loop", enabled: true, checked: flag("learn.loop"), heading: "Practice", separatorBefore: true },
    { id: "countIn", label: "Count-in", enabled: true, checked: flag("learn.countIn") },
    { id: "metronome", label: "Click", enabled: true, checked: flag("learn.metronome") },
    { id: "accompany", label: "Play the other hand", enabled: true, checked: flag("learn.accompany") },
    ...(s.mode === "wait"
      ? (["wait", "back", "keep"] as const).map((v, i) => ({
          id: `mistake:${v}`,
          label: v === "wait" ? "Wait for the right key" : v === "back" ? "Go back" : "Keep going",
          enabled: true,
          checked: onMistake === v,
          heading: i === 0 ? "On a mistake" : undefined,
          separatorBefore: i === 0,
        }))
      : []),
    { id: "exit", label: "Exit full screen", enabled: true, separatorBefore: true, shortcut: ["Esc"] },
  ];
  const toggle = (id: "learn.loop" | "learn.countIn" | "learn.metronome" | "learn.accompany") => setAppSetting(id, !getAppSetting(id));
  return (
    <ContextMenu
      label="Practice controls"
      x={at.x}
      y={at.y}
      items={items}
      onSelect={(id) => {
        const [k, v] = id.split(":");
        if (k === "nav") onNav?.();
        else if (k === "view") view?.onDisplay(v as StageDisplay | "auto");
        else if (k === "keys") setAppSetting("learn.scoreKeyboard", v as "played" | "hidden" | "guide");
        else if (k === "mode") store.setMode(v as LearnMode);
        else if (k === "hands") store.setHands(v as HandsChoice);
        else if (k === "tempo") store.setTempo(v === "100" ? 100 : s.tempo + Number(v));
        else if (k === "restart") store.restart();
        else if (k === "prev") store.stepSection(-1);
        else if (k === "next") store.stepSection(1);
        else if (k === "shift") {
          const next = shiftForward(s.selection, n);
          if (next) store.setSelection(next);
        } else if (k === "chain") store.chainNext();
        else if (k === "unchain") {
          const next = unchainLast(s.sections, s.selection);
          if (next) store.setSelection(next);
        } else if (k === "loop") toggle("learn.loop");
        else if (k === "countIn") toggle("learn.countIn");
        else if (k === "metronome") toggle("learn.metronome");
        else if (k === "accompany") toggle("learn.accompany");
        else if (k === "mistake") setAppSetting("learn.wait.onMistake", v as "wait" | "back" | "keep");
        else if (k === "exit") onExitFull();
      }}
      onClose={onClose}
    />
  );
}

/**
 * Full screen has no section bar, so two small steps: "+1" adds the next
 * measure (right-click: 2, 4 or 8), "Next" moves on (left-click per
 * learn.nextAction; right-click: next section or forward by the selection's
 * length).
 */
function FullscreenSteps({ store }: { store: LearnStore }) {
  const song = useLearn(store, (s) => s.song);
  const sel = useLearn(store, (s) => s.selection);
  const nextAction = useAppSetting("learn.nextAction");
  const [menu, setMenu] = useState<{ kind: "add" | "next"; x: number; y: number } | null>(null);
  if (!song) return null;
  const n = song.measures.length;
  const len = sel.last - sel.first + 1;
  const add = (count: number) => store.setSelection(extendBy(sel, count, n));
  const forward = () => {
    const next = shiftForward(sel, n);
    if (next) store.setSelection(next);
  };
  const next = (how: "section" | "shift") => (how === "shift" ? forward() : store.stepSection(1));
  const open = (kind: "add" | "next") => (e: ReactMouseEvent) => {
    e.preventDefault();
    setMenu({ kind, x: e.clientX, y: e.clientY });
  };
  const atEnd = sel.last >= n - 1;
  return (
    <>
      <Button size="sm" variant="outline" disabled={atEnd} title="Add the next measure (right-click: add 2, 4 or 8)" onPress={() => add(1)} onContextMenu={open("add")}>
        +1 measure
      </Button>
      <Button
        size="sm"
        variant="outline"
        icon="forward"
        disabled={atEnd && nextAction === "shift"}
        title={nextAction === "shift" ? `Move forward ${len} measure${len === 1 ? "" : "s"} (right-click for more)` : "Next section (right-click for more)"}
        onPress={() => next(nextAction)}
        onContextMenu={open("next")}
      >
        Next
      </Button>
      {menu && (
        <ContextMenu
          label={menu.kind === "add" ? "Add measures" : "Move on"}
          x={menu.x}
          y={menu.y}
          items={
            menu.kind === "add"
              ? [2, 4, 8].map((c) => ({ id: String(c), label: `Add ${c} measures`, enabled: !atEnd }))
              : [
                  { id: "section", label: "Next section", enabled: true, checked: nextAction === "section" },
                  { id: "shift", label: `Forward ${len} measure${len === 1 ? "" : "s"} (same size)`, enabled: !atEnd, checked: nextAction === "shift" },
                ]
          }
          onSelect={(id) => {
            if (menu.kind === "add") add(Number(id));
            else next(id as "section" | "shift");
          }}
          onClose={() => setMenu(null)}
        />
      )}
    </>
  );
}

/** Findings, the suggestion and "Do that": the side panel and the full-screen help box share it. */
function Feedback({ store, diagnosis, max = 3, onApplied }: { store: LearnStore; diagnosis: Diagnosis; max?: number; onApplied?: () => void }) {
  const s = diagnosis.suggestion;
  return (
    <>
      <ul>
        {diagnosis.findings.slice(0, max).map((f, i) => (
          <li key={i} data-kind={f.kind}>
            {f.message}
          </li>
        ))}
      </ul>
      <p className="learn-suggest">{s.message}</p>
      {(s.rate || s.focus || s.hand) && (
        <Button
          size="sm"
          variant="outline"
          onPress={() => {
            store.applySuggestion();
            onApplied?.();
          }}
        >
          Do that
        </Button>
      )}
    </>
  );
}

/**
 * Full screen hides the side panel, so after a pass that went wrong a small
 * "Help" pill appears on the stage; it opens the feedback in a larger box
 * (learn.fullscreenHelp; learn.helpPauses pauses while it is open).
 */
function FullscreenHelp({ store }: { store: LearnStore }) {
  const diagnosis = useLearn(store, (s) => s.diagnosis);
  const target = useAppSetting("learn.ladder.target");
  const enabled = useAppSetting("learn.fullscreenHelp");
  const pauses = useAppSetting("learn.helpPauses");
  const [dismissed, setDismissed] = useState<Diagnosis | null>(null);
  const [open, setOpen] = useState(false);
  if (!enabled || !diagnosis || diagnosis === dismissed) return null;
  const failed = diagnosis.findings.length > 0 || diagnosis.noteAccuracy < target;
  if (!failed) return null;
  const close = () => {
    setOpen(false);
    setDismissed(diagnosis);
  };
  if (!open) {
    return (
      <button
        type="button"
        className="learn-help-pill"
        title="What went wrong, and what to try next"
        onClick={(e) => {
          e.stopPropagation();
          if (pauses && store.getSnapshot().playing) store.togglePlay();
          setOpen(true);
        }}
        onDoubleClick={(e) => e.stopPropagation()}
      >
        Help
      </button>
    );
  }
  return (
    <div className="learn-help-box" role="dialog" aria-label="Feedback" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <div className="learn-help-head">
        <h3>Feedback</h3>
        <Button size="sm" variant="ghost" icon="close" title="Close" onPress={close} />
      </div>
      <p className="hint">{diagnosis.summary}</p>
      <div className="learn-diagnosis">
        <Feedback store={store} diagnosis={diagnosis} max={5} onApplied={close} />
      </div>
    </div>
  );
}

/**
 * Full screen: a "Learn" pill (top left) that opens the exercise's explanation and,
 * live, the chord you are holding. Open/closed is remembered (learn.fullscreenLearnOpen).
 */
function FullscreenLearn({ store, children }: { store: LearnStore; children: ReactNode }) {
  const open = useAppSetting("learn.fullscreenLearnOpen");
  const harmony = useLearn(store, (s) => s.harmony);
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  if (!open) {
    return (
      <button type="button" className="learn-info-pill" title="What this exercise is and what you are playing" onClick={(e) => { stop(e); setAppSetting("learn.fullscreenLearnOpen", true); }} onDoubleClick={stop}>
        Learn
      </button>
    );
  }
  return (
    <div className="learn-info-box" role="region" aria-label="Learn" onClick={stop} onDoubleClick={stop}>
      <div className="learn-help-head">
        <h3>Learn</h3>
        <Button size="sm" variant="ghost" icon="close" title="Collapse" onPress={() => setAppSetting("learn.fullscreenLearnOpen", false)} />
      </div>
      <p className="learn-info-now">
        {harmony ? (
          <>You are playing <b>{harmony.name}</b>{harmony.roman ? ` · ${harmony.roman}` : ""} <span className="hint">({harmony.inversion}; {harmony.tones.join("–")}; {harmony.steps})</span></>
        ) : (
          <span className="hint">Play a chord to see its name here.</span>
        )}
      </p>
      {children}
    </div>
  );
}

function Sidebar({ store }: { store: LearnStore }) {
  const changeGrace = useAppSetting("learn.play.changeGraceMs");
  const song = useLearn(store, (s) => s.song);
  const last = useLearn(store, (s) => s.lastPass);
  const diagnosis = useLearn(store, (s) => s.diagnosis);
  const sel = useLearn(store, (s) => s.selection);
  const hands = useLearn(store, (s) => s.hands);
  const prefs = useLearn(store, (s) => s.prefs);
  const harmony = useLearn(store, (s) => s.harmony);
  const theory = useAppSetting("learn.theory");
  const p = prefs.progress[progressKey(sel, hands)];
  return (
    <aside className="learn-side">
      <section>
        <h3>This selection ({hands === "both" ? "both hands" : `${hands} hand`})</h3>
        {p ? (
          <ul className="learn-stats">
            <li>
              Passes <b>{p.reps}</b>
            </li>
            <li>
              Best tempo <b>{p.bestTempo || "—"}%</b>
            </li>
            <li>
              Last accuracy <b>{p.lastAccuracy ?? "—"}%</b>
            </li>
            {p.lastTiming !== null && (
              <li>
                On time <b>{p.lastTiming}%</b>
              </li>
            )}
            <li>{p.mastered ? "Mastered ✓" : `Good passes in a row: ${p.streak}`}</li>
          </ul>
        ) : (
          <p className="hint">No passes yet. Start with Listen, then one hand in Wait for me.</p>
        )}
      </section>
      {last && (
        <section>
          <h3>Last pass at {last.tempo}%</h3>
          <p>
            {last.noteAccuracy}% notes{last.timingAccuracy !== null ? ` · ${last.timingAccuracy}% on time` : ""}
            {last.longHolds ? ` · ${last.longHolds} held long (not wrong)` : ""}
          </p>
          {last.changes && (
            <p title={`Chord changes: how long after the beat your last finger landed (allowance ${changeGrace} ms counts as on time)`}>
              Chord changes: {last.changes.meanMs} ms on average · slowest {last.changes.slowestMs} ms (m.{song?.measures[last.changes.slowestMeasure]?.label ?? last.changes.slowestMeasure + 1})
            </p>
          )}
          {last.nextTempo > last.tempo && <p className="learn-up">Tempo up to {last.nextTempo}%</p>}
        </section>
      )}
      {diagnosis && (
        <section className="learn-diagnosis">
          <h3>Feedback</h3>
          <Feedback store={store} diagnosis={diagnosis} />
        </section>
      )}
      {theory && <KeyPanel store={store} />}
      {theory && (
        <section>
          <h3>Harmony (inferred)</h3>
          {harmony ? (
            <div className="learn-harmony">
              <p className="learn-chord">
                {harmony.name}
                {harmony.roman ? <span> · {harmony.roman}</span> : null}
              </p>
              <p>{harmony.tones.join(" – ")}</p>
              <p className="hint">
                {harmony.structure}
                {harmony.inversion ? ` · ${harmony.inversion}` : ""} · {harmony.steps}
              </p>
            </div>
          ) : (
            <p className="hint">Pause on a chord to see it.</p>
          )}
        </section>
      )}
      <MidiOutPanel store={store} />
      <section>
        <ToolOptions
          label="Falling notes options"
          ids={[
            "learn.lookaheadSeconds",
            "learn.flowFollowsTempo",
            "learn.keyboard",
            "learn.outOfRange",
            "learn.otherHandBars",
            "learn.nextAction",
            "learn.countInEveryLoop",
            "learn.openSelection",
            "learn.play.changeGraceMs",
            "learn.play.changeDrill",
            "learn.spaceKey",
            "learn.chordLabels",
            "learn.scrollSkip",
            "learn.fullscreenArrows",
            "learn.loopLineGrabPx",
            "learn.clickOutput",
            "learn.fullscreenHelp",
            "learn.fullscreenLearnOpen",
            "learn.fullscreenHeader",
            "learn.scoreKeyboard",
            "learn.helpPauses",
            "learn.output",
            "learn.ladder.enabled",
            "learn.ladder.target",
            "learn.ladder.reps",
            "learn.ladder.step",
            "learn.loopRepeats",
            "learn.restSeconds",
            "learn.autoAdvance",
            "learn.sectionMode",
            "learn.motif.preferMeasures",
            "learn.motif.minMeasures",
            "learn.motif.maxMeasures",
            "learn.chunkMeasures",
            "learn.noteNames",
            "learn.measureLines",
            "score.falling.handColors",
            "learn.theory",
            "learn.guideVelocity",
            "learn.playbackVelocity",
            "learn.wait.autoStart",
            "learn.wait.onMistake",
            "learn.loopLine",
            "learn.groupLines",
            "learn.color.loopEnd",
            "learn.wait.backTo",
            "learn.wait.backBeats",
            "learn.wait.strict",
            "learn.wait.requireHeld",
            "learn.wait.earlyMs",
            "learn.play.windowMs",
            "learn.play.perfectMs",
          ]}
        />
      </section>
    </aside>
  );
}

function MidiOutPanel({ store }: { store: LearnStore }) {
  const status = useLearn(store, (s) => s.midiOut);
  const [ports, setPorts] = useState<MidiOutPort[]>([]);
  useEffect(() => {
    if (!nativeAvailable()) return;
    void engine.call("midi_out_list").then(setPorts).catch(() => {});
  }, [status?.port?.id]);
  if (!nativeAvailable()) return null;
  return (
    <section>
      <h3>Play on my keyboard</h3>
      <div className="learn-out">
        <select
          aria-label="MIDI output"
          value={status?.port?.id ?? ""}
          onFocus={() => void engine.call("midi_out_list").then(setPorts).catch(() => {})}
          onChange={(e) => void store.openMidiOut(e.target.value || null)}
        >
          <option value="">{status?.waitingFor ? `Waiting for ${status.waitingFor}…` : "Computer only"}</option>
          {ports.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <Button size="sm" variant="outline" icon="speaker" disabled={!status?.port} onPress={() => store.testNote()}>
          Test note
        </Button>
      </div>
      <p className="hint">{status?.port ? "Songs play through your keyboard's own sounds (set in Play the song on)." : "Choose your keyboard to hear songs on it."}</p>
    </section>
  );
}
