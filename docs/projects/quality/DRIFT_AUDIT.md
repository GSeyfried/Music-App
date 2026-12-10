# Drift audit: rebuilt tools, settings sprawl, consolidation plan

Date: 2026-12-09. Scope: the frontend (`src/`), the Rust crates and the Tauri
adapter. Inputs: `npm run graph` (see [README.md](README.md#code-graph-drift-check)),
reading the code, the
[consolidation audit](../product-backlog/README.md#practice-tool-consolidation-audit)
and [REQUESTS_2026-12-09.md](../product-backlog/REQUESTS_2026-12-09.md).
No product code was changed for this audit.

The concern behind it: the same tools keep being rebuilt per page, and their
settings are tuned separately. Build each tool once and reuse it.

## Summary

- **Pitch drawing is built 4 times.** The semitone lanes and canvas setup in
  `components/PitchCurve.tsx`, `practice/canvas.tsx`, `games/PitchGlider.tsx`
  and the MIDI keyboard in `components/HardwarePanels.tsx` are copies of each
  other. The graph's top duplicate pairs and its repeated-code blocks both
  show this.
- **"Hold a steady note" is built 3 times** with 3 sets of settings:
  `practice/startNote.ts`, `games/logic.ts` (`isSteadyPitch`, `holdProgress`,
  `stepVoiceStart`) and `practice/VoiceCheck.tsx`. Scales wait mode (#2) and
  stability practice (#11b) would make 5.
- **Options UI is built 5+ ways.** There is a copied `function Setting` in 5
  games, a `glider-settings` CSS grid used by every game, Theory's per-panel
  popover, Practice's `pl-options`, Sheet music's `<details>`, and the Live
  page's Widgets/ViewMenu.
- **The rhythm game shell is built 3 times**: PulseGap, BeatLab and GrooveEcho
  each have their own `Phase` and input-mode wiring.
- **Best scores are kept in 5 stores**: `scores.best`, `games.bestScores`,
  `groove.bestScores`, `groove.beatLab.best` and `groove.pulse.best`.
- **There are 4 note ranges** (`voice.range*`, `games.range*`,
  `practice.theory.range*`, `practice.theory.keyboard.*Midi`) and 3 difficulty
  enums.
- **Staff rendering is already partly shared.** All four VexFlow views share
  `notation/vexflow.ts`, but each builds staves itself.
- **Keyboards are mostly shared already.** `DigitalKeyboard` draws the keys
  for Theory, Sheet music, Library and Explain. Two problems remain: its
  geometry lives in `score/keyboard.ts`, so the shared component imports from
  a feature folder, and the hardware MIDI monitor draws its own keyboard.
- **Scoring is split by design today.** The Glider uses a continuous model in
  TypeScript, Sing it back and Scales use discrete-note alignment in Rust, and
  Sheet music uses DP following in Rust. The target-contour model (#1/#2) is
  the unification target. (Update 2026-12-09: built; see step 7 progress.)
- **The graph's communities match the proposed Sing/Read split.** One
  community holds games and practice together (63 files). Another holds
  theory, explain and library. This supports the Practice+Games merge (#16).

## Graph mechanics

`scripts/code-graph.mjs` is regex-based, deterministic and needs no
dependencies. It scans only `src/`, `crates/*/src/` and `src-tauri/src/`,
caches each file's parse by mtime and size, and reads git history with a
single `git log` call per HEAD. A cold run (no cache) uses about 0.45 s of CPU
and a warm run about 0.3 s, which is 0.35–1 s of wall time depending on
machine load. Most of that is Node start-up and clustering. Weights live in
[graph-weights.json](graph-weights.json).

### Edge types and weights (evidence that two files belong to one module)

| Edge | Weight | Why |
| --- | --- | --- |
| `import` | 1.0, +0.15 per extra named symbol, max 2.0; ×0.5 if type-only; 0.3 for side-effect/CSS imports | The strongest single signal. Architecture-recovery comparisons (Lutellier et al., TSE 2018) found symbol-level dependencies recover module views better than file-level includes, so the more symbols used, the more weight. Importing only types couples less. |
| `cochange` | 1.0 × support (shared commits ÷ the smaller file's commits); at least 2 shared; commits touching more than 25 files skipped | Logical coupling (Gall et al. 1998; Zimmermann et al. 2005) is cheap and catches coupling that imports miss. Beck and Diehl (2013) found it weaker than structure on its own but useful combined, so its maximum is 1.0, below a strong import. Large commits are noise, as is standard. |
| `clone` | 0.25 per shared non-trivial line (at least 28 characters, not import/use/brace), max 1.5; lines in more than 4 files ignored | Type-1 (exact) clone evidence, as in line-based detectors (Roy and Cordy survey). It signals the same responsibility, which is the drift we are hunting. |
| `name` | 0.4 per identical exported symbol name (at least 5 characters, generic names ignored, at most 4 files), max 1.0 | Two files exporting `noteName` or `Setting` are usually rebuilds. Weaker than clones. |
| `setting` | 0.4 per shared app-setting id, max 1.2 | Two files reading the same setting share behaviour. This is settings sprawl. |
| `semantic` | 0.25 per shared concept token (filename or PascalCase export), max 0.5 | Lexical similarity helps but is noisy (Bavota et al. 2013), and homonyms such as Meter (time signature vs level) and Keyboard (piano vs computer) are common. `registry.ts`, `protocol.ts` and `domain.ts` are excluded because they name everything. |
| `folder` | 0.05 between siblings | Folder structure is what we are testing, so it gets almost no weight. Otherwise clusters would just echo the folders. |

Derived measures:

- **Hubs**: weighted PageRank over imports, in the ComponentRank style.
- **Coupling per area**: Martin's afferent coupling (Ca), efferent coupling
  (Ce) and instability I = Ce/(Ca+Ce).
- **Communities**: Louvain modularity (Blondel et al. 2008). It runs on the
  undirected sum of all edge types and excludes "omnipresent" files with
  fan-in of 15 or more, following Bunch (Mancoridis et al.); otherwise
  `appSettings.ts` glues everything into one cluster. Leiden (Traag et al.
  2019) would guarantee connected communities. Louvain is enough at 279
  files.
- **Duplicate candidates**: file pairs in different folders that have
  similarity evidence (clone, name, semantic or setting) and no import
  between them. Rust↔TS pairs are skipped because the domain types are
  mirrored on purpose.
- **Settings twins**: registry ids whose last segment reduces to the same
  word set. For example, `rangeLowMidi`, `keyboard.lowMidi` and `midiLowNote`
  all reduce to "low midi". A group is settled (not reported) when its ids
  are one shared setting plus per-tool overrides (registry `inherits`), or
  when a row of SETTINGS_INDEX.md's
  [Similar names, different settings](../settings/SETTINGS_INDEX.md#similar-names-different-settings)
  table covers it. Rows whose reason says PENDING stay reported, labelled
  "(PENDING)".
- **Totals**: the summary ends with uncapped counts (duplicate candidates,
  repeated-code groups, file cycles, open settings-twin groups), also in
  `graph.json` under `analysis.totals`, for before/after comparisons.

### How useful is it? (tested against what reading the code found)

Ground truth is the inventory below, found by reading the code. Tuning steps
that mattered:

- Excluding omnipresent hubs took the result from 6 blob communities to
  meaningful ones.
- Dropping lowercase exports from concept tokens removed `midiToHz`-style
  noise.
- Dropping the `Options` concept removed `RenderOptions`/`QuantizeOptions`
  noise.
- Filtering Rust↔TS mirrors removed 6 false duplicates from the top 10.
- Adding name and settings-twin evidence recovered two misses (`noteName`
  shadowing, best-score stores).

**Caught** (shown in the default summary):

- Pitch-lane and canvas copies: PitchCurve ~ PitchGlider ~ practice/canvas ~
  HardwarePanels.
- Two engine capture stream builders (`capture.rs` ~ `looper/io.rs`, 41
  shared lines).
- Two popover/menu systems (Widgets ~ TheoryPanel).
- Hand-rolled store boilerplate: practice, score, project, nav, arrangement
  and engine stores.
- VexFlow setup copies: Staff ~ score/render; BeatNotation ~ TheoryStaff ~
  ScoreView.
- The rhythm game shell (5 identical lines in 3 games).
- Keyboard-shortcut guards: Shortcuts ~ Produce ~ PitchGlider.
- Held-MIDI tracking copies: HardwarePanels ~ PianoKeyboard ~ theoryInput
  (with `--top 12`).
- Engine session plumbing: `practice/mod.rs` ~ `score_follow.rs`.
- Settings twins: best ×5, low/high MIDI ×5, bpm ×4, clarity ×3, difficulty
  ×3, hold ms, autoAdvance, clef, note colours.
- Communities that match the proposed Sing (games+practice) and Read
  (theory+explain+library) groupings.

**Missed**:

- Same algorithm written differently: the start-note and hold detectors show
  only as settings twins, not as a code pair.
- The scoring-model split across languages. This cannot be seen by design.
- `noteName` shadowing between `lib/tuner.ts` and `score/text.ts`. It is
  hidden because `score/text.ts` also imports from `lib/tuner.ts`.
- Option-panel layout variety, which lives in CSS class names. CSS is not
  scanned beyond import edges.
- The hardware MIDI monitor's own keyboard drawing. Only its MIDI lines match.

**Noise**:

- `theory/topics/*` `nameChoices` (intentional per-topic interface).
- Mock-data clones (mockArrangement ~ mockScore).
- Settings twins for per-topic Theory ids (answer, prompt, size, direction)
  and homonyms (`mode` ×5).
- The frontend concept line: Range and Start are generic words.

Rough precision:

| Section | Real | Total |
| --- | --- | --- |
| Top 8 duplicate pairs | 8 | 8 |
| Top 5 repeated blocks | 4 | 5 |
| Settings twins | about 16 | 26 |
| Frontend concept line | about 3 | 10 |

Recall on the 9 inventory rows below: 6 were surfaced directly, 2 only
through settings twins, and 1 (scoring) not at all.

Use `--diff` after each feature. It flags new cross-folder clones, new concept
duplicates and new readers of a setting, which is the drift that happens one
PR at a time.

## Inventory of rebuilt tools

"Intentional?" means the difference serves a real product need. "Shared
module" is the recommended single home.

| Tool | Files | What differs | Intentional? | Shared module |
| --- | --- | --- | --- | --- |
| Pitch-over-time view (lanes, live line, targets) | `components/PitchCurve.tsx`, `practice/canvas.tsx` (ReferenceCurve, LiveOverlay, ResultRoll), `games/PitchGlider.tsx` canvas | Same semitone lanes, black-key shading (`BLACK`/`BLACK_KEYS` at PitchCurve.tsx:18, canvas.tsx:15), labels and DPR setup. They differ in scroll model (time-scroll vs fixed take vs game camera) and in overlays. | Overlays yes; lanes and canvas setup no | `src/instruments-ui/pitchLanes.ts` (lanes, y-mapping, labels) + `lib/useFrame.ts` `beginCanvas()` |
| Piano keyboard | `components/DigitalKeyboard.tsx` (shared renderer), `score/keyboard.ts` (geometry, `isBlack`), `score/PianoKeyboard.tsx` (live input wrapper), `components/HardwarePanels.tsx:336-345` (own canvas keyboard, C2–C7 hard-coded), `theory/theoryInput.ts` | Already one renderer. Geometry sits in `score/`, and held-MIDI tracking (`applyMidi`) is repeated in 3 places. | No | `src/instruments-ui/` (geometry, `DigitalKeyboard`, `useHeldNotes`), with falling notes (#5b) built there |
| Staff rendering | `notation/Staff.tsx` (takes), `score/render.ts` + `ScoreView.tsx` (MusicXML), `theory/TheoryStaff.tsx` (spelled pitches), `games/BeatNotation.tsx` (percussion) | Same VexFlow loader. Each builds staves, clef/key/time, beams and line breaks itself; Staff.tsx:117-119 and render.ts:242-244 are near copies. Inputs genuinely differ. | Inputs yes; stave/system building no | `src/notation/` as the only VexFlow home: `stave.ts` (decorate, beam, break lines) used by all four |
| Pitch meter / tuner | `components/Tuner.tsx`, `practice/VoiceCheck.tsx` readout, `components/LevelMeter.tsx`, `ChannelMeters.tsx` | The tuner uses `lib/tuner.ts` thresholds (5/15 cents, not settings). VoiceCheck has its own readout. "In tune" means 5 cents in the tuner, 25 in practice scoring and 25–100 in the Glider. | Different tolerances yes; different names for them no | `lib/tuner.ts` stays the one display model, with thresholds in the registry; Voice Check and Tuner share one surface (consolidation audit) |
| Steady-note / hold detection | `practice/startNote.ts` (`stepStartNote`), `games/logic.ts:45-71,127-150` (`isSteadyPitch`, `holdProgress`, `stepVoiceStart`), `practice/VoiceCheck.tsx:68-91` | Each has its own clarity, drift and hold settings (`practice.startNote.*`, `voice.rangeFinder.*`, `games.voiceStart*` + `games.minClarity`). VoiceCheck imports the games logic. | No | `src/session/hold.ts`: one `stepHold(state, frame, cfg)`; also used by Scales wait mode (#2), stability practice (#11b) and Theory mic answers |
| Range picker | `practice/voiceRange.ts` (consolidated), `games/PitchGlider.tsx:55-59,278-283` (custom range), `theory/useTheoryTopic.tsx:69` and `TheoryExercise.tsx:84` | Voice range is shared. Glider and Theory keep separate custom ranges with their own nudge UI. | Partly: Theory's range is a reading range, not a voice range | Keep `voiceRange.ts`; add a shared `RangeField` widget and a "follow my range / custom" pattern |
| Preview playback | `audio/instruments.ts` `playPreview`, `audio/usePreviewToggle.ts`, `audio/drums.ts`, engine `preview.rs` | Already shared. Durations drift: `PitchCatcher.tsx:42` hard-codes 0.9 s, Theory uses `keyPreviewMs`, Library uses `chordPreviewSeconds`, Explain uses defaults. | Partly | Keep `src/audio/`; one `preview.noteSeconds` default with per-tool override |
| Options / settings panels | `games/{PitchCatcher:13,PitchGlider:62,GrooveEcho:41,PulseGap:27,BeatLab:25}` `function Setting` copies + `.glider-settings`; `theory/TheoryPanel.tsx:162` popover; `theory/TheoryTrainer.tsx:59` options drawer; `practice/PracticePanel.tsx:137` `pl-options`; `score/ScorePractice.tsx:143` `<details>`; `components/ui/Widgets.tsx` | Five patterns for "show these registry settings here". | No (#6, #7, #9, #10 ask for one) | `src/widgets/`: `SettingRow`, `ToolOptions` (popover over the widget, click-outside closes), `Widget` with ⋯ menu; Theory's popover is the seed |
| Session pacing | `practice/practiceStore.ts` (`PracticePhase` record ref → attempt), `games/logic.ts:194` `GamePhase`, `games/{PulseGap:18,BeatLab:21,GrooveEcho:32}` phases, Theory trainer (own), Rust `voiceloop-score/session.rs` (follow/wait) | Each owns ready/count-in/play/result. The rhythm trio share 5 identical lines plus input-mode wiring. | Modes yes; a shell per game no | `src/session/pacing.ts` (free / tempo / wait / follow) and `rhythmRound.ts` for the rhythm trio |
| Scoring | Rust `voiceloop-analysis/practice.rs` `score_attempt` (notes), Rust `voiceloop-score/{follow,evaluate}.rs` (DP following), TS `games/logic.ts` (gap/distance), TS `games/rhythmAssessment.ts`, `theory/trainerLogic.ts` | Discrete-note vs continuous vs follow alignment; separate grade vocabularies (`scores.band*` vs `groove.beatLab.gradeA–D`). | Following yes; voice scoring split no | Target-contour model (below); one grade vocabulary in `lib/scoreBand.ts` |
| Canvas / frame helpers | `lib/useFrame.ts` (`fitCanvas`, `setText`) used everywhere; `ctx.setTransform(dpr…)` plus clear/fill repeated in 4 files | Small | No | `beginCanvas()` in `lib/useFrame.ts` |
| Start-note logic | `practice/startNote.ts`, Glider voice start, VoiceCheck | Same as hold detection | No | `src/session/hold.ts` |
| Hand-rolled stores | `engine/store.ts`, `nav/navStore.ts`, `project/projectStore.ts`, `practice/practiceStore.ts`, `score/scoreStore.ts`, `produce/arrangementStore.ts` + matching `*Context.tsx` | Same subscribe/emit/snapshot boilerplate and client wiring | No | `lib/store.ts` base (`createStore` + `makeStoreContext`) |
| Engine capture streams (Rust) | `voiceloop-engine/src/capture.rs`, `looper/io.rs` | 41 identical lines: CPAL stream build, sample-format dispatch, xrun stats | Two consumers yes; two builders no | One `stream_builder` in the engine. This touches realtime code, so review against AGENTS.md rules. |

## Settings drift

Same meaning, different namespaces (from the graph's settings twins plus
reading). Recommended single source in **bold**.

| Meaning | Ids today | Recommendation |
| --- | --- | --- |
| Singer's range | **`voice.rangeLowMidi/HighMidi`**, `games.rangeLowMidi/HighMidi` + `games.range` | Keep voice range as the only voice range; tools pick "my range / custom" |
| Reading/keyboard range | `practice.theory.rangeLow/HighMidi`, `practice.theory.keyboard.low/highMidi`, `score.keyboard` (size), `groove.midiLow/HighNote` (drum map, different meaning) | One `keyboard.span` model in `instruments-ui` used by Theory and Sheet music |
| Steady-note detection | `practice.startNote.{minClarity,centerToleranceCents,holdMs}`, `voice.rangeFinder.{minClarity,wobbleLimitCents,holdMs}`, `games.{minClarity,voiceStartHoldMs,voiceStartToleranceCents}` | **`session.hold.*`** defaults, tools override only when the job differs |
| In-tune tolerance | `lib/tuner.ts:33-34` `IN_TUNE_CENTS`=5 / `CLOSE_CENTS`=15 (not in registry), `practice.notePitchThresholdCents`=25 (engine), `GAME_DIFFICULTY_TOLERANCE_CENTS` 25–100 | Register the tuner values; label them by job ("tuner in tune" vs "scored in tune") |
| Difficulty | `practice.difficulty` (5 values incl. custom), `games.difficulty` (4), `groove.difficulty` (3) | One `Difficulty` type, with per-tool value tables |
| Tempo | `practice.scale.defaultBpm`, `groove.bpm`, `groove.beatLab.bpm`, `groove.pulse.bpm`, `library.{scale,chromatic,melody,reference}Bpm`, `pocket.songBpm`, `score.tempoPercent` | Library tempos are content defaults (fine). Make the rhythm-game tempo one setting with per-game memory. |
| Best scores | `scores.best` (the target, `lib/useBestScore.ts`), `games.bestScores`, `groove.bestScores`, `groove.beatLab.best`, `groove.pulse.best` | Migrate the four legacy maps into `scores.best` keys |
| Grade thresholds | **`scores.band{Great,Good,Fair}`**, `groove.beatLab.grade{A,B,C,D}` (also read by PulseGap.tsx:21), `groove.success/failureThreshold` | Letters become a display style over the bands |
| Note colours / labels | `notes.colorMap` (shared, 6 areas: good), `score.keyboardNoteColors`, `practice.theory.keyboardNoteColors`, `practice.theory.staff.noteColors`, `notation.colorNotes`; labels `score.keyboardLabels` (off/c/all) vs `practice.theory.keyboard.labels` (off/c/white/all) vs `keyboard.noteLabels` (Pocket, bool) | One "colour notes on: keyboard / staff" pair and one label enum, with per-view override |
| Clef / staff size | `notation.clef`, `practice.theory.clef`; `notation.scale`, `score.zoom`, `practice.theory.staff.size` | A shared notation-view group with per-view override |
| Listen input | `score.listen`, `practice.theory.listenInput`, `groove.inputMode` | One input-source enum (`microphone / midi / keys / pads`) |
| Auto advance | `pitchCatcher.autoAdvance`, `groove.autoAdvance`, `practice.theory.autoNextMs` | `session.autoAdvance` + delay |
| Preview length | `library.chordPreviewSeconds`, `practice.theory.keyPreviewMs`, `practice.theory.melodicStepMs`, PitchCatcher 0.9 s hard-coded | `preview.*` group |

**SETTINGS_INDEX.md vs registry** (the graph checks this on every run):

- Every registry id has a row: 0 missing.
- 83 rows are marked exists/wired with no `registry.ts` entry. Most are
  engine-owned (analysis, audio, follow, mic, practice, metronome, midi,
  track, transport), which the registry header allows.
- Rows that look stale or unverified:
  - `tuner.referenceA4` and `tuner.range` (SETTINGS_INDEX.md:215-216): marked
    exists, but there is no frontend control and the id appears nowhere in
    code. The engine has `tuningA4` in `protocol.ts:43`.
  - `view.loopRingBins` (:378): a fixed wire constant, not a setting.
  - `score.defaultQpm`: the Rust const `DEFAULT_QPM`.
- Values that affect sound or UI but have no row, against the settings
  principle:
  - `IN_TUNE_CENTS`, `CLOSE_CENTS`, `STALE_MS` and `CONFIDENT_CLARITY` in
    `lib/tuner.ts`.
  - `MIC_FRESH_MS` (150) at `score/PianoKeyboard.tsx:16`, which is
    inconsistent with `STALE_MS` (250).
  - The PitchCatcher preview length (0.9 s).
  - The HardwarePanels keyboard range (C2–C7).

## Consolidation plan (ordered by impact : effort)

Cleanup first, then shared modules. Each step is small enough to land alone.
Run `npm run graph -- --diff` before and after.

### Progress (2026-12-09, consolidation track)

- **0a done.** `components/ui/ToolOptions.tsx` (`SettingRow`, `ToolOptions`) replaces the six
  copied `function Setting` helpers (five games plus `theory/TheoryTrainer.tsx`). `.glider-settings`
  and `.glider-course-control` became `.tool-options` and `.tool-options-field` in `styles.css`.
  `practice/VoiceCheck.tsx` no longer imports `games/logic.ts` or `games/games.css`. The Range
  Finder styles moved to `practice.css` and `updateExtreme` moved to `practice/voiceRange.ts`.
  The component is presentational, so the widgets popover (step 3) can host it.
- **0b partly.** The PitchCatcher preview is now `preview.noteSeconds` (shared with Scales Wait
  and Steady). The tuner thresholds and freshness windows are left to the settings track.
- **0c done.** All best scores live in `scores.best`. `lib/scoreKeys.ts` holds the keys
  (`glider:<difficulty>`, `grooveEcho:<difficulty>`, `beatLab:<beatId>`, `pulseGap`, `catcher`).
  `migrateLegacyScores()` runs in `appSettings.load`: it folds the four legacy maps in (the
  higher value wins; default zeros are dropped, except Beat Lab's) and removes their ids.
- **0d partly.** `PitchGlider.tsx` uses `isTypingTarget`. Two of the three type cycles are broken (round 2, below).
- **1 done.** `session/hold.ts` (`stepHold`, idle/tracking/held/lost) replaces
  `practice/startNote.ts`, the Range Finder hold in `games/logic.ts` (`isSteadyPitch`, `stepHold`,
  `holdProgress`) and the Glider's `stepVoiceStart`. All three callers read their existing
  settings through `resolveAppSetting` and pass them as parameters. The former ambiguous
  `session.hold.steadyCents` is split into semitone centring and tracker-wobble settings, with
  stored values migrated. Wait and Steady use `pitch.minClarity`, `pitch.staleMs`, their own hold
  times, and per-tool overrides of `pitch.matchToleranceCents` (the Medium live-hold column of
  `PITCH_MATCH_DIFFICULTY`). Scales Wait (`session/waitRun.ts`) and Steady (`session/steady.ts`)
  are built on the detector. Theory microphone answers now override shared clarity at their old
  0.7 default instead of hard-coding it.
- **Consolidation follow-ups done (2026-12-09).** Canonical score fixtures were regenerated with
  the Rust exporter (including `harmonies`); the Theory chord tests cover symbol-first and
  note-derived fallback paths. Range Finder headers regained coarse-pointer `--hit` height.
  Play along arms one-note capture in the engine while learning a MIDI control key, so an active
  follower does not score the learned note.
- **2 done** (instruments-ui track). `src/instruments-ui/` holds `keyboardGeometry.ts` (was
  `score/keyboard.ts`), `DigitalKeyboard.tsx` + `digitalKeyboard.css` (were in `components/`, so
  the shared keyboard no longer imports a feature folder), `heldNotes.ts` (`applyMidi`,
  `useMidiEvents`, `usePlayedNotes`, `freshPitch`; replaces the held-MIDI loops in
  `PianoKeyboard`, `theoryInput`, `HardwarePanels` + `lib/hardware`, and `games/useDrumInput`),
  `canvasKeyboard.ts` (the MIDI monitor now draws with the shared geometry; its range is
  `hardware.midiMonitorKeys`), `pitchLanes.ts` (lanes for `PitchCurve`, `practice/canvas` and
  the Glider's semitone lines; a recorder test checks the lanes match the old drawing) and
  `FallingNotes.tsx` (#5). `lib/useFrame.ts` gained `beginCanvas` / `paintBackground`. Pitch
  freshness is one value, `pitch.staleMs`: the Sheet music keyboard (150 ms) and Theory
  microphone answers (180 ms) now use it (spotted item 7). `PianoKeyboard` stays in `score/`
  as the score's wrapper. Not done: the monitor still draws on a canvas, not `DigitalKeyboard`
  (it redraws per frame with velocity shading; it shares the geometry instead).
- **8 done.** `src/notation/stave.ts` builds ink, the SVG context, clef/key/time, barlines,
  beat-group beams, grand-staff connectors, line breaking (`breakLines` moved from
  `score/layout.ts`) and ties for `Staff`, `score/render`, `TheoryStaff` and `BeatNotation`;
  their copies are deleted. Spotted item 1 resolved: `BeatNotation` beamed with one-eighth
  groups, which left every eighth and sixteenth unbeamed, and 3/8 and 2/8 had the same gap in
  `Staff` and `render`. Barlines: double before key/time changes and where MusicXML says
  `light-light`, final at the end or `light-heavy` (`MeasureInfo.endBar`, imported in Rust).
- **Note names (spotted item 8) done.** `score/text.ts` `pitchLabel`/`chordLabel` use
  `music/spelling` (key-aware at the player's measure, else the tuner's common spelling, so
  B♭ not A♯). `lib/tuner.ts` `noteName` is now `noteParts`; the local in
  `theory/topics/intervals.ts` is `spelledLabel`.
- **4 partly.** `games/useBeatRound.ts` is the shared ready → (demo) → count-in → play → result
  shell for Beat Lab and Pulse Gap: phase, schedule, timers, hit recording, drum input and pads.
  GROOVE Echo keeps its own call-and-response scheduler. The hook lives in `games/` rather than
  `session/` because it depends on the drum input and scheduler. Pulse Gap no longer reads Beat
  Lab's letter thresholds; it grades on the shared score bands (spotted item 5).
- **7 done for voice scoring** (D-025; [practice-lab](../practice-lab/README.md#contour-model-2026-12-09)).
  `voiceloop-analysis/src/contour.rs` is the one target-contour model (steps, glides with a
  shape/length/radius, recorded curves; bounded DTW or fixed time; per-region median, spread and
  coverage; one overall formula). `session/contour.ts` is its TS twin, held identical by shared
  vectors (`crates/voiceloop-analysis/testdata/contour_vectors.json`). Sing it back scores with it
  by default (`practice.scoring.model`, note mode kept); Scales Tempo mode scores against the glide
  curve its take carries; Wait mode draws it; the Glider's run gets a pitch score from it
  (`StepRun`) while its crash rules and difficulty stay as they were. PENDING: Tuner › Steady and
  Play along evaluation on the same residuals; the Glider's gates themselves still use their own
  cents openings (a difficulty feature, deliberately unchanged).

- **3 done** (REQUESTS #6, 2026-12-09). `src/widgets/` is the one page-layout model: `pageLayout.ts`
  (pure, with migration), `pageWidgets.ts` (declarations), `WidgetPage.tsx` (provider, `Widget`,
  reorder handle), `PageDashboard.tsx` (Esc / Page dashboard), `PageSettings.tsx`. Theory's
  `panelLayout.ts` is deleted and `TheoryPanel` runs on the shared context; `Widgets.tsx` in
  `components/ui` is a re-export. Every practice page adopts it; the per-category
  `settingIdsIn("Practice")` lists on Sing it back widgets (which duplicated the Difficulty
  control with a different code path) are replaced by declared lists. Not done: Games pages.
- **3 finished for games** (REQUESTS #20, 2026-12-09). Every game page (Glider, Catcher, Rapid Fire,
  Wave, Note Defence, Beat Practice, Beat Lab, Pulse Gap, Rhythm assessment) is a widget page:
  `game` widget (gameplay settings in its popover), `options` widget (the between-rounds setup
  row), page Options (input setup) and the Esc dashboard. The Games hub and Practice hub are one
  catalog-driven gallery (`src/nav/catalog.ts`), so a tool is listed once.
- **Page-key guard** (2026-12-09). `pageKeyBlocked(event)` in `lib/shortcuts.ts` is the one
  "ignore when typing, modifier held, already handled, inside or while a popover is open" check.
  It replaced the copies in Theory (trainer and exercise), the Glider, the reading input, Note
  Defence, Pitch Catcher, the drum keys, Scales, Wait, Steady, Sing it back, Tuner & range and Play
  along. The Explain panel's Escape owner keeps its own (narrower) check on purpose.

### Progress (2026-12-09, drift cleanup round 2)

Graph on `main` at ae48448 vs this round's last commit (`npm run graph`, Totals line):

| Measure | Before | After |
| --- | --- | --- |
| Duplicate candidates | 309 | 303 |
| Repeated-code groups (3+ files) | 123 | 115 |
| File import cycles | 7 | 5 |
| Same-meaning settings groups reported | 36 | 5 (all PENDING) |
| SETTINGS_INDEX exists/wired rows with no registry entry | 81 | 0 |

Of the 36 settings groups, 7 are now one shared setting plus overrides and 24
are triaged as different settings, with the reason, in SETTINGS_INDEX.md.

- **Pointer drag** done. `lib/pointerDrag.ts` `startPointerDrag` replaces the
  window pointermove/up wiring in `Popover` (move), `WidgetFrame` (resize) and
  the Explain panel (width). All three now also end on `pointercancel`.
- **VexFlow load/error** done. `notation/vexflow.ts` `useVexFlowDraw(host, draw,
  deps, { prepare, watch })` owns the cancelled flag, the error state and the
  redraw trigger for `BeatNotation`, `ReadingNotation`, `TheoryStaff`,
  `notation/Staff` and `ScoreView`.
- **Explainer boilerplate** done. `usePitchStream()` reads the demo voice
  itself (shell.tsx); `beginCanvas` (background now optional, jsdom-safe)
  replaces the fit/transform/clear copies in three explainers and the MIDI
  monitor; `lib/theme.ts` `readToken` replaces three local `css()` helpers.
- **Drum mic start** done. `games/useDrumInput.ts` `useEnsureDrumInput()` is
  the one "start input when `groove.inputMode` is microphone" check for Beat
  Lab, GROOVE Echo and Pulse Gap. The graph still lists the three call sites
  (one line each), which is expected.
- **Cycles** 2 of 3 broken (step 0d). `AccuracyEncoding` lives in
  `settings/noteColors.ts` (registry re-exports it); `NoteEvent`/`Onset` live in
  the leaf `engine/analysisEvents.ts` (protocol re-exports them). Skipped on
  purpose: `SettingControl → details/SettingDetails → explainers/Explainer →
  SettingControl`. Both forward edges are `lazy()` imports, so there is no
  module-evaluation cycle; it is a recursive UI (a setting's details show
  setting controls). Breaking it would mean injecting `SettingControl` as a
  prop through two lazy layers for no runtime gain.
- **Engine streams** done (step 9, first half). `voiceloop-engine/src/stream.rs`
  holds `stream_setup` (config, buffer size, requested size),
  `build_for_format!` (sample-format dispatch), `CallbackClock` (first
  timestamp + xrun detector) and `error_callback`. The realtime parts allocate,
  lock, log and do I/O nowhere. Still shared by name only: the
  `CaptureInfo`/`OutputInfo` fields (hand-mirrored wire shapes with 55 field
  reads across crates; a flattened struct is not worth that churn) and the
  per-direction `set_route`. `npm run engine:test` (271 + 2 passed) and
  `cargo build -p voiceloop` pass; not run on audio hardware.
- **Settings** (step 6, part). Merged with the `inherits` model: new shared
  `nav.letterShortcuts` (Theory and wiki letter shortcuts follow it) and
  `games.adaptChallenge` (Pitch Catcher's and GROOVE Echo's adaptive challenge
  follow it); Beat Lab and Pulse Gap tempo override `groove.bpm` but keep their
  own 80 BPM default. No storage migration was needed: schema 2 stores only
  changed values, the shared defaults equal the old ones, and a stored value
  stays as that tool's override (tested in `consolidation.test.ts`). All reads
  go through the resolver. The 81 index rows are marked **(engine)** (67),
  **(project)** (7), **(track)** (5), **(Pocket)** (1); stale: `tuner.range`
  (no code or control; now `proposed`, with the real fixed 65–1400 Hz engine
  range), and `view.loopRingBins` is noted as the engine constant
  `LAYER_SUMMARY_BINS`. Transport and metronome defaults were filled from Rust.
- **Store base** done (step 5, first half). `lib/store.ts` `SnapshotStore`
  holds the listeners, `subscribe`, `getSnapshot` and shallow-merge `set` for
  the engine, nav, project, practice, score and arrangement stores.
- **Misplaced modules** skipped. `lib/useBestScore.ts` is also read by
  `workspaces/PracticeHub.tsx` and holds keys for Theory; moving it into
  `games/` would make those import a feature folder. `library/rhythmTiming.ts`
  is the Library button's schedule and its only caller is `LibraryTab`; it
  already imports the Beat Lab logic it builds on. The graph also now flags
  `lib/format.ts → produce` (community drift; generic helpers, not moved).
- **Spotted**: a stray iCloud copy `src/settings/appSettings 2.ts` was tracked
  in git (added in b60dcef); removed. The fresh worktree also needed an empty
  `dist/` for `cargo build -p voiceloop` (`tauri::generate_context!` checks
  `frontendDist`).

| # | Step | Impact | Effort |
| --- | --- | --- | --- |
| 0a | Extract `SettingRow` and `ToolOptions` into `components/ui` (later `src/widgets/`); delete the 5 `function Setting` copies; rename `.glider-settings` to `.tool-options`; stop `practice/VoiceCheck.tsx:25` importing `games/games.css` | M | S |
| 0b | Register the hidden constants (tuner thresholds, freshness windows, PitchCatcher preview, MIDI monitor range) with index rows; mark `tuner.referenceA4` / `tuner.range` / `view.loopRingBins` correctly | M | S |
| 0c | Migrate the 4 legacy best-score maps into `scores.best` (one-time migration in `appSettings.load`) | M | S |
| 0d | Break the type cycles: `engine/protocol.ts ↔ practice/types.ts ↔ project/types.ts` (move shared wire types into `engine/protocol.ts` only) and `settings/noteColors.ts ↔ registry.ts`; PitchGlider.tsx:171 reuses `isTypingTarget` | S | S |
| 1 | **`src/session/hold.ts`**: one steady-note detector with `session.hold.*` settings. Migrate Scales start note, then VoiceCheck, then Glider voice start. Scales wait mode (#2) and stability practice (#11b) are built on it, not beside it. | L | S |
| 2 | **`src/instruments-ui/`**: move `score/keyboard.ts`, `DigitalKeyboard`, `PianoKeyboard`'s `usePlayed` and a shared `useHeldNotes` (replacing 3 `applyMidi` loops) and `pitchLanes.ts` (replacing PitchCurve/canvas/Glider lanes). HardwarePanels' MIDI monitor renders `DigitalKeyboard`. Falling notes (#5b) is born here. | L | M |
| 3 | **`src/widgets/`**: one popover/⋯ menu/right-click pattern from `TheoryPanel` + `Widgets.tsx`; all pages adopt it (#6, #7, #9, #10). Do this before adding more per-page options. | L | M |
| 4 | **`src/session/rhythmRound.ts`**: shared ready → count-in → play → result shell and input-mode wiring for PulseGap, BeatLab and GrooveEcho; grade letters become a display style over `scores.band*` | M | M |
| 5 | **`lib/store.ts`** base for the six hand-rolled stores and their contexts | M | S |
| 6 | **Settings namespaces**: one `Difficulty` type, one input-source enum, one note-label enum, voice range as the only voice range (Glider "custom" stays as an override) | M | M |
| 7 | **Target-contour scoring** (#1/#2): a target is a time → pitch curve (steps, glides with a radius, or a recorded reference). Each frame is scored as a cents residual (attempt minus curve), with glide windows ignored. Implement in Rust (`voiceloop-analysis/src/contour.rs`), keep note mode for exact-note drills (`practice.scoring.model = notes \| contour`). Sing it back, Scales and the Glider's result scoring move to it; Sheet music follows later (its follower stays, but the evaluation can report contour residuals). | L | L |
| 8 | **`src/notation/stave.ts`**: shared stave/system builder for Staff, TheoryStaff, BeatNotation and score/render | M | M |
| 9 | Rust: one CPAL stream builder for `capture.rs` / `looper/io.rs`; one session host for `practice/mod.rs` / `score_follow.rs` | M | M |

Target layout:

```text
src/
  session/          hold.ts, pacing.ts (free|tempo|wait|follow), rhythmRound.ts, contour.ts (TS view of contour targets/results)
  instruments-ui/   keyboardGeometry.ts, DigitalKeyboard.tsx, PianoKeyboard.tsx, useHeldNotes.ts, pitchLanes.ts, FallingNotes.tsx
  widgets/          Widget.tsx, ToolOptions.tsx (popover), SettingRow.tsx, ViewMenu.tsx
  notation/         vexflow.ts, stave.ts, Staff.tsx, TheoryStaff.tsx, BeatNotation.tsx (score/render keeps MusicXML layout)
  lib/              generic helpers only (useFrame + beginCanvas, tuner, scoreBand, store)
```

Migration order: Scales and VoiceCheck move to `session/hold.ts` first
(smallest, most duplicated). Then the Glider (hold + lanes). Then the rhythm
trio. Theory supplies the widget pattern, and Sheet music adopts it last.
Each migrated tool's concept module enters the designated home in
[graph-allowlist.json](graph-allowlist.json), and its `known` entry is
removed.

## Spotted while auditing

1. **Resolved (stave track):** the unbeamed notes were BeatNotation's one-eighth beam groups
   (and 3/8 / 2/8 in the other views); see step 8 progress. Original note: **REQUESTS #13b looks stale**: `score/render.ts:177` already beams by beat
   group, `:340-341` draws begin/end barline types and `:428-442` draws ties,
   including across line breaks. Verify in the app which view the user saw
   (`notation/Staff.tsx` also beams, at :98) before scheduling work.
2. **Layering inversions**:
   - `practice/VoiceCheck.tsx:18,25` imports `games/logic.ts` and
     `games/games.css`.
   - ~~`components/DigitalKeyboard.tsx:11` (shared) imports `score/keyboard.ts`
     (feature).~~ Fixed: both live in `instruments-ui/`.
   - `practice/ScalesPage.tsx:7` imports `theory/chordCurriculum.ts`.
   - `explain/ExplainPanel.tsx:60,65` reads `practice.theory.clef` /
     `practice.theory.melodicStepMs`.
3. **Copy-pasted helper** (fixed 2026-12-09, see Progress): `function Setting({ id })` appeared at
   `games/BeatLab.tsx:25`, `GrooveEcho.tsx:41`, `PitchCatcher.tsx:13`,
   `PitchGlider.tsx:62` and `PulseGap.tsx:27`. The CSS class
   `.glider-settings` (`games/games.css:377`) is used by non-Glider games.
4. **PitchGlider.tsx:171 re-implemented `isTypingTarget`** (fixed 2026-12-09) from
   `lib/shortcuts.ts`, which `Shortcuts.tsx` and `Produce.tsx` use.
5. **Cross-game setting reuse** (grades fixed 2026-12-09): `games/PulseGap.tsx:21` read
   `groove.beatLab.gradeA–D`, so changing Beat Lab grades silently changes
   PulseGap. `groove.inputMode` is shared by three games; decide whether
   that is intentional (PENDING).
6. **Inconsistent "in tune"**: 5 cents (tuner, `lib/tuner.ts:33`), 25
   (practice scoring) and 25–100 (Glider). The same label covers three
   thresholds.
7. **Fixed:** one `pitch.staleMs` (instruments-ui `pitchFreshMs`). Was: **Inconsistent freshness**: `MIC_FRESH_MS = 150`
   (`score/PianoKeyboard.tsx:16`) vs `STALE_MS = 250` (`lib/tuner.ts`) for
   the same question ("is this pitch frame current?").
8. **Fixed** (see progress): Sheet music now spells like the tuner, key-aware. Was: **Name shadowing**: `noteName` returns `{name, octave}` in
   `lib/tuner.ts:36`, a string with sharps in `score/text.ts:9`, and is a
   local in `theory/topics/intervals.ts:93`. The tuner spells B♭ while Sheet
   music note names spell A♯. Decide whether sharps in Sheet music are
   intended (PENDING).
9. **Five best-score stores** (fixed 2026-12-09: one store), even though `lib/useBestScore.ts:5` already
   says "new bests should use this". Writers are at `PitchGlider.tsx:256`,
   `GrooveEcho.tsx:138`, `BeatLab.tsx:89` and `PulseGap.tsx:84`.
10. **Hard-coded values** that should be settings: the PitchCatcher preview
    duration (`games/PitchCatcher.tsx:42`, 0.9 s), the MIDI monitor range
    (`components/HardwarePanels.tsx:337-338`), and the tuner thresholds
    (`lib/tuner.ts:29-34`).
11. **Import cycles**:
    - `engine/protocol.ts ↔ practice/types.ts ↔ project/types.ts`
    - `settings/noteColors.ts ↔ settings/registry.ts`
    - A 7-file Rust cycle in `voiceloop-engine`: analysis, capture, engine,
      hardware, practice, project, score_follow.
    - `voiceloop-project`: arrangement ↔ doc ↔ package.
12. **Hidden coupling** (changed together, no import): `capture.rs` ~
    `src-tauri/src/lib.rs` (5 commits) and `transport.rs` ~
    `models/domain.ts` (4). The latter is the hand-mirrored type rule
    working; consider a test that checks the mirror.
13. **Settings index rows of uncertain status**: `tuner.referenceA4` and
    `tuner.range` are marked `exists` (SETTINGS_INDEX.md:215-216) but no
    control or code reads those ids.
14. **Typecheck was failing at audit time** in
    `src/settings/settings.test.ts:27`. That test was being edited by another
    agent in the working tree; it is unrelated to this audit.

## PENDING

- Whether the rhythm games should share `groove.inputMode` (item 5) and
  whether Sheet music should spell with sharps (item 8).
- Leiden instead of Louvain if communities ever come out disconnected.
- A CSS scan (class names shared across folders) would catch the
  `glider-settings` kind of drift; it is not built yet.
- Real-user walkthrough before any rename or merge (consolidation audit
  rule).
- Round 2 leftovers: one reading range, clef and accidentals setting for
  Theory and the reading games (needs the clef enums unified: "grand" vs
  "both"); one input-source enum (`reading.inputMode`, `groove.inputMode`);
  a `makeStoreContext` for the store contexts (they differ in per-client
  caching and connect timing); the second half of step 9 (one session host
  for `practice/mod.rs` and `score_follow.rs`).
