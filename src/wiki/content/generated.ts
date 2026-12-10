// Articles generated from content the app already has, so nothing is copied:
//   lesson/<topic>   Theory's lessons (src/theory/lessons.ts)
//   scale/<kind>     practice/scales.ts step tables + scaleMoods.ts character notes
//   interval/<short> music/spelling.ts interval sizes + intervalNotes.ts
//   chords/<family>  the shared chord catalog + chordFamilies.ts
//   modes, scale-moods overviews built from the same tables.
// Glossary term articles are built in ../registry.ts once every claim is known.

import type { ExplainBlock, KeyMark } from "../../explain/types";
import { CHORD_CATALOG } from "../../library/generatedChordCatalog";
import { renderChord } from "../../library/chords";
import { SCALE_PRESET_DEFS } from "../../library/scales";
import { formatName, formatPitch, intervalAbove, intervalName, intervalSemitones, letterIndex, midiOf, spellScaleFromPc, toPitch, type SpelledPitch } from "../../music/spelling";
import { SCALE_INTERVALS, SCALE_LABELS } from "../../practice/scales";
import type { ScaleKind } from "../../practice/types";
import { SETTINGS, type TheoryTopic } from "../../settings/registry";
import { LESSONS } from "../../theory/lessons";
import { stepGaps } from "../../theory/topics/scales";
import { scaleChords } from "../scaleChords";
import type { PracticeLink, WikiArticle, WikiCategory } from "../types";
import { CHORD_FAMILY_NOTES, CHORD_FAMILY_ORDER } from "./chordFamilies";
import { INTERVAL_NOTES } from "./intervalNotes";
import { SCALE_CHARACTER, WHOLE_TONE_INTERVALS, type WikiScaleKind } from "./scaleMoods";

const C4: SpelledPitch = { letter: "C", alter: 0, octave: 4 };
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];
const glyph = (alter: number) => (alter > 0 ? "♯".repeat(alter) : "♭".repeat(-alter));

/** Degree names relative to major, from the spelling: 1 2 ♭3 4 5 ♭6 ♭7. */
export function degreeNames(scale: readonly SpelledPitch[]): string[] {
  const tonic = scale[0];
  const base = midiOf(tonic);
  return scale.map((p) => {
    const step = (letterIndex(p.letter) - letterIndex(tonic.letter) + 7) % 7;
    const alter = midiOf(p) - base - MAJOR_STEPS[step] - 12 * Math.floor((midiOf(p) - base) / 12);
    return `${glyph(alter)}${step + 1}`;
  });
}

// ---- Lessons ------------------------------------------------------------------------------

const LESSON_CATEGORY: Record<TheoryTopic, WikiCategory> = { notes: "pitch", intervals: "intervals", scales: "scales", chords: "harmony" };
const LESSON_TERMS: Record<TheoryTopic, string[]> = { notes: ["staff", "clef"], intervals: ["interval", "quality"], scales: ["scale"], chords: [] };
const LESSON_RELATED: Record<TheoryTopic, string[]> = {
  notes: ["term/ledger-line", "term/middle-c", "term/accidental", "math-of-music"],
  intervals: ["consonance-and-dissonance", "interval/M3", "interval/P5", "interval/A4"],
  scales: ["keys-and-key-signatures", "modes", "scale-moods", "how-it-fits"],
  chords: ["chords/triad", "chords/seventh", "diatonic-harmony", "arpeggios", "term/inversion"],
};

function lessonArticle(topic: TheoryTopic): WikiArticle {
  const doc = LESSONS[topic];
  const [first, ...rest] = doc.blocks;
  return {
    id: `lesson/${topic}`,
    title: doc.title,
    category: LESSON_CATEGORY[topic],
    origin: "lesson",
    summary: first.kind === "text" ? first.text : doc.title,
    body: first.kind === "text" ? rest : doc.blocks,
    terms: LESSON_TERMS[topic],
    tags: ["lesson", topic],
    related: LESSON_RELATED[topic],
    practice: [{ label: `Practise ${topic} in Theory`, to: "theory", topic }],
  };
}

// ---- Scales -------------------------------------------------------------------------------

