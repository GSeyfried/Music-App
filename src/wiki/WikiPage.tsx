// The Theory wiki page (REQUESTS #14): Library › Theory wiki, also Practice › Read › Theory
// wiki (the same nav page, "wiki" in the Library tab). An index by category with search, an
// article view drawn with the explanation blocks, back/forward inside the wiki, related
// articles, "what links here", "practise this" links and the starter learning path.
// Terms in articles open other articles in place (TermOpenContext). On the shared page
// layout ("wiki" in src/widgets/pageWidgets.ts).

import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../components/ui/controls";
import { PageHeader } from "../components/ui/primitives";
import { renderExplainBlock, renderLinkedText } from "../explain/ExplainBlocks";
import { TermOpenContext } from "../explain/Term";
import { glossaryTerm } from "../explain/glossary";
import { usePageShortcuts } from "../lib/pageShortcuts";
import { pageKeyBlocked } from "../lib/shortcuts";
import { useNavStore } from "../nav/NavContext";
import { setAppSetting, useAppSetting, resolveAppSetting, useResolvedSetting } from "../settings/appSettings";
import { PageMenu, PageSettingsButton, Widget, WidgetsProvider } from "../widgets/WidgetPage";
import { back, canBack, canForward, currentLocation, forward, indexLocation, isIndexLocation, startHistory, visit, type WikiHistory } from "./history";
import { LEARNING_PATHS, pathsFor, stepKey } from "./paths";
import { openPracticeLink, practiceLinkTitle } from "./practiceLinks";
import { articleForTerm, articlesIn, categoryCounts, searchArticles, whatLinksHere, wikiArticle, wikiNavPage, WIKI_PAGE_ID, WIKI_TITLE } from "./registry";
import { categoryLabel, WIKI_CATEGORIES, type LearningPath, type WikiArticle, type WikiCategory } from "./types";
import "../practice/practice.css";
import "./wiki.css";

const CATEGORY_IDS = new Set<string>(WIKI_CATEGORIES.map((c) => c.id));
const ORIGIN_LABEL: Record<WikiArticle["origin"], string> = { article: "Article", lesson: "Lesson", scale: "Scale", interval: "Interval", chords: "Chords", glossary: "Glossary" };

/** Where the page should be for its nav params (article, else index of a category). */
function locationFor(params: Record<string, unknown> | undefined, fallback: string): string {
  const a = wikiArticle(typeof params?.article === "string" ? params.article : null);
  if (a) return a.id;
  const c = typeof params?.category === "string" && CATEGORY_IDS.has(params.category) ? params.category : fallback;
  return indexLocation(c);
}

export function WikiPage({ params }: { params?: Record<string, unknown> }) {
  return (
    <WidgetsProvider page="wiki">
      <WikiBody params={params} />
    </WidgetsProvider>
  );
}

