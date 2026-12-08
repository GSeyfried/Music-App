// Chord arpeggios as Sing it back references (Theory → voice tie-in). The arpeggio goes
// up through the chord and back down, moved by whole octaves to fit the saved voice range.

import type { RenderedChord } from "../library/chords";
import { getAppSetting } from "../settings/appSettings";
import { notesTake, scaleDefaults } from "./scales";
import type { Reference } from "./types";
import type { MidiRange } from "./voiceRange";

/** Root-position chord tones up to the octave and back, centred in `range` when possible. */
export function arpeggioNotes(chord: RenderedChord, range: MidiRange | null): number[] {
  const tones = [...chord.definition.semitoneIntervals].map((s) => s % 12).sort((a, b) => a - b);
  const rootMidi = chord.midis[0] - (chord.definition.semitoneIntervals[chord.ref.inversion] % 12);
  let base = rootMidi;
  // Whole octaves only, so the arpeggio's middle sits nearest the middle of the voice range.
  if (range) base += 12 * Math.round(((range.low + range.high) / 2 - 6 - base) / 12);
  const up = [...tones.map((t) => base + t), base + 12];
  return [...up, ...up.slice(0, -1).reverse()];
}

export function arpeggioReference(chord: RenderedChord, range: MidiRange | null, now: number = Date.now()): Reference {
  const d = scaleDefaults();
  const midis = arpeggioNotes(chord, range);
  const rand = Math.floor(Math.random() * 0xffffff).toString(16);
  return {
    id: `arpeggio-${now.toString(36)}-${rand}`,
    name: `${chord.symbol.split("/")[0]} arpeggio`,
    createdAtMs: now,
    take: notesTake(midis, { ...d, beatsPerBar: 4, beatUnit: 4, bpm: getAppSetting("practice.scale.defaultBpm") }),
    attempts: [],
    nextAttemptNumber: 1,
  };
}