const scaleLabel = (kind: WikiScaleKind) => (kind === "wholeTone" ? "Whole-tone" : SCALE_LABELS[kind]);
const intervalsOf = (kind: WikiScaleKind): readonly number[] => (kind === "wholeTone" ? WHOLE_TONE_INTERVALS : SCALE_INTERVALS[kind]);
/** Theory › Scales can ask these kinds (its pool setting's options). */
const THEORY_SCALE_KINDS = new Set(((SETTINGS.find((s) => s.id === "practice.theory.scales.kinds") as { options?: { value: string }[] } | undefined)?.options ?? []).map((o) => o.value));

function scaleInC(kind: WikiScaleKind): SpelledPitch[] {
  return spellScaleFromPc(60, kind, intervalsOf(kind), true);
}

function scaleArticle(kind: WikiScaleKind): WikiArticle {
  const c = SCALE_CHARACTER[kind];
  const label = scaleLabel(kind);
  const up = scaleInC(kind);
  const names = up.map(formatName);
  const degrees = degreeNames(up.slice(0, -1));
  const gaps = kind === "wholeTone" ? WHOLE_TONE_INTERVALS.map(() => "W") : stepGaps(kind);
  const midis = up.map(midiOf);
  const marks: KeyMark[] = up.slice(0, -1).map((p, i) => ({ midi: midiOf(p), role: c.marks.includes(i) ? "correct" : "context" }));
  const body: ExplainBlock[] = [
    { kind: "text", mode: "quick", text: c.mood },
    { kind: "rule", mode: "quick", text: `Formula: ${degrees.join(" ")}. Steps: ${gaps.join(" ")}.` },
    { kind: "text", mode: "steps", text: `Character: ${c.character}` },
    { kind: "strip", mode: "visual", cells: names, gaps, highlight: c.marks, caption: `C ${label.toLowerCase()}${c.marks.length ? ": character notes highlighted" : ""}.` },
    { kind: "staff", mode: "visual", pitches: up, simultaneous: false, clef: "treble", caption: `C ${label.toLowerCase()} on the staff.` },
    { kind: "keyboard", mode: "visual", marks, caption: c.marks.length ? "Character notes in the answer colour." : `C ${label.toLowerCase()} on the keyboard.` },
  ];
  const clips = [{ label: `C ${label.toLowerCase()}`, midis: [...midis, ...midis.slice(0, -1).reverse()], simultaneous: false, role: "context" as const }];
  if (c.compareWith) {
    const other = scaleInC(c.compareWith).map(midiOf);
    clips.push({ label: `C ${SCALE_LABELS[c.compareWith].toLowerCase()} (compare)`, midis: [...other, ...other.slice(0, -1).reverse()], simultaneous: false, role: "context" });
  }
  body.push({ kind: "listen", mode: "listen", clips, caption: c.compareWith ? "Hear it, then the plainer scale it is usually compared with." : undefined });
  // Scales → chords: the chords that live in this scale.
  const chords = up.length === 8 ? scaleChords(up.slice(0, -1)) : [];
  if (chords.length === 7) {
    body.push({ kind: "strip", mode: "visual", cells: chords.map((ch) => `${ch.numeral} ${ch.symbol}`), caption: `Chords built on each degree of C ${label.toLowerCase()} (every other note, numbered from this scale's degrees).` });
    body.push({ kind: "listen", mode: "listen", caption: "The scale's chords, I to vii.", clips: chords.map((ch) => ({ label: ch.symbol, midis: ch.midis, simultaneous: true, role: "context" as const })) });
  }
  body.push({ kind: "text", mode: "deep", text: `Where you hear it: ${c.uses}` });
  const practice: PracticeLink[] = [];
  if (kind !== "wholeTone") {
    const preset = SCALE_PRESET_DEFS.find((d) => d.kind === kind && d.tonic === 0) ?? SCALE_PRESET_DEFS.find((d) => d.kind === kind);
    if (preset) practice.push({ label: `Sing ${formatName(spellScaleFromPc(60 + preset.tonic, kind, intervalsOf(kind))[0])} ${label.toLowerCase()} (Scales & arpeggios)`, to: "scales", params: { scaleId: `scale:${preset.tonic}:${kind}` } });
    if (THEORY_SCALE_KINDS.has(kind)) practice.push({ label: `Build ${label.toLowerCase()} scales (Theory)`, to: "theory", topic: "scales", settings: { "practice.theory.scales.kinds": [kind] } });
  }
  return {
    id: `scale/${kind}`,
    title: `${label} scale`,
    category: "scales",
    origin: "scale",
    summary: c.summary,
    body,
    terms: kind === "wholeTone" ? ["whole-tone-scale"] : undefined,
    tags: [...c.tags, label.toLowerCase(), "mood"],
    related: [...(c.compareWith ? [`scale/${c.compareWith}`] : []), ...(c.related ?? []), "scale-moods"],
    practice,
  };
}

