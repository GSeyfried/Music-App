// Wiki category for each glossary term that has no article of its own (it gets a generated
// "term/<id>" article). Terms an article claims (WikiArticle.terms) open that article instead.
// The wiki test checks every unclaimed term is listed here.

import type { WikiCategory } from "../types";

export const TERM_CATEGORY: Record<string, WikiCategory> = {
  enharmonic: "pitch",
  accidental: "pitch",
  "half-step": "pitch",
  "whole-step": "pitch",
  "middle-c": "pitch",
  "ledger-line": "pitch",
  tonic: "scales",
  degree: "scales",
  "relative-key": "scales",
  pentatonic: "scales",
  "blue-note": "scales",
  root: "harmony",
  bass: "harmony",
  inversion: "harmony",
  "slash-chord": "harmony",
};
