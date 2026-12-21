// Simulated engine for the browser, development, and tests. It sits behind
// the same EngineTransport interface as the native Tauri engine and emits
// the same event JSON, but nothing here touches real audio: the "voice" is a
// scripted melody and the looper only tracks state. The UI labels it clearly.
//
// The looper rules are a simplified re-statement of
// crates/voiceloop-engine/src/looper/processor.rs (not a port of its DSP).

import {
  DEFAULT_TRACK_LOOP,
  LOOP_RATIOS,
  defaultTransport,
  type AudioDevice,
  type TrackLoop,
  type TransportState,
} from "../models/domain";
import { DEFAULT_AUDIO_CONFIG, LAYER_SUMMARY_BINS } from "./protocol";
import { MockPractice } from "../practice/mockPractice";
import { MockScore } from "../score/mockScore";
import { MockArrangement, resamplePeaks } from "../produce/mockArrangement";
import { MockNoise } from "../noise/mockNoise";
import { emptyChain, normalizeChain, validateChain, type EffectChain } from "../effects/types";
import type { OpKind, OpResult, ProjectInfo, ProjectRequest } from "../project/types";
import type {
  AnalysisConfig,
  AudioConfig,
  AudioSettings,
  CalibrationOutcome,
  ChordEvent,
  ChordLabel,
  ChordNote,
  DeviceInfo,
  DeviceList,
  EngineWarning,
  MidiEvent,
  MidiMessage,
  MidiPortInfo,
  MonitorConfig,
  OutputRoute,
  EngineError,
  EngineEvent,
  EngineStatus,
  EngineTransport,
  InputNeeds,
  InputReason,
  InputRoute,
  InputStatus,
  LevelReading,
  LooperCommand,
  LooperNotice,
  LooperState,
  MusicalPosition,
  NoteEvent,
  PitchFrame,
  RejectReason,
  TrackSnapshot,
  TrackState,
  Unpitched,
} from "./protocol";

export interface MockOptions {
  sampleRate?: number;
  tracks?: number;
  /** Run on a 33 ms timer while input is started. Tests pass false and call tick(). */
  realtime?: boolean;
  seed?: number;
  /** Returned by `startup_warnings` (e.g. a settingsProblem to exercise the UI). */
  startupWarnings?: EngineWarning[];
  /** Most tracks addTrack can reach (default 16, like the engine). */
  trackCapacity?: number;
}


const range = (channels: number, minBuf: number, maxBuf: number, format = "f32") => ({
  channels,
  minSampleRate: 44_100,
  maxSampleRate: 96_000,
  sampleFormat: format,
  minBufferSize: minBuf,
  maxBufferSize: maxBuf,
});

/** The simulated hardware. Ids equal names, like the engine today (D-008). */
const MOCK_INPUTS: DeviceInfo[] = [
  {
    id: "mock-mic",
    name: "Simulated microphone",
    host: "Simulated",
    direction: "input",
    isDefault: true,
    defaultFormat: { sampleRate: 48_000, channels: 1, sampleFormat: "f32" },
    maxChannels: 1,
    sampleRates: [44_100, 48_000],
    configs: [range(1, 64, 2048)],
  },
  {
    id: "mock-interface",
    name: "Simulated interface (2 in)",
    host: "Simulated",
    direction: "input",
    isDefault: false,
    defaultFormat: { sampleRate: 48_000, channels: 2, sampleFormat: "i16" },
    maxChannels: 2,
    sampleRates: [44_100, 48_000, 96_000],
    configs: [range(2, 32, 4096, "i16")],
  },
];

const MOCK_OUTPUTS: DeviceInfo[] = [
  {
    id: "mock-speakers",
    name: "Simulated speakers",
    host: "Simulated",
    direction: "output",
    isDefault: true,
    defaultFormat: { sampleRate: 48_000, channels: 2, sampleFormat: "f32" },
    maxChannels: 2,
    sampleRates: [44_100, 48_000],
    configs: [range(2, 64, 2048)],
  },
  {
    id: "mock-interface-out",
    name: "Simulated interface (4 out)",
    host: "Simulated",
    direction: "output",
    isDefault: false,
    defaultFormat: { sampleRate: 48_000, channels: 4, sampleFormat: "i16" },
    maxChannels: 4,
    sampleRates: [44_100, 48_000, 96_000],
    configs: [range(4, 32, 4096, "i16")],
  },
];

const MOCK_MIDI_PORTS = [
  { id: "mock-keys", name: "Simulated keyboard" },
  { id: "mock-pads", name: "Simulated pad controller" },
];

const ARPEGGIO = [60, 64, 67, 72, 67, 64];
const CALIBRATION_SECONDS = 2.5;

const POOL_LAYERS = 8;
/** Mirrors the Rust default `track_capacity` (= looper::MAX_TRACKS = 16). */
export const MOCK_TRACK_CAPACITY = 16;
const MAX_LAYERS_PER_TRACK = 6;
const MAX_LOOP_SECONDS = 30;
const TICK_MS = 33;
/** DuplicateTrack copy speed in loop frames per audio frame (the engine copies CHUNK_FRAMES per callback). */
const COPY_SPEED = 16;
const HOP_SECONDS = 0.01;
/** Pitch frames lag the input by the analysis window + hop (about 45 ms). */
const ANALYSIS_LATENCY_SECONDS = 0.045;

type RecKind = "firstTake" | "newLoop" | "overdub";
interface Recording {
  kind: RecKind;
  start: number;
  end: number | null;
}
interface MockTrack {
  layers: number;
  redo: number;
  offsets: number[];
  redoOffsets: number[];
  muted: boolean;
  solo: boolean;
  playing: boolean;
  gain: number;
  rec: Recording | null;
  loop: TrackLoop;
  /** Own clock for Bars / Multiple / Free tracks; song tracks use the shared song clock. */
  clock: { period: number; origin: number } | null;
  /** DuplicateTrack: frames still to copy; the track reports `busy` until zero. */
  copyFramesLeft: number;
  /** Effect chain (effects README); a track setting like `loop`, kept by Clear. */
  effects: EffectChain;
  /** FreezeTrack: what the frozen base layer replaced, restored by Undo (old layers stay reserved). */
  frozen: { layers: number; offsets: number[]; redo: number; redoOffsets: number[]; effects: EffectChain } | null;
}

/** [MIDI note or null for a rest, seconds]. Null with "noise" = unpitched breath. */
type Step = { midi: number | null; seconds: number; noise?: boolean };
const MELODY: Step[] = [
  { midi: 57, seconds: 0.55 },
  { midi: 60, seconds: 0.5 },
  { midi: 64, seconds: 0.7 },
  { midi: null, seconds: 0.3 },
  { midi: 62, seconds: 0.45 },
  { midi: 60, seconds: 0.45 },
  { midi: 57, seconds: 0.9 },
  { midi: null, seconds: 0.25, noise: true },
  { midi: null, seconds: 0.35 },
  { midi: 64, seconds: 0.4 },
  { midi: 67, seconds: 0.4 },
  { midi: 69, seconds: 1.1 },
  { midi: null, seconds: 0.6 },
];
const MELODY_SECONDS = MELODY.reduce((s, x) => s + x.seconds, 0);

/**
 * Simulated backing chords (as if a guitar played under the voice): name,
 * root, quality, MIDI voicing, seconds. Null = nothing chord-like sounding.
 */
type ChordStep = { label: ChordLabel | null; midis: number[]; seconds: number };
const CHORDS: ChordStep[] = [
  { label: { root: 9, quality: "minor", bass: 9, name: "Am" }, midis: [57, 60, 64], seconds: 2.2 },
  { label: { root: 5, quality: "major", bass: 5, name: "F" }, midis: [53, 57, 60], seconds: 2.0 },
  { label: { root: 0, quality: "major", bass: 4, name: "C/E" }, midis: [52, 55, 60], seconds: 1.6 },
  { label: { root: 7, quality: "dominant7", bass: 7, name: "G7" }, midis: [55, 59, 62, 65], seconds: 2.2 },
  { label: null, midis: [], seconds: 0.8 },
];
const CHORDS_SECONDS = CHORDS.reduce((s, x) => s + x.seconds, 0);
const ALTERNATIVES: Record<string, string[]> = {
  Am: ["C", "Am7", "F"],
  F: ["Dm", "Am", "Fmaj7"],
  "C/E": ["Em", "Am", "C"],
  G7: ["Bdim", "G", "Dm"],
};
/** Mirrors the engine defaults (analysis.chords.*): 8192-sample block, 2048 hop, ≤ 4 Hz refresh. */
const CHORD_BLOCK = 8192;
const CHORD_HOP = 2048;
const CHORD_REFRESH_SECONDS = 0.25;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const toDb = (amp: number) => (amp > 1e-6 ? 20 * Math.log10(amp) : -120);
const stdDev = (xs: number[]) => {
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  return Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length);
};
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

export function validateTransport(t: TransportState): string | null {
  const ts = t.timeSignature;
  if (!(Number.isFinite(t.bpm) && t.bpm >= 20 && t.bpm <= 400)) return "bpm must be between 20 and 400";
  const pow2 = Number.isInteger(ts.denominator) && ts.denominator > 0 && (ts.denominator & (ts.denominator - 1)) === 0;
  if (!(ts.numerator >= 1 && ts.numerator <= 32 && pow2 && ts.denominator <= 64)) {
    return "time signature must be 1-32 over a power of two up to 64";
  }
  if (!(t.metronome.subdivision >= 1 && t.metronome.subdivision <= 8)) return "subdivision must be 1-8";
  if (t.metronome.countInBars > 8 || t.metronome.countInBars < 0) return "count-in must be 0-8 bars";
  if (!Number.isFinite(t.metronome.gainDb) || t.metronome.gainDb > 12) {
    return "metronome gain must be finite and at most +12 dB";
  }
  const beats = t.loopLength.bars * ts.numerator + t.loopLength.beats;
  if (t.loopLength.bars > 256 || t.loopLength.beats > 64 || beats === 0) {
    return "loop length must be at least one beat and at most 256 bars";
  }
  return null;
}