export const SCALE_ARTICLE_KINDS: WikiScaleKind[] = [...(Object.keys(SCALE_LABELS) as ScaleKind[]), "wholeTone"];
const MODE_KINDS: ScaleKind[] = ["lydian", "major", "mixolydian", "dorian", "naturalMinor", "phrygian", "locrian"];
const MODE_NAME: Partial<Record<ScaleKind, string>> = { major: "Ionian (major)", naturalMinor: "Aeolian (natural minor)" };

function modesArticle(): WikiArticle {
  const fromWhite: [ScaleKind, string][] = [["major", "C"], ["dorian", "D"], ["phrygian", "E"], ["lydian", "F"], ["mixolydian", "G"], ["naturalMinor", "A"], ["locrian", "B"]];
  return {
    id: "modes",
    title: "Modes",
    category: "scales",
    origin: "article",
    summary: "The seven modes use the major scale's notes but start from a different degree, so each has its own home note and its own mood.",
    terms: ["mode", "character-note"],
    tags: ["ionian", "dorian", "phrygian", "lydian", "mixolydian", "aeolian", "locrian", "church modes"],
    body: [
      { kind: "text", mode: "quick", text: "Play only the white keys, but treat a different note as home each time: that's seven modes. Same notes, different tonic, different sound." },
      { kind: "strip", mode: "visual", cells: fromWhite.map(([k, t]) => `${t} ${MODE_NAME[k] ?? SCALE_LABELS[k]}`), caption: "White keys from each starting note." },
      { kind: "steps", mode: "steps", steps: MODE_KINDS.map((k) => `${MODE_NAME[k] ?? SCALE_LABELS[k]}: ${SCALE_CHARACTER[k].character}`) },
      { kind: "strip", mode: "visual", cells: MODE_KINDS.map((k) => MODE_NAME[k] ?? SCALE_LABELS[k]), caption: "From brightest to darkest: each step lowers one more note." },
      { kind: "rule", mode: "quick", text: "Compare each mode with major or minor on the same tonic: the note that differs is its character note." },
      { kind: "listen", mode: "listen", caption: "All seven on C, brightest to darkest.", clips: MODE_KINDS.map((k) => ({ label: `C ${(MODE_NAME[k] ?? SCALE_LABELS[k]).toLowerCase()}`, midis: scaleInC(k).map(midiOf), simultaneous: false, role: "context" as const })) },
      { kind: "text", mode: "deep", text: "Two ways to see a mode: relative (D dorian = C major's notes from D) is how to find its notes; parallel (C dorian against C minor) is how to hear its colour. Both are useful." },
    ],
    related: MODE_KINDS.map((k) => `scale/${k}`).concat(["scale-moods", "keys-and-key-signatures"]),
    practice: [{ label: "Modes in Theory", to: "theory", topic: "scales", settings: { "practice.theory.scales.kinds": ["dorian", "phrygian", "lydian", "mixolydian", "locrian"] } }],
  };
}

