import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { InputGate, useEnsureInput } from "../components/InputGate";
import { useLiveShortcuts } from "../components/Shortcuts";
import { UiProvider } from "../components/UiContext";
import { useState } from "react";
import { createEngine } from "../engine/client";
import { EngineProvider, useEngineState } from "../engine/EngineContext";
import { MockEngine } from "../engine/mock";
import { practiceStoreFor } from "../practice/PracticeContext";
import { getAppSetting, resetAppSettings, setAppSetting } from "../settings/appSettings";
import { NavProvider } from "./NavContext";
import { NavStore } from "./navStore";
import { pageNeeds } from "./pages";
import { persistLastActivity } from "./lastActivity";

beforeEach(() => resetAppSettings());

describe("page needs", () => {
  it("Theory needs the mic only when listening through the microphone", () => {
    expect(pageNeeds("practice", "theory")).toMatchObject({ mic: false, analysis: false, stopStudio: true });
    setAppSetting("practice.theory.listening", true);
    setAppSetting("practice.theory.listenInput", "midi");
    expect(pageNeeds("practice", "theory").mic).toBe(false);
    setAppSetting("practice.theory.listenInput", "microphone");
    expect(pageNeeds("practice", "theory")).toMatchObject({ mic: true, analysis: true });
  });

  it("the Practice hub needs nothing; singing pages need the mic; sheet music follows its input", () => {
    expect(pageNeeds("practice", null)).toMatchObject({ mic: false, analysis: false, stopStudio: true });
    for (const id of ["sing", "sing-reference", "sing-result", "voice", "tuner"]) expect(pageNeeds("practice", id)).toMatchObject({ mic: true, analysis: true });
    expect(pageNeeds("practice", "scales").mic).toBe(false);
    expect(pageNeeds("practice", "sheet").mic).toBe(true);
    setAppSetting("score.listen", "midi");
    expect(pageNeeds("practice", "sheet")).toMatchObject({ mic: false, analysis: false });
  });

  it("GROOVE, Catcher, Library and Produce; games are Practice pages (old \"games\" ids still resolve)", () => {
    expect(pageNeeds("practice", "groove").mic).toBe(false);
    setAppSetting("groove.inputMode", "microphone");
    expect(pageNeeds("practice", "groove")).toMatchObject({ mic: true, micReason: "game", stopStudio: false });
    for (const id of ["beats", "pulse"]) expect(pageNeeds("practice", id).mic).toBe(true);
    expect(pageNeeds("games", "groove").mic).toBe(true);
    expect(pageNeeds("practice", "catcher").mic).toBe(false);
    expect(pageNeeds("practice", "glider")).toMatchObject({ mic: true, micReason: "game" });
    expect(pageNeeds("practice", "widget")).toMatchObject({ mic: true, micReason: "practice" });
    expect(pageNeeds("games", "rapid")).toMatchObject({ mic: false, analysis: false });
    setAppSetting("reading.inputMode", "midi");
    expect(pageNeeds("games", "rapid")).toMatchObject({ mic: false, analysis: true });
    setAppSetting("reading.inputMode", "microphone");
    expect(pageNeeds("games", "wave")).toMatchObject({ mic: true, analysis: true });
    expect(pageNeeds("library", null).mic).toBe(false);
    expect(pageNeeds("produce", null).liveKeys).toBe("app");
    expect(pageNeeds("practice", "nope").stopStudio).toBe(true); // unknown → hub entry
  });
});

describe("last activity", () => {
  it("saves the top Practice page under its selected catalog view, not hubs or other tabs", () => {
    const store = new NavStore();
    const off = persistLastActivity(store);
    store.push("library", { id: "item", title: "Ode" });
    expect(getAppSetting("nav.lastActivity")).toEqual({});
    store.push("practice", { id: "sing", title: "Sing it back", params: { ref: 2 } });
    store.back("practice");
    expect(getAppSetting("nav.lastActivity")["practice.sing"]).toEqual({ id: "sing", title: "Sing it back", params: { ref: 2 } });
    setAppSetting("practice.hub.view", "play");
    store.push("practice", { id: "tuner", title: "Tuner & range" });
    expect(getAppSetting("nav.lastActivity")["practice.play"]?.id).toBe("tuner");
    off();
  });
});

