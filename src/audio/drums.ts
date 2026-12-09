import { getAppSetting } from "../settings/appSettings";
import { audioContext } from "./context";
import type { DrumLane, RhythmPattern } from "../games/grooveLogic";

let active: { stop(): void } | null = null;

/** The shared, self-healing Web Audio context (src/audio/context.ts). */
const audio = audioContext;

function hit(ac: AudioContext, output: AudioNode, lane: DrumLane, at: number, accent = false): OscillatorNode[] {
  const gain = ac.createGain();
  const strength = accent ? 1 : 0.72;
  gain.gain.setValueAtTime(strength, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + (lane === "kick" ? 0.34 : lane === "snare" ? 0.16 : 0.07));
  gain.connect(output);
  const oscillator = ac.createOscillator();
  oscillator.type = lane === "kick" ? "sine" : lane === "snare" ? "triangle" : "square";
  const startHz = lane === "kick" ? 155 : lane === "snare" ? 320 : 5_800;
  const endHz = lane === "kick" ? 68 : lane === "snare" ? 190 : 4_200;
  oscillator.frequency.setValueAtTime(startHz, at);
  oscillator.frequency.exponentialRampToValueAtTime(endHz, at + (lane === "hat" ? 0.05 : 0.12));
  oscillator.connect(gain);
  oscillator.start(at);
  oscillator.stop(at + 0.4);
  return [oscillator];
}

/** One metronome click: the downbeat accent, a beat, or a quieter subdivision tick. */
export type ClickKind = "accent" | "beat" | "sub";