function scaleMoodsArticle(): WikiArticle {
  return {
    id: "scale-moods",
    title: "Scale moods at a glance",
    category: "scales",
    origin: "article",
    summary: "What each common scale tends to sound like, and the note that gives it that sound. Moods are tendencies, not rules: tempo, rhythm and harmony change them.",
    tags: ["mood", "feeling", "character", "emotion", "colour"],
    body: [
      { kind: "text", mode: "quick", text: "Each scale's mood comes from a few notes that differ from plain major or minor. Learn the character notes and you can hear the moods." },
      { kind: "steps", mode: "steps", steps: SCALE_ARTICLE_KINDS.map((k) => `${scaleLabel(k)}: ${SCALE_CHARACTER[k].mood}`) },
      { kind: "rule", mode: "quick", text: "Bright scales raise notes (♯4, natural 7); dark scales lower them (♭2, ♭3, ♭6)." },
      { kind: "listen", mode: "listen", caption: "Major, natural minor, dorian, lydian, blues and whole-tone on C.", clips: (["major", "naturalMinor", "dorian", "lydian", "blues", "wholeTone"] as WikiScaleKind[]).map((k) => ({ label: scaleLabel(k), midis: scaleInC(k).map(midiOf), simultaneous: false, role: "context" as const })) },
    ],
    related: SCALE_ARTICLE_KINDS.map((k) => `scale/${k}`).concat(["modes"]),
    practice: [{ label: "Sing scales (Scales & arpeggios)", to: "scales" }],
  };
}

// ---- Intervals ----------------------------------------------------------------------------

const ORDINAL_NUMBER = (n: number) => (n === 1 ? "unison" : n === 8 ? "octave" : `${n}${n === 2 ? "nd" : n === 3 ? "rd" : "th"}`);
const INVERT_QUALITY: Record<string, string> = { P: "P", M: "m", m: "M", A: "d", d: "A" };

function intervalArticle(n: (typeof INTERVAL_NOTES)[number]): WikiArticle {
  const top = intervalAbove(C4, n.short)!;
  const semis = intervalSemitones(n.short)!;
  const number = Number(n.short.slice(1));
  const name = intervalName(n.short);
  const title = n.alias ? `${name} / ${intervalName(n.alias).toLowerCase()} (tritone)` : name;
  const inverse = number === 1 || number === 8 ? null : `${INVERT_QUALITY[n.short[0]]}${9 - number}`;
  const pair = [C4, top];
  const body: ExplainBlock[] = [
    { kind: "text", mode: "quick", text: n.sound },
    { kind: "rule", mode: "quick", text: `${semis} half step${semis === 1 ? "" : "s"}, ${number} letter${number === 1 ? "" : "s"} counting both ends (${formatName(C4)} to ${formatName(top)}).` },
    { kind: "staff", mode: "visual", pitches: pair, simultaneous: false, clef: "treble", caption: `${name} up from C: ${pair.map(formatPitch).join(" – ")}.` },
    { kind: "staff", mode: "visual", pitches: pair, simultaneous: true, clef: "treble", caption: "Together (harmonic)." },
    { kind: "keyboard", mode: "visual", marks: pair.map((p) => ({ midi: midiOf(p), role: "correct" as const })), caption: `${semis} half steps on the keyboard.` },
    { kind: "listen", mode: "listen", clips: [
      { label: "Up", midis: pair.map(midiOf), simultaneous: false, role: "context" },
      { label: "Down", midis: pair.map(midiOf).reverse(), simultaneous: false, role: "context" },
      { label: "Together", midis: pair.map(midiOf), simultaneous: true, role: "context" },
    ] },
    { kind: "text", mode: "steps", text: `Where it lives: ${n.where}` },
  ];
  if (n.alias) {
    const other = intervalAbove(C4, n.alias)!;
    body.push({ kind: "staff", mode: "compare", pitches: [C4, other], simultaneous: true, clef: "treble", caption: `Spelled as a ${intervalName(n.alias).toLowerCase()}: C – ${formatName(other)}, same keys, different letters.` });
  }
  if (inverse) body.push({ kind: "text", mode: "deep", text: `Turned upside down it becomes a ${intervalName(inverse).toLowerCase()} (${inverse}): the numbers add up to 9 and the quality flips.` });
  return {
    id: `interval/${n.short}`,
    title,
    category: "intervals",
    origin: "interval",
    summary: `${name}${n.alias ? ` (also written ${intervalName(n.alias).toLowerCase()})` : ""}: ${semis} half step${semis === 1 ? "" : "s"}. ${n.sound.split(/(?<=\.)\s/)[0]}`,
    body,
    terms: n.terms,
    tags: [n.short, ...(n.alias ? [n.alias] : []), name.toLowerCase(), ORDINAL_NUMBER(number)],
    related: [...(inverse && INTERVAL_NOTES.some((x) => x.short === inverse) ? [`interval/${inverse}`] : []), ...(n.related ?? []), "lesson/intervals"],
    practice: [{ label: `Practise ${name.toLowerCase()}s (Theory)`, to: "theory", topic: "intervals", settings: { "practice.theory.intervals.set": [n.short, ...(n.alias ? [n.alias] : [])] } }],
  };
}

