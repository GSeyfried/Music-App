// The side explanation panel: docked at the right (the page moves over, nothing is covered),
// scrolls on its own, resizes by dragging its left edge, expands to full screen, and filters
// blocks by mode (All / Quick / Step by step / Visual / Compare / Why it works).

import { Fragment, useEffect, useMemo, useRef } from "react";
import { DigitalKeyboard } from "../instruments-ui/DigitalKeyboard";
import { openPopoverCount } from "../components/ui/Popover";
import type { DigitalKeyState as KeyState } from "../instruments-ui/DigitalKeyboard";
import { Button, Segmented } from "../components/ui/controls";
import { playPreview } from "../audio/instruments";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { TheoryStaff } from "../theory/TheoryStaff";
import { useExplain } from "./ExplainContext";
import { Term } from "./Term";
import { linkTerms } from "./glossary";
import { MODE_LABEL, type ExplainBlock, type ExplainMode } from "./types";

const KEY_STATE: Record<string, KeyState> = { correct: "target", yours: "wrong", both: "correct", context: "playback" };

/** Called during the panel's render (not as a component), so term links are computed in order, once. */
function renderBlock(block: ExplainBlock, seen: Set<string>, links: boolean) {
  const linked = (text: string) => (links ? linkTerms(text, seen).map((p, i) => (typeof p === "string" ? p : <Term key={i} id={p.termId}>{p.text}</Term>)) : text);
  switch (block.kind) {
    case "text":
      return <p className="explain-text">{linked(block.text)}</p>;
    case "rule":
      return <p className="explain-rule"><span aria-hidden="true">Rule · </span>{linked(block.text)}</p>;
    case "mnemonic":
      return <p className="explain-mnemonic"><span aria-hidden="true">Remember · </span>{linked(block.text)}</p>;
    case "steps":
      return (
        <ol className="explain-steps">
          {block.steps.map((s, i) => <li key={i}>{linked(s)}</li>)}
        </ol>
      );
    case "compare":
      return (
        <div className="explain-compare">
          <div data-side="yours"><span>You chose</span><strong>{block.yours.label}</strong>{block.yours.detail && <small>{block.yours.detail}</small>}</div>
          <div data-side="correct"><span>Answer</span><strong>{block.correct.label}</strong>{block.correct.detail && <small>{block.correct.detail}</small>}</div>
        </div>
      );
    case "keyboard": {
      const midis = block.marks.map((m) => m.midi);
      const low = block.low ?? Math.min(...midis) - 3;
      const high = block.high ?? Math.max(...midis) + 3;
      const states = new Map<number, KeyState>(block.marks.map((m) => [m.midi, KEY_STATE[m.role]]));
      return (
        <figure className="explain-figure">
          <DigitalKeyboard low={Math.min(low, high - 12)} high={high} states={states} labels="all" label={block.caption ?? "Keyboard diagram"} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
          {block.marks.some((m) => m.role === "yours") && (
            <p className="explain-legend"><span data-role="correct">answer</span><span data-role="yours">your choice</span><span data-role="both">both</span></p>
          )}
        </figure>
      );
    }
    case "staff":
      return (
        <figure className="explain-figure">
          <TheoryStaff pitches={block.pitches} simultaneous={block.simultaneous} clef={block.clef ?? (getAppSetting("practice.theory.clef") === "bass" ? "bass" : "treble")} names label={block.caption ?? "Staff diagram"} />
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    case "listen": {
      const step = getAppSetting("practice.theory.melodicStepMs");
      const clipNotes = (clip: { midis: number[]; simultaneous: boolean }, at: number) =>
        clip.simultaneous ? clip.midis.map((midi) => ({ midi, start: at, duration: 1.2 })) : clip.midis.map((midi, i) => ({ midi, start: at + (i * step) / 1000, duration: (step * 0.9) / 1000 }));
      const length = (clip: { midis: number[]; simultaneous: boolean }) => (clip.simultaneous ? 1.4 : clip.midis.length * 0.45 + 0.3);
      const playAll = () => {
        let at = 0;
        const notes = block.clips.flatMap((clip) => {
          const n = clipNotes(clip, at);
          at += length(clip) + 0.4;
          return n;
        });
        playPreview(notes);
      };
      return (
        <figure className="explain-figure">
          <div className="explain-listen" role="group" aria-label={block.caption ?? "Listen"}>
            {block.clips.map((clip, i) => (
              <Button key={i} size="sm" variant="outline" icon="play" data-role={clip.role} title={`Play ${clip.label}`} onPress={() => playPreview(clipNotes(clip, 0))}>
                {clip.label}
              </Button>
            ))}
            {block.clips.length > 1 && <Button size="sm" variant="ghost" icon="play" title="Play them one after the other" onPress={playAll}>One after the other</Button>}
          </div>
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
    }
    case "strip":
      return (
        <figure className="explain-figure">
          <div className="explain-strip" role="img" aria-label={`${block.cells.join(", ")}${block.gaps ? `; steps ${block.gaps.join(" ")}` : ""}`}>
            {block.cells.map((c, i) => (
              <span key={i} className="explain-strip-item">
                <span className="explain-strip-cell" data-hl={block.highlight?.includes(i) || undefined} data-role={block.marks?.find((m) => m.index === i)?.role}>
                  {c}
                  {block.marks?.find((m) => m.index === i) && <small className="explain-strip-tag">{block.marks.find((m) => m.index === i)!.role === "correct" ? "answer" : "yours"}</small>}
                </span>
                {block.gaps && i < block.cells.length - 1 && <span className="explain-strip-gap">{block.gaps[i] ?? ""}</span>}
              </span>
            ))}
          </div>
          {block.caption && <figcaption>{block.caption}</figcaption>}
        </figure>
      );
  }
}

export function ExplainPanel() {
  const { doc, fullscreen, close, setFullscreen, focusRequest } = useExplain();
  const heading = useRef<HTMLHeadingElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!focusRequest) return;
    returnTo.current = document.activeElement as HTMLElement | null;
    requestAnimationFrame(() => heading.current?.focus());
  }, [focusRequest]);
  // Closing hands focus back to where the learner was (e.g. the Why? button).
  const closeAndReturn = () => {
    close();
    const back = returnTo.current;
    returnTo.current = null;
    if (back?.isConnected) back.focus();
  };
  const width = useAppSetting("explain.width");
  const savedMode = useAppSetting("explain.mode");
  const termLinks = useAppSetting("explain.termLinks");
  const body = useRef<HTMLDivElement>(null);
  const modes = useMemo(() => (doc ? (Object.keys(MODE_LABEL) as ExplainMode[]).filter((m) => doc.blocks.some((b) => b.mode === m)) : []), [doc]);
  const mode = savedMode !== "all" && modes.includes(savedMode as ExplainMode) ? (savedMode as ExplainMode) : "all";

  useEffect(() => {
    if (!doc) return;
    body.current?.scrollTo?.({ top: 0 });
    // Capture phase + preventDefault: the panel owns Esc while open, so Esc never also goes Back.
    const onKey = (e: KeyboardEvent) => {
      // A popover above the panel closes first.
      if (e.key !== "Escape" || e.defaultPrevented || openPopoverCount() > 0) return;
      e.preventDefault();
      if (fullscreen) setFullscreen(false);
      else closeAndReturn();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [doc, fullscreen, close, setFullscreen]);

  // The page makes room for the docked panel.
  useEffect(() => {
    const root = document.documentElement;
    if (doc && !fullscreen) root.style.setProperty("--explain-dock", `${width}px`);
    else root.style.removeProperty("--explain-dock");
    return () => {
      root.style.removeProperty("--explain-dock");
    };
  }, [doc, fullscreen, width]);

  if (!doc) return null;
  const shown = mode === "all" ? doc.blocks : doc.blocks.filter((b) => b.mode === mode);

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const start = width;
    const move = (ev: PointerEvent) => setAppSetting("explain.width", Math.round(Math.min(900, Math.max(280, start + (startX - ev.clientX)))));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <aside className="explain-panel" data-fullscreen={fullscreen || undefined} style={fullscreen ? undefined : { width }} aria-label="Explanation">
      {!fullscreen && <div className="explain-resize" role="separator" aria-orientation="vertical" aria-label="Resize explanation" aria-valuenow={width} aria-valuemin={280} aria-valuemax={900} tabIndex={0} title="Drag to resize (or focus and use ← →)" onPointerDown={startResize} onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            setAppSetting("explain.width", Math.min(900, Math.max(280, width + (e.key === "ArrowLeft" ? 20 : -20))));
          }} />}
      <header className="explain-head">
        <div className="explain-title">
          {doc.source && <span className="explain-source">{doc.source}</span>}
          <h2 ref={heading} tabIndex={-1}>{doc.title}</h2>
        </div>
        <Button size="sm" variant="ghost" title={fullscreen ? "Back to the side panel (Esc)" : "Full screen"} aria-label={fullscreen ? "Exit full screen" : "Full screen"} onPress={() => setFullscreen(!fullscreen)}>
          {fullscreen ? "⤡" : "⤢"}
        </Button>
        <Button size="sm" variant="ghost" icon="close" title="Close (Esc)" aria-label="Close explanation" onPress={closeAndReturn} />
      </header>
      {modes.length > 1 && (
        <div className="explain-modes">
          <Segmented<string>
            label="Explain"
            help="Read it the way that suits you. Your choice is remembered."
            value={mode}
            options={[{ value: "all", label: "All" }, ...modes.map((m) => ({ value: m, label: MODE_LABEL[m] }))]}
            onChange={(v) => setAppSetting("explain.mode", v as never)}
          />
        </div>
      )}
      <div className="explain-body" ref={body}>
        {(() => {
          // Each glossary term is linked once per document (not the term this document is about).
          const seen = new Set<string>(doc.id.startsWith("term:") ? [doc.id.slice(5)] : []);
          return shown.map((b, i) => <Fragment key={i}>{renderBlock(b, seen, termLinks)}</Fragment>);
        })()}
      </div>
    </aside>
  );
}
