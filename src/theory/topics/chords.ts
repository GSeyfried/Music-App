// Chords topic: the chord curriculum and sources (settings mix, key, song, Library chord)
// behind the shared exercise, with construction explanations.

import { richExplanation } from "./blocks";
import { chordDefinition, renderChord, type RenderedChord } from "../../library/chords";
import type { ChordRef } from "../../library/types";
import { formatName, pitchNameId, spellMidi, spelledInterval, toPitch } from "../../music/spelling";
import { chordChoices, chordPool, chordTitle, compareChord, emptyPoolReason, enharmonicRef, gradeChoice, INVERSION_LABEL, nextChord, sameRef, voiceChord, type ChordPools, type EnharmonicAnswers } from "../chordCurriculum";
import type { SetChord } from "../chordSources";
import type { Choice, Explanation, Graded, Surface, TopicAdapter } from "./types";

export interface ChordsConfig {
  pools: ChordPools;
  /** An ordered set (key, song, Library chord) instead of the random pool. */
  set: SetChord[] | null;
  setOrder: "inOrder" | "shuffle";
  /** "Exact" octaves when Staff is the prompt and Piano answers, or any voicing with the right bass. */
  voicingMatch: "exact" | "inversion";
  enharmonic: EnharmonicAnswers;
  choiceCount: number;
  bassTarget: () => number;
}

