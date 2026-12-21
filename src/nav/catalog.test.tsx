// REQUESTS #20: the Practice catalog (one table for hub, search and nav), the
// Games → Practice navigation migration, and the hub's views, filters and search.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { GAME_PAGES } from "../games/GamePages";
import { getAppSetting, migrateStored, resetAppSettings, setAppSetting } from "../settings/appSettings";
import { pageDecl } from "../widgets/pageWidgets";
import { CATALOG, entryForPage, entryTab, galleryEntries, matchesSearch, PRACTICE_VIEWS, STANDALONE_WIDGETS } from "./catalog";
import { migrateLastActivity } from "./navMigration";
import { migrateNavSnapshot, NAV_TABS, NavStore } from "./navStore";
import { PAGE_NEEDS } from "./pages";
import { pageOptions } from "../settings/settingsTabs";

beforeEach(() => resetAppSettings());

describe("catalog integrity", () => {
  it("has unique ids; every entry is in at least one view and opens a page that exists", () => {
    const ids = CATALOG.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const e of CATALOG) {
      expect(e.views.length, `${e.id} has no view`).toBeGreaterThan(0);
      for (const v of e.views) expect(PRACTICE_VIEWS).toContain(v);
      expect(e.title && e.blurb, `${e.id} needs a title and blurb`).toBeTruthy();
      expect(e.needs.length, `${e.id} needs`).toBeGreaterThan(0);
      const tab = entryTab(e);
      expect(NAV_TABS).toContain(tab);
      expect(PAGE_NEEDS[tab][e.page.id], `${e.id}: page "${e.page.id}" is not in PAGE_NEEDS.${tab}`).toBeTruthy();
    }
  });

  it("every view has tools; every game page and live widget has a card", () => {
    for (const v of PRACTICE_VIEWS) expect(CATALOG.some((e) => e.views.includes(v))).toBe(true);
    for (const id of Object.keys(GAME_PAGES)) expect(CATALOG.some((e) => entryTab(e) === "practice" && e.page.id === id), `game ${id}`).toBe(true);
    for (const w of STANDALONE_WIDGETS) {
      expect(CATALOG.some((e) => e.kind === "widget" && e.page.params?.widget === w), `widget ${w}`).toBe(true);
      expect(pageDecl(`widget-${w}`)?.widgets.map((x) => x.id)).toEqual([w]);
    }
  });

  it("maps today's pages into Sing / Play / Read as agreed", () => {
    const inView = (v: string) => CATALOG.filter((e) => e.views.includes(v as never)).map((e) => e.id);
    expect(inView("sing")).toEqual(expect.arrayContaining(["sing", "scales", "tuner", "steady", "voice", "glider", "catcher"]));
    expect(inView("play")).toEqual(expect.arrayContaining(["learn", "learn-practice", "learn-fundamentals", "sheet", "groove", "beats", "pulse", "rhythm-assessment"]));
    expect(inView("read")).toEqual(expect.arrayContaining(["theory", "rapid", "wave", "defence", "library"]));
    expect(catalogTitle("library")).toBe("Library");
  });

  it("finds the entry for a nav page, telling shared page ids apart by params", () => {
    expect(entryForPage({ id: "tuner", title: "Tuner & range" })?.id).toBe("tuner");
    expect(entryForPage({ id: "tuner", title: "Steady", params: { tab: "steady" } })?.id).toBe("steady");
    expect(entryForPage({ id: "widget", title: "Live chord", params: { widget: "chord" } })?.id).toBe("widget-chord");
    expect(entryForPage({ id: "nope", title: "?" })).toBeNull();
  });

  it("game pages keep their contextual Options", () => {
    for (const id of ["glider", "catcher", "groove", "beats", "pulse", "rapid", "wave"]) expect(pageOptions("practice", id), id).toBeTruthy();
  });
});

const catalogTitle = (id: string) => CATALOG.find((e) => e.id === id)?.title;

