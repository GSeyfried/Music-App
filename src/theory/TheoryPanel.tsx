// One movable Theory panel (Staff, Name, Piano, Sound). Three levels of control:
//   • the panel itself — right-click for its settings in a popover at the pointer
//     (or its menu, per widgets.rightClick), ⋯ for Hide / width / move / size,
//     double-click an empty part for its settings (or width, per
//     practice.theory.panelDoubleClick), drag its handle onto another panel to
//     reorder, drag its corner to resize;
//   • page Options in the Theory corner (topic pools, behaviour);
//   • All Practice settings (the app-wide Advanced settings tab).
// The layout is saved as one layout in `practice.theory.layout`; sizes in
// `widgets.sizes` ("theory:<panel>"), shared with the dashboard widgets
// (src/components/ui/WidgetFrame.tsx).

import { useMemo, useRef, useState, type ReactNode } from "react";
import { ContextMenu } from "../components/ui/ContextMenu";
import { Button } from "../components/ui/controls";
import { EnclosingMenuContext } from "../components/ui/enclosingMenu";
import type { PopoverAnchor } from "../components/ui/Popover";
import { PopoverButton } from "../components/ui/PopoverButton";
import { cardContextMenu, ResizeHandle, useWidgetSize, WidgetSettingsPopover } from "../components/ui/WidgetFrame";
import { getAppSetting, setAppSetting, useAppSetting } from "../settings/appSettings";
import type { AppSettingId, TheoryPanelId } from "../settings/registry";
import { DEFAULT_LAYOUT, normalizeLayout, setHidden, setWide, stepPanel, movePanel } from "./panelLayout";

/** Each panel's own display features. */
export const PANEL_SETTINGS: Record<TheoryPanelId, AppSettingId[]> = {
  staff: ["practice.theory.staff.size", "practice.theory.staff.contrast", "practice.theory.staff.noteNames", "practice.theory.staff.noteColors", "practice.theory.clef"],
  name: ["practice.theory.name.size", "practice.theory.name.detail"],
  piano: ["practice.theory.keyboard.labels", "practice.theory.keyboard.size", "practice.theory.keyboard.contrast", "practice.theory.keyboardNoteColors", "practice.theory.keyPreviewMs", "practice.theory.keyboard.lowMidi", "practice.theory.keyboard.highMidi"],
  sound: ["practice.theory.melodicStepMs"],
};

const DRAG_TYPE = "application/x-theory-panel";
/** Double-clicks on these keep their normal meaning. */
const INTERACTIVE = "button, a, input, select, textarea, label, [role=button], [role=radio], [role=slider], [role=separator], [contenteditable=true]";

const layout = () => normalizeLayout(getAppSetting("practice.theory.layout"));
const useTheoryLayout = () => normalizeLayout(useAppSetting("practice.theory.layout"));
const save = (next: ReturnType<typeof layout>) => setAppSetting("practice.theory.layout", next);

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

