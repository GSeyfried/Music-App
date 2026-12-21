// Where each setting lives in the settings UI (docs/projects/settings/README.md
// "Three places"):
//   1. Settings sheet (basic): devices, start/stop, monitoring, and registry
//      entries marked `basic`.
//   2. Advanced settings: a window with one tab per area; every registry entry
//      that is not `internal` appears in exactly one tab.
//   3. Page options: the Options button on a page shows every user-facing
//      setting that applies to that activity, plus its relevant input setup.
//      The link to the full area tab remains for cross-activity settings.

import { toNavTab, type LegacyNavTab, type NavTab } from "../nav/navStore";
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
  { id: "tuner", label: "Tuner", categories: ["Tuner", "Pitch detection"] },
  { id: "make", label: "Play & Produce", categories: ["Looper", "Loop display", "New tracks", "Studio", "Produce", "Effects", "Effect defaults"] },
  { id: "practice", label: "Practice", categories: ["Practice", "Falling notes", "Practice scales", "Sheet music", "Theory trainer"] },
  { id: "games", label: "Games", categories: ["Games", "Groove", "Pitch Catcher", "Reading games"] },
  { id: "general", label: "General", categories: ["Appearance", "Navigation", "Reports", "Widgets & details", "Keyboard and staff", "Digital keyboard colors"] },
  { id: "diagnostics", label: "Diagnostics", categories: [] },
];

/**
 * Categories whose settings only the Pocket iOS app reads (from its own
 * UserDefaults, apps/pocket-ios PocketSettings.swift). They stay in the
 * registry and index but are not shown on desktop, where they do nothing.
 */
export const DESKTOP_HIDDEN_CATEGORIES: readonly string[] = ["Pocket"];

const MAPPED = new Set([...SETTINGS_TABS.flatMap((t) => t.categories), ...DESKTOP_HIDDEN_CATEGORIES]);

/** Visible (non-internal) registry entries for a tab, grouped by category. Unmapped categories land in General. */
export function tabSections(tab: SettingsTabId): { category: string; defs: SettingDef[] }[] {
  const visible = SETTINGS.filter((s) => s.tier !== "internal" && !DESKTOP_HIDDEN_CATEGORIES.includes(s.category));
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
export const basicSettings = (): SettingDef[] =>
  SETTINGS.filter((s) => s.basic && s.tier !== "internal" && !DESKTOP_HIDDEN_CATEGORIES.includes(s.category));

/** Page options: the registry categories a page's Options button shows, and the tab its "All settings" link opens. */
export interface PageOptions {
  categories: string[];
  tab: SettingsTabId;
  /** Hardware input panels that are directly relevant to this activity. */
  inputs?: ("microphone" | "midi")[];
  /** Tuner configuration is engine-owned rather than part of SETTINGS. */
  tuner?: boolean;
}

export const PAGE_OPTIONS: Partial<Record<NavTab, Record<string, PageOptions>>> = {
  practice: {
    sing: { categories: ["Practice"], tab: "practice", inputs: ["microphone"] },
    "sing-reference": { categories: ["Practice"], tab: "practice", inputs: ["microphone"] },
    "sing-result": { categories: ["Practice"], tab: "practice", inputs: ["microphone"] },
    scales: { categories: ["Practice scales"], tab: "practice", inputs: ["microphone"] },
    sheet: { categories: ["Sheet music"], tab: "practice", inputs: ["microphone", "midi"] },
    // Theory has its own topic-aware Options control; it still handles its input gate in-page.
    voice: { categories: [], tab: "practice", inputs: ["microphone"] },
    tuner: { categories: ["Tuner", "Pitch detection"], tab: "tuner", inputs: ["microphone"], tuner: true },
    // Games (merged into Practice, REQUESTS #20); their settings stay on the Games settings tab.
    glider: { categories: ["Games"], tab: "games", inputs: ["microphone"] },
    catcher: { categories: ["Pitch Catcher"], tab: "games" },
    groove: { categories: ["Groove"], tab: "games", inputs: ["microphone", "midi"] },
    beats: { categories: ["Groove"], tab: "games", inputs: ["microphone", "midi"] },
    pulse: { categories: ["Groove"], tab: "games", inputs: ["microphone", "midi"] },
    rapid: { categories: ["Reading games"], tab: "games", inputs: ["microphone", "midi"] },
    wave: { categories: ["Reading games"], tab: "games", inputs: ["microphone", "midi"] },
    defence: { categories: ["Reading games"], tab: "games", inputs: ["microphone", "midi"] },
  },
};

export const pageOptions = (tab: LegacyNavTab, pageId: string | null | undefined): PageOptions | null =>
  (pageId && PAGE_OPTIONS[toNavTab(tab)]?.[pageId]) || null;
