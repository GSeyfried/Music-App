// Page-specific shortcuts for the shortcut sheet. A page registers its keys
// while it is mounted (usePageShortcuts); the sheet lists them first, above
// the app-wide groups. The page still owns its own key handler; this table is
// only what the sheet shows, so keep the two next to each other in the page.

import { useEffect, useSyncExternalStore } from "react";

export interface PageShortcut {
  keys: string[];
  label: string;
}

export interface PageShortcutGroup {
  /** Section heading in the sheet, e.g. "Theory". */
  title: string;
  list: PageShortcut[];
}

let groups: PageShortcutGroup[] = [];
let visibleGroups: PageShortcutGroup[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const mergeGroups = () => {
  const merged: PageShortcutGroup[] = [];
  for (const group of groups) {
    const existing = merged.find((item) => item.title === group.title);
    if (existing) existing.list.push(...group.list);
    else merged.push({ title: group.title, list: [...group.list] });
  }
  visibleGroups = merged;
};

export function registerPageShortcuts(group: PageShortcutGroup): () => void {
  groups = [...groups, group];
  mergeGroups();
  emit();
  return () => {
    groups = groups.filter((g) => g !== group);
    mergeGroups();
    emit();
  };
}

/** Registrations with the same page heading are one section in the sheet/dashboard. */
export const pageShortcutGroups = (): readonly PageShortcutGroup[] => visibleGroups;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function usePageShortcutGroups(): readonly PageShortcutGroup[] {
  return useSyncExternalStore(subscribe, pageShortcutGroups, pageShortcutGroups);
}

/** Register `list` under `title` while the calling component is mounted. `list` is compared by content. */
export function usePageShortcuts(title: string, list: PageShortcut[]): void {
  const key = JSON.stringify(list);
  useEffect(() => registerPageShortcuts({ title, list: JSON.parse(key) as PageShortcut[] }), [title, key]);
}

const MODIFIERS = new Set(["Shift", "⌘", "Cmd", "Ctrl", "Alt", "⌥", "Option"]);
const NAMED: Record<string, string> = { Space: " ", Enter: "enter", Tab: "tab", Esc: "escape", "⌫": "backspace", "↑": "arrowup", "↓": "arrowdown", "←": "arrowleft", "→": "arrowright" };

/** Keys (lower-cased `KeyboardEvent.key` values) claimed by the registered page groups. */
export function claimedKeys(list: readonly PageShortcutGroup[] = pageShortcutGroups()): Set<string> {
  const out = new Set<string>();
  for (const g of list)
    for (const s of g.list)
      for (const k of s.keys) {
        if (MODIFIERS.has(k)) continue;
        const range = /^(.)[–-](.)$/.exec(k);
        if (range) {
          for (let c = range[1].charCodeAt(0); c <= range[2].charCodeAt(0); c++) out.add(String.fromCharCode(c).toLowerCase());
        } else out.add(NAMED[k] ?? k.toLowerCase());
      }
  return out;
}

/**
 * True when the current page registered this key, so app-wide single-key shortcuts
 * (looper R/S/M/1–8, D for settings, Space play/stop) step aside for it.
 * Escape, ? and ⌘-chords are never claimed: they stay app-wide.
 */
export function pageClaimsKey(e: { key: string; metaKey?: boolean; ctrlKey?: boolean }): boolean {
  if (e.metaKey || e.ctrlKey || e.key === "Escape" || e.key === "?") return false;
  return claimedKeys().has(e.key.toLowerCase());
}
