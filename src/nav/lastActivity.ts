// The last page opened in Practice (`nav.lastActivity`), for the hub's
// Continue card. App.tsx calls persistLastActivity once; the hub reads it with
// useLastActivity(tab). Games merged into Practice (REQUESTS #20); a saved
// "games" entry is folded in on load (./navMigration.ts).

import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { toNavTab, type LegacyNavTab, type NavPage, type NavStore, type NavTab } from "./navStore";

/** Tabs whose top page is remembered. */
export const LAST_ACTIVITY_TABS: readonly NavTab[] = ["practice"];

const same = (a: NavPage | undefined, b: NavPage) =>
  !!a && a.id === b.id && a.title === b.title && JSON.stringify(a.params ?? null) === JSON.stringify(b.params ?? null);

/** Save each tracked tab's top page whenever it changes to a non-hub page. Returns the unsubscribe. */
export function persistLastActivity(store: NavStore): () => void {
  const save = () => {
    const stacks = store.getSnapshot().stacks;
    for (const tab of LAST_ACTIVITY_TABS) {
      const stack = stacks[tab];
      const top = stack[stack.length - 1];
      if (!top) continue;
      const saved = getAppSetting("nav.lastActivity");
      if (same(saved[tab], top)) continue;
      const page: NavPage = { id: top.id, title: top.title, ...(top.params ? { params: top.params } : {}) };
      setAppSetting("nav.lastActivity", { ...saved, [tab]: page });
    }
  };
  return store.subscribe(save);
}

/** The last non-hub page opened in `tab`, or null. Open it with store.navigate(tab, [page]). */
export function useLastActivity(tab: LegacyNavTab): NavPage | null {
  return useAppSetting("nav.lastActivity")[toNavTab(tab)] ?? null;
}
