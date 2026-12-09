// One page-layout model for every widget page (REQUESTS #6), generalised from
// Theory's panel layout: the order of a page's widgets, which are hidden, and
// which differ from their default width. Pure functions so every edit is
// testable; the UI (src/components/ui/Widgets.tsx, src/theory/TheoryPanel.tsx)
// saves the result under the page's key in the app setting `widgets.layouts`.
// Heights stay in `widgets.sizes` ("<page>:<widget>"), set by the resize corner.
//
// A saved layout only names what the user changed; `normalizeLayout` fills in
// the page's declared widgets, so a widget added in a later version shows up
// (at the end) and an unknown or duplicate id never breaks a page.

/** Saved width override: the widget's declared default is used when absent. */
export type WidgetWidth = "wide" | "half";

export interface PageLayout {
  /** Every declared widget id, in display order. */
  order: string[];
  hidden: string[];
  /** Only widgets whose width differs from their declared default. */
  widths: Record<string, WidgetWidth>;
}

/** What is stored per page (any part may be missing or damaged). */
export type StoredPageLayout = Partial<PageLayout>;
export type StoredLayouts = Record<string, StoredPageLayout>;

/** A widget a page declares (src/widgets/pageWidgets.ts). */
export interface WidgetDecl {
  id: string;
  label: string;
  /** Spans the full row by default. */
  wide?: boolean;
  /** False for widgets that must stay visible (default true). */
  hideable?: boolean;
  /** One line for the Esc dashboard. */
  blurb?: string;
}

const strings = (list: unknown, known: readonly string[]): string[] =>
  Array.isArray(list) ? [...new Set(list.filter((x): x is string => typeof x === "string" && known.includes(x)))] : [];

/** Repairs a saved layout against the page's declared ids (missing ids are appended in declared order). */
export function normalizeLayout(stored: unknown, ids: readonly string[]): PageLayout {
  const raw = stored && typeof stored === "object" && !Array.isArray(stored) ? (stored as Record<string, unknown>) : {};
  const order = strings(raw.order, ids);
  // Declared widgets the saved order lacks (new in this version) go at the end, in declared order.
  for (const id of ids) if (!order.includes(id)) order.push(id);
  const widths: Record<string, WidgetWidth> = {};
  if (raw.widths && typeof raw.widths === "object" && !Array.isArray(raw.widths)) {
    for (const [id, w] of Object.entries(raw.widths as Record<string, unknown>)) if (ids.includes(id) && (w === "wide" || w === "half")) widths[id] = w;
  }
  return { order, hidden: strings(raw.hidden, ids), widths };
}

/** The default layout for these ids. */
export const defaultLayout = (ids: readonly string[]): PageLayout => normalizeLayout(null, ids);

/** Moves `id` to just before `before` (or to the end when `before` is null). */
export function moveWidget(layout: PageLayout, id: string, before: string | null): PageLayout {
  if (id === before || !layout.order.includes(id)) return layout;
  const order = layout.order.filter((p) => p !== id);
  const at = before ? order.indexOf(before) : -1;
  order.splice(at < 0 ? order.length : at, 0, id);
  return { ...layout, order };
}

/**
 * Drop `dragged` onto `target`: onto a later widget it lands after it, onto an
 * earlier one before it (so a drop always moves it past the widget under the pointer).
 */
export function dropWidget(layout: PageLayout, dragged: string, target: string): PageLayout {
  const from = layout.order.indexOf(dragged);
  const to = layout.order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return layout;
  return moveWidget(layout, dragged, from < to ? (layout.order[to + 1] ?? null) : target);
}

/** Moves `id` one place earlier (-1) or later (+1) among `visible` (hidden widgets keep their places). */
export function stepWidget(layout: PageLayout, id: string, step: -1 | 1, visible: readonly string[]): PageLayout {
  const shown = layout.order.filter((p) => visible.includes(p));
  const i = shown.indexOf(id);
  const j = i + step;
  if (i < 0 || j < 0 || j >= shown.length) return layout;
  if (step < 0) return moveWidget(layout, id, shown[j]);
  // Just after the next visible widget (hidden ones after it keep their places).
  const order = layout.order.filter((p) => p !== id);
  order.splice(order.indexOf(shown[j]) + 1, 0, id);
  return { ...layout, order };
}

export const setHidden = (layout: PageLayout, id: string, hidden: boolean): PageLayout => ({
  ...layout,
  hidden: hidden ? [...new Set([...layout.hidden, id])] : layout.hidden.filter((p) => p !== id),
});

/** Sets `id`'s width; stores an override only when it differs from `defaultWide`. */
export function setWide(layout: PageLayout, id: string, wide: boolean, defaultWide: boolean): PageLayout {
  const widths = { ...layout.widths };
  if (wide === defaultWide) delete widths[id];
  else widths[id] = wide ? "wide" : "half";
  return { ...layout, widths };
}

export const isWide = (layout: PageLayout, id: string, defaultWide: boolean): boolean =>
  layout.widths[id] ? layout.widths[id] === "wide" : defaultWide;

/** Position of `id` in the layout (for CSS `order`); unknown ids sort last. */
export const orderOf = (layout: PageLayout, id: string): number => {
  const i = layout.order.indexOf(id);
  return i < 0 ? layout.order.length : i;
};

