// The page's own settings (the middle of the three settings levels: widget,
// page, All settings): the Options button's popover and the dashboard's
// Page settings section render the same body.

import { Button } from "../components/ui/controls";
import { PopoverButton } from "../components/ui/PopoverButton";
import { ToolOptions } from "../components/ui/ToolOptions";
import { useUiOptional } from "../components/UiContext";
import { useWidgets } from "./context";

/** The page's Options popover: its own settings (the middle of the three settings levels). */
export function PageSettingsButton({ label = "Options" }: { label?: string }) {
  const w = useWidgets();
  const ui = useUiOptional();
  const { ids, extra, open } = w.pageSettings;
  if (open)
    return (
      <Button variant="ghost" size="sm" icon="settings" onPress={open}>
        {label}
      </Button>
    );
  if (ids.length === 0 && !extra) return null;
  return (
    <PopoverButton label={label} icon="settings" popoverLabel={`${w.title} settings`} popoverClassName="widget-settings page-settings-pop" width={360} title={`${w.title} settings`}>
      {(close) => <PageSettingsBody onDone={close} openAll={ui ? () => ui.openAdvancedSettings("practice") : undefined} />}
    </PopoverButton>
  );
}

/** Page settings: registry rows, bespoke extras, and the way to every setting. */
export function PageSettingsBody({ onDone, openAll }: { onDone?: () => void; openAll?: () => void }) {
  const w = useWidgets();
  const { ids, extra } = w.pageSettings;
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