describe("gallery query", () => {
  it("filters by view and kind; All lists everything; no kinds = all kinds", () => {
    const ids = (q: Parameters<typeof galleryEntries>[0]) => galleryEntries(q).map((e) => e.id);
    expect(ids({ view: "all", kinds: [], search: "" })).toHaveLength(CATALOG.length);
    expect(ids({ view: "read", kinds: ["game"], search: "" })).toEqual(["rapid", "wave", "defence"]);
    expect(ids({ view: "sing", kinds: ["widget"], search: "" })).toEqual(["widget-tuner", "widget-pitch"]);
    expect(ids({ view: "play", kinds: ["tool", "game", "widget"], search: "" })).not.toContain("glider");
  });

  it("search matches every word in title, blurb and keywords, across views unless turned off", () => {
    const glider = CATALOG.find((e) => e.id === "glider")!;
    expect(matchesSearch(glider, "glider")).toBe(true);
    expect(matchesSearch(glider, "VOICE walls")).toBe(true);
    expect(matchesSearch(glider, "voice drums")).toBe(false);
    expect(galleryEntries({ view: "read", kinds: [], search: "glider" }).map((e) => e.id)).toEqual(["glider"]);
    expect(galleryEntries({ view: "read", kinds: [], search: "glider", searchAllViews: false })).toEqual([]);
  });
});

describe("navigation migration (Games → Practice)", () => {
  it("old \"games\" calls land on the Practice stack and Back returns to the Practice home", () => {
    const store = new NavStore();
    store.navigate("games", [{ id: "glider", title: "Pitch Glider" }]);
    expect(store.getSnapshot().active).toBe("practice");
    expect(store.current("practice")?.id).toBe("glider");
    expect(store.current("games")?.id).toBe("glider");
    store.push("games", { id: "catcher", title: "Pitch Catcher" });
    store.back("games");
    expect(store.current()?.id).toBe("glider");
    // An old push-then-selectTab("games") from a Practice page keeps the page.
    store.selectTab("games");
    expect(store.current()?.id).toBe("glider");
    store.back();
    expect(store.current()).toBeNull();
  });

  it("migrates a snapshot with a Games stack: the active one wins, else Practice's, else Games'", () => {
    const g = [{ id: "glider", title: "Pitch Glider" }];
    const p = [{ id: "theory", title: "Theory" }];
    expect(migrateNavSnapshot({ active: "games", stacks: { games: g, practice: p } })).toMatchObject({ active: "practice", stacks: { practice: g } });
    expect(migrateNavSnapshot({ active: "practice", stacks: { games: g, practice: p } }).stacks.practice).toEqual(p);
    expect(migrateNavSnapshot({ active: "library", stacks: { games: g, practice: [] } }).stacks.practice).toEqual(g);
    expect(migrateNavSnapshot({ active: "library", stacks: { games: g, practice: p } }).stacks.practice).toEqual(p);
    const store = new NavStore({ initialTab: "games", initialStacks: { games: g } });
    expect(store.getSnapshot().active).toBe("practice");
    expect(Object.keys(store.getSnapshot().stacks)).not.toContain("games");
    expect(store.current()?.id).toBe("glider");
  });

  it("folds old Practice and Games Continue pages into the catalog view", () => {
    const catcher = { id: "catcher", title: "Pitch Catcher" };
    const theory = { id: "theory", title: "Theory" };
    expect(migrateLastActivity({ games: catcher })).toEqual({ "practice.sing": catcher });
    expect(migrateLastActivity({ games: catcher, practice: theory })).toEqual({ "practice.read": theory });
    expect(migrateLastActivity({ practice: theory })).toEqual({ "practice.read": theory });
    expect(migrateLastActivity({ practice: theory, "practice.read": catcher })).toEqual({ "practice.read": catcher });
    expect(migrateStored({ "nav.lastActivity": { games: catcher } })["nav.lastActivity"]).toEqual({ "practice.sing": catcher });
  });
});

function renderApp() {
  const nav = new NavStore();
  render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
  fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
  return nav;
}

const cardTitles = () =>
  [...document.querySelectorAll(".practice-hub .hub-card:not(.hub-continue) .hub-card-title")].map((el) => el.textContent);

