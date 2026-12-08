// Where chord-practice chords come from besides the random settings mix
// (docs/projects/music-theory README › Chord practice sources):
//   - a key: its diatonic triads or sevenths, labelled with Roman numerals;
//   - a song: its chord symbols in order, or (when it has none) chords detected
//     from simultaneous written notes, keeping the score's spelling;
//   - one Library chord: that chord in each of its inversions.

import { chordDefinition, isChordRoot, renderChord } from "../library/chords";
import type { ChordRef } from "../library/types";
import type { Harmony, PitchName as ScorePitchName, Score } from "../score/types";
import { LETTER_PC, formatName, pitchClassOf, spellScale, type Letter, type PitchName } from "../music/spelling";
import { identifyChord } from "./chordCurriculum";

/** One chord in an ordered practice set. */
export interface SetChord {
  ref: ChordRef;
  /** Context shown with the chord: a Roman numeral, a measure number… */
  label: string;
}

export const rootString = (p: PitchName) => `${p.letter}${p.alter > 0 ? "#".repeat(p.alter) : "b".repeat(-p.alter)}`;
const scoreName = (p: ScorePitchName): PitchName => ({ letter: p.step.toUpperCase() as Letter, alter: p.alter });

// ---- Keys --------------------------------------------------------------------------------

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const NATURAL_MINOR_STEPS = [0, 2, 3, 5, 7, 8, 10];
const HARMONIC_MINOR_STEPS = [0, 2, 3, 5, 7, 8, 11];
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];

const NUMERAL_SUFFIX: Record<string, string> = {
  major: "", minor: "", diminished: "°", augmented: "+",
  "major-7": "maj7", "minor-7": "7", "dominant-7": "7", "half-diminished-7": "ø7", "diminished-7": "°7",
  "minor-major-7": "(maj7)", "augmented-major-7": "+maj7",
};
const LOWER_CASE = new Set(["minor", "diminished", "minor-7", "half-diminished-7", "diminished-7", "minor-major-7"]);

export type MinorKeyChords = "natural" | "harmonic";

/**
 * The diatonic chords of a key, I to vii. In minor, "harmonic" raises the leading note for
 * V and vii° (the usual classroom set: i ii° III iv V VI vii°); "natural" keeps the natural
 * minor scale for every chord. Chords that would need a double-accidental root are left out.
 */
export function diatonicChords(tonic: PitchName, mode: "major" | "minor", sevenths: boolean, minorChords: MinorKeyChords = "harmonic"): SetChord[] {
  const natural = spellScale({ ...tonic, octave: 4 }, "major", mode === "major" ? MAJOR_STEPS : NATURAL_MINOR_STEPS);
  const harmonic = spellScale({ ...tonic, octave: 4 }, "major", HARMONIC_MINOR_STEPS);
  const out: SetChord[] = [];
  for (let degree = 0; degree < 7; degree++) {
    // In harmonic-minor mode, only V and vii° take the raised seventh degree.
    const scale = mode === "minor" && minorChords === "harmonic" && (degree === 4 || degree === 6) ? harmonic : natural;
    const tones = [0, 2, 4, ...(sevenths ? [6] : [])].map((step) => scale[(degree + step) % 7]);
    const root = rootString(tones[0]);
    if (!isChordRoot(root)) continue;
    // Stack above the root so the root is the bass (identifyChord prefers a bass root).
    const rootPc = pitchClassOf(tones[0]);
    const found = identifyChord(tones.map((t) => 60 + rootPc + ((pitchClassOf(t) - rootPc + 12) % 12)));
    if (!found || found.rootPc !== pitchClassOf(tones[0])) continue;
    const numeral = (LOWER_CASE.has(found.definitionId) ? ROMAN[degree].toLowerCase() : ROMAN[degree]) + (NUMERAL_SUFFIX[found.definitionId] ?? "");
    out.push({ ref: { root, definitionId: found.definitionId, inversion: 0 }, label: numeral });
  }
  return out;
}

// ---- Songs ---------------------------------------------------------------------------------

/** MusicXML `<kind>` values → catalog ids. Unlisted kinds (pedal, Neapolitan, other…) are skipped. */
const MUSICXML_KIND: Record<string, string> = {
  major: "major", minor: "minor", augmented: "augmented", diminished: "diminished",
  dominant: "dominant-7", "major-seventh": "major-7", "minor-seventh": "minor-7",
  "diminished-seventh": "diminished-7", "half-diminished": "half-diminished-7",
  "major-minor": "minor-major-7", "augmented-seventh": "dominant-sharp-5",
  "major-sixth": "sixth", "minor-sixth": "minor-sixth",
  "dominant-ninth": "dominant-9", "major-ninth": "major-9", "minor-ninth": "minor-9",
  "dominant-11th": "dominant-11", "major-11th": "major-11", "minor-11th": "minor-11",
  "dominant-13th": "dominant-13", "major-13th": "major-13", "minor-13th": "minor-13",
  "suspended-second": "sus2", "suspended-fourth": "sus4", power: "power-5",
};