describe("shell", () => {
  it("groups the tabs with decorative separators and marks the group and density", () => {
    const { container } = render(<App client={createEngine(new MockEngine({ realtime: false }))} />);
    expect(screen.getAllByRole("tab").map((t) => t.textContent)).toEqual(["Play", "Produce", "Practice", "Study", "Library"]);
    expect(container.querySelectorAll(".tab-sep[aria-hidden='true']")).toHaveLength(2);
    const main = container.querySelector("main")!;
    expect(main.dataset.group).toBe("make");
    expect(main.dataset.density).toBe("compact");
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    expect(main.dataset.group).toBe("train");
    expect(main.dataset.density).toBe("comfortable");
  });

  it("shows Play at once, without a Start screen", () => {
    render(<App client={createEngine(new MockEngine({ realtime: false }))} />);
    expect(screen.queryByRole("heading", { name: "Choose an input to get started" })).toBeNull();
    expect(screen.getByRole("status", { name: "Audio input is off" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Live pitch" })).toBeTruthy();
  });

  it("opens the Library tab on the score library", async () => {
    render(<App client={createEngine(new MockEngine({ realtime: false }))} />);
    fireEvent.click(screen.getByRole("tab", { name: "Library" }));
    expect(await screen.findByText(/Sheet music/)).toBeTruthy();
  });

  it("keeps the Practice activity and store across tab switches; a new engine starts fresh", async () => {
    const client = createEngine(new MockEngine({ realtime: false }));
    const { unmount } = render(<App client={client} />);
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Theory(?! wiki)/ }));
    const store = practiceStoreFor(client);
    expect(store).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Library" }));
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    expect(await screen.findByRole("region", { name: "Theory trainer" })).toBeTruthy();
    expect(practiceStoreFor(client)).toBe(store);
    unmount();
    const other = createEngine(new MockEngine({ realtime: false }));
    render(<App client={other} />);
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    await screen.findByRole("button", { name: /^Sing it back/ });
    expect(practiceStoreFor(other)).not.toBe(store);
  });

  it("asks the engine for the mic per page: the hub and Theory without listening need none", async () => {
    const mock = new MockEngine({ realtime: false });
    const client = createEngine(mock);
    render(<App client={client} />);
    fireEvent.click((await screen.findAllByRole("button", { name: /Start input/ }))[0]);
    await screen.findByRole("button", { name: "Stop input" });
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    fireEvent.click(await screen.findByRole("button", { name: /^Sing it back/ }));
    await waitFor(async () => expect((await client.status()).input?.reasons).toEqual(["practice"]));
    fireEvent.click(screen.getByRole("button", { name: "Back to Practice" }));
    await waitFor(async () => expect((await client.status()).input?.reasons).toEqual([]));
    fireEvent.click(await screen.findByRole("button", { name: /^Theory(?! wiki)/ }));
    await waitFor(async () => expect((await client.status()).input?.reasons).toEqual([]));
    fireEvent.click(screen.getByRole("tab", { name: "Library" }));
    await waitFor(async () => expect((await client.status()).input?.reasons).toEqual([]));
  });
});

function ShortcutsProbe({ store }: { store: NavStore }) {
  useLiveShortcuts("live");
  const [open, setOpen] = useState(false);
  return (
    <>
      <div data-testid="nested" tabIndex={-1} onKeyDown={(e) => e.key === "Escape" && e.preventDefault()} />
      <input aria-label="name" />
      <button type="button" onClick={() => setOpen(!open)}>
        open popover
      </button>
      {open && <div role="dialog" aria-label="More options" />}
      <p>{store.current()?.id ?? "hub"}</p>
    </>
  );
}

