// "Tell me about this chord": everything the theory library knows about the
// chord sounding at the playhead, for the full-screen header's chord panel.
// Built from the notes themselves (identifyChord), so it works for generated
// exercises and Library songs alike.

import { chordDefinition } from "../library/chords";
import { spellMidi } from "../music/spelling";
import { identifyChord } from "../theory/chordCurriculum";
import { chordRoot, render, stackedIntervals, symbolOf } from "./fundamentals/theory";

export interface ChordInfoLine {
  label: string;
  symbol: string;
  notes: string;
}

export interface ChordInfo {
  symbol: string;
  quality: string;
  notes: string;
  intervals: string;
  /** Where its lowest note puts it: root position / 1st / 2nd / 3rd inversion. */
  position: string;
  /** Tonic / subdominant / dominant family in the key, when the numeral says. */
  role: string | null;
  variants: ChordInfoLine[];
  related: ChordInfoLine[];
}

const strip = (label: string) => label.replace(/-?\d+$/, "");

function line(label: string, rootPc: number, definitionId: string, fifths: number): ChordInfoLine | null {
  try {
    const root = chordRoot(spellMidi(60 + rootPc, { keyFifths: fifths }), fifths < 0);
    const ref = { root, definitionId, inversion: 0 };
    const r = render(ref);
    return { label, symbol: symbolOf(ref), notes: r.tones.map((t) => strip(t.label)).join(" ") };
  } catch {
    return null;
  }
}

/** The family a numeral belongs to (I iii vi tonic; ii IV subdominant; V vii° dominant). */
export function numeralRole(numeral: string | undefined): { role: "tonic" | "subdominant" | "dominant"; label: string } | null {
  const m = numeral ? /^[♭♯b#]?(vii|vi|v|iv|iii|ii|i)/i.exec(numeral.trim()) : null;
  if (!m || /\//.test(numeral!)) return null;
  const deg = ["i", "ii", "iii", "iv", "v", "vi", "vii"].indexOf(m[1].toLowerCase());
  if ([0, 2, 5].includes(deg)) return { role: "tonic", label: "Tonic family: home, at rest" };
  if ([1, 3].includes(deg)) return { role: "subdominant", label: "Subdominant family: moving away" };
  return { role: "dominant", label: "Dominant family: tension that wants to go home" };
}

export function chordInfo(midis: number[], keyFifths = 0, numeral?: string): ChordInfo | null {
  const id = identifyChord(midis);
  if (!id) return null;
  const def = chordDefinition(id.definitionId);
  const self = line("This chord", id.rootPc, id.definitionId, keyFifths);
  if (!def || !self) return null;
  const bass = ((Math.min(...midis) % 12) + 12) % 12;
  const steps = def.semitoneIntervals.map((s) => (id.rootPc + s) % 12);
  const inv = steps.indexOf(bass);
  const position = inv <= 0 ? "Root position (root in the bass)" : `${["", "1st", "2nd", "3rd"][inv] ?? `${inv}th`} inversion (${["", "third", "fifth", "seventh"][inv] ?? "upper note"} in the bass)`;
  const minorish = /minor|diminished|half/.test(id.definitionId);
  const variantIds: [string, string][] = [
    ["Major", "major"],
    ["Minor", "minor"],
    ["Dominant 7th", "dominant-7"],
    [minorish ? "Minor 7th" : "Major 7th", minorish ? "minor-7" : "major-7"],
    ["Sus4", "sus4"],
    ["Diminished", "diminished"],
  ];
  const variants = variantIds
    .filter(([, v]) => v !== id.definitionId)
    .map(([label, v]) => line(label, id.rootPc, v, keyFifths))
    .filter((x): x is ChordInfoLine => !!x);
  const related = [
    line("A fifth up (its V: leads back to it)", (id.rootPc + 7) % 12, "major", keyFifths),
    line(minorish ? "A fifth down (its iv)" : "A fifth down (its IV)", (id.rootPc + 5) % 12, minorish ? "minor" : "major", keyFifths),
    minorish ? line("Relative major", (id.rootPc + 3) % 12, "major", keyFifths) : line("Relative minor", (id.rootPc + 9) % 12, "minor", keyFifths),
    minorish ? line("Parallel major", id.rootPc, "major", keyFifths) : line("Parallel minor", id.rootPc, "minor", keyFifths),
  ].filter((x): x is ChordInfoLine => !!x);
  return {
    symbol: self.symbol,
    quality: def.name ?? id.definitionId,
    notes: self.notes,
    intervals: stackedIntervals(id.definitionId),
    position,
    role: numeralRole(numeral)?.label ?? null,
    variants,
    related,
  };
}
