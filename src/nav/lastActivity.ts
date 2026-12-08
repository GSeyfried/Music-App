// The last page opened in Practice and Games (`nav.lastActivity`), for the
// hubs' Continue cards. App.tsx calls persistLastActivity once; pages and hubs
// read it with useLastActivity(tab).

import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import type { NavPage, NavStore, NavTab } from "./navStore";

/** Tabs whose top page is remembered. */
export const LAST_ACTIVITY_TABS: readonly NavTab[] = ["practice", "games"];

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
export function useLastActivity(tab: NavTab): NavPage | null {
  return useAppSetting("nav.lastActivity")[tab] ?? null;
}
