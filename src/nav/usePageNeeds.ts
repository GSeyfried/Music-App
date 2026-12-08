// The active tab's top page and its needs (src/nav/pages.ts), re-evaluated
// when the page, the root's view or a setting a predicate reads changes.

import { useSyncExternalStore } from "react";
import { useAppSetting } from "../settings/appSettings";
import { useNav, useNavStore } from "./NavContext";
import type { NavTab } from "./navStore";
import { PAGE_NEEDS_SETTINGS, pageNeeds, type ResolvedPageNeeds } from "./pages";

export interface ActivePage {
  tab: NavTab;
  /** The top page's id, or "hub". */
  pageId: string;
  needs: ResolvedPageNeeds;
}

export function useActivePage(): ActivePage {
  const { snapshot } = useNav();
  const store = useNavStore();
  const tab = snapshot.active;
  const getView = () => store.hubView(tab);
  const hubView = useSyncExternalStore(store.subscribe, getView, getView);
  // Subscribe to every setting the predicates read (a fixed list, so the hook order is stable).
  for (const id of PAGE_NEEDS_SETTINGS) useAppSetting(id);
  const stack = snapshot.stacks[tab];
  const top = stack.length ? stack[stack.length - 1] : null;
  return { tab, pageId: top?.id ?? "hub", needs: pageNeeds(tab, top?.id ?? null, { params: top?.params, hubView }) };
}
