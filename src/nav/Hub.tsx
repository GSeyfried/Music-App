// Landing-page primitives for a tab hub: a title, an optional "Continue" card
// and sections of cards. Cards generalise the Games launcher tile.
import { useId, type ReactNode } from "react";
import "./nav.css";

export function Hub({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="hub">
      <h2 className="hub-title">{title}</h2>
      {children}
    </div>
  );
}

export function HubContinue({ title, blurb, onOpen }: { title: string; blurb?: ReactNode; onOpen: () => void }) {
  return (
    <button type="button" className="hub-card hub-continue" onClick={onOpen}>
      <span className="hub-card-meta">Continue</span>
      <span className="hub-card-title">{title}</span>
      {blurb ? <span className="hub-card-blurb">{blurb}</span> : null}
    </button>
  );
}

export function HubSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="hub-section" aria-labelledby={id}>
      <h3 id={id} className="hub-section-title">
        {title}
      </h3>
      <div className="hub-grid">{children}</div>
    </section>
  );
}

export function HubCard({
  title,
  blurb,
  meta,
  badge,
  onOpen,
}: {
  title: string;
  blurb?: ReactNode;
  meta?: ReactNode;
  badge?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <button type="button" className="hub-card" onClick={onOpen}>
      <span className="hub-card-head">
        <span className="hub-card-title">{title}</span>
        {badge ? <span className="hub-card-badge">{badge}</span> : null}
      </span>
      {blurb ? <span className="hub-card-blurb">{blurb}</span> : null}
      {meta ? <span className="hub-card-meta">{meta}</span> : null}
    </button>
  );
}
