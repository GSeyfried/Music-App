// The last page opened in each Practice view (`nav.lastActivity`), for the
// hub's Sing / Play / Read Continue cards. App.tsx calls
// persistLastActivity once; old single entries migrate in ./navMigration.ts.

import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import { entryForPage, type PracticeView } from "./catalog";
import { lastActivityKey } from "./navMigration";
import type { NavPage, NavStore } from "./navStore";

const same = (a: NavPage | undefined, b: NavPage) =>
  !!a && a.id === b.id && a.title === b.title && JSON.stringify(a.params ?? null) === JSON.stringify(b.params ?? null);

/** Save Practice's top page under the view it was opened from. Returns the unsubscribe. */
export function persistLastActivity(store: NavStore): () => void {
  const save = () => {
    const stack = store.getSnapshot().stacks.practice;
    const top = stack[stack.length - 1];
    if (!top) return;
    const entry = entryForPage(top);
    if (!entry) return;
    const selected = getAppSetting("practice.hub.view");
    const view = selected !== "all" && entry.views.includes(selected) ? selected : entry.views[0];
    const key = lastActivityKey(view);
    const saved = getAppSetting("nav.lastActivity");
    if (same(saved[key], top)) return;
    const page: NavPage = { id: top.id, title: top.title, ...(top.params ? { params: top.params } : {}) };
    setAppSetting("nav.lastActivity", { ...saved, [key]: page });
  };
  return store.subscribe(save);
}

/** The last non-hub page opened from `view`, or null. */
export function useLastActivity(view: PracticeView): NavPage | null {
  return useAppSetting("nav.lastActivity")[lastActivityKey(view)] ?? null;
}
