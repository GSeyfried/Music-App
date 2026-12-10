// A glossary term in text: dotted underline, definition on hover/focus, click or Enter opens
// the term's Theory wiki article: in the side panel or in the wiki (wiki.termLinkTarget).
// Inside the wiki itself, TermOpenContext makes it navigate within the wiki instead.

import { createContext, useContext, type ReactNode } from "react";
import { useOptionalNavStore } from "../nav/NavContext";
import { getAppSetting } from "../settings/appSettings";
import { articleDoc, articleForTerm, wikiNavPage } from "../wiki/registry";
import { useExplain } from "./ExplainContext";
import { glossaryTerm, termDoc } from "./glossary";

/** Overrides what clicking a term does (the wiki page opens the article in place). */
export const TermOpenContext = createContext<((termId: string) => void) | null>(null);

export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const explain = useExplain();
  const nav = useOptionalNavStore();
  const custom = useContext(TermOpenContext);
  const t = glossaryTerm(id);
  if (!t) return <>{children}</>;
  const openTerm = () => {
    if (custom) return custom(id);
    const article = articleForTerm(id);
    if (nav && getAppSetting("wiki.termLinkTarget") === "wiki") {
      explain.close();
      nav.navigate("library", [wikiNavPage(article)]);
      return;
    }
    const doc = articleDoc(article) ?? termDoc(id);
    if (doc) explain.open(doc, { focus: true });
  };
  return (
    <button
      type="button"
      className="term-link"
      title={`${t.term}: ${t.short} (click for more)`}
      aria-label={`${typeof children === "string" ? children : t.term} — glossary: ${t.short}`}
      onClick={openTerm}
    >
      {children ?? t.term}
    </button>
  );
}
