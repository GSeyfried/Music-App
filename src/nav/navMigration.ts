// Stored-data migration for the Practice + Games merge (REQUESTS #20,
// 2026-12-09). Pure and free of settings imports so appSettings.migrateStored
// can call it on load. The live NavStore side (old "games" stacks and tab ids)
// is in ./navStore.ts (migrateNavSnapshot, toNavTab).

type SavedPage = { id: string; title: string; params?: Record<string, unknown> };

const isPage = (v: unknown): v is SavedPage =>
  !!v && typeof v === "object" && typeof (v as SavedPage).id === "string" && typeof (v as SavedPage).title === "string";

/**
 * `nav.lastActivity` kept one page per tab ({ practice, games }). Games is
 * Practice now: a saved Games page becomes Practice's when Practice has none;
 * when both exist, Practice's stays (it was the first tab, and the saved data
 * has no times to tell which was later). The "games" key is dropped either way.
 */
export function migrateLastActivity(value: unknown): Record<string, SavedPage> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>;
  if (!("games" in v)) return v as Record<string, SavedPage>;
  const { games, ...rest } = v;
  const out = rest as Record<string, SavedPage>;
  if (!isPage(out.practice) && isPage(games)) out.practice = games;
  return out;
}

/** Applies the merge's migrations to a parsed settings object (mutates and returns it). */
export function migrateLegacyNav(stored: Record<string, unknown>): Record<string, unknown> {
  if ("nav.lastActivity" in stored) {
    const next = migrateLastActivity(stored["nav.lastActivity"]);
    if (next) stored["nav.lastActivity"] = next;
  }
  return stored;
}
