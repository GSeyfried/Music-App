// A button that toggles a Popover anchored below it: the View and Panels
// menus, page Options, and any other small options popover (backlog #10:
// small popovers instead of side sheets).

import { useRef, useState, type ReactNode } from "react";
import { Button } from "./controls";
import type { IconName } from "./Icon";
import { Popover, type PopoverPlacement } from "./Popover";

export function PopoverButton({
  label,
  popoverLabel,
  icon,
  title,
  variant = "ghost",
  size = "sm",
  role = "dialog",
  placement = "below-end",
  className,
  popoverClassName,
  width,
  onOpen,
  children,
}: {
  /** Button text. */
  label: ReactNode;
  /** Accessible name of the popover. */
  popoverLabel: string;
  icon?: IconName;
  title?: string;
  variant?: "ghost" | "outline" | "solid";
  size?: "sm" | "md";
  role?: "dialog" | "menu";
  placement?: PopoverPlacement;
  className?: string;
  popoverClassName?: string;
  width?: number;
  onOpen?: () => void;
  /** Content, or a render function given `close`. */
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const close = () => setOpen(false);
  return (
    <span className={className ? `popover-button ${className}` : "popover-button"} ref={root}>
      <Button
        variant={variant}
        size={size}
        icon={icon}
        title={title}
        aria-expanded={open}
        aria-haspopup={role === "menu" ? "menu" : "dialog"}
        onPress={() => {
          if (!open) onOpen?.();
          setOpen(!open);
        }}
      >
        {label}
      </Button>
      {open && root.current && (
        <Popover
          label={popoverLabel}
          role={role}
          className={popoverClassName}
          anchor={{ element: root.current, placement }}
          ignore={root.current}
          width={width}
          onClose={close}
        >
          {typeof children === "function" ? children(close) : children}
        </Popover>
      )}
    </span>
  );
}
