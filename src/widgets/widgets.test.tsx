import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useLiveShortcuts } from "../components/Shortcuts";
import { UiProvider } from "../components/UiContext";
import { createEngine } from "../engine/client";
import { EngineProvider } from "../engine/EngineContext";
import { MockEngine } from "../engine/mock";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { NavProvider } from "../nav/NavContext";
import { NavStore } from "../nav/navStore";
import { getAppSetting, resetAppSettings, setAppSetting } from "../settings/appSettings";
import { PageMenu, PageSettingsButton, Widget, WidgetsProvider } from "./WidgetPage";

beforeEach(() => resetAppSettings());

function Page() {
  usePageShortcuts("Demo", [{ keys: ["N"], label: "Next demo thing" }]);
  return (
    <WidgetsProvider page="scales">
      <PageMenu />
      <PageSettingsButton />
      <Widget id="scale">
        <p>Scale body</p>
      </Widget>
      <Widget id="arpeggio">
        <p>Arpeggio body</p>
      </Widget>
    </WidgetsProvider>
  );
}

function Shell({ nav, children }: { nav: NavStore; children: React.ReactNode }) {
  return (
    <EngineProvider client={createEngine(new MockEngine({ realtime: false }))}>
      <UiProvider>
        <NavProvider store={nav}>
          <Keys />
          {children}
        </NavProvider>
      </UiProvider>
    </EngineProvider>
  );
}
function Keys() {
  useLiveShortcuts("live");
  return null;
}

const order = (name: string) => Number((screen.getByRole("region", { name }) as HTMLElement).style.order);
const domOrder = () => [...document.querySelectorAll<HTMLElement>("[data-widget]")].map((element) => element.dataset.widget);

describe("widget pages", () => {
  it("reorders the DOM with the keyboard and keeps focus on the moved handle", async () => {
    render(<Page />);
    expect(order("Scale exercise")).toBeLessThan(order("Arpeggio exercise"));
    fireEvent.keyDown(screen.getByRole("button", { name: "Move Scale exercise" }), { key: "ArrowDown" });
    expect(getAppSetting("widgets.layouts").scales?.order?.filter((id) => id === "scale" || id === "arpeggio")).toEqual(["arpeggio", "scale"]);
    expect(order("Scale exercise")).toBeGreaterThan(order("Arpeggio exercise"));
    expect(domOrder()).toEqual(["arpeggio", "scale"]);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("button", { name: "Move Scale exercise" })));
    fireEvent.keyDown(screen.getByRole("button", { name: "Move Scale exercise" }), { key: "ArrowUp" });
    expect(order("Scale exercise")).toBeLessThan(order("Arpeggio exercise"));
    expect(domOrder()).toEqual(["scale", "arpeggio"]);
  });

  it("drags one widget onto another", () => {
    render(<Page />);
    const data = new Map<string, string>();
    const dataTransfer = { types: [] as string[], setData: (t: string, v: string) => (data.set(t, v), dataTransfer.types.push(t)), getData: (t: string) => data.get(t) ?? "", effectAllowed: "", dropEffect: "" };
    fireEvent.dragStart(screen.getByRole("button", { name: "Move Arpeggio exercise" }), { dataTransfer });
    fireEvent.dragOver(screen.getByRole("region", { name: "Scale exercise" }), { dataTransfer });
    fireEvent.drop(screen.getByRole("region", { name: "Scale exercise" }), { dataTransfer });
    expect(getAppSetting("widgets.layouts").scales?.order?.slice(0, 2)).toEqual(["arpeggio", "scale"]);
  });

  it("hides from the menu and shows again from the dashboard; Reset layout clears it", () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Scale exercise widget menu" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Hide widget" }));
    expect(screen.queryByRole("region", { name: "Scale exercise" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Page" }));
    const dash = screen.getByRole("dialog", { name: "Scales & arpeggios dashboard" });
    fireEvent.click(within(dash).getByRole("checkbox", { name: "Show Scale exercise" }));
    expect(screen.getByRole("region", { name: "Scale exercise" })).toBeTruthy();
    fireEvent.click(within(dash).getByRole("checkbox", { name: "Show Arpeggio exercise" }));
    fireEvent.click(within(dash).getByRole("button", { name: "Reset layout" }));
    expect(getAppSetting("widgets.layouts").scales).toBeUndefined();
    expect(screen.getByRole("region", { name: "Arpeggio exercise" })).toBeTruthy();
  });

  it("opens a widget's settings and the page settings from the dashboard", () => {
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Page" }));
    let dash = screen.getByRole("dialog", { name: "Scales & arpeggios dashboard" });
    expect(within(dash).getByRole("region", { name: "Page settings" }).textContent).toContain("Pace");
    fireEvent.click(within(dash).getByRole("button", { name: "Scale exercise settings" }));
    expect(screen.queryByRole("dialog", { name: "Scales & arpeggios dashboard" })).toBeNull();
    expect(screen.getByRole("dialog", { name: "Scale exercise settings" }).textContent).toContain("Glide");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    // The page's own Options popover.
    fireEvent.click(screen.getByRole("button", { name: "Options" }));
    expect(screen.getByRole("dialog", { name: "Scales & arpeggios settings" }).textContent).toContain("Pace");
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Page" }));
    dash = screen.getByRole("dialog", { name: "Scales & arpeggios dashboard" });
    // The page's own keys are listed.
    expect(within(dash).getByRole("region", { name: "Keys on this page" }).textContent).toContain("Next demo thing");
  });
});

describe("Esc dashboard", () => {
  it("Esc with nothing open shows the dashboard (default); Esc closes it; Back is in it", () => {
    const nav = new NavStore({ initialTab: "practice" });
    act(() => {
      nav.push("practice", { id: "sing", title: "Sing it back" });
      nav.push("practice", { id: "scales", title: "Scales" });
    });
    render(
      <Shell nav={nav}>
        <Page />
      </Shell>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    const dash = screen.getByRole("dialog", { name: "Scales & arpeggios dashboard" });
    expect(nav.current()?.id).toBe("scales");
    fireEvent.keyDown(document.activeElement ?? dash, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Scales & arpeggios dashboard" })).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(within(screen.getByRole("dialog", { name: "Scales & arpeggios dashboard" })).getByRole("button", { name: "Back" }));
    expect(nav.current()?.id).toBe("sing");
  });

  it("with nav.escAction = back, Esc goes back as before", () => {
    setAppSetting("nav.escAction", "back");
    const nav = new NavStore({ initialTab: "practice" });
    act(() => {
      nav.push("practice", { id: "sing", title: "Sing it back" });
      nav.push("practice", { id: "scales", title: "Scales" });
    });
    render(
      <Shell nav={nav}>
        <Page />
      </Shell>,
    );
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Scales & arpeggios dashboard" })).toBeNull();
    expect(nav.current()?.id).toBe("sing");
  });
});
