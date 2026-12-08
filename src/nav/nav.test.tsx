import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Hub, HubCard, HubContinue, HubSection } from "./Hub";
import { NavBar } from "./NavBar";
import { NavProvider, useNavPage } from "./NavContext";
import { NavStore, type TabOpensTo } from "./navStore";

const page = (id: string) => ({ id, title: id.toUpperCase() });

describe("NavStore", () => {
  it("pushes, pops and is a no-op at the hub", () => {
    const store = new NavStore();
    const listener = vi.fn();
    store.subscribe(listener);
    store.back();
    expect(listener).not.toHaveBeenCalled();
    store.push("studio", page("a"));
    store.push("studio", page("b"));
    expect(store.current()?.id).toBe("b");
    store.back();
    expect(store.current()?.id).toBe("a");
    store.popTo("studio", 0);
    expect(store.current()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(4);
  });

  it("re-selecting the active tab resets it to its hub", () => {
    const store = new NavStore();
    store.push("studio", page("a"));
    store.selectTab("studio");
    expect(store.getSnapshot().stacks.studio).toEqual([]);
  });

  it("resumes or resets a tab on switch according to tabOpensTo", () => {
    let mode: TabOpensTo = "resume";
    const store = new NavStore({ tabOpensTo: () => mode });
    store.push("games", page("g"));
    store.selectTab("games");
    expect(store.current()?.id).toBe("g");
    store.selectTab("library");
    store.selectTab("games");
    expect(store.current()?.id).toBe("g");
    mode = "hub";
    store.selectTab("library");
    store.selectTab("games");
    expect(store.current()).toBeNull();
  });

  it("deep-links across tabs and keeps other stacks", () => {
    const store = new NavStore();
    store.push("studio", page("a"));
    store.navigate("library", [page("scores"), page("ode")]);
    const snap = store.getSnapshot();
    expect(snap.active).toBe("library");
    expect(snap.stacks.library.map((p) => p.id)).toEqual(["scores", "ode"]);
    expect(snap.stacks.studio.map((p) => p.id)).toEqual(["a"]);
  });
});

function PageProbe() {
  const { page: top } = useNavPage("practice");
  return <p data-testid="probe">{top?.id ?? "hub"}</p>;
}

describe("NavBar", () => {
  it("shows Back and a clickable breadcrumb", () => {
    const store = new NavStore();
    render(
      <NavProvider store={store}>
        <NavBar tab="practice" />
        <PageProbe />
      </NavProvider>,
    );
    expect(screen.getByRole("button", { name: "Back" })).toHaveProperty("disabled", true);
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toBeTruthy();
    act(() => {
      store.push("practice", page("drills"));
      store.push("practice", page("scale"));
    });
    expect(screen.getByTestId("probe").textContent).toBe("scale");
    expect(screen.getByText("SCALE").getAttribute("aria-current")).toBe("page");
    fireEvent.click(screen.getByRole("button", { name: "Back to DRILLS" }));
    expect(screen.getByTestId("probe").textContent).toBe("drills");
    fireEvent.click(screen.getByRole("button", { name: "Practice" }));
    expect(screen.getByTestId("probe").textContent).toBe("hub");
  });
});

describe("Hub", () => {
  it("renders continue, sections and cards that open", () => {
    const open = vi.fn();
    const resume = vi.fn();
    render(
      <Hub title="Games">
        <HubContinue title="Pitch Glider" blurb="Ode to Joy" onOpen={resume} />
        <HubSection title="Pitch">
          <HubCard title="Pitch Catcher" blurb="Hear and pick" badge="New" meta="2 min" onOpen={open} />
        </HubSection>
      </Hub>,
    );
    expect(screen.getByRole("heading", { name: "Games" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Pitch" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Pitch Catcher/ }));
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    expect(open).toHaveBeenCalledOnce();
    expect(resume).toHaveBeenCalledOnce();
  });
});