/** The stored form: drops parts equal to the default so a changed default still reaches the user. */
export function compactLayout(layout: PageLayout, ids: readonly string[]): StoredPageLayout {
  const out: StoredPageLayout = {};
  if (layout.order.join("\n") !== ids.join("\n")) out.order = layout.order;
  if (layout.hidden.length) out.hidden = layout.hidden;
  if (Object.keys(layout.widths).length) out.widths = layout.widths;
  return out;
}

// ---- Migration of the layouts stored before the shared model (2026-12-09) ----------------

/**
 * Old "practice:<widget>" keys (one scope for every Practice page) → the
 * pages and ids that hold that widget now. "pitch-curve" was shared by Sing
 * it back's result curve and the live pitch widget, so it maps to both.
 */
export const LEGACY_PRACTICE_WIDGETS: Record<string, [page: string, id: string][]> = {
  tuner: [["tuner", "tuner"]],
  chord: [["tuner", "chord"]],
  "pitch-curve": [
    ["tuner", "pitch"],
    ["sing-result", "pitch-curve"],
  ],
  "record-reference": [["sing", "record-reference"]],
  references: [["sing", "references"]],
  reference: [["sing-reference", "reference"]],
  attempt: [["sing-reference", "attempt"]],
  history: [["sing-reference", "history"]],
  result: [["sing-result", "result"]],
  feedback: [["sing-result", "feedback"]],
  "note-by-note": [["sing-result", "note-by-note"]],
  "scale-exercise": [["scales", "scale"]],
  "arpeggio-exercise": [["scales", "arpeggio"]],
};

const THEORY_PANELS = ["staff", "name", "piano", "sound"];
const THEORY_DEFAULT_WIDE = ["piano"];

const mapLegacyKey = (key: string): [string, string][] => {
  const [scope, id] = key.split(":");
  if (scope === "practice") return LEGACY_PRACTICE_WIDGETS[id] ?? [];
  return scope && id ? [[scope, id]] : [];
};

/**
 * Folds the old stored values into `widgets.layouts` (and re-keys
 * `widgets.sizes`): Theory's `practice.theory.layout`, the dashboard's
 * `widgets.hidden`, and the half/full width kept in `widgets.sizes`. A value
 * already under the new id wins. Mutates and returns `stored`.
 */
export function migrateLegacyLayouts(stored: Record<string, unknown>): Record<string, unknown> {
  const hasOld = "practice.theory.layout" in stored || "widgets.hidden" in stored || "widgets.sizes" in stored;
  if (!hasOld) return stored;
  const existing = stored["widgets.layouts"];
  const layouts: Record<string, Record<string, unknown>> =
    existing && typeof existing === "object" && !Array.isArray(existing) ? { ...(existing as Record<string, Record<string, unknown>>) } : {};
  const page = (key: string) => (layouts[key] = { ...(layouts[key] ?? {}) });
  const already = new Set(Object.keys(layouts));

  const theory = stored["practice.theory.layout"] as { order?: unknown; hidden?: unknown; wide?: unknown } | undefined;
  if (theory && typeof theory === "object" && !already.has("theory")) {
    const t = page("theory");
    const order = strings(theory.order, THEORY_PANELS);
    if (order.length) t.order = order;
    const hidden = strings(theory.hidden, THEORY_PANELS);
    if (hidden.length) t.hidden = hidden;
    if (Array.isArray(theory.wide)) {
      const wide = strings(theory.wide, THEORY_PANELS);
      const widths: Record<string, WidgetWidth> = {};
      for (const p of THEORY_PANELS) {
        const isWideNow = wide.includes(p);
        if (isWideNow !== THEORY_DEFAULT_WIDE.includes(p)) widths[p] = isWideNow ? "wide" : "half";
      }
      if (Object.keys(widths).length) t.widths = widths;
    }
  }
  delete stored["practice.theory.layout"];

  const hidden = stored["widgets.hidden"];
  if (Array.isArray(hidden)) {
    for (const key of hidden) {
      if (typeof key !== "string") continue;
      for (const [p, id] of mapLegacyKey(key)) {
        if (already.has(p)) continue;
        const l = page(p);
        const list = Array.isArray(l.hidden) ? (l.hidden as string[]) : [];
        if (!list.includes(id)) l.hidden = [...list, id];
      }
    }
  }
  delete stored["widgets.hidden"];

  const sizes = stored["widgets.sizes"];
  if (sizes && typeof sizes === "object" && !Array.isArray(sizes)) {
    const next: Record<string, { height: number }> = {};
    for (const [key, raw] of Object.entries(sizes as Record<string, unknown>)) {
      if (!raw || typeof raw !== "object") continue;
      const { height, wide } = raw as { height?: unknown; wide?: unknown };
      for (const [p, id] of mapLegacyKey(key)) {
        if (typeof height === "number" && Number.isFinite(height) && height > 0) next[`${p}:${id}`] = { height: Math.round(height) };
        // Theory kept width in its layout (above); dashboard widgets kept an override here.
        if (typeof wide === "boolean" && p !== "theory" && !already.has(p)) {
          const l = page(p);
          l.widths = { ...((l.widths as Record<string, WidgetWidth>) ?? {}), [id]: wide ? "wide" : "half" };
        }
      }
    }
    stored["widgets.sizes"] = next;
  }
  if (Object.keys(layouts).length) stored["widgets.layouts"] = layouts;
  return stored;
}
