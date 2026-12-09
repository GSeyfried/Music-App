// Where each setting lives in the settings UI (docs/projects/settings/README.md
// "Three places"):
//   1. Settings sheet (basic): devices, start/stop, monitoring, and registry
//      entries marked `basic`.
//   2. Advanced settings: a window with one tab per area; every registry entry
//      that is not `internal` appears in exactly one tab.
//   3. Page options: the Options button on a page shows its frequently used
//      ("advanced" tier) settings, with a link to that page's full tab.

import type { NavTab } from "../nav/navStore";
import { SETTINGS, type SettingDef } from "./registry";

export type SettingsTabId = "audio" | "tuner" | "make" | "practice" | "games" | "general" | "diagnostics";

export interface SettingsTab {
  id: SettingsTabId;
  label: string;
  /** Registry categories shown in this tab, in order. */
  categories: string[];
}

export const SETTINGS_TABS: SettingsTab[] = [
  { id: "audio", label: "Audio & MIDI", categories: ["Audio input", "Noise reduction"] },
  { id: "tuner", label: "Tuner", categories: [] },
  { id: "make", label: "Play & Produce", categories: ["Looper", "Loop display", "New tracks", "Studio", "Produce", "Effects", "Effect defaults", "Pocket"] },
  { id: "practice", label: "Practice", categories: ["Practice", "Practice scales", "Sheet music", "Theory trainer"] },
  { id: "games", label: "Games", categories: ["Games", "Groove", "Pitch Catcher"] },
  { id: "general", label: "General", categories: ["Appearance", "Navigation", "Digital keyboard colors"] },
  { id: "diagnostics", label: "Diagnostics", categories: [] },
];

const MAPPED = new Set(SETTINGS_TABS.flatMap((t) => t.categories));

/** Visible (non-internal) registry entries for a tab, grouped by category. Unmapped categories land in General. */
export function tabSections(tab: SettingsTabId): { category: string; defs: SettingDef[] }[] {
  const visible = SETTINGS.filter((s) => s.tier !== "internal");
  const t = SETTINGS_TABS.find((x) => x.id === tab)!;
  const categories = [...t.categories];
  if (tab === "general") {
    for (const s of visible) if (!MAPPED.has(s.category) && !categories.includes(s.category)) categories.push(s.category);
  }
  return categories
    .map((category) => ({ category, defs: visible.filter((s) => s.category === category) }))
    .filter((g) => g.defs.length > 0);
}

/** Registry entries on the basic settings sheet. */
export const basicSettings = (): SettingDef[] => SETTINGS.filter((s) => s.basic && s.tier !== "internal");

/** Page options: the registry categories a page's Options button shows, and the tab its "All settings" link opens. */
export interface PageOptions {
  categories: string[];
  tab: SettingsTabId;
}

export const PAGE_OPTIONS: Partial<Record<NavTab, Record<string, PageOptions>>> = {
  practice: {
    sing: { categories: ["Practice"], tab: "practice" },
    "sing-reference": { categories: ["Practice"], tab: "practice" },
    "sing-result": { categories: ["Practice"], tab: "practice" },
    scales: { categories: ["Practice scales"], tab: "practice" },
    sheet: { categories: ["Sheet music"], tab: "practice" },
    // Theory has its own Options in the corner of the page (topic-aware); see TheoryTrainer.tsx.
    tuner: { categories: [], tab: "tuner" },
  },
  games: {
    glider: { categories: ["Games"], tab: "games" },
    catcher: { categories: ["Pitch Catcher"], tab: "games" },
    groove: { categories: ["Groove"], tab: "games" },
  },
};

export const pageOptions = (tab: NavTab, pageId: string | null | undefined): PageOptions | null =>
  (pageId && PAGE_OPTIONS[tab]?.[pageId]) || null;
