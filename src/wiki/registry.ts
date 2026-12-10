// The Theory wiki's article index: every article (hand-written, generated, glossary terms),
// term → article resolution, search, links and "what links here". Pure data; the page is
// ./WikiPage.tsx and the explanation panel uses articleDoc() for the same content.

import { GLOSSARY, glossaryTerm, termBlocks, termIdsIn } from "../explain/glossary";
import type { ExplainBlock, ExplainDoc } from "../explain/types";
import type { NavPage } from "../nav/navStore";
import { CONNECT_ARTICLES } from "./content/connect";
import { EXPRESSION_ARTICLES, PITCH_ARTICLES } from "./content/expressionPitch";
import { FORM_ARTICLES, RHYTHM_ARTICLES } from "./content/formRhythm";
import { generatedArticles } from "./content/generated";
import { TENSION_ARTICLES } from "./content/tension";
import { TERM_CATEGORY } from "./content/terms";
import { categoryLabel, WIKI_CATEGORIES, type WikiArticle, type WikiCategory } from "./types";

/** The nav page id of the wiki (Library tab; the Practice catalog's "wiki" entry opens it too). */
export const WIKI_PAGE_ID = "wiki";
export const WIKI_TITLE = "Theory wiki";

const AUTHORED: WikiArticle[] = [...CONNECT_ARTICLES, ...TENSION_ARTICLES, ...RHYTHM_ARTICLES, ...FORM_ARTICLES, ...EXPRESSION_ARTICLES, ...PITCH_ARTICLES, ...generatedArticles()];

/** Glossary term id → the article that claims it. */
const CLAIMS = new Map<string, string>();
for (const a of AUTHORED) for (const t of a.terms ?? []) if (!CLAIMS.has(t)) CLAIMS.set(t, a.id);

/** The article a glossary term opens: the one that claims it, else its own "term/<id>" page. */
export const articleForTerm = (termId: string): string => CLAIMS.get(termId) ?? `term/${termId}`;

/** "term/<id>" ids resolve through claims, so content can name a term without knowing its home. */
const resolveRef = (id: string) => (id.startsWith("term/") ? articleForTerm(id.slice(5)) : id);

function termArticle(id: string): WikiArticle {
  const t = glossaryTerm(id)!;
  const [first, ...rest] = termBlocks(id);
  return {
    id: `term/${id}`,
    title: t.term,
    category: TERM_CATEGORY[id] ?? "pitch",
    origin: "glossary",
    summary: first.kind === "text" ? first.text : t.short,
    body: rest,
    terms: [id],
    tags: t.aliases,
    related: t.related?.map((r) => `term/${r}`),
  };
}

const TERM_ARTICLES = GLOSSARY.filter((t) => !CLAIMS.has(t.id)).map((t) => termArticle(t.id));

export const ARTICLES: readonly WikiArticle[] = [...AUTHORED, ...TERM_ARTICLES].map((a) => ({
  ...a,
  related: [...new Set((a.related ?? []).map(resolveRef))].filter((r) => r !== a.id),
}));

const BY_ID = new Map(ARTICLES.map((a) => [a.id, a]));
export const wikiArticle = (id: string | null | undefined): WikiArticle | null => (id ? BY_ID.get(id) ?? null : null);

const CATEGORY_ORDER = new Map(WIKI_CATEGORIES.map((c, i) => [c.id, i]));
/** Hand-written first (the connecting articles), then lessons, then generated and glossary pages. */
const ORIGIN_ORDER: Record<WikiArticle["origin"], number> = { article: 0, lesson: 1, scale: 2, chords: 2, interval: 2, glossary: 3 };

export function articlesIn(category: WikiCategory | "all"): WikiArticle[] {
  const list = category === "all" ? [...ARTICLES] : ARTICLES.filter((a) => a.category === category);
  return list.sort((a, b) => (CATEGORY_ORDER.get(a.category)! - CATEGORY_ORDER.get(b.category)!) || ORIGIN_ORDER[a.origin] - ORIGIN_ORDER[b.origin]);
}

export const categoryCounts = (): Record<WikiCategory, number> =>
  Object.fromEntries(WIKI_CATEGORIES.map((c) => [c.id, ARTICLES.filter((a) => a.category === c.id).length])) as Record<WikiCategory, number>;

// ---- Text, links and backlinks ---------------------------------------------------------

