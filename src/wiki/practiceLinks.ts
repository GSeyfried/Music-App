// "Practise this": wiki links into the Practice catalog (src/nav/catalog.ts). Opening one
// applies the article's focus settings (when wiki.focusPractice is on), the Theory topic,
// then navigates to the tool, or pushes a Library item page so Back returns to the wiki.

import { findLibraryItem } from "../library/catalog";
import { catalogEntry, entryTab } from "../nav/catalog";
import type { NavStore } from "../nav/navStore";
import { getAppSetting, setAppSetting, setAppSettings } from "../settings/appSettings";
import { APP_DEFAULTS, SETTINGS, type AppSettings } from "../settings/registry";
import type { PracticeLink } from "./types";

/** Why a link would not open (null = fine). Used by the wiki integrity test. */
export function practiceLinkProblem(link: PracticeLink): string | null {
  const entry = catalogEntry(link.to);
  if (!entry) return `no Practice catalog entry "${link.to}"`;
  if (link.topic && link.to !== "theory") return `topic "${link.topic}" on a non-Theory link`;
  if (link.item) {
    if (entryTab(entry) !== "library") return `item "${link.item}" needs the Library entry`;
    if (!findLibraryItem(link.item)) return `no Library item "${link.item}"`;
  }
  const scaleId = link.params?.scaleId;
  if (typeof scaleId === "string" && !findLibraryItem(scaleId)) return `no Library scale "${scaleId}"`;
  for (const [id, value] of Object.entries(link.settings ?? {})) {
    if (!(id in APP_DEFAULTS)) return `unknown setting "${id}"`;
    const def = SETTINGS.find((s) => s.id === id);
    const allowed = def && "options" in def ? new Set(def.options.map((o) => o.value)) : null;
    const values = Array.isArray(value) ? value : [value];
    if (allowed && def && (def.kind === "choice" || def.kind === "multi") && values.some((v) => !allowed.has(String(v)))) return `setting "${id}": ${JSON.stringify(value)} is not one of its options`;
    const expected = typeof APP_DEFAULTS[id as keyof AppSettings];
    if (APP_DEFAULTS[id as keyof AppSettings] !== null && typeof value !== expected) return `setting "${id}" expects a ${expected}`;
  }
  return null;
}

export function openPracticeLink(nav: NavStore, link: PracticeLink): void {
  const entry = catalogEntry(link.to);
  if (!entry) return;
  if (link.settings && getAppSetting("wiki.focusPractice")) setAppSettings(link.settings);
  if (link.topic) setAppSetting("practice.theory.topic", link.topic);
  if (link.item) {
    const item = findLibraryItem(link.item);
    if (item) nav.push("library", { id: "item", title: item.title, params: { itemId: item.id } });
    return;
  }
  const tab = entryTab(entry);
  const page = { ...entry.page, params: link.params || entry.page.params ? { ...(entry.page.params ?? {}), ...(link.params ?? {}) } : undefined };
  if (!page.params) delete page.params;
  nav.navigate(tab, page.id === "hub" ? [] : [page]);
}

/** Hover text: where the link goes and what it changes. */
export function practiceLinkTitle(link: PracticeLink): string {
  const entry = catalogEntry(link.to);
  const where = link.item ? "Opens it in the Library" : `Opens ${entry?.title ?? link.to}`;
  return link.settings ? `${where}; focuses it on this article (wiki.focusPractice)` : where;
}
