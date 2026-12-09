// Dashboard widgets: cards that can be hidden (⋯ › Hide, or the View menu),
// shown again (View menu: per widget, Show all, Hide all), enlarged
// (double-click an empty part of the card) into a large modal, and resized
// (drag the corner: height, and half/full width). While enlarged, a backdrop
// blocks the rest of the page; clicking it, or Escape, restores the widget.
//
// Every widget has a ⋯ menu in its top-right corner. Right-click opens the
// widget's settings in a popover at the pointer (or its menu, per
// `widgets.rightClick`); Shift+F10 inside the card opens the menu.
//
// Hidden widgets are remembered per workspace in the app setting
// `widgets.hidden` (ids prefixed with the workspace, e.g. "practice:tuner");
// sizes in `widgets.sizes` under the same keys.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { setAppSetting, useAppSetting } from "../../settings/appSettings";
import type { AppSettingId } from "../../settings/registry";
import { ContextMenu } from "./ContextMenu";
import { Button } from "./controls";
import { EnclosingMenuContext } from "./enclosingMenu";
import { PopoverButton } from "./PopoverButton";
import { cardContextMenu, ResizeHandle, useWidgetSize, WIDGET_SHORTCUTS, WidgetSettingsPopover } from "./WidgetFrame";
import { usePageShortcuts } from "../../lib/pageShortcuts";
import type { PopoverAnchor } from "./Popover";

interface Registered {
  id: string;
  label: string;
}

interface WidgetsState {
  scope: string;
  isHidden(id: string): boolean;
  setHidden(id: string, hidden: boolean): void;
  setAll(hidden: boolean): void;
  expanded: string | null;
  setExpanded(id: string | null): void;
  register(w: Registered): () => void;
  registered: Registered[];
}

const Ctx = createContext<WidgetsState | null>(null);

export function WidgetsProvider({ scope, children }: { scope: string; children: ReactNode }) {
  const hiddenList = useAppSetting("widgets.hidden");
  usePageShortcuts("Widgets", WIDGET_SHORTCUTS);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [registered, setRegistered] = useState<Registered[]>([]);
  const key = useCallback((id: string) => `${scope}:${id}`, [scope]);

  const register = useCallback((w: Registered) => {
    setRegistered((list) => (list.some((x) => x.id === w.id) ? list : [...list, w]));
    return () => setRegistered((list) => list.filter((x) => x.id !== w.id));
  }, []);

  const value = useMemo<WidgetsState>(() => {
    const hidden = new Set(hiddenList);
    const write = (next: Set<string>) => setAppSetting("widgets.hidden", [...next]);
    return {
      scope,
      isHidden: (id) => hidden.has(key(id)),
      setHidden: (id, h) => {
        const next = new Set(hidden);
        if (h) next.add(key(id));
        else next.delete(key(id));
        write(next);
      },
      setAll: (h) => {
        const next = new Set(hidden);
        for (const w of registered) {
          if (h) next.add(key(w.id));
          else next.delete(key(w.id));
        }
        write(next);
      },
      expanded,
      setExpanded,
      register,
      registered,
    };
  }, [hiddenList, expanded, registered, register, key, scope]);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !e.defaultPrevented && setExpanded(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  return (
    <Ctx.Provider value={value}>
      {children}
      {expanded && (
        <div
          className="widget-backdrop"
          role="presentation"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={() => setExpanded(null)}
        />
      )}
    </Ctx.Provider>
  );
}

export function useWidgets(): WidgetsState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useWidgets must be used inside <WidgetsProvider>");
  return ctx;
}

/** Elements whose double-click should keep its normal meaning (editing, selecting). */
const INTERACTIVE = "button, a, input, select, textarea, label, [role=radio], [role=slider], [role=separator], [contenteditable=true]";

