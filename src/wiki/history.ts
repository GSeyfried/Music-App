// Back / forward history inside the wiki (pure). A location is an article id, or
// "index:<category|all>" for the index.

export interface WikiHistory {
  entries: string[];
  index: number;
}

export const indexLocation = (category: string) => `index:${category}`;
export const isIndexLocation = (loc: string) => loc.startsWith("index:");

export const startHistory = (loc: string): WikiHistory => ({ entries: [loc], index: 0 });
export const currentLocation = (h: WikiHistory) => h.entries[h.index];

/** Go to `loc`: drops any forward entries; going to where you already are changes nothing. */
export function visit(h: WikiHistory, loc: string): WikiHistory {
  if (currentLocation(h) === loc) return h;
  const entries = [...h.entries.slice(0, h.index + 1), loc].slice(-100);
  return { entries, index: entries.length - 1 };
}

export const canBack = (h: WikiHistory) => h.index > 0;
export const canForward = (h: WikiHistory) => h.index < h.entries.length - 1;
export const back = (h: WikiHistory): WikiHistory => (canBack(h) ? { ...h, index: h.index - 1 } : h);
export const forward = (h: WikiHistory): WikiHistory => (canForward(h) ? { ...h, index: h.index + 1 } : h);
