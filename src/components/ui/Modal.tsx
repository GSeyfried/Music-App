// The app's modal: a centred card over a dimmed page. Esc, the ✕ or a click
// outside closes it. Used for options that don't fit inline, explanations
// (Learn), and navigators. Works inside full screen (portals to <body>).

import { useEffect, useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./modal.css";

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  width = 640,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  const id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);
  return createPortal(
    <div className="ui-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()} onContextMenu={(e) => e.stopPropagation()}>
      <div className="ui-modal" role="dialog" aria-modal="true" aria-labelledby={id} style={{ width: `min(${width}px, calc(100vw - 32px))` }}>
        <header className="ui-modal-head">
          <div>
            <h2 id={id}>{title}</h2>
            {subtitle ? <p>{subtitle}</p> : null}
          </div>
          <button type="button" className="ui-modal-close" aria-label="Close" title="Close (Esc)" onClick={onClose}>
            ✕
          </button>
        </header>
        <div className="ui-modal-body">{children}</div>
        {footer ? <footer className="ui-modal-foot">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
}
