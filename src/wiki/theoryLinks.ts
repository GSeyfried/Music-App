// Which wiki articles a Theory question belongs to, so its explanation (Shift+E, Why?) can
// offer “Open in wiki” and related reading. Kept here, not in the topic adapters, so the
// topics stay free of wiki ids.

import type { TheoryTopicId } from "../theory/topics/types";
import { wikiArticle } from "./registry";

/** The question's main article first, then related ones; only ids that exist. */
export function articlesForQuestion(topic: TheoryTopicId, q: unknown): string[] {
  const out: string[] = [];
  const o = (q ?? {}) as { short?: string; kind?: string; definition?: { family?: string } };
  if (topic === "intervals" && o.short) out.push(`interval/${o.short}`, o.short === "d5" ? "interval/A4" : "");
  if (topic === "scales" && o.kind) out.push(`scale/${o.kind}`);
  if (topic === "chords" && o.definition?.family) out.push(`chords/${o.definition.family}`);
  out.push(`lesson/${topic}`);
  if (topic === "chords") out.push("diatonic-harmony", "arpeggios");
  if (topic === "scales") out.push("how-it-fits", "keys-and-key-signatures");
  if (topic === "intervals") out.push("consonance-and-dissonance");
  return [...new Set(out)].filter((id) => wikiArticle(id));
}
