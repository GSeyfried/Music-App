// One movable Theory panel (Staff, Name, Piano, Sound). Three levels of control:
//   • the panel itself — right-click for its settings in a popover at the pointer
//     (or its menu, per widgets.rightClick), ⋯ for Hide / width / move / size,
//     double-click an empty part for its settings (or width, per
//     practice.theory.panelDoubleClick), drag its ⠿ handle onto another panel
//     (or focus it and press the arrow keys) to reorder, drag its corner to resize;
//   • page Options in the Theory corner (topic pools, behaviour);
//   • All Practice settings (the app-wide Advanced settings tab).
// The layout is the shared page layout (src/widgets/pageLayout.ts) under
// "theory" in `widgets.layouts`; heights in `widgets.sizes` ("theory:<panel>").
// The panels and their settings are declared in src/widgets/pageWidgets.ts.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ContextMenu } from "../components/ui/ContextMenu";
import { Button } from "../components/ui/controls";
import { EnclosingMenuContext } from "../components/ui/enclosingMenu";
import type { PopoverAnchor } from "../components/ui/Popover";
import { cardContextMenu, ResizeHandle, useWidgetSize, WidgetSettingsPopover } from "../components/ui/WidgetFrame";
import { getAppSetting } from "../settings/appSettings";
import type { AppSettingId, TheoryPanelId } from "../settings/registry";
import { useWidgets } from "../widgets/context";
import { setWide } from "../widgets/pageLayout";
import { PAGE_WIDGETS } from "../widgets/pageWidgets";
import { PageMenu, useWidgetMove } from "../widgets/WidgetPage";

/** Each panel's own display features (declared with the panels). */
export const PANEL_SETTINGS = Object.fromEntries(PAGE_WIDGETS.theory.widgets.map((w) => [w.id, w.settings ?? []])) as unknown as Record<TheoryPanelId, readonly AppSettingId[]>;

/** Double-clicks on these keep their normal meaning. */
const INTERACTIVE = "button, a, input, select, textarea, label, [role=button], [role=radio], [role=slider], [role=separator], [contenteditable=true]";

export interface TheoryPanelProps {
  id: TheoryPanelId;
  label: string;
  role: "prompt" | "answer" | "off";
  roleText: string;
  wide: boolean;
  /** Visible panel ids in order (for Move earlier/later). */
  visible: TheoryPanelId[];
  className?: string;
  /** data-* attributes for the panel's display features (size, contrast). */
  data?: Record<string, string>;
  children: ReactNode;
}

const PROMPT_LOCK = "This panel shows the question. Pick another prompt first.";

