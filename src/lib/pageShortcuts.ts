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
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function registerPageShortcuts(group: PageShortcutGroup): () => void {
  groups = [...groups, group];
  emit();
  return () => {
    groups = groups.filter((g) => g !== group);
    emit();
  };
}

export const pageShortcutGroups = (): readonly PageShortcutGroup[] => groups;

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
