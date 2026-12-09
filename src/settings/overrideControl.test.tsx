// Per-tool override controls (settings README "Shared settings with per-tool overrides").

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { getAppSetting, resetAppSettings, setAppSetting } from "./appSettings";
import { settingById, type SettingDef } from "./registry";
import { SettingControl } from "./SettingControl";

afterEach(() => resetAppSettings());

describe("override controls", () => {
  it("a choice offers Shared (with the shared value) and stores null for it", () => {
    render(<SettingControl def={settingById("practice.theory.keyboard.labels") as SettingDef} />);
    const group = screen.getByRole("radiogroup", { name: "Key names" });
    expect(within(group).getByRole("radio", { name: "Off" }).getAttribute("aria-checked")).toBe("true");
    act(() => setAppSetting("keyboard.keyLabels", "white"));
    fireEvent.click(within(group).getByRole("radio", { name: "Shared (White keys)" }));
    expect(getAppSetting("practice.theory.keyboard.labels")).toBeNull();
    expect(within(group).getByRole("radio", { name: "Shared (White keys)" }).getAttribute("aria-checked")).toBe("true");
  });

  it("a number override can go back to the shared value", () => {
    render(<SettingControl def={settingById("games.minClarity") as SettingDef} />);
    expect(screen.getByRole("group", { name: "Glider clarity (shared)" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Increase Glider clarity (shared)" }));
    expect(getAppSetting("games.minClarity")).toBeCloseTo(0.81);
    fireEvent.click(screen.getByRole("button", { name: "Use shared value (0.80)" }));
    expect(getAppSetting("games.minClarity")).toBeNull();
  });
});
