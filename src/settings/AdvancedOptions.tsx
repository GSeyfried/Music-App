// Page Options: the complete user-facing configuration for the page at hand.
// Values still come from the one global registry; this is a contextual view,
// not a second settings store.

import { useEffect, useRef, useState } from "react";
import { Button } from "../components/ui/controls";
import { useUi } from "../components/UiContext";
import { useEngineActions } from "../engine/EngineContext";
import { DeviceSelect, StartStopInput } from "../components/InputControls";
import { InputRoutePicker } from "../components/ChannelMeters";
import { MidiSection } from "../components/HardwarePanels";
import { SETTINGS } from "./registry";
import { SETTINGS_TABS, type SettingsTabId } from "./settingsTabs";
import { SettingControl } from "./SettingControl";
import { TunerSettings } from "../components/SettingsSheet";

export function AdvancedOptions({
  categories,
  inputs = [],
  label = "Options",
  tab,
  tuner = false,
}: {
  categories: string[];
  inputs?: ("microphone" | "midi")[];
  label?: string;
  tab?: SettingsTabId;
  tuner?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ui = useUi();
  const { loadHardware } = useEngineActions();
  const root = useRef<HTMLDivElement>(null);
  const defs = SETTINGS.filter((s) => s.tier !== "internal" && categories.includes(s.category));
  useEffect(() => {
    if (!open) return;
    if (inputs.length > 0) void loadHardware();
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [inputs.length, loadHardware, open]);
  if (defs.length === 0 && inputs.length === 0 && !tuner && !tab) return null;
  const tabLabel = tab ? SETTINGS_TABS.find((t) => t.id === tab)?.label : null;
  return (
    <div className="advanced" ref={root}>
      <Button variant="ghost" size="sm" icon="settings" aria-expanded={open} onPress={() => setOpen(!open)}>
        {label}
      </Button>
      {open && (
        <div className="advanced-popover" role="dialog" aria-label={label}>
          {inputs.includes("microphone") && (
            <section>
              <h4>Microphone input</h4>
              <DeviceSelect />
              <StartStopInput />
              <InputRoutePicker />
            </section>
          )}
          {inputs.includes("midi") && (
            <section>
              <h4>MIDI input</h4>
              <MidiSection />
            </section>
          )}
          {tuner && (
            <section>
              <h4>Pitch analysis</h4>
              <TunerSettings />
            </section>
          )}
          {categories.map((c) => {
            const inCat = defs.filter((d) => d.category === c);
            if (inCat.length === 0) return null;
            return (
              <section key={c}>
                <h4>{c}</h4>
                {inCat.map((d) => (
                  <SettingControl key={d.id} def={d} />
                ))}
              </section>
            );
          })}
          {tab && (
            <Button
              variant="ghost"
              size="sm"
              className="advanced-all"
              onPress={() => {
                setOpen(false);
                ui.openAdvancedSettings(tab);
              }}
            >
              All {tabLabel} settings…
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