function click(ac: AudioContext, output: AudioNode, at: number, downbeat: boolean | ClickKind): OscillatorNode {
  const kind: ClickKind = downbeat === true ? "accent" : downbeat === false ? "beat" : downbeat;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(kind === "accent" ? 0.34 : kind === "beat" ? 0.2 : 0.1, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
  gain.connect(output);
  const oscillator = ac.createOscillator();
  oscillator.type = "square";
  oscillator.frequency.value = kind === "accent" ? 1320 : kind === "beat" ? 980 : 760;
  oscillator.connect(gain);
  oscillator.start(at);
  oscillator.stop(at + 0.05);
  return oscillator;
}

export interface EchoSchedule {
  /** performance.now() corresponding to the first heard pattern hit. */
  patternStartMs: number;
  /** performance.now() at which the player should begin the remembered phrase. */
  playerStartMs: number;
  playerEndMs: number;
  stop(): void;
}

export interface EchoScheduleOptions {
  /** Keep a quarter-note guide sounding during the player's practice turn. */
  playerClick?: boolean;
}

/** Schedule count-in → heard phrase → count-in → silent player turn on one Web Audio clock. */
export function scheduleEchoRound(pattern: RhythmPattern, bpm: number, options: EchoScheduleOptions = {}): EchoSchedule {
  const beatSeconds = 60 / bpm;
  const leadBeats = 4;
  const betweenBeats = 1;
  const playerCountBeats = 4;
  const now = typeof performance === "undefined" ? 0 : performance.now();
  const ac = audio();
  const audioStart = ac ? ac.currentTime + 0.08 : 0;
  const patternStartSeconds = leadBeats * beatSeconds;
  const playerCountStartSeconds = patternStartSeconds + pattern.beats * beatSeconds + betweenBeats * beatSeconds;
  const playerStartSeconds = playerCountStartSeconds + playerCountBeats * beatSeconds;
  const performanceAudioStartMs = now + 80;
  const patternStartMs = performanceAudioStartMs + patternStartSeconds * 1000;
  const playerStartMs = performanceAudioStartMs + playerStartSeconds * 1000;
  const playerEndMs = playerStartMs + (pattern.beats + 0.75) * beatSeconds * 1000;

  if (!ac) return { patternStartMs, playerStartMs, playerEndMs, stop() {} };
  active?.stop();
  const master = ac.createGain();
  master.gain.value = getAppSetting("audio.previewVolume") * 0.8;
  master.connect(ac.destination);
  const oscillators: OscillatorNode[] = [];
  for (let beat = 0; beat < leadBeats; beat++) oscillators.push(click(ac, master, audioStart + beat * beatSeconds, beat === 0));
  for (const event of pattern.hits) oscillators.push(...hit(ac, master, event.lane, audioStart + patternStartSeconds + event.beat * beatSeconds, event.accent));
  for (let beat = 0; beat < playerCountBeats; beat++) {
    oscillators.push(click(ac, master, audioStart + playerCountStartSeconds + beat * beatSeconds, beat === 0));
  }
  if (options.playerClick) {
    for (let beat = 0; beat < pattern.beats; beat++) oscillators.push(click(ac, master, audioStart + playerStartSeconds + beat * beatSeconds, beat === 0));
  }
  const handle = {
    patternStartMs,
    playerStartMs,
    playerEndMs,
    stop() {
      const stopAt = ac.currentTime;
      master.gain.cancelScheduledValues(stopAt);
      master.gain.setTargetAtTime(0, stopAt, 0.015);
      for (const oscillator of oscillators) {
        try {
          oscillator.stop(stopAt + 0.05);
        } catch {
          // It already ended.
        }
      }
      if (active === handle) active = null;
    },
  };
  active = handle;
  return handle;
}

export interface BeatAttemptSchedule {
  /** performance.now() of the demo's first beat, when a demo plays. */
  demoStartMs: number | null;
  /** performance.now() of the attempt's first beat (after the count-in). */
  playerStartMs: number;
  /** performance.now() after the last attempt beat. */
  playerEndMs: number;
  stop(): void;
}

/**
 * Beat Lab: [demo bar(s) with clicks] → count-in bar → the attempt with clicks. Metronome:
 * "on" clicks through the attempt, "countIn" only counts in, "off" plays no clicks at all.
 * Without Web Audio the timeline is still returned, so the game keeps working silently.
 */
export function scheduleBeatAttempt(
  demo: RhythmPattern | null,
  attemptBeats: number,
  beatsPerBar: number,
  bpm: number,
  metronome: "on" | "countIn" | "off",
): BeatAttemptSchedule {
  const beatSeconds = 60 / bpm;
  const now = typeof performance === "undefined" ? 0 : performance.now();
  const leadMs = 80;
  const demoBeats = demo ? demo.beats : 0;
  const countInBeats = beatsPerBar;
  const demoStartSeconds = 0;
  const countInStartSeconds = demoBeats * beatSeconds;
  const playerStartSeconds = countInStartSeconds + countInBeats * beatSeconds;
  const demoStartMs = demo ? now + leadMs : null;
  const playerStartMs = now + leadMs + playerStartSeconds * 1000;
  const playerEndMs = playerStartMs + attemptBeats * beatSeconds * 1000;
  const ac = audio();
  if (!ac) return { demoStartMs, playerStartMs, playerEndMs, stop() {} };
  active?.stop();
  const audioStart = ac.currentTime + leadMs / 1000;
  const master = ac.createGain();
  master.gain.value = getAppSetting("audio.previewVolume") * 0.8;
  master.connect(ac.destination);
  const nodes: OscillatorNode[] = [];
  if (demo) {
    for (let beat = 0; beat < demoBeats; beat++) if (metronome !== "off") nodes.push(click(ac, master, audioStart + demoStartSeconds + beat * beatSeconds, beat % beatsPerBar === 0));
    for (const event of demo.hits) nodes.push(...hit(ac, master, event.lane, audioStart + demoStartSeconds + event.beat * beatSeconds, event.accent));
  }
  // The count-in always clicks unless the metronome is fully off.
  if (metronome !== "off") for (let beat = 0; beat < countInBeats; beat++) nodes.push(click(ac, master, audioStart + countInStartSeconds + beat * beatSeconds, beat === 0));
  if (metronome === "on") for (let beat = 0; beat < attemptBeats; beat++) nodes.push(click(ac, master, audioStart + playerStartSeconds + beat * beatSeconds, beat % beatsPerBar === 0));
  const handle = {
    demoStartMs,
    playerStartMs,
    playerEndMs,
    stop() {
      const stopAt = ac.currentTime;
      master.gain.cancelScheduledValues(stopAt);
      master.gain.setTargetAtTime(0, stopAt, 0.015);
      for (const node of nodes) {
        try {
          node.stop(stopAt + 0.05);
        } catch {
          // It already ended.
        }
      }
      if (active === handle) active = null;
    },
  };
  active = handle;
  return handle;
}

/**
 * Play a list of clicks (seconds from now, with their kind) on the same click
 * sound the games use; the setting-details metronome explainer (E4) plays
 * its plan through this. Replaces whatever drums/clicks were playing.
 */
export function playClickTrack(clicks: readonly { at: number; kind: ClickKind }[]): { stop(): void; seconds: number } | null {
  const ac = audio();
  if (!ac || clicks.length === 0) return null;
  active?.stop();
  const master = ac.createGain();
  master.gain.value = getAppSetting("audio.previewVolume") * 0.8;
  master.connect(ac.destination);
  const start = ac.currentTime + 0.06;
  const nodes = clicks.map((c) => click(ac, master, start + c.at, c.kind));
  const handle = {
    seconds: Math.max(...clicks.map((c) => c.at)) + 0.1,
    stop() {
      const stopAt = ac.currentTime;
      master.gain.cancelScheduledValues(stopAt);
      master.gain.setTargetAtTime(0, stopAt, 0.015);
      for (const node of nodes) {
        try { node.stop(stopAt + 0.05); } catch { /* already ended */ }
      }
      if (active === handle) active = null;
    },
  };
  active = handle;
  return handle;
}

/** Immediate pad feedback; it is never routed into the recorded mix. */
export function playDrumHit(lane: DrumLane): void {
  const ac = audio();
  if (!ac) return;
  const master = ac.createGain();
  master.gain.value = getAppSetting("audio.previewVolume") * 0.65;
  master.connect(ac.destination);
  hit(ac, master, lane, ac.currentTime + 0.005);
}

/** Preview a complete generated phrase without entering a scored round. */
export function playBeatPattern(pattern: RhythmPattern, bpm: number): { stop(): void; seconds: number } | null {
  const ac = audio();
  if (!ac) return null;
  active?.stop();
  const master = ac.createGain();
  master.gain.value = getAppSetting("audio.previewVolume") * 0.8;
  master.connect(ac.destination);
  const start = ac.currentTime + 0.06;
  const beatSeconds = 60 / bpm;
  const seconds = pattern.beats * beatSeconds;
  const oscillators = pattern.hits.flatMap((event) => hit(ac, master, event.lane, start + event.beat * beatSeconds, event.accent));
  const handle = {
    seconds,
    stop() {
      const stopAt = ac.currentTime;
      master.gain.cancelScheduledValues(stopAt);
      master.gain.setTargetAtTime(0, stopAt, 0.015);
      for (const oscillator of oscillators) {
        try { oscillator.stop(stopAt + 0.05); } catch { /* already ended */ }
      }
      if (active === handle) active = null;
    },
  };
  active = handle;
  return handle;
}
