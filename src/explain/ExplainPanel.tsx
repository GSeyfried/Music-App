// The side explanation panel: docked at the right (the page moves over, nothing is covered),
// scrolls on its own, resizes by dragging its left edge, expands to full screen, and filters
// blocks by mode (All / Quick / Step by step / Visual / Compare / Why it works).

import { Fragment, useEffect, useMemo, useRef } from "react";
import { openPopoverCount } from "../components/ui/Popover";
import { Button, Segmented } from "../components/ui/controls";
import { setAppSetting, useAppSetting } from "../settings/appSettings";
import { useOptionalNavStore } from "../nav/NavContext";
import { articleDoc, articleForDoc, wikiArticle, wikiNavPage } from "../wiki/registry";
import { useExplain } from "./ExplainContext";
import { renderExplainBlock } from "./ExplainBlocks";
import { MODE_LABEL, type ExplainMode } from "./types";

export function ExplainPanel() {
  const { doc, fullscreen, close, setFullscreen, focusRequest, open } = useExplain();
  const nav = useOptionalNavStore();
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
  // The Theory wiki article this explanation belongs to, and further reading.
  const wikiId = articleForDoc(doc);
  const related = (doc.related ?? []).map((id) => wikiArticle(id)).filter((a) => a !== null && a.id !== wikiId);
  const openInWiki = () => {
    if (!wikiId || !nav) return;
    close();
    nav.navigate("library", [wikiNavPage(wikiId)]);
  };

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
        {wikiId && nav && (
          <Button size="sm" variant="ghost" title={`Open “${wikiArticle(wikiId)?.title}” in the Theory wiki`} onPress={openInWiki}>
            Open in wiki
          </Button>
        )}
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
          const seen = new Set<string>(doc.id.startsWith("term:") ? [doc.id.slice(5)] : wikiArticle(doc.wiki)?.terms ?? []);
          return shown.map((b, i) => <Fragment key={i}>{renderExplainBlock(b, seen, termLinks)}</Fragment>);
        })()}
        {related.length > 0 && (
          <nav className="explain-related" aria-label="Read more">
            <span className="explain-source">Read more</span>
            <ul>
              {related.map((a) => (
                <li key={a!.id}>
                  <button type="button" className="term-link" onClick={() => { const d = articleDoc(a!.id); if (d) open(d, { focus: true }); }}>
                    {a!.title}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </aside>
  );
}
