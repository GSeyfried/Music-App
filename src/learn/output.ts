// Where Play along: Falling notes plays the song: the computer (the engine's
// sampled preview piano, or the Web Audio piano when engine audio is off),
// the MIDI keyboard (midi_out.rs, the instrument's own sounds), both, or
// neither. Songs are sent in segments (to the next wait point or the end of
// the selection) with `keep`, so held notes are not cut when the next
// segment starts; stop() silences everything (notes and sustain).
//
// Echo guard: a keyboard that echoes received notes back to its MIDI output
// would make the app's own playback look like the player's. Notes sent to the
// keyboard are logged with their due time; a matching key within
// `echoWindowMs` is ignored by the page (isEcho).

import { engine, nativeAvailable } from "../engine/bridge";
import type { OutNote } from "../engine/protocol";
import { playSynthNotes } from "../audio/instruments";
import { getAppSetting } from "../settings/appSettings";

export interface PlayNote {
  midi: number;
  /** Real seconds from now. */
  start: number;
  duration: number;
  /** 1–127 */
  velocity: number;
}

export interface Targets {
  computer: boolean;
  keyboard: boolean;
}

export class SongOutput {
  private synth: { stop(): void }[] = [];
  private sent: { midi: number; dueMs: number }[] = [];
  private engineFailed = false;

  async segment(notes: readonly PlayNote[], pedals: readonly { time: number; down: boolean }[], keep: boolean, to: Targets, nowMs = performance.now()): Promise<void> {
    if (!keep) this.stop(to);
    if (notes.length === 0 && pedals.length === 0) return;
    const jobs: Promise<unknown>[] = [];
    if (to.keyboard && nativeAvailable()) {
      const channel = Math.max(0, Math.min(15, getAppSetting("learn.midiOutChannel") - 1));
      const out: OutNote[] = notes.map((n) => ({ midi: n.midi, start: n.start, duration: n.duration, velocity: Math.round(Math.max(1, Math.min(127, n.velocity))), channel }));
      for (const n of notes) this.sent.push({ midi: n.midi, dueMs: nowMs + n.start * 1000 });
      this.sent = this.sent.filter((s) => s.dueMs > nowMs - 2000);
      jobs.push(engine.call("midi_out_schedule", { schedule: { notes: out, pedals: pedals.map((p) => ({ ...p, channel })), keep: true } }).catch(() => {}));
    }
    if (to.computer && notes.length) {
      const wire = notes.map((n) => ({ midi: n.midi, start: n.start, duration: n.duration, velocity: n.velocity / 127 }));
      const viaWeb = () => {
        const h = playSynthNotes(wire);
        if (h) this.synth.push(h);
      };
      if (nativeAvailable() && getAppSetting("audio.previewThroughEngine") && !this.engineFailed) {
        const request = { notes: wire, gain: getAppSetting("audio.previewVolume"), tuningA4: getAppSetting("tuning.referenceA4"), keep: true };
        jobs.push(
          engine.call("preview_play", { request }).catch(() => {
            // Engine audio is not running: the Web Audio piano plays instead (until the page reopens).
            this.engineFailed = true;
            viaWeb();
          }),
        );
      } else viaWeb();
    }
    await Promise.all(jobs);
  }

  /** Silence everything on the given targets (both when omitted). */
  stop(to: Targets = { computer: true, keyboard: true }): void {
    if (to.computer) {
      this.synth.forEach((h) => h.stop());
      this.synth = [];
      if (nativeAvailable()) void engine.call("preview_stop").catch(() => {});
    }
    if (to.keyboard && nativeAvailable()) void engine.call("midi_out_stop").catch(() => {});
    this.sent = [];
  }

  /** A key that is probably the keyboard echoing a note the app just sent. */
  isEcho(midi: number, nowMs = performance.now()): boolean {
    const w = getAppSetting("learn.echoWindowMs");
    return w > 0 && this.sent.some((s) => s.midi === midi && Math.abs(s.dueMs - nowMs) <= w);
  }
}
