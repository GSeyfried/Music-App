// The one Web Audio context (piano previews, drum sounds) and its health.
//
// macOS/WebKit can leave a context "suspended" or "interrupted" after sleep, a long idle
// stretch, or an output-device change, and it then plays silence until something resumes
// it. This module resumes it before every use and whenever the window comes back
// (focus/visibility/first click), keeps it awake while the app is open
// (`audio.keepAlive`), recreates it if it was closed, and records every quirk in a small
// log so we can see what really happens. If a resume fails, listeners are told so the
// UI can offer a Resume button (`audio.resumePrompt`).

import { getAppSetting } from "../settings/appSettings";

type HealthState = "running" | "suspended" | "interrupted" | "closed" | "unavailable";
export interface AudioQuirk {
  at: number;
  event: string;
  state: HealthState;
}

let ctx: AudioContext | null = null;
const log: AudioQuirk[] = [];
const MAX_LOG = 50;
const listeners = new Set<() => void>();
let stuck = false;
let watching = false;

const stateOf = (c: AudioContext | null): HealthState => (c ? (c.state as HealthState) : "unavailable");
function note(event: string) {
  log.push({ at: Date.now(), event, state: stateOf(ctx) });
  if (log.length > MAX_LOG) log.shift();
  listeners.forEach((l) => l());
}
function setStuck(value: boolean) {
  if (stuck === value) return;
  stuck = value;
  note(value ? "resume failed: sound is paused" : "sound resumed");
}

/** Try to get the context running again (no-op when it already is). */
export function resumeAudio(reason = "resume"): Promise<boolean> {
  const c = ctx;
  if (!c || c.state === "running") return Promise.resolve(true);
  if (c.state === "closed") {
    note(`${reason}: context was closed, recreating`);
    ctx = null;
    audioContext();
    return Promise.resolve(stateOf(ctx) === "running");
  }
  note(`${reason}: context ${c.state}, resuming`);
  return c
    .resume()
    .then(() => {
      const ok = c.state === "running";
      setStuck(!ok);
      return ok;
    })
    .catch(() => {
      setStuck(true);
      return false;
    });
}

function watch() {
  if (watching || typeof window === "undefined") return;
  watching = true;
  const wake = (why: string) => () => {
    if (ctx && ctx.state !== "running") void resumeAudio(why);
  };
  window.addEventListener("focus", wake("window focus"));
  window.addEventListener("pointerdown", wake("click"), true);
  window.addEventListener("keydown", wake("key"), true);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && wake("page visible")());
  // Keep-alive: a cheap state check while the app is open (no sound is played).
  window.setInterval(() => {
    if (document.visibilityState === "visible" && getAppSetting("audio.keepAlive")) wake("keep-alive")();
  }, 20_000);
}

/** The shared context, resumed if needed. Null where Web Audio is unavailable (tests, old WebViews). */
export function audioContext(): AudioContext | null {
  if (typeof window === "undefined" || typeof window.AudioContext !== "function") return null;
  if (!ctx || ctx.state === "closed") {
    ctx = new window.AudioContext();
    ctx.onstatechange = () => note(`state → ${ctx?.state}`);
    watch();
  }
  if (ctx.state !== "running") void resumeAudio("before playing");
  return ctx;
}

export const audioQuirks = (): readonly AudioQuirk[] => log;
// Debug: run `voiceloopAudioLog()` in the WebView console (docs/projects/audio/SOUND_DROPOUTS.md).
if (typeof window !== "undefined") (window as unknown as { voiceloopAudioLog?: () => unknown }).voiceloopAudioLog = () => console.table(log.map((q) => ({ ...q, at: new Date(q.at).toLocaleTimeString() })));
export const audioStuck = (): boolean => stuck;
export function onAudioHealth(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
