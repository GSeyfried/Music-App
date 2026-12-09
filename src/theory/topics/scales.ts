// Scales topic: a written scale — name it (tonic + type), play it note by note, or write it.

import { shuffle } from "../../lib/shuffle";
import { richExplanation } from "./blocks";
import { SCALE_INTERVALS, SCALE_LABELS, descendingIntervals } from "../../practice/scales";
import type { ScaleKind } from "../../practice/types";
import { ALL_PITCH_NAMES, formatName, midiOf, pitchClassOf, pitchNameId, sameSpelling, spellScale, type SpelledPitch } from "../../music/spelling";
import type { TheoryClef } from "../../settings/registry";
import type { Choice, Explanation, Graded, Surface, TopicAdapter } from "./types";

export type ScaleDirectionChoice = "up" | "down" | "upDown";

export interface ScalesConfig {
  kinds: ScaleKind[];
  tonics: string[];
  /** Most accidentals (sharps or flats) a generated scale may contain. */
  maxAccidentals: number;
  direction: ScaleDirectionChoice;
  clef: TheoryClef;
  choiceCount: number;
  enharmonic: "contextual" | "strict" | "accept";
}

export interface ScaleQ {
  tonic: SpelledPitch;
  kind: ScaleKind;
  direction: ScaleDirectionChoice;
}

/** Gap sizes between neighbouring scale notes: H = half step, W = whole step, 1½ = three half steps, 2W = four. */
export function stepGaps(kind: ScaleKind): string[] {
  const steps = [...SCALE_INTERVALS[kind], 12];
  return steps.slice(1).map((s, i) => ({ 1: "H", 2: "W", 3: "1½", 4: "2W" } as Record<number, string>)[s - steps[i]] ?? "?");
}
const stepPattern = (kind: ScaleKind) => stepGaps(kind).join(" ");

/** Why a 1½ gap is there: an augmented 2nd (next letter) or a skipped letter (a minor 3rd). */
function wideGapNote(kind: ScaleKind): string | null {
  if (!stepGaps(kind).includes("1½")) return null;
  return kind === "harmonicMinor"
    ? "The 1½ gap between degrees 6 and 7 is an augmented 2nd (neighbouring letters three half steps apart, e.g. F–G♯) — it comes from raising the 7th."
    : "A 1½ gap here skips a letter: it's a minor 3rd, which is why this scale has fewer than seven notes.";
}

export function scaleNotesSpelled(q: ScaleQ): SpelledPitch[] {
  const up = spellScale(q.tonic, q.kind, SCALE_INTERVALS[q.kind]);
  const full = [...up, { ...up[0], octave: up[0].octave + 1 }];
  // Melodic minor may come down as natural minor (practice.scale.melodicDescent).
  const downSteps = descendingIntervals(q.kind);
  const downNotes = downSteps === SCALE_INTERVALS[q.kind] ? full : [...spellScale(q.tonic, q.kind, downSteps), full[full.length - 1]];
  if (q.direction === "down") return [...downNotes].reverse();
  if (q.direction === "upDown") return [...full, ...downNotes.slice(0, -1).reverse()];
  return full;
}

const accidentalCount = (notes: SpelledPitch[]) => notes.filter((p) => p.alter !== 0).length;
const scaleName = (q: { tonic: SpelledPitch; kind: ScaleKind }) => `${formatName(q.tonic)} ${SCALE_LABELS[q.kind].toLowerCase()}`;

