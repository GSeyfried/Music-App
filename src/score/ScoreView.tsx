// Conventional notation for one part of a canonical Score, with a practice
// cursor, per-note marks, measure selection and click-to-select measures.
// VexFlow (MIT) draws the notation (render.ts) from a pure plan (layout.ts);
// the full SVG is redrawn only when the score, part, zoom, width, theme or
// display options change. Cursor, marks and selection restyle what is drawn.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { planPart } from "./layout";
import { renderPlan, type RenderResult } from "./render";
import type { Score } from "./types";
import "./scoreView.css";

export type NoteMark = "correct" | "wrong" | "skipped" | "missed" | "current";

export interface ScoreViewProps {
  score: Score;
  partId: string;
  /** ScoreEvent ids where the cursor is (the next expected event); null = no cursor. */
  cursorEventIds: string[] | null;
  /** Marks keyed by ScoreNote id. */
  noteMarks: Record<string, NoteMark>;
  /** Selected written-measure range (inclusive), drawn as a subtle band. */
  selection: { first: number; last: number } | null;
  onMeasureClick?: (measure: number, extend: boolean) => void;
  zoom?: number;
  showLyrics?: boolean;
  showDynamics?: boolean;
  measureNumbers?: "system" | "every" | "off";
  cursorStyle?: "line" | "highlight" | "both";
  autoScroll?: boolean;
  colorCorrect?: boolean;
  label?: string;
}

type VF = typeof import("vexflow");

let vexflow: Promise<VF> | null = null;
function loadVexFlow(): Promise<VF> {
  vexflow ??= import("vexflow/bravura").then(async (mod) => {
    try {
      await document.fonts?.load?.("30px Bravura");
    } catch {
      // Draw anyway; spacing may be slightly off.
    }
    return mod as unknown as VF;
  });
  return vexflow;
}

/** Bumps on theme changes and on container width changes (≥ 16 px). */
function useRedrawTriggers(el: React.RefObject<HTMLDivElement | null>) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    const mo = typeof MutationObserver !== "undefined" ? new MutationObserver(bump) : null;
    mo?.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    mq?.addEventListener?.("change", bump);
    let lastW = el.current?.clientWidth ?? 0;
    let raf = 0;
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            const w = el.current?.clientWidth ?? 0;
            if (Math.abs(w - lastW) < 16) return;
            lastW = w;
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(bump);
          })
        : null;
    if (el.current) ro?.observe(el.current);
    return () => {
      mo?.disconnect();
      mq?.removeEventListener?.("change", bump);
      ro?.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [el]);
  return tick;
}

const MARK_CLASSES = ["mark-correct", "mark-wrong", "mark-skipped", "mark-missed", "mark-current", "mark-cursor"];

