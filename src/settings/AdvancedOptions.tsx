// Page Options: the complete user-facing configuration for the page at hand.
// Values still come from the one global registry; this is a contextual view,
// not a second settings store. Opens in the shared Popover.

import { PopoverButton } from "../components/ui/PopoverButton";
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
  const ui = useUi();
  const { loadHardware } = useEngineActions();
  const defs = SETTINGS.filter((s) => s.tier !== "internal" && categories.includes(s.category));
  if (defs.length === 0 && inputs.length === 0 && !tuner && !tab) return null;
  const tabLabel = tab ? SETTINGS_TABS.find((t) => t.id === tab)?.label : null;
  return (
    <PopoverButton
      className="advanced"
      label={label}
      icon="settings"
      popoverLabel={label}
      popoverClassName="advanced-popover"
      onOpen={() => {
        if (inputs.length > 0) void loadHardware();
      }}
    >
      {(close) => (
        <>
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
                close();
                ui.openAdvancedSettings(tab);
              }}
            >
              All {tabLabel} settings…
            </Button>
          )}
        </>
      )}
    </PopoverButton>
  );
}
