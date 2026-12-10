// App-wide Cmd+K search over the Practice catalog and global settings registry.

import { SETTINGS, type SettingDef } from "../settings/registry";
import { CATALOG, type CatalogEntry } from "./catalog";

export type GlobalSearchResult =
  | { kind: "tool"; id: string; title: string; description: string; score: number; entry: CatalogEntry }
  | { kind: "setting"; id: string; title: string; description: string; score: number; setting: SettingDef };

const normalize = (value: string) => value.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

/** Lower is better; null means not every query word matched. */
export function searchRank(query: string, title: string, description: string, extras: readonly string[] = []): number | null {
  const q = normalize(query).trim();
  if (!q) return 20;
  const words = q.split(/\s+/).filter(Boolean);
  const name = normalize(title);
  const detail = normalize([description, ...extras].join(" "));
  if (!words.every((word) => name.includes(word) || detail.includes(word))) return null;
  if (name === q) return 0;
  if (name.startsWith(q)) return 1;
  if (name.split(/\s+/).some((word) => word.startsWith(q))) return 2;
  if (name.includes(q)) return 3;
  return 4 + words.filter((word) => !name.includes(word)).length;
}

export function globalSearchResults(
  query: string,
  catalog: readonly CatalogEntry[] = CATALOG,
  settings: readonly SettingDef[] = SETTINGS,
): GlobalSearchResult[] {
  const results: GlobalSearchResult[] = [];
  for (const entry of catalog) {
    const score = searchRank(query, entry.title, entry.blurb, entry.keywords ?? []);
    if (score !== null) results.push({ kind: "tool", id: `tool:${entry.id}`, title: entry.title, description: entry.blurb, score, entry });
  }
  for (const setting of settings) {
    const score = searchRank(query, setting.label, setting.description, [setting.id, setting.category]);
    if (score !== null) results.push({ kind: "setting", id: `setting:${setting.id}`, title: setting.label, description: setting.description, score, setting });
  }
  return results.sort((a, b) => a.score - b.score || (a.kind === b.kind ? 0 : a.kind === "tool" ? -1 : 1) || a.title.localeCompare(b.title));
}
