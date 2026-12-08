// Recently opened library items, most recent first, over the internal
// "library.recent" app setting (string[] of library ids).

import { APP_DEFAULTS } from "../settings/registry";

import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import type { LibraryItem } from "./types";

/** How many recent ids are kept. PENDING: registry row if it should be tunable. */
export const LIBRARY_RECENT_CAP = APP_DEFAULTS["library.recentCap"];

/** `list` with `id` moved to the front, deduplicated and capped. Pure. */
export function withRecent(list: readonly string[], id: string, cap = LIBRARY_RECENT_CAP): string[] {
  return [id, ...list.filter((existing) => existing !== id)].slice(0, Math.max(0, cap));
}

/** Record that an item was opened. */
export function pushRecent(id: string) {
  if (!id || id === "free") return;
  const current = getAppSetting("library.recent");
  if (current[0] === id) return;
  setAppSetting("library.recent", withRecent(current, id));
}

export function clearRecent() {
  setAppSetting("library.recent", []);
}

/** Recent ids, most recent first. */
export function useRecent(): string[] {
  return useAppSetting("library.recent");
}

/** Resolve recent ids against a catalog, dropping ids no longer present (deleted references/works). */
export function recentItems(ids: readonly string[], items: readonly LibraryItem[]): LibraryItem[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