export function TheoryPanel({ id, label, role, roleText, wide, visible, className, data, children }: TheoryPanelProps) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [settingsAt, setSettingsAt] = useState<PopoverAnchor | null>(null);
  const [dropTarget, setDropTarget] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const { size, resized, preview, commit } = useWidgetSize(`theory:${id}`);
  const enclosing = useMemo(() => ({ label: `${label} panel menu`, open: (x: number, y: number) => setMenu({ x, y }) }), [label]);
  const isPrompt = role === "prompt";
  const index = visible.indexOf(id);
  const settingIds = PANEL_SETTINGS[id];
  // While dragging the corner the preview's width shows before it is saved to the layout.
  const isWide = size.wide ?? wide;

  const openMenu = (x: number, y: number) => setMenu({ x, y });
  const openSettingsOver = () => ref.current && setSettingsAt({ element: ref.current, placement: "inside-end" });
  const select = (item: string) => {
    setMenu(null);
    const l = layout();
    if (item === "settings") openSettingsOver();
    else if (item === "hide") save(setHidden(l, id, true));
    else if (item === "wide") save(setWide(l, id, !wide));
    else if (item === "earlier") save(stepPanel(l, id, -1, visible));
    else if (item === "later") save(stepPanel(l, id, 1, visible));
    else if (item === "resetSize") commit(null);
    else if (item === "showAll") save({ ...l, hidden: [] });
    else if (item === "reset") save(DEFAULT_LAYOUT);
  };

  return (
    <EnclosingMenuContext.Provider value={enclosing}>
      <section
        ref={ref}
        className={["chord-panel", `theory-panel-${id}`, isWide ? "chord-panel-wide" : "", className].filter(Boolean).join(" ")}
        aria-label={`${label} panel`}
        data-role={role}
        data-drop={dropTarget || undefined}
        data-resized={size.height !== undefined || undefined}
        style={size.height !== undefined ? { height: size.height } : undefined}
        {...Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [`data-${k}`, v]))}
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
          if (getAppSetting("practice.theory.panelDoubleClick") === "width") save(setWide(layout(), id, !wide));
          else openSettingsOver();
        }}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes(DRAG_TYPE)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          setDropTarget(true);
        }}
        onDragLeave={(e) => {
          // Only when the pointer really leaves the panel (not when it moves onto a child).
          if (!(e.currentTarget as Element).contains(e.relatedTarget as Node | null)) setDropTarget(false);
        }}
        onDrop={(e) => {
          setDropTarget(false);
          const dragged = e.dataTransfer.getData(DRAG_TYPE) as TheoryPanelId;
          if (!dragged || dragged === id) return;
          e.preventDefault();
          // Dropping onto a later panel puts the dragged one after it; onto an earlier one, before it.
          const l = layout();
          const from = l.order.indexOf(dragged);
          const to = l.order.indexOf(id);
          save(movePanel(l, dragged, from < to ? (l.order[to + 1] ?? null) : id));
        }}
      >
        <div className="theory-panel-head">
          <span
            className="theory-drag-handle"
            draggable
            title="Drag onto another panel to move it"
            aria-hidden="true"
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_TYPE, id);
              e.dataTransfer.effectAllowed = "move";
            }}
          >
            ⠿
          </span>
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
            // Width lives in the Theory layout; only the height goes in widgets.sizes.
            if (s && s.wide !== wide) save(setWide(layout(), id, s.wide));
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
            { id: "hide", label: "Hide panel", enabled: !isPrompt, reason: "This panel shows the question. Pick another prompt first." },
            { id: "wide", label: wide ? "Half width" : "Full width", enabled: true },
            { id: "resetSize", label: "Reset height", enabled: resized },
            { id: "earlier", label: "Move earlier", enabled: index > 0, separatorBefore: true },
            { id: "later", label: "Move later", enabled: index >= 0 && index < visible.length - 1 },
            { id: "showAll", label: "Show all panels", enabled: true, separatorBefore: true },
            { id: "reset", label: "Reset layout", enabled: true },
          ]}
          onSelect={select}
          onClose={() => setMenu(null)}
        />
      )}
    </EnclosingMenuContext.Provider>
  );
}

/** The “Panels” menu: show or hide each panel, reset the layout. */
export function PanelsMenu({ prompt, soundOn }: { prompt: TheoryPanelId; soundOn: boolean }) {
  const l = useTheoryLayout();
  const names: Record<TheoryPanelId, string> = { staff: "Staff", name: "Name", piano: "Piano", sound: "Sound" };
  return (
    <PopoverButton label="Panels" icon="more" role="menu" title="Show, hide or reset the panels" popoverLabel="Show or hide panels" popoverClassName="view-menu-pop">
      {l.order.filter((p) => p !== "sound" || soundOn).map((p) => (
        <label key={p} className="view-menu-item" role="menuitemcheckbox" aria-checked={!l.hidden.includes(p)} title={p === prompt ? "Shows the question, so it stays visible" : undefined}>
          <input type="checkbox" disabled={p === prompt} checked={!l.hidden.includes(p)} onChange={(e) => save(setHidden(layout(), p, !e.currentTarget.checked))} />
          {names[p]}
        </label>
      ))}
      <div className="view-menu-all">
        <Button variant="outline" size="sm" onPress={() => save(DEFAULT_LAYOUT)}>Reset layout</Button>
      </div>
      <p className="hint">Right-click a panel for its settings, ⋯ for its menu, drag ⠿ to move it, drag its corner to resize.</p>
    </PopoverButton>
  );
}
