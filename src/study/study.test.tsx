import { describe, it, expect, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { resetAppSettings } from "../settings/appSettings";
import { STUDY } from "../settings/registry";
import { matches, nearest, point, invert, search, transpose, restore, pattern } from "./music";
import { Sounding } from "./midi";
import { schedule } from "./Builder";
beforeEach(() => resetAppSettings());
describe("Study", () => {
  it("keeps octave and spelling in recognition and search", () => {
    expect(search("Gm9")[0].title).toBe("Gm9");
    expect(search("B flat major")[0].root).toBe("Bb");
    expect(search("perfect fourth")[0].notes).toEqual([60, 65]);
    expect(search("dominant seventh")[0].title).toBe("C7");
    expect(search("harmonic minor")[0].kind).toBe("Scale");
    const notes = transpose([60, 63, 67], 7);
    expect(matches(invert(notes), "G")[0].tones[1].label).toContain("B♭");
    expect(nearest([60, 64, 67], [67, 71, 74])).toEqual([59, 62, 67]);
  });
  it("preserves fifths angles, branch direction and snapshots", () => {
    expect(point(7, 100, true)).toEqual(point(1, 100));
    expect(pattern({ ...STUDY, reverse: true }, [60])[1][0]).toEqual([65]);
    expect(restore(JSON.stringify(STUDY))).toEqual(STUDY);
    expect(restore('{"notes":[-1]}')).toBeNull();
  });
  it("separates pedal and repeated keys by port", () => {
    const m = new Sounding(),
      on = { portId: "a", channel: 0, kind: "noteOn" as const, note: 61, velocity: 80 };
    m.accept(on);
    m.accept(on);
    m.accept({ ...on, velocity: 0 });
    expect(m.snapshot().size).toBe(1);
    m.accept({ ...on, kind: "sustain", on: true, value: 127 });
    m.accept({ ...on, velocity: 0 });
    m.accept({ ...on, portId: "b", velocity: 40 });
    expect(m.snapshot().get(61)).toBe(80);
    m.accept({ ...on, kind: "sustain", on: false, value: 0 });
    expect(m.snapshot().get(61)).toBe(40);
    m.retain([]);
    expect(m.snapshot().size).toBe(0);
  });
  it("keeps click order, rests and simultaneous starts", () => {
    const { notes, seconds } = schedule(
      [
        { notes: [72], beats: 1 / 3 },
        { notes: [], beats: 2 / 3 },
        { notes: [60, 64], beats: 2 },
      ],
      120,
    );
    expect(notes.map((n) => [n.midi, n.start])).toEqual([
      [72, 0],
      [60, 0.5],
      [64, 0.5],
    ]);
    expect(seconds).toBe(1.5);
  });
  it("writes repeated clicks, changes duration and restores the previous scene", () => {
    render(<App client={createEngine(new MockEngine({ realtime: false }))} />);
    fireEvent.click(screen.getByRole("tab", { name: "Study" }));
    fireEvent.click(screen.getByText("Mandalas"));
    fireEvent.change(screen.getByLabelText("Click action"), { target: { value: "Write in order" } });
    fireEvent.change(screen.getByLabelText("Note length"), { target: { value: "Other" } });
    const custom = screen.getByLabelText(/Beats .e.g./);
    fireEvent.change(custom, { target: { value: "2/3" } });
    fireEvent.blur(custom);
    const click = (n: string) => fireEvent.click(document.querySelector('svg g[aria-label="' + n + '"]')!);
    click("G");
    click("C");
    click("C");
    expect(screen.getByText(/3 steps/)).toBeTruthy();
    fireEvent.click(screen.getByText("Collections"));
    fireEvent.click(screen.getByRole("button", { name: "Back to Mandalas" }));
    expect(screen.getByText(/3 steps/)).toBeTruthy();
  });
  it("sends to a new looper track without replacing the existing one", async () => {
    const client = createEngine(new MockEngine({ realtime: false }));
    render(<App client={client} />);
    fireEvent.click((await screen.findAllByRole("button", { name: /Start input/ }))[0]);
    await screen.findByRole("region", { name: "Track 1" });
    const count = screen.getAllByRole("region", { name: /^Track [0-9]+$/ }).length;
    fireEvent.click(screen.getByRole("tab", { name: "Study" }));
    fireEvent.click(screen.getByText("Mandalas"));
    fireEvent.click(screen.getByText("Produce + new loop"));
    await screen.findByRole("region", { name: "Track " + (count + 1) });
    expect(screen.getByRole("region", { name: "Track 1" })).toBeTruthy();
  });
  it("opens a search result, edits, saves and sends a phrase to Produce", async () => {
    const client = createEngine(new MockEngine({ realtime: false }));
    render(<App client={client} />);
    fireEvent.click(screen.getByRole("tab", { name: "Study" }));
    fireEvent.change(screen.getByLabelText("Search Study"), { target: { value: "Gm9" } });
    fireEvent.click(screen.getByText("Gm9"));
    fireEvent.click(screen.getByText("Add chord"));
    fireEvent.click(screen.getByText("Rest"));
    fireEvent.click(screen.getByText("Save analysis"));
    fireEvent.click(screen.getByText("My Analyses"));
    fireEvent.click(screen.getByText("Gm9"));
    expect(screen.getByText(/2 steps/)).toBeTruthy();
    fireEvent.click(screen.getByText("Send to Produce"));
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Produce" }).getAttribute("aria-selected")).toBe("true"),
    );
    expect((await client.call("arrangement_get")).arrangement.tracks[0].regions[0].lengthFrames).toBe(64000);
  }, 30000);
});
