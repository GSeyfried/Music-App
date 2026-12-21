// A LearnSong (generated exercise) as a two-staff Score, so the existing
// sheet-music renderer (ScoreView / planPart / VexFlow) can show it. RH on the
// treble staff, LH on the bass staff. Notes that overlap within a hand go to a
// second voice; lengths split at barlines with ties; triplet lengths are
// written as triplets. Spelling comes from the note's own label (the
// generator's key-aware name), else the measure's key signature.

import { spellMidi, withOctave, type PitchName } from "../music/spelling";
import { TICKS_PER_QUARTER, type MeasureInfo, type PartMeasure, type Score, type ScoreEvent, type ScoreNote } from "../score/types";
import type { LearnSong, SongNote } from "./song";

export interface SongScore {
  score: Score;
  /** Event onsets in song seconds with their ids, sorted (for the cursor). */
  timeline: { time: number; ids: string[] }[];
}

const PART = "P1";
const TPQ = TICKS_PER_QUARTER;
const LETTER = /^([A-G])((?:♯|♭|𝄪|𝄫|#|b)*)/;

function nameFromLabel(label: string | undefined): PitchName | null {
  const m = label ? LETTER.exec(label) : null;
  if (!m) return null;
  let alter = 0;
  for (const ch of m[2]) alter += ch === "♯" || ch === "#" ? 1 : ch === "♭" || ch === "b" ? -1 : ch === "𝄪" ? 2 : ch === "𝄫" ? -2 : 0;
  return { letter: m[1] as PitchName["letter"], alter };
}

/** Plain note values (quarters) a length is split into; triplet values are handled separately. */
const PLAIN: [number, string, number][] = [
  [4, "whole", 0], [3, "half", 1], [2, "half", 0], [1.5, "quarter", 1], [1, "quarter", 0], [0.75, "eighth", 1], [0.5, "eighth", 0], [0.25, "16th", 0],
];

interface Piece {
  /** Quarters from the start of the measure. */
  at: number;
  len: number;
  type: string;
  dots: number;
  triplet: boolean;
}

/** Split a length starting at `at` (within one measure) into writable pieces. */
function pieces(at: number, len: number): Piece[] {
  const out: Piece[] = [];
  let pos = at;
  let rest = len;
  let guard = 0;
  while (rest > 1e-6 && guard++ < 32) {
    const thirds = Math.abs(rest * 3 - Math.round(rest * 3)) < 1e-6 && Math.abs(rest * 4 - Math.round(rest * 4)) > 1e-6;
    const posThirds = Math.abs(pos * 4 - Math.round(pos * 4)) > 1e-6;
    if (thirds || posThirds) {
      const unit = rest >= 2 / 3 - 1e-6 && Math.abs((pos % 1) - Math.round(pos % 1)) < 1e-6 ? 2 / 3 : 1 / 3;
      out.push({ at: pos, len: unit, type: unit > 0.5 ? "quarter" : "eighth", dots: 0, triplet: true });
      pos += unit;
      rest -= unit;
      continue;
    }
    const fit = PLAIN.find(([q]) => q <= rest + 1e-6) ?? PLAIN[PLAIN.length - 1];
    out.push({ at: pos, len: fit[0], type: fit[1], dots: fit[2], triplet: false });
    pos += fit[0];
    rest -= fit[0];
  }
  return out;
}

export function songToScore(song: LearnSong): SongScore {
  const spq = 60 / song.qpm;
  const beatOf = (t: number) => t / spq;
  const measures: MeasureInfo[] = song.measures.map((m, i) => ({
    index: i,
    number: m.label,
    start: Math.round(beatOf(m.start) * TPQ),
    duration: Math.round(beatOf(m.end - m.start) * TPQ),
    time: m.time,
    key: { fifths: m.keyFifths, mode: m.keyMinor ? "minor" : "major" },
    implicit: false,
    repeatStart: false,
    repeatEnd: null,
    ending: null,
    newSystem: false,
    ...(i === song.measures.length - 1 ? { endBar: "final" as const } : {}),
  }));
  const partMeasures: PartMeasure[] = song.measures.map((_, i) => ({
    clefs: i === 0 ? [{ tick: 0, staff: 1, sign: "g", line: 2, octaveChange: 0 }, { tick: 0, staff: 2, sign: "f", line: 4, octaveChange: 0 }] : [],
    events: [],
    directions: [],
  }));
  const counters = song.measures.map(() => 0);
  const onsets = new Map<number, Set<string>>();
  const addOnset = (time: number, id: string) => {
    const key = Math.round(time * 1000);
    if (!onsets.has(key)) onsets.set(key, new Set());
    onsets.get(key)!.add(id);
  };

  for (const [hand, staff] of [["right", 1], ["left", 2]] as const) {
    const notes = song.notes.filter((n) => n.hand === hand);
    // Onset groups; within a group, notes of the same written length form one chord.
    const groups = new Map<string, SongNote[]>();
    for (const n of notes) {
      const start = Math.round(beatOf(n.start) * 48) / 48;
      const key = `${start}|${n.beats}`;
      groups.set(key, [...(groups.get(key) ?? []), n]);
    }
    const chords = [...groups.entries()].map(([k, ns]) => ({ start: Number(k.split("|")[0]), len: ns[0].beats, notes: ns.sort((a, b) => a.midi - b.midi) })).sort((a, b) => a.start - b.start || b.len - a.len);
    // Voices: the first voice whose previous chord has ended; at most two per staff.
    const voiceEnd = [0, 0];
    for (const ch of chords) {
      // A third simultaneous length shares voice 2 (rare in generated exercises).
      let v = voiceEnd.findIndex((end) => end <= ch.start + 1e-6);
      if (v < 0) v = 1;
      const len = ch.len;
      voiceEnd[v] = Math.max(voiceEnd[v], ch.start + len);
      // Split at barlines, then into writable pieces, tied together.
      let pos = ch.start;
      let remaining = len;
      const all: { mi: number; piece: Piece }[] = [];
      while (remaining > 1e-6) {
        const mi = song.measures.findIndex((m) => beatOf(m.end) > pos + 1e-6);
        if (mi < 0) break;
        const mStart = beatOf(song.measures[mi].start);
        const mEnd = beatOf(song.measures[mi].end);
        const take = Math.min(remaining, mEnd - pos);
        for (const p of pieces(pos - mStart, take)) all.push({ mi, piece: p });
        pos += take;
        remaining -= take;
      }
      all.forEach(({ mi, piece }, k) => {
        const id = `${PART}-m${mi}-e${counters[mi]++}`;
        const tickAt = Math.round(piece.at * TPQ);
        const notesOut: ScoreNote[] = ch.notes.map((n, j) => {
          const name = nameFromLabel(n.label) ?? spellMidi(n.midi, { keyFifths: song.measures[mi].keyFifths });
          const p = withOctave(name, n.midi);
          return { id: `${id}-n${j}`, pitch: { step: p.letter, alter: p.alter, octave: p.octave }, tieStart: k < all.length - 1, tieStop: k > 0 };
        });
        const tripletIndex = piece.triplet ? Math.round(((piece.at % 1) + 1) * 3) % 3 : 0;
        const event: ScoreEvent = {
          id,
          kind: "note",
          voice: v + 1,
          staff,
          tick: tickAt,
          duration: Math.round(piece.len * TPQ),
          noteType: piece.type,
          dots: piece.dots,
          tuplet: piece.triplet ? { actual: 3, normal: 2, start: tripletIndex === 0, stop: piece.len > 0.5 ? tripletIndex !== 0 : tripletIndex === 2 } : null,
          grace: false,
          cue: false,
          measureRest: false,
          notes: notesOut,
          articulations: [],
          slurStart: false,
          slurStop: false,
          lyrics: [],
        };
        partMeasures[mi].events.push(event);
        if (k === 0) addOnset(ch.start * spq, id);
      });
    }
  }
  // Voice 1 rests in every gap, so empty beats read as rests rather than blank space.
  song.measures.forEach((m, mi) => {
    const len = beatOf(m.end - m.start);
    for (const staff of [1, 2]) {
      const evs = partMeasures[mi].events.filter((e) => e.staff === staff && e.voice === 1).sort((a, b) => a.tick - b.tick);
      let pos = 0;
      const gaps: [number, number][] = [];
      for (const e of evs) {
        const at = e.tick / TPQ;
        if (at > pos + 1e-6) gaps.push([pos, at - pos]);
        pos = Math.max(pos, at + e.duration / TPQ);
      }
      if (len > pos + 1e-6) gaps.push([pos, len - pos]);
      for (const [at, gl] of gaps) {
        const whole = gl >= len - 1e-6;
        for (const p of whole ? [{ at: 0, len, type: "whole", dots: 0, triplet: false }] : pieces(at, gl)) {
          partMeasures[mi].events.push({
            id: `${PART}-m${mi}-e${counters[mi]++}`, kind: "rest", voice: 1, staff, tick: Math.round(p.at * TPQ), duration: Math.round(p.len * TPQ),
            noteType: p.type, dots: p.dots, tuplet: null, grace: false, cue: false, measureRest: whole, notes: [], articulations: [], slurStart: false, slurStop: false, lyrics: [],
          });
        }
      }
    }
    partMeasures[mi].events.sort((a, b) => a.staff - b.staff || a.voice - b.voice || a.tick - b.tick);
  });
  const score: Score = {
    formatVersion: 1,
    metadata: { title: song.title, subtitle: null, composer: null, lyricist: null, arranger: null, rights: null, sourceFormat: "generated", software: "VoiceLoop" },
    measures,
    parts: [{ id: PART, name: "Piano", abbreviation: null, midiProgram: 0, staves: 2, transpose: { chromatic: 0, diatonic: 0, octaveChange: 0 }, measures: partMeasures }],
    tempo: [{ tick: 0, qpm: song.qpm, text: null }],
    unsupported: [],
  };
  const timeline = [...onsets.entries()].sort((a, b) => a[0] - b[0]).map(([ms, ids]) => ({ time: ms / 1000, ids: [...ids] }));
  return { score, timeline };
}

/** The upcoming onset at song position `pos` (seconds): what to play next. */
export function cursorAt(timeline: SongScore["timeline"], pos: number): string[] | null {
  const next = timeline.find((t) => t.time >= pos - 0.03);
  return next ? next.ids : null;
}
