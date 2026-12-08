// The Library tab's "browse for" filter: set by an activity's "Browse
// library…" button (Pitch Glider's course picker) just before it navigates to
// the Library hub, so the hub shows only items that activity can open. The hub
// is an empty nav stack (no params), so this tiny module store carries it.
// Cleared from the hub ("Show everything") or once an item is used.

import { useSyncExternalStore } from "react";
import type { LibraryUse } from "./types";

let current: LibraryUse | null = null;
const listeners = new Set<() => void>();

export function libraryBrowseFor(): LibraryUse | null {
  return current;
}

export function setLibraryBrowseFor(use: LibraryUse | null): void {
  if (current === use) return;
  current = use;
  for (const l of [...listeners]) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The activity the Library is currently browsing for, or null for everything. */
export function useLibraryBrowseFor(): LibraryUse | null {
  return useSyncExternalStore(subscribe, libraryBrowseFor, libraryBrowseFor);
}
