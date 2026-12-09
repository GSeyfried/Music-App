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
//   store.navigate("practice", [{ id: "sheet", title: "Play along", params: { workId } }]);
//   store.selectTab("studio");
// A page reads its params with useNavPage(tab).page?.params. Keep params
// JSON-serialisable: Practice pages are saved as nav.lastActivity.
//
// REQUESTS #20 (2026-12-09): the Games tab merged into Practice (Sing / Play /
// Read views, src/nav/catalog.ts). Game page ids (glider, catcher, rapid,
// wave, groove, beats, pulse, rhythm-assessment) are unchanged and now live on
// the practice stack. "games" is still accepted everywhere a tab is taken
// (LegacyNavTab): it means "practice", so old deep links, saved Continue
// cards and callers keep working (./navMigration.ts).

export type NavTab = "studio" | "produce" | "practice" | "library";
export const NAV_TABS: readonly NavTab[] = ["studio", "produce", "practice", "library"];

/** A tab id as older code and saved data may name it ("games" = "practice"). */
export type LegacyNavTab = NavTab | "games";

/** The tab a possibly-legacy id names now. */
export const toNavTab = (tab: LegacyNavTab): NavTab => (tab === "games" ? "practice" : tab);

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
  initialTab?: LegacyNavTab;
  /** Stacks to start with (e.g. restored); old "games" stacks are folded into Practice (migrateNavSnapshot). */
  initialStacks?: Partial<Record<LegacyNavTab, readonly NavPage[]>>;
  /** A fixed value, or a getter read on every tab switch (e.g. a settings lookup). */
  tabOpensTo?: TabOpensTo | (() => TabOpensTo);
}

const emptyStacks = (): Record<NavTab, readonly NavPage[]> => ({
  studio: [],
  produce: [],
  practice: [],
  library: [],
});

/**
 * A snapshot from before the merge (it may carry a "games" stack or have
 * "games" active) → today's. The merged Practice stack is the one you were
 * on: Games' when Games was active, else Practice's, else (Practice empty)
 * Games' — so resume and Back keep working. Pure; tested.
 */
export function migrateNavSnapshot(old: { active: LegacyNavTab; stacks: Partial<Record<LegacyNavTab, readonly NavPage[]>> }): NavSnapshot {
  const stacks = { ...emptyStacks() };
  for (const t of NAV_TABS) if (old.stacks[t]) stacks[t] = [...old.stacks[t]!];
  const games = old.stacks.games ?? [];
  if (games.length && (old.active === "games" || stacks.practice.length === 0)) stacks.practice = [...games];
  return { active: toNavTab(old.active), stacks };
}

export class NavStore {
  private snapshot: NavSnapshot;
  private listeners = new Set<() => void>();
  private opensTo: TabOpensTo | (() => TabOpensTo);

  constructor(options: NavStoreOptions = {}) {
    this.snapshot = migrateNavSnapshot({ active: options.initialTab ?? "studio", stacks: { ...emptyStacks(), ...(options.initialStacks ?? {}) } });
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
  current(tab: LegacyNavTab = this.snapshot.active): NavPage | null {
    const stack = this.snapshot.stacks[toNavTab(tab)];
    return stack.length ? stack[stack.length - 1] : null;
  }

  selectTab(legacy: LegacyNavTab): void {
    const tab = toNavTab(legacy);
    const { active, stacks } = this.snapshot;
    // An old "switch to Games" after pushing a game page: already there, keep the page.
    if (legacy === "games" && active === "practice") return;
    if (tab === active) {
      this.reset(tab);
      return;
    }
    const clear = this.tabOpensTo() === "hub" && stacks[tab].length > 0;
    this.commit({ active: tab, stacks: clear ? { ...stacks, [tab]: [] } : stacks });
  }

  push(legacy: LegacyNavTab, page: NavPage): void {
    const tab = toNavTab(legacy);
    const { stacks } = this.snapshot;
    this.setStack(tab, [...stacks[tab], page]);
  }

  /** Pop one page from a tab (the active tab by default). No-op at the hub. */
  back(legacy: LegacyNavTab = this.snapshot.active): void {
    const tab = toNavTab(legacy);
    const stack = this.snapshot.stacks[tab];
    if (stack.length) this.setStack(tab, stack.slice(0, -1));
  }

  /** Keep the first `depth` pages of a tab's stack (0 = hub). */
  popTo(legacy: LegacyNavTab, depth: number): void {
    const tab = toNavTab(legacy);
    const stack = this.snapshot.stacks[tab];
    if (depth < stack.length) this.setStack(tab, stack.slice(0, Math.max(0, depth)));
  }

  reset(tab: LegacyNavTab): void {
    this.popTo(tab, 0);
  }

  /** Cross-tab deep link: activate `tab` and replace its stack with `pages`. */
  navigate(legacy: LegacyNavTab, pages: readonly NavPage[]): void {
    const tab = toNavTab(legacy);
    this.commit({ active: tab, stacks: { ...this.snapshot.stacks, [tab]: [...pages] } });
  }

  /** Replace a tab's stack without changing the active tab (pages that mirror their own state). */
  replace(legacy: LegacyNavTab, pages: readonly NavPage[]): void {
    const tab = toNavTab(legacy);
    const stack = this.snapshot.stacks[tab];
    const same = (a: NavPage, b: NavPage) => a.id === b.id && a.title === b.title && JSON.stringify(a.params ?? null) === JSON.stringify(b.params ?? null);
    if (stack.length === pages.length && stack.every((p, i) => same(p, pages[i]))) return;
    this.setStack(tab, [...pages]);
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
