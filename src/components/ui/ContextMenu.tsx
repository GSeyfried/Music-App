// Accessible context menu: opens at a point, keyboard navigable (arrows, Home,
// End, Enter/Space, Escape), closes on outside press. Used for right-click,
// Shift+F10 / the context-menu key, and visible overflow buttons, so the same
// commands are reachable by mouse, keyboard and touch. Placement, stacking,
// outside press, Escape and focus return come from the shared Popover.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Kbd } from "./controls";
import { Popover } from "./Popover";

export interface MenuItem {
  id: string;
  label: string;
  enabled: boolean;
  checked?: boolean;
  destructive?: boolean;
  shortcut?: string[];
  /** Why it is disabled (shown as a tooltip). */
  reason?: string;
  /** Start a new visual group before this item. */
  separatorBefore?: boolean;
  /** A group heading shown above this item (not focusable). */
  heading?: string;
}

interface Props {
  label: string;
  x: number;
  y: number;
  items: MenuItem[];
  onSelect: (id: string) => void;
  onClose: () => void;
}

export function ContextMenu({ label, x, y, items, onSelect, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const enabled = items.map((it, i) => (it.enabled ? i : -1)).filter((i) => i >= 0);
  const [active, setActive] = useState(enabled[0] ?? -1);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.focus();
  }, [active]);

  const move = (delta: number) => {
    if (enabled.length === 0) return;
    const at = enabled.indexOf(active);
    setActive(enabled[(at + delta + enabled.length) % enabled.length]);
  };

  // The Popover stops propagation, so live shortcuts don't fire underneath.
  const onKeyDown = (e: KeyboardEvent) => {
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        move(1);
        break;
      case "ArrowUp":
        e.preventDefault();
        move(-1);
        break;
      case "Home":
        e.preventDefault();
        setActive(enabled[0] ?? -1);
        break;
      case "End":
        e.preventDefault();
        setActive(enabled[enabled.length - 1] ?? -1);
        break;
      case "Tab":
        e.preventDefault();
        onClose();
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (items[active]?.enabled) onSelect(items[active].id);
        break;
    }
  };

  return (
    <Popover className="context-menu" role="menu" label={label} anchor={{ x, y }} autoFocus={false} trapFocus={false} onClose={onClose} onKeyDown={onKeyDown}>
      <div ref={ref}>
        {items.map((it, i) => (
          <div key={it.id} role="none">
            {it.separatorBefore && <div className="menu-sep" role="separator" />}
            {it.heading && (
              <div className="menu-heading" aria-hidden="true">
                {it.heading}
              </div>
            )}
            <button
              type="button"
              role={it.checked === undefined ? "menuitem" : "menuitemcheckbox"}
              aria-checked={it.checked === undefined ? undefined : it.checked}
              data-index={i}
              tabIndex={i === active ? 0 : -1}
              disabled={!it.enabled}
              title={!it.enabled ? it.reason : undefined}
              className={it.destructive ? "menu-item is-destructive" : "menu-item"}
              onClick={() => onSelect(it.id)}
            >
              <span className="menu-check" aria-hidden="true">
                {it.checked ? "✓" : ""}
              </span>
              <span className="menu-label">{it.label}</span>
              {it.shortcut && it.shortcut.length > 0 && <Kbd keys={it.shortcut} />}
            </button>
          </div>
        ))}
      </div>
    </Popover>
  );
}
