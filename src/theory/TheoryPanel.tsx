// One movable Theory panel (Staff, Name, Piano, Sound). Three levels of control:
//   • the panel itself — right-click (or its ⋯ button) for Hide / width / move / settings,
//     double-click an empty part for its settings (or width, per practice.theory.panelDoubleClick),
//     drag its handle onto another panel to reorder;
//   • page Options in the Theory corner (topic pools, behaviour);
//   • All Practice settings (the app-wide Advanced settings tab).
// The layout is saved as one layout in `practice.theory.layout`.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ContextMenu } from "../components/ui/ContextMenu";
import { Button } from "../components/ui/controls";
import { getAppSetting, setAppSetting } from "../settings/appSettings";
import { settingById, type AppSettingId, type SettingDef, type TheoryPanelId } from "../settings/registry";
import { SettingControl } from "../settings/SettingControl";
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
const INTERACTIVE = "button, a, input, select, textarea, label, [role=button], [role=radio], [role=slider], [contenteditable=true]";

const layout = () => normalizeLayout(getAppSetting("practice.theory.layout"));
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [dropTarget, setDropTarget] = useState(false);
  const popover = useRef<HTMLDivElement>(null);
  const isPrompt = role === "prompt";
  const index = visible.indexOf(id);

  useEffect(() => {
    if (!settingsOpen) return;
    const onDown = (e: PointerEvent) => popover.current && !popover.current.contains(e.target as Node) && setSettingsOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      setSettingsOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [settingsOpen]);

  const openMenu = (x: number, y: number) => setMenu({ x, y });
  const select = (item: string) => {
    setMenu(null);
    const l = layout();
    if (item === "settings") setSettingsOpen(true);
    else if (item === "hide") save(setHidden(l, id, true));
    else if (item === "wide") save(setWide(l, id, !wide));
    else if (item === "earlier") save(stepPanel(l, id, -1, visible));
    else if (item === "later") save(stepPanel(l, id, 1, visible));
    else if (item === "showAll") save({ ...l, hidden: [] });
    else if (item === "reset") save(DEFAULT_LAYOUT);
  };
  const settingIds = PANEL_SETTINGS[id];

  return (
    <section
      className={["chord-panel", `theory-panel-${id}`, wide ? "chord-panel-wide" : "", className].filter(Boolean).join(" ")}
      aria-label={`${label} panel`}
      data-role={role}
      data-drop={dropTarget || undefined}
      {...Object.fromEntries(Object.entries(data ?? {}).map(([k, v]) => [`data-${k}`, v]))}
      onContextMenu={(e) => {
        if ((e.target as Element).closest("input, textarea, select, [contenteditable=true]")) return;
        e.preventDefault();
        openMenu(e.clientX, e.clientY);
      }}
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
        else setSettingsOpen(true);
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
          title="Panel menu — or right-click the panel, or Shift+F10 inside it"
          onPress={() => {
            const r = document.activeElement?.getBoundingClientRect();
            openMenu(r ? r.left : 0, r ? r.bottom : 0);
          }}
        >
          ⋯
        </Button>
      </div>
      {children}
      {settingsOpen && (
        <div className="theory-panel-settings" role="dialog" aria-label={`${label} panel settings`} ref={popover}>
          <strong>{label} panel</strong>
          {settingIds.length ? (
            settingIds.map((sid) => {
              const def = settingById(sid);
              return def ? <SettingControl key={sid} def={def as SettingDef} /> : null;
            })
          ) : (
            <p className="hint">This panel has no display options.</p>
          )}
          <Button size="sm" variant="ghost" onPress={() => setSettingsOpen(false)}>Done</Button>
        </div>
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
            { id: "earlier", label: "Move earlier", enabled: index > 0, separatorBefore: true },
            { id: "later", label: "Move later", enabled: index >= 0 && index < visible.length - 1 },
            { id: "showAll", label: "Show all panels", enabled: true, separatorBefore: true },
            { id: "reset", label: "Reset layout", enabled: true },
          ]}
          onSelect={select}
          onClose={() => setMenu(null)}
        />
      )}
    </section>
  );
}

/** The “Panels” menu: show or hide each panel, reset the layout. */
export function PanelsMenu({ prompt, soundOn }: { prompt: TheoryPanelId; soundOn: boolean }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => root.current && !root.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);
  const l = layout();
  const names: Record<TheoryPanelId, string> = { staff: "Staff", name: "Name", piano: "Piano", sound: "Sound" };
  return (
    <div className="view-menu" ref={root}>
      <Button variant="ghost" size="sm" icon="more" aria-expanded={open} title="Show, hide or reset the panels" onPress={() => setOpen(!open)}>
        Panels
      </Button>
      {open && (
        <div className="view-menu-pop" role="menu" aria-label="Show or hide panels">
          {l.order.filter((p) => p !== "sound" || soundOn).map((p) => (
            <label key={p} className="view-menu-item" role="menuitemcheckbox" aria-checked={!l.hidden.includes(p)} title={p === prompt ? "Shows the question, so it stays visible" : undefined}>
              <input type="checkbox" disabled={p === prompt} checked={!l.hidden.includes(p)} onChange={(e) => save(setHidden(layout(), p, !e.currentTarget.checked))} />
              {names[p]}
            </label>
          ))}
          <div className="view-menu-all">
            <Button variant="outline" size="sm" onPress={() => save(DEFAULT_LAYOUT)}>Reset layout</Button>
          </div>
          <p className="hint">Right-click a panel for its menu, double-click for its settings, drag ⠿ to move it.</p>
        </div>
      )}
    </div>
  );
}
