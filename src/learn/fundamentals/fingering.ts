// Conventional piano fingerings from the research dataset
// (docs/projects/learn-songs/FINGERING_RESEARCH.md → data/piano-fingering.json →
// fingeringData.ts via `npm run fingering:gen`). Only verified (≥ 2 sources) and
// single-source entries are used; disputed ones are left out. Nothing is
// guessed: an exercise without a table entry shows no fingers.

import type { ScaleKind } from "../../practice/types";
import type { Hand } from "../song";
import { FINGERING_ROWS, type FingeringRow } from "./fingeringData";
import type { Key } from "./theory";

const SCALE_KIND: Partial<Record<ScaleKind, string>> = {
  major: "major",
  naturalMinor: "natural-minor",
  harmonicMinor: "harmonic-minor",
  melodicMinor: "melodic-minor",
  // Pentatonic and blues fingerings have no standard and the one source breaks
  // common rules (FINGERING_RESEARCH.md), so they are not shown.
};

const ARPEGGIO_KIND: Record<string, string> = {
  major: "arpeggio-major",
  minor: "arpeggio-minor",
  "dominant-7": "arpeggio-dominant7",
  "diminished-7": "arpeggio-diminished7",
};

const BY_KEY = new Map<string, FingeringRow>(FINGERING_ROWS.map((r) => [`${r[0]}|${r[1]}|${r[2]}|${r[3]}|${r[4]}`, r]));

export interface Fingering {
  /** One finger per note, ascending (low to high). */
  up: number[];
  /** One finger per note in playing order on the way down, when it differs from `up` reversed. */
  down: number[] | null;
  verified: boolean;
}

function lookup(kind: string, pc: number, inversion: number, hand: Hand, octaves: number): Fingering | null {
  const r = BY_KEY.get(`${kind}|${pc}|${inversion}|${hand === "left" ? "L" : "R"}|${octaves}`);
  if (!r) return null;
  return { up: [...r[5]].map(Number), down: r[6] ? [...r[6]].map(Number) : null, verified: r[7] === 1 };
}

/** Scale fingering for 1 or 2 octaves (index 0 = tonic … last = top tonic), or null. */
export function scaleFingering(key: Key, kind: ScaleKind, hand: Hand, octaves = 1): Fingering | null {
  const k = SCALE_KIND[kind];
  return k ? lookup(k, key.tonic, 0, hand, Math.min(2, Math.max(1, octaves))) : null;
}

/** Arpeggio fingering (root pitch class, chord quality id, inversion), or null. */
export function arpeggioFingering(rootPc: number, quality: string, inversion: number, hand: Hand, octaves = 1): Fingering | null {
  const k = ARPEGGIO_KIND[quality];
  return k ? lookup(k, ((rootPc % 12) + 12) % 12, inversion, hand, Math.min(2, Math.max(1, octaves))) : null;
}