/** "1" → "root", "3" → "3rd", "b7" → "♭7th", "2" → "2nd". */
export function degreeName(degree: string): string {
  const m = /^([b#]*)(\d+)$/.exec(degree);
  if (!m) return "chord tone";
  const n = Number(m[2]);
  if (n === 1 && !m[1]) return "root";
  const acc = m[1].replace(/b/g, "♭").replace(/#/g, "♯");
  const suffix = n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th";
  return `${acc}${n}${suffix}`;
}

/** “C major = C + E (major 3rd, 4 half steps) + G (perfect 5th, 7)” and the inversion rule. */
export function chordConstruction(chord: RenderedChord): string[] {
  const root = renderChord({ ...chord.ref, inversion: 0 }, 4)!;
  const r = toPitch(root.tones[0]);
  const parts = root.tones.slice(1).map((t) => {
    const iv = spelledInterval(r, toPitch(t));
    return `${formatName(toPitch(t))} (${iv ? iv.name.toLowerCase() : `degree ${t.degree}`}, ${t.midi - root.tones[0].midi} half steps)`;
  });
  const lines = [`${chord.name} = root ${formatName(r)} + ${parts.join(" + ")}.`];
  const family = chord.definition.family;
  if (family === "suspended") lines.push("A sus chord replaces the 3rd with a 2nd (sus2) or 4th (sus4), so it doesn't stack in thirds: find the root as the note the 2nd/4th and 5th are measured from.");
  else if (family === "sixth") lines.push(`${root.name} has the same notes as a 7th chord built on its 6th, so the name depends on the bass and the harmony around it; written ${chord.symbol}, ${formatName(r)} is the root.`);
  else if (root.tones.length >= 3) lines.push("Stack it in thirds (every other letter) and the bottom note of the stack is the root.");
  const bass = toPitch(chord.tones[0]);
  lines.push(
    chord.ref.inversion === 0
      ? `Root position: the root, ${formatName(r)}, is the lowest note.`
      : `${INVERSION_LABEL[chord.ref.inversion][0].toUpperCase()}${INVERSION_LABEL[chord.ref.inversion].slice(1)}: the ${degreeName(chord.tones[0].degree)} (${formatName(bass)}) is in the bass, written ${chord.symbol} (slash = bass note).`,
  );
  return lines;
}

function compareQuality(choice: ChordRef, answer: RenderedChord): string | null {
  const a = renderChord({ ...answer.ref, inversion: 0 }, 4);
  const b = renderChord({ ...choice, inversion: 0 }, 4);
  if (!a || !b) return null;
  if (choice.root !== answer.ref.root) return `${b.name} is built on ${formatName(toPitch(b.tones[0]))}; this chord's root is ${formatName(toPitch(a.tones[0]))}.`;
  const diffs: string[] = [];
  a.tones.forEach((t, i) => {
    const o = b.tones[i];
    if (o && o.midi !== t.midi) diffs.push(`${b.name} has ${formatName(toPitch(o))} where this chord has ${formatName(toPitch(t))}`);
  });
  if (b.tones.length !== a.tones.length) diffs.push(`${b.name} has ${b.tones.length} notes; this chord has ${a.tones.length}`);
  return diffs.length ? `${diffs.join("; ")}.` : null;
}

/** Root-position tones bottom to top with the interval between each pair, and the bass highlighted. */
function chordRich(e: Explanation, q: RenderedChord): Explanation {
  const root = renderChord({ ...q.ref, inversion: 0 }, 4);
  if (!root) return e;
  const tones = root.tones.map(toPitch);
  const gaps = tones.slice(1).map((t, i) => spelledInterval(tones[i], t)?.short ?? `${root.tones[i + 1].midi - root.tones[i].midi}`);
  const bassPc = ((q.tones[0].midi % 12) + 12) % 12;
  const bassIndex = root.tones.findIndex((t) => ((t.midi % 12) + 12) % 12 === bassPc);
  return richExplanation(e, {
    rule: "The root names the chord; the lowest note decides the inversion (root, 3rd, 5th or 7th in the bass).",
    diagrams: [{ kind: "strip", mode: "visual", cells: tones.map((t, i) => `${formatName(t)} (${degreeName(root.tones[i].degree)})`), gaps, highlight: bassIndex >= 0 ? [bassIndex] : [], caption: `${root.name} stacked from the root (interval between neighbours above). Highlighted: ${formatName(toPitch(q.tones[0]))}, the bass in ${q.symbol}.` }],
    deep: ["Moving the bottom note up an octave gives the next inversion: same notes, same name, different bass — and a different sound and staff picture."],
  });
}

export function chordsAdapter(c: ChordsConfig, random = Math.random): TopicAdapter<RenderedChord> {
  const pool = chordPool(c.pools);
  let position = 0;
  let lap = 0;
  const explainWrong = (choice: ChordRef, q: RenderedChord): Explanation => {
    const lines = chordConstruction(q);
    const spelled = (ref: ChordRef) => {
      const r = renderChord({ ...ref, inversion: 0 }, 4);
      return r ? `${r.name} is ${r.tones.map((t) => formatName(toPitch(t))).join("–")}` : "";
    };
    const diff = enharmonicRef(choice, q.ref) ? `Same keys, different spelling: ${spelled(choice)}; this chord is written ${q.tones.map((t) => formatName(toPitch(t))).join("–")}. The letter names decide the chord's name.` : sameRef({ ...choice, inversion: 0 }, { ...q.ref, inversion: 0 }) ? "Right chord — the inversion is decided by which chord tone is lowest." : compareQuality(choice, q);
    if (diff) lines.unshift(diff);
    return chordRich({ title: `Understanding ${q.symbol}`, lines }, q);
  };
  const wrap = (g: { correct: boolean; text: string }, choice: ChordRef, q: RenderedChord): Graded => (g.correct ? g : { ...g, explain: explainWrong(choice, q) });
  const adapter: TopicAdapter<RenderedChord> = {
    id: "chords",
    label: "Chords",
    next(previous) {
      if (c.set) {
        if (!c.set.length) return null;
        if (previous) {
          let index = position + 1;
          if (c.setOrder === "shuffle" && c.set.length > 1) {
            index = position;
            while (index === position) index = Math.floor(random() * c.set.length);
          } else if (index >= c.set.length) {
            index = 0;
            lap += 1;
          }
          position = index;
        }
        return voiceChord(c.set[position % c.set.length].ref, c.bassTarget());
      }
      return nextChord(pool, c.bassTarget(), previous?.ref ?? null, random);
    },
    emptyReason: () => (c.set ? "No chords found in this set." : emptyPoolReason(c.pools)),
    render: (q) => ({ pitches: q.tones.map(toPitch), midis: q.midis, simultaneous: true }),
    title: (q) => chordTitle(q),
    nameDisplay: (q) => ({ big: q.symbol, small: `${q.name}, ${INVERSION_LABEL[q.ref.inversion]}` }),
    nameChoices(q, spellingKnown) {
      return chordChoices(q.ref, pool, c.choiceCount, c.enharmonic === "strict" && spellingKnown, random)
        .map((ref) => voiceChord(ref, q.midis[0]))
        .filter((r): r is RenderedChord => !!r)
        .map((r) => ({ value: r, label: chordTitle(r) }) as Choice<RenderedChord>);
    },
    gradeName: (choice, q, spellingKnown) => wrap(gradeChoice(choice.ref, q.ref, c.enharmonic, spellingKnown), choice.ref, q),
    staffChoices(q, spellingKnown = true) {
      // Respellings are distractors only when they'd be graded wrong.
      return chordChoices(q.ref, pool, Math.min(c.choiceCount, 4), c.enharmonic !== "accept" && spellingKnown, random)
        .map((ref) => voiceChord(ref, q.midis[0]))
        .filter((r): r is RenderedChord => !!r);
    },
    gradeStaff: (choice, q, spellingKnown) => wrap(gradeChoice(choice.ref, q.ref, c.enharmonic, spellingKnown), choice.ref, q),
    keyAnswer: () => ({ kind: "set" }),
    gradeKeys(keys, q, prompt: Surface): Graded {
      const result = compareChord(keys, q);
      const bass = formatName(toPitch(q.tones[0]));
      const lenient = prompt !== "staff" || c.voicingMatch === "inversion";
      if (result.kind === "exact" || (result.kind === "voicing" && lenient)) return { correct: true, text: "Right keys." };
      const lines = chordConstruction(q);
      if (result.kind === "voicing") return { correct: false, text: "Right notes and bass — now match the written octaves.", explain: chordRich({ title: `Placing ${q.symbol}`, lines: ["The staff shows exactly which octave each note is in; middle C (C4) is the ledger line between the staves.", ...lines] }, q) };
      if (result.kind === "inversion") return { correct: false, text: prompt === "piano" || prompt === "sound" ? "Right chord, different inversion." : `Right chord, different inversion — put ${bass} in the bass.`, explain: chordRich({ title: `Inversions of ${q.name}`, lines }, q) };
      if (result.heard) {
        const heard = renderChord({ root: pitchNameId(spellMidi(60 + result.heard.rootPc)), definitionId: result.heard.definitionId, inversion: 0 }, 4);
        const built = chordDefinition(result.heard.definitionId);
        if (heard) {
          const want = new Set(q.tones.map((t) => ((t.midi % 12) + 12) % 12));
          const extra = heard.tones.filter((t) => !want.has(((t.midi % 12) + 12) % 12)).map((t) => formatName(toPitch(t)));
          lines.unshift(`Your keys form ${heard.name} (${heard.tones.map((t) => formatName(toPitch(t))).join(" ")})${extra.length ? ` — ${extra.join(", ")} ${extra.length === 1 ? "isn't" : "aren't"} in ${q.symbol}` : ""}.`);
        } else if (built) lines.unshift(`Your keys form ${/^[aeiou]/i.test(built.name) ? "an" : "a"} ${built.name.toLowerCase()} chord — compare which notes differ.`);
      }
      return { correct: false, text: "Not those keys.", explain: chordRich({ title: `Building ${q.symbol}`, lines }, q) };
    },
    explain: (q) => chordRich({ title: `Understanding ${q.symbol}`, lines: chordConstruction(q) }, q),
    key: (q) => `${q.ref.root}:${q.ref.definitionId}:${q.ref.inversion}:${q.midis.join(".")}`,
    progress: () => (c.set && c.set.length ? `Chord ${(position % c.set.length) + 1} of ${c.set.length}${lap ? ` · lap ${lap + 1}` : ""}` : null),
    context: () => (c.set && c.set.length ? c.set[position % c.set.length].label : null),
  };
  return adapter;
}

