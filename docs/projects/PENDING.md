# Open PENDING items

An index of every open `PENDING` item in the active project docs, grouped by
product area and then by source file. **The source sections are the place of
truth**: change an item there (mark it done, reword it, delete it), then refresh
this index. Each line ends with a [§] link to the section it comes from.

Generated 2026-12-09 from `docs/projects/**` (excluding `archive/`), 369 items,
with text shortened to one line. Some items are verification-only (hardware,
real voice) rather than missing features. Project status is in the
[project index](README.md).

Not itemized here (they are long tables or are being edited separately):

| Where | What is open |
| --- | --- |
| [settings/SETTINGS_INDEX.md](settings/SETTINGS_INDEX.md) | About 25 rows whose default is `PENDING: confirm` |
| [product-backlog/REQUESTS_2026-12-09.md](product-backlog/REQUESTS_2026-12-09.md) | The 2026-12-09 feature requests (gliding scoring, Scales wait mode, Play along, reading games, widget popovers, Sing/Play/Read merge) |
| [quality/README.md](quality/README.md) and [quality/REFERENCE_AUDIT.md](quality/REFERENCE_AUDIT.md) | CI next steps and the planned reference audit of existing tools |
| [archive/](archive/README.md) | PENDING notes in archived docs are historical; anything still relevant was carried into an active project |

To refresh: search active docs for `PENDING` (`grep -rn PENDING docs/projects --exclude-dir=archive`)
and items listed under `## PENDING` headings.

## Engine & audio

### [looper-01/LOOP_EDITING.md](looper-01/LOOP_EDITING.md)