/** Mirrors the engine's SetTrackLoop validation (invalid settings fail the call itself). */
export function validateTrackLoop(l: TrackLoop): string | null {
  if (!["song", "bars", "multiple", "free"].includes(l.mode)) return "unknown loop mode";
  if (!(LOOP_RATIOS as readonly number[]).includes(l.ratio)) return `ratio must be one of ${LOOP_RATIOS.join(", ")}`;
  if (!(Number.isInteger(l.bars) && Number.isInteger(l.beats) && l.bars >= 0 && l.beats >= 0)) {
    return "bars and beats must be whole numbers";
  }
  if (l.bars + l.beats < 1 || l.bars > 256 || l.beats > 64) return "loop length must be at least one beat and at most 256 bars";
  if (!(Number.isInteger(l.countInBars) && l.countInBars >= 0 && l.countInBars <= 8)) return "count-in must be 0-8 bars";
  return null;
}

const cloneChain = (c: EffectChain): EffectChain => JSON.parse(JSON.stringify(c)) as EffectChain;

export function musicalPosition(t: TransportState, frame: number): MusicalPosition {
  const subsPerBeat = Math.max(1, t.metronome.subdivision);
  const perBar = t.timeSignature.numerator;
  const framesPerSub = (t.sampleRate * 60) / t.bpm / subsPerBeat;
  const subs = frame / framesPerSub;
  const subWhole = Math.floor(subs);
  const beats = Math.floor(subWhole / subsPerBeat);
  const bar = Math.floor(beats / perBar);
  return {
    bar: bar + 1,
    beat: beats - bar * perBar + 1,
    subdivision: subWhole - beats * subsPerBeat + 1,
    fraction: subs - subWhole,
  };
}

export class MockEngine implements EngineTransport {
  readonly kind = "mock" as const;

  private handlers = new Set<(event: unknown) => void>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly realtime: boolean;
  private readonly rand: () => number;
  private sampleRate: number;
  private readonly startupWarningList: EngineWarning[];
  private readonly trackCapacity: number;

  private capturing = false;
  private deviceId = "mock-mic";
  private analysisEnabled = true;
  private inputRoute: InputRoute = { type: "mixAll" };
  private outputDeviceId = "mock-speakers";
  private outputRoute: OutputRoute = { type: "pair", left: 0, right: 1 };
  private monitor: MonitorConfig = { enabled: false, gain: 1 };
  private bufferSize: number | null = null;
  private audioConfig: AudioConfig = DEFAULT_AUDIO_CONFIG;
  private latencySet = false;
  private midiOpen = new Set<string>();
  private hostSeconds = 0;
  private midiNextAt = 0;
  private midiStep = 0;
  private calibrationPending: { remaining: number; apply: boolean } | null = null;
  // Mic only when needed: the simulated input always runs; only the reported state follows the needs.
  private micReasons: InputReason[] = [];
  private micHoldMs = 10_000;
  private diagnosticsAccum = 0;
  private tuning = 440;
  private nextProjectOp = 1;
  private project: ProjectInfo = {
    id: "mock-project",
    name: "Untitled",
    path: null,
    sampleRate: 48_000,
    trackNames: ["Track 1", "Track 2"],
    midiClips: [[], []],
    pendingLoad: false,
    unsavedChanges: false,
    recoveryDir: null,
  };

  // Input clock and the simulated voice.
  private inputFrame = 0;
  private nextHop = 0;
  private recentMidi: number[] = [];
  private noteFrames: { frame: number; midi: number; clarity: number }[] = [];
  private noteIndex = -1;
  private noteDetune = 0;
  // Simulated chord stream.
  private chordsEnabled = true;
  private nextChordHop = CHORD_BLOCK;
  private chordSent: { name: string | null; frame: number } | null = null;

  // Looper.
  private run: LooperState["run"] = "stopped";
  private t = 0;
  private origin = 0;
  private countInLeft = 0;
  private period: number | null = null;
  /** Multiple mode: the base loop the first Multiple take set. */
  private base: { period: number; origin: number } | null = null;
  private transport: TransportState;
  private tracks: MockTrack[];
  private free = POOL_LAYERS;
  private latency = 0;
  /** Envelopes of audio loaded from PRODUCE, by "track:layer". */
  private loadedBins = new Map<string, number[]>();
  /** Simulated Practice Lab (src/practice/mockPractice.ts). */
  readonly practice = new MockPractice({
    capturing: () => this.capturing,
    sampleRate: () => this.sampleRate,
    transport: () => this.transport,
    looperAvailable: () => this.capturing,
    looperRunning: () => this.run === "running" || this.run === "countIn",
    play: () => this.looperCommand({ type: "play" }),
    emit: (e) => this.emit(e),
  });

  /** Simulated music library and score follower (src/score/mockScore.ts). */
  readonly score = new MockScore({ emit: (e) => this.emit(e) });

  /** Simulated PRODUCE arrangement (src/produce/mockArrangement.ts). */
  readonly arrangement = new MockArrangement({
    sampleRate: () => this.sampleRate,
    looperTracks: () =>
      this.capturing
        ? this.tracks.map((tr) => ({
            layers: tr.layers,
            period: this.trackPeriod(tr),
            offsets: [...tr.offsets],
            gain: tr.gain,
            effects: cloneChain(tr.effects),
          }))
        : null,
    layerBins: (track, layer) => this.layerBins(track, layer),
    loadIntoLooper: (track, frames, bins, effects) => this.loadIntoLooper(track, frames, bins, effects),
    stopLooper: () => {
      if (this.capturing && this.run !== "stopped") {
        this.stop();
        this.emit({ type: "looper", payload: this.looperState() });
      }
    },
    markUnsaved: () => {
      this.project = { ...this.project, unsavedChanges: true };
    },
    emit: (e) => this.emit(e),
  });

  /** Simulated noise reduction (src/noise/mockNoise.ts). */
  readonly noise: MockNoise;
  /** Tracks with a take in progress and their layer count before it (noise auto-apply). */
  private noiseTakes = new Map<number, number>();

  constructor(options: MockOptions = {}) {
    // Tests drive the scripted score performance with `score.step()`.
    if (options.realtime === false) this.score.autoPlayMs = 0;
    this.noise = new MockNoise({
      realtime: options.realtime ?? true,
      sampleRate: () => this.sampleRate,
      audioOn: () => this.capturing,
      layerCount: (track) => this.tracks[track]?.layers ?? 0,
      markUnsaved: () => {
        this.project = { ...this.project, unsavedChanges: true };
      },
      emit: (e) => this.emit(e),
    });
    this.sampleRate = options.sampleRate ?? 48_000;
    this.realtime = options.realtime ?? true;
    this.rand = mulberry32(options.seed ?? 7);
    this.startupWarningList = options.startupWarnings ?? [];
    this.trackCapacity = options.trackCapacity ?? MOCK_TRACK_CAPACITY;
    this.transport = { ...defaultTransport, sampleRate: this.sampleRate };
    this.tracks = Array.from({ length: options.tracks ?? 2 }, () => this.emptyTrack());
  }

  // ---- EngineTransport -------------------------------------------------------

  async subscribe(handler: (event: unknown) => void): Promise<() => void> {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  async invoke(command: string, args: Record<string, unknown> = {}): Promise<unknown> {
    switch (command) {
      case "list_input_devices":
        return this.devices();
      case "engine_status":
        return this.status();
      case "start_input":
        return this.startInput((args.deviceId as string | null) ?? null);
      case "stop_input":
        return this.stopInput();
      case "looper_command":
        return this.looperCommand(args.command as LooperCommand);
      case "set_analysis_config":
        return this.setAnalysisConfig(args.config as AnalysisConfig);
      case "set_input_route":
        return this.setInputRoute(args.route as InputRoute);
      case "list_audio_devices":
        return { host: "Simulated", inputs: MOCK_INPUTS, outputs: MOCK_OUTPUTS } satisfies DeviceList;
      case "start_audio":
        return this.startAudio((args.config ?? {}) as Partial<AudioConfig>);
      case "set_output_route":
        return this.setOutputRoute(args.route as OutputRoute);
      case "set_monitor":
        return this.setMonitor(args.monitor as MonitorConfig);
      case "list_midi_inputs":
        return this.midiPorts();
      case "open_midi_input":
        return this.openMidi(String(args.portId));
      case "close_midi_input":
        return this.closeMidi(String(args.portId));
      case "get_audio_settings":
        return this.audioSettings();
      case "save_audio_settings":
        return null;
      case "startup_warnings":
        return [...this.startupWarningList];
      case "start_latency_calibration":
        return this.startCalibration(Boolean(args.apply));
      case "project_command":
        return this.projectCommand(args.request as ProjectRequest);
      case "preview_play":
        // No simulated output device: previews use the browser's Web Audio piano.
        throw { kind: "invalid", message: "the simulated engine has no audio output" } satisfies EngineError;
      case "preview_stop":
        return null;
      // The simulator has no MIDI output ports.
      case "midi_out_list":
        return [];
      case "midi_out_status":
        return { port: null, waitingFor: null, sounding: 0, sendErrors: 0 };
      case "midi_out_close":
      case "midi_out_stop":
      case "midi_out_schedule":
      case "midi_out_test_note":
        return null;
      case "midi_out_open":
        throw { kind: "deviceNotFound", message: "the simulated engine has no MIDI outputs" } satisfies EngineError;
      case "set_input_needs": {
        const needs = args.needs as InputNeeds;
        this.micReasons = needs.reasons.filter((r) => r !== "record" && r !== "monitor" && r !== "calibration");
        if (needs.holdMs !== undefined) this.micHoldMs = needs.holdMs;
        const status = this.status();
        this.emit({ type: "status", payload: status });
        return status;
      }
      case "find_recovery":
        return null;
      case "discard_recovery":
        return null;

      default:
        if (command.startsWith("arrangement_")) {
          const result = this.arrangement.invoke(command, args);
          if (command === "arrangement_play") this.ensureTimer();
          return result;
        }
        if (command.startsWith("practice_")) return this.practice.invoke(command, args);
        if (command.startsWith("library_") || command.startsWith("score_")) return this.score.invoke(command, args);
        if (command.startsWith("noise_") || command === "set_layer_noise_reduction" || command === "set_noise_config") {
          return this.noise.invoke(command, args);
        }
        throw { kind: "invalid", message: `the simulated engine has no command "${command}"` } satisfies EngineError;
    }
  }

  /** Push any event to subscribers (used by tests and for demoing error states). */
  emit(event: EngineEvent): void {
    for (const h of [...this.handlers]) h(event);
  }

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.handlers.clear();
  }

