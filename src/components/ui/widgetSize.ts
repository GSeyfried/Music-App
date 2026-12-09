// Widget and panel sizes (backlog #7): the corner handle changes a widget's
// height in px and snaps its width between one and two grid columns, the
// same "wide" model as Theory's panel layout (panelLayout.ts). Sizes are
// saved per widget in the app setting `widgets.sizes`, keyed
// "<scope>:<id>" (e.g. "practice:tuner", "theory:piano"). Pure, for tests.

export interface WidgetSize {
  /** Card height in CSS px; absent = natural height. */
  height?: number;
  /** One or two columns; absent = the widget's own default. */
  wide?: boolean;
}

export type WidgetSizes = Record<string, WidgetSize>;

export interface ResizeLimits {
  minHeight: number;
  maxHeight: number;
  /** Horizontal drag that flips between one and two columns. */
  wideSnapPx: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Repairs a saved value so bad data never breaks a page. */
export function normalizeWidgetSizes(value: unknown): WidgetSizes {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: WidgetSizes = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const size: WidgetSize = {};
    if (typeof r.height === "number" && Number.isFinite(r.height) && r.height > 0) size.height = Math.round(r.height);
    if (typeof r.wide === "boolean") size.wide = r.wide;
    if (size.height !== undefined || size.wide !== undefined) out[key] = size;
  }
  return out;
}

/** The size after dragging the corner by (dx, dy) from `start`. */
export function resizeFromDrag(start: { height: number; wide: boolean }, dx: number, dy: number, limits: ResizeLimits): { height: number; wide: boolean } {
  const height = Math.round(clamp(start.height + dy, limits.minHeight, limits.maxHeight));
  let wide = start.wide;
  if (!start.wide && dx >= limits.wideSnapPx) wide = true;
  else if (start.wide && dx <= -limits.wideSnapPx) wide = false;
  return { height, wide };
}

/** Keyboard resize on the handle: arrows up/down change height, left/right width. */
export function resizeFromKey(
  start: { height: number; wide: boolean },
  key: string,
  stepPx: number,
  limits: ResizeLimits,
): { height: number; wide: boolean } | null {
  switch (key) {
    case "ArrowUp":
      return { height: Math.round(clamp(start.height - stepPx, limits.minHeight, limits.maxHeight)), wide: start.wide };
    case "ArrowDown":
      return { height: Math.round(clamp(start.height + stepPx, limits.minHeight, limits.maxHeight)), wide: start.wide };
    case "ArrowLeft":
      return { height: start.height, wide: false };
    case "ArrowRight":
      return { height: start.height, wide: true };
    default:
      return null;
  }
}

export function withSize(sizes: WidgetSizes, key: string, size: WidgetSize | null): WidgetSizes {
  const next = { ...sizes };
  if (size === null || (size.height === undefined && size.wide === undefined)) delete next[key];
  else next[key] = size;
  return next;
}
