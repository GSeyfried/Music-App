// "Sing it back" views (library → reference → result) as nav pages:
//
//   Practice › Sing it back › {reference name} › Attempt N
//     "sing"            the reference library        params { referenceId? } (deep link)
//     "sing-reference"  one reference                params { referenceId }
//     "sing-result"     one attempt's result         params { referenceId, attemptId }
//
// The practice store still owns the view (recording a reference opens it,
// finishing an attempt opens its result). useSingNavSync (PracticePanel)
// keeps the two in step: a nav change (Back, a breadcrumb, a card) drives the
// store; a store change (a take finished, a reference deleted) rewrites the
// stack. A reference page may also sit on top of another page (Scales ›
// C major scale), so only the "sing chain" at the top of the stack is rewritten.

import type { NavPage } from "../nav/navStore";
import type { PracticeSnapshot } from "./practiceStore";

export const SING_PAGE_IDS = ["sing", "sing-reference", "sing-result"] as const;

export const isSingPage = (page: NavPage | null | undefined): boolean => !!page && (SING_PAGE_IDS as readonly string[]).includes(page.id);

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** What a nav page asks to show: "lib", "ref:<id>" or "res:<id>:<attemptId>". */
export function navSingKey(page: NavPage | null): string | null {
  if (!page) return null;
  const ref = str(page.params?.referenceId);
  if (page.id === "sing") return ref ? `ref:${ref}` : "lib";
  if (page.id === "sing-reference") return ref ? `ref:${ref}` : "lib";
  if (page.id === "sing-result") {
    const attempt = str(page.params?.attemptId);
    return ref && attempt ? `res:${ref}:${attempt}` : ref ? `ref:${ref}` : "lib";
  }
  return null;
}

type StoreView = Pick<PracticeSnapshot, "view" | "selectedId" | "result">;

/** What the store shows, in the same key form. */
export function storeSingKey(s: StoreView): string {
  if (s.view === "result" && s.selectedId && s.result) return `res:${s.selectedId}:${s.result.id}`;
  if (s.view !== "library" && s.selectedId) return `ref:${s.selectedId}`;
  return "lib";
}

export const SING_ROOT: NavPage = { id: "sing", title: "Sing it back" };

/**
 * The stack that shows the store's view. Pages below the sing chain are kept;
 * the "Sing it back" root is kept when present (always added at the hub).
 */
export function singStack(
  stack: readonly NavPage[],
  s: StoreView & Pick<PracticeSnapshot, "references" | "detail">,
): NavPage[] {
  const rootAt = stack.findIndex((p) => p.id === "sing");
  const chainAt = rootAt >= 0 ? rootAt : stack.findIndex((p) => p.id === "sing-reference" || p.id === "sing-result");
  const base = chainAt >= 0 ? stack.slice(0, chainAt) : [...stack];
  const withRoot = rootAt >= 0 || base.length === 0;
  const out: NavPage[] = [...base];
  if (withRoot) out.push(SING_ROOT);
  const key = storeSingKey(s);
  if (key === "lib" || !s.selectedId) return out;
  const name = (s.detail?.summary.id === s.selectedId ? s.detail.summary.name : null) ?? s.references.find((r) => r.id === s.selectedId)?.name ?? "Reference";
  out.push({ id: "sing-reference", title: name, params: { referenceId: s.selectedId } });
  if (key.startsWith("res:") && s.result) {
    out.push({ id: "sing-result", title: `Attempt ${s.result.number}`, params: { referenceId: s.selectedId, attemptId: s.result.id } });
  }
  return out;
}