- Add persisted source-span and segment metadata to `LayerDoc`, carry it through looper transfer/restart, expose a bounded realtime command… ([§](looper-01/LOOP_EDITING.md#layer-editor-contract))
- Hardware validation of the detector remains PENDING. ([§](looper-01/LOOP_EDITING.md#timing-help-and-layer-nudge))

### [looper-01/PER_TRACK_LOOPS.md](looper-01/PER_TRACK_LOOPS.md)

- Memory: ×8/×16 or a long Free loop can exceed `looper.maxLoopSeconds` (30 s by default, the same for every layer). This needs layer memory… ([§](looper-01/PER_TRACK_LOOPS.md#pending))
- If the track that set the Multiple base is cleared, the base stays until every Multiple track is empty. ([§](looper-01/PER_TRACK_LOOPS.md#pending))
- Count-in only applies when starting from stopped, using the recording track's count-in. ([§](looper-01/PER_TRACK_LOOPS.md#pending))
- Should a tempo change be locked while a Multiple track has content? (The engine already refuses tempo/meter changes while a Bars track has content.) ([§](looper-01/PER_TRACK_LOOPS.md#ui-deviations-slice-5-typescript-side))
- Save per-track loop plans in project files (slice 4); until then a saved project reopens every track as Song, and an audio file imported into a track re-imports the… ([§](looper-01/PER_TRACK_LOOPS.md#engine-notes-slices-23-rust-side))

### [looper-01/README.md](looper-01/README.md)

- Manual hardware checklist 1–10 (looper on the Mac, with headphones) ([§](looper-01/README.md#manual-hardware-checklist-use-headphones-to-avoid-click-bleed))
- Size layers to the actual loop. After the first take sets the loop length, later layers only need that many frames. An 8 s loop at 48 kHz… ([§](looper-01/README.md#layer-memory-2026-11-17))
- Bounce/flatten: merge old overdubs into one layer to free buffers (loses per-layer undo for them). ([§](looper-01/README.md#layer-memory-2026-11-17))
- Spill to disk for very long sessions; compression is not needed in RAM. ([§](looper-01/README.md#layer-memory-2026-11-17))
- Scale the memory limit from installed memory (desktop vs. iOS Pocket, which has far less). ([§](looper-01/README.md#layer-memory-2026-11-17))

### [hardware-io/INTERFACE.md](hardware-io/INTERFACE.md)

- `session_inputs`, `select_session_input(uid?)` and `set_session_input_channels(n?)` for iOS input selection and input channel count. See… ([§](hardware-io/INTERFACE.md#commands))

### [hardware-io/README.md](hardware-io/README.md)

- Loopback calibration supplies the output half; the keyboard's part is a PENDING measurement. ([§](hardware-io/README.md#midi-timestamp-accuracy))
- H4n Pro results for every step above (channel counts, rates, buffer range, drift vs Mac speakers, unplug behaviour, 4-channel mode). ([§](hardware-io/README.md#pending))
- Real keyboard MIDI timing and scan-latency measurement. ([§](hardware-io/README.md#pending))
- IOS on device: interruption (phone call, Siri), headphone and USB interface route changes mid-loop, media-services reset; whether CPAL… ([§](hardware-io/README.md#pending))
- IOS input selection (`availableInputs` / `setPreferredInput`) and `setPreferredInputNumberOfChannels` are in the prototype but not wired to… ([§](hardware-io/README.md#pending))
- Realtime-cost benchmark harness. It would run the full output callback offline: max tracks/layers, bridge, click, limiter, meter and… ([§](hardware-io/README.md#pending))
- Whether the H4n exposes one CoreAudio device for both directions (expected) and whether CPAL's input `set_sample_rate` disturbs a running… ([§](hardware-io/README.md#pending))
- Hardware verification of the bridge with two clocks (H4n in + Mac out, 30 min: `output.bridge.discontinuities` stays 0, `ratioPpm` ≈ the… ([§](hardware-io/README.md#pending))
- `InputDiscontinuity` processor hook (exact change above). ([§](hardware-io/README.md#pending))
- `kAudioHardwarePropertyRunLoop` for headless hot-plug. ([§](hardware-io/README.md#pending))
- Whether `start_audio` should auto-run at launch when settings exist (currently no: microphone prompt should follow a user action). ([§](hardware-io/README.md#pending))
- Clippy `field_reassign_with_default` in `engine.rs` test `looper_commands_need_audio_but_transport_can_be_preset` (hub file, pre-existing… ([§](hardware-io/README.md#pending))
- Hardware check: macOS mic indicator stays off with loops/previews playing; turns on for record, Practice, live pitch; turns off `holdMs`… ([§](hardware-io/README.md#mic-only-when-needed-built-2026-11-18-hardware-not-exercised))
- Whether opening/closing the input on the same aggregate/USB device (H4n) glitches the running output (one CoreAudio device for both… ([§](hardware-io/README.md#mic-only-when-needed-built-2026-11-18-hardware-not-exercised))
- Calibration latency is measured with the bridge's delay of one mic session; each reopen re-measures the target fill (same as a device… ([§](hardware-io/README.md#mic-only-when-needed-built-2026-11-18-hardware-not-exercised))
- IOS: the AVAudioSession category may need switching between playback and play-and-record when the mic opens/closes; not handled… ([§](hardware-io/README.md#mic-only-when-needed-built-2026-11-18-hardware-not-exercised))
- The Practice/Games workspaces hold the mic for as long as they are open; finer reasons (e.g. Groove in pads/MIDI mode needs no mic) are not… ([§](hardware-io/README.md#mic-only-when-needed-built-2026-11-18-hardware-not-exercised))
- `meter` reason (input settings panel open) is defined but not sent yet. ([§](hardware-io/README.md#mic-only-when-needed-built-2026-11-18-hardware-not-exercised))
- After the input fails to open, retries run every 3 s while a reason exists; the error is shown once per streak (and again after the UI's… ([§](hardware-io/README.md#mic-only-when-needed-built-2026-11-18-hardware-not-exercised))

### [effects/FILTER_GUIDE.md](effects/FILTER_GUIDE.md)

- This is the source text for in-app help later (PENDING: help pop-ups on effect boxes). ([§](effects/FILTER_GUIDE.md#filter-guide))
- Mono for now. All effects are mono, including reverb and the movement effects. Stereo width comes later (PENDING). ([§](effects/FILTER_GUIDE.md#basics))
- This compressor reacts to instant peaks; there's no average-loudness (RMS) mode yet (PENDING). ([§](effects/FILTER_GUIDE.md#compressor))
- There's no oversampling yet, so very high drive can add faint non-musical tones (aliasing) (PENDING). ([§](effects/FILTER_GUIDE.md#saturation))
- A live oscilloscope (and later a live spectrum view) next to the effect boxes, so you can see these pictures happening on your own voice. ([§](effects/FILTER_GUIDE.md#oscilloscope-planned))

### [effects/README.md](effects/README.md)

- In-app help pop-ups built from it; a live oscilloscope (plan at the end of the guide). ([§](effects/README.md#effects-filters-and-noise-reduction))
- Mono for now: reverb and modulation are mono until the engine goes stereo (PENDING). ([§](effects/README.md#parameters-defaults-live-in-the-settings-registry-as-effectskindparam))
- Noise reduction applies to active layers only. Undone (redo) layers keep their entries but cannot be changed until redone. ([§](effects/README.md#noise-reduction-status-slice-3-2026-11-19))
- Processed layers made at another rate (a project reopened at a different rate) keep their settings. The next change re-renders from the… ([§](effects/README.md#noise-reduction-status-slice-3-2026-11-19))
- A new project clears the profiles, because they are project data. Keeping them across New is a possible setting. ([§](effects/README.md#noise-reduction-status-slice-3-2026-11-19))
- RNNoise as an optional mode (see the caveat above). ([§](effects/README.md#noise-reduction-status-slice-3-2026-11-19))
- Profiles are learned at the input rate and mapped by frequency onto the looper rate. The STFT size is the profile's own size. ([§](effects/README.md#noise-reduction-status-slice-3-2026-11-19))
- The PRODUCE inspector does not show per-layer noise state yet. ([§](effects/README.md#noise-reduction-status-slice-3-2026-11-19))
- Tested without hardware: the native app build compiles, but Learn room and before-take learning need a real mic to check by ear. ([§](effects/README.md#noise-reduction-status-slice-3-2026-11-19))
- Renaming and deleting saved presets (they can only be added today). ([§](effects/README.md#ui-status-slice-2-2026-11-19))
- Keyboard-only reorder inside the mixer strip works, but drag reorder between tracks (drag a box onto another track) is not built. ([§](effects/README.md#ui-status-slice-2-2026-11-19))
- Autofilter "envelope" vs "lfo" does not hide the irrelevant controls yet. ([§](effects/README.md#ui-status-slice-2-2026-11-19))
- Native app launch with the engine side not exercised by this slice. ([§](effects/README.md#ui-status-slice-2-2026-11-19))
- Effect tails across the arrangement end, crossfaded structural edits in the arrangement player. ([§](effects/README.md#engine-status-slice-1-2026-11-19))
- Oversampling for saturation/bitcrusher; an RMS detector option for the compressor. ([§](effects/README.md#engine-status-slice-1-2026-11-19))
- Stereo effects (mono until the engine goes stereo). ([§](effects/README.md#engine-status-slice-1-2026-11-19))
- Native app launch with effects exercised by ear: not done in this slice (no audio hardware run). ([§](effects/README.md#engine-status-slice-1-2026-11-19))

### [polyphonic-analysis/README.md](polyphonic-analysis/README.md)

- Answered by the live wiring (2026-12-09 check): live display is built, in both PLAY and Practice, with block/hop/event rate under… ([§](polyphonic-analysis/README.md#pending))
- Target sources first: guitar, piano, or voice-plus-instrument? ([§](polyphonic-analysis/README.md#pending))
- Evaluate on real recordings and tune `minConfidence` / `harmonicWeight`. ([§](polyphonic-analysis/README.md#pending))
- More chord shapes (6, 9, add9, power chords) would need additions to `theory::CHORD_SHAPES` (shared with `identify_chord`). ([§](polyphonic-analysis/README.md#pending))
- Automatic tuning-offset estimation for sources far from A4 = 440. ([§](polyphonic-analysis/README.md#pending))

### [audio/SOUND_DROPOUTS.md](audio/SOUND_DROPOUTS.md)

- Speakers sometimes "go out" (previews stop) until switching tabs; investigation paused until the user reports back. ([§](audio/SOUND_DROPOUTS.md#sound-dropouts--debug-notes-pending-investigation))

## Practice: Sing / Play / Read

### [practice-lab/CONSOLIDATION.md](practice-lab/CONSOLIDATION.md)

- Real-user walkthrough of all three on the small Mac screen (native launch done only for build). ([§](practice-lab/CONSOLIDATION.md#pending))
- Hub card for Voice check removed; if the range deserves a hub shortcut again, add it as a Tuner & range blurb link rather than a separate… ([§](practice-lab/CONSOLIDATION.md#pending))

### [practice-lab/NEXT.md](practice-lab/NEXT.md)

- Tune them on real voice takes. ([§](practice-lab/NEXT.md#difficulty-modes))
- Whether the Ignore key/tempo/octave toggles should count as "Custom" (they do now, as asked) or be independent of difficulty, since the… ([§](practice-lab/NEXT.md#difficulty-modes))
- No numeric tolerance editor exists yet; Custom keeps whatever values are set. ([§](practice-lab/NEXT.md#difficulty-modes))
- Expose the notation settings next to the Note display picker. - PENDING: tempo drift over long gridless takes (a single tempo is fitted)… ([§](practice-lab/NEXT.md#notation-display))
- MusicXML export and MIDI-file → score import are PENDING there. ([§](practice-lab/NEXT.md#notation-display))
- With Ignore key on, the report allows a transposition, but the live colours still compare against the untransposed reference. ([§](practice-lab/NEXT.md#live-colours-vs-the-end-of-take-report-2026-11-18))
- Should the live view re-fit its placement after a few notes (a single correction rather than continuous movement)? ([§](practice-lab/NEXT.md#live-colours-vs-the-end-of-take-report-2026-11-18))
- Only one velocity layer, so loudness doesn't change with velocity. Salamander has 16 layers if dynamics are wanted later. ([§](practice-lab/NEXT.md#preview-playback-2026-11-18))
- Should previews be heard while the microphone records an attempt? Speakers bleed into the mic acoustically. Headphones avoid it; nothing… ([§](practice-lab/NEXT.md#preview-playback-2026-11-18))
- With "mic only when needed" (hardware-io), the output stream should run without the input, so previews still use the engine with the mic… ([§](practice-lab/NEXT.md#preview-playback-2026-11-18))
- Pitch stability does not separate slide pieces from short held notes (slides 25–35¢ spread, held notes 12–35¢), so the rule uses length and… ([§](practice-lab/NEXT.md#legato-singing-was-scored-as-extra-notes-fixed-2026-11-18))
- Should accuracy count extras at all for Easy / Super Easy? ([§](practice-lab/NEXT.md#legato-singing-was-scored-as-extra-notes-fixed-2026-11-18))
- Existing attempts keep their old scores until re-scored (Difficulty change or the tolerance toggles re-score the open result). ([§](practice-lab/NEXT.md#legato-singing-was-scored-as-extra-notes-fixed-2026-11-18))

### [practice-lab/README.md](practice-lab/README.md)

- Saved progress, adaptive difficulty, enharmonic spelling in key signatures, seventh-chord inversions, and direct drag-to-place on the staff. ([§](practice-lab/README.md#theory-trainer-2026-12-07))
- Fast note drills need direct letter keys and MIDI, not pointer-only answers — Native MIDI verification PENDING ([§](practice-lab/README.md#reference-check-2026-12-07))
- Identification and construction reinforce different skills — Direct staff dragging PENDING; ([§](practice-lab/README.md#reference-check-2026-12-07))
- Chord inversion practice needs the bass/voicing to be exact — Seventh-chord inversions PENDING ([§](practice-lab/README.md#reference-check-2026-12-07))
- Scale drills become unwieldy when every tonic/type appears at once — Adaptive preset progression PENDING ([§](practice-lab/README.md#reference-check-2026-12-07))
- Answer controls must remain usable without color or a mouse — VoiceOver pass PENDING ([§](practice-lab/README.md#reference-check-2026-12-07))
- Dark themes can collapse the contrast between white keys, black keys and labels — Native light/dark visual pass remains PENDING ([§](practice-lab/README.md#reference-check-2026-12-07))
- Run in Tauri against the native engine. Check the real progress rate, canvas cost on an iPad, and that `expected` anchoring matches the… ([§](practice-lab/README.md#reference-check-2026-12-07))
- Canvas drawing is not exercised by tests (jsdom has no canvas). ([§](practice-lab/README.md#reference-check-2026-12-07))
- No latency override or calibration control in Practice Lab yet (`practice_set_config.latencyOverrideMs`). ([§](practice-lab/README.md#reference-check-2026-12-07))
- Library persistence across launches waits for the project save/open integration (`practice_export_library` / `practice_import_library`). ([§](practice-lab/README.md#reference-check-2026-12-07))
- Theory trainer: native font/layout pass, VoiceOver pass, and physical MIDI keyboard verification. Timed challenge mode and saved/adaptive… ([§](practice-lab/README.md#reference-check-2026-12-07))
- Hardware verification (procedure above): callback-start vs hardware time, and the reported latencies on built-in and USB devices. ([§](practice-lab/README.md#pending))
- Use the loopback calibration result (`calibration.rs`, hardware agent) as the default latency once it measures the same quantity: input +… ([§](practice-lab/README.md#pending))
- Persistence: the project agent should save `practice_export_library` in the project package and call `practice_import_library` on open. ([§](practice-lab/README.md#pending))
- Proposed decision for `DECISIONS.md` (lead): "Practice timing uses a host-time input→transport mapping (wall-clock correspondence) with… ([§](practice-lab/README.md#pending))
- Real-voice evaluation set (recorded takes with annotated errors) to replace the synthetic-only validation. ([§](practice-lab/README.md#pending))
- Contour model: no real-voice validation (vibrato averaging, left-out thresholds); a left-out repeated note can still read as sung. ([§](practice-lab/README.md#contour-model-2026-12-09))
- Contour reference check: forum/issue-tracker skim; real-voice tuning of vibrato averaging and the left-out check. ([§](practice-lab/README.md#reference-check-contour-model-2026-12-09))

### [score-library/README.md](score-library/README.md)

- Future milestones — See PENDING. ([§](score-library/README.md#status))
- A depth/element-count cap in `xml.rs`, and a cap on archive entry counts. ([§](score-library/README.md#library-libraryrs))
- Play along — a scrolling falling view for narrow windows; speed-up per loop pass; hand colours on the keyboard guide and sheet; native launch check ([§](score-library/README.md#play-along-was-sheet-music-requests-5))
- Tempo-locked — PENDING: `follow` + the looper transport as the clock; evaluate onsets against `ExpectedEvent.tick` at the set tempo… ([§](score-library/README.md#practice-modes-as-configurations))
- Sight-reading — PENDING: `follow` with no live marks shown; evaluation only ([§](score-library/README.md#practice-modes-as-configurations))
- Intonation — PENDING: `follow`, `octaveTolerant` optional; per-note cents from `NoteOff` (already measured); a long-note emphasis view ([§](score-library/README.md#practice-modes-as-configurations))
- Rhythm — PENDING: the pitch cost set to 0 (any onset matches); timing evaluation only ([§](score-library/README.md#practice-modes-as-configurations))
- Accompaniment — PENDING: the preview sampler plays the other parts' expected sequences on the transport while one part is followed; needs… ([§](score-library/README.md#practice-modes-as-configurations))
- Piano Marvel — Real pedal/instrument validation: PENDING ([§](score-library/README.md#reference-check))
- Flowkey — separate hands = staff selection (UI PENDING) ([§](score-library/README.md#reference-check))
- Yousician — source-specific calibration UI: PENDING ([§](score-library/README.md#reference-check))
- Antescofo / Tonara-style followers — Probabilistic tempo model and accompaniment: PENDING ([§](score-library/README.md#reference-check))
- MuseScore / OSMD practice tools — Engraving depth (lyrics placement, voltas, multi-part systems) depends on our VexFlow layout: PENDING… ([§](score-library/README.md#reference-check))
- Real piano/guitar and pedal tuning of the attack ratio remains PENDING. ([§](score-library/README.md#reference-check))
- Preinstalled scores outside git (decided 2026-12-05: local-only for now). The 23 scores in `music/preinstalled/` are validated… ([§](score-library/README.md#pending))
- Native validation beyond the completed smoke test: a human voice/instrument, audible preview/metronome assessment, and longer sessions on… ([§](score-library/README.md#pending))
- Real-voice and real-instrument validation: tune `confirmFrames`, `minReattackMs` and the costs on recorded takes. Check bleed when previews… ([§](score-library/README.md#pending))
- MIDI keyboard verification (Wait mode chords, sustain pedal: recorded but not yet used). ([§](score-library/README.md#pending))
- Pocket FFI commands (`library_*`, `score_*` in `voiceloop-ffi`; the library root comes from the host). ([§](score-library/README.md#pending))
- MIDI file → score import (via `smf.rs`); PDF/image OMR (no permissive engine known; Audiveris is AGPL); audio transcription. Interfaces… ([§](score-library/README.md#pending))
- Tempo-locked, sight-reading, intonation, rhythm and accompaniment modes (see the table above). ([§](score-library/README.md#pending))
- Harmony and lead sheets (lead-sheets); acquisition (music-acquisition), which needs a library file lock or an inbox. ([§](score-library/README.md#pending))
- `xml.rs` depth/element caps; `.mxl` entry-count cap. ([§](score-library/README.md#pending))
- D.C./D.S./coda expansion in `performance_order`. ([§](score-library/README.md#pending))
- Mid-part transposition changes and mid-measure key/time changes in the model. ([§](score-library/README.md#pending))
- Cross-session weakness analysis (intervals, registers, subdivisions) from stored `SessionRecord`s. ([§](score-library/README.md#pending))

### [score-library/RENDER_INSPIRATION.md](score-library/RENDER_INSPIRATION.md)

- Not adopted: page-format (A4) layout (not useful in the webview; PENDING if printing is wanted) and dark mode (already handled through… ([§](score-library/RENDER_INSPIRATION.md#b-ui-features-to-adopt-prioritised))
- Slurs — PENDING model change; ([§](score-library/RENDER_INSPIRATION.md#c-undrawn-items-vexflow-5-implementation-notes))
- Lyrics, verse 2+ — Extender: needs MusicXML `<extend>` in the model (PENDING); ([§](score-library/RENDER_INSPIRATION.md#c-undrawn-items-vexflow-5-implementation-notes))
- Extras — A chord-grid view is a natural lead-sheet mode: PENDING in lead-sheets. ([§](score-library/RENDER_INSPIRATION.md#d-chord-symbols-lead-sheet-work))

### [voice-progress/README.md](voice-progress/README.md)

- Automatic register detection. ([§](voice-progress/README.md#what-to-record-per-profile))
- Storage format and location per profile (JSON in the app data directory?), and whether project files record the profile that made them. ([§](voice-progress/README.md#pending))
- Whether practice references are shared between profiles or kept per profile. ([§](voice-progress/README.md#pending))
- Register detection approach (manual tags first). ([§](voice-progress/README.md#pending))
- Vocal health guardrails: rest reminders, and no pushing past strain. Wording and limits to be decided with the user. ([§](voice-progress/README.md#pending))

## Games

### [games/PERCUSSION_FOLLOWUPS.md](games/PERCUSSION_FOLLOWUPS.md)

- Canonical mixed score (PENDING): extend mirrored Rust and TypeScript score domain types with unpitched instrument/display-step semantics… ([§](games/PERCUSSION_FOLLOWUPS.md#next-implementation-slices))
- Calibration flow (PENDING): schedule known clicks, collect at least the registry-defined sample count per input mode, call… ([§](games/PERCUSSION_FOLLOWUPS.md#next-implementation-slices))
- Groove editor (PENDING): add a percussion lane to Song Builder backed by `EditableGrooveDocument`. Reuse Beat Lab patterns as insertable… ([§](games/PERCUSSION_FOLLOWUPS.md#next-implementation-slices))
- Sample kits (PENDING): have the sound/library project own resource acquisition and licensing. Beat Practice should select a kit id and keep… ([§](games/PERCUSSION_FOLLOWUPS.md#next-implementation-slices))
- Hardware/accessibility (PENDING): tune onset thresholds and latency on acoustic drums and MIDI hardware; complete screen-reader… ([§](games/PERCUSSION_FOLLOWUPS.md#next-implementation-slices))

### [games/README.md](games/README.md)

- Note defence remains the separate tower-defence-style design from request 13g. ([§](games/README.md#reading-games-13g-implemented-2026-12-09))
- Full sing-through melody matching—such as singing all of Twinkle and receiving per-note matches/misses—fits the Practice Lab's… ([§](games/README.md#games-pitch-rhythm-and-reading-games))
- The Super Easy/Easy/Medium values are PENDING real-voice tuning; Hard's craft-centre clearance is fixed at ±25¢. ([§](games/README.md#games-pitch-rhythm-and-reading-games))
- Octave-specific prompts are PENDING. ([§](games/README.md#difficulty-and-note-colors-implemented-2026-11-17))
- Adaptive tempo after misses, section looping, and real-voice tuning of the new pacing/rest defaults. ([§](games/README.md#reference-check))
- Exact prompts, scoring, accessibility, and whether octave matters remain PENDING. ([§](games/README.md#reusable-performance-to-start-pattern-futurepending))
- Public-domain song library (first set implemented). Four melodies are bundled. Difficulty grouping and a larger catalog remain PENDING. ([§](games/README.md#reusable-performance-to-start-pattern-futurepending))
- Bring your own songs (research). Import a melody from a MIDI or MusicXML file (MIDI import already exists). Getting a playable vocal line… ([§](games/README.md#reusable-performance-to-start-pattern-futurepending))

### [games/groove.md](games/groove.md)

- Importing/exporting MusicXML unpitched notes and combining a percussion part with a melody staff are PENDING that mirrored Rust/TypeScript… ([§](games/groove.md#implemented-shared-written-percussion))
- Melodics — guided calibration (tap along to clicks and measure the offset automatically) ([§](games/groove.md#reference-check-beat-lab-2026-12-08))
- Complete Rhythm Trainer — chapters that suggest the next beat by grade ([§](games/groove.md#reference-check-beat-lab-2026-12-08))
- Real-hardware latency on mic and MIDI drums, and whether letter E should read differently, remain PENDING. ([§](games/groove.md#reference-check-beat-lab-2026-12-08))
- Melodics hit feedback — a dedicated high-contrast timing view ([§](games/groove.md#reference-check-pulse-gap-and-assessment-2026-12-08))
- Native speaker/input timing and the right default silent length remain PENDING hardware checks. ([§](games/groove.md#reference-check-pulse-gap-and-assessment-2026-12-08))
- Keyboard access, speech/sonification and selectable visual encodings — PENDING screen-reader and full keyboard-only hardware pass ([§](games/groove.md#reference-check-2026-12-08-before-and-after-build))
- Tempo control, metronome/count-in, layered editable drum voices — Editor is PENDING; ([§](games/groove.md#reference-check-2026-12-08-before-and-after-build))
- Device/input latency makes correct taps grade late — PENDING calibrated offset per acoustic, MIDI, keyboard and touch adapter ([§](games/groove.md#reference-check-2026-12-08-before-and-after-build))
- Missing or ambiguous rests/subdivision notation confuses learners — Test wording with teachers remains PENDING ([§](games/groove.md#reference-check-2026-12-08-before-and-after-build))
- PENDING real-hardware tuning: microphone event-delivery latency, the −24 dBFS / 18 dB noise thresholds for bongos versus hand claps, the… ([§](games/groove.md#reference-check-2026-12-08-before-and-after-build))
- `tauri dev` repeatedly rebuilds because generated `src-tauri/resources/scores/catalog.json` triggers its own resource watcher, so a native… ([§](games/groove.md#reference-check-2026-12-08-before-and-after-build))
- Any cue language, accessibility aid, or difficulty model remains PENDING until tested with real users and hardware. ([§](games/groove.md#reference-check-2026-12-08-before-and-after-build))
- Gradual fades remain PENDING. ([§](games/groove.md#candidate-games))
- Exact thresholds, scoring, colors, latency compensation, and accessibility modes are PENDING and belong in the settings registry only when… ([§](games/groove.md#shared-constraints-and-open-questions))
- Test whether touch can express the same timing exercises without turning the experience into a reaction game. ([§](games/groove.md#shared-constraints-and-open-questions))

## Theory & Library

### [music-theory/CHORD_CATALOG.md](music-theory/CHORD_CATALOG.md)

- Saved user chord-card CRUD and opening an exact Library chord in a configured Theory question. ([§](music-theory/CHORD_CATALOG.md#remaining-work))
- One timed preview event stream so scales/melodies highlight the currently sounding piano key rather than the full preview set. ([§](music-theory/CHORD_CATALOG.md#remaining-work))
- Native visual, MIDI, microphone, screen-reader and Dark/Light checks. ([§](music-theory/CHORD_CATALOG.md#remaining-work))

### [music-theory/LAB_RESEARCH.md](music-theory/LAB_RESEARCH.md)

- Compact mode (`practice.theory.compact`, auto under ~820 px height): inline Segmented labels, roles row merged into the topbar, single clef… ([§](music-theory/LAB_RESEARCH.md#ui--pending-by-impact))
- Options as an overlay (right popover, focus trap) so changes are visible live. ([§](music-theory/LAB_RESEARCH.md#ui--pending-by-impact))
- Explanation auto-open mode: `explain.autoOpen` = open / mark Why? (avoid page reflow) and `explain.layout` = push / overlay. ([§](music-theory/LAB_RESEARCH.md#ui--pending-by-impact))
- Roving tabindex for DigitalKeyboard (one tab stop, ←/→) and Segmented (radiogroup arrows). ([§](music-theory/LAB_RESEARCH.md#ui--pending-by-impact))
- Double-click consistency with dashboard widgets: add “Enlarge” to panels (`panelDoubleClick` = enlarge). ([§](music-theory/LAB_RESEARCH.md#ui--pending-by-impact))
- Streaks and celebration (reduced-motion aware), auto-next 800 ms preset. ([§](music-theory/LAB_RESEARCH.md#ui--pending-by-impact))
- Saved history per topic (first-try %, most-missed items) and a session summary. ([§](music-theory/LAB_RESEARCH.md#ui--pending-by-impact))
- Registry clean-up: arpeggio timing, key preview length, keyboard range, staff widths. ([§](music-theory/LAB_RESEARCH.md#ui--pending-by-impact))
- Scale degrees / solfège by ear and sung (new `degrees` topic; `Rendering.context` for a cadence/drone). ([§](music-theory/LAB_RESEARCH.md#curriculum--pending-by-learner-value-for-a-singer))
- Ear presets for intervals/chords (Sound prompt; `gradeName` gets `prompt`; quality-only judging). ([§](music-theory/LAB_RESEARCH.md#curriculum--pending-by-learner-value-for-a-singer))
- Key signatures + enharmonic keys (VexFlow key signatures in TheoryStaff). ([§](music-theory/LAB_RESEARCH.md#curriculum--pending-by-learner-value-for-a-singer))
- Circle of fifths, relative/parallel keys (`circle` block). ([§](music-theory/LAB_RESEARCH.md#curriculum--pending-by-learner-value-for-a-singer))
- Roman numerals, function, cadences (multi-chord `Rendering.groups`). ([§](music-theory/LAB_RESEARCH.md#curriculum--pending-by-learner-value-for-a-singer))
- Alto/tenor clefs · 7. figured-bass inversion labels · 8. modes by character · ([§](music-theory/LAB_RESEARCH.md#curriculum--pending-by-learner-value-for-a-singer))
- Compound intervals · 10. transposition (transposing-instrument presets) · ([§](music-theory/LAB_RESEARCH.md#curriculum--pending-by-learner-value-for-a-singer))
- Note values/time signatures (reading; links to Beat Lab) · 12. non-chord tones · 13. voice leading. ([§](music-theory/LAB_RESEARCH.md#curriculum--pending-by-learner-value-for-a-singer))
- Top complaints to avoid: mic grading jumping early (need onset gate + min hold + noise calibration), enharmonic pedantry, no mistake… ([§](music-theory/LAB_RESEARCH.md#competitor-research--what-to-adopt-behaviour-only))

### [music-theory/README.md](music-theory/README.md)

- Recurring problems and status: accidental drags while clicking controls — *handled* (drag only from the ⠿ handle); a hidden element you… ([§](music-theory/README.md#reference-check-panel-layout))
- A `MistakeKind` diagnosis per topic with “how to avoid this next time” tips; diagram blocks `tower` (rotating inversion), `ladder` (quality… ([§](music-theory/README.md#explanation-review-agent-audit-2026-12-08))
- Expanding them from settings-selected roots, qualities and inversions remains PENDING. ([§](music-theory/README.md#relationship-to-current-code))
- Note-reading pools PENDING. ([§](music-theory/README.md#delivery-slices))
- Progressive hints, lessons per sub-skill ("Drill this"), more terms (cadence, mode names, figured bass). ([§](music-theory/README.md#glossary-and-lessons-2026-12-08))

### [music-theory/WIKI.md](music-theory/WIKI.md)

- Curriculum design (#19): more learning paths, levels, prerequisites, review; checks as scored Theory exercises. ([§](music-theory/WIKI.md#curriculum-hooks-19))
- Dynamics/articulation sound examples need velocity and gate on preview notes; percussion notation as an explain block; song-building and improvisation tutorials; explain panel back history. ([§](music-theory/WIKI.md#pending))

### [music-theory/REFERENCE_CHECK.md](music-theory/REFERENCE_CHECK.md)

- Explicit exact-versus-enharmonic search mode is still PENDING. Playback marks chord keys together; timed per-note highlighting for scales… ([§](music-theory/REFERENCE_CHECK.md#after-build-check))
- Saved custom chord cards; distractor difficulty levels; exhaustive tests for the sixth/added/extended families; native keyboard/MIDI/… ([§](music-theory/REFERENCE_CHECK.md#after-build-check))

### [lead-sheets/README.md](lead-sheets/README.md)

- Parse coverage for `alt`, `sus` ambiguities, polychords (`C/D` vs slash bass), and `N.C.`. ([§](lead-sheets/README.md#reference-check))

### [music-acquisition/FREE_SOURCES.md](music-acquisition/FREE_SOURCES.md)

- Browse/fetch from inside the Library UI (would need a network permission decision). ([§](music-acquisition/FREE_SOURCES.md#openscore-lieder-searchable-index-fetched-on-demand))
- Freed Jazz (freedjazz.org) — chord data loss PENDING) ([§](music-acquisition/FREE_SOURCES.md#openscore-lieder-searchable-index-fetched-on-demand))
- Mutopia — needs conversion (PENDING quality) ([§](music-acquisition/FREE_SOURCES.md#openscore-lieder-searchable-index-fetched-on-demand))
- Eyes and Ears / The Trained Ear — bundle as separate files with SA notice (PENDING confirm) ([§](music-acquisition/FREE_SOURCES.md#openscore-lieder-searchable-index-fetched-on-demand))
- Hymnary.org FlexScores — import-only (PENDING) ([§](music-acquisition/FREE_SOURCES.md#openscore-lieder-searchable-index-fetched-on-demand))
- Open Hymnal — import-only (PENDING) ([§](music-acquisition/FREE_SOURCES.md#openscore-lieder-searchable-index-fetched-on-demand))
- Nottingham Music Database — import-only (PENDING) ([§](music-acquisition/FREE_SOURCES.md#openscore-lieder-searchable-index-fetched-on-demand))
- No free MusicXML for Concone/Vaccai/Marchesi vocalises or solfeggi (encode ourselves from IMSLP scans, release CC0); no open drum notation… ([§](music-acquisition/FREE_SOURCES.md#gaps))
- Needs the user's go-ahead: downloading PDMX (1.9 GB), MuseScore CLI conversion of OpenScore, importing PENDING-licence sources. ([§](music-acquisition/FREE_SOURCES.md#variety-pack-plan-60-pieces--10-categories--6))

### [music-acquisition/README.md](music-acquisition/README.md)

- Where code lives — crate vs `[[bin]]` in voiceloop-score; ([§](music-acquisition/README.md#reconciliation-with-the-current-code))
- Concurrent app + CLI — choose after prototyping; ([§](music-acquisition/README.md#reconciliation-with-the-current-code))
- HTTP — `ring`/`webpki-roots` licenses (`OpenSSL`-style, `CDLA-Permissive-2.0`) are NOT in the list: PENDING add or choose another crypto… ([§](music-acquisition/README.md#reconciliation-with-the-current-code))
- Whether `music/` is tracked, and whether personal-use manifests should be git-ignored; the manifest is data, not distributable music. ([§](music-acquisition/README.md#research-manifest-location))
- Library root: `--library <dir>` or `VOICELOOP_LIBRARY`, default the same app-data path the app uses (PENDING: confirm path from… ([§](music-acquisition/README.md#cli-design-music-crate-voiceloop-cli))
- IReal Pro — Not applicable now (PENDING: possible future importer; ([§](music-acquisition/README.md#reference-check))
- music21 reference check: ABC import is PENDING ([§](music-acquisition/README.md#reference-check))
- Handled/PENDING summary: handled by design (not yet built): sniffing, BOM, dedup, provenance, SSRF. PENDING: ABC, iReal, PDF OMR, scanner… ([§](music-acquisition/README.md#reference-check))
- Bundled lead sheets lost their chord symbols (found 2026-12-08) ([§](music-acquisition/README.md#pending-bundled-lead-sheets-lost-their-chord-symbols-found-2026-12-08))

## Produce / Studio

### [produce/README.md](produce/README.md)

- Later (PENDING): MIDI regions, time-stretch/warp (signalsmith-stretch, MIT, is the candidate), automation, effects, stereo/pan, recording… ([§](produce/README.md#slices))
- A "remove unused assets" command. ([§](produce/README.md#engine-status-2026-11-18))
- Pan is stored only (the engine is mono). ([§](produce/README.md#pending))
- Rate conversion of an arrangement after an audio restart at a new rate runs on the control thread when the next arrangement request arrives… ([§](produce/README.md#pending))
- Not exercised against real hardware yet: playback through the device, position events in the running app, the async Tauri commands. ([§](produce/README.md#pending))
- Arrangement undo is the UI's job (`arrangement_set` with the previous doc). ([§](produce/README.md#pending))
- A `loopEnabled` flag in the contract. ([§](produce/README.md#ui-deviations))
- An optional loop phase in `ArrangementRegion`. ([§](produce/README.md#ui-deviations))
- Hardware playback through a real device (the engine side, slices 2–3, is built; see "Engine status"). ([§](produce/README.md#ui-deviations))
- Lane and master meters, master gain (contract has neither). ([§](produce/README.md#ui-deviations))
- Marquee selection; touch long-press for context menus (right-click, Shift+F10 and the overflow routes work today); pinch zoom. ([§](produce/README.md#ui-deviations))
- A playhead mark inside the ruler (the playhead line sits under the sticky ruler). ([§](produce/README.md#ui-deviations))
- MIDI regions, warp/stretch, automation, tempo changes (as in Slices above). ([§](produce/README.md#ui-deviations))

### [produce/REFERENCES.md](produce/REFERENCES.md)

- Crossfades are PENDING (DAWproject uses a negative fadeIn; OTIO uses a `Transition`). ([§](produce/REFERENCES.md#contract-suggestions-small-optional))
- Musical time (PENDING, with tempo changes). When tempo changes land, add `timeBase: "frames" / "beats"` per region (Logic/Bitwig: audio… ([§](produce/REFERENCES.md#contract-suggestions-small-optional))
- Comping: Logic take folders and quick-swipe comping; Ardour layered regions. PENDING for PRODUCE (it needs recording into PRODUCE first). ([§](produce/REFERENCES.md#4-interaction-conventions-public-docs))
- Move to creek-style streaming only when projects outgrow RAM (PENDING threshold setting). ([§](produce/REFERENCES.md#5-realtime-arrangement-playback-design-notes))
- Crossfades and overlap layering, comping, musical-time regions and warp markers, multi-resolution peaks command, disk-streaming threshold. ([§](produce/REFERENCES.md#recommended-for-voiceloop))

### [track-system/README.md](track-system/README.md)

- Exact Hardware behavior matrices and which physical devices will be measured. ([§](track-system/README.md#pending))
- Whether a single track may record raw voice and interpreted MIDI together, or whether the UI presents a linked two-track group backed by… ([§](track-system/README.md#pending))
- MIDI scheduling/look-ahead, instrument voice limits, sample streaming, and mobile CPU/memory budgets. ([§](track-system/README.md#pending))
- Stereo, pan and per-track routing implementation from the hardware I/O design. ([§](track-system/README.md#pending))
- Preset file interchange and whether factory preset updates can be diffed or migrated after a project has embedded resolved values. ([§](track-system/README.md#pending))
- Automation model for interpreter, instrument, and filter parameters. ([§](track-system/README.md#pending))

### [sound-library/README.md](sound-library/README.md)

- Exact source/licensing or original recording plan for each factory pack. ([§](sound-library/README.md#pending))
- Library database choice and migration strategy; project files remain portable and must not depend on one machine's database ids alone. ([§](sound-library/README.md#pending))
- Stereo sample renderer, disk streaming threshold and per-platform memory budgets. ([§](sound-library/README.md#pending))
- Sustain-loop editor and automatic loop-point suggestion quality. ([§](sound-library/README.md#pending))
- Whether sampler assets live in the app library, inside each project, or both with deduplication; default direction is library plus project… ([§](sound-library/README.md#pending))
- SFZ/SF2/DLS import. Do not promise these until parser, generator semantics, sample licensing and realtime limits are scoped. ([§](sound-library/README.md#pending))
- Articulation switching/keyswitches, legato transitions, round-robin reset behavior and MPE. ([§](sound-library/README.md#pending))

### [visualization/README.md](visualization/README.md)

- Ticks for free-length loops (`LoopMode` without a bar/beat length): no ticks, ticks from the master loop, or ticks from an inferred tempo? ([§](visualization/README.md#pending))
- Whether to add a separate mixed-total summary in addition to the implemented per-layer peak envelope. ([§](visualization/README.md#pending))
- Default 12-color palette (for example a hue wheel aligned to the circle of fifths, or to chromatic order). ([§](visualization/README.md#pending))
- Whether loop rings color layers by detected note, or keep a per-track color. ([§](visualization/README.md#pending))

## Platform

### [settings/README.md](settings/README.md)

- Registry location: a TS-only registry (frontend owns labels/descriptions, the engine owns values), or a shared schema generated for both… ([§](settings/README.md#pending))
- Where app-scope frontend-only settings (theme, note colors, View toggles) persist: a new app settings file next to `audio-settings.json`… ([§](settings/README.md#pending))
- Settings search is required: match label, description, category, synonyms and stable id; open and highlight the exact control. Reuse the… ([§](settings/README.md#pending))
- Whether settings get per-category reset and import/export. ([§](settings/README.md#pending))
- Settings-page layout once the count grows: the current `SettingsSheet` drawer versus a full page with categories. ([§](settings/README.md#pending))

### [navigation/COHESION.md](navigation/COHESION.md)

- Alternative for B, PENDING: a "space switch" (Make / Train toggle that swaps the tab set, like DaVinci Resolve pages) instead of grouped… ([§](navigation/COHESION.md#keep-it-splittable-cheap-insurance))
- Practice-tool consolidation ([§](navigation/COHESION.md#pending-practice-tool-consolidation))

### [navigation/README.md](navigation/README.md)

- Per-view Continue cards on the Practice home (one Continue for the tab today). ([§](navigation/README.md#still-pending))
- Global ⌘K search over the Practice catalog (hub search covers Practice only). ([§](navigation/README.md#still-pending))
- "Use it in › Play" (reference → looper) needs engine support. ([§](navigation/README.md#still-pending))
- Sing it back for songs and scales (melody → reference conversion). ([§](navigation/README.md#still-pending))
- Favorites and global ⌘K search. ([§](navigation/README.md#still-pending))
- Theory question state does not resume (Continue reopens the page). ([§](navigation/README.md#still-pending))
- Back pressed while a Sing nav change is loading may restore the old page (rare, untested). ([§](navigation/README.md#still-pending))
- Fold `TheoryStaff` into `notation/Staff`; merge the three hold detectors; unify Practice/Glider difficulty types. ([§](navigation/README.md#still-pending))
- Remaining raw `<select>`s outside Practice/Games (Project, Input controls, Transport, Noise, Effects, Produce toolbar). ([§](navigation/README.md#still-pending))
- Esc-back is off in Produce (no pages there). ([§](navigation/README.md#still-pending))
- Confusing overlap between similar modes (Missions/Workouts) — entry-point duplication was reduced, but the growing Practice area still… ([§](navigation/README.md#reference-check))

### [persistence/INTERFACE.md](persistence/INTERFACE.md)

- Not tested on a device (PENDING). ([§](persistence/INTERFACE.md#file-dialogs-tauri-plugin-dialog-28-mit-or-apache-20))

### [persistence/README.md](persistence/README.md)

- PENDING cross-workspace requirement: provide consistent deletion for every kind of saved work. ([§](persistence/README.md#persistence-and-interoperability))
- RF64 is not supported (4 GiB limit; PENDING). ([§](persistence/README.md#audio-files))
- Manual DAW checks above (REAPER stems/MIDI, REAPER `.rpp`, GarageBand, Logic): not run. ([§](persistence/README.md#pending))
- UI integration: dialog calls in `bridge.ts` (`@tauri-apps/plugin-dialog`), quit prompt from `unsavedChanges`, recovery prompt at start-up… ([§](persistence/README.md#pending))
- IOS: folder packages cannot go through the dialog plugin; an in-app project list under Documents is needed (see `INTERFACE.md`).… ([§](persistence/README.md#pending))
- Persist `timingSuspect` per layer in `project.json`. ([§](persistence/README.md#pending))
- Verify the implemented parked-looper stop/restart restoration through the native app, including sample-rate changes and unsaved-work… ([§](persistence/README.md#pending))
- Lock file against two writers on one package; RF64 for > 4 GiB files. ([§](persistence/README.md#pending))
- Manually verify the implemented REAPER `.rpp` export; consider DAWproject later when VoiceLoop has richer clips/automation (see… ([§](persistence/README.md#pending))
- MIDI clip playback in the engine (imported MIDI is data only). ([§](persistence/README.md#pending))
- Frontend mirror: `src/models/domain.ts` must replace its `Project`, `Session`, `Track`, `AudioClip`-based project types with the document… ([§](persistence/README.md#pending))
- Proposed decision for `docs/DECISIONS.md` (lead): *D-0xx Projects are folders of content-addressed float WAV layers plus a versioned… ([§](persistence/README.md#pending))

### [quality/PERSISTENCE_REVIEW.md](quality/PERSISTENCE_REVIEW.md)

- This is documented as PENDING rather than claimed complete, so it is not counted above, but shipping document packages should add an… ([§](quality/PERSISTENCE_REVIEW.md#s2-no-two-writer-exclusion-exists-for-package-saves))

### [frontend/INTERACTION_DESIGN.md](frontend/INTERACTION_DESIGN.md)

- Define the initial command registry and persistence format. ([§](frontend/INTERACTION_DESIGN.md#pending-design-work))
- Inventory context-menu actions for every selectable domain object. ([§](frontend/INTERACTION_DESIGN.md#pending-design-work))
- Define gesture conflict rules for timeline/waveform editing. ([§](frontend/INTERACTION_DESIGN.md#pending-design-work))
- Prototype the primary/sub-navigation hierarchy with Studio and Practice Lab. ([§](frontend/INTERACTION_DESIGN.md#pending-design-work))
- Decide which detail surfaces are inspectors, modals, sheets, or full routes. ([§](frontend/INTERACTION_DESIGN.md#pending-design-work))
- Test right-click, keyboard context menus, VoiceOver, trackpad, touch, and Pencil behavior on actual devices. ([§](frontend/INTERACTION_DESIGN.md#pending-design-work))

### [frontend/README.md](frontend/README.md)

- Expose `set_looper_config` as a Tauri command, report `maxTracks` in `LooperState`, raise `MAX_TRACKS` to at least 10, and define whether… ([§](frontend/README.md#add-track))
- Long-press on touch (the ⋯ button covers touch for now), rebindable bindings and a command palette, and a sub-navigation bar. ([§](frontend/README.md#interaction-direction-first-cheap-slice-per-interaction_designmd))
- MIDI performance mappings, instruments and MIDI clip playback remain PENDING. ([§](frontend/README.md#pending))
- Loopback calibration has engine, Tauri and Settings UI support, but it still needs physical cable/device verification. ([§](frontend/README.md#pending))
- Advanced `LooperConfig` pool/duration controls have no general UI; normal track add/remove works live up to the 16-track capacity. ([§](frontend/README.md#pending))
- Light theme. The tokens are ready, but only the dark palette is defined. ([§](frontend/README.md#pending))
- Metronome gain and accent are not exposed (`gainDb`, `accentDownbeat`). ([§](frontend/README.md#pending))
- Proposed decision: keep engine protocol types in `src/engine/protocol.ts`, separate from `models/domain.ts`, with the field lists… ([§](frontend/README.md#pending))
- Guard Save / Don't save / Cancel before in-app New/Open (the current flow asks for explicit discard confirmation; quit has the full… ([§](frontend/README.md#round-3-status-stopped-early-at-the-token-limit))
- Execute save/open/recovery/import/export against real recorded audio. ([§](frontend/README.md#round-3-status-stopped-early-at-the-token-limit))
- Moving the keyboard shortcuts onto the shared command list. ([§](frontend/README.md#round-3-status-stopped-early-at-the-token-limit))

### [product-backlog/README.md](product-backlog/README.md)

- Whether the quickest capture surface is a top-bar button, command-palette action, keyboard shortcut, or all three; ([§](product-backlog/README.md#in-app-bug-and-feature-inbox))
- Storage format and whether resolved entries remain searchable; ([§](product-backlog/README.md#in-app-bug-and-feature-inbox))
- Optional conversion to a GitHub issue after an explicit preview/confirmation; ([§](product-backlog/README.md#in-app-bug-and-feature-inbox))
- Reference check before implementation: compare local feedback/issue inboxes in 2–4 creative tools and recurring complaints about privacy… ([§](product-backlog/README.md#in-app-bug-and-feature-inbox))

## Mobile (Pocket and iOS)

### [ios/COMPATIBILITY_MATRIX.md](ios/COMPATIBILITY_MATRIX.md)

- Shown as a single package document — PENDING. ([§](ios/COMPATIBILITY_MATRIX.md#files-and-projects))

### [ios/PRODUCT_APPS.md](ios/PRODUCT_APPS.md)

- Final app name(s), icon and whether usage supports splitting an experience into a standalone App Store product later. ([§](ios/PRODUCT_APPS.md#pending))
- Continuous pitch-bend correction algorithm and the exact musical mapping of intermediate Tune amounts. ([§](ios/PRODUCT_APPS.md#pending))
- Voice Melody note-change hysteresis, minimum hold, vibrato preservation and octave-error policy; all become registry settings before… ([§](ios/PRODUCT_APPS.md#pending))
- Mobile storage policy and user-facing cleanup for raw voice, which now defaults on. ([§](ios/PRODUCT_APPS.md#pending))
- Song length/part limits and mobile memory policy. ([§](ios/PRODUCT_APPS.md#pending))
- ICloud/desktop synchronization. Local save, backup, sync and collaboration must remain distinct states. ([§](ios/PRODUCT_APPS.md#pending))

### [ios/README.md](ios/README.md)

- Visibility in Files — PENDING. ([§](ios/README.md#g-project-storage-status-supported-with-work))
- Import / export — Format choice is PENDING with the persistence agent. ([§](ios/README.md#g-project-storage-status-supported-with-work))
- Everything marked *unverified*, which needs Xcode plus a device. ([§](ios/README.md#7-pending))
- H4n Pro behaviour on the user's iPad/iPhone (class compliance, 44.1 vs 48 kHz, channel count, power). ([§](ios/README.md#7-pending))
- `defaultToSpeaker` vs headphone routing behaviour on iPhone with our options. ([§](ios/README.md#7-pending))
- Persistence agent's final package format, export archive choice, and UTType declaration. ([§](ios/README.md#7-pending))
- Whether `src-tauri/gen/apple` is committed (lead decision; Tauri's convention is yes, minus build output). ([§](ios/README.md#7-pending))
- `bundle.iOS.minimumSystemVersion` "17.0" and `developmentTeam` in `tauri.conf.json` (lead/user; proposed diff in BUILD_AND_INSTALL.md). ([§](ios/README.md#7-pending))
- Decision record for "AVAudioSession layer in Rust via objc2" and "CPAL 0.18.2 upgrade" (proposed D-0xx for the lead). ([§](ios/README.md#7-pending))

### [ios/SWIFT_APP.md](ios/SWIFT_APP.md)

- On-device run (mic permission, audio session, latency, Airplane Mode). ([§](ios/SWIFT_APP.md#pending))
- Background audio and lock-screen behaviour; App Intents for hands-free commands. ([§](ios/SWIFT_APP.md#pending))
- Signing/team setup, app icon, final app name. ([§](ios/SWIFT_APP.md#pending))
- A shared generated mirror of the domain types (Swift and TypeScript are hand-written today). ([§](ios/SWIFT_APP.md#pending))
- From RUST_VS_SWIFT_2026-11-19.md: an on-device latency/dropout harness (128 vs 256 frames, speaker, wired, HFP, A2DP); a single duplex… ([§](ios/SWIFT_APP.md#pending))

### [song-builder/README.md](song-builder/README.md)

- Thresholds still need tuning on real voices (PENDING). ([§](song-builder/README.md#reference-check))
- Speaker bleed retriggering drums without headphones: PENDING (gate thresholds only). ([§](song-builder/README.md#reference-check))
- Voice (raw) — engine clip recording/playback ([§](song-builder/README.md#track-types-2026-11-19))
- Voice + tune — needs Voice (raw) plus a TD-PSOLA corrector (reference check: ~50–75 ms live latency expected) ([§](song-builder/README.md#track-types-2026-11-19))
- No sound after locking and unlocking — Background audio stays PENDING ([§](song-builder/README.md#second-device-test-2026-11-19-and-fixes))
- PENDING from the reference check: multi-select/lasso and bulk quantize; per-note velocity slider; triplet snaps beyond 1/8T; a "Draw" mode… ([§](song-builder/README.md#editor-chords-and-track-lengths-2026-11-19))
- Looper track (record audio layers and overdub over a track's loop): build on the desktop looper engine… ([§](song-builder/README.md#pending))
- Sections (owner idea): start a new section, play through all sections in order (a bar or more each) for dynamics, then return to an earlier… ([§](song-builder/README.md#pending))
- Sampled piano: a reduced Salamander Grand V3 set (CC BY 3.0, ~10–20 MB, 2 velocity layers, ~25–30 zones) with attribution; the synth piano… ([§](song-builder/README.md#pending))
- Background audio setting (`whilePlaying` / `always` / `off`) with the Audio background mode; one lifecycle state machine owned by the… ([§](song-builder/README.md#pending))
- Voice (raw) and Voice + tune tracks (see Track types). ([§](song-builder/README.md#pending))
- Voice → piano: a faster provisional pitch path (YIN window ≈ 35 ms today), per-note envelope velocity, octave-leap handling, tap-to-correct… ([§](song-builder/README.md#pending))
- Mic auto-mute ramps exactly at the first captured frame; today it switches when recording starts (after the count-in), with the engine's… ([§](song-builder/README.md#pending))
- Real beatboxing on a device: recognition thresholds and gate defaults. ([§](song-builder/README.md#pending))
- Keep the raw voice recording beside the hits (only hit events are stored today). ([§](song-builder/README.md#pending))
- Voice Melody (sing → notes, Tune); melody parts are touch-only. ([§](song-builder/README.md#pending))
- Sampled piano and sample-based kits from the sound library (synthesized for now). ([§](song-builder/README.md#pending))
- Several songs, project packages, M4A/WAV export and the share sheet. ([§](song-builder/README.md#pending))
- A per-part Tightness override; song rename UI. ([§](song-builder/README.md#pending))
- Engine events for melody/hit playback flashes (the grid lights as the playhead passes; piano keys light only on touch). ([§](song-builder/README.md#pending))
- Background audio; idle CPU (part effect chains keep running while stopped, to finish tails). ([§](song-builder/README.md#pending))
- From the Codex evaluation: echo-cancelled input for speaker use (`setPrefersEchoCancelledInput`); adaptive noise-floor onsets plus spectral… ([§](song-builder/README.md#pending))

### [song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md)

- No multi-note selection or bulk quantize — lasso/multi-select after the single-note editor is stable ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommended-interaction))
- Velocity editing — selected-note velocity slider ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommended-interaction))
- Taper/fade per MIDI note is unusual — per-event taper field and renderer envelope ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommended-interaction))
- Accessible editing without gestures — selected-note inspector with Start, Length, Pitch, Fade and Delete controls ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommended-interaction))
- Pocket has no project key/scale model — PENDING, prerequisite: project key and scale, default C major ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommended-design))
- Arpeggiator and comping patterns — PENDING, nice-to-have ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommended-design))
- Changing loop length may destroy material — hidden nondestructive source span per track ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommended-model-and-ui))
- Feedback decay is destructive or difficult to undo — PENDING nondestructive rendered decay ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommendation-reuse-cratesvoiceloop-enginesrclooper))
- Speaker bleed is rerecorded — confirm tail/send muting and headphones behavior ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommendation-reuse-cratesvoiceloop-enginesrclooper))
- Memory grows with track length × layers — Pocket-specific pool budget and clear capacity UI ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommendation-reuse-cratesvoiceloop-enginesrclooper))
- Song and looper transports drift or restart differently — PENDING, must-have: shared origin/tempo and restart tests ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommendation-reuse-cratesvoiceloop-enginesrclooper))
- Mono looper cannot preserve stereo imports or effects — PENDING for imported stereo clips ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommendation-reuse-cratesvoiceloop-enginesrclooper))
- CPU spikes/crackling with complex routing and mismatched rates — fixed per-track voice/layer budget and device stress test ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommendation-reuse-cratesvoiceloop-enginesrclooper))
- Sample starts add latency — trim leading silence and test note-on latency ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommendation))
- Voice stealing clicks — short steal fade and piano-specific polyphony budget ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommendation))
- University of Iowa has permission language but no standard SPDX/CC identifier — archive permission evidence or obtain written confirmation ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#recommendation))
- Output dies after unlock — PENDING, must-fix: one event-driven state machine ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#6-microphone-in-the-background))
- Background audio entitlement missing from Pocket target — add to native target ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#6-microphone-in-the-background))
- Scene background stops audio even when user expects playback — backgroundAudio setting ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#6-microphone-in-the-background))
- Missing end-interruption leaves app stuck — foreground reconciliation; ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#6-microphone-in-the-background))
- Headphone removal suddenly plays on speaker — pause on old output removal ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#6-microphone-in-the-background))
- Media reset auto-resumes unexpectedly — rebuild stopped ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#6-microphone-in-the-background))
- Background recording regressions occur across OS releases — lock/unlock/interruption matrix on every supported iOS generation ([§](song-builder/REFERENCE_CHECK_EDITOR_LOOPS.md#6-microphone-in-the-background))

### [song-builder/REFERENCE_CHECK_VOICE_TRACKS.md](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md)

- Similar syllables are confused — confidence/rejection result, retained examples/variance, confusion test specifically for Da/Ba/K/Ts ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--1-percussion-da-ba-k-ts--drums))
- Missed soft attacks versus false triggers — adaptive floor, attack/release hysteresis, spectral flux, real-device precision/recall corpus ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--1-percussion-da-ba-k-ts--drums))
- Velocity changes unpredictably with mic distance or training loudness — noise-relative normalized envelope mapping; ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--1-percussion-da-ba-k-ts--drums))
- Raw vocal performance is unavailable — capture raw mic alongside drum events ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--1-percussion-da-ba-k-ts--drums))
- Raw voice is not retained in Song Builder — PENDING, must-have: immutable raw take with latency-aligned loop window ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--2-voice-raw))
- Quiet takes and clipped takes — clipping warning and nondestructive playback gain; ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--2-voice-raw))
- FX alter or obscure the source — PENDING integration ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--2-voice-raw))
- Pitch flickers between neighboring notes — provisional live target state using allowed-set boundaries ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--3-voice-to-piano))
- Real octave leaps versus octave errors — provisional visual target immediately; ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--3-voice-to-piano))
- Note-on arrives only after note-off — PENDING, must-have: provisional NoteOn/TargetChange/NoteOff stream ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--3-voice-to-piano))
- Dynamics are unavailable in `NoteEvent` — per-note envelope/peak and normalized velocity ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--3-voice-to-piano))
- Conversion requires cleanup — tap-to-correct pitch, onset, duration, and velocity ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--3-voice-to-piano))
- Formant correction is better in high-quality/offline modes — later offline/HQ render; ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#reference-check--4-voice-with-auto-tune))
- A dedicated adaptive short-window tracker is PENDING if device tests exceed 60 ms median mouth-to-ear latency. ([§](song-builder/REFERENCE_CHECK_VOICE_TRACKS.md#recommended-realtime-safe-rust-design))

### [song-builder/REFERENCE_EVAL_2026-11-19.md](song-builder/REFERENCE_EVAL_2026-11-19.md)

- Build a recorded evaluation corpus and confusion harness. Capture consenting, labeled examples across users, syllables, distances… ([§](song-builder/REFERENCE_EVAL_2026-11-19.md#ranked-fixes))
