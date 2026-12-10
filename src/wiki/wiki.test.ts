// Theory wiki integrity (REQUESTS #14): every article link, term link, practice link and
// learning-path step resolves; every glossary term has an article.

import { describe, expect, it } from "vitest";
import { GLOSSARY } from "../explain/glossary";
import { midiOf, spellScaleFromPc } from "../music/spelling";
import { SCALE_INTERVALS } from "../practice/scales";
import { LEARNING_PATHS } from "./paths";
import { practiceLinkProblem } from "./practiceLinks";
import { ARTICLES, articleForTerm, articlesIn, outgoingLinks, searchArticles, termsMentioned, whatLinksHere, wikiArticle } from "./registry";
import { scaleChords } from "./scaleChords";
import { articlesForQuestion } from "./theoryLinks";
import { TERM_CATEGORY } from "./content/terms";
import { WIKI_CATEGORIES } from "./types";

describe("wiki integrity", () => {
  it("has unique ids, a category, a summary and a body for every article", () => {
    const ids = ARTICLES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    const cats = new Set(WIKI_CATEGORIES.map((c) => c.id));
    for (const a of ARTICLES) {
      expect(cats.has(a.category), a.id).toBe(true);
      expect(a.summary.length, a.id).toBeGreaterThan(10);
      expect(a.title, a.id).toBeTruthy();
    }
    for (const c of WIKI_CATEGORIES) expect(articlesIn(c.id).length, c.id).toBeGreaterThan(0);
  });

  it("every glossary term resolves to an article; unclaimed terms have a category", () => {
    for (const t of GLOSSARY) {
      const id = articleForTerm(t.id);
      expect(wikiArticle(id), `${t.id} → ${id}`).not.toBeNull();
      if (id === `term/${t.id}`) expect(TERM_CATEGORY[t.id], `${t.id} needs a TERM_CATEGORY`).toBeTruthy();
    }
  });

  it("every term is claimed by at most one article", () => {
    const seen = new Map<string, string>();
    for (const a of ARTICLES) for (const t of a.terms ?? []) {
      expect(seen.get(t), `${t} claimed by ${seen.get(t)} and ${a.id}`).toBeUndefined();
      seen.set(t, a.id);
    }
  });

  it("every article link and term link resolves", () => {
    for (const a of ARTICLES) {
      for (const r of a.related ?? []) expect(wikiArticle(r), `${a.id} related → ${r}`).not.toBeNull();
      for (const t of termsMentioned(a)) expect(wikiArticle(articleForTerm(t)), `${a.id} term → ${t}`).not.toBeNull();
      for (const to of outgoingLinks(a)) expect(wikiArticle(to), `${a.id} → ${to}`).not.toBeNull();
    }
  });

  it("every practice link opens an existing tool with valid focus settings", () => {
    for (const a of ARTICLES) for (const l of a.practice ?? []) expect(practiceLinkProblem(l), `${a.id}: ${l.label}`).toBeNull();
  });

  it("learning paths point at real articles and practice links; check answers are in range", () => {
    for (const p of LEARNING_PATHS) {
      expect(p.steps.length).toBeGreaterThan(2);
      for (const s of p.steps) {
        expect(wikiArticle(s.learn), `${p.id} → ${s.learn}`).not.toBeNull();
        expect(practiceLinkProblem(s.practise), `${p.id}: ${s.practise.label}`).toBeNull();
        expect(s.check.answer).toBeGreaterThanOrEqual(0);
        expect(s.check.answer).toBeLessThan(s.check.choices.length);
      }
    }
  });

  it("hand-written articles are linked from somewhere", () => {
    for (const a of ARTICLES.filter((x) => x.origin === "article")) expect(whatLinksHere(a.id).length, `${a.id} has no backlinks`).toBeGreaterThan(0);
  });
});

describe("wiki search", () => {
  it("finds by title, term alias and body text, title matches first", () => {
    expect(searchArticles("dorian")[0].id).toBe("scale/dorian");
    expect(searchArticles("broken chord").map((a) => a.id)).toContain("arpeggios");
    expect(searchArticles("cents")[0].id).toBe("math-of-music");
    expect(searchArticles("mordent").map((a) => a.id)).toContain("ornaments");
    expect(searchArticles("")).toEqual([]);
  });
});

describe("scale chords", () => {
  it("builds the diatonic triads and sevenths of C major", () => {
    const c = spellScaleFromPc(60, "major", SCALE_INTERVALS.major, false);
    expect(scaleChords(c).map((x) => x.numeral)).toEqual(["I", "ii", "iii", "IV", "V", "vi", "vii°"]);
    expect(scaleChords(c).map((x) => x.symbol)).toEqual(["C", "Dm", "Em", "F", "G", "Am", "Bdim"]);
    expect(scaleChords(c, true).map((x) => x.symbol)).toEqual(["Cmaj7", "Dm7", "Em7", "Fmaj7", "G7", "Am7", "Bm7b5"]);
    expect(scaleChords(c)[4].pitches.map(midiOf)).toEqual([67, 71, 74]);
  });
  it("harmonic minor has an augmented III and a major V", () => {
    const a = spellScaleFromPc(57, "harmonicMinor", SCALE_INTERVALS.harmonicMinor, false);
    expect(scaleChords(a).map((x) => x.numeral)).toEqual(["i", "ii°", "III+", "iv", "V", "VI", "vii°"]);
  });
});

describe("Theory questions → wiki", () => {
  it("maps each topic's question to its article first", () => {
    expect(articlesForQuestion("intervals", { short: "M3" })[0]).toBe("interval/M3");
    expect(articlesForQuestion("intervals", { short: "d5" })[0]).toBe("interval/A4");
    expect(articlesForQuestion("scales", { kind: "dorian" })[0]).toBe("scale/dorian");
    expect(articlesForQuestion("chords", { definition: { family: "seventh" } })[0]).toBe("chords/seventh");
    expect(articlesForQuestion("notes", {})[0]).toBe("lesson/notes");
  });
});
