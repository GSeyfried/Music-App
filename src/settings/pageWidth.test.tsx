import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import App from "../App";
import { createEngine } from "../engine/client";
import { MockEngine } from "../engine/mock";
import { resetAppSettings, setAppSetting } from "./appSettings";

afterEach(() => {
  cleanup();
  resetAppSettings();
});

describe("ui.pageWidth", () => {
  it("fills the window by default and caps pages only when asked", () => {
    render(<App client={createEngine(new MockEngine({ realtime: false }))} />);
    const max = () => document.documentElement.style.getPropertyValue("--page-max");
    expect(max()).toBe("");
    act(() => setAppSetting("ui.pageWidth", "comfortable"));
    expect(max()).toBe("1100px");
    act(() => setAppSetting("ui.pageWidth", "wide"));
    expect(max()).toBe("1600px");
    act(() => setAppSetting("ui.pageWidth", "fill"));
    expect(max()).toBe("");
  });
});
