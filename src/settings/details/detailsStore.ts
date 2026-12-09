// Which setting's details popover is open (SETTING_EXPLAINERS.md 1.2: one
// at a time; opening another replaces it). The row that opened it renders
// the popover, matched by its instance key, so the popover sits in the
// row's React tree (enclosing-menu context, widget popover stacking).

import { useSyncExternalStore } from "react";
import type { PopoverAnchor } from "../../components/ui/Popover";

export interface OpenDetails {
  /** The opening row's instance key (useId). */
  key: string;
  settingId: string;
  anchor: PopoverAnchor;
}

let current: OpenDetails | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openSettingDetails(next: OpenDetails) {
  current = next;
  emit();
}

export function closeSettingDetails(key?: string) {
  if (!current || (key && current.key !== key)) return;
  current = null;
  emit();
}

export const openDetails = () => current;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useOpenDetails(): OpenDetails | null {
  return useSyncExternalStore(subscribe, openDetails, openDetails);
}
