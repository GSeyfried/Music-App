// Notes topic: read a written note, name it, find it on the piano, or write it on the staff.

import { shuffle } from "../../lib/shuffle";
import { richExplanation } from "./blocks";
import { ALL_PITCH_NAMES, LETTERS, diatonicIndex, enharmonic, formatName, formatPitch, letterIndex, midiOf, pitchNameId, samePitch, sameSpelling, type PitchName, type SpelledPitch, pitchClassOf, spellMidi } from "../../music/spelling";
import type { TheoryClef } from "../../settings/registry";
import type { Choice, Explanation, Surface, TopicAdapter } from "./types";

export interface NotesConfig {
  /** Allowed spellings (pitch-name ids such as "F#", "Bb"). */
  names: string[];
  low: number;
  high: number;
  clef: TheoryClef;
  /** Ledger lines allowed above/below the staff the note is drawn on. */
  maxLedger: number;
  /** Piano answers: the exact written octave, or any octave. */
  pianoOctave: "exact" | "any";
  choiceCount: number;
  enharmonic: "contextual" | "strict" | "accept";
}

export interface NoteQ {
  pitch: SpelledPitch;
}

// Staff geometry as diatonic indices (octave * 7 + letter index).
const D = (letter: string, octave: number) => octave * 7 + "CDEFGAB".indexOf(letter);
const STAFF = {
  treble: { bottom: D("E", 4), top: D("F", 5), lines: "E G B D F", spaces: "F A C E", lineMnemonic: "Every Good Boy Does Fine", spaceMnemonic: "F-A-C-E spells FACE" },
  bass: { bottom: D("G", 2), top: D("A", 3), lines: "G B D F A", spaces: "A C E G", lineMnemonic: "Good Boys Do Fine Always", spaceMnemonic: "All Cows Eat Grass" },
} as const;

/** Which staff a note is drawn on (grand staff: middle C and above → treble). */
export function staffFor(p: SpelledPitch, clef: TheoryClef): "treble" | "bass" {
  if (clef === "treble" || clef === "bass") return clef;
  return midiOf(p) >= 60 ? "treble" : "bass";
}

/** Ledger lines needed for `p` on staff `s` (0 inside the staff). */
export function ledgerLines(p: SpelledPitch, s: "treble" | "bass"): number {
  const d = diatonicIndex(p);
  const { bottom, top } = STAFF[s];
  if (d < bottom) return Math.floor((bottom - d) / 2);
  if (d > top) return Math.floor((d - top) / 2);
  return 0;
}

/** Plain-words position: “2nd line”, “space above the staff”, “2 ledger lines below” … */
export function staffPosition(p: SpelledPitch, s: "treble" | "bass"): string {
  const d = diatonicIndex(p);
  const { bottom, top } = STAFF[s];
  const ordinal = ["1st", "2nd", "3rd", "4th", "5th"];
  if (d >= bottom && d <= top) {
    const step = d - bottom;
    return step % 2 === 0 ? `${ordinal[step / 2]} line` : `${ordinal[(step - 1) / 2]} space`;
  }
  const dir = d < bottom ? "below" : "above";
  const dist = d < bottom ? bottom - d : d - top;
  const nth = (n: number) => `${n}${n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th"}`;
  if (dist % 2 === 0) return `${nth(dist / 2)} ledger line ${dir} the staff`;
  if (dist === 1) return `space just ${dir} the staff`;
  return `space ${dir} the ${nth((dist - 1) / 2)} ledger line`;
}

const accidentalWords = (alter: number) => (alter === 1 ? "The sharp (♯) raises it one half step: the very next key to the right." : alter === -1 ? "The flat (♭) lowers it one half step: the very next key to the left." : alter === 2 ? "The double sharp raises it two half steps." : alter === -2 ? "The double flat lowers it two half steps." : "No accidental: it is the white key with that letter.");

