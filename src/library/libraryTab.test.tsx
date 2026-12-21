// LIBRARY tab: browser (search, sections, Recent), item page and "Use it in…"
// links into Practice and Games.

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { NavStore } from "../nav/navStore";
import { scaleReference } from "../practice/scales";
import { scoreStoreFor } from "../score/ScoreContext";
import { getAppSetting, resetAppSettings } from "../settings/appSettings";
import { setLibraryBrowseFor } from "./browse";
import { setAppSetting } from "../settings/appSettings";

function renderLibrary(seed?: (mock: MockEngine) => void) {
  const mock = new MockEngine({ realtime: false });
  seed?.(mock);
  const client = createEngine(mock);
  const nav = new NavStore();
  render(<App client={client} nav={nav} />);
  fireEvent.click(screen.getByRole("tab", { name: "Library" }));
  return { mock, client, nav };
}

describe("Library tab", () => {
  beforeEach(() => {
    resetAppSettings();
    setLibraryBrowseFor(null);
  });

  it("shows sections for sheet music, songs, scales, chords and references", async () => {
    renderLibrary();
    expect(screen.getByRole("heading", { name: "Your music" })).toBeTruthy();
    expect(screen.getByText("Library", { selector: ".page-header-eyebrow" })).toBeTruthy();
    const sheet = screen.getByRole("region", { name: "Music library" });
    expect(await within(sheet).findByRole("button", { name: "Open Test Melody" })).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Songs" })).getByRole("button", { name: "Open Ode to Joy" })).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Scales" })).getByRole("button", { name: "Open C major" })).toBeTruthy();
    expect(within(screen.getByRole("list", { name: "Chords" })).getByRole("button", { name: "Open Cmaj7" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Your references" }).textContent).toMatch(/Record a reference/);
    expect(screen.queryByRole("region", { name: "Recent" })).toBeNull();
    expect(screen.queryByRole("button", { name: /← Library/ })).toBeNull();
    const featured = screen.getByRole("region", { name: "Featured Library item" });
    expect(within(featured).getByRole("button", { name: "Open" })).toBeTruthy();
    expect(within(featured).getByRole("button", { name: "Practice" })).toBeTruthy();
  });

  it("can turn the featured item off", () => {
    setAppSetting("library.highlight", "off");
    renderLibrary();
    expect(screen.queryByRole("region", { name: "Featured Library item" })).toBeNull();
  });

  it("opens a rhythm with the shared notation and Hear it toggle", () => {
    renderLibrary();
    fireEvent.click(screen.getByRole("button", { name: "Open Steady quarters" }));
    expect(screen.getByRole("img", { name: /Steady quarters percussion score/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hear it" })).toBeTruthy();
  });

  it("renders one chord reference as sound, correctly-spelled staff and piano", () => {
    const { nav } = renderLibrary();
    fireEvent.change(screen.getByRole("combobox", { name: "Chord root" }), { target: { value: "Fb" } });
    fireEvent.click(within(screen.getByRole("list", { name: "Chords" })).getByRole("button", { name: "Open F♭" }));
    expect(nav.current("library")?.params?.itemId).toBe("chord:fb:major:0");
    expect(screen.getByRole("heading", { name: "F♭" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hear it" })).toBeTruthy();
    expect(screen.getByText("F♭ · A♭ · C♭")).toBeTruthy();
    expect(screen.getByRole("img", { name: "F♭ on staff" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "F♭ on piano" })).toBeTruthy();
  });

  it("searches across every section", async () => {
    renderLibrary();
    await screen.findByRole("button", { name: "Open Test Melody" });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search the library" }), { target: { value: "ode" } });
    expect(screen.getByRole("button", { name: "Open Ode to Joy" })).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Scales" })).toBeNull();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Open Test Melody" })).toBeNull());
    fireEvent.change(screen.getByRole("searchbox", { name: "Search the library" }), { target: { value: "a minor" } });
    const scales = screen.getByRole("list", { name: "Scales" });
    expect(within(scales).getByRole("button", { name: "Open A natural minor" })).toBeTruthy();
    expect(within(scales).queryByRole("button", { name: "Open E natural minor" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox", { name: "Search the library" }), { target: { value: "zzzz" } });
    expect(await screen.findByText("No matches", { selector: ".empty-state-title" })).toBeTruthy();
  });

  it("opens an item page, remembers it in Recent and flies it in Pitch Glider", async () => {
    const { nav } = renderLibrary();
    fireEvent.click(screen.getByRole("button", { name: "Open Ode to Joy" }));
    expect(nav.current("library")).toEqual({ id: "item", title: "Ode to Joy", params: { itemId: "melody:ode" } });
    expect(screen.getByRole("heading", { name: "Ode to Joy" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hear it" })).toBeTruthy();
    expect(getAppSetting("library.recent")[0]).toBe("melody:ode");
    const use = screen.getByRole("region", { name: "Use it in…" });
    expect((within(use).getByRole("button", { name: "Sing it back" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(use).getByRole("button", { name: "Pitch Glider" }));
    expect(getAppSetting("games.courseId")).toBe("melody:ode");
    expect(nav.getSnapshot().active).toBe("practice");
    expect(nav.current("practice")?.id).toBe("glider");
    expect(((await screen.findByRole("combobox", { name: "Course" })) as HTMLSelectElement).value).toBe("melody:ode");
    // Back in the Library hub, Recent lists it.
    fireEvent.click(screen.getByRole("tab", { name: "Library" }));
    fireEvent.click(screen.getByRole("tab", { name: "Library" }));
    expect(within(screen.getByRole("list", { name: "Recent" })).getByRole("button", { name: "Open Ode to Joy" })).toBeTruthy();
  });

  it("sends a scale to Practice › Scales", () => {
    const { nav } = renderLibrary();
    fireEvent.click(screen.getByRole("button", { name: "Open C major" }));
    fireEvent.click(within(screen.getByRole("region", { name: "Use it in…" })).getByRole("button", { name: "Scales" }));
    expect(nav.getSnapshot().active).toBe("practice");
    expect(nav.current("practice")).toEqual({ id: "scales", title: "Scales & arpeggios", params: { scaleId: "scale:0:major" } });
  });

  it("follows a work in Practice › Play along", async () => {
    const { nav, client } = renderLibrary();
    fireEvent.click(await screen.findByRole("button", { name: "Open Test Melody" }));
    const page = screen.getByRole("region", { name: "Test Melody" });
    expect(within(page).getByText("Parts")).toBeTruthy();
    const workId = (nav.current("library")?.params?.itemId as string).slice("work:".length);
    fireEvent.click(within(screen.getByRole("region", { name: "Use it in…" })).getByRole("button", { name: "Play along: Sheet music" }));
    await waitFor(() => expect(nav.getSnapshot().active).toBe("practice"));
    expect(nav.current("practice")).toEqual({ id: "sheet", title: "Play along: Sheet music", params: { workId } });
    expect(scoreStoreFor(client)?.getSnapshot().work?.id).toBe(workId);
  });

  it("lists your references and sings them in Practice", async () => {
    const reference = scaleReference({ tonic: 2, kind: "major", octave: 4, direction: "up", noteBeats: 1, bpm: 100, beatsPerBar: 4, beatUnit: 4, noteGate: 0.9 });
    const { nav } = renderLibrary((mock) =>
      mock.practice.invoke("practice_import_library", { library: { formatVersion: 1, references: [reference] }, replace: false }),
    );
    const refs = await screen.findByRole("list", { name: "Your references" });
    fireEvent.click(within(refs).getByRole("button", { name: `Open ${reference.name}` }));
    // Notes come from the take, so it can be previewed.
    expect(await screen.findByRole("button", { name: "Hear it" })).toBeTruthy();
    fireEvent.click(within(screen.getByRole("region", { name: "Use it in…" })).getByRole("button", { name: "Sing it back" }));
    expect(nav.current("practice")).toEqual({ id: "sing", title: "Sing it back", params: { referenceId: reference.id } });
  });
});
