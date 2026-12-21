# Decisions

Format: context → decision → consequences. Status is **Accepted**, **Proposed**, or **Open**.

## D-001 Rust engine + Tauri 2 shell + React UI (Accepted, 2026-11-16)

**Context.** We need low-latency recording and looping, native pitch and rhythm
analysis, offline operation, macOS first with iOS later, and as much reuse of
established components as possible. Alternatives considered: a JUCE app (C++
UI and engine), a Tracktion Engine + JUCE app, and a Tracktion/JUCE engine
behind a webview UI.

**Decision.** Keep Rust (CPAL, rtrb) for the engine and Tauri 2 + React for the shell and UI.

**Rationale.**

| Factor | Rust + Tauri | JUCE / Tracktion |
| --- | --- | --- |
| Already-built DAW features (clips, tempo maps, launcher, plugins, rendering) | Must build | **Large head start** |
| Looper core (record, overdub, sync, undo) | Must build (moderate) | Partial: loop recording and retrospective buffer exist; looper UX still custom |
| Practice Lab analysis (pitch, onset, comparison) | Must build | Must build (only Beat/TempoDetect exist) |
| Licensing for a closed or App Store app | Permissive crates (MIT/Apache) | GPL-3 (Tracktion) / AGPL-3 (JUCE) or paid licences |
| UI iteration speed | React | JUCE GUI (slower) or a hybrid with a webview bridge |
| Memory safety in the realtime engine | Rust | C++ |
| iOS | Tauri 2 mobile + CPAL iOS (less proven) | JUCE iOS (mature) |
| Plugin hosting (AU/VST3) | Not available in mature form | **Mature** |

The product's distinguishing half (Practice Lab) gets little from Tracktion,
and the looper is a much smaller problem than a full DAW. The licensing cost
or copyleft obligation of JUCE/Tracktion is significant for a personal project
that may ship on the App Store. Rust also gives us safety in exactly the code
that is hardest to debug.

**Consequences.** We build the looper, latency compensation, and analysis
ourselves, using Tracktion and mloop as design references (not code sources).
We have no third-party plugin hosting for now.

**Revisit if:** (a) AU/VST3 hosting becomes a must-have; (b) CPAL on macOS
cannot deliver stable latency or duplex alignment after M1 measurement;
(c) iOS via Tauri proves impractical in M5. In case (a), a Tracktion-based
sidecar engine under a commercial licence is the fallback.

## D-002 Engine independent of Tauri (Accepted)

The engine is its own crate with a `Box<dyn Fn(EngineEvent)>` sink and a
command handle. Tauri is one consumer and the headless example is another.

## D-003 Control thread owns streams; rtrb for realtime communication (Accepted)

`cpal::Stream` is not `Send` on every platform, and UI threads must never touch
audio state. One control thread owns streams and serialises commands. The
realtime callback communicates only through preallocated wait-free SPSC rings
and drops data rather than blocking.

## D-004 ~30 Hz summarised events to the UI; no raw audio over IPC (Accepted)

The meter window is 10 ms on the audio thread. The control thread emits the
latest RMS and the max peak every 33 ms.

## D-005 Frames on the device clock are the time base (Accepted)

All positions are `u64` frames. Bars and beats are derived. A tempo map is
deferred; constant tempo per session for now.

## D-006 Reference sources are git-ignored and pinned (Accepted)

`reference-packages/*/` is ignored. `manifest.json` (tracked) pins URL, SHA,
and licence. `scripts/reference-packages.mjs` restores exactly those commits.

## D-007 No code from GPL/AGPL references (Accepted)

Tracktion (GPL-3), JUCE (AGPL-3), mloop (AGPL-3), and Essentia(.js)
(AGPL-3) are read for design only. Translating their code into Rust is still
a derivative work, so we write independent implementations from public
algorithms (papers) or permissive sources.

## D-008 Device identity = device name (Open)

The adopted CPAL device API offers no stable cross-platform device id, so names are used. Duplicate names or
renames are possible. Revisit when CPAL exposes ids.

## D-009 Model types mirrored by hand in Rust and TS (Open)

Revisit with `ts-rs` or `specta` once the models stabilise (M1).

## D-010 Output callback is the master clock; looper runs inside it (Accepted, M1A)