describe("Back keys", () => {
  it("⌘[ and Esc go back; Esc yields to cancelled events, typing, popovers and the setting", () => {
    const store = new NavStore({ initialTab: "practice" });
    render(
      <EngineProvider client={createEngine(new MockEngine({ realtime: false }))}>
        <UiProvider>
          <NavProvider store={store}>
            <ShortcutsProbe store={store} />
          </NavProvider>
        </UiProvider>
      </EngineProvider>,
    );
    act(() => {
      store.push("practice", { id: "sing", title: "Sing it back" });
      store.push("practice", { id: "ref", title: "Verse 2" });
      store.push("practice", { id: "attempt", title: "Attempt 4" });
    });
    fireEvent.keyDown(window, { key: "[", code: "BracketLeft", metaKey: true });
    expect(store.current()?.id).toBe("ref");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(store.current()?.id).toBe("sing");

    fireEvent.keyDown(screen.getByTestId("nested"), { key: "Escape" }); // a nested handler cancelled it
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Escape" }); // typing
    fireEvent.click(screen.getByRole("button", { name: "open popover" }));
    fireEvent.keyDown(window, { key: "Escape" }); // an open popover owns Esc
    fireEvent.click(screen.getByRole("button", { name: "open popover" }));
    setAppSetting("nav.escGoesBack", false);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(store.current()?.id).toBe("sing");
    setAppSetting("nav.escGoesBack", true);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(store.current()).toBeNull();
  });

  it("re-tapping the active tab returns to its hub only when the setting is on; the sub-bar shows below a hub", () => {
    const nav = new NavStore({ tabOpensTo: () => getAppSetting("nav.tabOpensTo") });
    render(<App client={createEngine(new MockEngine({ realtime: false }))} nav={nav} />);
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).toBeNull(); // hidden at the hub
    act(() => nav.push("practice", { id: "glider", title: "Pitch Glider" }));
    expect(within(screen.getByRole("navigation", { name: "Breadcrumb" })).getByText("Pitch Glider")).toBeTruthy();
    expect(getAppSetting("nav.lastActivity")["practice.sing"]?.id).toBe("glider");
    setAppSetting("nav.retapTabGoesToHub", false);
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    expect(nav.current("practice")?.id).toBe("glider");
    setAppSetting("nav.retapTabGoesToHub", true);
    fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
    expect(nav.current("practice")).toBeNull();
  });

  it("Produce links to Play through the nav store", () => {
    render(<App client={createEngine(new MockEngine({ realtime: false }))} />);
    fireEvent.click(screen.getByRole("tab", { name: "Produce" }));
    fireEvent.click(screen.getByRole("button", { name: "Change tempo and meter in PLAY" }));
    expect(screen.getByRole("tab", { name: "Play" }).getAttribute("aria-selected")).toBe("true");
  });
});

function EnsureProbe() {
  const ensure = useEnsureInput();
  const capturing = useEngineState((s) => s.status.capturing);
  return (
    <InputGate needs={{ mic: true }} purpose="record" action="Record">
      <button type="button" onClick={() => void ensure()}>
        Record
      </button>
      <p>{capturing ? "capturing" : "idle"}</p>
    </InputGate>
  );
}

describe("InputGate", () => {
  it("never hides the page; the action starts input by itself", async () => {
    const client = createEngine(new MockEngine({ realtime: false }));
    render(
      <EngineProvider client={client}>
        <EnsureProbe />
      </EngineProvider>,
    );
    const strip = screen.getByRole("status", { name: "Audio input is off" });
    expect(strip.textContent).toContain("starts when you press Record");
    expect(within(strip).queryByRole("button", { name: /Start input/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    await screen.findByText("capturing");
    expect(screen.queryByRole("status", { name: "Audio input is off" })).toBeNull();
  });

  it("with auto-start off, the strip points at the top-bar Start input and the action does not start it", async () => {
    setAppSetting("input.autoStartOnAction", false);
    const client = createEngine(new MockEngine({ realtime: false }));
    render(
      <EngineProvider client={client}>
        <EnsureProbe />
      </EngineProvider>,
    );
    const strip = screen.getByRole("status", { name: "Audio input is off" });
    // One place to start input: the top bar. The strip only says so.
    expect(within(strip).queryByRole("button", { name: /Start input/ })).toBeNull();
    expect(within(strip).getByText(/press Start input at the top/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Record" }));
    await act(async () => {});
    expect(screen.getByText("idle")).toBeTruthy();
  });

  it("does not prompt when MIDI is fine and a MIDI input is open", async () => {
    const Midi = ({ midiOk }: { midiOk: boolean }) => (
      <InputGate needs={{ mic: true, midiOk }} purpose="follow">
        <p>page</p>
      </InputGate>
    );
    const client = createEngine(new MockEngine({ realtime: false }));
    await client.call("open_midi_input", { portId: (await client.call("list_midi_inputs"))[0].id });
    const { rerender } = render(
      <EngineProvider client={client}>
        <Midi midiOk={false} />
      </EngineProvider>,
    );
    expect(screen.getByRole("status", { name: "Audio input is off" })).toBeTruthy();
    rerender(
      <EngineProvider client={client}>
        <Midi midiOk />
      </EngineProvider>,
    );
    await waitFor(() => expect(screen.queryByRole("status", { name: "Audio input is off" })).toBeNull());
    expect(screen.getByText("page")).toBeTruthy();
  });
});
