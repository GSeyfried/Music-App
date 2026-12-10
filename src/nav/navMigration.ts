// Stored-data migrations for Practice navigation. The live NavStore side
// (old "games" stacks and tab ids) is in ./navStore.ts.

import { entryForPage, type PracticeView } from "./catalog";

type SavedPage = { id: string; title: string; params?: Record<string, unknown> };

const isPage = (v: unknown): v is SavedPage =>
  !!v && typeof v === "object" && typeof (v as SavedPage).id === "string" && typeof (v as SavedPage).title === "string";

/**
 * `nav.lastActivity` used to keep one Practice page (and, before the tab
 * merge, one Games page). Continue is now per Sing / Play / Read view. Fold
 * the one legacy page into the first catalog view that owns its tool. A new
 * view-specific entry always wins, and old Games is only a fallback.
 */
export function migrateLastActivity(value: unknown): Record<string, SavedPage> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>;
  const out = Object.fromEntries(Object.entries(v).filter(([key, page]) => key.startsWith("practice.") && isPage(page))) as Record<string, SavedPage>;
  const legacy = isPage(v.practice) ? v.practice : isPage(v.games) ? v.games : null;
  if (legacy) {
    const view = entryForPage(legacy)?.views[0];
    if (view && !out[`practice.${view}`]) out[`practice.${view}`] = legacy;
  }
  return out;
}

export const lastActivityKey = (view: PracticeView) => `practice.${view}`;

/** Applies the merge's migrations to a parsed settings object (mutates and returns it). */
export function migrateLegacyNav(stored: Record<string, unknown>): Record<string, unknown> {
  if ("nav.lastActivity" in stored) {
    const next = migrateLastActivity(stored["nav.lastActivity"]);
    if (next) stored["nav.lastActivity"] = next;
  }
  return stored;
}
