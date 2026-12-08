import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { resetAppSettings, setAppSetting } from "../settings/appSettings";

beforeEach(() => {
  resetAppSettings();
  // One chord in the pool: C major, root position.
  setAppSetting("practice.theory.chordRoots", ["C"]);
  setAppSetting("practice.theory.accidentals", ["natural"]);
  setAppSetting("practice.theory.chordQualities", ["major"]);
  setAppSetting("practice.theory.inversions", ["0"]);
  setAppSetting("practice.theory.clef", "treble"); // grand staff voices randomly low or high
});

async function openChords() {
  render(<App client={createEngine(new MockEngine({ realtime: false }))} />);
  fireEvent.click(screen.getByRole("tab", { name: "Practice" }));
  fireEvent.click(await screen.findByRole("button", { name: /^Theory/ }));
  const trainer = await screen.findByRole("region", { name: "Theory trainer" });
  fireEvent.change(within(trainer).getByRole("combobox", { name: "Exercise" }), { target: { value: "chordInversions" } });
  return trainer;
}

describe("chord translation panels", () => {
  it("staff prompt: name and piano are answers, and solving both finishes the chord", async () => {
    const trainer = await openChords();
    const name = within(trainer).getByRole("region", { name: "Name panel" });
    expect(within(name).getByText("Your answer")).toBeTruthy();
    fireEvent.click(within(name).getByRole("button", { name: /^C · C major, root position/ }));
    expect(within(name).getByText(/You found it/)).toBeTruthy();
    expect(within(trainer).queryByRole("button", { name: "Next chord" })).toBeNull();
    const piano = within(trainer).getByRole("region", { name: "Piano panel" });
    for (const key of [/^C4/, /^E4/, /^G4/]) fireEvent.click(within(piano).getAllByRole("button", { name: key })[0]);
    fireEvent.click(within(piano).getByRole("button", { name: "Check keys" }));
    expect(within(piano).getByText(/Right keys/)).toBeTruthy();
    expect(within(trainer).getByRole("button", { name: "Next chord" })).toBeTruthy();
    expect(within(trainer).getByText(/1/, { selector: ".theory-score strong" })).toBeTruthy();
  });

  it("switching the prompt to Name keeps the chord and makes the staff an answer", async () => {
    const trainer = await openChords();
    fireEvent.click(within(trainer).getByRole("radio", { name: "Name" }));
    const name = within(trainer).getByRole("region", { name: "Name panel" });
    expect(within(name).getByText("Prompt")).toBeTruthy();
    expect(within(name).getByText("C")).toBeTruthy();
    expect(within(trainer).getByRole("group", { name: "Choose the written chord" })).toBeTruthy();
  });

  it("explains an empty curriculum instead of showing a question", async () => {
    setAppSetting("practice.theory.inversions", ["3"]);
    const trainer = await openChords();
    expect(within(trainer).getByText(/four-note quality/)).toBeTruthy();
  });
});
