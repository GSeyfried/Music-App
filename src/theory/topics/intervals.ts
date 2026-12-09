// Intervals topic: two written notes — name the interval, play it, or write it.

import { richExplanation } from "./blocks";
import { ALL_PITCH_NAMES, diatonicIndex, formatName, formatPitch, intervalAbove, intervalName, intervalSemitones, midiOf, pitchNameId, spelledInterval, type SpelledPitch, spellMidi } from "../../music/spelling";
import type { TheoryClef } from "../../settings/registry";
import type { Choice, Explanation, Graded, Surface, TopicAdapter } from "./types";

export type IntervalDirection = "up" | "down" | "together";

/** Every interval the topic can ask, in size order. */
export const INTERVAL_SET = ["P1", "m2", "M2", "A2", "m3", "M3", "d4", "P4", "A4", "d5", "P5", "A5", "m6", "M6", "d7", "m7", "M7", "P8"] as const;

export interface IntervalsConfig {
  intervals: string[];
  directions: IntervalDirection[];
  /** Allowed spellings of the lower note. */
  roots: string[];
  low: number;
  high: number;
  clef: TheoryClef;
  doubleAccidentals: boolean;
  choiceCount: number;
  enharmonic: "contextual" | "strict" | "accept";
}

export interface IntervalQ {
  low: SpelledPitch;
  high: SpelledPitch;
  short: string;
  direction: IntervalDirection;
}

/** "a" or "an" before a word (an augmented, an octave, an 8th). */
export const article = (word: string) => (/^(a|e|i|o|u|8|11|18)/i.test(word) ? "an" : "a");
const withArticle = (word: string) => `${article(word)} ${word}`;

const dirWord = (d: IntervalDirection) => (d === "up" ? "up" : d === "down" ? "down" : "together");

function construction(q: IntervalQ): string[] {
  const info = spelledInterval(q.low, q.high)!;
  const letters: string[] = [];
  for (let i = diatonicIndex(q.low); i <= diatonicIndex(q.high); i++) letters.push("CDEFGAB"[((i % 7) + 7) % 7]);
  const perfect = [1, 4, 5, 8].includes(info.number);
  return [
    ...(q.direction !== "up" ? [`Name an interval the same way in either direction: count from the lower note (${formatName(q.low)}) up to the higher one (${formatName(q.high)}).`] : []),
    `Count letter names from the lower note, counting both ends: ${letters.join("–")} = ${info.number} letter${info.number === 1 ? "" : "s"} → ${withArticle(info.number === 8 ? "octave" : info.number === 1 ? "unison" : `${info.number}${info.number === 2 ? "nd" : info.number === 3 ? "rd" : "th"}`)}.`,
    `Then count half steps: ${formatName(q.low)} to ${formatName(q.high)} is ${info.semitones}.`,
    perfect
      ? `Unisons, 4ths, 5ths and octaves are perfect at ${({ 1: 0, 4: 5, 5: 7, 8: 12 } as Record<number, number>)[info.number]} half steps; one more is augmented, one fewer diminished.`
      : `${info.number === 2 ? "2nds" : info.number === 3 ? "3rds" : info.number === 6 ? "6ths" : "7ths"} are major at ${({ 2: 2, 3: 4, 6: 9, 7: 11 } as Record<number, number>)[info.number]} half steps and minor at one fewer; one more than major is augmented, one fewer than minor diminished.`,
    `So it is ${withArticle(info.name.toLowerCase())}.`,
  ];
}

/** Letters from the low note to the high note, with the half steps between neighbouring letters. */
function intervalRich(e: Explanation, q: IntervalQ): Explanation {
  const info = spelledInterval(q.low, q.high);
  const cells: string[] = [];
  const gaps: string[] = [];
  let prev: number | null = null;
  for (let i = diatonicIndex(q.low); i <= diatonicIndex(q.high); i++) {
    const letter = "CDEFGAB"[((i % 7) + 7) % 7] as SpelledPitch["letter"];
    const pitch: SpelledPitch = i === diatonicIndex(q.low) ? q.low : i === diatonicIndex(q.high) ? q.high : { letter, alter: 0, octave: Math.floor(i / 7) };
    if (prev !== null) gaps.push(`${midiOf(pitch) - prev}`);
    prev = midiOf(pitch);
    cells.push(formatName(pitch));
  }
  return richExplanation(e, {
    rule: "Letters give the number (count both ends); half steps give the quality.",
    diagrams: [{ kind: "strip", mode: "visual", cells, gaps, highlight: [0, cells.length - 1], caption: `${cells.length} letters → ${info ? info.name.toLowerCase() : "?"}; ${info?.semitones ?? "?"} half steps in total (numbers between letters).` }],
    deep: [
      "Why letters first? The same keys can be two intervals (F–B is an augmented 4th, F–C♭ a diminished 5th). The letters say which one is written, and that matters for reading keys and chords.",
      "An interval and its inversion add up to 9 (4th ↔ 5th, 3rd ↔ 6th); major ↔ minor and augmented ↔ diminished swap.",
    ],
  });
}

