// Widget pages (REQUESTS #6, #7, #9; Theory is the model). A page wraps its
// content in <WidgetsProvider page="…"> and its cards in <Widget id="…">.
// Every widget can be:
//   • reordered: drag its ⠿ handle onto another widget, or focus the handle and
//     press the arrow keys, or ⋯ › Move earlier / later;
//   • hidden and shown: ⋯ › Hide, the Page menu, or the Esc dashboard;
//   • resized: drag its corner (height; sideways for half/full width), arrows
//     on the corner, double-click it to reset;
//   • enlarged: double-click an empty part (Esc or the backdrop restores);
//   • configured: right-click (or ⋯ › Settings…) opens its settings popover.
// The page has an Options popover (page settings) and a dashboard (Esc, or the
// Page button) listing its widgets, settings and keys. Layouts are saved per
// page in `widgets.layouts` (./pageLayout.ts), heights in `widgets.sizes`
// ("<page>:<widget>"). Pages declare their widgets in ./pageWidgets.ts.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent, type ReactNode } from "react";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import type { AppSettingId } from "../settings/registry";
import { ContextMenu } from "../components/ui/ContextMenu";
import { Button } from "../components/ui/controls";
import { EnclosingMenuContext } from "../components/ui/enclosingMenu";
import type { PopoverAnchor } from "../components/ui/Popover";
import { cardContextMenu, ResizeHandle, useWidgetSize, WIDGET_SHORTCUTS, WidgetSettingsPopover } from "../components/ui/WidgetFrame";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { normalizeWidgetSizes } from "../components/ui/widgetSize";
import { WidgetsCtx, useWidgets, type PageSettings, type RegisteredWidget, type WidgetsState } from "./context";
import { registerEscDashboard } from "./escDashboard";
import { compactLayout, dropWidget, isWide, normalizeLayout, orderOf, setHidden, setWide, stepWidget, type PageLayout } from "./pageLayout";
import { pageDecl, widgetDecl } from "./pageWidgets";
import { PageDashboard } from "./PageDashboard";

export { useWidgets } from "./context";
export { PageSettingsButton } from "./PageSettings";

const readLayout = (page: string, ids: readonly string[]) => normalizeLayout(getAppSetting("widgets.layouts")[page], ids);

/** Saves a page's layout (only what differs from the declared default). */
export function savePageLayout(page: string, ids: readonly string[], next: PageLayout) {
  const all = { ...getAppSetting("widgets.layouts") };
  const stored = compactLayout(next, ids);
  if (Object.keys(stored).length) all[page] = stored;
  else delete all[page];
  setAppSetting("widgets.layouts", all);
}

/** Resets a page: its saved layout and every saved height under "<page>:". */
export function resetPageLayout(page: string) {
  const all = { ...getAppSetting("widgets.layouts") };
  delete all[page];
  setAppSetting("widgets.layouts", all);
  const sizes = normalizeWidgetSizes(getAppSetting("widgets.sizes"));
  setAppSetting("widgets.sizes", Object.fromEntries(Object.entries(sizes).filter(([k]) => !k.startsWith(`${page}:`))));
}

/** After a keyboard move, keep focus on the moved widget's handle (Theory re-sorts the DOM). */
const refocusHandle = (page: string, id: string) =>
  requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-move-handle="${`${page}:${id}`.replace(/["\\]/g, "\\$&")}"]`)?.focus());

