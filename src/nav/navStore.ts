// Per-tab navigation state, outside React (same pattern as ProjectStore:
// immutable snapshot + subscribe, read with useSyncExternalStore).
//
// Each top tab opens on its hub (an empty stack). Deeper pages push onto that
// tab's stack. `tabOpensTo` decides what switching back to a tab shows:
//   "resume"  the page you left it on
//   "hub"     its hub (the stack is cleared on switch)
// Re-selecting the tab that is already active returns to its hub (App.tsx
// skips the call when `nav.retapTabGoesToHub` is off). App.tsx passes a getter
// for the `nav.tabOpensTo` setting.
//
// Cross-tab links (the only calls that would become deep links if the app
// were ever split, COHESION.md):
//   store.navigate("practice", [{ id: "sheet", title: "Sheet music", params: { workId } }]);
//   store.selectTab("studio");
// A page reads its params with useNavPage(tab).page?.params. Keep params
// JSON-serialisable: practice/games pages are saved as nav.lastActivity.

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
  private views: Partial<Record<NavTab, string>> = {};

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

  /**
   * Wave 1 bridge: which sub-view a tab's root shows while it is still one
   * page with an in-page switch (Practice Lab's activity). Read by the page
   * needs table; kept across tab switches. Removed once Practice has a hub.
   */
  hubView(tab: NavTab): string | undefined {
    return this.views[tab];
  }

  setHubView(tab: NavTab, view: string): void {
    if (this.views[tab] === view) return;
    this.views = { ...this.views, [tab]: view };
    for (const listener of this.listeners) listener();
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