function construction(q: ScaleQ): string[] {
  const notes = spellScale(q.tonic, q.kind, SCALE_INTERVALS[q.kind]);
  const accidentals = notes.filter((p) => p.alter !== 0).map(formatName);
  return [
    `The first and last note is the tonic: ${formatName(q.tonic)}.`,
    `${SCALE_LABELS[q.kind]} step pattern: ${stepPattern(q.kind)} (W = whole step, H = half step).`,
    q.kind === "chromatic"
      ? "Chromatic scales use every half step."
      : q.kind === "blues"
        ? `${notes.length} notes: degrees 1 ♭3 4 ♭5 5 ♭7 — ${notes.map(formatName).join(" ")}. The ♭5 is the added “blue note”, so one letter appears twice.`
        : notes.length < 7
          ? `${notes.length} notes (it skips letters): ${notes.map(formatName).join(" ")}.`
          : `One letter per degree: ${notes.map(formatName).join(" ")}.`,
    accidentals.length ? `Accidentals: ${accidentals.join(", ")}.` : "No sharps or flats.",
    ...(wideGapNote(q.kind) ? [wideGapNote(q.kind)!] : []),
    ...(q.kind === "melodicMinor" && q.direction !== "up"
      ? [descendingIntervals("melodicMinor") === SCALE_INTERVALS.naturalMinor ? "Going down, melodic minor returns to the natural minor (the 6th and 7th are lowered again) — the classical form." : "This is the jazz form: melodic minor is the same going up and down."]
      : []),
  ];
}

/** How the chosen scale differs from the answer, degree by degree. */
function difference(choice: ScaleQ, q: ScaleQ): string | null {
  if (!sameSpelling(choice.tonic, q.tonic)) {
    const sameNotes = choice.kind !== "chromatic" && q.kind !== "chromatic" &&
      [...spellScale(choice.tonic, choice.kind, SCALE_INTERVALS[choice.kind])].map(pitchClassOf).sort().join() === [...spellScale(q.tonic, q.kind, SCALE_INTERVALS[q.kind])].map(pitchClassOf).sort().join();
    return sameNotes
      ? `${scaleName(choice)} uses the same notes, but starts on ${formatName(choice.tonic)}. The tonic is where the scale begins and ends — here ${formatName(q.tonic)}.`
      : `${scaleName(choice)} starts on ${formatName(choice.tonic)}; this scale begins and ends on ${formatName(q.tonic)}.`;
  }
  const a = SCALE_INTERVALS[q.kind];
  const b = SCALE_INTERVALS[choice.kind];
  if (a.length !== b.length) return `${SCALE_LABELS[choice.kind]} has ${b.length} notes per octave; this scale has ${a.length}.`;
  const answerNotes = spellScale(q.tonic, q.kind, a);
  const chosenNotes = spellScale(choice.tonic, choice.kind, b);
  const diffs = answerNotes.map((n, i) => (n.alter !== chosenNotes[i].alter ? `degree ${i + 1} is ${formatName(n)} here, ${formatName(chosenNotes[i])} in ${SCALE_LABELS[choice.kind].toLowerCase()}` : null)).filter(Boolean);
  return diffs.length ? `Compare the degrees: ${diffs.join("; ")}.` : null;
}

/** The scale as a strip of notes with its W/H gaps; `differ` highlights degrees that differ from the learner's choice. */
function scaleRich(e: Explanation, q: ScaleQ, differ: number[]): Explanation {
  const notes = spellScale(q.tonic, q.kind, SCALE_INTERVALS[q.kind]);
  const cells = [...notes, notes[0]].map(formatName);
  return richExplanation(e, {
    rule: `${SCALE_LABELS[q.kind]}: ${stepPattern(q.kind)}. Start on the tonic and follow the pattern; for 7-note scales use each letter once.`,
    diagrams: [{ kind: "strip", mode: "visual", cells, gaps: stepGaps(q.kind), highlight: differ.length ? differ : [0, cells.length - 1], caption: differ.length ? `Highlighted: the degree${differ.length > 1 ? "s" : ""} that make${differ.length > 1 ? "" : "s"} this scale different from your choice.` : "Tonic to tonic, with the step between each pair (H = half, W = whole, 1½ = three half steps)." }],
    deep: [`Every ${SCALE_LABELS[q.kind].toLowerCase()} scale has the same step pattern, whatever its tonic — that's why the accidentals change from key to key while the pattern stays fixed.`],
  });
}