The looper must hear what it plays, so the clock that matters is the output
device's. `LooperCore::process` runs in the output callback; `t` advances one
per output frame. Input reaches it through a mono SPSC ring with priming,
underrun, and drift accounting. Alternative rejected: a separate "engine
thread" ticking on a timer (adds jitter and a third clock).

## D-011 Fixed layer pool recycled through rings (Accepted, M1A)

All layer buffers are allocated before the stream starts. The audio thread
moves `Box<[f32]>` in and out of wait-free rings; the control thread zeroes
returned buffers. This avoids allocation, freeing, and large memsets on the
audio thread, at the cost of a fixed memory reservation (≈ 46 MB by default) and
a hard cap on loop length and layer count. No general garbage collector.

## D-012 One shared master loop; absolute grid maths (Accepted, M1A)

All tracks share `{origin, period}`. Grid and cycle frames are `round(k × step)`,
computed from the absolute index, so fractional periods never drift.
Per-track loop multiples (×2, ×½) and polymeter are future work: they become
per-track `{origin, period}` derived from the same clock.

## D-013 Overdubs are additive layers; undo = pop (Accepted, M1A)

Each overdub is a new zeroed layer that recording adds into (multi-pass
sound-on-sound accumulates into the same layer). Playback sums layers. The
base take is never modified after it closes. Cost: playback reads N layers per
frame (bounded by `max_layers_per_track`).

## D-014 Metronome-mode recording starts at the next loop boundary (Accepted, M1A)

Record on an empty track waits for the next loop cycle start and captures
exactly one cycle, so every loop is phase-aligned without trimming. Overdubs
quantise to bars instead, for quicker entry. Tradeoff: up to one loop of wait.
Revisit with a "record from next bar" option once looping on hardware is verified.

## D-015 Latency compensation is a manual setting for now (Open)

`SetInputLatency` shifts recordings that follow a reference by a fixed number of
frames. CPAL does not report reliable round-trip latency. Plan: a loopback
calibration (play a click, detect it in the input) in Milestone 1B.

## D-016 Analysis is its own crate and its own thread (Accepted, backend-dsp)

`voiceloop-analysis` is pure DSP with no audio I/O, so it is testable with
synthetic signals and reusable by Studio and Practice Lab. The engine feeds
it from the input callback through a ring to a dedicated, non-realtime
thread. Analysis can never block or starve audio: if it falls behind, its
samples are dropped and counted. Alternative rejected: running it on the
control thread (an unoptimised build would stall command handling).

## D-017 Keep our YIN pitch estimator; compare before replacing (Accepted, backend-dsp)

See `docs/projects/archive/backend-dsp/DSP_ASSESSMENT.md`. Measured on a numerical
model: within 0.5 cents on clean tones, no octave errors with a weak
fundamental. GPL/AGPL libraries are excluded by D-007; neural estimators are
too heavy for now. Revisit with pYIN or the `pitch-detection` crate if
recorded voices show octave slips or poor voicing decisions.

## D-018 Uncertain pitch is reported as no pitch (Accepted, backend-dsp)

A frame carries a pitch only if it is loud enough, periodic enough
(`clarity`), and inside the configured range. Otherwise `hz` is null and
`unpitched` says why (`silence`, `aperiodic`, `outOfRange`). Nothing is
interpolated across gaps. The UI must not hold the last value.

## D-019 Redo holds pool buffers; latency applies to every take (Accepted, backend-dsp)

Undone layers stay reserved so Redo is instant and allocation-free; a new
take on the track, or an empty pool, releases them. Input latency
compensation now applies to free first takes too (the take stays open for
`latency` frames after Stop to collect its tail), so the base loop and its
overdubs share one alignment.

## D-020 Beat-fitted capture and non-destructive loop windows (Accepted, 2026-11-17)

Free first takes may use exact, nearest-beat, round-down, or round-up length;
nearest beat is the default. Boundary selection uses absolute frame maths, and
the engine retains a short source cushion beyond the audible boundary.

A stopped synced loop may change its shared period without rewriting layer
buffers. Per-layer trim will likewise be a metadata window over immutable
source audio, never a destructive sample edit. Full source-span persistence
and the layer trim command/UI remain PENDING before trim is presented as a
working control.

