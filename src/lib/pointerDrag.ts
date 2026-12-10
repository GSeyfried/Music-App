// One window-level pointer drag: the shared mechanics behind popover moving,
// widget resizing and the Explain panel's width handle.

export interface PointerDragHandlers {
  /** Called on every move with the offset from where the drag started. */
  move: (dx: number, dy: number, event: PointerEvent) => void;
  /** Called once when the pointer is released or the drag is cancelled. */
  end?: (cancelled: boolean) => void;
}

/**
 * Start tracking a drag from a pointerdown. Listens on `window` so the drag
 * keeps going when the pointer leaves the handle, and removes its listeners on
 * pointerup or pointercancel. Returns a function that stops the drag early.
 */
export function startPointerDrag(start: { clientX: number; clientY: number }, handlers: PointerDragHandlers): () => void {
  const x0 = start.clientX;
  const y0 = start.clientY;
  const move = (ev: PointerEvent) => handlers.move(ev.clientX - x0, ev.clientY - y0, ev);
  const finish = (cancelled: boolean) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    handlers.end?.(cancelled);
  };
  const up = () => finish(false);
  const cancel = () => finish(true);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  return () => finish(true);
}
