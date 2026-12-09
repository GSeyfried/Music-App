# Sound dropouts — debug notes (PENDING investigation)

**Report (user, 2026-12-08):** sometimes the speakers "go out" — previews/sounds stop playing.
Clicking into another tab and back makes it work again. Possibly after ~10 minutes. The user
would rather keep audio running all the time, but wants the quirks caught. User is also
searching the errors; do not dig deeper until they report back.

## Two playback paths
1. **Engine output** (CPAL, native): `playPreview` → `preview_play` when `audio.previewThroughEngine`.
   The engine already restarts on device change / default-device change and reports lost or
   stalled streams (`crates/voiceloop-engine/src/hardware.rs` `stream_failure`, `poll_hotplug`,
   `stalled`).
2. **Web Audio fallback** (`src/audio/context.ts`, used by `instruments.ts` and `drums.ts`)
   when the engine's audio isn't running.

## Leading hypothesis (unconfirmed)
`audio.micIdleCloseSeconds` = 10: the mic closes 10 s after a page stops needing it. If the
engine's audio is then not running, previews fall back to Web Audio. WebKit can leave that
context **interrupted** (after sleep, idle or a device change), and the old code only resumed
`suspended`, so it stayed silent. Switching tabs changes the page's mic needs → engine audio
restarts → previews play through the engine again.

## Done so far (small, safe)
- One shared Web Audio context that resumes from any non-running state, recreates itself if
  closed, re-checks on focus / visibility / click / key, and a 20 s keep-alive check
  (`audio.keepAlive`). Every state change is logged.

## Checks to do next time it happens
- [ ] In the WebView console (Develop menu / Web Inspector): `voiceloopAudioLog()` — look for
      `state → interrupted` / `suspended` / `resume failed` around the time sound stopped.
- [ ] Does Settings › Diagnostics show the engine audio running? Output device name? Any
      "Audio device disconnected" alert?
- [ ] Which sound was silent: a Theory/Library preview (engine or Web Audio), drums (Web Audio
      only), or Studio/looper playback (engine only)? Engine-only silence points at the CPAL path.
- [ ] Output device at the time (built-in, AirPods/Bluetooth, USB interface)? Bluetooth route
      changes are a classic cause.
- [ ] Did the Mac sleep / lock, or another app take the device exclusively?
- [ ] Does it still happen with Practice › mic mode "Always on" (`audio.micMode` = alwaysOn)?
      If not, the engine stopping/starting audio with mic needs is involved.
- [ ] Is `audio.previewThroughEngine` on? Try off to force the Web Audio path and compare.

## Ideas if confirmed (not built)
- A "Sound paused — Resume" banner when a resume fails (needs a user gesture).
- A "Resume audio" button on the engine's device-lost alert that restarts audio in place.
- Engine: an output keep-alive / health counter (callbacks advancing but RMS zero isn't a fault,
  so only callback stalls are reliable).
