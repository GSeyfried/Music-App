// Page Options: registry settings with tier "advanced" for the categories of
// the page at hand, one click away from its day-to-day controls, plus a link to
// that area's full tab in Advanced settings (settingsTabs.ts).

import { useEffect, useRef, useState } from "react";
import { Button } from "../components/ui/controls";
import { useUi } from "../components/UiContext";
import { SETTINGS } from "./registry";
import { SETTINGS_TABS, type SettingsTabId } from "./settingsTabs";
import { SettingControl } from "./SettingControl";

export function AdvancedOptions({ categories, label = "Options", tab }: { categories: string[]; label?: string; tab?: SettingsTabId }) {
  const [open, setOpen] = useState(false);
  const ui = useUi();
  const root = useRef<HTMLDivElement>(null);
  const defs = SETTINGS.filter((s) => s.tier === "advanced" && categories.includes(s.category));
  useEffect(() => {
    if (!open) return;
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
  }, [open]);
  if (defs.length === 0 && !tab) return null;
  const tabLabel = tab ? SETTINGS_TABS.find((t) => t.id === tab)?.label : null;
  return (
    <div className="advanced" ref={root}>
      <Button variant="ghost" size="sm" icon="settings" aria-expanded={open} onPress={() => setOpen(!open)}>
        {label}
      </Button>
      {open && (
        <div className="advanced-popover" role="dialog" aria-label={label}>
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
