// Esc with nothing open (REQUESTS #6 "dashboard esc items"): on a page with
// widgets, Esc shows the page dashboard instead of going back, per
// `nav.escAction` (dashboard | back). The page's WidgetsProvider registers its
// opener while mounted; the app's Esc handler (components/Shortcuts.tsx) asks
// here first and falls back to `nav.escGoesBack`.

import { getAppSetting } from "../settings/appSettings";

type Opener = () => void;

let openers: Opener[] = [];

/** Register the current page's dashboard while it is mounted (the latest page wins). */
export function registerEscDashboard(open: Opener): () => void {
  openers = [...openers, open];
  return () => {
    openers = openers.filter((o) => o !== open);
  };
}

export const hasEscDashboard = () => openers.length > 0;

/** Opens the page dashboard when Esc should (setting on, a page registered). True when it did. */
export function openEscDashboard(): boolean {
  if (getAppSetting("nav.escAction") !== "dashboard") return false;
  const open = openers[openers.length - 1];
  if (!open) return false;
  open();
  return true;
}
