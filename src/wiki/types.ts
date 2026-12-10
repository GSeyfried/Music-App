// The Theory wiki's data model (REQUESTS #14; docs/projects/music-theory/WIKI.md).
// One article model for everything we already teach: glossary terms, Theory lessons,
// scale, interval and chord pages generated from the shared music tables, and hand-written
// articles that connect them. Bodies reuse the explanation block kinds (src/explain/types.ts),
// so the side panel and the wiki draw them with one renderer.

import type { ExplainBlock } from "../explain/types";
import type { AppSettings, TheoryTopic } from "../settings/registry";

export type WikiCategory = "pitch" | "intervals" | "scales" | "harmony" | "rhythm" | "form" | "expression";

export const WIKI_CATEGORIES: readonly { id: WikiCategory; label: string; blurb: string }[] = [
  { id: "pitch", label: "Pitch & notes", blurb: "Letters, the staff, the keyboard, spelling, and the maths of pitch." },
  { id: "intervals", label: "Intervals", blurb: "The distance between two notes, by letters and half steps, and how each one sounds." },
  { id: "scales", label: "Scales & modes", blurb: "Step patterns, keys, modes and the mood each scale gives a melody." },
  { id: "harmony", label: "Chords & harmony", blurb: "Chords, where they come from in a scale, and how they pull and resolve." },
  { id: "rhythm", label: "Rhythm & meter", blurb: "Beat, tempo, meter, note lengths and syncopation." },
  { id: "form", label: "Form", blurb: "Phrases, cadences, motifs and how songs are put together." },
  { id: "expression", label: "Expression", blurb: "Dynamics, articulation and ornaments: how a note is played, not which note." },
];

export const categoryLabel = (id: WikiCategory) => WIKI_CATEGORIES.find((c) => c.id === id)?.label ?? id;

/** Where an article's content comes from (shown as a small badge; generated ones follow their source table). */
export type WikiOrigin = "article" | "glossary" | "lesson" | "scale" | "interval" | "chords";

/**
 * A "practise this" link into a Practice tool (src/nav/catalog.ts), optionally focused:
 * a Theory topic, nav params for the tool's page, settings applied first (only when
 * `wiki.focusPractice` is on), or a Library item to open.
 */
export interface PracticeLink {
  label: string;
  /** Practice catalog entry id. */
  to: string;
  /** Extra nav params merged into the entry's page params (e.g. Scales { scaleId }). */
  params?: Record<string, unknown>;
  /** Theory topic to open on. */
  topic?: TheoryTopic;
  /** Settings that focus the tool on this article (wiki.focusPractice). */
  settings?: Partial<AppSettings>;
  /** A Library item id to open instead of the entry's page (Library entry only). */
  item?: string;
}

export interface WikiArticle {
  /** Stable id, e.g. "diatonic-harmony", "scale/dorian", "interval/M3", "term/enharmonic". */
  id: string;
  title: string;
  category: WikiCategory;
  /** One or two sentences: the index card and the article's first line. */
  summary: string;
  body: ExplainBlock[];
  /** Article ids ("term/<glossary id>" resolves to the article that covers that term). */
  related?: string[];
  /** Extra search words. */
  tags?: string[];
  /** Glossary terms this article is the home of: clicking the term opens this article. */
  terms?: string[];
  practice?: PracticeLink[];
  origin: WikiOrigin;
}

/** One step of a learning path: read, practise, then check yourself. */
export interface PathStep {
  learn: string;
  practise: PracticeLink;
  check: { question: string; choices: string[]; answer: number; why: string };
}

export interface LearningPath {
  id: string;
  title: string;
  summary: string;
  steps: PathStep[];
}