function readingLines(p: SpelledPitch, clef: TheoryClef): string[] {
  const s = staffFor(p, clef);
  const info = STAFF[s];
  return [
    `Position: ${staffPosition(p, s)} (${s} clef).`,
    `${s === "treble" ? "Treble" : "Bass"} lines bottom to top: ${info.lines} (“${info.lineMnemonic}”); spaces: ${info.spaces} (“${info.spaceMnemonic}”).`,
    `So the letter is ${p.letter}. ${accidentalWords(p.alter)}`,
    `The number is the octave: C4 is middle C, and each octave number starts on C — so this is ${formatPitch(p)}.`,
    ...whiteKeyCaution(p),
  ];
}

/** E♯, B♯, C♭, F♭ land on white keys, and the octave number follows the letter. */
function whiteKeyCaution(p: SpelledPitch): string[] {
  const key = spellMidi(midiOf(p));
  const white = (p.alter === 1 && (p.letter === "E" || p.letter === "B")) || (p.alter === -1 && (p.letter === "C" || p.letter === "F"));
  if (!white) return [];
  return [`Careful: ${formatName(p)} is a white key — it is played on the ${formatPitch(key)} key${key.octave !== p.octave ? `, because the octave number follows the written letter (${formatPitch(p)} sounds as ${formatPitch(key)})` : ""}.`];
}

/** Lines and spaces from the bottom of the staff to the note (a letter ladder), plus rule and memory aid. */
function noteRich(e: Explanation, p: SpelledPitch, clef: TheoryClef, choice: SpelledPitch | null): Explanation {
  const s = staffFor(p, clef);
  const info = STAFF[s];
  const lo = Math.min(info.bottom, diatonicIndex(p), choice ? diatonicIndex(choice) : Infinity);
  const hi = Math.max(info.top, diatonicIndex(p), choice ? diatonicIndex(choice) : -Infinity);
  const cells: string[] = [];
  const highlight: number[] = [];
  for (let i = lo; i <= hi; i++) {
    const letter = LETTERS[((i % 7) + 7) % 7];
    const octave = Math.floor(i / 7);
    cells.push(`${letter}${octave}`);
    if (i === diatonicIndex(p)) highlight.push(cells.length - 1);
  }
  return richExplanation(e, {
    rule: "The letter comes from the line or space; a ♯ or ♭ only moves to the neighbouring key, never to another line or space.",
    mnemonic: `${s === "treble" ? "Treble" : "Bass"} lines: “${info.lineMnemonic}” (${info.lines}). Spaces: “${info.spaceMnemonic}” (${info.spaces}).`,
    diagrams: [{ kind: "strip", mode: "visual", cells, highlight, caption: `Every line and space, bottom to top — each step is the next letter. ${formatName({ letter: p.letter, alter: 0 })}${p.octave} is highlighted.` }],
    deep: ["Staff positions are letters only. Accidentals change the key you press, not where the note sits — that's why E♯ sits on the E line even though it sounds like F."],
  });
}

/** The choice placed in the octave that sounds nearest the answer (B for C♭5 is B4, not B5). */
function nearestOctave(choice: PitchName, answer: SpelledPitch): SpelledPitch {
  const at = { ...choice, octave: answer.octave };
  return { ...at, octave: at.octave + Math.round((midiOf(answer) - midiOf(at)) / 12) };
}

