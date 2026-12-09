// Chords topic: the chord curriculum and sources (settings mix, key, song, Library chord)
// behind the shared exercise, with construction explanations.

import { chordDefinition, renderChord, type RenderedChord } from "../../library/chords";
import type { ChordRef } from "../../library/types";
import { formatName, spelledInterval, toPitch } from "../../music/spelling";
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

/** “C major = C + E (major 3rd, 4 half steps) + G (perfect 5th, 7)” and the inversion rule. */
export function chordConstruction(chord: RenderedChord): string[] {
  const root = renderChord({ ...chord.ref, inversion: 0 }, 4)!;
  const r = toPitch(root.tones[0]);
  const parts = root.tones.slice(1).map((t) => {
    const iv = spelledInterval(r, toPitch(t));
    return `${formatName(toPitch(t))} (${iv ? iv.name.toLowerCase() : `degree ${t.degree}`}, ${t.midi - root.tones[0].midi} half steps)`;
  });
  const lines = [`${chord.name} = root ${formatName(r)} + ${parts.join(" + ")}.`];
  if (root.tones.length >= 3) lines.push("Stack it in thirds (every other letter) and the bottom note of the stack is the root.");
  const bass = toPitch(chord.tones[0]);
  lines.push(
    chord.ref.inversion === 0
      ? `Root position: the root, ${formatName(r)}, is the lowest note.`
      : `${INVERSION_LABEL[chord.ref.inversion][0].toUpperCase()}${INVERSION_LABEL[chord.ref.inversion].slice(1)}: the ${["root", "3rd", "5th", "7th", "9th"][chord.ref.inversion] ?? "chord tone"} (${formatName(bass)}) is in the bass, written ${chord.symbol} (slash = bass note).`,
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

export function chordsAdapter(c: ChordsConfig, random = Math.random): TopicAdapter<RenderedChord> {
  const pool = chordPool(c.pools);
  let position = 0;
  let lap = 0;
  const explainWrong = (choice: ChordRef, q: RenderedChord): Explanation => {
    const lines = chordConstruction(q);
    const diff = enharmonicRef(choice, q.ref) ? "Same keys, different spelling: the letter names decide the chord's name." : sameRef({ ...choice, inversion: 0 }, { ...q.ref, inversion: 0 }) ? "Right chord — the inversion is decided by which chord tone is lowest." : compareQuality(choice, q);
    if (diff) lines.unshift(diff);
    return { title: `Understanding ${q.symbol}`, lines };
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
    staffChoices(q) {
      return chordChoices(q.ref, pool, Math.min(c.choiceCount, 4), c.enharmonic !== "accept", random)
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
      if (result.kind === "voicing") return { correct: false, text: "Right notes and bass — now match the written octaves.", explain: { title: `Placing ${q.symbol}`, lines: ["The staff shows exactly which octave each note is in; middle C (C4) is the ledger line between the staves.", ...lines] } };
      if (result.kind === "inversion") return { correct: false, text: prompt === "piano" || prompt === "sound" ? "Right chord, different inversion." : `Right chord, different inversion — put ${bass} in the bass.`, explain: { title: `Inversions of ${q.name}`, lines } };
      if (result.heard) {
        const built = chordDefinition(result.heard.definitionId);
        if (built) lines.unshift(`Your keys form a ${built.name.toLowerCase()} chord — compare which notes differ.`);
      }
      return { correct: false, text: "Not those keys.", explain: { title: `Building ${q.symbol}`, lines } };
    },
    explain: (q) => ({ title: `Understanding ${q.symbol}`, lines: chordConstruction(q) }),
    key: (q) => `${q.ref.root}:${q.ref.definitionId}:${q.ref.inversion}:${q.midis.join(".")}`,
    progress: () => (c.set && c.set.length ? `Chord ${(position % c.set.length) + 1} of ${c.set.length}${lap ? ` · lap ${lap + 1}` : ""}` : null),
    context: () => (c.set && c.set.length ? c.set[position % c.set.length].label : null),
  };
  return adapter;
}

