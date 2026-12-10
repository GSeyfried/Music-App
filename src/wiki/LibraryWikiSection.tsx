// The Theory wiki's section on the Library home (library.wikiSection): category buttons, the
// starter learning path, and wiki articles that match the Library search. Every button opens
// the one wiki page (Library › Theory wiki).

import { Button } from "../components/ui/controls";
import { useNavStore } from "../nav/NavContext";
import { LEARNING_PATHS } from "./paths";
import { searchArticles, wikiArticle, wikiNavPage, WIKI_TITLE } from "./registry";
import { WIKI_CATEGORIES } from "./types";
import "./wiki.css";

export function LibraryWikiSection({ query }: { query: string }) {
  const nav = useNavStore();
  const open = (article?: string | null, category?: (typeof WIKI_CATEGORIES)[number]["id"]) => nav.push("library", wikiNavPage(article, category));
  const matches = query.trim() ? searchArticles(query).slice(0, 6) : [];
  if (query.trim() && !matches.length) return null;
  const path = LEARNING_PATHS[0];
  return (
    <section className="library-section library-wiki" aria-label={WIKI_TITLE}>
      <h3 className="hub-section-title">{WIKI_TITLE}</h3>
      {matches.length ? (
        <ul className="library-items" aria-label="Wiki articles">
          {matches.map((a) => (
            <li key={a.id}>
              <button type="button" className="library-item" aria-label={`Open ${a.title} in the wiki`} onClick={() => open(a.id)}>
                <span className="library-item-title">{a.title}</span>
                <span className="library-item-meta">{a.summary}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <div className="library-wiki-cats" role="group" aria-label="Wiki categories">
            <Button size="sm" variant="outline" onPress={() => open()}>Open the wiki</Button>
            {WIKI_CATEGORIES.map((c) => (
              <Button key={c.id} size="sm" variant="ghost" title={c.blurb} onPress={() => open(null, c.id)}>{c.label}</Button>
            ))}
          </div>
          {path && (
            <p className="hint">
              Learning path: <button type="button" className="term-link" onClick={() => open(path.steps[0].learn)}>{path.title}</button> — {path.steps.length} steps, starting with {wikiArticle(path.steps[0].learn)?.title}.
            </p>
          )}
        </>
      )}
    </section>
  );
}
