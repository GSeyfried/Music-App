import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { libraryBrowseFor, setLibraryBrowseFor } from "../library/browse";
import { NavStore } from "../nav/navStore";
import { getAppSetting, resetAppSettings, setAppSetting } from "../settings/appSettings";

function renderApp() {
  const mock = new MockEngine({ realtime: false });
  const nav = new NavStore();
  render(<App client={createEngine(mock)} nav={nav} />);
  return { mock, nav };
}

function openGame(name: RegExp) {
  fireEvent.click(screen.getByRole("tab", { name: "Games" }));
  fireEvent.click(screen.getByRole("button", { name }));
}

describe("Games hub", () => {
  beforeEach(() => {
    resetAppSettings();
    setLibraryBrowseFor(null);
  });

  it("groups the games by skill with best scores, and links Range Finder to Practice", () => {
    setAppSetting("scores.best", { "glider:medium": 7 });
    const { nav } = renderApp();
    fireEvent.click(screen.getByRole("tab", { name: "Games" }));
    expect(screen.getByRole("heading", { name: "Games" })).toBeTruthy();
    expect(screen.getByText("Short, replayable challenges grouped by skill.")).toBeTruthy();
    for (const skill of ["Pitch", "Ear", "Read", "Rhythm"]) expect(screen.getByRole("heading", { name: skill })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Pitch Glider.*Best 7 on medium/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Pitch Catcher.*No best score yet/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Rapid Fire.*No best score yet/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Wave.*No best score yet/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Note Defence.*No best score yet/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Range Finder/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Find your range in Practice › Voice check" }));
    expect(nav.getSnapshot().active).toBe("practice");
    expect(nav.current("practice")?.id).toBe("voice");
  });

  it("offers Continue to the last game", () => {
    const { nav } = renderApp();
    act(() => nav.navigate("games", [{ id: "catcher", title: "Pitch Catcher" }]));
    act(() => nav.reset("games"));
    fireEvent.click(screen.getByRole("button", { name: /^Continue/ }));
    expect(nav.current("games")?.id).toBe("catcher");
    expect(screen.getByRole("heading", { name: "Pitch Catcher" })).toBeTruthy();
  });

  it("opens GROOVE Beat Practice with mnemonic courses and three touch pads", async () => {
    renderApp();
    openGame(/GROOVE · Beat Practice/);
    expect(await screen.findByRole("heading", { name: "GROOVE · Beat Practice" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Kick" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Snare" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hi-hat" })).toBeTruthy();
    expect(screen.getByLabelText(/Rhythm words: Coconut/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hear phrase" })).toBeTruthy();
    expect(screen.getByText("System")).toBeTruthy();
    expect(screen.getByText("You")).toBeTruthy();
    expect(screen.queryByRole("status", { name: "Audio input is off" })).toBeNull();
    const mode = screen.getByRole("combobox", { name: "GROOVE mode" });
    fireEvent.change(mode, { target: { value: "echo" } });
    expect(await screen.findByRole("heading", { name: "GROOVE · Echo" })).toBeTruthy();
    fireEvent.change(mode, { target: { value: "freePlay" } });
    expect(await screen.findByRole("heading", { name: "GROOVE · Free drums" })).toBeTruthy();
  });

  it("shows Pitch Glider with input off, and Start starts input", async () => {
    renderApp();
    openGame(/Pitch Glider/);
    expect(screen.getByRole("region", { name: "Pitch Glider" })).toBeTruthy();
    const strip = screen.getByRole("status", { name: "Audio input is off" });
    expect(strip.textContent).toMatch(/press Start/);
    fireEvent.click(within(screen.getByRole("region", { name: "Pitch Glider" })).getByRole("button", { name: /^Start/ }));
    expect(await screen.findByRole("button", { name: /Stop input/ })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("status", { name: "Audio input is off" })).toBeNull());
  });

  it("offers bundled scales and public-domain melodies as Pitch Glider courses", async () => {
    renderApp();
    openGame(/Pitch Glider/);
    const course = await screen.findByRole("combobox", { name: "Course" });
    const labels = [...(course as HTMLSelectElement).options].map((option) => option.textContent);
    expect(labels).toContain("Free flight");
    expect(labels).toContain("C major");
    expect(labels).toContain("Twinkle, Twinkle, Little Star");
    expect(labels).toContain("Ode to Joy");
    fireEvent.change(course, { target: { value: "melody:ode" } });
    expect(getAppSetting("games.courseId")).toBe("melody:ode");
    expect(screen.getByRole("button", { name: "Hear course" })).toBeTruthy();
  });

  it("shows a course picked in the Library that is not a quick option", async () => {
    setAppSetting("games.courseId", "scale:7:major");
    renderApp();
    openGame(/Pitch Glider/);
    const course = (await screen.findByRole("combobox", { name: "Course" })) as HTMLSelectElement;
    expect(course.value).toBe("scale:7:major");
    expect(course.selectedOptions[0].textContent).toBe("G major");
    expect(screen.getByRole("button", { name: "Hear course" })).toBeTruthy();
  });

  it("Browse library… opens the Library filtered to Glider courses", async () => {
    const { nav } = renderApp();
    openGame(/Pitch Glider/);
    fireEvent.click(screen.getByRole("button", { name: "Browse library…" }));
    expect(nav.getSnapshot().active).toBe("library");
    expect(libraryBrowseFor()).toBe("glider");
    expect(await screen.findByText(/Choosing for/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Music library" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open Ode to Joy" }));
    fireEvent.click(screen.getByRole("button", { name: "Pitch Glider" }));
    expect(getAppSetting("games.courseId")).toBe("melody:ode");
    expect(nav.current("games")?.id).toBe("glider");
    expect(libraryBrowseFor()).toBeNull();
  });

  it("opens Pitch Catcher without a microphone, starts with two choices and keeps a best", async () => {
    renderApp();
    openGame(/Pitch Catcher/);
    expect(await screen.findByRole("heading", { name: "Pitch Catcher" })).toBeTruthy();
    const notePicker = screen.getByRole("group", { name: "Notes to include" });
    expect(notePicker.querySelectorAll("button[aria-pressed=true]")).toHaveLength(12);
    fireEvent.click(screen.getByRole("button", { name: "C♯" }));
    expect(getAppSetting("pitchCatcher.notePitchClasses")).not.toContain(1);
    fireEvent.click(screen.getByRole("button", { name: "Start catching" }));
    const choices = screen.getByRole("group", { name: "Pitch choices" });
    expect(choices.querySelectorAll("button")).toHaveLength(2);
    expect((choices.querySelector("button") as HTMLElement).style.getPropertyValue("--catcher-color")).not.toBe("");
    fireEvent.click(choices.querySelector("button") as HTMLElement);
    expect(choices.classList.contains("is-caught")).toBe(true);
    expect(screen.getByLabelText("Caught pitch colors")).toBeTruthy();
    expect(screen.queryByRole("status", { name: "Audio input is off" })).toBeNull();
    const caught = /Caught it/.test(screen.getByText(/Caught it|That was/).textContent ?? "");
    expect(getAppSetting("scores.best").catcher).toBe(caught ? 1 : undefined);
  });

  it("opens Rapid Fire and answers from the on-screen letters", async () => {
    renderApp();
    openGame(/Rapid Fire/);
    expect(await screen.findByRole("heading", { name: "Rapid Fire" })).toBeTruthy();
    expect(screen.queryByRole("status", { name: "Audio input is off" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Start reading" }));
    expect(screen.getByRole("figure", { name: /Rapid Fire .* staff/ })).toBeTruthy();
    const letters = screen.getByRole("group", { name: "Note letters" });
    expect(within(letters).getAllByRole("button")).toHaveLength(7);
    fireEvent.click(within(letters).getByRole("button", { name: "C" }));
    expect(screen.getByText(/Name the note|Correct answer/)).toBeTruthy();
  });

  it("opens Wave with an ordered moving staff and letter controls", async () => {
    renderApp();
    openGame(/^Wave/);
    expect(await screen.findByRole("heading", { name: "Wave" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start wave" }));
    expect(screen.getByRole("figure", { name: "Scrolling note-reading staff" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Note letters" })).toBeTruthy();
    expect(screen.getByText("Read from left to right")).toBeTruthy();
  });

  it("opens Note Defence with a selectable staff, three-answer queue, and fire controls", async () => {
    renderApp();
    openGame(/Note Defence/);
    expect(await screen.findByRole("heading", { name: "Note Defence" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start defence" }));
    expect(screen.getByRole("figure", { name: "Note Defence moving staff" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Aim at/ })).toHaveLength(3);
    expect(within(screen.getByRole("list", { name: "Loaded answer queue" })).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Fire" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Swap" })).toBeTruthy();
  });
});
