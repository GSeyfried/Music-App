import { getAppSetting } from "../settings/appSettings";
import type { DrumLane, RhythmPattern } from "../games/grooveLogic";

let context: AudioContext | null = null;
let active: { stop(): void } | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || typeof window.AudioContext !== "function") return null;
  context ??= new window.AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

function hit(ac: AudioContext, output: AudioNode, lane: DrumLane, at: number, accent = false): OscillatorNode[] {
  const gain = ac.createGain();
  const strength = accent ? 1 : 0.72;
  gain.gain.setValueAtTime(strength, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + (lane === "low" ? 0.34 : 0.16));
  gain.connect(output);
  const oscillator = ac.createOscillator();
  oscillator.type = lane === "low" ? "sine" : "triangle";
  oscillator.frequency.setValueAtTime(lane === "low" ? 155 : 320, at);
  oscillator.frequency.exponentialRampToValueAtTime(lane === "low" ? 68 : 190, at + 0.12);
  oscillator.connect(gain);
  oscillator.start(at);
  oscillator.stop(at + 0.4);
  return [oscillator];
}

function click(ac: AudioContext, output: AudioNode, at: number, downbeat: boolean): OscillatorNode {
  const gain = ac.createGain();
  gain.gain.setValueAtTime(downbeat ? 0.34 : 0.2, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
  gain.connect(output);
  const oscillator = ac.createOscillator();
  oscillator.type = "square";
  oscillator.frequency.value = downbeat ? 1320 : 980;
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

/** Schedule count-in → heard phrase → count-in → silent player turn on one Web Audio clock. */
export function scheduleEchoRound(pattern: RhythmPattern, bpm: number): EchoSchedule {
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

/** Immediate pad feedback; it is never routed into the recorded mix. */
export function playDrumHit(lane: DrumLane): void {
  const ac = audio();
  if (!ac) return;
  const master = ac.createGain();
  master.gain.value = getAppSetting("audio.previewVolume") * 0.65;
  master.connect(ac.destination);
  hit(ac, master, lane, ac.currentTime + 0.005);
}
