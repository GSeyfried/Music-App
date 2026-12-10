// Shared VexFlow plumbing for every staff view (notation/Staff, score/ScoreView,
// theory/TheoryStaff, games/BeatNotation, games/ReadingNotation): one lazy
// loader, one redraw hook and one load/draw/error hook (useVexFlowDraw).
// Stave building (ink, decoration, barlines, beams, ties) is stave.ts.

import { useEffect, useState, type DependencyList, type RefObject } from "react";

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

export interface VexFlowDrawOptions<T extends HTMLElement> {
  /**
   * Runs synchronously when the effect fires, before VexFlow is loaded (clear
   * the host, hold its height). Return false to skip drawing (nothing to show);
   * VexFlow is then not loaded.
   */
  prepare?: (el: T) => boolean | void;
  /** Element whose width/theme changes trigger a redraw (default: the host). */
  watch?: RefObject<HTMLElement | null>;
}

/**
 * Load VexFlow and draw into `host` whenever `deps`, the theme or the width
 * change. A draw that throws (or a failed load) is reported as the returned
 * error message; a later successful draw clears it. Every staff view uses this
 * instead of its own cancelled flag and error state.
 */
export function useVexFlowDraw<T extends HTMLElement>(
  host: RefObject<T | null>,
  draw: (vf: VF, el: T) => void,
  deps: DependencyList,
  options: VexFlowDrawOptions<T> = {},
): string | null {
  const [error, setError] = useState<string | null>(null);
  const redraw = useRedrawTriggers(options.watch ?? host);
  useEffect(() => {
    let cancelled = false;
    const el = host.current;
    if (!el) return;
    if (options.prepare?.(el) === false) return;
    loadVexFlow()
      .then((vf) => {
        if (cancelled || !host.current) return;
        draw(vf, host.current);
        setError(null);
      })
      .catch((e: unknown) => !cancelled && setError(String(e)));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- callers list what their draw reads
  }, [...deps, redraw]);
  return error;
}