// ---- Chord families -----------------------------------------------------------------------

const THEORY_CHORD_QUALITIES = new Set(((SETTINGS.find((s) => s.id === "practice.theory.chordQualities") as { options?: { value: string }[] } | undefined)?.options ?? []).map((o) => o.value));

function chordFamilyArticle(family: (typeof CHORD_FAMILY_ORDER)[number]): WikiArticle {
  const note = CHORD_FAMILY_NOTES[family];
  const defs = CHORD_CATALOG.filter((d) => d.family === family);
  const chords = defs.map((d) => renderChord({ root: "C", definitionId: d.id, inversion: 0 })!).filter(Boolean);
  const [lead, ...more] = note.text;
  const body: ExplainBlock[] = [
    { kind: "text", mode: "quick", text: lead },
    ...(more.length ? [{ kind: "steps", mode: "steps", steps: more } as ExplainBlock] : []),
    { kind: "strip", mode: "visual", cells: chords.map((c) => c.symbol), caption: "Every chord of this family on C (from the shared chord catalog)." },
    { kind: "steps", mode: "steps", steps: chords.map((c) => `${c.definition.name} (${c.symbol}): ${c.definition.degrees.map((d) => d.replace(/bb/g, "𝄫").replace(/b/g, "♭").replace(/#/g, "♯")).join(" ")} → ${c.tones.map((t) => formatName(toPitch(t))).join(" ")}`) },
    ...chords.slice(0, 3).map((c) => ({ kind: "staff", mode: "visual", pitches: c.tones.map(toPitch), simultaneous: true, clef: "treble", caption: `${c.symbol}: ${c.definition.name.toLowerCase()}.` }) as ExplainBlock),
    { kind: "keyboard", mode: "visual", marks: chords[0].midis.map((midi) => ({ midi, role: "correct" as const })), caption: `${chords[0].symbol} on the keyboard.` },
    { kind: "listen", mode: "listen", caption: "Each chord of the family on C.", clips: chords.map((c) => ({ label: c.symbol, midis: c.midis, simultaneous: true, role: "context" as const })) },
  ];
  const theoryIds = defs.map((d) => d.id).filter((id) => THEORY_CHORD_QUALITIES.has(id));
  const practice: PracticeLink[] = [];
  if (theoryIds.length) practice.push({ label: `Name and build ${note.title.split(":")[0].toLowerCase()} (Theory)`, to: "theory", topic: "chords", settings: { "practice.theory.chordQualities": theoryIds, "practice.theory.chordSource": "mix" } });
  practice.push({ label: `${chords[0].symbol} in the Library`, to: "library", item: `chord:c:${defs[0].id}:0` });
  return {
    id: `chords/${family}`,
    title: note.title,
    category: "harmony",
    origin: "chords",
    summary: note.summary,
    body,
    terms: note.terms,
    tags: [...note.tags, ...defs.flatMap((d) => [d.name.toLowerCase(), d.symbolSuffix]).filter(Boolean)],
    related: note.related,
    practice,
  };
}

/** Every generated article except the glossary term pages. */
export function generatedArticles(): WikiArticle[] {
  return [
    ...(Object.keys(LESSONS) as TheoryTopic[]).map(lessonArticle),
    modesArticle(),
    scaleMoodsArticle(),
    ...SCALE_ARTICLE_KINDS.map(scaleArticle),
    ...INTERVAL_NOTES.map(intervalArticle),
    ...CHORD_FAMILY_ORDER.map(chordFamilyArticle),
  ];
}
