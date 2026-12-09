// A glossary term in text: dotted underline, definition on hover/focus, click or Enter opens
// the term's explanation in the side panel.

import type { ReactNode } from "react";
import { useExplain } from "./ExplainContext";
import { glossaryTerm, termDoc } from "./glossary";

export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const explain = useExplain();
  const t = glossaryTerm(id);
  if (!t) return <>{children}</>;
  return (
    <button
      type="button"
      className="term-link"
      title={`${t.term}: ${t.short} (click for more)`}
      aria-label={`${typeof children === "string" ? children : t.term} — glossary: ${t.short}`}
      onClick={() => {
        const doc = termDoc(id);
        if (doc) explain.open(doc, { focus: true });
      }}
    >
      {children ?? t.term}
    </button>
  );
}
