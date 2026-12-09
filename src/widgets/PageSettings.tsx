// The page's own settings (the middle of the three settings levels: widget,
// page, All settings): the Options button's popover and the dashboard's
// Page settings section render the same body.

import type { ReactNode } from "react";
import { Button } from "../components/ui/controls";
import { PopoverButton } from "../components/ui/PopoverButton";
import { ToolOptions } from "../components/ui/ToolOptions";
import { useUiOptional } from "../components/UiContext";
import { useWidgets } from "./context";

/** The page's Options popover: its own settings (the middle of the three settings levels). */
export function PageSettingsButton({
  label = "Options",
  extra: own,
}: {
  label?: string;
  /** Bespoke controls that need the page's own state (e.g. Play along's Learn keys). */
  extra?: ReactNode;
}) {
  const w = useWidgets();
  const ui = useUiOptional();
  const { ids, open } = w.pageSettings;
  const extra = own ?? w.pageSettings.extra;
  if (open)
    return (
      <Button variant="ghost" size="sm" icon="settings" onPress={open}>
        {label}
      </Button>
    );
  if (ids.length === 0 && !extra) return null;
  return (
    <PopoverButton
      className={own ? "page-options page-options-extra" : "page-options"}
      label={label} icon="settings" popoverLabel={`${w.title} settings`} popoverClassName="widget-settings page-settings-pop" width={360} title={`${w.title} settings`}>
      {(close) => <PageSettingsBody extra={extra} onDone={close} openAll={ui ? () => ui.openAdvancedSettings("practice") : undefined} />}
    </PopoverButton>
  );
}

/** Page settings: registry rows, bespoke extras, and the way to every setting. */
export function PageSettingsBody({ extra: own, onDone, openAll }: { extra?: ReactNode; onDone?: () => void; openAll?: () => void }) {
  const w = useWidgets();
  const { ids } = w.pageSettings;
  const extra = own ?? w.pageSettings.extra;
  return (
    <div className="popover-panel">
      <ToolOptions ids={[...ids]} label={`${w.title} settings`} className="tool-options-stack">
        {extra}
      </ToolOptions>
      {openAll && (
        <div className="pl-row">
          <Button
            size="sm"
            variant="ghost"
            onPress={() => {
              onDone?.();
              openAll();
            }}
          >
            All Practice settings…
          </Button>
        </div>
      )}
      <p className="hint">Right-click a widget for its own settings. Right-click a setting for its details.</p>
    </div>
  );
}
