import { BEAT_TYPES } from "../games/beatLabLogic";
import type { LibraryItem } from "./types";

/** Beat Lab's teaching catalog, exposed through the shared Library browser. */
export const RHYTHM_ITEMS: readonly LibraryItem[] = BEAT_TYPES.map((beat) => ({
  id: `rhythm:${beat.id}`,
  kind: "rhythm",
  title: beat.name,
  subtitle: `${beat.meter} · ${beat.family}`,
  group: "Rhythms",
  tags: ["rhythm", "percussion", "beat", beat.family.toLowerCase(), beat.meter],
  bpm: beat.bpm,
  source: { type: "rhythm", beatId: beat.id },
  uses: ["beats"],
}));