export function WidgetsProvider({
  page,
  scope,
  title,
  settings,
  settingsExtra,
  onPageSettings,
  children,
}: {
  /** Layout key (./pageWidgets.ts). */
  page?: string;
  /** @deprecated old name of `page`. */
  scope?: string;
  /** Dashboard title (defaults to the declaration's). */
  title?: string;
  /** Page settings (defaults to the declaration's). */
  settings?: readonly AppSettingId[];
  /** Bespoke page settings after the registry rows. */
  settingsExtra?: ReactNode;
  /** The page has its own settings surface; the dashboard opens it. */
  onPageSettings?: () => void;
  children: ReactNode;
}) {
  const key = page ?? scope ?? "page";
  const decl = pageDecl(key);
  const stored = useAppSetting("widgets.layouts")[key];
  usePageShortcuts("Widgets", WIDGET_SHORTCUTS);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [registered, setRegistered] = useState<RegisteredWidget[]>([]);
  const [dashboard, setDashboard] = useState<PopoverAnchor | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const register = useCallback((w: RegisteredWidget) => {
    setRegistered((list) => [...list.filter((x) => x.id !== w.id), w]);
    return () => setRegistered((list) => list.filter((x) => x !== w));
  }, []);

  const declaredIds = useMemo(() => decl?.widgets.map((w) => w.id) ?? [], [decl]);
  const regIds = registered.map((r) => r.id).join("\n");
  const ids = useMemo(() => [...declaredIds, ...(regIds ? regIds.split("\n") : []).filter((id) => !declaredIds.includes(id))], [declaredIds, regIds]);
  const layout = useMemo(() => normalizeLayout(stored, ids), [stored, ids]);
  // Latest values for callbacks that outlive a render (keyboard moves, the Esc opener).
  const latest = useRef({ ids, registered });
  latest.current = { ids, registered };

  const value = useMemo<WidgetsState>(() => {
    const edit = (fn: (l: PageLayout) => PageLayout) => {
      const ids = latest.current.ids;
      savePageLayout(key, ids, fn(readLayout(key, ids)));
    };
    const shown = (l: PageLayout) => l.order.filter((id) => latest.current.registered.some((r) => r.id === id) && !l.hidden.includes(id));
    return {
      page: key,
      title: title ?? decl?.title ?? key,
      decl,
      layout,
      ids,
      visible: shown(layout),
      edit,
      isHidden: (id) => layout.hidden.includes(id),
      setHidden: (id, h) => edit((l) => setHidden(l, id, h)),
      setAll: (h) =>
        edit((l) => latest.current.registered.filter((r) => !r.locked).reduce((acc, r) => setHidden(acc, r.id, h), l)),
      move: (id, step) => {
        edit((l) => stepWidget(l, id, step, shown(l)));
        refocusHandle(key, id);
      },
      drop: (dragged, target) => edit((l) => dropWidget(l, dragged, target)),
      reset: () => resetPageLayout(key),
      expanded,
      setExpanded,
      register,
      registered,
      pageSettings: { ids: settings ?? decl?.settings ?? [], extra: settingsExtra, open: onPageSettings } satisfies PageSettings,
      dashboardOpen: dashboard !== null,
      openDashboard: (anchor) => setDashboard(anchor ?? { x: Math.max(8, window.innerWidth - 400), y: 72 }),
      closeDashboard: () => setDashboard(null),
    };
  }, [key, title, decl, layout, ids, expanded, register, registered, settings, settingsExtra, onPageSettings, dashboard]);

  // Esc with nothing open shows this page's dashboard (nav.escAction).
  useEffect(() => registerEscDashboard(() => setDashboard({ x: Math.max(8, window.innerWidth - 400), y: 72 })), []);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      setExpanded(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);

  // CSS `order` controls the picture, but keyboard focus follows the DOM.
  // Move each sibling set of widgets into saved layout order as well. Moving
  // an existing node preserves its state; keyboard moves refocus the handle
  // after this layout effect.
  useLayoutEffect(() => {
    const nodes = [...(root.current?.querySelectorAll<HTMLElement>("[data-widget]") ?? [])];
    const parents = new Map<HTMLElement, HTMLElement[]>();
    for (const node of nodes) {
      const parent = node.parentElement;
      if (parent) parents.set(parent, [...(parents.get(parent) ?? []), node]);
    }
    for (const [parent, siblings] of parents) {
      const sorted = [...siblings].sort((a, b) => orderOf(layout, a.dataset.widget ?? "") - orderOf(layout, b.dataset.widget ?? ""));
      let cursor: ChildNode | null = siblings[0];
      for (const node of sorted) {
        if (node === cursor) cursor = cursor.nextSibling;
        else parent.insertBefore(node, cursor);
      }
    }
  }, [layout]);

  return (
    <WidgetsCtx.Provider value={value}>
      <div ref={root} className="widgets-provider">
        {children}
      </div>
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
      {dashboard && <PageDashboard anchor={dashboard} onClose={() => setDashboard(null)} />}
    </WidgetsCtx.Provider>
  );
}

// ---- Reordering: drag the handle onto another widget, or arrow keys on the handle ----------------

const dragType = (page: string) => `application/x-widget-${page.toLowerCase().replace(/[^a-z0-9-]/g, "-")}`;