  // ---- Commands ----------------------------------------------------------------

  private devices(): AudioDevice[] {
    return MOCK_INPUTS.map((d) => ({
      id: d.id,
      name: d.name,
      host: d.host,
      direction: "input" as const,
      isDefault: d.isDefault,
      defaultSampleRate: d.defaultFormat?.sampleRate ?? null,
      defaultChannels: d.maxChannels,
      sampleFormat: d.defaultFormat?.sampleFormat ?? null,
    }));
  }

  private inputChannels(): number {
    return MOCK_INPUTS.find((d) => d.id === this.deviceId)?.maxChannels ?? 1;
  }

  private outputChannels(): number {
    return MOCK_OUTPUTS.find((d) => d.id === this.outputDeviceId)?.maxChannels ?? 2;
  }

  // ---- Hardware I/O -------------------------------------------------------------

  private findDevice(list: DeviceInfo[], want: string | null, policy: AudioConfig["missingDevice"], what: string): DeviceInfo {
    const fallback = list.find((d) => d.isDefault) ?? list[0];
    if (!want) return fallback;
    const found = list.find((d) => d.id === want || d.name === want);
    if (found) return found;
    if (policy === "useDefault") {
      this.emit({
        type: "warning",
        payload: { kind: "deviceFallback", message: `${what} "${want}" is not connected; using ${fallback.name}.` },
      });
      return fallback;
    }
    throw { kind: "deviceNotFound", message: want } satisfies EngineError;
  }

  private startAudio(partial: Partial<AudioConfig>): EngineStatus {
    const config: AudioConfig = { ...DEFAULT_AUDIO_CONFIG, ...partial };
    this.validateMonitor(config.monitor);
    const input = this.findDevice(MOCK_INPUTS, config.inputDevice, config.missingDevice, "Input");
    const output = this.findDevice(MOCK_OUTPUTS, config.outputDevice, config.missingDevice, "Output");
    let rate = config.sampleRate;
    if (rate === null) {
      rate = [48_000, 44_100, 96_000].find((r) => input.sampleRates.includes(r) && output.sampleRates.includes(r)) ?? 48_000;
    } else if (!output.sampleRates.includes(rate) || !input.sampleRates.includes(rate)) {
      // Simplified: the engine runs metering-only when only the input lacks the rate.
      throw { kind: "unsupportedFormat", message: `${rate} Hz is not supported by this device pair` } satisfies EngineError;
    }
    const adjustments: string[] = [];
    let buffer = config.bufferSize;
    if (buffer !== null) {
      const lo = Math.max(16, input.configs[0]?.minBufferSize ?? 16, output.configs[0]?.minBufferSize ?? 16);
      const hi = Math.min(4096, input.configs[0]?.maxBufferSize ?? 4096, output.configs[0]?.maxBufferSize ?? 4096);
      const clamped = Math.min(hi, Math.max(lo, Math.round(buffer)));
      if (clamped !== buffer) adjustments.push(`buffer ${buffer} → ${clamped} frames`);
      buffer = clamped;
    }
    if (this.capturing) this.stopInput();
    this.sampleRate = rate;
    this.transport = { ...this.transport, sampleRate: rate };
    this.bufferSize = buffer;
    this.outputDeviceId = output.id;
    this.monitor = { ...config.monitor };
    this.audioConfig = config;
    this.inputRoute = config.inputRoute;
    this.outputRoute = config.outputRoute;
    if (!this.routeFits(this.inputRoute, input.maxChannels)) {
      adjustments.push("input route → Mix all");
      this.inputRoute = { type: "mixAll" };
    }
    if (!this.outputRouteFits(this.outputRoute)) {
      adjustments.push("output route → 1/2");
      this.outputRoute = { type: "pair", left: 0, right: 1 };
    }
    const status = this.startInput(input.id, false);
    if (adjustments.length) {
      this.emit({ type: "warning", payload: { kind: "configAdjusted", message: `Adjusted to fit the device: ${adjustments.join(", ")}.` } });
    }
    return status;
  }

  private routeFits(route: InputRoute, n: number): boolean {
    return (
      route.type === "mixAll" ||
      (route.type === "mono" && route.channel < n) ||
      (route.type === "stereoSum" && route.left < n && route.right < n)
    );
  }

  private outputRouteFits(route: OutputRoute): boolean {
    const n = this.outputChannels();
    return route.type === "all" || (route.type === "mono" && route.channel < n) || (route.type === "pair" && route.left < n && route.right < n);
  }

  private emitStatus(): EngineStatus {
    const status = this.status();
    this.emit({ type: "status", payload: status });
    return status;
  }

  private setOutputRoute(route: OutputRoute): EngineStatus {
    const ok = (c: number) => Number.isInteger(c) && c >= 0 && c < 32;
    if ((route.type === "mono" && !ok(route.channel)) || (route.type === "pair" && !(ok(route.left) && ok(route.right)))) {
      throw { kind: "invalid", message: "channel out of range" } satisfies EngineError;
    }
    const fits = this.outputRouteFits(route);
    this.outputRoute = fits ? route : { type: "pair", left: 0, right: 1 };
    this.audioConfig = { ...this.audioConfig, outputRoute: this.outputRoute };
    if (!fits) {
      this.emit({ type: "warning", payload: { kind: "configAdjusted", message: `The output has ${this.outputChannels()} channels; using 1/2.` } });
    }
    return this.emitStatus();
  }

  private validateMonitor(m: MonitorConfig): void {
    if (!m || typeof m.enabled !== "boolean" || !Number.isFinite(m.gain) || m.gain < 0 || m.gain > 2) {
      throw { kind: "invalid", message: "monitor gain must be between 0 and 2" } satisfies EngineError;
    }
  }

  private setMonitor(m: MonitorConfig): EngineStatus {
    this.validateMonitor(m);
    this.monitor = { ...m };
    this.audioConfig = { ...this.audioConfig, monitor: this.monitor };
    return this.emitStatus();
  }

  private midiPorts(): MidiPortInfo[] {
    return MOCK_MIDI_PORTS.map((p) => ({ ...p, open: this.midiOpen.has(p.id) }));
  }

  private openMidi(portId: string): MidiPortInfo {
    const port = MOCK_MIDI_PORTS.find((p) => p.id === portId || p.name === portId);
    if (!port) throw { kind: "deviceNotFound", message: portId } satisfies EngineError;
    this.midiOpen.add(port.id);
    this.emit({ type: "midiPorts", payload: this.midiPorts() });
    this.ensureTimer();
    return { ...port, open: true };
  }

  private closeMidi(portId: string): null {
    const port = MOCK_MIDI_PORTS.find((p) => p.id === portId || p.name === portId);
    if (!port || !this.midiOpen.has(port.id)) {
      throw { kind: "invalid", message: `MIDI port "${portId}" is not open` } satisfies EngineError;
    }
    this.midiOpen.delete(port.id);
    this.emit({ type: "midiPorts", payload: this.midiPorts() });
    this.stopTimerIfIdle();
    return null;
  }

  private audioSettings(): AudioSettings {
    return {
      version: 1,
      audio: { ...this.audioConfig, inputRoute: this.inputRoute, outputRoute: this.outputRoute, monitor: this.monitor },
      midiInputs: MOCK_MIDI_PORTS.filter((p) => this.midiOpen.has(p.id)).map((p) => p.name),
      inputLatencyFrames: this.latencySet ? this.latency : null,
    };
  }

  private startCalibration(apply: boolean): null {
    if (!this.capturing) throw { kind: "invalid", message: "start audio (with the looper output) first" } satisfies EngineError;
    if (this.run !== "stopped") throw { kind: "invalid", message: "stop the transport first" } satisfies EngineError;
    if (this.monitor.enabled) throw { kind: "invalid", message: "turn monitoring off first" } satisfies EngineError;
    if (this.calibrationPending) throw { kind: "busy", message: "a calibration is already running" } satisfies EngineError;
    this.calibrationPending = { remaining: CALIBRATION_SECONDS, apply };
    return null;
  }

  private finishCalibration(apply: boolean, aborted: boolean): void {
    this.calibrationPending = null;
    let outcome: CalibrationOutcome;
    if (aborted) {
      outcome = { result: null, error: { kind: "aborted", message: "Audio stopped during the measurement." }, applied: false };
    } else if (this.deviceId === "mock-interface" && this.inputRoute.type === "mono" && this.inputRoute.channel === 1) {
      // The simulated loopback cable is on input 1; input 2 only hears hiss.
      outcome = { result: null, error: { kind: "notDetected", message: "Nothing above the noise floor on In 2." }, applied: false };
    } else {
      // Interface: a cable loop (tight). Microphone: acoustic path through the speakers (loose).
      const cable = this.deviceId === "mock-interface";
      const seconds = cable ? 0.0118 : 0.0215;
      const latencyFrames = Math.round(seconds * this.sampleRate);
      outcome = {
        result: {
          latencyFrames,
          latencyMs: (latencyFrames / this.sampleRate) * 1000,
          sampleRate: this.sampleRate,
          confidence: cable ? 0.96 : 0.42,
          detected: cable ? 8 : 6,
          repeats: 8,
          spreadFrames: cable ? 2 : 41,
          inverted: cable,
        },
        error: null,
        applied: apply,
      };
      if (apply) {
        this.latency = latencyFrames;
        this.latencySet = true;
      }
    }
    this.emit({ type: "calibration", payload: outcome });
    if (!aborted) this.emit({ type: "looper", payload: this.looperState() });
  }

  private ensureTimer(): void {
    if (this.realtime && !this.timer && (this.capturing || this.midiOpen.size > 0 || this.arrangement.isPlaying)) {
      this.timer = setInterval(() => this.tick(TICK_MS / 1000), TICK_MS);
    }
  }

