# Looper 01 (Milestone 1A): native multitrack looper engine

> **Current status (2026-12-09):** compiled and covered by `npm run engine:test` on
> the Mac; the looper ships in PLAY. The hardware checklist below is still
> incomplete. This folder is also the home of the live looper design docs:
> [LOOP_EDITING.md](LOOP_EDITING.md) and [PER_TRACK_LOOPS.md](PER_TRACK_LOOPS.md).
> The "Known limitations" list is from 2026-11-16; redo, persistence and loopback
> calibration have since been built (see [persistence](../persistence/README.md),
> [hardware-io](../hardware-io/README.md)).

**Status (historical, 2026-11-16):** code complete. **Nothing had been compiled or run.**
The code was written on the Windows work PC, where native builds are not
allowed. Only the TypeScript check and Vite build were run.

The original task brief is in [PROMPT.md](PROMPT.md); the shipped scope
follows the Milestone 1A brief (see `docs/ROADMAP.md`).

## What was built

| Area | Files |
| --- | --- |
| Transport maths (grid, meters, loop length, count-in, position) | `crates/voiceloop-engine/src/transport.rs` |
| Looper core: clock, modes, tracks, layers, click, commands, snapshots | `src/looper/processor.rs` |
| Layer pool + recycler, future `StorageSink` interface | `src/looper/pool.rs` |
| Metronome click + accent hook | `src/looper/click.rs` |
| Output stream hosting the looper; input bridge | `src/looper/io.rs` |
| Config, I/O counters, UI state | `src/looper/mod.rs` |
| Input feed to looper, rate matching | `src/capture.rs` |
| Control thread integration | `src/engine.rs` |
| Unit tests (27 looper + 24 others) | `src/looper/tests.rs` and per-module tests |
| Tauri command `looper_command` | `src-tauri/src/lib.rs` |
| Bridge types, engine state | `src/engine/bridge.ts`, `src/engine/EngineContext.tsx` |
| Transport UI, track strips | `src/components/TransportControls.tsx`, `src/components/LooperTracks.tsx` |

Design and rationale: `docs/ARCHITECTURE.md` (*Looper*) and `docs/DECISIONS.md` D-010 to D-015.
Current capture fitting, retained-tail behavior, loop resizing, and the
non-destructive layer-editor contract are in [LOOP_EDITING.md](LOOP_EDITING.md).

## Verify on the Mac

```sh
git pull && npm ci
npm run typecheck
cargo test -p voiceloop-engine                       # expect 51 passed
cargo test -p voiceloop-engine looper::              # looper tests only
cargo test -p voiceloop-engine transport::           # grid / meter maths only
cargo clippy -p voiceloop-engine --all-targets       # optional lint
cargo build -p voiceloop                             # Tauri shell compiles
npm run app:dev                                      # launch
```

Notes: `cargo test` opens the default output device briefly in one engine test
(`unknown_device_is_a_typed_error`). If Rust tests fail, send the failure output
first, before trying the app.

### Manual hardware checklist (use headphones to avoid click bleed)

1. **Start input:** the meter moves; status shows input and output devices; *Transport* shows Stopped.
2. **Free loop:** Track 1 **Record**, sing 2–4 s, **Stop rec**. The loop plays back
   immediately and repeats seamlessly; the loop length shown matches.
3. **Second track (free):** Track 2 **Record** records exactly one loop, then plays in sync.
4. **Overdub + Undo:** Track 1 **Overdub** for a pass, **Stop rec**, hear both; **Undo** → only the original.
5. **Mute / Level / Stop:** each affects only its track.
6. **Clear all**, switch to **Metronome**, 90 BPM, 7/8, loop 2 bars, count-in 1.
   **Record** on Track 1: count-in clicks, recording starts on bar 1 and stops by
   itself after 2 bars; clicks continue but are **not** in the recording (toggle Click off to check).
7. **Long run:** leave a metronome loop playing for 5 minutes; it stays locked to the click.
8. **Latency:** if overdubs sound late, raise *Input latency (ms)* (typically 10–30 ms) and re-overdub.
9. **Xruns:** the `xruns:` line should stay absent or near zero; report any steady growth.
10. **Stop input:** the menu-bar mic indicator turns off.

Record results here:

| Check | Result |
| --- | --- |
| `cargo test -p voiceloop-engine` | Passes (Mac; see current checks in AGENTS.md) |
| `cargo build -p voiceloop` | Passes (Mac) |
| Checklist 1–10 | PENDING |

## Known limitations

- Unverified: compilation, all 51 tests, CPAL output, input/output rate matching, Tauri IPC, UI behaviour.
- Commands apply at the next audio block (≈3–11 ms), then all boundaries are frame-exact.
- Latency compensation is manual (D-015); no loopback calibration yet.
- Drift correction skips input frames rather than resampling.
- Mono only: input is a downmix of all channels (a mono mic on a stereo interface is −6 dB).
- No redo, no per-track loop multiples, no persistence to disk yet.
- Metronome-mode Record waits for the next loop boundary (D-014).
- Free first take: transport/loop start at the moment Record is pressed (no pre-roll).

## Layer memory (2026-11-17)

Every layer is a buffer from one pool shared by all tracks, allocated and zeroed
when audio starts. Each buffer holds `max_loop_seconds` (30 s) of mono f32
whatever the loop's real length: about 5.8 MB at 48 kHz. The default pool was 8
buffers, so a session ran out at 8 layers in total ("Loop memory was full").

Now: `pool_layers` 32, `max_layers_per_track` 16, `memory_limit_bytes` 512 MB
(32 layers ≈ 184 MB at 48 kHz, ≈ 368 MB at 96 kHz). The memory limit is a guard
against bad configurations, not a measure of the machine (this Mac has 8 GB).
The realtime ceiling is `MAX_POOL_LAYERS` = 64 layers summed per sample.

PENDING (the real fix):
- Size layers to the actual loop. After the first take sets the loop length,
  later layers only need that many frames. An 8 s loop at 48 kHz is ~1.5 MB per
  layer, so 64 layers would be ~100 MB. Needs a frame arena (carve
  loop-length slices from one preallocated block) instead of fixed buffers.
- Bounce/flatten: merge old overdubs into one layer to free buffers (loses
  per-layer undo for them).
- Spill to disk for very long sessions; compression is not needed in RAM.
- Scale the memory limit from installed memory (desktop vs. iOS Pocket, which
  has far less).
