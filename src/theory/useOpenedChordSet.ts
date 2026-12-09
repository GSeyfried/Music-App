// Chord sets opened into Theory from elsewhere, through page params:
//   { chords: "song", workId }   → the song's chords (symbols, or read from its notes)
//   { chords: "chord", root, definitionId } → one Library chord in every inversion
// Loading failures leave Theory usable on the settings source (never a dead page).

import { useEffect, useState } from "react";
import { useEngineClient } from "../engine/EngineContext";
import { renderChord } from "../library/chords";
import { useNavPage, useNavStore } from "../nav/NavContext";
import { chordInversionSet, songChords, type SetChord } from "./chordSources";

/** A chord set opened from elsewhere (Library song or chord); overrides the settings source while open. */
export interface OpenedChordSet {
  kind: "song" | "library";
  title: string;
  chords: SetChord[];
  /** For a song: whether the chords came from its chord symbols or were read from its notes. */
  origin?: "symbols" | "notes" | "none";
}

export type ChordSetParams = { chords: "song"; workId: string } | { chords: "chord"; root: string; definitionId: string };

export function useOpenedChordSet(): { opened: OpenedChordSet | null; loading: boolean; error: string | null; close: () => void } {
  const client = useEngineClient();
  const nav = useNavStore();
  const params = useNavPage("practice").page?.params as Partial<ChordSetParams & { chords: string }> | undefined;
  const key = params?.chords ? JSON.stringify(params) : null;
  const [state, setState] = useState<{ key: string | null; opened: OpenedChordSet | null; error: string | null }>({ key: null, opened: null, error: null });

  useEffect(() => {
    if (!key || !params) return;
    let active = true;
    if (params.chords === "chord" && params.root && params.definitionId) {
      const ref = { root: params.root, definitionId: params.definitionId, inversion: 0 };
      const rendered = renderChord(ref);
      setState(rendered ? { key, opened: { kind: "library", title: rendered.symbol, chords: chordInversionSet(ref) }, error: null } : { key, opened: null, error: "That chord is not in the chord catalog." });
    } else if (params.chords === "song" && params.workId) {
      const workId = params.workId;
      void (async () => {
        try {
          const work = await client.call("library_get", { workId });
          const arrangement = work.arrangements[0];
          if (!arrangement) throw new Error("no arrangement");
          const score = await client.call("library_score", { workId, arrangementId: arrangement.id });
          const song = songChords(score);
          if (active) setState({ key, opened: { kind: "song", title: work.title, chords: song.chords, origin: song.origin }, error: null });
        } catch {
          if (active) setState({ key, opened: null, error: "That song could not be opened. Practising your chord settings instead." });
        }
      })();
    }
    return () => {
      active = false;
    };
  }, [key]);

  const current = state.key === key ? state : { opened: null, error: null };
  return {
    opened: current.opened,
    loading: !!key && state.key !== key,
    error: current.error,
    close: () => nav.replace("practice", [{ id: "theory", title: "Theory" }]),
  };
}