  private stopTimerIfIdle(): void {
    if (this.timer && !this.capturing && this.midiOpen.size === 0) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private tickMidi(seconds: number): void {
    if (this.midiOpen.size === 0) return;
    const start = this.hostSeconds - seconds;
    const out: MidiEvent[] = [];
    const stamp = (portId: string, m: MidiMessage, at: number): MidiEvent => ({
      ...m,
      portId,
      hostTimeNs: Math.round(at * 1e9),
      outputFrame: this.capturing ? this.inputFrame : null,
      transportFrame: this.capturing ? this.t : null,
      inputFrame: this.capturing ? this.inputFrame : null,
    });
    if (this.midiNextAt < start) this.midiNextAt = start;
    while (this.midiNextAt <= this.hostSeconds) {
      const at = this.midiNextAt;
      const step = this.midiStep++;
      if (this.midiOpen.has("mock-keys")) {
        const prev = ARPEGGIO[(step + ARPEGGIO.length - 1) % ARPEGGIO.length];
        const note = ARPEGGIO[step % ARPEGGIO.length];
        if (step > 0) out.push(stamp("mock-keys", { kind: "noteOff", channel: 0, note: prev, velocity: 0 }, at));
        out.push(stamp("mock-keys", { kind: "noteOn", channel: 0, note, velocity: 70 + Math.round(this.rand() * 40) }, at));
        if (step % 4 === 0) {
          out.push(stamp("mock-keys", { kind: "controlChange", channel: 0, controller: 1, value: Math.round(this.rand() * 127) }, at));
        }
      }
      if (this.midiOpen.has("mock-pads") && step % 2 === 0) {
        out.push(stamp("mock-pads", { kind: "noteOn", channel: 9, note: step % 4 === 0 ? 36 : 38, velocity: 112 }, at));
        out.push(stamp("mock-pads", { kind: "noteOff", channel: 9, note: step % 4 === 0 ? 36 : 38, velocity: 0 }, at + 0.05));
      }
      this.midiNextAt += 0.25;
    }
    if (out.length) this.emit({ type: "midi", payload: { events: out, dropped: 0 } });
  }

  private tickDiagnostics(seconds: number): void {
    this.diagnosticsAccum += seconds;
    if (this.diagnosticsAccum < 1) return;
    this.diagnosticsAccum -= 1;
    const status = this.status();
    const warm = this.inputFrame > this.sampleRate;
    this.emit({
      type: "audioDiagnostics",
      payload: {
        capture: status.capture,
        output: status.output && {
          ...status.output,
          bridge: { ratioPpm: 3.2, meanFillFrames: 256, targetFillFrames: warm ? 256 : null, discontinuities: 0 },
        },
        driftPpm: this.inputFrame > 12 * this.sampleRate ? 3.2 : null,
        driftWindowSeconds: this.inputFrame > 12 * this.sampleRate ? 12 : null,
      },
    });
  }

  private setInputRoute(route: InputRoute): EngineStatus {
    const n = this.inputChannels();
    const ok = (c: number) => Number.isInteger(c) && c >= 0 && c < 32;
    if (
      (route.type === "mono" && !ok(route.channel)) ||
      (route.type === "stereoSum" && !(ok(route.left) && ok(route.right)))
    ) {
      throw { kind: "invalid", message: "channel out of range" } satisfies EngineError;
    }
    // Like the engine: a route that does not fit the device falls back to mixAll with a warning.
    const fits =
      route.type === "mixAll" ||
      (route.type === "mono" && route.channel < n) ||
      (route.type === "stereoSum" && route.left < n && route.right < n);
    this.inputRoute = fits ? route : { type: "mixAll" };
    if (!fits && this.capturing) {
      this.emit({ type: "warning", payload: { kind: "configAdjusted", message: `The device has ${n} input channel(s); using Mix all.` } });
    }
    const status = this.status();
    if (this.capturing) this.emit({ type: "status", payload: status });
    return status;
  }

  private inputStatus(): InputStatus {
    const reasons = this.capturing ? [...this.micReasons, ...(this.monitor.enabled ? (["monitor"] as const) : [])].sort() : [];
    return { mic: reasons.length > 0 ? "on" : "off", reasons, holdMs: this.micHoldMs, closingInMs: null, waiting: 0 };
  }

  private status(): EngineStatus {
    const audioConfig = this.audioSettings().audio;
    if (!this.capturing) {
      return {
        input: this.inputStatus(),
        capturing: false,
        monitoring: false,
        capture: null,
        output: null,
        looper: false,
        analysis: false,
        audioConfig,
        unsavedChanges: this.project.unsavedChanges,
      };
    }
    const block = this.bufferSize ?? 512;
    const counters = { requestedBufferSize: this.bufferSize, blockFrames: block, reportedLatencyFrames: block, discontinuities: 0, lostFrames: 0 };
    return {
      capturing: true,
      monitoring: this.monitor.enabled,
      capture: {
        deviceId: this.deviceId,
        sampleRate: this.sampleRate,
        channels: this.inputChannels(),
        sampleFormat: this.deviceId === "mock-interface" ? "i16" : "f32",
        route: this.inputRoute,
        nonFiniteSamples: 0,
        ...counters,
      },
      output: {
        deviceId: this.outputDeviceId,
        sampleRate: this.sampleRate,
        channels: this.outputChannels(),
        sampleFormat: "f32",
        route: this.outputRoute,
        monitor: { ...this.monitor },
        bridge: { ratioPpm: 0, meanFillFrames: 0, targetFillFrames: null, discontinuities: 0 },
        ...counters,
      },
      looper: true,
      analysis: this.analysisEnabled,
      audioConfig,
      unsavedChanges: this.project.unsavedChanges,
      input: this.inputStatus(),
    };
  }

  private projectCommand(request: ProjectRequest): { opId: number | null; project: ProjectInfo } {
    if (request.type === "info") return { opId: null, project: { ...this.project } };
    if (request.type === "setRecovery") {
      this.project = { ...this.project, recoveryDir: request.dir };
      return { opId: null, project: { ...this.project } };
    }
    if (request.type === "setMetadata") {
      this.project = {
        ...this.project,
        name: request.name ?? this.project.name,
        trackNames: request.trackNames ?? this.project.trackNames,
        unsavedChanges: true,
      };
      return { opId: null, project: { ...this.project } };
    }
    if (request.type === "new") {
      this.project = {
        ...this.project,
        id: `mock-project-${this.nextProjectOp}`,
        name: request.name,
        path: null,
        unsavedChanges: false,
      };
      return { opId: null, project: { ...this.project } };
    }

    const opId = this.nextProjectOp++;
    let op: OpKind;
    let result: OpResult;
    switch (request.type) {
      case "save": {
        if (!this.project.path) throw { kind: "invalid", message: "Save As is required first" } satisfies EngineError;
        op = "save";
        result = { type: "saved", path: this.project.path };
        this.project = { ...this.project, unsavedChanges: false };
        break;
      }
      case "saveAs":
        op = "save";
        this.project = { ...this.project, path: request.path, unsavedChanges: false };
        result = { type: "saved", path: request.path };
        break;
      case "open":
        op = "open";
        this.project = { ...this.project, name: request.path.split("/").pop()?.replace(/\.voiceloop$/, "") ?? "Project", path: request.path };
        result = { type: "opened", path: request.path, warnings: [], loadedIntoLooper: this.capturing };
        break;
      case "exportMixdown":
        op = "exportMixdown";
        result = { type: "exported", files: [request.path], frames: this.sampleRate * 4 };
        break;
      case "exportStems":
        op = "exportStems";
        result = { type: "exported", files: this.project.trackNames.map((name) => `${request.dir}/${name}.wav`), frames: this.sampleRate * 4 };
        break;
      case "exportReaper":
        op = "exportReaper";
        result = { type: "exported", files: [`${request.dir}/${this.project.name}.rpp`], frames: this.sampleRate * 4 };
        break;
      case "importAudio":
        op = "importAudio";
        this.project = { ...this.project, unsavedChanges: true };
        result = { type: "audioImported", track: request.track, frames: this.sampleRate * 4, trimmedFrames: 0, paddedFrames: 0, resampledFrom: null };
        break;
      case "exportMidi":
        op = "exportMidi";
        result = { type: "midiExported", path: request.path, notes: request.notes.length };
        break;
      case "importMidi":
        op = "importMidi";
        this.project = { ...this.project, unsavedChanges: true };
        result = {
          type: "midiImported",
          track: request.track,
          clip: { id: `clip-${opId}`, name: "Imported MIDI", startFrame: 0, lengthFrames: this.sampleRate * 4, notes: [] },
          bpm: this.transport.bpm,
          timeSignature: this.transport.timeSignature,
        };
        break;
      case "autosave":
        op = "autosave";
        result = { type: "autosaved", savedAt: new Date().toISOString() };
        break;
    }
    queueMicrotask(() => this.emit({ type: "project", payload: { kind: "done", opId, op, result, project: { ...this.project } } }));
    return { opId, project: { ...this.project } };
  }

  private startInput(deviceId: string | null, remember = true): EngineStatus {
    if (deviceId && !this.devices().some((d) => d.id === deviceId)) {
      throw { kind: "deviceNotFound", message: deviceId } satisfies EngineError;
    }
    if (this.capturing) this.stopInput();
    this.deviceId = deviceId ?? "mock-mic";
    if (remember) this.audioConfig = { ...this.audioConfig, inputDevice: deviceId };
    if (!this.routeFits(this.inputRoute, this.inputChannels())) this.inputRoute = { type: "mixAll" };
    this.capturing = true;
    this.inputFrame = 0;
    this.nextHop = 0;
    this.recentMidi = [];
    this.noteFrames = [];
    this.noteIndex = -1;
    this.nextChordHop = CHORD_BLOCK;
    this.chordSent = null;
    this.resetLooper();
    this.diagnosticsAccum = 0;
    this.ensureTimer();
    const status = this.status();
    this.emit({ type: "status", payload: status });
    this.emit({ type: "looper", payload: this.looperState() });
    return status;
  }

  private stopInput(): EngineStatus {
    const pending = this.calibrationPending;
    this.capturing = false;
    if (pending) this.finishCalibration(pending.apply, true);
    this.practice.audioStopped();
    this.arrangement.audioStopped();
    this.stopTimerIfIdle();
    const status = this.status();
    this.emit({ type: "status", payload: status });
    return status;
  }

  private setAnalysisConfig(config: AnalysisConfig): void {
    const tr = config?.tracker;
    const m = tr?.medianFrames;
    if (m !== undefined && !(Number.isInteger(m) && m % 2 === 1 && m >= 1 && m <= 15)) {
      throw { kind: "invalid", message: "medianFrames must be odd and between 1 and 15" } satisfies EngineError;
    }
    const tuning = tr?.tuning;
    if (tuning !== undefined && !(Number.isFinite(tuning) && tuning >= 380 && tuning <= 500)) {
      throw { kind: "invalid", message: "tuning must be between 380 and 500 Hz" } satisfies EngineError;
    }
    const p = tr?.pitch;
    if (p?.minHz !== undefined && p?.maxHz !== undefined && !(p.minHz > 0 && p.minHz < p.maxHz)) {
      throw { kind: "invalid", message: "minHz must be positive and below maxHz" } satisfies EngineError;
    }
    if (tuning !== undefined) this.tuning = tuning;
    const ch = config?.chords;
    if (ch?.hop !== undefined && !(Number.isInteger(ch.hop) && ch.hop >= 1 && ch.hop <= (ch.blockSize ?? CHORD_BLOCK))) {
      throw { kind: "invalid", message: "chords.hop must be in 1..=blockSize" } satisfies EngineError;
    }
    const chordsEnabled = ch?.enabled ?? true;
    if (!chordsEnabled && this.chordsEnabled && this.chordSent?.name) {
      this.emit({ type: "chord", payload: { frame: this.inputFrame, chord: null, confidence: 0, alternatives: [], notes: [] } });
    }
    this.chordsEnabled = chordsEnabled;
    if (!chordsEnabled) this.chordSent = null;
    const enabled = config?.enabled ?? true;
    if (enabled !== this.analysisEnabled) {
      this.analysisEnabled = enabled;
      if (this.capturing) this.emit({ type: "status", payload: this.status() });
    }
  }

  private looperCommand(cmd: LooperCommand): void {
    if (cmd.type === "setInputLatency" && !this.capturing) {
      // hardware-io: accepted while stopped and remembered for the next start.
      this.apply(cmd);
      return;
    }
    if (!this.capturing) {
      throw { kind: "invalid", message: "start audio input before using the looper" } satisfies EngineError;
    }
    if (cmd.type === "setTransport") {
      // The engine validates before queueing, so this one fails the call itself.
      const merged = this.mergeTransport(cmd.transport);
      const problem = validateTransport(merged);
      if (problem) throw { kind: "invalid", message: problem } satisfies EngineError;
    }
    if (cmd.type === "setTrackLoop") {
      const problem = validateTrackLoop(cmd.settings);
      if (problem) throw { kind: "invalid", message: problem } satisfies EngineError;
    }
    if (cmd.type === "setTrackEffects") {
      // Like setTrackLoop: a malformed chain fails the call itself.
      const problem = validateChain(cmd.chain);
      if (problem) throw { kind: "invalid", message: problem } satisfies EngineError;
    }
    // The looper and arrangement transports are exclusive: starting one stops the other.
    if (["play", "resume", "restart", "record", "overdub"].includes(cmd.type)) this.arrangement.stop();
    const before = "track" in cmd ? this.tracks[cmd.track]?.layers : undefined;
    const rejected = this.apply(cmd);
    if (rejected) this.notice({ kind: "rejected", reason: rejected });
    else if ((cmd.type === "record" || cmd.type === "overdub") && before !== undefined) this.noiseTakes.set(cmd.track, before);
    else if (["undo", "redo", "clear", "clearAll", "removeTrack"].includes(cmd.type)) this.noise.reconcile(this.tracks.length);
    this.emit({ type: "looper", payload: this.looperState() });
  }

  // ---- Looper state machine ------------------------------------------------------
  //
  // Per-track loops (PER_TRACK_LOOPS.md): a "song" track follows the shared
  // song clock (`period` / `origin`), exactly as before. Bars, Multiple and
  // Free tracks keep their own clock; Multiple tracks share `base`.

  private emptyTrack(loop: TrackLoop = DEFAULT_TRACK_LOOP, effects: EffectChain = emptyChain()): MockTrack {
    return {
      layers: 0,
      redo: 0,
      offsets: [],
      redoOffsets: [],
      muted: false,
      solo: false,
      playing: true,
      gain: 1,
      rec: null,
      loop: { ...loop },
      clock: null,
      copyFramesLeft: 0,
      effects: cloneChain(effects),
      frozen: null,
    };
  }

  private resetLooper(): void {
    this.run = "stopped";
    this.t = 0;
    this.origin = 0;
    this.countInLeft = 0;
    this.free = POOL_LAYERS;
    this.tracks = this.tracks.map((tr) => this.emptyTrack(tr.loop, tr.effects));
    this.base = null;
    this.period = this.transport.mode === "synced" ? this.syncedPeriod(this.transport) : null;
  }

  private notice(n: LooperNotice): void {
    this.emit({ type: "looperNotice", payload: n });
  }

  private mergeTransport(partial: Partial<TransportState>): TransportState {
    return {
      ...defaultTransport,
      ...partial,
      timeSignature: { ...defaultTransport.timeSignature, ...partial.timeSignature },
      metronome: { ...defaultTransport.metronome, ...partial.metronome },
      loopLength: { ...defaultTransport.loopLength, ...partial.loopLength },
      sampleRate: this.sampleRate,
      position: this.transport.position,
      playState: this.transport.playState,
    };
  }

  private framesPerBeat(t = this.transport): number {
    return (this.sampleRate * 60) / t.bpm;
  }
  private framesPerBar(t = this.transport): number {
    return this.framesPerBeat(t) * t.timeSignature.numerator;
  }
  private syncedPeriod(t: TransportState): number {
    return (t.loopLength.bars * t.timeSignature.numerator + t.loopLength.beats) * this.framesPerBeat(t);
  }
  private barsPeriod(loop: TrackLoop): number {
    return Math.round((loop.bars * this.transport.timeSignature.numerator + loop.beats) * this.framesPerBeat());
  }
  private isSong(tr: MockTrack): boolean {
    return tr.loop.mode === "song";
  }
  private hasContent(): boolean {
    return this.tracks.some((tr) => tr.layers > 0);
  }
  private anyRecording(): boolean {
    return this.tracks.some((tr) => tr.rec);
  }
  /** Song-clock tracks only: they decide whether the shared Free-mode period exists. */
  private songHasContent(): boolean {
    return this.tracks.some((tr) => this.isSong(tr) && (tr.layers > 0 || tr.rec));
  }
  private nextBarAtOrAfter(frame: number): number {
    const step = this.framesPerBar();
    return Math.round(Math.ceil(frame / step - 1e-9) * step) + 0; // + 0: never -0
  }
  private nextCycleAtOrAfter(frame: number, origin: number, period: number): number {
    return origin + Math.round(Math.ceil((frame - origin) / period - 1e-9) * period) + 0;
  }
  private tooLong(period: number): boolean {
    return period > MAX_LOOP_SECONDS * this.sampleRate;
  }

  /** The track's own clock period (song tracks: the song loop). */
  private trackPeriod(tr: MockTrack): number | null {
    switch (tr.loop.mode) {
      case "song":
        return this.period;
      case "bars":
        return tr.clock?.period ?? this.barsPeriod(tr.loop);
      case "multiple":
        return tr.clock?.period ?? (this.base ? Math.round(this.base.period * tr.loop.ratio) : null);
      case "free":
        return tr.clock?.period ?? null;
    }
  }
  private trackOrigin(tr: MockTrack): number {
    if (this.isSong(tr)) return this.origin;
    return tr.clock?.origin ?? (tr.loop.mode === "multiple" ? (this.base?.origin ?? 0) : 0);
  }

  /** Start the transport for a recording on a non-song track, with that track's count-in. */
  private startFor(tr: MockTrack): void {
    if (this.run === "paused") {
      this.run = "running";
      return;
    }
    if (this.run !== "stopped") return;
    const countIn = Math.round(tr.loop.countInBars * this.framesPerBar());
    if (countIn > 0) {
      this.run = "countIn";
      this.countInLeft = countIn;
    } else {
      this.run = "running";
    }
  }

  private apply(cmd: LooperCommand): RejectReason | null {
    switch (cmd.type) {
      case "setTransport":
        return this.setTransport(this.mergeTransport(cmd.transport));
      case "play":
        this.play();
        return null;
      case "stop":
        this.stop();
        return null;
      case "pause":
        if (this.run === "running") this.run = "paused";
        else if (this.run === "countIn") this.stop();
        return null;
      case "resume":
        if (this.run === "paused") this.run = "running";
        return null;
      case "restart":
        this.stop();
        this.run = "running";
        return null;
      case "clearAll":
        this.tracks.forEach((_, i) => this.clear(i));
        return null;
      case "addTrack":
        if (this.tracks.length >= this.trackCapacity) return "trackLimit";
        this.tracks.push(this.emptyTrack());
        return null;
      case "setInputLatency":
        this.latencySet = true;
        this.latency = Math.max(0, Math.min(Math.round(cmd.frames), (MAX_LOOP_SECONDS * this.sampleRate) / 2));
        return null;
    }
    const tr = this.tracks[cmd.track];
    if (!tr) return "noSuchTrack";
    switch (cmd.type) {
      case "record":
        return this.record(tr);
      case "overdub":
        return this.overdub(tr);
      case "stopRecording":
        return this.stopRecording(tr);
      case "setTrackPlaying":
        tr.playing = cmd.playing;
        return null;
      case "setMute":
        tr.muted = cmd.muted;
        return null;
      case "setSolo":
        tr.solo = cmd.solo;
        return null;
      case "setGain":
        tr.gain = Number.isFinite(cmd.gain) ? Math.min(2, Math.max(0, cmd.gain)) : 1;
        return null;
      case "undo":
        if (tr.rec || tr.copyFramesLeft > 0) return "trackBusy";
        if (tr.frozen && tr.layers === 1) {
          // Undo a freeze: the original layers and chain come back.
          const f = tr.frozen;
          this.free += 1 + tr.redo;
          Object.assign(tr, { layers: f.layers, offsets: f.offsets, redo: f.redo, redoOffsets: f.redoOffsets, effects: f.effects, frozen: null });
          this.loadedBins.delete(`${cmd.track}:0`);
          for (let layer = 0; layer < tr.layers; layer += 1) this.emitLayerSummary(cmd.track, layer);
          return null;
        }
        if (tr.layers < 2) return "nothingToUndo";
        tr.layers -= 1;
        tr.redo += 1; // the buffer stays reserved for Redo, so `free` does not change
        tr.redoOffsets.push(tr.offsets.pop() ?? 0);
        return null;
      case "redo":
        if (tr.rec || tr.copyFramesLeft > 0) return "trackBusy";
        if (tr.layers >= MAX_LAYERS_PER_TRACK) return "layerLimit";
        if (tr.redo === 0) return "nothingToRedo";
        tr.redo -= 1;
        tr.layers += 1;
        tr.offsets.push(tr.redoOffsets.pop() ?? 0);
        this.emitLayerSummary(cmd.track, tr.layers - 1);
        return null;
      case "nudgeLayer": {
        if (cmd.layer < 0 || cmd.layer >= tr.layers) return "trackEmpty";
        const half = Math.floor((this.trackPeriod(tr) ?? 0) / 2);
        tr.offsets[cmd.layer] = Math.max(-half, Math.min(half, (tr.offsets[cmd.layer] ?? 0) + Math.round(cmd.frames)));
        return null;
      }
      case "clear":
        if (tr.copyFramesLeft > 0) return "trackBusy";
        this.clear(cmd.track);
        return null;
      case "removeTrack":
        if (tr.rec || tr.copyFramesLeft > 0) return "trackBusy";
        if (this.tracks.length === 1) return "trackLimit";
        this.clear(cmd.track);
        this.tracks.splice(cmd.track, 1);
        this.tracks.slice(cmd.track).forEach((shifted, track) => {
          for (let layer = 0; layer < shifted.layers; layer += 1) this.emitLayerSummary(cmd.track + track, layer);
        });
        return null;
      case "setTrackLoop":
        return this.setTrackLoop(tr, cmd.settings);
      case "duplicateTrack":
        return this.duplicateTrack(cmd.track);
      case "setTrackEffects":
        tr.effects = normalizeChain(cmd.chain);
        return null;
      case "freezeTrack":
        return this.freezeTrack(cmd.track);
    }
  }

  /** Render the track through its chain into one new base layer; the chain empties (effects README). */
  private freezeTrack(index: number): RejectReason | null {
    const tr = this.tracks[index];
    if (tr.rec || tr.copyFramesLeft > 0) return "trackBusy";
    if (tr.layers === 0) return "trackEmpty";
    if (this.free === 0) return "poolExhausted";
    const mixed = Array.from({ length: tr.layers }, (_, l) => this.layerBins(index, l));
    const bins = mixed[0].map((_, bin) => Math.min(1, mixed.reduce((s, b) => s + (b[bin] ?? 0) * 0.7, 0)));
    this.free -= 1;
    tr.frozen = { layers: tr.layers, offsets: tr.offsets, redo: tr.redo, redoOffsets: tr.redoOffsets, effects: tr.effects };
    tr.layers = 1;
    tr.offsets = [0];
    tr.redo = 0;
    tr.redoOffsets = [];
    tr.effects = emptyChain();
    this.loadedBins.set(`${index}:0`, bins);
    this.emitLayerSummary(index, 0);
    return null;
  }

  private setTrackLoop(tr: MockTrack, next: TrackLoop): RejectReason | null {
    if (tr.copyFramesLeft > 0) return "trackBusy";
    const settings = { ...next };
    if (tr.layers === 0 && !tr.rec) {
      // An empty track accepts any settings.
      tr.loop = settings;
      tr.clock = null;
      return null;
    }
    const old = tr.loop;
    if (settings.mode !== old.mode) return "trackNotEmpty";
    const lengthChanged = settings.bars !== old.bars || settings.beats !== old.beats || settings.ratio !== old.ratio;
    if (lengthChanged) {
      if (tr.rec) return "trackBusy";
      if (this.run !== "stopped") return "transportLocked";
      // Stopped: only how the loop repeats changes, never its samples (LOOP_EDITING.md).
      let period: number | null = null;
      if (settings.mode === "bars") period = this.barsPeriod(settings);
      else if (settings.mode === "multiple" && this.base) period = Math.round(this.base.period * settings.ratio);
      if (period !== null) {
        if (this.tooLong(period)) return "loopTooLong";
        tr.clock = { period, origin: tr.clock?.origin ?? 0 };
      }
    }
    tr.loop = settings;
    return null;
  }

  private duplicateTrack(index: number): RejectReason | null {
    const tr = this.tracks[index];
    if (tr.rec || tr.copyFramesLeft > 0) return "trackBusy";
    if (this.tracks.length >= this.trackCapacity) return "trackLimit";
    if (tr.layers > this.free) return "poolExhausted";
    this.free -= tr.layers;
    const period = this.trackPeriod(tr) ?? 0;
    const copy: MockTrack = {
      ...this.emptyTrack(tr.loop),
      layers: tr.layers,
      offsets: [...tr.offsets],
      muted: tr.muted,
      playing: tr.playing,
      gain: tr.gain,
      effects: cloneChain(tr.effects),
      clock: tr.clock ? { ...tr.clock } : null,
      // The engine copies at most CHUNK_FRAMES per callback; the copy reports busy until done.
      copyFramesLeft: tr.layers * period,
    };
    this.tracks.splice(index + 1, 0, copy);
    this.tracks.slice(index + 1).forEach((shifted, k) => {
      for (let layer = 0; layer < shifted.layers; layer += 1) this.emitLayerSummary(index + 1 + k, layer);
    });
    return null;
  }

  private setTransport(next: TransportState): RejectReason | null {
    if (validateTransport(next)) return "invalidTransport";
    if (next.mode === "synced" && this.tooLong(this.syncedPeriod(next))) return "loopTooLong";
    const old = this.transport;
    const modeChanged = next.mode !== old.mode;
    const clockGridChanged =
      next.bpm !== old.bpm ||
      next.timeSignature.numerator !== old.timeSignature.numerator ||
      next.timeSignature.denominator !== old.timeSignature.denominator;
    const lengthChanged =
      next.loopLength.bars !== old.loopLength.bars || next.loopLength.beats !== old.loopLength.beats;
    const affectsLoop = modeChanged || (next.mode === "synced" && (clockGridChanged || lengthChanged));
    const content = this.hasContent() || this.anyRecording();
    if (
      content &&
      (modeChanged || (next.mode === "synced" && clockGridChanged) || (lengthChanged && this.run !== "stopped"))
    ) return "transportLocked";
    this.transport = next;
    if (affectsLoop) this.period = next.mode === "synced" ? this.syncedPeriod(next) : null;
    return null;
  }

  private play(): void {
    if (this.run === "stopped") {
      const countIn =
        this.transport.mode === "synced" ? Math.round(this.transport.metronome.countInBars * this.framesPerBar()) : 0;
      if (countIn > 0) {
        this.run = "countIn";
        this.countInLeft = countIn;
      } else {
        this.run = "running";
      }
    } else if (this.run === "paused") {
      this.run = "running";
    }
  }

  private stop(): void {
    for (const [track, tr] of this.tracks.entries()) {
      if (!tr.rec) continue;
      if (this.t <= tr.rec.start) this.discard(tr);
      else if (tr.rec.kind === "firstTake") this.finishFirstTake(tr);
      else {
        tr.rec = null;
        this.emitLayerSummary(track, tr.layers - 1);
      }
    }
    this.run = "stopped";
    this.t = 0;
    this.origin = 0;
    this.countInLeft = 0;
    // Every track, Free ones included, goes back to its own start.
    for (const tr of this.tracks) if (tr.clock) tr.clock.origin = 0;
    if (this.base) this.base.origin = 0;
  }

  /** After a track empties: drop its clock, and the Multiple base once no Multiple track has content. */
  private releaseClock(tr: MockTrack): void {
    if (this.isSong(tr)) {
      if (this.transport.mode === "free" && !this.songHasContent()) this.period = null;
      return;
    }
    if (tr.layers === 0 && !tr.rec) tr.clock = null;
    if (!this.tracks.some((x) => x.loop.mode === "multiple" && (x.layers > 0 || x.rec))) this.base = null;
  }

  private discard(tr: MockTrack): void {
    tr.rec = null;
    tr.layers = Math.max(0, tr.layers - 1);
    tr.offsets.pop();
    this.free += 1;
    this.releaseClock(tr);
  }

  private fitLength(length: number, fit: TrackLoop["loopFit"]): number {
    if (fit === "exact") return length;
    const beat = this.framesPerBeat();
    const beats = length / beat;
    const whole = fit === "roundDown" ? Math.floor(beats) : fit === "roundUp" ? Math.ceil(beats) : Math.round(beats);
    return Math.max(1, Math.round(whole * beat));
  }

  private finishFirstTake(tr: MockTrack): void {
    const rec = tr.rec;
    if (!rec) return;
    const length = this.t - rec.start;
    if (length < this.sampleRate * 0.05) {
      this.discard(tr);
      this.notice({ kind: "rejected", reason: "tooShort" });
      return;
    }
    tr.rec = null;
    if (this.isSong(tr)) {
      this.period = this.fitLength(length, this.transport.loopFit);
      this.origin = rec.start;
    } else {
      const period = this.fitLength(length, tr.loop.loopFit);
      tr.clock = { period, origin: rec.start };
      if (tr.loop.mode === "multiple") this.base = { period: period / tr.loop.ratio, origin: rec.start };
    }
    this.emitLayerSummary(this.tracks.indexOf(tr), tr.layers - 1);
  }

  private canAddLayer(tr: MockTrack): RejectReason | null {
    if (tr.rec || tr.copyFramesLeft > 0) return "trackBusy";
    if (tr.layers >= MAX_LAYERS_PER_TRACK) return "layerLimit";
    if (this.free === 0) {
      // Redo history is the only reclaimable memory; the retry then succeeds.
      for (const other of this.tracks) {
        this.free += other.redo;
        other.redo = 0;
        other.redoOffsets = [];
      }
      return "poolExhausted";
    }
    return null;
  }

  private begin(tr: MockTrack, rec: Recording): void {
    this.free -= 1;
    this.free += tr.redo; // a new take discards this track's redo history
    tr.redo = 0;
    tr.redoOffsets = [];
    tr.layers += 1;
    tr.offsets.push(0);
    tr.rec = rec;
    tr.playing = true;
  }

  private record(tr: MockTrack): RejectReason | null {
    const blocked = this.canAddLayer(tr);
    if (blocked) return blocked;
    if (tr.layers > 0) return "trackNotEmpty";
    if (!this.isSong(tr)) return this.recordOwnClock(tr);
    if (this.transport.mode === "free") {
      const songFirstTake = this.tracks.some((x) => this.isSong(x) && x.rec?.kind === "firstTake");
      if (this.period === null && songFirstTake) return "trackBusy";
      if (this.run === "stopped" || this.run === "paused") this.run = "running";
      if (this.period === null) this.begin(tr, { kind: "firstTake", start: this.t, end: null });
      else this.begin(tr, { kind: "newLoop", start: this.t, end: this.t + Math.round(this.period) });
      return null;
    }
    if (this.period === null) return "invalidTransport";
    if (this.run === "stopped" || this.run === "paused") this.play();
    const cycle = Math.floor(this.t / this.period);
    const first = this.t - Math.round(cycle * this.period) === 0 ? cycle : cycle + 1;
    this.begin(tr, {
      kind: "newLoop",
      start: Math.round(first * this.period),
      end: Math.round((first + 1) * this.period),
    });
    return null;
  }

  /** First take on a Bars, Multiple or Free track. */
  private recordOwnClock(tr: MockTrack): RejectReason | null {
    const mode = tr.loop.mode;
    if (mode === "bars") {
      const period = this.barsPeriod(tr.loop);
      if (this.tooLong(period)) return "loopTooLong";
      this.startFor(tr);
      const start = this.nextBarAtOrAfter(this.t);
      tr.clock = { period, origin: start };
      this.begin(tr, { kind: "newLoop", start, end: start + period });
      return null;
    }
    if (mode === "multiple" && this.base) {
      const period = Math.round(this.base.period * tr.loop.ratio);
      if (this.tooLong(period)) return "loopTooLong";
      this.startFor(tr);
      const start = this.nextCycleAtOrAfter(this.t, this.base.origin, this.base.period);
      tr.clock = { period, origin: start };
      this.begin(tr, { kind: "newLoop", start, end: start + period });
      return null;
    }
    // Free, or the first Multiple take (it sets the base): the take is the length.
    const otherSettingBase = this.tracks.some(
      (x) => x !== tr && x.loop.mode === "multiple" && x.rec?.kind === "firstTake",
    );
    if (mode === "multiple" && otherSettingBase) return "trackBusy";
    this.startFor(tr);
    this.begin(tr, { kind: "firstTake", start: this.t, end: null });
    return null;
  }

  private overdub(tr: MockTrack): RejectReason | null {
    const blocked = this.canAddLayer(tr);
    if (blocked) return blocked;
    const period = this.trackPeriod(tr);
    if (tr.layers === 0 || period === null) return "trackEmpty";
    const song = this.isSong(tr);
    if (!song) this.startFor(tr);
    else if (this.transport.mode === "free") {
      if (this.run === "stopped" || this.run === "paused") this.run = "running";
    } else if (this.run === "stopped" || this.run === "paused") {
      this.play();
    }
    let start: number;
    const when = song ? this.transport.overdubStart : tr.loop.overdubStart;
    if (when === "loopStart") {
      start = this.nextCycleAtOrAfter(this.t, this.trackOrigin(tr), period);
    } else if (when === "nextBar" || (song && this.transport.mode === "synced")) {
      start = this.nextBarAtOrAfter(this.t);
    } else {
      start = this.t;
    }
    this.begin(tr, { kind: "overdub", start, end: null });
    return null;
  }

  private stopRecording(tr: MockTrack): RejectReason | null {
    const rec = tr.rec;
    if (!rec) return "notRecording";
    if (this.run === "countIn" || this.t <= rec.start) {
      this.discard(tr);
      return null;
    }
    if (rec.kind === "firstTake") {
      this.finishFirstTake(tr);
      return null;
    }
    const onBars = this.isSong(tr) ? this.transport.mode !== "free" : tr.loop.mode === "bars";
    const requested = onBars ? this.nextBarAtOrAfter(this.t) : this.t + 64;
    rec.end = rec.end === null ? requested : Math.min(rec.end, requested);
    return null;
  }

  private clear(index: number): void {
    const tr = this.tracks[index];
    this.loadedBins.delete(`${index}:0`);
    this.free += tr.layers + tr.redo + (tr.frozen ? tr.frozen.layers + tr.frozen.redo : 0);
    tr.frozen = null;
    tr.layers = 0;
    tr.redo = 0;
    tr.offsets = [];
    tr.redoOffsets = [];
    tr.rec = null;
    tr.playing = true;
    tr.copyFramesLeft = 0;
    this.releaseClock(tr);
  }

  /** Browser-only stand-in: deterministic 128-bin musical-looking envelopes. */
  /** Deterministic 128-bin envelope for a layer (or the audio loaded into it from PRODUCE). */
  private layerBins(track: number, layer: number): number[] {
    const loaded = this.loadedBins.get(`${track}:${layer}`);
    if (loaded) return [...loaded];
    return Array.from({ length: LAYER_SUMMARY_BINS }, (_, bin) => {
      const phase = (bin / LAYER_SUMMARY_BINS) * Math.PI * 2;
      const body = 0.12 + 0.32 * Math.abs(Math.sin(phase * (2 + layer) + track * 0.7));
      const accents = bin % 16 < 3 ? 0.28 * (1 - (bin % 16) / 3) : 0;
      return Math.min(1, body + accents + layer * 0.05);
    });
  }

  /**
   * PRODUCE "Send to Play": load rendered audio into an empty track (or a new
   * one) as its base layer, with a Free loop of the region's length.
   */
  private loadIntoLooper(track: number | null, frames: number, bins: number[], effects?: EffectChain): number {
    if (!this.capturing) throw { kind: "invalid", message: "start audio before sending to PLAY" } satisfies EngineError;
    if (this.tooLong(frames)) throw { kind: "invalid", message: `longer than the ${MAX_LOOP_SECONDS} s loop limit` } satisfies EngineError;
    let index = track;
    if (index === null) {
      if (this.tracks.length >= this.trackCapacity) {
        throw { kind: "resourceLimit", message: "no more PLAY tracks can be added" } satisfies EngineError;
      }
      this.tracks.push(this.emptyTrack());
      index = this.tracks.length - 1;
    }
    const tr = this.tracks[index];
    if (!tr) throw { kind: "invalid", message: `PLAY track ${index + 1} does not exist` } satisfies EngineError;
    if (tr.layers > 0 || tr.rec || tr.copyFramesLeft > 0) {
      throw { kind: "invalid", message: `PLAY track ${index + 1} is not empty` } satisfies EngineError;
    }
    if (this.free === 0) throw { kind: "resourceLimit", message: "no free layer memory" } satisfies EngineError;
    this.free -= 1;
    tr.layers = 1;
    tr.offsets = [0];
    tr.playing = true;
    tr.loop = { ...tr.loop, mode: "free" };
    tr.clock = { period: Math.round(frames), origin: 0 };
    // The lane's filters come along (effects README "Model").
    if (effects) tr.effects = normalizeChain(effects);
    this.loadedBins.set(`${index}:0`, resamplePeaks(bins, LAYER_SUMMARY_BINS));
    this.emitLayerSummary(index, 0);
    this.emit({ type: "looper", payload: this.looperState() });
    return index;
  }

  private emitLayerSummary(track: number, layer: number): void {
    if (track < 0 || layer < 0) return;
    const bins = this.layerBins(track, layer);
    this.emit({ type: "layerSummary", payload: { track, layer, bins } });
    const tr = this.tracks[track];
    const period = tr ? this.trackPeriod(tr) : this.period;
    if (period !== null) {
      const beats = period / this.framesPerBeat();
      if (Math.abs(beats - Math.round(beats)) < 1e-6) {
        const medianOffsetMs = ((track + layer) % 2 === 0 ? 12 : -7) + layer * 2;
        const suggestedNudgeFrames = Math.round((-medianOffsetMs * this.sampleRate) / 1_000);
        this.emit({
          type: "layerTiming",
          payload: {
            track,
            layer,
            hits: Array.from({ length: Math.min(4, Math.max(1, Math.round(beats))) }, (_, beat) => ({
              beat: beat + 1,
              offsetMs: medianOffsetMs + (beat % 2 === 0 ? -2 : 2),
            })),
            medianOffsetMs,
            suggestedNudgeFrames,
          },
        });
      }
    }
  }

  private advanceLooper(frames: number): void {
    // DuplicateTrack copies run while stopped too (the engine copies in every callback).
    for (const tr of this.tracks) {
      if (tr.copyFramesLeft > 0) tr.copyFramesLeft = Math.max(0, tr.copyFramesLeft - frames * COPY_SPEED);
    }
    if (this.run === "countIn") {
      this.countInLeft -= frames;
      if (this.countInLeft > 0) return;
      frames = -this.countInLeft;
      this.countInLeft = 0;
      this.run = "running";
    }
    if (this.run !== "running") return;
    this.t += frames;
    this.tracks.forEach((tr, i) => {
      const rec = tr.rec;
      if (!rec) return;
      if (rec.end !== null && this.t >= rec.end) {
        tr.rec = null;
        this.emitLayerSummary(i, tr.layers - 1);
      } else if (rec.kind === "firstTake" && this.t - rec.start >= MAX_LOOP_SECONDS * this.sampleRate) {
        this.finishFirstTake(tr);
        this.notice({ kind: "maxLengthReached", track: i });
      }
    });
  }

  private trackSnapshot(tr: MockTrack): TrackSnapshot {
    let state: TrackState;
    if (tr.rec && (this.run === "countIn" || this.t < tr.rec.start)) state = "armed";
    else if (tr.rec) state = tr.rec.kind === "overdub" ? "overdubbing" : "recording";
    else if (tr.layers === 0) state = "empty";
    else state = tr.playing && this.run === "running" ? "playing" : "stopped";
    const loopPeriod = this.trackPeriod(tr);
    let loopPhase = 0;
    if (loopPeriod !== null && loopPeriod > 0) {
      const rel = this.t - this.trackOrigin(tr);
      loopPhase = Math.max(0, Math.round(rel - Math.floor(rel / loopPeriod) * loopPeriod));
    }
    return {
      state,
      layers: tr.layers,
      muted: tr.muted,
      solo: tr.solo,
      playing: tr.playing,
      gain: tr.gain,
      redoLayers: tr.redo,
      recordStart: tr.rec ? tr.rec.start : null,
      recordEnd: tr.rec ? tr.rec.end : null,
      layerOffsets: [...tr.offsets],
      loop: { ...tr.loop },
      loopPeriod,
      loopPhase,
      busy: tr.copyFramesLeft > 0,
      effects: cloneChain(tr.effects),
    };
  }

  looperState(): LooperState {
    for (const [track, before] of this.noiseTakes) {
      const tr = this.tracks[track];
      if (!tr || tr.rec) continue;
      this.noiseTakes.delete(track);
      if (tr.layers > before) this.noise.layerRecorded(track, tr.layers - 1);
    }
    let loopCycle = 0;
    let loopPhase = 0;
    if (this.period !== null && this.period > 0) {
      const rel = this.t - this.origin;
      loopCycle = Math.floor(rel / this.period);
      loopPhase = Math.max(0, Math.round(rel - loopCycle * this.period));
    }
    const maxFrames = MAX_LOOP_SECONDS * this.sampleRate;
    return {
      run: this.run,
      frame: this.t,
      countInRemaining: this.countInLeft,
      position: musicalPosition(this.transport, Math.max(0, this.t)),
      loopPeriodFrames: this.period,
      loopCycle,
      loopPhase,
      transport: { ...this.transport },
      tracks: this.tracks.map((tr) => this.trackSnapshot(tr)),
      freeLayers: this.free,
      latencyFrames: this.latency,
      sampleRate: this.sampleRate,
      memoryBytes: POOL_LAYERS * maxFrames * 4,
      inputOverrunFrames: 0,
      inputUnderrunFrames: 0,
      driftDroppedFrames: 0,
      inputCushionFrames: 480 + Math.round(this.rand() * 96),
      maxTracks: this.trackCapacity,
    };
  }

  // ---- Simulated voice ---------------------------------------------------------------

  private stepAt(seconds: number): { index: number; step: Step; into: number } {
    let t = seconds % MELODY_SECONDS;
    for (let i = 0; i < MELODY.length; i++) {
      if (t < MELODY[i].seconds) return { index: i, step: MELODY[i], into: t };
      t -= MELODY[i].seconds;
    }
    return { index: 0, step: MELODY[0], into: 0 };
  }

  private flushNote(endFrame: number): void {
    const fs = this.noteFrames;
    this.noteFrames = [];
    if (fs.length < 8) return; // shorter than minNoteSeconds
    const mid = median(fs.map((f) => f.midi));
    const note = Math.round(mid);
    const ev: NoteEvent = {
      startFrame: fs[0].frame,
      endFrame,
      note,
      midi: mid,
      cents: (mid - note) * 100,
      stabilityCents: stdDev(fs.map((f) => f.midi)) * 100,
      clarity: fs.reduce((s, f) => s + f.clarity, 0) / fs.length,
      frames: fs.length,
    };
    this.emit({ type: "note", payload: ev });
  }

  private pitchFrameAt(frame: number): PitchFrame {
    const seconds = frame / this.sampleRate;
    const { index, step, into } = this.stepAt(seconds);
    const cycleIndex = Math.floor(seconds / MELODY_SECONDS) * MELODY.length + index;
    if (cycleIndex !== this.noteIndex) {
      this.flushNote(frame);
      this.noteIndex = cycleIndex;
      this.noteDetune = (this.rand() - 0.5) * 0.5; // up to a quarter-tone flat or sharp at the attack
      if (step.midi !== null) {
        const levelDb = -18 + this.rand() * 4;
        const riseDb = 24 + this.rand() * 10;
        this.emit({ type: "onset", payload: { frame, levelDb, riseDb } });
        // Simulated voice-drum timbre: a random kick / snare / hat shape (percussion::HitTimbre).
        const shapes = [
          { low: 0.75, mid: 0.2, high: 0.05, centroidHz: 220, zeroCrossingRate: 0.01, decayDb: -6 },
          { low: 0.15, mid: 0.6, high: 0.25, centroidHz: 1_600, zeroCrossingRate: 0.12, decayDb: -4 },
          { low: 0.03, mid: 0.2, high: 0.77, centroidHz: 6_500, zeroCrossingRate: 0.45, decayDb: -14 },
        ];
        const shape = shapes[Math.floor(this.rand() * shapes.length)] ?? shapes[0];
        this.emit({ type: "hit", payload: { frame, sampleRate: this.sampleRate, levelDb, riseDb, ...shape } });
      }
    }
    const unpitched = (reason: Unpitched, rmsDb: number, clarity: number): PitchFrame => ({
      frame,
      hz: null,
      midi: null,
      note: null,
      clarity,
      rmsDb,
      stabilityCents: null,
      unpitched: reason,
      octaveCorrected: false,
    });
    if (step.midi === null) {
      this.recentMidi = [];
      return step.noise ? unpitched("aperiodic", -32, 0.3 + this.rand() * 0.2) : unpitched("silence", -72, 0);
    }
    if (into < 0.03) return unpitched("aperiodic", -26, 0.5); // the attack is not periodic yet
    // The singer settles toward the note, then adds vibrato on held notes.
    const settle = this.noteDetune * Math.exp(-into * 5) + this.noteDetune * 0.25;
    const vibrato = into > 0.3 ? 0.18 * Math.sin(2 * Math.PI * 5.5 * into) * Math.min(1, (into - 0.3) * 3) : 0;
    const midi = step.midi + settle + vibrato + (this.rand() - 0.5) * 0.04;
    const clarity = 0.9 + this.rand() * 0.09;
    this.recentMidi.push(midi);
    if (this.recentMidi.length > 25) this.recentMidi.shift();
    this.noteFrames.push({ frame, midi, clarity });
    const nearest = Math.round(midi);
    let cents = (midi - nearest) * 100;
    if (cents >= 50) cents = 49.99;
    return {
      frame,
      hz: this.tuning * 2 ** ((midi - 69) / 12),
      midi,
      note: { note: nearest, cents },
      clarity,
      rmsDb: -18 + this.rand() * 2,
      stabilityCents: this.recentMidi.length >= 5 ? stdDev(this.recentMidi) * 100 : null,
      unpitched: null,
      octaveCorrected: false,
    };
  }

  private level(): LevelReading {
    const { step, into } = this.stepAt(this.inputFrame / this.sampleRate);
    let rms = 0.0004;
    if (step.midi !== null) rms = 0.13 * Math.min(1, into / 0.04) * (0.9 + this.rand() * 0.2);
    else if (step.noise) rms = 0.02 + this.rand() * 0.01;
    const peak = Math.min(1, rms * (1.5 + this.rand() * 0.4));
    // Simulated interface: the voice is on channel 0; channel 1 carries only a faint hiss.
    const channels = Array.from({ length: this.inputChannels() }, (_, c) => {
      const r = c === 0 ? rms : 0.0006 * (0.8 + this.rand() * 0.4);
      const p = c === 0 ? peak : r * 1.6;
      return { rmsDb: toDb(r), peakDb: toDb(p), clipped: false };
    });
    return { rms, peak, rmsDb: toDb(rms), peakDb: toDb(peak), channels, frame: this.inputFrame, dropped: 0 };
  }

  /** One simulated chord block ending at `frame`: emitted on change, refreshed at most 4 Hz. */
  private chordAt(frame: number): ChordEvent | null {
    let t = (frame / this.sampleRate) % CHORDS_SECONDS;
    let step = CHORDS[0];
    for (const c of CHORDS) {
      if (t < c.seconds) {
        step = c;
        break;
      }
      t -= c.seconds;
    }
    // The detector needs most of a block of the new chord before it switches (smoothing).
    if (t < (CHORD_BLOCK * 0.6) / this.sampleRate) return null;
    const name = step.label?.name ?? null;
    const sent = this.chordSent;
    const refresh = sent && sent.name === name && name !== null && frame - sent.frame >= CHORD_REFRESH_SECONDS * this.sampleRate;
    if (sent && sent.name === name && !refresh) return null;
    if (!sent && name === null) return null;
    this.chordSent = { name, frame };
    const notes: ChordNote[] = step.midis.map((m, i) => ({
      midi: m,
      pitchClass: m % 12,
      cents: (this.rand() - 0.5) * 12,
      salience: Math.max(0.35, 1 - i * 0.15),
      strength: Math.max(0.08, 0.4 - i * 0.06),
    }));
    const confidence = step.label ? 0.86 + this.rand() * 0.1 : 0;
    return {
      frame,
      chord: step.label,
      confidence,
      alternatives: (name ? ALTERNATIVES[name] ?? [] : []).map((n, i) => ({ name: n, confidence: Math.max(0, confidence - 0.12 - i * 0.07) })),
      notes,
    };
  }

  /** Advance the simulation by `seconds` and emit what the engine would at ~30 Hz. */
  tick(seconds: number): void {
    this.hostSeconds += seconds;
    this.tickMidi(seconds);
    if (!this.capturing) return;
    if (this.calibrationPending) {
      this.calibrationPending.remaining -= seconds;
      if (this.calibrationPending.remaining <= 0) this.finishCalibration(this.calibrationPending.apply, false);
    }
    this.tickDiagnostics(seconds);
    const frames = Math.round(seconds * this.sampleRate);
    this.inputFrame += frames;
    this.emit({ type: "level", payload: this.level() });

    if (this.analysisEnabled) {
      const hop = Math.round(HOP_SECONDS * this.sampleRate);
      const available = this.inputFrame - Math.round(ANALYSIS_LATENCY_SECONDS * this.sampleRate);
      const out: PitchFrame[] = [];
      while (this.nextHop <= available) {
        out.push(this.pitchFrameAt(this.nextHop));
        this.nextHop += hop;
      }
      if (out.length > 0) {
        this.emit({ type: "pitch", payload: { frames: out, sampleRate: this.sampleRate, droppedInputFrames: 0 } });
      }
      // After a pause in analysis, skip ahead instead of replaying the backlog.
      if (this.nextChordHop < this.inputFrame - CHORD_BLOCK) this.nextChordHop = this.inputFrame - (this.inputFrame % CHORD_HOP);
      while (this.chordsEnabled && this.nextChordHop <= this.inputFrame) {
        const chord = this.chordAt(this.nextChordHop);
        if (chord) this.emit({ type: "chord", payload: chord });
        this.nextChordHop += CHORD_HOP;
      }
    }

    this.advanceLooper(frames);
    this.emit({ type: "looper", payload: this.looperState() });
    this.arrangement.tick(seconds);
    this.practice.tick(seconds);
  }
}
