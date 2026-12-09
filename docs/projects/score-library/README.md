# Score library and score following

Practice from written music: import MusicXML into an app-wide music library,
open a score in Practice Lab, play or sing, and see a cursor follow you, with
feedback that recovers from mistakes. The engine contract is
[INTERFACE.md](INTERFACE.md). Decisions: D-022, D-023, D-024 in
[DECISIONS.md](../../DECISIONS.md). Follow-on plans:
[music-acquisition](../music-acquisition/README.md),
[lead-sheets](../lead-sheets/README.md).

**Status (2026-12-03):** the Rust crate, engine session, Tauri commands,
TypeScript contract and React workspace are built and tested automatically.
A native smoke test passed for import, microphone following, results and
history after restart. The microphone input was an audible synthesized phrase;
human voice/instrument and MIDI-keyboard validation remain.

## Status

| Category | Items |
| --- | --- |
| **Implemented, validated by automated tests** | Canonical score model; MusicXML import (partwise and timewise, `.mxl`, UTF-8 and UTF-16); repeat and ending expansion; tempo map; expected sequence (ties merged, voices and staves merged into onsets, top-line selection, transposing instruments); library (import, list, search, edit, remove to trash, persistence across handles, sessions, damaged/newer files skipped); microphone note-start and onset-gated chord adapters; MIDI adapter; follower (exact, wrong, skipped, extra, repeated, sustained, pauses, tempo changes, low confidence, restart, reposition, scoop revision, octave tolerance, transpose, Wait mode, MIDI and microphone chords, loop passes); final evaluation; full synthetic-voice path (audio → YIN → segmenter → follower → evaluation); engine session over the real `Analyzer`; JSON shapes |
| **Implemented, validated natively** | Tauri commands; engine microphone wiring; library import/open; microphone follow; results; session persistence and history after restart |
| **Partially implemented** | Practice modes other than Free following, Wait and Loop; renderer gaps listed in [HANDOFF.md](HANDOFF.md) and [RENDER_INSPIRATION.md](RENDER_INSPIRATION.md) |
| **Known limitations** | Single microphone notes are monophonic. Automatic microphone chords use a conservative 2–4-note spectral estimate and distinct pitch classes, not exact voicings; dense/quiet chords, octave doublings and heavy resonance remain harder than MIDI. Live marks are provisional. D.C./D.S./coda are not followed. Grace notes are not required. Harmony is not parsed yet. Timing is relative to the player's own tempo. Real-instrument tuning remains pending. |
| **Technical debt** | Types are mirrored by hand in Rust and TS (D-009). The engine's follow costs are not exposed in the registry. The library has no file lock against a second process (needed by the acquisition CLI). `xml.rs` has no depth or element-count cap (see Security). |
| **Future milestones** | See [PENDING](#pending). |

## Audit: what existed and what was reused

| Existing piece | Where | Used for |
| --- | --- | --- |
| YIN pitch tracker | `voiceloop-analysis/src/{pitch,tracker}.rs` | Microphone pitch frames (unchanged) |
| `NoteSegmenter` | `voiceloop-analysis/src/segment.rs` | Note detection for the follower. **Extended** with `active()` / `ActiveNote`, so a note can be reported when it starts, not only when it ends |
| Onset detector | `voiceloop-analysis/src/onset.rs` | Splitting re-attacks of the same pitch |
| MIDI input with host-time stamps | `voiceloop-engine/src/midi_in.rs`, `hardware.rs` | MIDI performance events (tapped from `drain_midi`) |
| Control-thread service pattern (Practice) | `voiceloop-engine/src/practice/`, `engine.rs` | `score_follow.rs` follows the same pattern: request enum, event queue, `on_analysis`, `InputReason::Practice` |
| Offline melody alignment | `voiceloop-analysis/src/melody.rs` | Design reference only. The follower needs online, chord-aware alignment |
| VexFlow 5 staff (MIT) | `src/notation/` | Rendering approach and theme ink (D-023) |
| Preview piano, looper metronome | `preview.rs`, `looper/click.rs` | Playback and metronome for score practice |
| Settings registry | `src/settings/registry.ts`, SETTINGS_INDEX | `score.*` settings |

**Missing before this work:** a score model, MusicXML import, an app-wide
library, note-start events, online score following, and session history per
piece.

## Architecture

```text
 MusicXML / .mxl ─▶ musicxml.rs ─▶ Score (model.rs) ─▶ library.rs  <app data>/library/works/<id>/
                                     │
                                     ▼ timeline.rs: repeats → performance order, tempo map
                                ExpectedSequence
                                     │
 analysis thread ─▶ engine control thread (score_follow.rs)
   pitch/onset/gap ─▶ perf::MicNoteTracker ─┐
 MIDI ports ───────▶ perf::MidiNoteAdapter  ├▶ PerformanceEvent ─▶ follow::ScoreFollower ─▶ scoreFollow event
 (future transcriber) ──────────────────────┘                          │ score_stop
                                                         evaluate.rs ─▶ SessionRecord ─▶ library (sessions/)
 src-tauri: library_* (Mutex<MusicLibrary>), score_* (Engine) ─▶ src/score (React)
```

- `crates/voiceloop-score`: pure Rust (no audio I/O, threads or Tauri). Shared
  by the desktop engine, by tests, and later by Pocket through the FFI.
- `crates/voiceloop-engine/src/score_follow.rs`: routes engine input into a
  `PracticeSession`. It never runs in an audio callback, and no audio crosses
  the bridge.
- The Tauri shell loads scores from the library itself, so `score_start` never
  ships a score over IPC.

## Score model (`model.rs`)

| Concept | Representation |
| --- | --- |
| Time | `Ticks = i64` at `TICKS_PER_QUARTER = 10080` (2⁵·3²·5·7: exact for triplets, quintuplets, septuplets and 128ths). Seconds only come from `TempoMap` |
| Written vs performed | `Score.measures` are in written order with repeat/ending flags. `timeline::performance_order` gives `MeasureOccurrence`s; a repeated measure keeps one identity and gets several occurrences |
| Parts, staves, voices | `Part.staves`, `ScoreEvent.voice`/`staff`; clef changes per staff |
| Notes and chords | `ScoreEvent` (note or rest, chord tones in `notes`), with type, dots, tuplet, grace, cue, articulations, slurs and lyrics |
| Pitch | Written `Pitch {step, alter, octave}`. Sounding pitch = `Part::sounding_midi` (applies `Transpose`) |
| Ids | `<part>-m<measure>-e<n>` for events and `…-n<k>` for notes, in file order: stable on re-import of an unchanged file |
| Unsupported | `Score.unsupported`: kind, effect in plain words, count, first measure, part. Never silently dropped |
| Versioning | `formatVersion` (score 1, work 1, session 1). `library.rs` holds `migrate_work` / `migrate_score`; newer versions are refused with `TooNew` |

### MusicXML coverage

| Supported | Approximated | Unsupported (listed in `unsupported`) |
| --- | --- | --- |
| partwise, timewise, `.mxl` (stored/deflate) | durations not exact at 10080 ticks are rounded (`inexactDuration` warning) | `<harmony>` chord symbols (`chordSymbol`; see [lead-sheets](../lead-sheets/README.md)) |
| divisions, `backup`/`forward`, `chord` | composite time signatures are summed | D.C./D.S./To Coda/Fine (`navigation`), segno/coda (`navigationMark`); played straight through |
| key, time, clefs (incl. octave clefs), staves, transpose | first measure shorter than its meter → pickup | grace notes (`graceNote`): drawn, not required |
| ties (`tie` and `tied`), slurs, articulations, fermata, ornaments (kept as names), tuplets (brackets filled if absent) | measure-rest drawn per measure | microtones (`microtone`): rounded to the nearest semitone |
| repeats (`times`), endings (`1, 2`, start/stop/discontinue) | — | mid-measure key or time change (`midMeasureKeyChange`/`midMeasureTimeChange`): shown from the next measure |
| tempo from `<sound tempo>` and `<metronome>` (dotted units) | no tempo → 100 qpm (`noTempo` warning) | change of transposition mid-part (`transposeChange`) |
| dynamics, words, wedges, lyrics, `new-system` | — | unpitched percussion (`unpitched`), tablature (`tablature`), `measure-style`, figured bass, senza misura |

## Library (`library.rs`)

```text
<app data>/library/
  works/<work id>/work.json              versioned Work (metadata, assets, arrangements, practice prefs)
  works/<work id>/assets/<asset>-<name>  original files, byte for byte
  works/<work id>/arrangements/<id>.score.json
  works/<work id>/sessions/<id>.json     SessionRecord
  trash/<work id>-<ms>/                  removed works
```

- There is no index or database. Listing reads each `work.json`, so a crash
  cannot leave a stale index. Every write is a temp file plus rename. Damaged
  or newer works are skipped, not fatal.
- `ScoreImporter` trait plus an `importers()` registry (MusicXML, `.mxl`).
  PDF, image, audio and MIDI files are kept as source assets (`storedOnly`) so
  that OMR, transcription or MIDI conversion can add an arrangement later.
  `Arrangement.origin` / `verified`: generated arrangements must be reviewed
  before they become a practice reference.
- Search covers title, composer, arranger, tags, notes and part names. Ids are
  validated (`[A-Za-z0-9_-]`, no path escape), and asset names are sanitized.
- The library is app-wide (`app_data_dir`), not per project (D-022).
- Security: the XML reader skips DOCTYPE and never resolves external entities;
  only the five predefined entities and character references are expanded.
  `.mxl`: 64 MB decompressed cap, stored/deflate only, encrypted or ZIP64
  archives refused. PENDING: a depth/element-count cap in `xml.rs`, and a cap
  on archive entry counts.

## Performance events (`perf.rs`)

`PerformanceEvent {time, source, kind}` with `NoteOn {id, note, midi?,
velocity?, confidence}`, `NoteRevised`, `NoteOff {…, cents?, stability?}` and
`Pedal`. Sources: microphone, MIDI, synthetic, and a reserved slot for a
transcriber.

**MicNoteTracker:** wraps a `NoteSegmenter` for single notes. Written chords in
Automatic/Every tone mode use the engine's existing `ChordStream` through an
onset-gated adapter: one fresh energy onset arms one decision, the spectrum
settles, two per-hop observations must agree, and the complete distinct
pitch-class set is scored. UI chord events stay throttled; the score adapter
receives internal per-hop observations. A held chord without a new onset
cannot advance again. Unexpected ringing pitch classes make the chord wrong;
tones already present before the onset also need renewed absolute spectral
strength, with at least 67% fresh target-tone coverage by default.

| Behaviour | Rule (settings) |
| --- | --- |
| Note start | Reported once the active note has `confirmFrames` (5 × 10 ms) pitched frames; the onset time is the note's first frame |
| Confidence | 1 at mean clarity ≥ `minClarity` (0.7), scaled below it |
| Held note | One event, however long |
| Re-attack at the same pitch | An energy onset more than `minReattackMs` (120) after the start splits the note, but only once the same note has continued for `confirmFrames` after the onset. Without that wait, the next note's attack duplicated the old pitch (bug found and fixed) |
| Scoop | If the settled median moves to another semitone (≥ 3 × confirm frames), a `NoteRevised` is sent |
| Gap or stop | `flush()` closes the note |

The microphone uses the input clock (frame ÷ rate) and MIDI uses the engine
host clock. A session listens to one source, so the two clocks are never
compared.

## Score following (`follow.rs`)

**Free following:** one dynamic-programming row over the whole expected
sequence, updated once per performed onset, at O(n). `row[j]` is the cheapest
explanation of the performance after consuming `j` expected events.

| Transition | Cost (default) |
| --- | --- |
| match, right note | 0 (octave error with `octaveTolerant`: `costOctave` 0.25) |
| match, wrong note | `costWrong` 1.0. For MIDI chords with the `all` rule, partial: 1.0 × (0.3 + 0.7 × the mismatched fraction) |
| extra onset | `costExtra` 0.7 |
| skipped event | `costSkip` 0.8 |
| jump onto a right note | `costJump` 3.5; the first event of a measure costs `costJumpMeasure` 2.5; the first event of the selection costs `costRestart` 1.5 |
| timing | `timingWeight` 0.35 × min(1, \|log₂(perf IOI ÷ (score IOI × tempo ratio))\|). Skipped across pauses longer than `pauseSeconds` (2.0) and until a tempo ratio exists (median of the last 8 local ratios) |

The cursor is more conservative than the row minimum:

- It moves forward freely within `localAhead` (3) events.
- It moves anywhere else only if that position beats the local best by
  `jumpMargin` (1.2), **or** is cheaper and ends a run of `jumpStreak` (3)
  right notes. With the run rule, a restart is recognised after 3 notes (it
  took 6 before the rule).
- A backward jump starts a new pass at the first note of the run, and those
  notes are relabelled as correct.

Other behaviour:

- **Confidence:** 1 − e^(−margin) to the best non-adjacent competitor.
- **One-step revision:** the path chosen for this onset says how the previous
  onset was explained. If that differs from what was reported live (for
  example "wrong" that turned out to be "right after a skipped note"), the
  previous note is relabelled (`FollowUpdate.revised`).
- **Wrong vs extra:** when a wrong note is nearly as likely as an inserted
  one, it is reported as wrong against the awaited note, and the cursor waits.
- **Confidence floor:** onsets below `minConfidence` (0.35) are recorded as
  `ignored`.
- **Chord rules:**

  | Rule | Default for | Meaning |
  | --- | --- | --- |
  | `automatic` | microphone | single written notes use the monophonic tracker; written chords require the full onset-gated detected pitch-class set |
  | `any` | explicit compatibility mode | any chord tone counts |
  | `top` | — | the melody line |
  | `all` | MIDI | every tone, gathered within `chordWindowMs` (90) |

**Wait mode:** a strict state machine on the same sequence. Wrong notes
increase `wrongTries` and the cursor stays. With MIDI chords, every tone must
be struck after the event became current and still be held.

Live UI feedback is deliberately non-terminal: an unexpected note names the
target and says to keep playing. During either Follow or Wait, **Back one
measure** and **Start from beginning** reposition the active follower without
stopping or discarding the session. Clicking a measure remains the precise
reposition control.

**Loop:** a measure range (`occurrences_in_range` keeps inner repeats once)
plus `loopEnabled`. After the last event, the next onset starts a new pass.
Reposition (`reposition_to_measure`/`event`) also starts a new pass.

## Evaluation (`evaluate.rs`)

Live marks are provisional. At `score_stop`, each pass is re-aligned offline
with a full traceback, using the same costs without jumps and with a free end:
events after where the player stopped are `notReached`, not missed.

| Metric | Definition |
| --- | --- |
| Note results | correct, corrected (Wait: right after wrong tries), wrongPitch, missed, notReached; extras listed separately |
| `noteAccuracy` | 100 × correct ÷ (reached + extra) |
| `completion` | 100 × reached ÷ expected |
| Intonation | `meanAbsCents`, `centsBias` (median signed), right microphone notes only, \|c\| < 100 |
| Timing | onset − a Theil–Sen line through the right notes' (score time, played time) pairs: relative to the player's own tempo. `timingMedianAbsMs` needs ≥ 3 notes |
| Tempo | `tempoRatio` (line slope), `tempoVariation` (CV of local ratios, pauses excluded) |
| Duration | `durationRatio`: held ÷ expected at the player's tempo |
| Per measure | expected (played through), correct, wrong, missed, extra, wrong tries, accuracy, cents, timing; per pass and merged |

Nothing is folded into a single score. Limitation codes: `monophonic`,
`noIntonation`, `timingRelativeToOwnTempo`, `noTimingInWaitMode`,
`uncertainNotesIgnored`.

## Practice modes as configurations

| Mode | Status | Configuration of the shared session |
| --- | --- | --- |
| Free following | Built | `mode: follow` |
| Wait | Built | `mode: wait` |
| Loop | Built | `range` + `loopEnabled`; per-pass results |
| Tempo-locked | PENDING | `follow` + the looper transport as the clock; evaluate onsets against `ExpectedEvent.tick` at the set tempo (absolute, not a fitted line) |
| Sight-reading | PENDING | `follow` with no live marks shown; evaluation only |
| Intonation | PENDING | `follow`, `octaveTolerant` optional; per-note cents from `NoteOff` (already measured); a long-note emphasis view |
| Rhythm | PENDING | the pitch cost set to 0 (any onset matches); timing evaluation only |
| Accompaniment | PENDING | the preview sampler plays the other parts' expected sequences on the transport while one part is followed; needs headphones (bleed) |

## Tests

`cargo test -p voiceloop-score` (47 tests):

- **Import:** metadata, ties, tempo, ids stable on re-import; repeats, endings
  and B♭ transposition; piano chords, voices, staves, pickup, unsupported
  kinds; malformed XML, wrong root, no parts, UTF-16; `.mxl`; timewise;
  triplets exact.
- **Timeline:** repeats (simple, forward, ×3, endings, consecutive sections),
  range slices, tempo map.
- **Following:** exact, wrong note, skipped, extra, repeated and sustained,
  pause plus tempo change, low confidence, restart within 4 notes, no jump on
  ambiguous material, scoop revision, octave tolerance, transpose, Wait mode,
  Wait-mode MIDI chords, Follow-mode MIDI chords (incl. an incomplete chord),
  acoustic chord pitch-class completeness (partial, extra/resonant and octave
  doubling), loop passes, reposition, intonation, 3000-note speed (< 5 ms per
  note in debug).
- **Microphone path:** a synthesized voice through the YIN tracker, onsets and
  segmenter, with a wrong and a missing note, judged exactly; same-pitch
  re-attack split.
- **Library:** import, persist, search, edit, sessions, trash, path escape,
  damaged and newer files, JSON round trip.

`cargo test -p voiceloop-engine score_follow` (3): a microphone session through
the engine `Analyzer` with the event JSON shape; onset-gated chord scoring that
rejects partial, extra and pre-existing resonant tones; and a MIDI session with
reposition and cancel.

Not covered: Tauri commands at runtime, the React UI, real voices or
instruments, MIDI hardware, scores from the wild.

## Play along (was "Sheet music", REQUESTS #5)

The Practice page is titled **Play along** (nav id `sheet` unchanged; the
library section of scores is still "Sheet music"). It has three views
(`score.displayMode`): **Sheet** (notation with the frozen piano guide),
**Piano** and **Falling notes**.

| Piece | Where | Notes |
| --- | --- | --- |
| Falling notes | `src/instruments-ui/FallingNotes.tsx`, wired in `src/score/PlayAlong.tsx` | Bars fall to the keyboard and reach it when the note starts; length = duration (the written length, not playback's shortened one). Keys placed with `keyboardGeometry.keyRect` and aligned by measuring the `DigitalKeyboard` SVG below. Clock: playback time while Listen plays (`playbackClock` in the store), the follower's cursor while following (smoothed), the selection start otherwise; Wait mode therefore waits with the next bar on the keys. Settings `score.falling.*` (seconds shown, note colours following `keyboard.noteColors`, key-aware note names, height). The keyboard below always fits its range (no follow-scroll) so bars and keys line up. |
| Control keys | `src/score/hotkeys.ts` (pure, tested), `usePlayAlongHotkeys` in `PlayAlong.tsx` | MIDI notes the song does not use, by default the lowest white keys of the keyboard range below the song (`score.hotkeys.*Note`, 0 = automatic, Learn = press a key). Computer keys `[` `]` K L (no modifiers; chosen to avoid the app-wide Space/P/R/T/M/S/Z/D). Actions: Back / Forward one measure (while following), Start-stop (also stops Listen), Loop (mark A, mark B, clear). The follower ignores control notes from a keyboard (`FollowConfig.controlNotes`, Rust test `control_notes_are_never_scored`). While Learn waits for a key during a MIDI follow, the engine swallows that one note and its release (`score_capture_next_midi` → `ScoreRequest::CaptureNextMidi`), so the learned key is not scored as an extra note. The page's keys appear first in the shortcut sheet (`usePageShortcuts`). |
| A–B loop and repeats | `stepLoopMark`, `score.loopRepeats` | Loop selects A–B and turns `score.loopSelection` on; while following it restarts the session on the new range. After `score.loopRepeats` passes (0 = endless) following stops and shows results. |
| Zoom to content (#13) | `render.ts` `fitScale`, `score.zoomMode` / `score.zoomFitMax` | Fit grows a piece that fits on one line to fill the width (up to the max), shrinks one up to 25 % too long onto one line, and keeps `score.zoom` for longer pieces. |
| Notation (#17) | `src/notation/stave.ts` | Beams by beat group in every staff view (3/8 and 2/8 beam the whole bar; odd x/8 meters 2+…+3), double bar before key/time changes and where MusicXML says `light-light`, final bar at the end or where it says `light-heavy` (`MeasureInfo.endBar`). |

Note names on this page use `music/spelling` (`score/text.ts` `pitchLabel`):
the sounding key at the player's measure (part transposition applied), else
the common spelling the tuner uses (B♭, not A♯).

| Transport (2026-12-09) | `src/score/playAlongTransport.ts` (pure, tested), `ScoreStore.startPlayback` / `movePlayStart` | **Slow-down per loop repeat**: `score.loopSlowdownPercent` (points of the score's tempo per completed pass, 0 = off) down to `score.loopSlowdownFloorPercent`. The follower follows the player's tempo, so it applies to Listen and the click: Listen now loops a looping selection itself (`score.loopRepeats` passes, 0 = endless; the Stop button shows the pass and tempo), and while following the click's transport tempo is re-sent after each completed loop pass (no restart). **Back / Forward while not following** move where Listen starts by a measure (`playStart`; playback starts mid-piece with `playbackClock.offsetSec`, so falling notes and the keyboard guide line up) and restart Listen there while it plays. **Hand colours**: on a two-staff part, falling bars from the upper staff take `score.falling.rightHandColor` and the lower staff `score.falling.leftHandColor` (`score.falling.handColors`, on by default; traced from each expected pitch's score event). |

PENDING for Play along: a horizontal-scrolling falling view for narrow
windows (the keyboard currently fits the whole range); speeding up (rather
than slowing down) per loop pass; hand colours on the keyboard guide and the
sheet. Not verified in a native launch with audio (jsdom tests only).

## Piano keyboard (where to press)

`src/score/PianoKeyboard.tsx` (geometry in `src/instruments-ui/keyboardGeometry.ts`, live input in `instruments-ui/heldNotes.ts`, tests in `instruments-ui/keyboard.test.tsx`) draws a piano under the score, collapsible, hidden with `score.keyboard` = Off.

| Shown | Source |
| --- | --- |
| Keys to press now (accent + dot) | While following: the follower's next expected event; otherwise the first event of the selection. Sounding pitch + `score.transpose`. |
| Next keys (faint) | The event after it (`score.keyboardShowNext`). |
| Playback | The event being played back by Listen. |
| What you play: right (green) / wrong (red, brief flash) | MIDI: keys held, from the engine's `midi` events. Microphone: the nearest note of the live pitch (fresh within `pitch.staleMs`, 250 ms, the same as the tuner). Octave tolerance counts octave-off keys as right. |

Sizes: Automatic (smallest standard keyboard that covers the part), 25/37/49/61/76/88 keys. Narrow windows can show a two-octave window around the target (`score.keyboardScroll`). Accessible as an image labelled "Press E4 and G4".

The practice view's **Sheet** mode keeps the piano guide frozen
while notation scrolls and can collapse it to a small vertical pill. **Piano**
hides notation and gives the keyboard the view. Neutral keys use a darker base
for lower glare; `score.keyboardNoteColors` optionally uses the global C–B
colors only while a key is pressed or sung. Every score toolbar and options
setting exposes a `?` explanation.

Limits: the microphone shows one detected note (monophonic; sung or played chords are not detected); the keyboard shows sounding pitch, so a transposing part's keys differ from its written notes; no fingering or hand split yet.

## Decisions that differ from the brief

| Brief | Decision | Why |
| --- | --- | --- |
| Evaluate OSMD / VexFlow | VexFlow renders the canonical model (D-023) | One model with stable ids for the cursor and marks; already a dependency; OSMD would need MusicXML in the webview and a second model |
| Persist like existing data | The library is app-wide on disk, not in the project package | A piece outlives a project; projects keep using the Practice library |
| — | The follower runs in Rust on the control thread (D-024) | Shared with Pocket; next to the analysis; per-onset cost is O(n) |
| Design for polyphony | Conservative microphone chord scoring, exact MIDI scoring | Automatic microphone scoring requires a fresh attack and the full detected pitch-class set; exact voicing remains MIDI-only |

## Reference check

This is from general knowledge, not hands-on testing. Uncertain points are
marked "(unverified)". Process: [REFERENCE_AUDIT.md](../quality/REFERENCE_AUDIT.md).

| Tool | Relevant behaviour | Known complaints | Gap here |
| --- | --- | --- | --- |
| [Piano Marvel](https://support.pianomarvel.com/portal/en/kb/articles/scoring) | Microphone assessment and MIDI scoring | Its troubleshooting explicitly calls out missing one chord tone and pedal resonance affecting microphone assessment | Full detected pitch-class coverage and unexpected-note rejection: handled. Real pedal/instrument validation: PENDING |
| [flowkey](https://help.flowkey.com/en/articles/412902-connect-your-instrument-to-your-android-device) | Microphone or MIDI input; looping hands and sections | Its help says microphone detection may be unreliable and MIDI is more precise | Conservative mic scoring plus exact MIDI distinction: handled; separate hands = staff selection (UI PENDING) |
| [Yousician](https://support.yousician.com/hc/en-us/articles/202893201-Chords-are-not-recognized) | Acoustic chord recognition and per-string feedback | Support asks players to verify every chord note sounds clearly and avoid microphone overload | Full-set requirement and salience threshold: handled; source-specific calibration UI: PENDING |
| Antescofo / Tonara-style followers | Probabilistic score following with tempo models; page turns; accompaniment | Lost-position recovery and repeats are hard; Tonara is discontinued (unverified) | Recovery: handled (jump/streak/restart). Repeats: expanded in advance (handled). Probabilistic tempo model and accompaniment: PENDING |
| MuseScore / OSMD practice tools | Faithful engraving; playback cursor; MusicXML round trip | OSMD layout is slow on large scores; cursor sync issues (unverified) | Engraving depth (lyrics placement, voltas, multi-part systems) depends on our VexFlow layout: PENDING validation on real scores |

Recurring problems checked for:

- **Cursor stuck after a mistake:** handled. Tests for wrong, skip, extra and
  restart.
- **Repeated notes merging:** handled with onset splitting (microphone) and
  note-ons (MIDI).
- **Partial chords accepted:** handled in Automatic microphone mode. One tone
  or an incomplete pitch-class set is wrong; `Any` remains explicit.
- **Held/resonant audio advancing again:** handled by the fresh-onset gate.
  Unexpected ringing tones reject the chord, and pre-existing target tones
  need renewed spectral attack strength. Real piano/guitar and pedal tuning
  of the attack ratio remains PENDING.
- **Grace notes counted as errors:** handled (not required).
- **D.C./D.S. ignored without saying so:** listed as unsupported.

### Reference check: Play along (2026-12-09)

From general knowledge, not hands-on testing or forum reading in this session
(no web access used); uncertain points are marked "(unverified)".

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Falling bars drift from the keys after a resize or on unusual keyboard sizes | Synthesia / Piano-roll players (behaviour) | Handled: bars are placed from the shared geometry and re-aligned to the drawn keyboard every frame | — |
| Repeated notes merge into one long bar | Falling-notes players in general (unverified) | Handled: bars are inset 1 px at each end | — |
| Hands-free control: pause/rewind without leaving the piano | Synthesia lets keys on the instrument act as controls (unverified); flowkey/Simply Piano rely on on-screen buttons | Handled: control keys on the MIDI keyboard, learnable, ignored by scoring | — |
| Control keys scored as wrong notes | Any app that adds MIDI controls on note keys | Handled: `FollowConfig.controlNotes` | — |
| Looping a hard passage with a repeat count and slow-down | flowkey loop + slow mode; Piano Marvel practice loops (unverified) | Loop A–B and repeat count handled; slow-down per repeat PENDING | PENDING |
| Note names on bars misspelled (A♯ in F major) | Common complaint about generic piano-roll apps (unverified) | Handled: key-aware spelling | — |

## PENDING

- **Preinstalled scores outside git (decided 2026-12-05: local-only for now).**
  The 23 scores in `music/preinstalled/` are validated redistributable (see
  `music/preinstalled/README.md`) but git-ignored as a precaution, while
  `src-tauri/tauri.conf.json` bundles them. So a fresh clone cannot build the
  app bundle until the folder is copied from an existing machine. This is fine
  while the software stays fully local on one Mac. Later, pick one: a fetch
  script that downloads and hash-checks the catalog entries, committing the
  scores (or Git LFS), or a build that tolerates a missing catalog. Setup note:
  `docs/MAC_SETUP.md`. Update: the build now tolerates a missing catalog
  (`build.rs` stages optional scores; empty catalog when absent, commit `0b13d90`);
  a fetch script or committing the scores remains open.
- Native validation beyond the completed smoke test: a human voice/instrument,
  audible preview/metronome assessment, and longer sessions on varied scores.
- Real-voice and real-instrument validation: tune `confirmFrames`,
  `minReattackMs` and the costs on recorded takes. Check bleed when previews
  play.
- MIDI keyboard verification (Wait mode chords, sustain pedal: recorded but
  not yet used).
- Pocket FFI commands (`library_*`, `score_*` in `voiceloop-ffi`; the library
  root comes from the host).
- MIDI file → score import (via `smf.rs`); PDF/image OMR (no permissive engine
  known; Audiveris is AGPL); audio transcription. Interfaces: `ScoreImporter`,
  `InputSource::Transcription`, `ArrangementOrigin::Generated` + `verified`.
- Tempo-locked, sight-reading, intonation, rhythm and accompaniment modes (see
  the table above).
- Harmony and lead sheets ([lead-sheets](../lead-sheets/README.md)); acquisition
  ([music-acquisition](../music-acquisition/README.md)), which needs a library
  file lock or an inbox.
- `xml.rs` depth/element caps; `.mxl` entry-count cap.
- D.C./D.S./coda expansion in `performance_order`.
- Mid-part transposition changes and mid-measure key/time changes in the model.
- Cross-session weakness analysis (intervals, registers, subdivisions) from
  stored `SessionRecord`s.
