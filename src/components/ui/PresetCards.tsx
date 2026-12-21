// A card page for pages with many presets: Recent, Recommended and All, as
// hub cards, with a keyword search once there are more than
// `ui.presetSearchThreshold` cards. Search is forgiving: words in any order,
// partial words, and one-letter slips in longer words.

import { useMemo, useState } from "react";
import { HubCard, HubSection } from "../../nav/Hub";
import { searchRank } from "../../nav/globalSearch";
import { useAppSetting } from "../../settings/appSettings";
import "./presetCards.css";

export interface PresetCard {
  id: string;
  title: string;
  blurb?: string;
  meta?: string;
  badge?: string;
  keywords?: readonly string[];
}

export interface PresetGroup {
  title: string;
  cards: readonly PresetCard[];
}

const norm = (v: string) => v.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/♯/g, "#").replace(/♭/g, "b");

/** Edit distance up to `max` (early exit), for typo tolerance. */
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    let rowMin = prev[0];
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
      rowMin = Math.min(rowMin, prev[j]);
    }
    if (rowMin > max) return false;
  }
  return prev[b.length] <= max;
}

/**
 * Lower is better; null = no match. Exact/partial matches use the app search's ranking;
 * otherwise every query word must be close (prefix, or one slip for words of 4+ letters)
 * to some word of the card.
 */
export function presetRank(query: string, card: PresetCard): number | null {
  const exact = searchRank(query, card.title, [card.blurb ?? "", card.meta ?? ""].join(" "), card.keywords ?? []);
  if (exact !== null) return exact;
  const words = norm(query).split(/\s+/).filter(Boolean);
  if (!words.length) return 20;
  const tokens = norm([card.title, card.blurb ?? "", card.meta ?? "", ...(card.keywords ?? [])].join(" ")).split(/[^a-z0-9#]+/).filter(Boolean);
  const ok = words.every((w) => tokens.some((t) => t.startsWith(w) || (w.length >= 4 && within(w, t.slice(0, w.length + 1), 1)) || (w.length >= 4 && within(w, t, 1))));
  return ok ? 10 : null;
}

export function PresetCards({
  recent,
  recommended,
  groups,
  onOpen,
  label,
  empty,
}: {
  recent: readonly PresetCard[];
  recommended: readonly PresetCard[];
  groups: readonly PresetGroup[];
  onOpen: (id: string) => void;
  label: string;
  empty?: string;
}) {
  const threshold = useAppSetting("ui.presetSearchThreshold");
  const [query, setQuery] = useState("");
  const all = useMemo(() => groups.flatMap((g) => g.cards), [groups]);
  const searchable = all.length > threshold;
  const results = useMemo(() => {
    if (!query.trim()) return null;
    const seen = new Set<string>();
    return all
      .map((c) => ({ c, r: presetRank(query, c) }))
      .filter((x): x is { c: PresetCard; r: number } => x.r !== null && !seen.has(x.c.id) && !!seen.add(x.c.id))
      .sort((a, b) => a.r - b.r)
      .map((x) => x.c);
  }, [all, query]);
  const card = (c: PresetCard, key: string) => <HubCard key={key} title={c.title} blurb={c.blurb} meta={c.meta} badge={c.badge} onOpen={() => onOpen(c.id)} />;
  return (
    <div className="preset-cards" aria-label={label}>
      {searchable && (
        <input
          className="preset-search"
          type="search"
          aria-label={`Search ${label}`}
          placeholder={`Search ${all.length} — e.g. "minor arpeggio", "inversion", "7/8"`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {results ? (
        <HubSection title={results.length ? `${results.length} found` : "Nothing found"}>{results.slice(0, 60).map((c) => card(c, `q-${c.id}`))}</HubSection>
      ) : (
        <>
          {recent.length > 0 && <HubSection title="Recent">{recent.map((c) => card(c, `r-${c.id}`))}</HubSection>}
          {recommended.length > 0 && <HubSection title="Recommended">{recommended.map((c) => card(c, `s-${c.id}`))}</HubSection>}
          {groups.map((g) => (g.cards.length ? <HubSection key={g.title} title={g.title}>{g.cards.map((c) => card(c, `a-${g.title}-${c.id}`))}</HubSection> : null))}
          {!all.length && empty ? <p className="hint">{empty}</p> : null}
        </>
      )}
    </div>
  );
}
