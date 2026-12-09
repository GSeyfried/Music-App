# Practice Lab backend (Phase 2)

Navigation (2026-12-07): the Practice tab (was Assess) opens on a hub with six
pages: Sing it back (› reference › attempt), Scales, Sheet music, Theory, Voice
check, and Tuner & pitch. Browsing sheet music moved to the Library tab. See
[navigation](../navigation/README.md).

Record a reference melody, attempt to reproduce it, and get feedback that only
claims what the measurements support. Everything runs in the engine; the UI
contract is [INTERFACE.md](INTERFACE.md).

**Status (2026-11-17): compiles, passes automated tests. Not verified on hardware.**

## What was built

| Piece | File | What it does |
| --- | --- | --- |
| Takes, scoring, feedback, trend | `crates/voiceloop-analysis/src/practice.rs` (+ `practice/tests.rs`) | `Take`, `TakeRecorder`, `analyze_take`, `score_attempt`, `Feedback`/`Limitation`, `trend`, `note_centre` |
| Target contour model | `crates/voiceloop-analysis/src/contour.rs` (+ `contour/tests.rs`) | steps / glides / recorded curves, DTW or fixed alignment, frame-by-frame cents residual ([contour model](#contour-model-2026-12-09)) |
| Comparison improvements | `crates/voiceloop-analysis/src/melody.rs` | tempo-tolerant alignment (robust Theil–Sen fit), transposition from matched intervals, known tempo ratio for grid alignment |
| Segmenter fixes | `crates/voiceloop-analysis/src/segment.rs` | portamento onsets, off-pitch vibrato (see Defects) |
| SMF meter | `crates/voiceloop-analysis/src/midi.rs` | tempo + time-signature meta events, `MidiOptions::for_meter` |
| Input-clock gap handling | `crates/voiceloop-engine/src/analysis.rs` | `GapPlacer`, `AnalysisOutput::Gap`: analysis frame numbers stay on the true input clock when its ring overflows |
| Clock mapping | `crates/voiceloop-engine/src/practice/clock_map.rs` | `ClockMapper`: input frame → transport frame, segments, re-anchoring, uncertainty |
| Session engine | `crates/voiceloop-engine/src/practice/mod.rs` | state machine, library, events, live progress |
| Engine API | `crates/voiceloop-engine/src/practice/api.rs` | typed `Engine::practice_*` methods |
| Tauri | `src-tauri/src/lib.rs` | 16 `practice_*` commands |

No new dependencies.

## Clock mapping

Analysis timestamps are input-device frames; the transport runs on output frames.
The mapping uses the hardware agent's clock anchors (`clock.rs`): each callback
publishes "at host time `h` my frame counter was `f`" (the output anchor also
carries the transport frame and whether it is running). The control thread reads
both newest anchors about 30 times a second.

**Model.** At the output anchor's host time the input clock stood at
`x = f_in + (h_out − h_in)·sr_in`, and the transport at `y = t_out`. Within a
*segment*, `y = y0 + k(x − x0) + c + d(x − x0)` with `k = sr_out/sr_in`. The offset `c`
is the mean residual, which averages out callback scheduling jitter. The drift `d`
is a least-squares slope once the segment spans 10 s, clamped to ±1000 ppm.

**Why host time, not the ring.** The mapping says "which transport frame was being
produced when this input frame was captured". It never goes through the
input→looper ring, so underruns, drift drops, or resampling in `looper/bridge.rs`
cannot move it (RT audit #1 breaks ring-based mappings, not this one). The new
resampling bridge needs no change here. Its discontinuities still re-anchor the
mapping when they are published through the stream discontinuity counters.

**Latency.** The transport frame the performer *heard* is `map(x) − L`, where
`L` = `PracticeConfig.latencyOverrideMs`, or else the input + output latency the
backend reports (`StreamStats.reported_latency_ns`). Which one was used is in
`ClockStatus.latencySource` and in each take (`latencyCompensationMs`; null adds
the `latencyUncompensated` limitation). The looper's `SetInputLatency` value is
*not* used: it includes the bridge cushion, which this mapping does not traverse.

**Re-anchoring (validity).** A segment ends when:
- either stream's discontinuity counter moves (xrun, lost hardware time);
- the transport advanced by a different number of frames than the output clock
  between two readings (stop, restart, pause, jump);
- the transport stops; or
- two consecutive readings disagree with the fit by more than max(4 ms, 4σ) but
  agree with each other (an undetected jump). One disagreeing reading is treated
  as a late callback and discarded.

A segment may extrapolate backwards (pre-roll, count-in) up to 5 s, but never over
its predecessor. Once closed, it may extrapolate forwards only 0.1 s. A take whose
span crosses a break is `clock: "discontinuous"`: it gets no grid, no grid timing,
and the `clockDiscontinuity` limitation.

**Error bounds** (measured in `clock_map` tests with up to 1 ms of callback
jitter on every anchor, 256-frame blocks, 30 Hz readings):

| Case | Mapping error |
| --- | --- |
| 3 s segment, no drift | < 0.5 ms; reported σ < 0.2 ms |
| 60 s at 80 ppm drift | < 0.5 ms across the minute; drift fitted to ±10 ppm |
| After restart / xrun / undetected 20 ms jump | < 0.5 ms within ~1 s of re-anchoring |

These bound the *anchor arithmetic*. The anchors are host times read at callback
start (`host_now_ns`), so real accuracy also depends on (a) how closely callback
start tracks the hardware (CoreAudio: sub-millisecond expected, unmeasured), and
(b) whether the reported latencies are right. Both need the hardware procedure below.

Live use: `PitchUpdate.transportMap` carries the current mapping so the UI can place
pitch frames, notes and onsets on the transport (formula in INTERFACE.md).

## Session engine

States: `idle → (arming →) capturing → finishing → idle`.
- *Free* takes start at the newest input frame and end on `practice_stop`.
- *Transport* takes press Play if the transport is stopped (the count-in plays)
  and start on bar 1, or on the next bar line at least 100 ms ahead if it is
  running. They include `preRollMs` (250 ms) before the bar so early entries
  count, and end by themselves after `bars` bars. Attempts default to the
  reference's bar count.
- The control loop keeps ~5 s of recent pitch frames and onsets, so a take can
  begin at a frame the analysis has already passed.
- `finishing` waits until the analysis has covered the end frame (it lags the
  input by ~45 ms), with a 1.5 s timeout. The take's own `NoteSegmenter` closes a
  note still sounding at the end.
- Takes store notes, the pitch curve at 10 ms (bounded by `maxTakeSeconds`),
  onsets, the grid (Metronome mode with a continuous mapping), and timing
  provenance. All types are serde round-trip tested for persistence.
- Bounds: 32 references, 20 attempts per reference; only the newest 5 attempts keep
  their take, so memory is ≤ about 30 MB at 60 s takes.

## Scoring (documented formulas)

Alignment:
- **Grid mode** applies when both takes were transport-started on a bar line, sit on a
  trusted grid, and have continuous clocks. The same bar/beat in both is the same
  moment; tempo differences are scaled out. Onset errors are absolute.
- **Relative mode** applies otherwise. Notes are aligned by dynamic programming with
  the origin re-centred on the median offset, so a constant offset is absorbed.
  Reports carry `relativeTiming`.
- Options: `transposition` uses the median matched interval, rounded to a semitone
  and reported. `tempoTolerant` fits the ratio with Theil–Sen and reports it.
  `octaveInvariant` folds octaves.

Per note (matched pairs):
- **Pitch** is the *centre* of the confident frames (clarity ≥ 0.8) inside the
  note, minus 40 ms at each end. The centre is the mean over whole vibrato cycles
  when the note has ≥2. Otherwise it comes from a least-squares sinusoid fit
  (3.5–8 Hz) if that explains ≥60% of the variance, else the median.
  `pitchErrorCents = centre − target`. Spread is the median absolute deviation.
- **Uncertain** means fewer than 4 confident frames (`lowClarity`), or the reference
  note itself was unmeasurable (`referenceUncertain`). Uncertain notes are never
  "wrong" and are excluded from every pitch statistic and from the accuracy
  denominator.
- **Onset error** is attempt onset minus the aligned reference onset. **Grid error**
  is the onset versus the grid point the reference note sits on (sixteenths by
  default; null if the reference is more than 25% of a step off every point), or
  versus the nearest point when only the attempt has a grid.
- **Duration error** is attempt duration minus the tempo-scaled reference duration.

Scores (0–100; null when there is nothing defensible to score):
- `accuracy = 100 × rightNotes / (referenceNotes + extraNotes − uncertainMatched)`.
  A right note is matched, measurable, and |error| ≤ 50 cents.
- `intonation = 100 × mean over right notes of clamp(1 − (|cents| − 10)/40, 0, 1)`.
  Full credit within 10 cents (about the measurement-plus-perception noise), zero
  at 50.
- `timing = 100 × mean over matched notes of clamp(1 − (|ms| − 25)/125, 0, 1)`.
  Full credit within 25 ms, zero at 150 ms. Relative mode needs ≥2 matched notes.
- `gridTiming` applies the same formula to grid errors.
- `overall = (0.40·accuracy + 0.35·intonation + 0.25·timing) / (sum of weights present)`.

Feedback rules. Every item needs agreement among several notes:
- `consistentlyFlat` / `consistentlySharp`: ≥3 right notes, median ≤ −15 / ≥ +15
  cents, and ≥70% on that side.
- `outOfTuneNotes`: notes more than 25 cents from that bias.
- `rushing` / `dragging`: grid errors only, ≥3 notes, median beyond ±30 ms, ≥70%
  same sign.
- `lateNotes` / `earlyNotes`: more than 60 ms from the take's median timing.
- `unevenTiming`: onset std > 50 ms with ≥4 notes.
- `unsteadyPitch`: spread > 45 cents. Vibrato of ±50 cents reads about 35 and is not
  flagged.
- `notesShort` / `notesLong`: median duration ratio < 0.75 / > 1.33.
- `strongIntonation` / `strongTiming`: score ≥ 90 with ≥3 notes.

Trend uses the least-squares slope of `overall` over the last 10 scored attempts.
`improving` / `declining` require |slope| ≥ 1 point per attempt and ≥3 attempts.

## Contour model (2026-12-09)

REQUESTS_2026-12-09 #1/#2, drift audit step 7, [D-025](../../DECISIONS.md#d-025-one-target-contour-model-for-pitch-scoring-accepted-2026-12-09).
Two scoring models sit behind `practice.scoring.model` (registry; the practice store copies it
and the `practice.scoring.*` values into the engine's `ScoringConfig.model` / `.contour`):

- **notes**: the note-by-note model above (segment, align notes, judge each note's centre). For
  exact-note drills.
- **contour** (default for Sing it back): the target is a time → pitch curve and the attempt is
  scored frame by frame as a cents residual against it, so sliding between notes is not an error.

| Piece | File |
| --- | --- |
| Model + evaluator (Rust, pure) | `crates/voiceloop-analysis/src/contour.rs` (+ `contour/tests.rs`) |
| Practice adapter (`score_attempt`, `contour_target`, `contour_params`, contour feedback) | `crates/voiceloop-analysis/src/practice.rs` |
| TS twin for live use and drawing | `src/session/contour.ts` (checked against `crates/voiceloop-analysis/testdata/contour_vectors.json` by `contour.test.ts`) |
| Practice side (settings → config, take → target, scale glide) | `src/practice/contourScoring.ts` |
| Result view (Score by, curve overlay, region table) | `src/practice/ContourResult.tsx`, `ContourOverlay` in `src/practice/canvas.tsx` |
| Scales glide curve (Wait mode) | `src/practice/ScaleCurve.tsx` |
| Pitch Glider run score | `StepRun` in `session/contour.ts`, `gateUnderCraft` in `games/logic.ts` |

**Targets.** One of:
- *steps*: notes at exact pitches joined by glides (`GlideShape`: curve step / linear / ease
  (smoothstep) / radius (a straight slide whose two corners are parabolic blends taking `radius`
  of the glide); length in ms or as a fraction of the shorter note; centred on the change or
  arriving on the next note's start; never more than half of either note; notes further apart
  than `maxJoinGapMs` are not joined). Generated scales and arpeggios carry their glide in
  `Take.target` (from `practice.scale.glide*` when added) and their pitch curve follows it.
- *recorded curve*: the reference's own pitch frames (clarity ≥ `minClarity`), running median
  over `curveSmoothMs`, unvoiced frames kept as gaps; optionally each note region shifted so its
  median lands on the semitone (`centredCurve`); or the reference notes as exact *steps*.

Everything is sampled on a 10 ms hop with a frame kind (hold / glide / transition / gap) and a
note region per frame. Transition frames are hold frames within ±`transitionWindowMs`/2 of a
jump in the target (a step join, or a note start/end next to silence; recorded curves also use
every note boundary). A glided join has no jump, so its frames are glide frames scored against
the curve.

**Alignment.** *Fixed* time (attempt ms = target ms × tempo ratio + offset) when both takes sit
on trusted, start-aligned grids (the existing grid rule; `alignment = auto`), or when chosen.
Otherwise bounded *DTW* between the first and last voiced frames of target and attempt: cost
`min(|Δsemitones|, 2)/2` when both are voiced, 0.5 when only one is, 0 when neither; 0.05 extra
per horizontal/vertical step; a Sakoe–Chiba band of `dtwBandMs` around the straight line
(widened to stay connected). Each target frame takes its lowest-cost matched attempt frame.
Transposition (when allowed) is the rounded median pitch difference; octaves fold when ignored.

**Formula.** With r = sung − target in cents, m = the mean of r over scored frames of the same
region within ±`residualSmoothMs`/2 (cancels vibrato, keeps drift), and weights w = 1 (hold),
`glideWeight` (glide), `transitionWeight` (transition), 0 (gap):

```text
credit     = clamp(1 − (|m| − 10) / 40, 0, 1)          (same 10¢ / 50¢ as note intonation)
coverage   = Σ w·[sung] / Σ w
intonation = 100 · Σ w·credit·[sung] / Σ w·[sung]
overall    = 100 · Σ w·credit·[sung] / Σ w             (= intonation × coverage)
```

Per region: `medianCents` = median of m (vibrato averaged out), `spreadCents` = median absolute
deviation of the raw r (≈ 0.7 × vibrato extent), coverage, `missed` when coverage <
`minCoverage`. Honesty: only confident frames count as sung; a region with fewer than
`minPitchFrames` sung frames is uncertain (no statistics); with fewer than
`max(minPitchFrames, 10% of scored frames)` in all, the report is uncertain and `overall` /
`intonation` are null. In contour mode `scores.overall` is the contour overall (the trend uses
it), the pitch feedback (flat/sharp bias, out-of-tune, unsteady, missed, unclear, strong
intonation) comes from the regions with the same agreement rules as the note model, and the
timing feedback still comes from the notes. The result's "N of M notes sung" line also comes from
the regions in contour mode (sung = neither missed nor unclear), so it agrees with the curve table;
the note model's counts (with extra notes) stay for Note by note.

**Left-out notes (DTW).** DTW has to map every target frame somewhere, so a note left out while
singing through is not silence: its frames are either squeezed onto a few attempt frames (often
the passing pitch of the slide from the note before to the note after; vertical steps only cost
the slope penalty) or land on the end of the previous note / start of the next. A region is
`skipped` (and `missed`; the table says "left out") when, under DTW alignment and with enough sung
frames:

- *squeezed*: its sung frames use fewer distinct attempt frames than `skipMinSpan` (0.25) × its
  frames × the tempo ratio; or
- *on a neighbour*: at least `skipShare` (0.6) of its sung frames are within
  `skipNeighbourCents` (50¢) of the previous or next region's pitch and closer to it than to their
  own (neighbours within that tolerance of the region's own pitch, i.e. repeated notes, cannot
  tell).

Fixed-time alignment does not warp, so the check is off there (a held previous note reads as off,
and a consistently late singer is not called "left out" on every note). Singing the next note a
semitone early for most of a note's length also reads as left out. Settings
`practice.scoring.skip*`; 0 turns a check off.

**Validation.** `contour/tests.rs`: glide shapes are monotonic and symmetric; exact singing scores
100 in both alignments; a singer sliding 120 ms into each note scores > 97 against steps with the
default window and clearly less with every frame counted; −30¢ throughout reads −30 per region
and intonation 50; an attempt 20% slower and 400 ms late is aligned by DTW (ratio 1.2, offset
400 ms, > 85) but not by fixed time (< 40); silence is uncertain; half sung gives coverage 0.5;
+3 semitones is measured as a transposition; a scale sung through without its third note (with a
60 ms slide, and with instant jumps) reports that note as skipped and no other, each check alone
finds the case it is for, and late/slow singing with vibrato or a note a semitone flat between its
neighbours is not skipped. `practice/tests.rs` (synthesised audio through the
real tracker): a 200 ms glide into every note with ±30¢ vibrato scores > 80 with every region
within 15¢ and no out-of-tune feedback; an injected −30¢ note reads −30 ± 8 and is the only
out-of-tune region; a generated glide target aligned by grid scores > 99; reports round-trip
and old reports still load.

**Glide settings and existing scales (decided 2026-12-09).** A generated scale or arpeggio keeps the
glide it was added with. When the Glide settings differ from it, the reference page says so and
offers **Update curve** (`PracticeStore.reglideReference`: same notes, grid and timing; the pitch
curve and `Take.target` follow the new glide; re-imported under the same id, like Move). Chosen
over picking up the settings automatically when practised because the reference is what every
attempt is compared with: changing it silently would make the trend compare attempts scored
against different curves, and re-scoring an old attempt would quietly change its score. Earlier
attempts keep the scores they were given (as with transposing). Wait mode already draws the
current settings live.

**Limits (PENDING).** No real-voice validation yet (including the left-out thresholds). The
left-out check needs a neighbour at a different pitch or a squeezed warp; a left-out repeated note
can still read as sung.

### Reference check (contour model, 2026-12-09)

Compared with (product knowledge only, this session; the forum and issue-tracker skim is
PENDING): Yousician and Smule (pitch-line singing games, commercial), Sing&See and Vocal Pitch
Monitor (continuous pitch-curve trainers, commercial), and Melodyne's pitch-curve view
(commercial, behaviour only).

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Note-snapped references punish slides and scoops | User report (#1); karaoke-game complaints | Handled: contour model, transition window, glide targets | — |
| Vibrato counted as being out of tune | Singing-game reviews | Handled: credit on the residual averaged over `residualSmoothMs` within a note | Real-voice tuning PENDING |
| Being scored against the reference singer's own intonation | Sing-along apps that use a recording as the target | Handled: `contourTarget = centredCurve` or `steps` | — |
| Timing drift makes curve comparisons unfair | Pitch-line games without tempo fitting | Handled: bounded DTW (free takes), fixed time on the click | — |
| A skipped note can be hidden by time warping | DTW-based scorers | Handled: squeezed or neighbour-pitch regions are reported as left out (missed) | Real-voice tuning PENDING |
| Input latency shifts the curve | Recurring in rhythm/pitch games | Partly: DTW absorbs a constant offset; fixed mode relies on the existing latency compensation | — |

## Numerical validation

Full path: synthetic audio → `PitchTracker` → `TakeRecorder`/`NoteSegmenter` →
`score_attempt` (`voiceloop-analysis/src/practice/tests.rs`):

| Signal | Injected | Measured (assert) |
| --- | --- | --- |
| ±40-cent vibrato, −40-cent scoops, breathy attacks, 25 dB SNR | note 2 −30 cents | −30 ± 5 |
| same | note 4 +80 ms | +80 ± 15, only note called late |
| same | note 6 missing | missed = [6], no extras |
| same | every note −20 cents | `consistentlyFlat` −20 ± 4 |
| weak fundamental (octave-ambiguous) | none | 8/8 right, all < 10 cents |
| legato with portamento | none | 8/8 right, onsets < 40 ms |
| +3 semitones, 20% slower, note 5 +40 cents | — | shift 3, ratio 1.20 ± 0.02, +40 ± 5 |
| grid takes, 40 ms late | — | `dragging` 40 ± 12, bar/beat correct |
| white noise | — | `noNotesDetected`, no invented scores |

The engine tests (`voiceloop-engine/src/practice/tests.rs`) drive the whole
state machine with audio through the real `Analyzer`, synthetic anchors through
`StreamStats`, and a real `LooperCore` snapshot. They cover free and
transport-started references and attempts (with a 10 ms latency compensation),
an xrun mid-take, request validation, library round trip and bounds, and the JSON
shapes in INTERFACE.md.

## Defects found and fixed

1. **Vibrato biased per-note pitch.** A median over a non-whole number of vibrato
   cycles read a 30-cent-flat note as 38 cents flat. Fixed with `note_centre`.
2. **Portamento delayed legato onsets by 30–90 ms.** A glide through an
   intermediate semitone made a too-short note that was discarded together with its
   start frame. The next note now inherits the discarded note's onset.
3. **An off-pitch note with vibrato was split into pieces.** At 40 cents sharp
   with ±40 cents of vibrato, the peaks crossed the 0.7-semitone "left the note"
   line for longer than the 30 ms hold. Exits that stay near the note's settled
   centre are now "soft" and must persist 100 ms (half a vibrato cycle). The glide,
   legato and dropout tests are unchanged and pass.
4. **Analysis timestamps slipped after the analysis ring overflowed.** Its frame
   counter skipped dropped input silently. `GapPlacer` jumps over the drop
   (accurate to one callback block) and closes the note in progress.
5. **The clock map let a later segment extrapolate backwards across a break**, so a
   take spanning an xrun was reported as continuous. Fixed and regression-tested.
6. **The SMF had no time-signature meta event** (reported by the persistence agent),
   so DAWs assumed 4/4. `write_smf` now writes FF 58 (numerator, log2 denominator,
   clocks per beat, 8). `MidiOptions::for_meter` converts the transport's
   beat-unit BPM to quarter-note tempo.
7. The existing clippy warnings in `voiceloop-analysis` are fixed.

The `melody::compare` tests and the existing analysis tests were not loosened. One
new test expectation of mine was wrong and was corrected: C-D-E-F-G is genuinely
ambiguous between C major and D minor, and the test now asserts the small margin.

## Limitations

- Monophonic pitch only; accompaniment or chords in the input are not measured.
- Synthetic voices only. Real breathiness, consonants, fry and reverb are unmeasured.
- Relative mode cannot tell "late" from "consistently behind": that needs the grid.
- Gradual tempo change inside a take is not modelled. It appears as drifting onset
  errors.
- Analysis gaps are placed to within one callback block (~5–10 ms).
- `transportMap` and grid placement assume the backend's reported latencies; there
  is no loopback-calibrated value yet (see PENDING).
- Free-started takes have a grid for "vs the click" per note, but they are not
  aligned by bar number with each other.

## Hardware test procedure (Mac)

Expected results are in brackets.

1. `npm run app:dev`, start audio with a headset, analysis on. `practice_status` →
   `clock.mapped: false` (transport stopped).
2. Metronome mode, 100 BPM, 4/4, count-in 1 bar. `practice_start_reference` with
   `useTransport: true, bars: 2`. [`arming` during the count-in, then `capturing`;
   `clock.mapped: true`, `uncertaintyMs` < 0.5, `latencySource: "reported"`.] Sing
   one note per beat. [Stops by itself after 2 bars; the reference has 8 notes,
   `startAligned: true`.]
3. Clap exactly on the clicks for 2 bars as an attempt. [`gridErrorMs` median
   within ±10 ms. If it is consistently off by more than 10 ms, the reported latency is
   wrong: set `latencyOverrideMs` and note the value in PENDING.]
4. Attempt again, deliberately late by about an eighth at 100 BPM (300 ms) on two
   notes. [Those two in `lateNotes`; others unaffected.]
5. Attempt a semitone higher with `transposition: true`. [`transposed: 1`,
   intonation similar to step 3.]
6. During a take, unplug/replug or overload the machine to force an xrun.
   [`clock.breaks` increments; the take reports `clockDiscontinuity` and no grid.]
7. Leave the transport running 5 minutes and record a reference at the end.
   [`driftPpm` stable within ±20 ppm of the hardware agent's `audioDiagnostics.driftPpm`;
   grid errors still within ±10 ms.]
8. Sing a held note with vibrato 30 cents flat (check with a tuner) as an attempt
   against a reference on that pitch. [`pitchErrorCents` −30 ± 10, no `unsteadyPitch`.]

## UI (Practice Lab workspace)

**Status: melody, sheet-music, and theory-training activities are implemented.
Automated checks pass; the theory trainer still needs native visual and MIDI-hardware verification.**

| File | Role |
| --- | --- |
| `src/workspaces/PracticeLab.tsx` | Workspace: practice workflow, plus the live tuner and pitch curve while input runs |
| `src/practice/types.ts` | Wire types, transcribed from INTERFACE.md; merged into `EngineCommands` / `EngineEvent` |
| `src/practice/practiceStore.ts`, `PracticeContext.tsx` | State outside React: slow snapshot + a live ~30 Hz trace; subscribes to the client directly |
| `src/practice/PracticePanel.tsx` | Library, record controls, take banner, reference view, history, results |
| `src/practice/canvas.tsx` | Live expected-vs-sung overlay, reference pitch curve, results piano roll (canvas, one rAF loop) |
| `src/practice/text.ts`, `geometry.ts` | Pure phrasing of feedback/limitations and piano-roll layout (unit-tested) |
| `src/practice/mockPractice.ts` | Simulated Practice Lab for the browser (`MockEngine` delegates `practice_*` to it) |
| `src/practice/practice.css` | Styles (design tokens only, container queries down to 320 px) |
| `src/practice/practice.test.tsx` | 14 tests: phrasing, geometry, protocol, simulated flow, store race, full UI flow |
| `src/theory/` | Grand-staff theory trainer: note matching, chord inversions, scale presets/identification, interval identification, and note construction |

Flow:
1. **Library.** Record a reference with a name. *Free* stops on Stop. *With
   click* sets tempo, count-in and length in bars, presses Play, and stops by
   itself. Each reference shows notes, range, BPM, attempts and latest score.
2. **Reference.** Shows the pitch curve and notes, with Rename and Delete
   (delete needs a second press). The key is shown only when the estimate's margin is ≥ 0.1.
   Start an attempt in the same mode as the reference, with *Ignore key*,
   *Ignore tempo* and *Ignore octave* toggles. The history shows a sparkline
   and trend text, and each attempt opens or deletes.
3. **Take banner** (while capturing): phase (count-in / recording / analysing),
   time and bar/beat, a Stop button that acts on press, and Cancel. The live
   overlay draws the expected reference notes, anchored on the engine's
   `expected` note, and the sung trace coloured by distance (≤10¢ / ≤25¢ /
   further). Unclear frames are dimmed and gaps are never bridged. Attempts also
   offer **Start from beginning** while recording; it discards only the partial
   take and immediately starts the same exercise again.
4. **Result.**
   - Scores (null scores are hidden, never shown as 0) and counts.
   - Feedback in plain language, "work on" items first.
   - The piano roll: reference outlines, sung bars coloured by cents with
     labels, and a "?" for unclear pitch.
   - A note table with expected, sung, Δ¢, Δms, Δms vs the click (grid only),
     length and result.
   - Limitations in small print.
   - The tolerance toggles re-score (`practice_rescore_attempt`) and save the setting.
   - **Try again** repeats with the same options.

Honesty in the UI: uncertain pitch reads "unclear" or "pitch unclear", never
wrong. Trends are claimed only when the engine says `improving` or
`declining`. Relative timing always carries its limitation sentence.

### Theory trainer (2026-12-07)

> Superseded: the Theory page is now owned by [music-theory](../music-theory/README.md)
> (four topics, panels, explanations; `src/theory/`). This section records the
> first version.

Assess now has a third activity alongside Melody practice and Sheet music. It
uses the existing VexFlow notation, piano geometry, MIDI event stream, sampled
preview piano, and `practice/scales.ts` mirror of the Rust theory library.

- **Match notes:** grand staff by default; answer with chromatic letter buttons,
  the onscreen piano, computer keys A–G, or a connected MIDI keyboard. Piano and
  MIDI answers require the written octave; letter answers test pitch class.
- **Chord inversions:** prebuilt major/minor root-position, first-inversion and
  second-inversion drills. The player constructs the exact voicing on the piano,
  can hear it, or enables listening for MIDI/microphone assessment.
- **Scale presets:** C/G/F/D major, natural/harmonic/melodic minors, modes,
  pentatonics and blues, drawn on the staff and playable through the existing
  preview piano. Listening mode follows the scale one note at a time from an
  onscreen, MIDI, or acoustic keyboard.
- **Identification:** multiple-choice scale and simple-interval reading.
- **Note construction:** choose the requested exact note on the piano and see it
  move on the staff before checking.

Mistakes are prompts, not terminal answers. A missed note, chord, construction,
scale, or identification choice gives a specific next target and leaves the
exercise live so the player can correct it. Sequence exercises include **Back
one note** and **Start from beginning** controls. Only finding the requested
answer completes a question and offers the next one; the session display tracks
problems solved and tries rather than presenting a failed score.

The default answer surface, clef focus and generated-note range are global
registry settings (`practice.theory.*`). Correct/answered totals are deliberately
session-only. PENDING: saved progress, adaptive difficulty, enharmonic spelling
in key signatures, seventh-chord inversions, and direct drag-to-place on the
staff. Direct staff dragging is deferred because doing it accessibly with
ledger-line hit testing and accidental editing would roughly triple this slice;
the keyboard construction surface is complete and keyboard accessible.

The piano surface is now the reusable `instruments-ui/DigitalKeyboard`: explicit
high-contrast white/black key and label defaults stay legible in dark mode.
Unpressed white/black, pressed, target, correct, wrong, outline, and both label
colors are individually saved registry settings (`keyboard.colors.*`). The
saved global 12-note palette (`notes.colorMap`) can color active musical states
and is enabled by default in the theory trainer.

## Steady-note tools (2026-12-09)

Built on one steady-note detector (drift audit step 1; REQUESTS_2026-12-09 #2, #15).

| File | Role |
| --- | --- |
| `src/session/hold.ts` | The one "hold a steady note" detector: idle / tracking / held / lost, with progress 0–1. The target is an exact note, a pitch class in any octave, or any note. Thresholds are parameters (min clarity, max wobble, tolerance cents, hold ms). Used by Scales "Start from my note", the Range Finder, the Pitch Glider hands-free start, Scales Wait mode and Steady. |
| `src/session/waitRun.ts` | Wait pacing over a note list: each note waits until it is held, then the next one starts. Supports Skip and records per-note times. |
| `src/session/steady.ts` | Stability practice: a random hold between min and max, then a new target inside the voice range within a largest jump. Supports Skip. There is no failure. |
| `src/practice/TargetReadout.tsx` | Shared readout: target note, sung note, cents and a hold bar. It is painted each frame through refs. |
| `src/practice/ScaleWait.tsx` | Scales › Pace: Wait. Sing the scale on the card, with Hear note, Skip note (N) and Close. |
| `src/practice/StabilityPractice.tsx` | Tuner & range › Steady tab, with Start, Hear target, Skip (N), Stop and the options inline. |
| `src/session/steadyStats.ts` | Steady on the contour evaluator (D-025, 2026-12-09): each target is a one-note step target. Live: the residual's running mean over `practice.scoring.residualSmoothMs` ("Averaging +6¢": vibrato averages out, drift shows). Per target (held or skipped): the evaluator's median offset and wobble. After Stop: the session's typical offset and wobble. Behind `tuner.steady.showStats`; still no failure, and the hold itself still uses `hold.ts`. |

Settings: `practice.scale.pace` (default Tempo, which is unchanged),
`practice.scale.wait*`, `tuner.steady.*` and `preview.noteSeconds`. Clarity
is the shared `pitch.minClarity` and freshness is `pitch.staleMs`. The
existing callers resolve their overrides through `resolveAppSetting`
(SETTINGS_INDEX.md, "Steady-note tools").

### Reference check (2026-12-09)

Compared with: Synthesia and Simply Piano "wait for me" modes (commercial,
behaviour only), Yousician singing exercises (commercial), and Sing Sharp /
Vanido note-hold drills (commercial). This check used product knowledge only,
within this session. The forum and issue-tracker skim is PENDING.

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Wait modes that accept any sound let you skip ahead by humming anything | Piano-app wait-mode reviews | Handled: the exact target (or its pitch class with "any octave") must be held within tolerance | — |
| Singers land an octave away from the written note | Vocal-trainer complaints | Handled: `practice.scale.waitAnyOctave` | — |
| The mic picks up a played cue and counts it as the singer | Speaker bleed, a recurring pitch-app problem | Partly handled: the cue can be turned off (`waitPlayNote`, `tuner.steady.playTarget`) | PENDING: ignore frames while a cue plays |
| Vibrato reads as "not steady" | Vocal-trainer complaints | Handled for normal vibrato: there is no wobble gate and the tolerance is ±25¢; Steady's numbers average vibrato out and report it as wobble. Wide vibrato still drops the hold | PENDING: a smoothed-residual hold option |
| Pass/fail on hold drills discourages beginners | Beginner-trainer feedback | Handled: Steady has no failure, and drifting out only restarts the hold | — |
| Glide shapes between notes | REQUESTS #2 | Handled (2026-12-09): `practice.scale.glide*`; Tempo mode scores against the curve, Wait mode draws it ([contour model](#contour-model-2026-12-09)) | — |

Not verified with a real voice or native audio. The tests are pure logic plus
jsdom UI smoke tests.

## Reference check (2026-12-07)

Compared with: [Notation Training](https://www.notationtraining.com/) (web,
behaviour/UI only), [musictheory.net exercises](https://www.musictheory.net/exercises)
(web, behaviour/UI only), [Tenuto](https://apps.apple.com/us/app/tenuto/id459313476)
(commercial app), and [EarMaster](https://www.earmaster.com/products/ear-training-sight-singing/earmaster-software.html)
(commercial app). The interactive browser was unavailable during the check, so
the comparison used public exercise pages, FAQs, product documentation, and
searchable support material rather than click-through inspection.

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Fast note drills need direct letter keys and MIDI, not pointer-only answers | Notation Training; musictheory.net FAQ | Handled: A–G shortcuts, onscreen piano and live MIDI note-on answers | Native MIDI verification PENDING |
| Learners need to narrow clef and pitch range instead of being thrown across the whole staff | musictheory.net customizer/FAQ | Handled: grand/treble/bass setting plus registered low/high range | Add an in-exercise visual range picker later |
| Identification and construction reinforce different skills | musictheory.net and Tenuto exercise catalogs | Handled: separate Match, Identify and Construct modes | Direct staff dragging PENDING; keyboard construction ships now |
| Chord inversion practice needs the bass/voicing to be exact | EarMaster chord-inversion material | Handled: explicit root/first/second inversion prompts and exact keys | Seventh-chord inversions PENDING |
| Scale drills become unwieldy when every tonic/type appears at once | Tenuto customization; EarMaster courses | Handled: curated named presets first, while the existing scale library retains all combinations | Adaptive preset progression PENDING |
| Audio/MIDI delay can make time-scored exercises feel unfair | EarMaster support; recurring trainer complaints | Not applicable to this slice: answers are untimed and pitch-only | Add challenge timing only after MIDI latency/hardware checks |
| Answer controls must remain usable without color or a mouse | musictheory.net accessibility FAQ | Handled: real labels/roles, focus states, text feedback, keyboard activation | VoiceOver pass PENDING |
| Dark themes can collapse the contrast between white keys, black keys and labels | User test in VoiceLoop dark mode | Handled: explicit registry-backed key, outline and label colors with high-contrast defaults | Native light/dark visual pass remains PENDING |

Deliberately different: this trainer defaults to a single uncluttered grand-staff
card and lets one exercise accept letters, onscreen piano, computer keyboard and
MIDI. The references tend to split those surfaces into separate exercises; the
combined surface makes it quicker to switch from naming a note to finding it on
the instrument.

Demo in a browser: `npm run dev`, open the app (add `?autostart=1` to start the
simulated microphone), open **Practice Lab**, and record a reference (free).
Stop after the scale (about 4.5 s), then start attempts. The simulator's script:
- attempt 1 misses note 7 and sings note 3 flat;
- attempt 2 has an unclear note;
- every 3rd attempt is slower;
- every 4th is a tone higher (try *Ignore key*).
Mistakes shrink with repetition, so the trend improves.

Edits to shared frontend files:
- `src/engine/protocol.ts`: imports the practice types, adds
  `PitchUpdate.transportMap?`, the three event members and tags, and makes
  `EngineCommands extends PracticeCommands`.
- `src/engine/EngineContext.tsx`: `client` in the context value and `useEngineClient()`.
- `src/engine/mock.ts`: a `practice` field (`MockPractice`), a `practice_*`
  fallback in `invoke`, `practice.tick` in `tick`, and `practice.audioStopped`
  in `stopInput`.
- `src/engine/store.ts`: none remaining. The frontend agent added its own
  practice-event cases; I removed my duplicate ignore-cases.

Defect found and fixed: a command reply (e.g. `practice_stop` → "finishing")
could resolve after the take had already finished and overwrite the newer
"idle" state, which hid the attempt controls. Replies now apply only if no
newer `practiceState` event arrived (regression test included).

UI PENDING:
- Run in Tauri against the native engine. Check the real progress rate,
  canvas cost on an iPad, and that `expected` anchoring matches the
  engine's alignment when the reference is free and the attempt uses the click.
- Canvas drawing is not exercised by tests (jsdom has no canvas).
- No latency override or calibration control in Practice Lab yet
  (`practice_set_config.latencyOverrideMs`).
- Library persistence across launches waits for the project save/open
  integration (`practice_export_library` / `practice_import_library`).
- Theory trainer: native font/layout pass, VoiceOver pass, and physical MIDI
  keyboard verification. Timed challenge mode and saved/adaptive progress are
  not yet implemented.

## PENDING

- Hardware verification (procedure above): callback-start vs hardware time, and the
  reported latencies on built-in and USB devices.
- Use the loopback calibration result (`calibration.rs`, hardware agent) as the
  default latency once it measures the same quantity: input + output device latency,
  excluding the bridge cushion.
- Persistence: the project agent should save `practice_export_library` in the project
  package and call `practice_import_library` on open.
- Proposed decision for `DECISIONS.md` (lead): "Practice timing uses a host-time
  input→transport mapping (wall-clock correspondence) with explicit segments;
  uncertain pitch is never scored; feedback needs multi-note agreement."
- Real-voice evaluation set (recorded takes with annotated errors) to replace the
  synthetic-only validation.

### Round 3 (assigned 2026-11-17)

Update 2026-12-09: partly superseded. Hearing a reference on the preview
instrument (`PracticePanel.tsx`) and generated scales/arpeggios (Scales page,
`src/practice/arpeggio.ts`, `scales.ts`) are built. The realtime guide-tone
synth, play-along and the Practice latency-override control are still not built.

- Guide playback, so the user can hear the reference before an attempt:
  - (a) A realtime-safe guide-tone synth in `practice/` (preallocated sine or
    triangle voice with attack/release envelopes) that renders the reference's
    note events.
  - (b) Optional replay of the recorded reference audio, stored bounded in memory.
  - Needs a minimal "auxiliary source" hook in `looper/processor.rs` or
    `looper/io.rs`. The output callback would sum a preallocated voice before
    the limiter, with notes fed through an `rtrb` SPSC ring. Coordinate with the
    persistence agent, who is changing those files.
  - UI options: play reference, play along with guide, count-in.
- Generated exercises (intervals, scales, arpeggios in a chosen key, range and
  tempo) as synthetic references from `voiceloop-analysis::theory`, playable
  through the guide synth.
- Latency override and calibration shortcut in Practice Lab. Uses the hardware
  calibration command from `docs/projects/hardware-io/INTERFACE.md` and
  `practice_set_config.latencyOverrideMs`.