## D-021 VoiceLoop Pocket is a native SwiftUI app over the Rust engine (Accepted, 2026-11-19)

Pocket (the iPhone/iPad app, [PRODUCT_APPS.md](projects/ios/PRODUCT_APPS.md))
uses a **SwiftUI** interface linked directly to the Rust engine through a small
C interface (`crates/voiceloop-ffi`: JSON commands in by name, JSON events
out, the same contract as the Tauri commands). There is no Tauri or web view on
iOS. The desktop app keeps Tauri + React (D-001 unchanged for desktop) and no
longer has a Pocket tab.

Why: native iOS features (App Intents/Siri for the hands-free commands,
haptics, Files/share sheet, background audio, audio-session control) and lower
touch latency. Web Audio in a web view follows the ring/silent switch and can't
share the engine's audio session, so Song Builder's playback moved into the
engine (`voiceloop-engine/src/song.rs`) on the output clock. Nothing is
duplicated where it matters: the engine, analysis, DSP and effects stay in
Rust and are shared with desktop. Only the thin UI and a small model are Swift.

Consequences: domain types used by Pocket are mirrored by hand in Swift
(`apps/pocket-ios/Sources/Engine/EngineBridge.swift`) as well as TypeScript.
Pocket's settings registry is `PocketSettings.swift`, with rows in
SETTINGS_INDEX. Layout and build: [ios/SWIFT_APP.md](projects/ios/SWIFT_APP.md).

Checked 2026-11-19 ([RUST_VS_SWIFT_2026-11-19.md](projects/ios/RUST_VS_SWIFT_2026-11-19.md)):
no iOS limit requires a Swift engine; Apple's own AUv3 sample keeps realtime
DSP in C++ behind Swift. The real gaps are in iOS audio I/O (two CPAL
RemoteIO streams instead of one duplex unit; no echo-cancelled or Bluetooth
HFP input) and native integrations (background audio, Now Playing, App
Intents, AUv3). Those go in a thin native host; the Rust core stays.

## D-022 Canonical score model in `voiceloop-score`; app-wide music library (Accepted, 2026-12-03)

**Context.** Practice from written music needs one representation that
importers (MusicXML now; MIDI, OMR and transcription later), the renderer,
the follower and the analytics share, on desktop and Pocket.

**Decision.** A pure Rust crate `crates/voiceloop-score` with no audio I/O,
threads or Tauri:

- Time is integer ticks at 10080 per quarter (exact for common tuplets).
  Seconds come only from the tempo map.
- The written score (measures with repeat and ending flags) is kept separate
  from the performed sequence (`performance_order`: measure occurrences).
- Pitches are stored as written; the sounding pitch applies the part's
  transposition.
- Ids are stable and derived from file order.
- Unsupported constructs are listed in `Score.unsupported`, never dropped
  silently.

The music library is app-wide on disk (`<app data>/library/works/<id>/…`),
with no database and no index:

- `work.json` (versioned, with a migration hook)
- original assets byte for byte
- arrangements as canonical score JSON
- session records
- atomic writes; removal moves a work to `trash/`

**Consequences.** Scores outlive projects, and the Practice library stays
per project. A second writer (the acquisition CLI) needs a lock or an inbox.
Types are mirrored by hand in `src/score/types.ts` (D-009).
Details: [score-library](projects/score-library/README.md).

## D-023 Score rendering with VexFlow from the canonical model, not OSMD (Accepted, 2026-12-03)

**Context.** OpenSheetMusicDisplay (BSD-3) renders MusicXML directly.
VexFlow 5 (MIT) is already used by the Practice staff.

**Decision.** Render `Score` JSON with VexFlow.

- There is one model: cursor positions, live marks and results address
  `ScoreEvent`/`ScoreNote` ids directly.
- There is no second parse of MusicXML in the webview, and a score can come
  from any importer.
- It adds no new dependency.

OSMD would have needed the MusicXML shipped to the webview, its own internal
model, and a mapping between its cursor and ours.

**Revisit if** engraving quality (multi-part systems, lyrics, voltas,
collisions) is not good enough on real scores. OSMD stays the fallback
candidate.

## D-024 Score following: online weighted alignment in Rust, conservative cursor (Accepted, 2026-12-03)

**Decision.** The follower (`voiceloop-score/src/follow.rs`):

