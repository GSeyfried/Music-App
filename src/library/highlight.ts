import type { LibraryItem, LibraryUse } from "./types";

/** Local calendar key: intentionally independent of UTC and locale formatting. */
export function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Stable 32-bit FNV-1a hash, suitable for deterministic catalog selection. */
export function seededIndex(seed: string, length: number): number {
  if (length <= 0) return -1;
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index++) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % length;
}

/**
 * Pick one entry deterministically. Kinds are selected first so the generated
 * chord catalog cannot crowd songs, rhythms, references and scores out.
 * Recent ids are skipped when another candidate of the chosen kind exists.
 */
export function pickLibraryHighlight(items: readonly LibraryItem[], seed: string, recentIds: readonly string[] = []): LibraryItem | null {
  if (items.length === 0) return null;
  const recent = new Set(recentIds.slice(0, 5));
  const kinds = [...new Set(items.map((item) => item.kind))];
  const kind = kinds[seededIndex(`${seed}:kind`, kinds.length)];
  const sameKind = items.filter((item) => item.kind === kind);
  const fresh = sameKind.filter((item) => !recent.has(item.id));
  const candidates = fresh.length ? fresh : sameKind;
  return candidates[seededIndex(`${seed}:item`, candidates.length)] ?? null;
}

/** Existing destination that best represents “Practice” for an item. */
export function highlightPracticeUse(item: LibraryItem): LibraryUse | null {
  const byKind: Record<LibraryItem["kind"], LibraryUse> = {
    reference: "sing",
    scale: "scales",
    work: "sheet",
    rhythm: "beats",
    chord: "theory",
    melody: "glider",
  };
  const use = byKind[item.kind];
  return item.uses.includes(use) ? use : null;
}
