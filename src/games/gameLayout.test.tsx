// REQUESTS #20: every game page is on the shared page layout (src/widgets):
// a "game" widget with its ⋯ menu and settings popover, Options and Page
// buttons, the Esc dashboard, and page keys in the dashboard.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { NavStore } from "../nav/navStore";
import { resetAppSettings } from "../settings/appSettings";
import { pageDecl } from "../widgets/pageWidgets";
import { GAME_PAGES, type GamePageId } from "./GamePages";

beforeEach(() => resetAppSettings());

function open(id: GamePageId) {
  const nav = new NavStore();
  render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
  act(() => nav.navigate("practice", [GAME_PAGES[id]]));
  return nav;
}

describe("games on the shared page layout", () => {
  for (const id of Object.keys(GAME_PAGES) as GamePageId[]) {
    it(`${id}: game widget with ⋯ menu, Page dashboard on Esc`, () => {
      const decl = pageDecl(id);
      expect(decl, `${id} has a page declaration`).toBeTruthy();
      open(id);
      const label = decl!.widgets[0].label;
      const game = id === "groove" ? document.querySelector<HTMLElement>("[data-widget='game']")! : screen.getByRole("region", { name: label });
      expect(game.dataset.widget).toBe("game");
      expect(within(game).getByRole("button", { name: /widget menu$/ })).toBeTruthy();
      // Esc with nothing open shows the page dashboard (nav.escAction = dashboard).
      fireEvent.keyDown(window, { key: "Escape" });
      const dash = screen.getByRole("dialog", { name: `${decl!.title} dashboard` });
      expect(within(dash).getByRole("checkbox", { name: new RegExp(`Show ${label.replace(/[·()]/g, ".")}`) })).toBeTruthy();
    });
  }

  it("a game widget's settings popover holds its gameplay settings; hiding it keeps the page", () => {
    open("catcher");
    const game = screen.getByRole("region", { name: "Pitch Catcher" });
    fireEvent.contextMenu(game, { clientX: 40, clientY: 40 });
    const pop = screen.getByRole("dialog", { name: /Pitch Catcher settings/ });
    expect(within(pop).getAllByText(/Choices/i).length).toBeGreaterThan(0);
    fireEvent.keyDown(pop, { key: "Escape" });
    fireEvent.click(within(game).getByRole("button", { name: "Pitch Catcher widget menu" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Hide widget" }));
    expect(screen.queryByRole("region", { name: "Pitch Catcher" })).toBeNull();
    expect(screen.getByRole("button", { name: /^Page/ })).toBeTruthy();
  });

  it("page keys are listed in the dashboard (Pitch Catcher 1–4, R)", () => {
    open("catcher");
    fireEvent.click(screen.getByRole("button", { name: /^Page/ }));
    const dash = screen.getByRole("dialog", { name: "Pitch Catcher dashboard" });
    expect(within(dash).getByText("Hear the pitch again")).toBeTruthy();
  });
});