- keeps one dynamic-programming row over the whole expected sequence, updated
  per performed onset at O(n);
- has costs for wrong, extra, skipped and jump/restart/measure-start
  transitions, plus a small tempo-scaled timing term;
- moves the displayed cursor freely only a few events forward, and elsewhere
  only with a cost margin or a run of right notes;
- revises the previous onset's label one step back;
- treats Wait mode as a strict state machine on the same sequence.

It runs on the engine control thread (`score_follow.rs`), next to the
analysis and MIDI input.

Live marks are provisional. Final results re-align each pass offline and keep
pitch, timing (relative to the player's own tempo), intonation, tempo and
completion as separate numbers.

Single notes from the microphone use the monophonic tracker. **Amendment
(2026-12-05):** Automatic microphone scoring uses the existing polyphonic
analyzer for written chords. A fresh onset arms one decision; the detected
distinct pitch classes must cover the whole written chord with no extras.
Exact voicing remains MIDI-only. The prior monophonic behaviour remains
available as the explicit `Any` and `Top` chord rules.

**Revisit** with online DTW or a probabilistic (HMM) tempo model if real
performances show lost positions that the cost model cannot fix. The session
architecture does not change.

## D-025 One target-contour model for pitch scoring (Accepted, 2026-12-09)

**Decision.** Pitch matching against a target is scored by one model: the
target is a time → pitch curve (steps joined by glides of a given length and
shape, or a recorded reference curve with gaps kept), and the attempt is
scored frame by frame as a cents residual against it, after bounded DTW or
fixed-time alignment, with per-note-region statistics and one documented
overall formula (practice-lab README, "Contour model").

- The reference implementation is Rust (`voiceloop-analysis/src/contour.rs`),
  used by Practice Lab scoring. A TypeScript twin (`src/session/contour.ts`)
  serves live, per-frame feedback (Scales, the Pitch Glider, live overlays).
  The two stay numerically identical through shared JSON vectors written by
  the Rust tests and replayed by the TS tests.
- Note-by-note scoring stays as a second model behind `practice.scoring.model`
  for exact-note drills; contour is the default for Sing it back.
- Credit is taken on the residual averaged over a short window within one note
  (vibrato is not error); frames around jumps can be weighted down; target
  glides are scored against the curve.

**Why.** Snapping the reference to note centres and scoring note by note
counted slides and scoops as pitch error (REQUESTS_2026-12-09 #1), and the
Glider, Sing it back and Scales each had their own scoring (drift audit).

**Revisit** if real-voice takes show DTW hiding skipped notes (a first check
reports squeezed or neighbour-pitch regions as left out, 2026-12-09), or when
Play along's evaluation adopts the same residuals.

## D-026 Learn songs: a clock-driven practice page beside score following (Accepted, 2026-12-20)

**Context.** The user wants Synthesia-style practice: falling notes, sections,
hands, Wait for me and a tempo-locked Play along with timing grades. The
score follower (D-024) is player-paced, so it never stops the music, and it
leaves tempo-locked playing PENDING. Its falling view jumps when the cursor
does.

**Decision.** A separate page, Play along: Falling notes (`src/learn`):
- One transport clock (song seconds × rate) drives drawing, playback, waiting
  and judging.
- Judging is in TypeScript, because MIDI input is exact and wait-mode holds
  must react within a frame.
- MIDI files import into the canonical `Score` (`midi_import.rs`), so both
  pages and the library share one model.
- MIDI output is its own engine service (`midi_out.rs`).

**Consequences.**
- Two judging paths exist: the Rust follower (Sheet music, microphone or MIDI,
  player-paced) and the TS judges (Falling notes, MIDI, clock-paced).
- Pocket needs a Rust port of `song.ts`/`judge.ts` (PENDING).
- The preview piano gained `keep` so segments do not cut held notes.

## Open tradeoffs

- **Duplex alignment:** separate CPAL input and output streams have independent
  callbacks. Loop alignment needs measured round-trip latency (planned loopback
  calibration in M1) and possibly drift correction (rubato).
- **Time stretch / pitch correction backend:** Signalsmith Stretch (MIT, C++) is
  the lead candidate. FFI build complexity on iOS is untested.
- **Noise suppression:** RNNoise is speech-tuned and stays optional and off by default.