export function notesAdapter(c: NotesConfig, random = Math.random): TopicAdapter<NoteQ> {
  const allowed = new Set(c.names);
  const lo = Math.min(c.low, c.high);
  const hi = Math.max(c.low, c.high);
  const candidates: SpelledPitch[] = [];
  for (let octave = 0; octave <= 8; octave++) {
    for (const name of ALL_PITCH_NAMES) {
      if (!allowed.has(pitchNameId(name))) continue;
      const p = { ...name, octave };
      const m = midiOf(p);
      if (m < lo || m > hi) continue;
      if (ledgerLines(p, staffFor(p, c.clef)) > c.maxLedger) continue;
      candidates.push(p);
    }
  }
  const named = (p: PitchName) => formatName(p);
  const explainChoice = (choice: SpelledPitch, q: SpelledPitch, spellingKnown: boolean): Explanation => {
    const lines = readingLines(q, c.clef);
    if (enharmonic(choice, q) && !samePitch(choice, q)) lines.unshift(spellingKnown ? `${formatName(choice)} is the same piano key, but the note is written on the ${q.letter} line/space, so its name is ${formatName(q)}.` : `${formatName(choice)} and ${formatName(q)} are the same piano key.`);
    else if (choice.letter !== q.letter) {
      const steps = (letterIndex(choice.letter) - letterIndex(q.letter) + 7) % 7;
      lines.unshift(`${formatName(choice)} would be ${steps <= 3 ? `${steps} step${steps === 1 ? "" : "s"} higher` : `${7 - steps} step${7 - steps === 1 ? "" : "s"} lower`} on the staff (each line or space is one letter).`);
    } else lines.unshift(`Right letter — check the accidental: ${formatName(q)}, not ${formatName(choice)}.`);
    return noteRich({ title: `Reading ${formatPitch(q)}`, lines }, q, c.clef, choice);
  };
  return {
    id: "notes",
    label: "Notes",
    next(previous) {
      if (!candidates.length) return null;
      const pool = previous && candidates.length > 1 ? candidates.filter((p) => !samePitch(p, previous.pitch)) : candidates;
      return { pitch: pool[Math.floor(random() * pool.length) % pool.length] };
    },
    emptyReason() {
      if (!c.names.length) return "Choose at least one note name.";
      return "No allowed note fits the range and ledger-line limit. Widen the range, allow more ledger lines, or add note names.";
    },
    render: (q) => ({ pitches: [q.pitch], midis: [midiOf(q.pitch)], simultaneous: false }),
    title: (q) => formatPitch(q.pitch),
    nameDisplay: (q) => ({ big: formatName(q.pitch), small: `octave ${q.pitch.octave} · ${formatPitch(q.pitch)}` }),
    nameChoices(q, spellingKnown) {
      const p = q.pitch;
      const options: PitchName[] = [];
      const add = (n: PitchName) => !options.some((o) => sameSpelling(o, n)) && options.push(n);
      add(p);
      // Plausible confusions: neighbouring letters, the same letter with another accidental, the enharmonic.
      const li = letterIndex(p.letter);
      for (const step of [1, -1, 2, -2]) add({ letter: LETTERS[(li + step + 7) % 7], alter: p.alter });
      for (const alter of [0, 1, -1]) if (alter !== p.alter) add({ letter: p.letter, alter });
      // Compare pitch classes: C♭ and B are the same key even though C♭5 sits an octave-number above B4.
      // Same-key spellings are distractors only when they'd be graded wrong (spelling shown, not "accept").
      const offerSameKey = spellingKnown && c.enharmonic !== "accept";
      if (offerSameKey) for (const n of ALL_PITCH_NAMES) if (!sameSpelling(n, p) && pitchClassOf(n) === pitchClassOf(p)) add(n);
      const answer = options[0];
      const rest = options.slice(1).filter((n) => (allowed.has(pitchNameId(n)) || n.alter === 0) && (offerSameKey || pitchClassOf(n) !== pitchClassOf(p)));
      const picked = shuffle(rest, random).slice(0, Math.max(1, c.choiceCount - 1));
      // Each choice sits in the octave nearest the answer (B for C♭5 is B4), so diagrams and audio are right.
      return shuffle([answer, ...picked], random).map((n) => ({ value: { pitch: sameSpelling(n, p) ? p : nearestOctave(n, p) }, label: named(n) }) as Choice<NoteQ>);
    },
    gradeName(choice, q, spellingKnown) {
      if (sameSpelling(choice.pitch, q.pitch)) return { correct: true, text: `Yes — ${formatName(q.pitch)}.` };
      const sameKey = pitchClassOf(choice.pitch) === pitchClassOf(q.pitch);
      if (sameKey && (!spellingKnown || c.enharmonic === "accept")) return { correct: true, text: `Same key — written ${formatName(q.pitch)}.` };
      return { correct: false, text: `Not ${formatName(choice.pitch)}.`, explain: explainChoice(nearestOctave(choice.pitch, q.pitch), q.pitch, spellingKnown) };
    },
    staffChoices(q, spellingKnown = true) {
      const p = q.pitch;
      const offerSameKey = spellingKnown && c.enharmonic !== "accept";
      const out: NoteQ[] = [q];
      const near = [1, -1, 2, -2].map((step) => {
        const li = letterIndex(p.letter) + step;
        return { letter: LETTERS[(li + 7) % 7], alter: p.alter, octave: p.octave + Math.floor(li / 7) } as SpelledPitch;
      });
      for (const n of [...near, { ...p, alter: p.alter === 0 ? 1 : 0 }, { ...p, alter: p.alter === 0 ? -1 : 0 }]) {
        if (out.length >= Math.min(4, c.choiceCount) || out.some((o) => samePitch(o.pitch, n))) continue;
        if (!offerSameKey && midiOf(n) === midiOf(p)) continue;
        out.push({ pitch: n });
      }
      return shuffle(out, random);
    },
    gradeStaff(choice, q, spellingKnown) {
      if (samePitch(choice.pitch, q.pitch)) return { correct: true, text: "That's the one." };
      if (enharmonic(choice.pitch, q.pitch) && (!spellingKnown || c.enharmonic === "accept")) return { correct: true, text: `Same key — written ${formatPitch(q.pitch)}.` };
      return { correct: false, text: `That staff shows ${formatPitch(choice.pitch)}.`, explain: explainChoice(choice.pitch, q.pitch, spellingKnown) };
    },
    keyAnswer: () => ({ kind: "set" }),
    gradeKeys(keys, q, prompt: Surface) {
      const key = keys[keys.length - 1];
      const target = midiOf(q.pitch);
      const anyOctave = c.pianoOctave === "any" || prompt === "sound";
      const ok = anyOctave ? ((key - target) % 12 + 12) % 12 === 0 : key === target;
      if (ok) return { correct: true, text: "Right key." };
      const sameClass = ((key - target) % 12 + 12) % 12 === 0;
      return {
        correct: false,
        text: sameClass ? "Right note, wrong octave." : "Not that key.",
        explain: {
          title: `Finding ${formatPitch(q.pitch)} on the piano`,
          lines: [
            sameClass ? `Octaves count up from C: C4 is middle C, so ${formatPitch(q.pitch)} is ${key < target ? "higher" : "lower"} than the key you pressed.` : `${q.pitch.letter} is the white key ${{ C: "just left of the two black keys", D: "between the two black keys", E: "just right of the two black keys", F: "just left of the three black keys", G: "between the 1st and 2nd of the three black keys", A: "between the 2nd and 3rd of the three black keys", B: "just right of the three black keys" }[q.pitch.letter]}.`,
            accidentalWords(q.pitch.alter),
          ],
        },
      };
    },
    explain: (q) => noteRich({ title: `Reading ${formatPitch(q.pitch)}`, lines: readingLines(q.pitch, c.clef) }, q.pitch, c.clef, null),
    key: (q) => formatPitch(q.pitch),
  };
}

/** Difficulty presets for the Notes pools. */
export const NOTE_LEVELS: { id: string; label: string; names: string[]; maxLedger: number }[] = [
  { id: "beginner", label: "Beginner", names: ["C", "D", "E", "F", "G", "A", "B"], maxLedger: 1 },
  { id: "intermediate", label: "Intermediate", names: ["C", "C#", "Db", "D", "D#", "Eb", "E", "F", "F#", "Gb", "G", "G#", "Ab", "A", "A#", "Bb", "B"], maxLedger: 2 },
  { id: "advanced", label: "Advanced", names: ALL_PITCH_NAMES.map(pitchNameId), maxLedger: 4 },
];
