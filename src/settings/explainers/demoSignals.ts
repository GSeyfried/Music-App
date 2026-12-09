// Generated demo signals for the explainer visuals (SETTING_EXPLAINERS.md
// 1.4, 2). Deterministic: the same seed and time give the same value, so the
// pictures can be tested and every explainer shows the same "singer".
// No microphone, no engine, no audio.

import { acceptsAcousticHit } from "../../games/grooveLogic";

/** Pitch frames are 10 ms apart, like the engine's tracker hop. */
export const FRAME_MS = 10;

// ---- Deterministic noise ---------------------------------------------------

/** A hash of (seed, i) to [-1, 1]. Same inputs, same output. */
export function hashNoise(seed: number, i: number): number {
  let h = (Math.imul(seed | 0, 0x9e3779b1) ^ Math.imul(i | 0, 0x85ebca6b)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return (h >>> 0) / 0x7fffffff - 1;
}

/** Smooth value noise in [-1, 1]: `hashNoise` at integer points, cosine-interpolated. */
export function smoothNoise(seed: number, x: number): number {
  const i = Math.floor(x);
  const f = x - i;
  const w = (1 - Math.cos(f * Math.PI)) / 2;
  return hashNoise(seed, i) * (1 - w) + hashNoise(seed, i + 1) * w;
}

// ---- Stability: the engine tracker's measure, in TS ------------------------
// crates/voiceloop-analysis/src/tracker.rs: a median of the last 3 pitches;
// std dev × 100 of the last 25 medians; the window restarts on a jump of more
// than 0.8 semitones; at least 5 frames before a value.

export const MEDIAN_FRAMES = 3;
export const STABILITY_FRAMES = 25;
export const NOTE_CHANGE_SEMITONES = 0.8;
export const MIN_STABILITY_FRAMES = 5;

const median = (v: number[]) => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)];
export function stdDev(v: number[]): number {
  if (v.length === 0) return 0;
  const mean = v.reduce((s, x) => s + x, 0) / v.length;
  return Math.sqrt(v.reduce((s, x) => s + (x - mean) * (x - mean), 0) / v.length);
}

export class StabilityTracker {
  private recent: number[] = [];
  private window: number[] = [];

  /** Feed one pitch (MIDI, or null for an unpitched frame); returns { smoothed, stabilityCents }. */
  push(midi: number | null): { smoothed: number | null; stabilityCents: number | null } {
    if (midi === null) {
      this.recent = [];
      this.window = [];
      return { smoothed: null, stabilityCents: null };
    }
    if (this.recent.length === MEDIAN_FRAMES) this.recent.shift();
    this.recent.push(midi);
    const smoothed = median(this.recent);
    const last = this.window[this.window.length - 1];
    if (last !== undefined && Math.abs(smoothed - last) > NOTE_CHANGE_SEMITONES) this.window = [];
    if (this.window.length === STABILITY_FRAMES) this.window.shift();
    this.window.push(smoothed);
    return { smoothed, stabilityCents: this.window.length >= MIN_STABILITY_FRAMES ? stdDev(this.window) * 100 : null };
  }
}

// ---- Synthetic voice -------------------------------------------------------

export interface VoiceOptions {
  /** Target notes (MIDI), sung in turn, looping. */
  notes: number[];
  /** How long each note is held. */
  noteMs: number;
  /** Silence between notes (a breath), at the end of each note's time. */
  gapMs: number;
  vibratoCents: number;
  vibratoHz: number;
  /** Vibrato starts this long into a note. */
  vibratoDelayMs: number;
  driftCents: number;
  jitterCents: number;
  /** Attack scoop: starts up to ±scoopCents off and settles with this time constant. */
  settleMs: number;
  scoopCents: number;
  seed: number;
}

export const DEFAULT_VOICE: VoiceOptions = {
  notes: [60, 62, 64, 62],
  noteMs: 1600,
  gapMs: 200,
  vibratoCents: 25,
  vibratoHz: 5.5,
  vibratoDelayMs: 300,
  driftCents: 12,
  jitterCents: 4,
  settleMs: 120,
  scoopCents: 40,
  seed: 7,
};

export interface VoiceSample {
  /** Time in ms since the voice started. */
  t: number;
  /** The note being aimed at, or null during a breath. */
  target: number | null;
  /** The raw sung pitch (MIDI), or null during a breath. */
  midi: number | null;
  /** 0..1 periodicity: high while singing, low in the breath. */
  clarity: number;
}

/** The demo voice at time `t` ms. Pure and deterministic. */
export function voiceAt(o: VoiceOptions, t: number): VoiceSample {
  const cycle = o.notes.length * o.noteMs;
  const tc = ((t % cycle) + cycle) % cycle;
  const index = Math.floor(tc / o.noteMs);
  const into = tc - index * o.noteMs;
  const noteNo = Math.floor(t / o.noteMs);
  if (into >= o.noteMs - o.gapMs) return { t, target: null, midi: null, clarity: 0.1 };
  const target = o.notes[index];
  const scoop = (hashNoise(o.seed + 11, noteNo) * o.scoopCents * Math.exp(-into / Math.max(1, o.settleMs))) / 100;
  const ramp = into < o.vibratoDelayMs ? 0 : Math.min(1, (into - o.vibratoDelayMs) / 300);
  const vibrato = (ramp * o.vibratoCents * Math.sin((2 * Math.PI * o.vibratoHz * into) / 1000)) / 100;
  const drift = (smoothNoise(o.seed + 23, t / 900) * o.driftCents) / 100;
  const jitter = (hashNoise(o.seed + 37, Math.floor(t / FRAME_MS)) * o.jitterCents) / 100;
  return { t, target, midi: target + scoop + vibrato + drift + jitter, clarity: 0.92 + 0.06 * hashNoise(o.seed + 41, Math.floor(t / FRAME_MS)) };
}

