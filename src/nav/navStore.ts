// Per-tab navigation state, outside React (same pattern as ProjectStore:
// immutable snapshot + subscribe, read with useSyncExternalStore).
//
// Each top tab opens on its hub (an empty stack). Deeper pages push onto that
// tab's stack. `tabOpensTo` decides what switching back to a tab shows:
//   "resume"  the page you left it on
//   "hub"     its hub (the stack is cleared on switch)
// Re-selecting the tab that is already active always returns to its hub.
// The value will come from the `nav.tabOpensTo` setting once registered.

export type NavTab = "studio" | "produce" | "practice" | "games" | "library";
export const NAV_TABS: readonly NavTab[] = ["studio", "produce", "practice", "games", "library"];

export type TabOpensTo = "resume" | "hub";

export interface NavPage {
  id: string;
  title: string;
  params?: Record<string, unknown>;
}

export interface NavSnapshot {
  active: NavTab;
  stacks: Readonly<Record<NavTab, readonly NavPage[]>>;
}

export interface NavStoreOptions {
  initialTab?: NavTab;
  /** A fixed value, or a getter read on every tab switch (e.g. a settings lookup). */
  tabOpensTo?: TabOpensTo | (() => TabOpensTo);
}

const emptyStacks = (): Record<NavTab, readonly NavPage[]> => ({
  studio: [],
  produce: [],
  practice: [],
  games: [],
  library: [],
});

export class NavStore {
  private snapshot: NavSnapshot;
  private listeners = new Set<() => void>();
  private opensTo: TabOpensTo | (() => TabOpensTo);

  constructor(options: NavStoreOptions = {}) {
    this.snapshot = { active: options.initialTab ?? "studio", stacks: emptyStacks() };
    this.opensTo = options.tabOpensTo ?? "resume";
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): NavSnapshot => this.snapshot;

  /** Change the tab-switch behaviour later (e.g. when the setting changes). */
  setTabOpensTo(value: TabOpensTo | (() => TabOpensTo)): void {
    this.opensTo = value;
  }

  tabOpensTo(): TabOpensTo {
    return typeof this.opensTo === "function" ? this.opensTo() : this.opensTo;
  }

  /** The top page of a tab's stack, or null at its hub. */
  current(tab: NavTab = this.snapshot.active): NavPage | null {
    const stack = this.snapshot.stacks[tab];
    return stack.length ? stack[stack.length - 1] : null;
  }

  selectTab(tab: NavTab): void {
    const { active, stacks } = this.snapshot;
    if (tab === active) {
      this.reset(tab);
      return;
    }
    const clear = this.tabOpensTo() === "hub" && stacks[tab].length > 0;
    this.commit({ active: tab, stacks: clear ? { ...stacks, [tab]: [] } : stacks });
  }

  push(tab: NavTab, page: NavPage): void {
    const { stacks } = this.snapshot;
    this.setStack(tab, [...stacks[tab], page]);
  }

  /** Pop one page from a tab (the active tab by default). No-op at the hub. */
  back(tab: NavTab = this.snapshot.active): void {
    const stack = this.snapshot.stacks[tab];
    if (stack.length) this.setStack(tab, stack.slice(0, -1));
  }

  /** Keep the first `depth` pages of a tab's stack (0 = hub). */
  popTo(tab: NavTab, depth: number): void {
    const stack = this.snapshot.stacks[tab];
    if (depth < stack.length) this.setStack(tab, stack.slice(0, Math.max(0, depth)));
  }

  reset(tab: NavTab): void {
    this.popTo(tab, 0);
  }

  /** Cross-tab deep link: activate `tab` and replace its stack with `pages`. */
  navigate(tab: NavTab, pages: readonly NavPage[]): void {
    this.commit({ active: tab, stacks: { ...this.snapshot.stacks, [tab]: [...pages] } });
  }

  private setStack(tab: NavTab, stack: readonly NavPage[]): void {
    this.commit({ ...this.snapshot, stacks: { ...this.snapshot.stacks, [tab]: stack } });
  }

  private commit(next: NavSnapshot): void {
    const prev = this.snapshot;
    if (next.active === prev.active && NAV_TABS.every((t) => next.stacks[t] === prev.stacks[t])) return;
    this.snapshot = next;
    for (const listener of this.listeners) listener();
  }
}