/** Props for a widget's drop target and its ⠿ handle (shared by Widget and Theory's panels). */
export function useWidgetMove(id: string, label: string) {
  const w = useWidgets();
  const [over, setOver] = useState(false);
  const type = dragType(w.page);
  const index = w.visible.indexOf(id);
  return {
    dropProps: {
      "data-drop": over || undefined,
      onDragOver: (e: DragEvent) => {
        if (!e.dataTransfer.types.includes(type)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setOver(true);
      },
      onDragLeave: (e: DragEvent) => {
        // Only when the pointer really leaves (not when it moves onto a child).
        if (!(e.currentTarget as Element).contains(e.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (e: DragEvent) => {
        setOver(false);
        const dragged = e.dataTransfer.getData(type);
        if (!dragged || dragged === id) return;
        e.preventDefault();
        w.drop(dragged, id);
      },
    },
    handle: (
      <button
        type="button"
        className="widget-move"
        draggable
        data-move-handle={`${w.page}:${id}`}
        aria-label={`Move ${label}`}
        aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
        title="Drag onto another widget to move it, or use the arrow keys"
        onDragStart={(e) => {
          e.dataTransfer.setData(type, id);
          e.dataTransfer.effectAllowed = "move";
        }}
        onKeyDown={(e: KeyboardEvent) => {
          const step = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : 0;
          if (!step) return;
          e.preventDefault();
          e.stopPropagation();
          w.move(id, step);
        }}
      >
        <span aria-hidden="true">⠿</span>
      </button>
    ),
    canEarlier: index > 0,
    canLater: index >= 0 && index < w.visible.length - 1,
  };
}

/** Elements whose double-click should keep its normal meaning (editing, selecting). */
const INTERACTIVE = "button, a, input, select, textarea, label, [role=radio], [role=slider], [role=separator], [contenteditable=true]";

export function Widget({
  id,
  label: labelProp,
  className,
  wide: wideProp,
  settings: settingsProp,
  settingsContent,
  variant = "card",
  style,
  children,
}: {
  id: string;
  /** Defaults to the page declaration's label. */
  label?: string;
  className?: string;
  /** Full row by default (until the user resizes it). Defaults to the declaration. */
  wide?: boolean;
  /** This widget's settings (defaults to the declaration's). */
  settings?: readonly AppSettingId[];
  /** Bespoke settings (engine-owned values) shown in the popover after `settings`. */
  settingsContent?: ReactNode;
  /** "bar": a toolbar group (no frame, corner or enlarge); same menu, settings, hide and move. */
  variant?: "card" | "bar";
  style?: CSSProperties;
  children: ReactNode;
}) {
  const w = useWidgets();
  const { register } = w;
  const decl = widgetDecl(w.page, id);
  const label = labelProp ?? decl?.label ?? id;
  const settings = settingsProp ?? decl?.settings ?? [];
  const defaultWide = wideProp ?? decl?.wide ?? false;
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [settingsAt, setSettingsAt] = useState<PopoverAnchor | null>(null);
  const ref = useRef<HTMLElement>(null);
  const { size, resized, preview, commit } = useWidgetSize(`${w.page}:${id}`);
  const hasSettings = settings.length > 0 || !!settingsContent;
  const api = useRef<RegisteredWidget>();
  api.current = {
    id,
    label,
    hasSettings,
    openSettings: (anchor) => setSettingsAt(ref.current ? { element: ref.current, placement: "inside-end" } : (anchor ?? { x: 80, y: 80 })),
    focus: () => {
      const el = ref.current;
      if (!el) return;
      el.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      el.focus({ preventScroll: true });
    },
  };
  // One stable registration object that forwards to the latest render.
  const handle = useMemo<RegisteredWidget>(
    () => ({
      id,
      get label() {
        return api.current!.label;
      },
      get hasSettings() {
        return api.current!.hasSettings;
      },
      openSettings: (a) => api.current!.openSettings(a),
      focus: () => api.current!.focus(),
    }),
    [id],
  );
  useEffect(() => register(handle), [register, handle, label, hasSettings]);
  const enclosing = useMemo(() => ({ label: `${label} widget menu`, open: (x: number, y: number) => setMenu({ x, y }) }), [label]);
  const move = useWidgetMove(id, label);
  const hidden = w.isHidden(id);
  const expanded = w.expanded === id;
  const isBar = variant === "bar";
  const wide = isWide(w.layout, id, defaultWide);
  const shownWide = size.wide ?? wide;
  const popover = settingsAt && (
    <WidgetSettingsPopover label={label} anchor={settingsAt} settingIds={settings} extra={settingsContent} onClose={() => setSettingsAt(null)} onMenu={(x, y) => setMenu({ x, y })} />
  );
  // A hidden widget can still open its settings (from the dashboard).
  if (hidden) return popover || null;
  const menuFromButton = () => {
    const r = document.activeElement?.getBoundingClientRect();
    setMenu({ x: r ? r.left : 0, y: r ? r.bottom : 0 });
  };
  return (
    <EnclosingMenuContext.Provider value={enclosing}>
      <section
        ref={ref}
        tabIndex={-1}
        className={["widget", isBar ? "widget-bar" : "card", className].filter(Boolean).join(" ")}
        aria-label={label}
        data-widget={id}
        data-wide={shownWide || undefined}
        data-resized={(!isBar && size.height !== undefined) || undefined}
        data-expanded={expanded || undefined}
        aria-modal={expanded || undefined}
        role={expanded ? "dialog" : undefined}
        style={{ ...style, order: 1 + orderOf(w.layout, id), ...(size.height !== undefined && !expanded && !isBar ? { height: size.height } : {}) }}
        {...move.dropProps}
        onContextMenu={(e) =>
          cardContextMenu(e, {
            hasSettings,
            openSettings: (x, y) => setSettingsAt({ x, y }),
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
          if (isBar || (e.target as Element).closest(INTERACTIVE)) return;
          w.setExpanded(expanded ? null : id);
        }}
      >
        <div className="widget-tools">
          {!expanded && move.handle}
          <Button variant="ghost" size="sm" className="widget-more" aria-label={`${label} widget menu`} aria-haspopup="menu" title="Widget menu — or Shift+F10 inside it" onPress={menuFromButton}>
            ⋯
          </Button>
          {expanded && <Button variant="ghost" size="sm" icon="close" aria-label={`Restore ${label}`} onPress={() => w.setExpanded(null)} />}
        </div>
        {children}
        {!expanded && !isBar && (
          <ResizeHandle
            label={label}
            target={ref}
            wide={wide}
            onPreview={(s) => preview(s)}
            onCommit={(s) => {
              // Width lives in the page layout; only the height goes in widgets.sizes.
              if (s && s.wide !== wide) w.edit((l) => setWide(l, id, s.wide, defaultWide));
              if (s === null && wide !== defaultWide) w.edit((l) => setWide(l, id, defaultWide, defaultWide));
              commit(s ? { height: s.height } : null);
            }}
          />
        )}
      </section>
      {popover}
      {menu && (
        <ContextMenu
          label={`${label} widget`}
          x={menu.x}
          y={menu.y}
          items={[
            { id: "settings", label: `${label} settings…`, enabled: hasSettings, reason: "No settings for this widget" },
            { id: "expand", label: expanded ? "Restore size" : "Enlarge", enabled: !isBar, separatorBefore: true },
            { id: "wide", label: wide ? "Half width" : "Full width", enabled: !expanded && !isBar },
            { id: "resetSize", label: "Reset size", enabled: resized || wide !== defaultWide },
            { id: "hide", label: "Hide widget", enabled: true },
            { id: "earlier", label: "Move earlier", enabled: move.canEarlier, separatorBefore: true },
            { id: "later", label: "Move later", enabled: move.canLater },
            { id: "showAll", label: "Show all widgets", enabled: true, separatorBefore: true },
            { id: "dashboard", label: "Page dashboard…", enabled: true },
            { id: "reset", label: "Reset layout", enabled: true },
          ]}
          onSelect={(item) => {
            setMenu(null);
            if (item === "settings" && ref.current) setSettingsAt({ element: ref.current, placement: "inside-end" });
            else if (item === "hide") {
              if (expanded) w.setExpanded(null);
              w.setHidden(id, true);
            } else if (item === "expand") w.setExpanded(expanded ? null : id);
            else if (item === "wide") w.edit((l) => setWide(l, id, !wide, defaultWide));
            else if (item === "resetSize") {
              commit(null);
              w.edit((l) => setWide(l, id, defaultWide, defaultWide));
            } else if (item === "earlier") w.move(id, -1);
            else if (item === "later") w.move(id, 1);
            else if (item === "showAll") w.setAll(false);
            else if (item === "dashboard") w.openDashboard(ref.current ? { element: ref.current, placement: "inside-end" } : undefined);
            else if (item === "reset") w.reset();
          }}
          onClose={() => setMenu(null)}
        />
      )}
    </EnclosingMenuContext.Provider>
  );
}

/** The page's header button for its dashboard: widgets (show, hide, go to, settings), page settings, keys. */
export function PageMenu({ label = "Page" }: { label?: string }) {
  const w = useWidgets();
  const ref = useRef<HTMLSpanElement>(null);
  return (
    <span className="popover-button" ref={ref}>
      <Button
        variant="ghost"
        size="sm"
        icon="more"
        aria-haspopup="dialog"
        aria-expanded={w.dashboardOpen}
        title="Page dashboard: show, hide or find widgets, page settings and keys (Esc)"
        onPress={() => (w.dashboardOpen ? w.closeDashboard() : w.openDashboard(ref.current ? { element: ref.current, placement: "below-end" } : undefined))}
      >
        {label}
      </Button>
    </span>
  );
}

/** @deprecated The View menu is the page dashboard now. */
export const ViewMenu = PageMenu;