export interface VoiceFrame extends VoiceSample {
  /** Median-of-3 pitch, as the engine reports it. */
  smoothed: number | null;
  stabilityCents: number | null;
}

/**
 * Runs the voice through the tracker's stability measure frame by frame.
 * `advanceTo(t)` returns the frames since the last call (capped, so a
 * backgrounded tab doesn't produce minutes of frames at once).
 */
export class VoiceRun {
  private next = 0;
  private tracker = new StabilityTracker();
  constructor(private readonly opts: VoiceOptions) {}

  advanceTo(t: number, maxFrames = 200): VoiceFrame[] {
    const out: VoiceFrame[] = [];
    if (t - this.next > maxFrames * FRAME_MS) this.next = Math.floor((t - maxFrames * FRAME_MS) / FRAME_MS) * FRAME_MS;
    while (this.next <= t) {
      const s = voiceAt(this.opts, this.next);
      const { smoothed, stabilityCents } = this.tracker.push(s.midi);
      out.push({ ...s, smoothed, stabilityCents });
      this.next += FRAME_MS;
    }
    return out;
  }
}

/** Cents from the nearest note: the needle reading of a tuner. */
export const centsOffNearest = (midi: number) => (midi - Math.round(midi)) * 100;
/** Cents from a given target note. */
export const centsOff = (midi: number, target: number) => (midi - target) * 100;

// ---- Synthetic drum hits ---------------------------------------------------

export interface HitOptions {
  /** Beats in the bar; hits fall on every `step` beats (0.5 = eighth notes). */
  beats: number;
  step: number;
  jitterMs: number;
  biasMs: number;
  /** Added on top of bias: an input delay (latency picture). */
  latencyMs: number;
  seed: number;
}

/** One bar of demo hits for bar number `bar`: when each expected hit actually lands (ms from the bar start). Pure. */
export function syntheticHits(o: HitOptions, bpm: number, bar: number): { beat: number; expectedMs: number; atMs: number }[] {
  const beatMs = 60_000 / bpm;
  const out: { beat: number; expectedMs: number; atMs: number }[] = [];
  let i = 0;
  for (let beat = 0; beat < o.beats - 1e-9; beat += o.step, i++) {
    const expectedMs = beat * beatMs;
    out.push({ beat, expectedMs, atMs: expectedMs + o.biasMs + o.latencyMs + hashNoise(o.seed + bar * 131, i) * o.jitterMs });
  }
  return out;
}

// ---- Synthetic level (room noise + bursts) ---------------------------------

export interface LevelOptions {
  floorDb: number;
  /** Peak level of the loud taps. */
  burstDb: number;
  /** Peak level of the soft swells (slow attack, should fail a rise test). */
  swellDb: number;
  periodMs: number;
  attackMs: number;
  decayMs: number;
  noiseDb: number;
  seed: number;
}

export const DEFAULT_LEVEL: LevelOptions = { floorDb: -48, burstDb: -10, swellDb: -22, periodMs: 700, attackMs: 4, decayMs: 120, noiseDb: 3, seed: 3 };

export interface LevelSample {
  t: number;
  db: number;
  /** "tap" (sharp, loud), "swell" (slow, medium), or null between. */
  event: "tap" | "swell" | null;
}

/** The level at `t` ms: a loud tap, then a slow swell, alternating, over room noise. Pure. */
export function levelAt(o: LevelOptions, t: number): LevelSample {
  const slot = Math.floor(t / o.periodMs);
  const into = t - slot * o.periodMs;
  const noise = o.floorDb + hashNoise(o.seed, Math.floor(t / FRAME_MS)) * o.noiseDb;
  const isTap = slot % 2 === 0;
  const peak = isTap ? o.burstDb + hashNoise(o.seed + 5, slot) * 3 : o.swellDb;
  const attack = isTap ? o.attackMs : o.periodMs * 0.4;
  const env = into < attack ? into / attack : Math.exp(-(into - attack) / (isTap ? o.decayMs : o.decayMs * 2));
  const signal = peak + 20 * Math.log10(Math.max(1e-4, env));
  // dB "sum" of noise and signal.
  const db = 10 * Math.log10(10 ** (noise / 10) + 10 ** (signal / 10));
  return { t, db, event: env > 0.05 ? (isTap ? "tap" : "swell") : null };
}

/** One demo attack as the onset detector reports it: its level and how far it rose over the background. */
export function levelEvent(o: LevelOptions, slot: number, lookbackMs = 60): { t: number; levelDb: number; riseDb: number; kind: "tap" | "swell" } {
  const isTap = slot % 2 === 0;
  const peakAt = slot * o.periodMs + (isTap ? o.attackMs : o.periodMs * 0.4);
  const levelDb = levelAt(o, peakAt).db;
  return { t: peakAt, levelDb, riseDb: levelDb - levelAt(o, peakAt - lookbackMs).db, kind: isTap ? "tap" : "swell" };
}

/** Whether the Groove drum input would count that attack (the real rule, grooveLogic.acceptsAcousticHit). */
export function passesGate(o: LevelOptions, slot: number, minLevelDb: number, minRiseDb: number): boolean {
  const e = levelEvent(o, slot);
  return acceptsAcousticHit(e.levelDb, e.riseDb, minLevelDb, minRiseDb);
}
