import { describe, expect, it } from "vitest";
import { GLOSSARY, linkTerms, termDoc } from "./glossary";

describe("glossary", () => {
  it("links the longest phrase, once per document", () => {
    const seen = new Set<string>();
    const pieces = linkTerms("The relative minor shares a key signature; the relative minor again.", seen);
    const links = pieces.filter((p) => typeof p !== "string") as { text: string; termId: string }[];
    expect(links.map((l) => l.termId)).toEqual(["relative-key", "key-signature"]);
    expect(linkTerms("Another key signature.", seen).every((p) => typeof p === "string")).toBe(true);
  });
  it("keeps the original casing and the rest of the text", () => {
    const pieces = linkTerms("Inversion: the bass isn't the root.", new Set());
    expect(pieces.map((p) => (typeof p === "string" ? p : p.text)).join("")).toBe("Inversion: the bass isn't the root.");
  });
  it("every term has a document and valid related ids", () => {
    const ids = new Set(GLOSSARY.map((t) => t.id));
    for (const t of GLOSSARY) {
      expect(termDoc(t.id)!.blocks.length).toBeGreaterThan(1);
      for (const r of t.related ?? []) expect(ids.has(r), `${t.id} → ${r}`).toBe(true);
    }
  });
});