function WikiBody({ params }: { params?: Record<string, unknown> }) {
  const nav = useNavStore();
  const defaultCategory = useAppSetting("wiki.defaultCategory");
  const audio = useAppSetting("wiki.audioExamples");
  const termLinks = useAppSetting("explain.termLinks");
  const letters = useResolvedSetting("wiki.letterShortcuts");
  const target = locationFor(params, defaultCategory);
  const [history, setHistory] = useState<WikiHistory>(() => startHistory(target));
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const loc = currentLocation(history);
  const article = isIndexLocation(loc) ? null : wikiArticle(loc);
  const indexCategory = isIndexLocation(loc) ? loc.slice(6) : null;

  // A new deep link (Term in the panel, the Library, the Practice card) moves the wiki there.
  useEffect(() => setHistory((h) => visit(h, target)), [target]);

  // Mirror the location into the nav page (breadcrumb title, Back from another page returns here).
  useEffect(() => {
    const stack = nav.getSnapshot().stacks.library;
    if (!stack.length || stack[stack.length - 1].id !== WIKI_PAGE_ID) return;
    const page = article ? wikiNavPage(article.id) : wikiNavPage(null, indexCategory && indexCategory !== "all" ? (indexCategory as WikiCategory) : null);
    nav.replace("library", [...stack.slice(0, -1), page]);
  }, [nav, article, indexCategory]);

  const go = (next: string) => {
    setQuery("");
    setHistory((h) => visit(h, next));
    top.current?.scrollIntoView?.({ block: "start" });
  };
  const goBack = () => setHistory(back);
  const goForward = () => setHistory(forward);
  const openIndex = (category: string = defaultCategory) => go(indexLocation(category));

  // Page keys: registered for the shortcut sheet; page keys win over app-wide ones.
  const keyRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keyRef.current = (e: KeyboardEvent) => {
    if (pageKeyBlocked(e) || !resolveAppSetting("wiki.letterShortcuts")) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === "/") {
      e.preventDefault();
      search.current?.focus();
    } else if (k === "[") {
      e.preventDefault();
      goBack();
    } else if (k === "]") {
      e.preventDefault();
      goForward();
    } else if (k === "i") {
      e.preventDefault();
      openIndex();
    } else if (k === "p" && article?.practice?.length) {
      e.preventDefault();
      openPracticeLink(nav, article.practice[0]);
    } else if (k === "r") {
      e.preventDefault();
      document.querySelector<HTMLElement>(".wiki-links button")?.focus();
    }
  };
  useEffect(() => {
    const handler = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  usePageShortcuts(
    "Theory wiki",
    letters
      ? [
          { keys: ["/"], label: "Search the wiki" },
          { keys: ["[", "]"], label: "Back / forward in the wiki" },
          { keys: ["I"], label: "Index" },
          { keys: ["P"], label: "Practise this (first link)" },
          { keys: ["R"], label: "Jump to related links" },
        ]
      : [],
  );

  const results = useMemo(() => searchArticles(query), [query]);

  return (
    <TermOpenContext.Provider value={(termId) => go(articleForTerm(termId))}>
      <div className="practice dashboard wiki" ref={top}>
        <PageHeader
          eyebrow={article ? `Theory wiki · ${categoryLabel(article.category)}` : "Library"}
          title={article ? article.title : WIKI_TITLE}
          trailing={
            <div className="pl-row wiki-toolbar">
              <Button size="sm" variant="ghost" disabled={!canBack(history)} title="Back in the wiki ([)" aria-label="Back in the wiki" onPress={goBack}>‹</Button>
              <Button size="sm" variant="ghost" disabled={!canForward(history)} title="Forward in the wiki (])" aria-label="Forward in the wiki" onPress={goForward}>›</Button>
              <Button size="sm" variant={article ? "outline" : "ghost"} title="All articles by category (I)" onPress={() => openIndex()}>Index</Button>
              <PageSettingsButton />
              <PageMenu />
            </div>
          }
        />
        <div className="wiki-search">
          <input
            ref={search}
            type="search"
            className="score-search"
            placeholder="Search the wiki: dorian, arpeggio, cadence, cents…"
            aria-label="Search the wiki"
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && results[0]) go(results[0].id);
              if (e.key === "Escape" && query) {
                e.preventDefault();
                e.stopPropagation();
                setQuery("");
              }
            }}
          />
        </div>
        {query.trim() ? (
          <Widget id="article" label="Search results">
            <p className="hint" role="status">{results.length ? `${results.length} article${results.length === 1 ? "" : "s"}` : "No articles match. Try a shorter word."}</p>
            <ArticleList articles={results} onOpen={go} />
          </Widget>
        ) : article ? (
          <Widget id="article">
            <ArticleView article={article} audio={audio} termLinks={termLinks} />
          </Widget>
        ) : (
          <Widget id="article" label="Index">
            <IndexView category={indexCategory ?? "all"} onCategory={(c) => go(indexLocation(c))} onOpen={go} />
          </Widget>
        )}
        {article && (
          <Widget id="links">
            <LinksView article={article} onOpen={go} />
          </Widget>
        )}
        <Widget id="browse">
          <ul className="wiki-categories" aria-label="Categories">
            {WIKI_CATEGORIES.map((c) => (
              <li key={c.id}>
                <button type="button" className="library-item" data-current={(article?.category ?? indexCategory) === c.id || undefined} onClick={() => go(indexLocation(c.id))}>
                  <span className="library-item-title">{c.label}</span>
                  <span className="library-item-meta">{categoryCounts()[c.id]} articles · {c.blurb}</span>
                </button>
              </li>
            ))}
          </ul>
        </Widget>
        <Widget id="path">
          {LEARNING_PATHS.map((p) => (
            <PathView key={p.id} path={p} current={article?.id ?? null} onOpen={go} />
          ))}
        </Widget>
      </div>
    </TermOpenContext.Provider>
  );
}