export function ScoreView({
  score,
  partId,
  cursorEventIds,
  noteMarks,
  selection,
  onMeasureClick,
  zoom = 1,
  showLyrics = true,
  showDynamics = true,
  measureNumbers = "system",
  cursorStyle = "both",
  autoScroll = true,
  colorCorrect = false,
  label = "Sheet music",
}: ScoreViewProps) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const cursorEl = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState<RenderResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const redraw = useRedrawTriggers(host);
  const plan = useMemo(() => planPart(score, partId, { showLyrics, showDynamics }), [score, partId, showLyrics, showDynamics]);

  // Full draw.
  useEffect(() => {
    let cancelled = false;
    const el = canvas.current;
    if (!el || !plan) return;
    loadVexFlow()
      .then((vf) => {
        if (cancelled || !canvas.current) return;
        const cs = getComputedStyle(canvas.current);
        const ink = cs.getPropertyValue("--text").trim() || cs.color || "#000";
        const lineInk = cs.getPropertyValue("--text-dim").trim() || ink;
        try {
          setDrawn(renderPlan(vf, canvas.current, plan, { scale: zoom, measureNumbers, ink, lineInk }));
          setError(null);
        } catch (e) {
          setDrawn(null);
          setError(String(e));
        }
      })
      .catch((e: unknown) => !cancelled && setError(String(e)));
    return () => {
      cancelled = true;
    };
  }, [plan, zoom, measureNumbers, redraw]);

  // Marks and cursor: restyle existing SVG.
  useLayoutEffect(() => {
    if (!drawn) return;
    for (const list of drawn.noteHeads.values()) for (const h of list) h.classList.remove(...MARK_CLASSES);
    for (const g of drawn.eventEls.values()) g.classList.remove(...MARK_CLASSES);
    for (const [id, mark] of Object.entries(noteMarks)) {
      if (mark === "correct" && !colorCorrect) continue;
      drawn.noteHeads.get(id)?.forEach((h) => h.classList.add(`mark-${mark}`));
    }
    if (cursorEventIds && cursorStyle !== "line") {
      for (const id of cursorEventIds) drawn.eventEls.get(id)?.classList.add("mark-cursor");
    }
  }, [drawn, noteMarks, colorCorrect, cursorEventIds, cursorStyle]);

  const cursor = useMemo(() => {
    if (!drawn || !cursorEventIds?.length || cursorStyle === "highlight") return null;
    const pos = cursorEventIds.map((id) => drawn.eventPos.get(id)).filter((p) => p !== undefined);
    if (!pos.length) return null;
    const x = Math.min(...pos.map((p) => p.x));
    return { x, top: pos[0].top, bottom: pos[0].bottom };
  }, [drawn, cursorEventIds, cursorStyle]);

  // Keep the cursor in view.
  useEffect(() => {
    if (!autoScroll || !drawn || !cursorEventIds?.length) return;
    const target = cursorEl.current ?? drawn.eventEls.get(cursorEventIds[0]);
    target?.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [autoScroll, drawn, cursor, cursorEventIds]);

  const bands = useMemo(() => {
    if (!drawn || !selection) return [];
    const out: { key: number; x: number; y: number; w: number; h: number }[] = [];
    for (let m = selection.first; m <= selection.last; m++) {
      const b = drawn.measures.get(m);
      if (b) out.push({ key: m, x: b.x, y: b.y, w: b.w, h: b.h });
    }
    return out;
  }, [drawn, selection]);

  const hit = (m: number) => ({
    onClick: (e: MouseEvent) => onMeasureClick?.(m, e.shiftKey),
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onMeasureClick?.(m, e.shiftKey);
      }
    },
  });

  return (
    <figure className="score-view" aria-label={label} ref={host}>
      <div className="score-view-stage" style={drawn ? { height: drawn.height } : undefined}>
        <div className="score-view-bands" aria-hidden="true">
          {bands.map((b) => (
            <div key={b.key} className="score-view-band" style={{ left: b.x, top: b.y, width: b.w, height: b.h }} />
          ))}
        </div>
        <div ref={canvas} className="score-view-canvas" />
        {cursor && (
          <div
            ref={cursorEl}
            className="score-view-cursor"
            aria-hidden="true"
            style={{ left: cursor.x - 2, top: cursor.top, height: cursor.bottom - cursor.top }}
          />
        )}
        {onMeasureClick && drawn && (
          <div className="score-view-hits">
            {[...drawn.measures.entries()].map(([m, b]) => {
              const info = score.measures[m];
              return (
                <div
                  key={m}
                  role="button"
                  tabIndex={0}
                  className="score-view-hit"
                  aria-label={`Measure ${info?.number ?? m + 1}`}
                  aria-pressed={selection ? m >= selection.first && m <= selection.last : false}
                  style={{ left: b.x, top: b.y, width: b.w, height: b.h }}
                  {...hit(m)}
                />
              );
            })}
          </div>
        )}
      </div>
      {!plan && <figcaption className="hint">This score has no parts to show.</figcaption>}
      {drawn && drawn.warnings > 0 && (
        <figcaption className="inline-warning">
          {drawn.warnings === 1 ? "1 measure" : `${drawn.warnings} measures`} could not be drawn.
        </figcaption>
      )}
      {error && <figcaption className="inline-warning">Notation could not be drawn: {error}</figcaption>}
    </figure>
  );
}