describe("Practice hub views, filters and search", () => {
  it("shows one Continue card per view and resumes each page", () => {
    setAppSetting("nav.lastActivity", {
      "practice.sing": { id: "glider", title: "Pitch Glider" },
      "practice.play": { id: "beats", title: "GROOVE · Beat Lab" },
      "practice.read": { id: "theory", title: "Theory" },
    });
    const nav = renderApp();
    expect(screen.getAllByRole("button", { name: /Continue/ }).map((button) => button.textContent)).toEqual([
      expect.stringContaining("Sing · Pitch Glider"),
      expect.stringContaining("Play · GROOVE · Beat Lab"),
      expect.stringContaining("Read · Theory"),
    ]);
    fireEvent.click(screen.getByRole("button", { name: /Continue Read · Theory/ }));
    expect(nav.current("practice")?.id).toBe("theory");
  });

  it("switches Sing / Play / Read / All and remembers the view", () => {
    renderApp();
    const views = screen.getByRole("radiogroup", { name: "View" });
    expect(within(views).getAllByRole("radio").map((r) => r.textContent)).toEqual(["Sing", "Play", "Read", "All"]);
    fireEvent.click(within(views).getByRole("radio", { name: "Read" }));
    expect(getAppSetting("practice.hub.view")).toBe("read");
    expect(cardTitles()).toEqual(expect.arrayContaining(["Theory", "Rapid Fire", "Wave", "Library", "Play along: Sheet music"]));
    expect(cardTitles()).not.toContain("Pitch Glider");
    fireEvent.click(within(views).getByRole("radio", { name: "Sing" }));
    expect(cardTitles()).toContain("Pitch Glider");
    expect(cardTitles()).not.toContain("Theory");
    // [ ] step through the views.
    fireEvent.keyDown(window, { key: "]" });
    expect(getAppSetting("practice.hub.view")).toBe("play");
  });

  it("filters by Tools / Games / Widgets and groups by kind (setting)", () => {
    setAppSetting("practice.hub.view", "all");
    renderApp();
    expect(screen.getAllByRole("region").map((r) => r.getAttribute("aria-label") ?? r.querySelector("h3")?.textContent)).toEqual(
      expect.arrayContaining(["Tools", "Games", "Widgets"]),
    );
    fireEvent.click(screen.getByRole("button", { name: "Games", pressed: false }));
    expect(getAppSetting("practice.hub.kinds")).toEqual(["game"]);
    expect(cardTitles()).toContain("Pitch Glider");
    expect(cardTitles()).not.toContain("Theory");
    fireEvent.click(screen.getByRole("button", { name: "Widgets" }));
    expect(cardTitles()).toContain("Live chord");
    act(() => setAppSetting("practice.hub.groupByKind", false));
    expect(screen.queryByRole("region", { name: "Games" })).toBeNull();
  });

  it("search finds tools from any view; Enter opens the first; Escape clears", () => {
    setAppSetting("practice.hub.view", "read");
    const nav = renderApp();
    const search = screen.getByRole("searchbox", { name: "Search tools and games" });
    fireEvent.keyDown(window, { key: "/" });
    expect(document.activeElement).toBe(search);
    fireEvent.change(search, { target: { value: "pulse" } });
    expect(cardTitles()).toEqual(["GROOVE · Pulse Gap"]);
    fireEvent.change(search, { target: { value: "zzzz" } });
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
    fireEvent.keyDown(search, { key: "Escape" });
    expect((search as HTMLInputElement).value).toBe("");
    fireEvent.change(search, { target: { value: "glider" } });
    fireEvent.keyDown(search, { key: "Enter" });
    expect(nav.current("practice")?.id).toBe("glider");
  });

  it("opens Steady and a standalone widget from their cards; Library is a link", async () => {
    setAppSetting("practice.hub.view", "all");
    const nav = renderApp();
    fireEvent.click(screen.getByRole("button", { name: /^Steady/ }));
    expect(nav.current("practice")).toEqual({ id: "tuner", title: "Steady", params: { tab: "steady" } });
    expect(screen.getByRole("radio", { name: "Steady" }).getAttribute("aria-checked")).toBe("true");
    act(() => nav.back());
    fireEvent.click(screen.getByRole("button", { name: /^Live chord/ }));
    expect(nav.current("practice")?.params).toEqual({ widget: "chord" });
    expect((await screen.findAllByRole("region", { name: "Live chord" })).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Live chord widget menu/ })).toBeTruthy();
    act(() => nav.back());
    fireEvent.click(screen.getByRole("button", { name: /^Library/ }));
    expect(nav.getSnapshot().active).toBe("library");
  });
});