export function Widget({
  id,
  label,
  className,
  wide = false,
  settings = [],
  settingsContent,
  children,
}: {
  id: string;
  label: string;
  className?: string;
  /** Spans two columns in the dashboard grid when there is room (until the user resizes it). */
  wide?: boolean;
  /** Registry settings shown in this widget's settings popover. */
  settings?: readonly AppSettingId[];
  /** Bespoke settings (engine-owned values) shown in the popover after `settings`. */
  settingsContent?: ReactNode;
  children: ReactNode;
}) {
  const w = useWidgets();
  const { register } = w;
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [settingsAt, setSettingsAt] = useState<PopoverAnchor | null>(null);
  const ref = useRef<HTMLElement>(null);
  const sizeKey = `${w.scope}:${id}`;
  const { size, resized, preview, commit } = useWidgetSize(sizeKey);
  useEffect(() => register({ id, label }), [register, id, label]);
  const enclosing = useMemo(() => ({ label: `${label} widget menu`, open: (x: number, y: number) => setMenu({ x, y }) }), [label]);
  const hidden = w.isHidden(id);
  const expanded = w.expanded === id;
  if (hidden) return null;
  const hasSettings = settings.length > 0 || !!settingsContent;
  const isWide = size.wide ?? wide;
  const openSettings = (anchor: PopoverAnchor) => setSettingsAt(anchor);
  const menuFromButton = () => {
    const r = document.activeElement?.getBoundingClientRect();
    setMenu({ x: r ? r.left : 0, y: r ? r.bottom : 0 });
  };
  return (
    <EnclosingMenuContext.Provider value={enclosing}>
      <section
        ref={ref}
        className={["card", "widget", className].filter(Boolean).join(" ")}
        aria-label={label}
        data-widget={id}
        data-wide={isWide || undefined}
        data-resized={size.height !== undefined || undefined}
        data-expanded={expanded || undefined}
        aria-modal={expanded || undefined}
        role={expanded ? "dialog" : undefined}
        style={size.height !== undefined && !expanded ? { height: size.height } : undefined}
        onContextMenu={(e) =>
          cardContextMenu(e, {
            hasSettings,
            openSettings: (x, y) => openSettings({ x, y }),
            openMenu: (x, y) => setMenu({ x, y }),
          })
        }
        onKeyDown={(e) => {
          if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
            e.preventDefault();
            const r = (e.target as Element).getBoundingClientRect();
            setMenu({ x: r.left, y: r.bottom });
          }
        }}
        onDoubleClick={(e) => {
          if ((e.target as Element).closest(INTERACTIVE)) return;
          w.setExpanded(expanded ? null : id);
        }}
      >
        <div className="widget-tools">
          <Button variant="ghost" size="sm" className="widget-more" aria-label={`${label} widget menu`} aria-haspopup="menu" title="Widget menu — or Shift+F10 inside it" onPress={menuFromButton}>
            ⋯
          </Button>
          {expanded && <Button variant="ghost" size="sm" icon="close" aria-label={`Restore ${label}`} onPress={() => w.setExpanded(null)} />}
        </div>
        {children}
        {!expanded && (
          <ResizeHandle
            label={label}
            target={ref}
            wide={isWide}
            onPreview={(s) => preview(s)}
            onCommit={(s) => commit(s === null ? null : { height: s.height, wide: s.wide === wide ? undefined : s.wide })}
          />
        )}
      </section>
      {settingsAt && (
        <WidgetSettingsPopover
          label={label}
          anchor={settingsAt}
          settingIds={settings}
          extra={settingsContent}
          onClose={() => setSettingsAt(null)}
          onMenu={(x, y) => setMenu({ x, y })}
        />
      )}
      {menu && (
        <ContextMenu
          label={`${label} widget`}
          x={menu.x}
          y={menu.y}
          items={[
            { id: "settings", label: `${label} settings…`, enabled: hasSettings, reason: "No settings for this widget" },
            { id: "expand", label: expanded ? "Restore size" : "Enlarge", enabled: true, separatorBefore: true },
            { id: "wide", label: isWide ? "Half width" : "Full width", enabled: !expanded },
            { id: "resetSize", label: "Reset size", enabled: resized },
            { id: "hide", label: "Hide widget", enabled: true },
            { id: "showAll", label: "Show all widgets", enabled: true, separatorBefore: true },
          ]}
          onSelect={(item) => {
            setMenu(null);
            if (item === "settings" && ref.current) openSettings({ element: ref.current, placement: "inside-end" });
            else if (item === "hide") {
              if (expanded) w.setExpanded(null);
              w.setHidden(id, true);
            } else if (item === "expand") w.setExpanded(expanded ? null : id);
            else if (item === "wide") commit({ height: size.height, wide: !isWide === wide ? undefined : !isWide });
            else if (item === "resetSize") commit(null);
            else if (item === "showAll") w.setAll(false);
          }}
          onClose={() => setMenu(null)}
        />
      )}
    </EnclosingMenuContext.Provider>
  );
}

/** "View" menu: show or hide each widget, or all of them. */
export function ViewMenu() {
  const w = useWidgets();
  const list = [...w.registered].sort((a, b) => a.label.localeCompare(b.label));
  return (
    <PopoverButton label="View" icon="more" role="menu" popoverLabel="Show or hide widgets" popoverClassName="view-menu-pop">
      <div className="view-menu-all">
        <Button variant="outline" size="sm" onPress={() => w.setAll(false)}>
          Show all
        </Button>
        <Button variant="outline" size="sm" onPress={() => w.setAll(true)}>
          Hide all
        </Button>
      </div>
      {list.map((x) => (
        <label key={x.id} className="view-menu-item" role="menuitemcheckbox" aria-checked={!w.isHidden(x.id)}>
          <input type="checkbox" checked={!w.isHidden(x.id)} onChange={(e) => w.setHidden(x.id, !e.currentTarget.checked)} />
          {x.label}
        </label>
      ))}
      <p className="hint">Right-click a widget for its settings, ⋯ for its menu, double-click to enlarge, drag its corner to resize.</p>
    </PopoverButton>
  );
}
