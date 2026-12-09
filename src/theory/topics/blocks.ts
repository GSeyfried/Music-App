// Turns a topic's plain explanation lines into panel blocks plus diagrams.
// The first line is the quick answer, the rest are steps; mnemonic/rule lines get their own kinds.

import type { ExplainBlock } from "../../explain/types";
import type { Explanation } from "./types";

export function richExplanation(e: Explanation, extra: { rule?: string; mnemonic?: string; diagrams?: ExplainBlock[]; deep?: string[] }): Explanation {
  const [first, ...rest] = e.lines;
  const blocks: ExplainBlock[] = [];
  if (first) blocks.push({ kind: "text", mode: "quick", text: first });
  if (rest.length) blocks.push({ kind: "steps", mode: "steps", steps: rest });
  if (extra.rule) blocks.push({ kind: "rule", mode: "quick", text: extra.rule });
  if (extra.mnemonic) blocks.push({ kind: "mnemonic", mode: "steps", text: extra.mnemonic });
  blocks.push(...(extra.diagrams ?? []));
  for (const text of extra.deep ?? []) blocks.push({ kind: "text", mode: "deep", text });
  return { ...e, blocks };
}
