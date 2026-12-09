// The app's one popover: a small floating layer anchored at a point (a
// right-click) or an element (a button, a widget). Everything that floats
// over the page and closes on Escape or a click outside uses it: context
// menus, widget and panel settings, page Options, the View/Panels menus and
// setting details.
//
// - Rendered in a portal on <body> at the top z-index, so no card's overflow
//   or stacking context can clip it.
// - Kept on screen (clamped to the viewport) and scrollable when taller.
// - Popovers stack: only the topmost one reacts to Escape or an outside
//   press, so a details popover opened from a panel's settings closes alone.
// - Focus moves inside on open, Tab is trapped (dialogs), and focus returns to
//   where it was when the popover closes. While open it owns the keyboard:
//   key events stop here so page shortcuts don't fire underneath.
// - Optional: drag by any child marked `data-popover-drag`; CSS resize from
//   the corner, with the final size reported on close.

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type PopoverPlacement = "below-start" | "below-end" | "inside-end";

export type PopoverAnchor = { x: number; y: number } | { element: Element; placement?: PopoverPlacement };

/** Viewport margin kept around a popover. */
export const POPOVER_MARGIN_PX = 8;

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// ---- Stack: only the topmost popover handles Escape and outside presses ----

// Ordered by a sequence number taken at first render: a nested popover renders
// after its parent, though its effects run first.
let seq = 0;
const stack: number[] = [];
const isTop = (token: number) => stack.length > 0 && Math.max(...stack) === token;
/** Number of open popovers (tests, and callers that must not open a second layer). */
export const openPopoverCount = () => stack.length;

/**
 * True for events from inside a popover. Page key handlers that listen in
 * the capture phase run before the popover can stop the event, so they
 * check this and leave the key to the popover.
 */
export const isInPopover = (target: EventTarget | null) => target instanceof Element && !!target.closest(".popover");

/** Keep a box of `w`×`h` at (`left`, `top`) inside a `vw`×`vh` viewport. Pure, for tests. */
export function clampToViewport(left: number, top: number, w: number, h: number, vw: number, vh: number, margin = POPOVER_MARGIN_PX) {
  return {
    left: Math.max(margin, Math.min(left, vw - w - margin)),
    top: Math.max(margin, Math.min(top, vh - h - margin)),
  };
}

/** Where a popover of width `w` starts for an anchor, before clamping. Pure, for tests. */
export function anchorPoint(
  anchor: { x: number; y: number } | { rect: { left: number; right: number; top: number; bottom: number }; placement?: PopoverPlacement },
  w: number,
): { left: number; top: number } {
  if ("x" in anchor) return { left: anchor.x, top: anchor.y };
  const r = anchor.rect;
  switch (anchor.placement ?? "below-start") {
    case "below-end":
      return { left: r.right - w, top: r.bottom + 4 };
    case "inside-end":
      // Over the element, near its top-right corner (widget settings, #9).
      return { left: r.right - w - POPOVER_MARGIN_PX, top: r.top + 36 };
    default:
      return { left: r.left, top: r.bottom + 4 };
  }
}

export interface PopoverProps {
  /** Accessible name (ignored when `labelledBy` is given). */
  label: string;
  labelledBy?: string;
  anchor: PopoverAnchor;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  role?: "dialog" | "menu";
  /** Move focus to the first control on open (default true). Menus focus their own item. */
  autoFocus?: boolean;
  /** Keep Tab inside (default: true for dialogs). */
  trapFocus?: boolean;
  /** Where focus goes on close when the element focused at open is gone. */
  returnFocus?: Element | null;
  /** Width in px (CSS can also set it). */
  width?: number;
  height?: number;
  /** Presses on this element are not "outside" (the button that toggles the popover). */
  ignore?: Element | null;
  resizable?: boolean;
  /** Called on close with the final size when the user resized it. */
  onResized?: (size: { width: number; height: number }) => void;
  onKeyDown?: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  style?: CSSProperties;
}