export function scalesAdapter(c: ScalesConfig, random = Math.random): TopicAdapter<ScaleQ> {
  const octave = c.clef === "bass" ? 3 : 4;
  const all: ScaleQ[] = [];
  for (const name of ALL_PITCH_NAMES) {
    if (!c.tonics.includes(pitchNameId(name))) continue;
    for (const kind of c.kinds) {
      const q: ScaleQ = { tonic: { ...name, octave }, kind, direction: c.direction };
      const notes = spellScale(q.tonic, kind, SCALE_INTERVALS[kind]);
      if (kind !== "chromatic" && (notes.some((p) => Math.abs(p.alter) > 1) || accidentalCount(notes) > c.maxAccidentals)) continue;
      all.push(q);
    }
  }
  const key = (q: ScaleQ) => `${formatName(q.tonic)}:${q.kind}`;
  const explainWrong = (choice: ScaleQ, q: ScaleQ): Explanation => {
    const lines = construction(q);
    const d = difference(choice, q);
    if (d) lines.unshift(d);
    const answerNotes = spellScale(q.tonic, q.kind, SCALE_INTERVALS[q.kind]);
    const chosenNotes = choice.kind !== q.kind && SCALE_INTERVALS[choice.kind].length === SCALE_INTERVALS[q.kind].length && sameSpelling(choice.tonic, q.tonic) ? spellScale(choice.tonic, choice.kind, SCALE_INTERVALS[choice.kind]) : null;
    const differ = chosenNotes ? answerNotes.map((n, i) => (n.alter !== chosenNotes[i].alter ? i : -1)).filter((i) => i >= 0) : [];
    return scaleRich({ title: `Recognising ${scaleName(q)}`, lines }, q, differ);
  };
  const grade = (choice: ScaleQ, q: ScaleQ, spellingKnown: boolean): Graded => {
    if (key(choice) === key(q)) return { correct: true, text: `Yes — ${scaleName(q)}.` };
    const sameTonicSound = pitchClassOf(choice.tonic) === pitchClassOf(q.tonic) && choice.kind === q.kind;
    if (sameTonicSound && (!spellingKnown || c.enharmonic === "accept")) return { correct: true, text: `Same keys — written as ${scaleName(q)}.` };
    return { correct: false, text: `Not ${scaleName(choice)}.`, explain: explainWrong(choice, q) };
  };
  return {
    id: "scales",
    label: "Scales",
    next(previous) {
      if (!all.length) return null;
      const pool = previous && all.length > 1 ? all.filter((q) => key(q) !== key(previous)) : all;
      return pool[Math.floor(random() * pool.length) % pool.length];
    },
    emptyReason() {
      if (!c.kinds.length) return "Choose at least one scale type.";
      if (!c.tonics.length) return "Choose at least one starting note.";
      return `No scale fits within ${c.maxAccidentals} accidental${c.maxAccidentals === 1 ? "" : "s"}. Allow more accidentals or add starting notes.`;
    },
    render: (q) => {
      const pitches = scaleNotesSpelled(q);
      return { pitches, midis: pitches.map(midiOf), simultaneous: false };
    },
    title: (q) => `${scaleName(q)}${q.direction === "down" ? ", descending" : q.direction === "upDown" ? ", up and down" : ""}`,
    nameDisplay: (q) => ({ big: scaleName(q), small: q.direction === "down" ? "descending" : q.direction === "upDown" ? "up and down" : "ascending" }),
    nameChoices(q, spellingKnown) {
      const out: ScaleQ[] = [q];
      const add = (x: ScaleQ) => !out.some((o) => key(o) === key(x)) && out.push(x);
      // Same tonic, other types first (the usual confusion), then same notes from another tonic, then neighbours.
      for (const kind of [...c.kinds, "major", "naturalMinor", "harmonicMinor", "dorian", "mixolydian"] as ScaleKind[]) add({ ...q, kind });
      const notes = spellScale(q.tonic, q.kind, SCALE_INTERVALS[q.kind]);
      if (q.kind !== "chromatic") for (const k of ["major", "naturalMinor", "dorian", "mixolydian"] as ScaleKind[]) for (const n of notes.slice(1)) {
        const other = { ...q, tonic: n, kind: k };
        const otherNotes = spellScale(n, k, SCALE_INTERVALS[k]).map(pitchClassOf).sort().join();
        if (otherNotes === notes.map(pitchClassOf).sort().join()) add(other);
      }
      // Same-keys spellings only when they'd be graded wrong (spelling shown, not "accept").
      const offerSameKeys = spellingKnown && c.enharmonic !== "accept";
      if (offerSameKeys) for (const n of ALL_PITCH_NAMES) if (!sameSpelling(n, q.tonic) && pitchClassOf(n) === pitchClassOf(q.tonic)) add({ ...q, tonic: { ...n, octave: q.tonic.octave } });
      const answer = out[0];
      const rest = shuffle(out.slice(1, Math.max(2, c.choiceCount + 2)), random).slice(0, Math.max(1, c.choiceCount - 1));
      return shuffle([answer, ...rest], random).map((x) => ({ value: x, label: scaleName(x) }) as Choice<ScaleQ>);
    },
    gradeName: grade,
    staffChoices(q, spellingKnown = true) {
      const others = this.nameChoices(q, spellingKnown).map((ch) => ch.value).filter((x) => key(x) !== key(q));
      return shuffle([q, ...others.slice(0, Math.max(1, Math.min(4, c.choiceCount) - 1))], random);
    },
    gradeStaff: grade,
    keyAnswer: () => ({ kind: "sequence" }),
    gradeKeys(keys, q, prompt: Surface): Graded {
      const want = scaleNotesSpelled(q).map(midiOf);
      const exact = prompt === "staff";
      for (let i = 0; i < want.length; i++) {
        const k = keys[i];
        if (k === undefined) return { correct: false, text: `${i} of ${want.length} notes — keep going.` };
        const ok = exact ? k === want[i] : (k - want[i]) % 12 === 0 && (i === 0 || Math.sign(k - keys[i - 1]) === Math.sign(want[i] - want[i - 1]));
        if (!ok) {
          const expected = scaleNotesSpelled(q)[i];
          const prev = i ? scaleNotesSpelled(q)[i - 1] : null;
          const down = prev ? midiOf(expected) < midiOf(prev) : false;
          const gap = prev ? Math.abs(midiOf(expected) - midiOf(prev)) : 0;
          const how = !prev ? `The scale starts on its tonic, ${formatName(expected)}.` : `${down ? "Going down" : "Going up"} from ${formatName(prev)}, ${gap === 1 ? "a half step" : gap === 2 ? "a whole step" : `${gap} half steps`} ${down ? "lower" : "higher"} is ${formatName(expected)}.`;
          return { correct: false, text: `Note ${i + 1} should be ${formatName(expected)}.`, explain: scaleRich({ title: `Playing ${scaleName(q)}`, lines: [how, ...construction(q)] }, q, []) };
        }
      }
      return { correct: true, text: "Every note right." };
    },
    explain: (q) => scaleRich({ title: `Building ${scaleName(q)}`, lines: construction(q) }, q, []),
    key,
  };
}

export const SCALE_LEVELS: { id: string; label: string; kinds: ScaleKind[]; maxAccidentals: number }[] = [
  { id: "beginner", label: "Beginner", kinds: ["major", "naturalMinor"], maxAccidentals: 2 },
  { id: "intermediate", label: "Intermediate", kinds: ["major", "naturalMinor", "harmonicMinor", "melodicMinor", "majorPentatonic", "minorPentatonic"], maxAccidentals: 4 },
  { id: "advanced", label: "Advanced", kinds: ["major", "naturalMinor", "harmonicMinor", "melodicMinor", "dorian", "phrygian", "lydian", "mixolydian", "locrian", "majorPentatonic", "minorPentatonic", "blues"], maxAccidentals: 7 },
];