const capital = (t: string) => t[0].toUpperCase() + t.slice(1);
const noteName = (midi: number) => formatPitch(spellMidi(midi));

export function intervalsAdapter(c: IntervalsConfig, random = Math.random): TopicAdapter<IntervalQ> {
  const maxAlter = c.doubleAccidentals ? 2 : 1;
  const roots = ALL_PITCH_NAMES.filter((n) => c.roots.includes(pitchNameId(n)));
  const lo = Math.min(c.low, c.high);
  const hi = Math.max(c.low, c.high);
  const build = (low: SpelledPitch, short: string, direction: IntervalDirection): IntervalQ | null => {
    const high = intervalAbove(low, short);
    if (!high || Math.abs(high.alter) > maxAlter || midiOf(high) > hi) return null;
    return { low, high, short, direction };
  };
  const all: IntervalQ[] = [];
  for (const r of roots) for (let octave = 1; octave <= 7; octave++) {
    const low = { ...r, octave };
    if (midiOf(low) < lo || midiOf(low) > hi) continue;
    for (const short of c.intervals) for (const direction of c.directions) {
      const q = build(low, short, direction);
      if (q) all.push(q);
    }
  }
  const key = (q: IntervalQ) => `${formatPitch(q.low)}:${q.short}:${q.direction}`;
  const ordered = (q: IntervalQ) => (q.direction === "down" ? [q.high, q.low] : [q.low, q.high]);
  const label = (q: IntervalQ) => intervalName(q.short);
  const explainWrong = (chosen: string, q: IntervalQ, spellingKnown: boolean): Explanation => {
    const lines = construction(q);
    const sameKeys = intervalSemitones(chosen) === intervalSemitones(q.short);
    if (sameKeys) lines.unshift(spellingKnown ? `${capital(withArticle(intervalName(chosen).toLowerCase()))} has the same number of half steps, but the letters ${formatName(q.low)}–${formatName(q.high)} make it ${withArticle(intervalName(q.short).toLowerCase())}.` : `Same keys on the piano — the letter names decide which one is written.`);
    else {
      const other = intervalAbove(q.low, chosen);
      if (other) {
        const same = formatName(other) === formatName(q.high);
        lines.unshift(`${capital(withArticle(intervalName(chosen).toLowerCase()))} above ${formatPitch(q.low)} would be ${formatPitch(other)}${same ? `; this is ${formatPitch(q.low)}–${formatPitch(q.high)}` : ""}.`);
      }
    }
    return intervalRich({ title: `Naming ${formatName(q.low)}–${formatName(q.high)}`, lines }, q);
  };
  return {
    id: "intervals",
    label: "Intervals",
    next(previous) {
      if (!all.length) return null;
      const pool = previous && all.length > 1 ? all.filter((q) => key(q) !== key(previous)) : all;
      return pool[Math.floor(random() * pool.length) % pool.length];
    },
    emptyReason() {
      if (!c.intervals.length) return "Choose at least one interval.";
      if (!c.directions.length) return "Choose up, down or together.";
      if (!roots.length) return "Choose at least one starting note.";
      return "No interval fits the range with these starting notes. Widen the range or allow double sharps and flats.";
    },
    render: (q) => {
      const pitches = ordered(q);
      return { pitches, midis: pitches.map(midiOf), simultaneous: q.direction === "together" };
    },
    title: (q) => `${label(q)} ${dirWord(q.direction)} · ${formatPitch(ordered(q)[0])}–${formatPitch(ordered(q)[1])}`,
    nameDisplay: (q) => ({ big: label(q), small: q.direction === "down" ? `down from ${formatPitch(q.high)}` : `${q.direction === "together" ? "together, " : "up "}from ${formatPitch(q.low)}` }),
    nameChoices(q, spellingKnown) {
      const semis = intervalSemitones(q.short)!;
      const number = Number(q.short.slice(-1));
      const candidates = INTERVAL_SET.filter((s) => s !== q.short).map((s) => {
        const n = Number(s.slice(-1));
        const ss = intervalSemitones(s)!;
        // Closest confusions first: same number other quality, same keys other name, neighbours.
        const sameKeys = ss === semis;
        const score = (n === number ? 0 : 2) + Math.abs(ss - semis) + (sameKeys ? (spellingKnown ? -1 : 99) : 0) + (c.intervals.includes(s) ? 0 : 1.5);
        return { s, score };
      });
      candidates.sort((a, b) => a.score - b.score || random() - 0.5);
      const picked = candidates.slice(0, Math.max(1, c.choiceCount - 1)).map((x) => x.s);
      return [q.short, ...picked].sort(() => random() - 0.5).map((s) => ({ value: { ...q, short: s }, label: intervalName(s) }) as Choice<IntervalQ>);
    },
    gradeName(choice, q, spellingKnown): Graded {
      if (choice.short === q.short) return { correct: true, text: `Yes — ${label(q).toLowerCase()}.` };
      if (intervalSemitones(choice.short) === intervalSemitones(q.short) && (!spellingKnown || c.enharmonic === "accept")) return { correct: true, text: `Same sound — written as ${withArticle(label(q).toLowerCase())}.` };
      return { correct: false, text: `Not ${withArticle(intervalName(choice.short).toLowerCase())}.`, explain: explainWrong(choice.short, q, spellingKnown) };
    },
    staffChoices(q) {
      const out: IntervalQ[] = [q];
      for (const s of this.nameChoices(q, true).map((ch) => ch.value.short)) {
        if (out.length >= Math.min(4, c.choiceCount)) break;
        const alt = build(q.low, s, q.direction);
        if (alt && !out.some((o) => o.short === alt.short)) out.push(alt);
      }
      return out.sort(() => random() - 0.5);
    },
    gradeStaff(choice, q, spellingKnown) {
      return this.gradeName(choice, q, spellingKnown);
    },
    keyAnswer: (q) => (q.direction === "together" ? { kind: "set" } : { kind: "sequence" }),
    gradeKeys(keys, q, prompt: Surface): Graded {
      const target = ordered(q).map(midiOf);
      const played = q.direction === "together" ? [...keys].sort((a, b) => a - b) : keys;
      const want = q.direction === "together" ? [...target].sort((a, b) => a - b) : target;
      const exact = played.length === 2 && played.every((m, i) => m === want[i]);
      const span = played.length === 2 ? Math.abs(played[1] - played[0]) : -1;
      const startOk = played.length === 2 && played[0] === want[0];
      if (exact || (prompt !== "staff" && startOk && span === Math.abs(want[1] - want[0]))) return { correct: true, text: "Right keys." };
      const lines = construction(q);
      if (played.length === 2) {
        const wentUp = played[1] > played[0];
        const wantUp = want[1] > want[0];
        if (q.direction !== "together" && span === Math.abs(want[1] - want[0]) && wentUp !== wantUp)
          lines.unshift(`Right size, wrong direction: you went ${wentUp ? "up" : "down"} from ${noteName(played[0])}; this interval goes ${wantUp ? "up" : "down"} from ${formatPitch(ordered(q)[0])} to ${formatPitch(ordered(q)[1])}.`);
        else lines.unshift(`You played ${span} half step${span === 1 ? "" : "s"}; ${withArticle(label(q).toLowerCase())} is ${intervalSemitones(q.short)}.`);
      }
      return { correct: false, text: startOk ? "Right first note — check the second." : "Start on the written first note.", explain: intervalRich({ title: `Playing ${withArticle(label(q).toLowerCase())}`, lines }, q) };
    },
    explain: (q) => intervalRich({ title: `Naming ${formatName(q.low)}–${formatName(q.high)}`, lines: construction(q) }, q),
    key,
  };
}

export const INTERVAL_LEVELS: { id: string; label: string; intervals: string[]; directions: IntervalDirection[]; roots: string[] }[] = [
  { id: "beginner", label: "Beginner", intervals: ["M2", "M3", "P4", "P5", "P8"], directions: ["up"], roots: ["C", "D", "E", "F", "G", "A", "B"] },
  { id: "intermediate", label: "Intermediate", intervals: ["m2", "M2", "m3", "M3", "P4", "A4", "P5", "m6", "M6", "m7", "M7", "P8"], directions: ["up", "down"], roots: ["C", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] },
  { id: "advanced", label: "Advanced", intervals: [...INTERVAL_SET], directions: ["up", "down", "together"], roots: ALL_PITCH_NAMES.map(pitchNameId) },
];