/** Every readable string of a block (for search and term links). */
export function blockText(b: ExplainBlock): string[] {
  switch (b.kind) {
    case "text":
    case "rule":
    case "mnemonic":
      return [b.text];
    case "steps":
      return b.steps;
    case "compare":
      return [b.yours.label, b.yours.detail ?? "", b.correct.label, b.correct.detail ?? ""];
    case "strip":
      return [...b.cells, b.caption ?? ""];
    case "keyboard":
    case "staff":
      return [b.caption ?? ""];
    case "listen":
      return [b.caption ?? "", ...b.clips.map((c) => c.label)];
  }
}

const articleText = (a: WikiArticle) => [a.summary, ...a.body.flatMap(blockText)];

/** Term ids mentioned in an article's summary and body (the ones the reader can click). */
export function termsMentioned(a: WikiArticle): string[] {
  return [...new Set([a.summary, ...a.body.flatMap((b) => (b.kind === "text" || b.kind === "rule" || b.kind === "mnemonic" || b.kind === "steps" ? blockText(b) : []))].flatMap(termIdsIn))];
}

/** Articles this one links to: related, plus every term it mentions (except its own). */
export function outgoingLinks(a: WikiArticle): string[] {
  const own = new Set(a.terms ?? []);
  const viaTerms = termsMentioned(a).filter((t) => !own.has(t)).map(articleForTerm);
  return [...new Set([...(a.related ?? []), ...viaTerms])].filter((id) => id !== a.id);
}

const BACKLINKS = new Map<string, string[]>();
for (const a of ARTICLES) for (const to of outgoingLinks(a)) BACKLINKS.set(to, [...(BACKLINKS.get(to) ?? []), a.id]);

/** "What links here": articles that link to `id`, in index order. */
export function whatLinksHere(id: string): WikiArticle[] {
  const from = new Set(BACKLINKS.get(id) ?? []);
  return articlesIn("all").filter((a) => from.has(a.id));
}

// ---- Search -----------------------------------------------------------------------------

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/♯/g, "#").replace(/♭/g, "b");
const INDEX = ARTICLES.map((a) => ({
  a,
  title: norm(a.title),
  keys: norm([...(a.tags ?? []), ...(a.terms ?? []).flatMap((t) => [glossaryTerm(t)?.term ?? t, ...(glossaryTerm(t)?.aliases ?? [])]), categoryLabel(a.category)].join(" ")),
  summary: norm(a.summary),
  body: norm(articleText(a).join(" ")),
}));

/** Articles matching every word of `query`, best first: title, then tags/terms, summary, body. */
export function searchArticles(query: string): WikiArticle[] {
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return INDEX.map((x) => {
    let score = 0;
    for (const w of words) {
      const s = x.title.includes(w) ? 8 : x.keys.includes(w) ? 4 : x.summary.includes(w) ? 2 : x.body.includes(w) ? 1 : 0;
      if (!s) return null;
      score += s;
    }
    if (x.title === norm(query).trim()) score += 20;
    return { a: x.a, score };
  })
    .filter((r): r is { a: WikiArticle; score: number } => r !== null)
    .sort((p, q) => q.score - p.score || ORIGIN_ORDER[p.a.origin] - ORIGIN_ORDER[q.a.origin])
    .map((r) => r.a);
}

// ---- Panel documents and nav pages ------------------------------------------------------

/** An article as an explanation-panel document (Term links outside the wiki open this). */
export function articleDoc(id: string): ExplainDoc | null {
  const a = wikiArticle(id);
  if (!a) return null;
  return {
    id: `wiki:${a.id}`,
    title: a.title,
    source: `Wiki · ${categoryLabel(a.category)}`,
    blocks: [{ kind: "text", mode: "quick", text: a.summary }, ...a.body],
    wiki: a.id,
    related: a.related,
  };
}

/** The wiki article an explanation document belongs to, if any (its own `wiki`, a term or a lesson). */
export function articleForDoc(doc: ExplainDoc): string | null {
  if (doc.wiki && BY_ID.has(doc.wiki)) return doc.wiki;
  if (doc.id.startsWith("term:")) return articleForTerm(doc.id.slice(5));
  if (doc.id.startsWith("lesson:")) return BY_ID.has(`lesson/${doc.id.slice(7)}`) ? `lesson/${doc.id.slice(7)}` : null;
  return null;
}

/** The nav page that shows the wiki at an article (or the index). */
export function wikiNavPage(article?: string | null, category?: WikiCategory | null): NavPage {
  const a = wikiArticle(article);
  const params: Record<string, unknown> = {};
  if (a) params.article = a.id;
  if (category) params.category = category;
  return { id: WIKI_PAGE_ID, title: a ? a.title : WIKI_TITLE, params };
}
