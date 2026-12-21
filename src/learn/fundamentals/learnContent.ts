// The collapsible Learn panel: what the concept is, how it is built, what to
// practise, and an example taken from the generated exercise in the selected key.

import type { LearnSong } from "../song";
import { chordSpelling, keyName, parseNumeral, scaleSummary, type Key } from "./theory";
import type { FundamentalsConfig, FundamentalsDefinition, FundamentalsLearnContent } from "./types";

/** Tension notes of the key's dominant seventh and where they resolve. */
export function tensionText(key: Key): string {
  const v7 = parseNumeral("V7", key);
  const i = parseNumeral(key.mode === "minor" ? "i" : "I", key);
  const [root, third, , seventh] = chordSpelling(v7.ref).split("–");
  const [tonic, tonicThird] = chordSpelling(i.ref).split("–");
  return `In ${keyName(key)}, ${v7.symbol} (${root}–${third}–…–${seventh}) pulls home: ${third} is the leading tone and rises a half step to ${tonic}; ${seventh}, the chord's 7th, falls a step to ${tonicThird}. ${third} and ${seventh} form the tritone whose resolution gives the cadence its pull.`;
}

const CONSTRUCTION: Record<string, (key: Key) => string> = {
  interval: () => "Count half steps from the lower note: 1 = minor 2nd, 2 = major 2nd, 3 = minor 3rd, 4 = major 3rd, 5 = perfect 4th, 6 = tritone, 7 = perfect 5th … 12 = octave. The letter distance names the number; the half steps name the quality.",
  scale: (key) => `A scale is a fixed pattern of whole and half steps from the tonic. ${scaleSummary(key)}.`,
  chords: () => "Stack thirds by half steps: major = 4 + 3, minor = 3 + 4, diminished = 3 + 3, augmented = 4 + 4. A seventh chord adds one more third; a ninth chord one more again.",
  arpeggio: () => "Play the chord's tones one at a time by chord degree (1, 3, 5, 7, 9; 8 is the root an octave up). The order of the degrees and the rhythm are independent.",
  progression: () => "Each Roman numeral is a chord built on that scale degree: upper case major, lower case minor, ° diminished. A figure (6, 64, 65, 43, 42) names the inversion; V/x is the dominant of chord x.",
  diatonic: (key) => `Stack every other note of the scale on each degree. In ${keyName(key)} that gives the key's own family of chords; their qualities come from the scale, not from a rule.`,
  melody: () => "A phrase moves mostly by step, leaps for interest, repeats and varies a motif, and comes home to the tonic at the end.",
  dyad: () => "Two notes at once. Diatonic thirds and sixths alternate between major and minor as they move through the key; fourths and fifths are mostly perfect.",
  independence: () => "One hand keeps a pattern (bass, chord or figure) while the other plays a line. Learn each hand alone, then put them together slowly.",
  rhythm: () => "Count the subdivisions out loud. Rests and ties keep their full value; syncopation puts a note between the beats and holds it over the next one.",
  tendency: (key) => tensionText(key),
  creative: () => "The accompaniment loops; the right-hand line is a suggestion. Target chord tones on strong beats and use scale or chromatic notes to move between them. Unexpected notes are not marked wrong.",
};

const PRACTICE: Record<string, string> = {
  learn: "Play slowly with Wait for me and say each name as you play it.",
  drill: "Repeat until it is even and relaxed, then raise the tempo a little.",
  test: "Turn off note names and play it from the chord name, numeral or interval alone.",
  integrate: "Play it in time with the accompaniment, then try it in another key.",
};

export function learnContent(def: FundamentalsDefinition, config: FundamentalsConfig, key: Key, song: LearnSong): FundamentalsLearnContent {
  const labels = (song.chords ?? []).map((c) => (c.numeral && c.numeral !== c.name ? `${c.name} (${c.numeral})` : c.name));
  const unique = labels.filter((l, i) => labels.indexOf(l) === i).slice(0, 8);
  const notes = song.notes.slice(0, 8).map((n) => n.label).filter(Boolean);
  const example = unique.length ? `In ${keyName(key)}: ${unique.join(" | ")}` : `In ${keyName(key)}: ${notes.join(" ")}`;
  const kind = def.spec.kind;
  const tension = kind === "tendency" || def.module === 17 || def.module === 18 || def.module === 13 ? tensionText(key) : undefined;
  return {
    concept: def.theory,
    construction: CONSTRUCTION[kind]?.(key) ?? "",
    practice: `${def.objective} ${PRACTICE[def.stage]}${config.hands === "both" || def.twoHand ? " Practise each hand alone first; the other part can be played for you." : ""}`,
    example,
    ...(tension ? { tension } : {}),
  };
}
