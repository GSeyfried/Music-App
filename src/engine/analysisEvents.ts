// Analysis wire types shared by the engine protocol and the feature type
// modules (practice/types, project/types). A leaf module: protocol.ts imports
// those feature types, so they must not import protocol.ts back (that was an
// import cycle). protocol.ts re-exports these.

/** One detected sung note (voiceloop-analysis note segmentation). */
export interface NoteEvent {
  startFrame: number;
  endFrame: number;
  note: number;
  midi: number;
  cents: number;
  stabilityCents: number;
  clarity: number;
  frames: number;
}

/** One acoustic attack (voiceloop-analysis onset detection). */
export interface Onset {
  frame: number;
  levelDb: number;
  riseDb: number;
}
