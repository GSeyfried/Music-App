// Theory wiki page: opened from the Library and from Practice › Read, index and search,
// term links navigate in place, back/forward, what links here, practise links, the path.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { NavStore } from "../nav/navStore";
import { getAppSetting, resetAppSettings, setAppSetting } from "../settings/appSettings";

function renderApp() {
  const nav = new NavStore();
  render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
  return nav;
}

const article = () => screen.getByRole("region", { name: "Article" });

describe("Theory wiki page", () => {
  beforeEach(() => resetAppSettings());

  it("opens from the Library section and shows the index by category", () => {
    renderApp();
    fireEvent.click(screen.getByRole("tab", { name: "Library" }));
    const section = screen.getByRole("region", { name: "Theory wiki" });
    fireEvent.click(within(section).getByRole("button", { name: "Open the wiki" }));
    const index = screen.getByRole("region", { name: "Index" });
    expect(within(index).getByRole("region", { name: "Scales & modes" })).toBeTruthy();
    expect(within(index).getByRole("button", { name: "Open Modes" })).toBeTruthy();
  });

  it("opens from Practice › Read as the same page", () => {
    const nav = renderApp();
    act(() => nav.navigate("practice", []));
    fireEvent.click(screen.getByRole("button", { name: /Theory wiki/ }));
    expect(nav.getSnapshot().active).toBe("library");
    expect(nav.getSnapshot().stacks.library.slice(-1)[0]?.id).toBe("wiki");
  });

  it("follows term links in place, with back and forward, what links here and the nav title", () => {
    const nav = renderApp();
    act(() => nav.navigate("library", [{ id: "wiki", title: "Theory wiki", params: { article: "how-it-fits" } }]));
    expect(screen.getByRole("heading", { name: "Scales, chords and keys: how they fit together" })).toBeTruthy();
    const term = within(article()).getAllByRole("button", { name: /glossary/ })[0];
    fireEvent.click(term);
    const title = nav.getSnapshot().stacks.library.slice(-1)[0]!.title;
    expect(title).not.toBe("Scales, chords and keys: how they fit together");
    expect(screen.getByRole("heading", { name: title })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back in the wiki" }));
    expect(screen.getByRole("heading", { name: "Scales, chords and keys: how they fit together" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Forward in the wiki" }));
    expect(screen.getByRole("heading", { name: title })).toBeTruthy();
    expect(screen.getByRole("region", { name: "What links here" })).toBeTruthy();
  });

  it("searches, and the page keys move back and open the index", () => {
    const nav = renderApp();
    act(() => nav.navigate("library", [{ id: "wiki", title: "Theory wiki" }]));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search the wiki" }), { target: { value: "mordent" } });
    fireEvent.click(within(screen.getByRole("region", { name: "Search results" })).getByRole("button", { name: /Open Ornaments/ }));
    expect(screen.getByRole("heading", { name: /Ornaments/ })).toBeTruthy();
    fireEvent.keyDown(window, { key: "[" });
    expect(screen.getByRole("region", { name: "Index" })).toBeTruthy();
    fireEvent.keyDown(window, { key: "]" });
    expect(screen.getByRole("heading", { name: /Ornaments/ })).toBeTruthy();
  });

  it("a practise link focuses Theory and opens it", () => {
    const nav = renderApp();
    act(() => nav.navigate("library", [{ id: "wiki", title: "Theory wiki", params: { article: "interval/M3" } }]));
    fireEvent.click(within(screen.getByRole("region", { name: "Practise this" })).getByRole("button", { name: /Practise major 3rds/ }));
    expect(nav.getSnapshot().active).toBe("practice");
    expect(getAppSetting("practice.theory.topic")).toBe("intervals");
    expect(getAppSetting("practice.theory.intervals.set")).toEqual(["M3"]);
  });

  it("hides sound examples when wiki.audioExamples is off", () => {
    setAppSetting("wiki.audioExamples", false);
    const nav = renderApp();
    act(() => nav.navigate("library", [{ id: "wiki", title: "Theory wiki", params: { article: "scale/dorian" } }]));
    expect(within(article()).queryByRole("group", { name: /Hear it/ })).toBeNull();
    expect(within(article()).queryAllByRole("button", { name: /^Play / })).toHaveLength(0);
  });

  it("checks a learning-path step and remembers it", () => {
    const nav = renderApp();
    act(() => nav.navigate("library", [{ id: "wiki", title: "Theory wiki" }]));
    const path = screen.getByRole("region", { name: "Learning path: From scales to chords" });
    const check = within(path).getByRole("group", { name: "Which step pattern makes a major scale?" });
    fireEvent.click(within(check).getByRole("button", { name: "W W H W W W H" }));
    expect(getAppSetting("wiki.pathProgress")).toEqual(["scales-to-chords:0"]);
  });
});
