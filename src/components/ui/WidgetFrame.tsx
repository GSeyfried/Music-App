// Pieces every widget-like card shares (dashboard Widgets and Theory panels,
// backlog #7 / #9): the settings popover that opens over the card, the
// resize corner, the saved size and the right-click choice. Cards also
// provide EnclosingMenuContext (./enclosingMenu) so a setting's details
// popover can offer the card's menu.

import { useState, type ReactNode, type RefObject } from "react";
import { getAppSetting, setAppSetting, useAppSetting } from "../../settings/appSettings";
import { SETTINGS, settingById, type AppSettingId, type SettingDef } from "../../settings/registry";
import { ToolOptions } from "./ToolOptions";
import type { PageShortcut } from "../../lib/pageShortcuts";
import { Button } from "./controls";
import { Popover, type PopoverAnchor } from "./Popover";
import { normalizeWidgetSizes, resizeFromDrag, resizeFromKey, withSize, type ResizeLimits, type WidgetSize } from "./widgetSize";

const limits = (): ResizeLimits => ({
  minHeight: getAppSetting("widgets.minHeightPx"),
  maxHeight: getAppSetting("widgets.maxHeightPx"),
  wideSnapPx: getAppSetting("widgets.wideSnapPx"),
});

/**
 * The saved size of one card (`key` = "<scope>:<id>"). `preview` changes it
 * while dragging without saving; `commit` saves.
 */
export function useWidgetSize(key: string) {
  const sizes = normalizeWidgetSizes(useAppSetting("widgets.sizes"));
  const [preview, setPreview] = useState<WidgetSize | null>(null);
  const saved = sizes[key] ?? {};
  const size = preview ?? saved;
  return {
    size,
    resized: saved.height !== undefined || saved.wide !== undefined,
    preview: setPreview,
    commit(next: WidgetSize | null) {
      setPreview(null);
      setAppSetting("widgets.sizes", withSize(normalizeWidgetSizes(getAppSetting("widgets.sizes")), key, next));
    },
  };
}

/**
 * The corner handle. Drag down/up for height, sideways past
 * `widgets.wideSnapPx` for half/full width. Keyboard: arrows (focus the
 * handle with Tab). Double-click resets.
 */
export function ResizeHandle({
  label,
  target,
  wide,
  onPreview,
  onCommit,
}: {
  label: string;
  target: RefObject<HTMLElement>;
  wide: boolean;
  onPreview: (size: { height: number; wide: boolean }) => void;
  /** null = reset to the natural size. */
  onCommit: (size: { height: number; wide: boolean } | null) => void;
}) {
  return (
    <span
      className="widget-resize"
      role="separator"
      aria-orientation="horizontal"
      aria-label={`Resize ${label}`}
      title="Drag to resize (sideways for half/full width). Arrow keys too. Double-click to reset."
      tabIndex={0}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        const el = target.current;
        if (!el) return;
        e.preventDefault();
        e.stopPropagation();
        const start = { height: el.getBoundingClientRect().height || el.offsetHeight, wide };
        const x0 = e.clientX;
        const y0 = e.clientY;
        const lim = limits();
        let last = start;
        const move = (ev: PointerEvent) => {
          last = resizeFromDrag(start, ev.clientX - x0, ev.clientY - y0, lim);
          onPreview(last);
        };
        const up = () => {
          window.removeEventListener("pointermove", move);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("pointercancel", up);
          if (last !== start) onCommit(last);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", up);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onCommit(null);
      }}
      onKeyDown={(e) => {
        const el = target.current;
        if (!el) return;
        const start = { height: el.getBoundingClientRect().height || el.offsetHeight, wide };
        const next = resizeFromKey(start, e.key, getAppSetting("widgets.resizeStepPx"), limits());
        if (!next) return;
        e.preventDefault();
        e.stopPropagation();
        onCommit(next);
      }}
    >
      <svg viewBox="0 0 10 10" aria-hidden="true">
        <path d="M9 3 L3 9 M9 6 L6 9" />
      </svg>
    </span>
  );
}

/** Keys every widget / panel page offers (listed first in the shortcut sheet via usePageShortcuts). */
export const WIDGET_SHORTCUTS: PageShortcut[] = [
  { keys: ["Shift", "F10"], label: "Widget or panel menu (focus inside it); on a setting, its details" },
  { keys: ["↑", "↓"], label: "Resize corner focused: shorter / taller" },
  { keys: ["←", "→"], label: "Resize corner focused: half / full width" },
  { keys: ["Esc"], label: "Close a popover, or restore an enlarged widget" },
];

/** The user-facing (non-internal) registry settings of some categories, for a widget's `settings`. */
export function settingIdsIn(...categories: string[]): AppSettingId[] {
  return SETTINGS.filter((s) => s.source === "app" && s.tier !== "internal" && categories.includes(s.category)).map((s) => s.id as AppSettingId);
}

/** Right-click on a card: its settings popover or its menu, per `widgets.rightClick`. */
export function cardContextMenu(
  e: { target: EventTarget; clientX: number; clientY: number; preventDefault(): void },
  card: { hasSettings: boolean; openSettings: (x: number, y: number) => void; openMenu: (x: number, y: number) => void },
) {
  if ((e.target as Element).closest("input, textarea, select, [contenteditable=true]")) return;
  e.preventDefault();
  if (card.hasSettings && getAppSetting("widgets.rightClick") === "settings") card.openSettings(e.clientX, e.clientY);
  else card.openMenu(e.clientX, e.clientY);
}

/**
 * A card's own settings, in a popover over the card (#9): anchored at the
 * pointer after a right-click, or at the card's top-right from a button.
 */
export function WidgetSettingsPopover({
  label,
  anchor,
  settingIds = [],
  extra,
  onClose,
  onMenu,
}: {
  /** e.g. "Piano panel" or "Tuner". */
  label: string;
  anchor: PopoverAnchor;
  settingIds?: readonly AppSettingId[];
  /** Bespoke controls (engine-owned settings) shown after the registry rows. */
  extra?: ReactNode;
  onClose: () => void;
  /** Opens the card's menu (Hide, size, move…). */
  onMenu?: (x: number, y: number) => void;
}) {
  const defs = settingIds.map((id) => settingById(id)).filter((d): d is SettingDef => !!d);
  return (
    <Popover label={`${label} settings`} anchor={anchor} onClose={onClose} className="widget-settings" width={340}>
      <div className="popover-panel">
        <div className="popover-head" data-popover-drag>
          <strong>{label}</strong>
          {onMenu && (
            <Button
              size="sm"
              variant="ghost"
              aria-label={`${label} menu`}
              title="Hide, size, move…"
              onPress={() => {
                const r = document.activeElement?.getBoundingClientRect();
                onClose();
                onMenu(r ? r.left : 0, r ? r.bottom : 0);
              }}
            >
              ⋯
            </Button>
          )}
          <Button size="sm" variant="ghost" icon="close" aria-label="Close" onPress={onClose} />
        </div>
        {(defs.length > 0 || extra) && (
          <ToolOptions ids={defs.map((d) => d.id)} label={`${label} settings`} className="tool-options-stack">
            {extra}
          </ToolOptions>
        )}
        {defs.length === 0 && !extra && <p className="hint">This has no display options.</p>}
        <p className="hint">Right-click or long-press a setting for its details.</p>
      </div>
    </Popover>
  );
}
