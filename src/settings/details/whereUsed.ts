// "Where it is used" links in setting details (SETTING_EXPLAINERS.md 1.3.6):
// a SETTINGS_INDEX "Connected element" entry is matched to the page it names
// (practical cases only: the practice tools, games and the library), the
// popover closes, the page opens, and the setting's own control on it (any
// [data-setting-id] row outside a dialog) is scrolled to and flashed.
// Entries that name no page (engine fields, internal plumbing) stay text.

import type { NavPage, NavTab } from "../../nav/navStore";

export interface WhereUsedTarget {
  tab: NavTab;
  pages: NavPage[];
}

/** First match wins; more specific names first. */
const PAGES: [RegExp, NavTab, NavPage | null][] = [
  [/Tuner & range|\bTuner\b|Steady/i, "practice", { id: "tuner", title: "Tuner & range" }],
  [/Voice check|Range Finder/i, "practice", { id: "voice", title: "Voice check" }],
  [/Scales?\b|arpeggio/i, "practice", { id: "scales", title: "Scales & arpeggios" }],
  [/Sing it back|Practice Lab|Pitch curve/i, "practice", { id: "sing", title: "Sing it back" }],
  [/Falling notes/i, "practice", { id: "learn", title: "Play along: Falling notes" }],
  [/Play along|Sheet music/i, "practice", { id: "sheet", title: "Play along: Sheet music" }],
  [/Theory/i, "practice", { id: "theory", title: "Theory" }],
  [/Pitch Glider|\bGlider\b/i, "practice", { id: "glider", title: "Pitch Glider" }],
  [/Pitch Catcher/i, "practice", { id: "catcher", title: "Pitch Catcher" }],
  [/Rapid Fire/i, "practice", { id: "rapid", title: "Rapid Fire" }],
  [/Reading games|\bWave\b/i, "practice", { id: "wave", title: "Wave" }],
  [/Beat Lab/i, "practice", { id: "beats", title: "GROOVE · Beat Lab" }],
  [/Pulse Gap/i, "practice", { id: "pulse", title: "GROOVE · Pulse Gap" }],
  [/Beat Practice|\bGroove\b/i, "practice", { id: "groove", title: "GROOVE · Beat Practice" }],
  [/\bLibrary\b/i, "library", null],
];

/** The page a "where used" entry names, or null (pure; tested). Engine fields (`engine …`) never link. */
export function whereUsedTarget(entry: string): WhereUsedTarget | null {
  if (/^engine\b/i.test(entry.trim())) return null;
  for (const [re, tab, page] of PAGES) if (re.test(entry)) return { tab, pages: page ? [page] : [] };
  return null;
}

export const FLASH_CLASS = "setting-flash";
export const FLASH_MS = 1400;

/** Scroll to and flash the setting's control outside any dialog, waiting up to `waitMs` for the page to render it. */
export function flashSetting(id: string, waitMs = 1500): void {
  if (typeof document === "undefined") return;
  const start = performance.now();
  const tryOnce = () => {
    const el = [...document.querySelectorAll<HTMLElement>(`[data-setting-id="${id.replace(/"/g, "")}"]`)].find((e) => !e.closest("[role=dialog]"));
    if (!el) {
      if (performance.now() - start < waitMs) requestAnimationFrame(tryOnce);
      return;
    }
    el.scrollIntoView?.({ block: "center", behavior: "smooth" });
    el.classList.remove(FLASH_CLASS);
    void el.offsetWidth;
    el.classList.add(FLASH_CLASS);
    setTimeout(() => el.classList.remove(FLASH_CLASS), FLASH_MS);
  };
  requestAnimationFrame(tryOnce);
}
