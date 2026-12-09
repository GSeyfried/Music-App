// Shared VexFlow plumbing for every staff view (notation/Staff, score/ScoreView,
// theory/TheoryStaff, games/BeatNotation): one lazy loader and one redraw
// hook. Stave building (ink, decoration, barlines, beams, ties) is stave.ts.

import { useEffect, useState, type RefObject } from "react";

export type VF = typeof import("vexflow");

let vexflow: Promise<VF> | null = null;

/**
 * VexFlow with its bundled Bravura font, once the font is ready: glyph widths
 * are measured from the font, so drawing earlier misplaces stems and spacing.
 * Loaded lazily and only once for the whole app.
 */
export function loadVexFlow(): Promise<VF> {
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

/**
 * A counter that bumps when the theme changes (data-theme on <html>, or the
 * OS colour scheme) or the container's width changes by ≥ 16 px. Put it in
 * the draw effect's dependencies.
 */
export function useRedrawTriggers(el: RefObject<HTMLElement | null>): number {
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