/** Common `<degree>` additions on top of a kind → a more specific catalog id. */
const DEGREE_VARIANTS: Record<string, string> = {
  "major+add9": "add-9", "minor+add9": "minor-add-9", "dominant-7+add9-1": "dominant-flat-9",
  "dominant-7+add9+1": "dominant-sharp-9", "dominant-7+alter5-1": "dominant-flat-5",
  "dominant-7+alter5+1": "dominant-sharp-5", "major-7+add11+1": "major-7-sharp-11",
  "dominant-7+add11+1": "dominant-7-sharp-11", "sus4+add7-1": "dominant-7-sus4",
};

/** A written chord symbol as a catalog ChordRef (slash bass → inversion when the bass is a chord tone). */
export function harmonyToRef(h: Harmony): ChordRef | null {
  let definitionId = MUSICXML_KIND[h.kind];
  if (!definitionId) return null; // includes "none" (N.C.)
  if (h.degrees.length === 1) {
    const d = h.degrees[0];
    const key = `${definitionId}+${d.kind}${d.value}${d.alter > 0 ? "+1" : d.alter < 0 ? "-1" : ""}`;
    definitionId = DEGREE_VARIANTS[key] ?? definitionId;
  } else if (h.degrees.length > 1) {
    return null; // stacked alterations: not in the catalog's exact vocabulary yet
  }
  const root = rootString(scoreName(h.root));
  if (!isChordRoot(root) || !chordDefinition(definitionId)) return null;
  let inversion = 0;
  if (h.bass) {
    const rendered = renderChord({ root, definitionId, inversion: 0 }, 4);
    const bass = scoreName(h.bass);
    const index = rendered?.tones.findIndex((t) => t.letter === bass.letter && t.accidental === bass.alter) ?? -1;
    if (index < 0) return null; // slash bass outside the chord (C/D): not an inversion
    inversion = index;
  }
  return { root, definitionId, inversion };
}

/** Chords detected from simultaneous written notes: ≥3 pitch classes forming an exact catalog chord. */
function chordsFromNotes(score: Score): SetChord[] {
  const out: SetChord[] = [];
  score.measures.forEach((_, mi) => {
    const byTick = new Map<number, { midi: number; name: PitchName }[]>();
    for (const part of score.parts) {
      for (const event of part.measures[mi]?.events ?? []) {
        if (event.kind !== "note" || event.grace || event.cue) continue;
        const list = byTick.get(event.tick) ?? [];
        for (const n of event.notes) {
          if (n.tieStop) continue;
          const name = scoreName(n.pitch);
          list.push({ midi: (n.pitch.octave + 1) * 12 + LETTER_PC[name.letter] + name.alter, name });
        }
        byTick.set(event.tick, list);
      }
    }
    for (const tick of [...byTick.keys()].sort((a, b) => a - b)) {
      const notes = byTick.get(tick)!;
      if (new Set(notes.map((n) => ((n.midi % 12) + 12) % 12)).size < 3) continue;
      const found = identifyChord(notes.map((n) => n.midi));
      if (!found) continue;
      // Keep the score's own spelling of the root.
      const rootNote = notes.find((n) => ((n.midi % 12) + 12) % 12 === found.rootPc);
      if (!rootNote) continue;
      const root = rootString(rootNote.name);
      const rendered = isChordRoot(root) ? renderChord({ root, definitionId: found.definitionId, inversion: 0 }, 4) : null;
      if (!rendered) continue;
      const bassPc = ((Math.min(...notes.map((n) => n.midi)) % 12) + 12) % 12;
      const inversion = Math.max(0, rendered.tones.findIndex((t) => ((t.midi % 12) + 12) % 12 === bassPc));
      out.push({ ref: { root, definitionId: found.definitionId, inversion }, label: `m. ${score.measures[mi].number ?? mi + 1}` });
    }
  });
  return out;
}

export interface SongChords {
  chords: SetChord[];
  /** Where they came from, for the page to say. */
  origin: "symbols" | "notes" | "none";
}

/** The song's chords in order; consecutive repeats collapse into one. */
export function songChords(score: Score): SongChords {
  const symbols: SetChord[] = [];
  score.measures.forEach((m, mi) => {
    for (const part of score.parts) {
      for (const h of part.measures[mi]?.harmonies ?? []) {
        const ref = harmonyToRef(h);
        if (ref) symbols.push({ ref, label: `m. ${m.number ?? mi + 1}` });
      }
    }
  });
  const pick = symbols.length ? symbols : chordsFromNotes(score);
  const collapsed = pick.filter((c, i) => i === 0 || JSON.stringify(c.ref) !== JSON.stringify(pick[i - 1].ref));
  return { chords: collapsed, origin: symbols.length ? "symbols" : collapsed.length ? "notes" : "none" };
}

/** A Library chord practised in every inversion. */
export function chordInversionSet(ref: ChordRef): SetChord[] {
  const rendered = renderChord({ ...ref, inversion: 0 }, 4);
  if (!rendered) return [];
  return rendered.tones.map((_, inversion) => ({ ref: { ...ref, inversion }, label: inversion === 0 ? "root position" : `inversion ${inversion}` }));
}

export const keyLabel = (tonic: PitchName, mode: "major" | "minor") => `${formatName(tonic)} ${mode}`;
