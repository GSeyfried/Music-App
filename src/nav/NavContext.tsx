import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { NavStore, toNavTab, type LegacyNavTab, type NavPage, type NavSnapshot, type NavStoreOptions } from "./navStore";

const NavCtx = createContext<NavStore | null>(null);

export function NavProvider({
  children,
  store: given,
  options,
}: {
  children: ReactNode;
  store?: NavStore;
  /** Used only when no `store` is given; read once on mount. */
  options?: NavStoreOptions;
}) {
  const [own] = useState(() => new NavStore(options));
  const store = given ?? own;
  return <NavCtx.Provider value={store}>{children}</NavCtx.Provider>;
}

export function useNavStore(): NavStore {
  const store = useContext(NavCtx);
  if (!store) throw new Error("nav hooks must be used inside <NavProvider>");
  return store;
}

/** The store, or null outside a NavProvider (shared widgets used in tests or other shells). */
export function useOptionalNavStore(): NavStore | null {
  return useContext(NavCtx);
}

/** The store (for actions) plus the current snapshot (re-renders on change). */
export function useNav(): { store: NavStore; snapshot: NavSnapshot } {
  const store = useNavStore();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return { store, snapshot };
}

/** One tab's stack and its top page (null at the hub). */
export function useNavPage(legacy: LegacyNavTab): { stack: readonly NavPage[]; page: NavPage | null; atHub: boolean } {
  const store = useNavStore();
  const tab = toNavTab(legacy);
  const get = () => store.getSnapshot().stacks[tab];
  const stack = useSyncExternalStore(store.subscribe, get, get);
  return { stack, page: stack.length ? stack[stack.length - 1] : null, atHub: stack.length === 0 };
}
