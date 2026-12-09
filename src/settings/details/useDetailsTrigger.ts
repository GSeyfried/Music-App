// The ways into a setting's details (SETTING_EXPLAINERS.md 1.1): right-click
// (macOS Ctrl+click fires contextmenu too), long-press with touch, pen or
// mouse, and Shift+F10 / the ContextMenu key. Spread the returned handlers on
// the row. The innermost target wins: the row stops the event so a widget or
// panel menu around it doesn't open as well.

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import type { PopoverAnchor } from "../../components/ui/Popover";
import { getAppSetting } from "../appSettings";

/** Targets that keep their native right-click / press (text editing, colour picker). */
const EXCLUDED = 'input:not([type=range]):not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable=true]';
/** When the "something is coming" ring starts, before the long-press fires. */
export const LONG_PRESS_HINT_MS = 150;
/** How long the click after a long-press is swallowed for, if it comes at all. */
const SWALLOW_WINDOW_MS = 800;

export const isExcludedTarget = (t: EventTarget | null) => t instanceof Element && !!t.closest(EXCLUDED);

/** True when a pointer moved further than `slop` px from where it went down. Pure, for tests. */
export const movedBeyond = (x0: number, y0: number, x: number, y: number, slop: number) => Math.hypot(x - x0, y - y0) > slop;

/** Swallow the click that follows a fired long-press, so a ± or option isn't pressed too. */
function swallowNextClick() {
  const swallow = (e: Event) => {
    e.preventDefault();
    e.stopPropagation();
    window.removeEventListener("click", swallow, true);
  };
  window.addEventListener("click", swallow, true);
  setTimeout(() => window.removeEventListener("click", swallow, true), SWALLOW_WINDOW_MS);
}

export function useDetailsTrigger(open: (anchor: PopoverAnchor) => void, opts: { longPressMs?: number; enabled?: boolean } = {}) {
  const enabled = opts.enabled ?? true;
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout>; hint: ReturnType<typeof setTimeout>; id: number } | null>(null);
  const fired = useRef(false);
  const [pressing, setPressing] = useState(false);
  const openRef = useRef(open);
  openRef.current = open;

  const cancel = () => {
    if (press.current) {
      clearTimeout(press.current.timer);
      clearTimeout(press.current.hint);
      press.current = null;
    }
    setPressing(false);
  };
  useEffect(() => cancel, []);

  const mode = () => getAppSetting("settings.details.openOn");

  return {
    pressing,
    handlers: {
      onContextMenu: (e: MouseEvent) => {
        if (!enabled || isExcludedTarget(e.target)) return;
        const m = mode();
        if (m !== "both" && m !== "rightClick") {
          // Touch platforms fire contextmenu on a long press: don't show the webview menu then.
          if (fired.current) e.preventDefault();
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        if (fired.current) return; // the long-press already opened it
        openRef.current({ x: e.clientX, y: e.clientY });
      },
      onPointerDown: (e: PointerEvent) => {
        fired.current = false;
        if (!enabled || e.button !== 0 || isExcludedTarget(e.target)) return;
        const m = mode();
        if (m !== "both" && m !== "longPress") return;
        cancel();
        const ms = opts.longPressMs ?? getAppSetting("settings.details.longPressMs");
        const x = e.clientX;
        const y = e.clientY;
        press.current = {
          x,
          y,
          id: e.pointerId,
          hint: setTimeout(() => setPressing(true), Math.min(LONG_PRESS_HINT_MS, ms)),
          timer: setTimeout(() => {
            press.current = null;
            setPressing(false);
            fired.current = true;
            swallowNextClick();
            openRef.current({ x, y });
          }, ms),
        };
      },
      onPointerMove: (e: PointerEvent) => {
        const p = press.current;
        if (p && movedBeyond(p.x, p.y, e.clientX, e.clientY, getAppSetting("settings.details.longPressSlopPx"))) cancel();
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      onPointerLeave: cancel,
      onKeyDown: (e: KeyboardEvent) => {
        if (!enabled) return;
        if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
          e.preventDefault();
          e.stopPropagation();
          const row = e.currentTarget as Element;
          const el = row.firstElementChild ?? row;
          openRef.current({ element: el, placement: "below-start" });
        }
      },
    },
  };
}
