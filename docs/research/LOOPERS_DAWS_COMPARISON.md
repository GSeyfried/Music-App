# Loopers & DAWs — comparison and ideas (research, 2026-12-08)

Behaviour-only comparison: Boss RC-505mkII/RC-600, Ableton Looper + Session, Loopy Pro, Mobius,
Quantiloop, Logic/GarageBand Live Loops, Bitwig, BandLab (Endlesss discontinued 2024). Never copy
GPL/AGPL code. Sources include boss.info, ableton.com manual/help, wiki.loopypro.com, Mobius EDP docs,
support.apple.com, bitwig.com user guide, forum.loopypro.com threads.

## Where VoiceLoop is strong
Audio-clock loop timing with drift-correcting bridge; per-track Bars/Multiple/Free loops; forgiving
first take; loopback latency calibration; hot-plug/device-lost detection; ordered FX chains with
freeze/presets; Play → Produce; crash-safe projects and stem/MIDI/REAPER export; local-first;
**practice/pitch analysis (no compared looper has it)**.

## Gaps
Footswitch/MIDI mapping; harmonizer/pitch correction; scenes/clip launching; retrospective capture;
feedback/decay, reverse, x2/÷2; stereo; layer trim; Ableton Link; monitoring modes; onboarding; 32-layer pool.

## Recurring user problems → status
Late overdubs (handled: calibration; PENDING per-device latency + re-calibration prompt) · Bluetooth/AirPods
16 kHz headset mode (PENDING warning) · drift (handled; PENDING 5-min hardware test) · crackles (partly:
xruns counted; PENDING health indicator) · silence after sleep/device switch (PENDING, see
`docs/projects/audio/SOUND_DROPOUTS.md`) · lost takes on crash (handled in design; PENDING crash test,
stream layers to disk) · length limits (PENDING arena sizing, bounce) · confusing undo (handled; PENDING
Mark Back) · complexity (PENDING onboarding) · pedal semantics (PENDING hardware profiles) · start/stop
timing (handled; PENDING count-out, retrospective) · lock-in (handled: offline + exports).

## Feature ideas (priority) — backlog

**Status: backlog, not scheduled (user, 2026-12-08: "cool, keep them in our docs, not needed right now").**

1. Footswitch/MIDI mapping with a single-switch profile (tap/double/hold).
2. Retrospective capture (preallocated ring; "keep last cycle/N bars").
3. Key-aware pitch correction + harmonizer per track (our key detection is an advantage).
4. Scenes / song sections launched on the next bar/loop.
5. Loop operations: x2/÷2, overdub feedback/decay, reverse, half speed.
6. Mark Back / session snapshots.
7. Latency & route health panel (Bluetooth warning, xrun/CPU meter, monitoring modes).
8. Guided first loop.
