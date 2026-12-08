// Shared page-level primitives (docs/projects/navigation/COHESION.md):
// PageHeader, EmptyState, Field, Select, ScoreBadge. Styles live in
// src/styles.css under "Shared primitives". Everything reads tokens, so the
// density profile on <main data-density> and light/dark apply for free.

import { createContext, useContext, useId, type ReactNode, type SelectHTMLAttributes } from "react";
import { Icon, type IconName } from "./Icon";
import { scoreStatus, useScoreBands, type ScoreBands } from "../../lib/scoreBand";

/** Page title row: optional eyebrow, an h2 title, and a trailing slot for actions. */
export function PageHeader({
  title,
  eyebrow,
  trailing,
  className,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  trailing?: ReactNode;
  className?: string;
}) {
  return (
    <header className={className ? `page-header ${className}` : "page-header"}>
      <div className="page-header-text">
        {eyebrow && <p className="page-header-eyebrow">{eyebrow}</p>}
        <h2 className="page-header-title">{title}</h2>
      </div>
      {trailing && <div className="page-header-trailing">{trailing}</div>}
    </header>
  );
}

/** Nothing here yet: an optional icon, a title, a sentence, and one action. */
export function EmptyState({
  title,
  body,
  icon,
  action,
  className,
}: {
  title: ReactNode;
  body?: ReactNode;
  icon?: IconName;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={className ? `empty-state ${className}` : "empty-state"}>
      {icon && <Icon name={icon} size={28} className="empty-state-icon" />}
      <p className="empty-state-title">{title}</p>
      {body && <p className="empty-state-body">{body}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  );
}

const FieldHelpCtx = createContext<string | undefined>(undefined);

/**
 * A labelled form control. The <label> wraps its child, so the label names the
 * control with no ids. `help` sits outside the label (so it is not part of the
 * accessible name) and a child Select picks up its id as aria-describedby.
 */
export function Field({
  label,
  help,
  children,
  className,
  title,
}: {
  label: ReactNode;
  help?: ReactNode;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const helpId = useId();
  const cls = className ? `field ${className}` : "field";
  const inner = (
    <>
      <span className="stepper-label field-label">{label}</span>
      {children}
    </>
  );
  if (!help) {
    return (
      <label className={cls} title={title}>
        {inner}
      </label>
    );
  }
  return (
    <div className={cls} title={title}>
      <FieldHelpCtx.Provider value={helpId}>
        <label className="field-control">{inner}</label>
      </FieldHelpCtx.Provider>
      <span className="field-help" id={helpId}>
        {help}
      </span>
    </div>
  );
}

export interface SelectOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

type NativeSelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "onChange" | "value">;

/**
 * Native <select>, styled once. Pass `options` for the common case or
 * `children` (<option>/<optgroup>) for anything custom. `onChange` gets the
 * string value.
 */
export function Select<T extends string = string>({
  value,
  onChange,
  options,
  children,
  className,
  ...rest
}: NativeSelectProps & {
  value: T;
  onChange: (value: T) => void;
  options?: readonly SelectOption<T>[];
  children?: ReactNode;
}) {
  const helpId = useContext(FieldHelpCtx);
  return (
    <select
      aria-describedby={helpId}
      {...rest}
      className={className ? `select ${className}` : "select"}
      value={value}
      onChange={(e) => onChange(e.currentTarget.value as T)}
    >
      {options?.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
      {children}
    </select>
  );
}

/**
 * A 0–100 score in the shared status colours (great / good / fair / work on
 * it). `showLabel` adds the band word next to the number.
 */
export function ScoreBadge({
  score,
  label,
  showLabel = false,
  bands,
  className,
}: {
  score: number | null;
  /** What the number measures, e.g. "Overall". Used for the accessible name. */
  label?: string;
  showLabel?: boolean;
  bands?: ScoreBands;
  className?: string;
}) {
  const live = useScoreBands();
  const cls = className ? `score-badge ${className}` : "score-badge";
  if (score === null || !Number.isFinite(score)) {
    return (
      <span className={cls} data-band="none">
        <span aria-hidden="true">—</span>
        <span className="sr-only">{label ? `${label}: not scored` : "Not scored"}</span>
      </span>
    );
  }
  const v = Math.round(score);
  const s = scoreStatus(v, bands ?? live);
  return (
    <span className={cls} data-band={s.band}>
      <span className="score-badge-value num" aria-hidden="true">
        {v}
      </span>
      {showLabel && (
        <span className="score-badge-label" aria-hidden="true">
          {s.label}
        </span>
      )}
      <span className="sr-only">{`${label ? `${label}: ` : ""}${v} out of 100, ${s.label}`}</span>
    </span>
  );
}
