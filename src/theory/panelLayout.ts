// Theory panel layout (the one saved layout): order, hidden and full-width panels.
// Pure functions so every edit is testable; the UI writes the result to
// `practice.theory.layout`.

import type { TheoryLayout, TheoryPanelId } from "../settings/registry";

export const ALL_PANELS: TheoryPanelId[] = ["staff", "name", "piano", "sound"];
export const DEFAULT_LAYOUT: TheoryLayout = { order: ["staff", "name", "piano", "sound"], hidden: [], wide: ["piano"] };

/** Repairs a saved layout (missing/unknown/duplicate ids) so the page always renders. */
export function normalizeLayout(layout: Partial<TheoryLayout> | null | undefined): TheoryLayout {
  const valid = (list: unknown): TheoryPanelId[] => (Array.isArray(list) ? [...new Set(list.filter((x): x is TheoryPanelId => ALL_PANELS.includes(x as TheoryPanelId)))] : []);
  const order = valid(layout?.order);
  for (const p of ALL_PANELS) if (!order.includes(p)) order.push(p);
  return { order, hidden: valid(layout?.hidden), wide: Array.isArray(layout?.wide) ? valid(layout?.wide) : [...DEFAULT_LAYOUT.wide] };
}

/** Moves `id` to just before `before` (or to the end when `before` is null). */
export function movePanel(layout: TheoryLayout, id: TheoryPanelId, before: TheoryPanelId | null): TheoryLayout {
  if (id === before) return layout;
  const order = layout.order.filter((p) => p !== id);
  const at = before ? order.indexOf(before) : -1;
  order.splice(at < 0 ? order.length : at, 0, id);
  return { ...layout, order };
}

/** Moves `id` one place earlier (-1) or later (+1) among the visible panels. */
export function stepPanel(layout: TheoryLayout, id: TheoryPanelId, step: -1 | 1, visible: TheoryPanelId[]): TheoryLayout {
  const shown = layout.order.filter((p) => visible.includes(p));
  const i = shown.indexOf(id);
  const j = i + step;
  if (i < 0 || j < 0 || j >= shown.length) return layout;
  return step < 0 ? movePanel(layout, id, shown[j]) : movePanel(layout, id, shown[j + 1] ?? null);
}

export const setHidden = (layout: TheoryLayout, id: TheoryPanelId, hidden: boolean): TheoryLayout => ({
  ...layout,
  hidden: hidden ? [...new Set([...layout.hidden, id])] : layout.hidden.filter((p) => p !== id),
});

export const setWide = (layout: TheoryLayout, id: TheoryPanelId, wide: boolean): TheoryLayout => ({
  ...layout,
  wide: wide ? [...new Set([...layout.wide, id])] : layout.wide.filter((p) => p !== id),
});