export function TheoryPanel({ id, label, role, roleText, wide, visible, className, data, children }: TheoryPanelProps) {
  const w = useWidgets();
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [settingsAt, setSettingsAt] = useState<PopoverAnchor | null>(null);
  const ref = useRef<HTMLElement>(null);
  const { size, resized, preview, commit } = useWidgetSize(`theory:${id}`);
  const enclosing = useMemo(() => ({ label: `${label} panel menu`, open: (x: number, y: number) => setMenu({ x, y }) }), [label]);
  const isPrompt = role === "prompt";
  const index = visible.indexOf(id);
  const settingIds = PANEL_SETTINGS[id];
  const defaultWide = id === "piano";
  const move = useWidgetMove(id, `${label} panel`);
  // While dragging the corner the preview's width shows before it is saved to the layout.
  const isWide = size.wide ?? wide;
  const saveWide = (next: boolean) => w.edit((l) => setWide(l, id, next, defaultWide));

  // Listed in the page dashboard while on screen; the prompt panel cannot be hidden.
  const api = useRef({ isPrompt, label });
  api.current = { isPrompt, label };
  const { register } = w;
  useEffect(
    () =>
      register({
        id,
        label: `${label} panel`,
        hasSettings: settingIds.length > 0,
        locked: isPrompt ? PROMPT_LOCK : undefined,
        openSettings: () => ref.current && setSettingsAt({ element: ref.current, placement: "inside-end" }),
        focus: () => {
          ref.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
          ref.current?.focus({ preventScroll: true });
        },
      }),
    [register, id, label, isPrompt, settingIds.length],
  );

  const openMenu = (x: number, y: number) => setMenu({ x, y });
  const openSettingsOver = () => ref.current && setSettingsAt({ element: ref.current, placement: "inside-end" });
  const select = (item: string) => {
    setMenu(null);
    if (item === "settings") openSettingsOver();
    else if (item === "hide") w.setHidden(id, true);
    else if (item === "wide") saveWide(!wide);
    else if (item === "earlier") w.move(id, -1);
    else if (item === "later") w.move(id, 1);
    else if (item === "resetSize") commit(null);
    else if (item === "showAll") w.setAll(false);
    else if (item === "dashboard") w.openDashboard(ref.current ? { element: ref.current, placement: "inside-end" } : undefined);
    else if (item === "reset") w.reset();
  };

  return (
    <EnclosingMenuContext.Provider value={enclosing}>
      <section
        ref={ref}
        tabIndex={-1}
        className={["chord-panel", `theory-panel-${id}`, isWide ? "chord-panel-wide" : "", className].filter(Boolean).join(" ")}
        aria-label={`${label} panel`}
        data-role={role}
        data-resized={size.height !== undefined || undefined}
        style={size.height !== undefined ? { height: size.height } : undefined}
        {...Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [`data-${k}`, v]))}
        {...move.dropProps}
        onContextMenu={(e) =>
          cardContextMenu(e, {
            hasSettings: settingIds.length > 0,
            openSettings: (x, y) => setSettingsAt({ x, y }),
            openMenu,
          })
        }
        onKeyDown={(e) => {
          // The keyboard way in: Shift+F10 or the context-menu key opens the panel menu.
          if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
            e.preventDefault();
            const r = (e.target as Element).getBoundingClientRect();
            openMenu(r.left, r.bottom);
          }
        }}
        onDoubleClick={(e) => {
          if ((e.target as Element).closest(INTERACTIVE)) return;
          if (getAppSetting("practice.theory.panelDoubleClick") === "width") saveWide(!wide);
          else openSettingsOver();
        }}
      >
        <div className="theory-panel-head">
          {move.handle}
          <strong>{label}</strong>
          <span className="theory-role" data-role={role}>{roleText}</span>
          <Button
            size="sm"
            variant="ghost"
            className="theory-panel-more"
            aria-label={`${label} panel menu`}
            aria-haspopup="menu"
            title="Panel menu — or Shift+F10 inside the panel"
            onPress={() => {
              const r = document.activeElement?.getBoundingClientRect();
              openMenu(r ? r.left : 0, r ? r.bottom : 0);
            }}
          >
            ⋯
          </Button>
        </div>
        {children}
        <ResizeHandle
          label={`${label} panel`}
          target={ref}
          wide={wide}
          onPreview={(s) => preview(s)}
          onCommit={(s) => {
            // Width lives in the page layout; only the height goes in widgets.sizes.
            if (s && s.wide !== wide) saveWide(s.wide);
            commit(s ? { height: s.height } : null);
          }}
        />
      </section>
      {settingsAt && (
        <WidgetSettingsPopover label={`${label} panel`} anchor={settingsAt} settingIds={settingIds} onClose={() => setSettingsAt(null)} onMenu={openMenu} />
      )}
      {menu && (
        <ContextMenu
          label={`${label} panel`}
          x={menu.x}
          y={menu.y}
          items={[
            { id: "settings", label: `${label} settings…`, enabled: settingIds.length > 0, reason: "No display options" },
            { id: "hide", label: "Hide panel", enabled: !isPrompt, reason: PROMPT_LOCK },
            { id: "wide", label: wide ? "Half width" : "Full width", enabled: true },
            { id: "resetSize", label: "Reset height", enabled: resized },
            { id: "earlier", label: "Move earlier", enabled: index > 0, separatorBefore: true },
            { id: "later", label: "Move later", enabled: index >= 0 && index < visible.length - 1 },
            { id: "showAll", label: "Show all panels", enabled: true, separatorBefore: true },
            { id: "dashboard", label: "Page dashboard…", enabled: true },
            { id: "reset", label: "Reset layout", enabled: true },
          ]}
          onSelect={select}
          onClose={() => setMenu(null)}
        />
      )}
    </EnclosingMenuContext.Provider>
  );
}

/** The “Panels” menu: the page dashboard (show or hide each panel, settings, keys, reset). */
export function PanelsMenu(_: { prompt?: TheoryPanelId; soundOn?: boolean }) {
  return <PageMenu label="Panels" />;
}