function ArticleList({ articles, onOpen }: { articles: readonly WikiArticle[]; onOpen: (id: string) => void }) {
  return (
    <ul className="library-items wiki-list">
      {articles.map((a) => (
        <li key={a.id}>
          <button type="button" className="library-item" aria-label={`Open ${a.title}`} onClick={() => onOpen(a.id)}>
            <span className="library-item-title">{a.title}</span>
            <span className="library-item-meta">{ORIGIN_LABEL[a.origin]} · {a.summary}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function IndexView({ category, onCategory, onOpen }: { category: string; onCategory: (c: string) => void; onOpen: (id: string) => void }) {
  const shown = category === "all" ? WIKI_CATEGORIES : WIKI_CATEGORIES.filter((c) => c.id === category);
  return (
    <div className="wiki-index">
      <div className="wiki-chips" role="group" aria-label="Category">
        <Button size="sm" variant={category === "all" ? "solid" : "ghost"} onPress={() => onCategory("all")}>All</Button>
        {WIKI_CATEGORIES.map((c) => (
          <Button key={c.id} size="sm" variant={category === c.id ? "solid" : "ghost"} onPress={() => onCategory(c.id)}>{c.label}</Button>
        ))}
      </div>
      {category === "all" && (
        <p className="hint">
          New here? Start with <button type="button" className="term-link" onClick={() => onOpen("how-it-fits")}>Scales, chords and keys: how they fit together</button>, or follow the learning path.
        </p>
      )}
      {shown.map((c) => (
        <section key={c.id} className="wiki-index-section" aria-label={c.label}>
          <h3 className="hub-section-title">{c.label}</h3>
          <p className="hint">{c.blurb}</p>
          <ArticleList articles={articlesIn(c.id)} onOpen={onOpen} />
        </section>
      ))}
    </div>
  );
}

function ArticleView({ article, audio, termLinks }: { article: WikiArticle; audio: boolean; termLinks: boolean }) {
  const blocks = audio ? article.body : article.body.filter((b) => b.kind !== "listen");
  // Each term links once per article; the article's own terms are not links.
  const seen = new Set<string>(article.terms ?? []);
  const claimed = (article.terms ?? []).map((t) => glossaryTerm(t)).filter((t) => t !== undefined);
  return (
    <article className="wiki-article explain-body" aria-label={article.title}>
      <p className="wiki-summary explain-text">{renderLinkedText(article.summary, seen, termLinks)}</p>
      {claimed.length > 0 && (
        <dl className="wiki-glossary" aria-label="Glossary">
          {claimed.map((t) => (
            <div key={t!.id}>
              <dt>{t!.term}</dt>
              <dd>{t!.short}</dd>
            </div>
          ))}
        </dl>
      )}
      {blocks.map((b, i) => <Fragment key={i}>{renderExplainBlock(b, seen, termLinks)}</Fragment>)}
      <p className="hint wiki-origin">{ORIGIN_LABEL[article.origin]}{article.origin !== "article" ? " · built from the app's own tables" : ""}</p>
    </article>
  );
}

function LinksView({ article, onOpen }: { article: WikiArticle; onOpen: (id: string) => void }) {
  const nav = useNavStore();
  const related = (article.related ?? []).map((id) => wikiArticle(id)).filter((a): a is WikiArticle => a !== null);
  const backlinks = whatLinksHere(article.id);
  const paths = pathsFor(article.id);
  return (
    <div className="wiki-links">
      {article.practice && article.practice.length > 0 && (
        <section aria-label="Practise this">
          <h3 className="hub-section-title">Practise this</h3>
          <div className="wiki-practice">
            {article.practice.map((l, i) => (
              <Button key={i} size="sm" variant={i === 0 ? "solid" : "outline"} icon="play" title={practiceLinkTitle(l)} onPress={() => openPracticeLink(nav, l)}>{l.label}</Button>
            ))}
          </div>
        </section>
      )}
      {paths.map(({ path, step }) => (
        <p key={path.id} className="hint">
          Step {step + 1} of {path.steps.length} in <strong>{path.title}</strong>
          {step + 1 < path.steps.length && (
            <> · next: <button type="button" className="term-link" onClick={() => onOpen(path.steps[step + 1].learn)}>{wikiArticle(path.steps[step + 1].learn)?.title}</button></>
          )}
        </p>
      ))}
      {related.length > 0 && <LinkList title="Related" list={related} onOpen={onOpen} />}
      <LinkList title="What links here" list={backlinks} onOpen={onOpen} empty="No other article links here yet." />
    </div>
  );
}

function LinkList({ title, list, onOpen, empty }: { title: string; list: WikiArticle[]; onOpen: (id: string) => void; empty?: string }) {
  return (
    <section aria-label={title}>
      <h3 className="hub-section-title">{title}</h3>
      {list.length ? (
        <ul className="wiki-link-list">
          {list.map((a) => (
            <li key={a.id}>
              <button type="button" className="term-link" title={a.summary} onClick={() => onOpen(a.id)}>{a.title}</button>
              <small> · {categoryLabel(a.category)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">{empty}</p>
      )}
    </section>
  );
}

/** Learn → practise → check, one row per step; checked steps are remembered (wiki.pathProgress). */
function PathView({ path, current, onOpen }: { path: LearningPath; current: string | null; onOpen: (id: string) => void }) {
  const nav = useNavStore();
  const progress = useAppSetting("wiki.pathProgress");
  const [picked, setPicked] = useState<Record<number, number>>({});
  const done = path.steps.filter((_, i) => progress.includes(stepKey(path.id, i))).length;
  const markDone = (i: number) => {
    const key = stepKey(path.id, i);
    if (!progress.includes(key)) setAppSetting("wiki.pathProgress", [...progress, key]);
  };
  return (
    <section className="wiki-path" aria-label={`Learning path: ${path.title}`}>
      <h3 className="hub-section-title">{path.title} <small className="num">{done}/{path.steps.length}</small></h3>
      <p className="hint">{path.summary}</p>
      <ol>
        {path.steps.map((s, i) => {
          const a = wikiArticle(s.learn);
          const key = stepKey(path.id, i);
          // Choices rotate by step so the right answer is not always first.
          const order = s.check.choices.map((_, j) => (j + i) % s.check.choices.length);
          const choice = picked[i];
          return (
            <li key={i} data-done={progress.includes(key) || undefined} data-current={current === s.learn || undefined}>
              <div className="wiki-path-row">
                <Button size="sm" variant="ghost" title="Learn: read the article" onPress={() => onOpen(s.learn)}>Learn: {a?.title}</Button>
                <Button size="sm" variant="outline" icon="play" title={practiceLinkTitle(s.practise)} onPress={() => openPracticeLink(nav, s.practise)}>Practise</Button>
              </div>
              <details>
                <summary>Check: {s.check.question}</summary>
                <div className="wiki-path-check" role="group" aria-label={s.check.question}>
                  {order.map((j) => (
                    <Button
                      key={j}
                      size="sm"
                      variant={choice === j ? (j === s.check.answer ? "solid" : "outline") : "ghost"}
                      onPress={() => {
                        setPicked((p) => ({ ...p, [i]: j }));
                        if (j === s.check.answer) markDone(i);
                      }}
                    >
                      {s.check.choices[j]}
                    </Button>
                  ))}
                </div>
                {choice !== undefined && (
                  <p className="hint" role="status">{choice === s.check.answer ? "Right. " : "Not quite. "}{s.check.why}</p>
                )}
              </details>
            </li>
          );
        })}
      </ol>
      {done > 0 && <Button size="sm" variant="ghost" onPress={() => setAppSetting("wiki.pathProgress", progress.filter((k) => !k.startsWith(`${path.id}:`)))}>Reset progress</Button>}
    </section>
  );
}