export function Popover({
  label,
  labelledBy,
  anchor,
  onClose,
  children,
  className,
  role = "dialog",
  autoFocus = true,
  trapFocus = role === "dialog",
  returnFocus,
  width,
  height,
  ignore,
  resizable = false,
  onResized,
  onKeyDown,
  style,
}: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [token] = useState(() => ++seq);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [dragged, setDragged] = useState(false);
  const opener = useRef<Element | null>(typeof document !== "undefined" ? document.activeElement : null);
  const close = useRef(onClose);
  close.current = onClose;
  const resized = useRef(onResized);
  resized.current = onResized;
  const returnTo = useRef(returnFocus);
  returnTo.current = returnFocus;

  // Join the stack; on leaving, give focus back.
  useLayoutEffect(() => {
    stack.push(token);
    const el = ref.current;
    const start = el ? { w: el.offsetWidth, h: el.offsetHeight } : null;
    return () => {
      const i = stack.indexOf(token);
      if (i >= 0) stack.splice(i, 1);
      if (el && start && resized.current && (el.offsetWidth !== start.w || el.offsetHeight !== start.h) && el.offsetWidth > 0) {
        resized.current({ width: el.offsetWidth, height: el.offsetHeight });
      }
      const active = document.activeElement;
      if (!active || active === document.body || (el && el.contains(active)) || !active.isConnected) {
        const target = opener.current?.isConnected ? opener.current : returnTo.current?.isConnected ? returnTo.current : null;
        (target as HTMLElement | null)?.focus?.({ preventScroll: true });
      }
    };
  }, [token]);

  // Position (re-run when the anchor moves), unless the user dragged it.
  const anchorKey = "x" in anchor ? `${anchor.x},${anchor.y}` : anchor.element;
  const placement = "x" in anchor ? undefined : anchor.placement;
  useLayoutEffect(() => {
    if (dragged) return;
    const place = () => {
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const w = r.width || width || 0;
      const at = "x" in anchor ? anchorPoint(anchor, w) : anchorPoint({ rect: anchor.element.getBoundingClientRect(), placement }, w);
      setPos(clampToViewport(at.left, at.top, w, r.height, window.innerWidth, window.innerHeight));
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorKey, placement, dragged, width]);

  useEffect(() => {
    if (!autoFocus) return;
    const el = ref.current;
    if (!el) return;
    const first = el.querySelector<HTMLElement>("[data-autofocus]") ?? el.querySelector<HTMLElement>(FOCUSABLE);
    (first ?? el).focus({ preventScroll: true });
  }, [autoFocus]);

  // Outside press and Escape (when focus is outside the popover), topmost only.
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!isTop(token)) return;
      const t = e.target as Node;
      if (ref.current?.contains(t) || (ignore && ignore.contains(t))) return;
      close.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented || !isTop(token)) return;
      if (ref.current?.contains(e.target as Node)) return; // handled by onKeyDown below
      e.preventDefault();
      close.current();
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("keydown", onKey);
    };
  }, [token, ignore]);

  const handleKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    // The popover owns the keyboard: nothing reaches page shortcuts underneath.
    e.stopPropagation();
    if (e.defaultPrevented) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close.current();
      return;
    }
    if (e.key === "Tab" && trapFocus && ref.current) {
      const items = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => !x.hasAttribute("hidden"));
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === ref.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  // Drag by any child marked data-popover-drag (not its buttons).
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const handle = (e.target as Element).closest("[data-popover-drag]");
    if (!handle || (e.target as Element).closest("button, input, select, textarea, a") || e.button !== 0) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX - r.left;
    const dy = e.clientY - r.top;
    const move = (ev: PointerEvent) => {
      setDragged(true);
      setPos(clampToViewport(ev.clientX - dx, ev.clientY - dy, r.width, r.height, window.innerWidth, window.innerHeight));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    e.preventDefault();
  };

  const node = (
    <div
      ref={ref}
      className={["popover", className].filter(Boolean).join(" ")}
      role={role}
      aria-label={labelledBy ? undefined : label}
      aria-labelledby={labelledBy}
      aria-modal={role === "dialog" ? false : undefined}
      tabIndex={-1}
      data-resizable={resizable || undefined}
      style={{
        left: pos?.left ?? 0,
        top: pos?.top ?? 0,
        visibility: pos ? undefined : "hidden",
        width,
        height,
        ...style,
      }}
      onKeyDown={handleKey}
      onPointerDown={onPointerDown}
      onContextMenu={(e) => {
        // No webview menu on the popover itself; text fields keep copy/paste.
        if (!(e.target as Element).closest("input, textarea, [contenteditable=true]")) e.preventDefault();
      }}
    >
      {children}
    </div>
  );
  return createPortal(node, document.body);
}
