# Claude handoff: Assess theory trainer (2026-12-07)

The Assess theory trainer and reusable digital keyboard landed on local `main`
in commit `5a99c88` (`feat(assess): add reusable theory trainer`). Merge or rebase
that commit into the navigation branch when ready. No navigation files were
included in the feature commit.

## Navigation integration seam

- `src/workspaces/PracticeLab.tsx` now has three local activities: Melody
  practice, Sheet music, and Theory trainer. Preserve the `theory` activity
  when replacing or wrapping the current workspace navigation.
- `src/theory/TheoryTrainer.tsx` owns the six exercise modes. It can be mounted
  directly if the new navigation gives Theory its own destination.
- `src/instruments-ui/DigitalKeyboard.tsx` is the reusable keyboard surface. It is
  registry-backed for white/black, pressed, target, correct, wrong, playback,
  border, label, active-label, and background colors, and can optionally use
  the saved 12-note palette.
- Settings added by the feature live under `practice.theory.*` and
  `keyboard.colors.*`. `SettingControl` now supports registry entries with the
  `color` kind.

## What Theory contains

`TheoryTrainer` is one page with six modes selected inside the page:

1. **Match notes:** grand staff by default; answers through chromatic letter
   buttons, the onscreen piano, computer A–G, or MIDI. Piano/MIDI answers check
   the written octave; letter answers check pitch class.
2. **Chord inversions:** 15 exact major/minor triad voicings covering root,
   first, and second inversion. Users can construct on the keyboard, hear the
   chord, play it over MIDI, or use microphone chord detection.
3. **Scale presets:** 14 curated major, minor, modal, pentatonic, and blues
   presets backed by the existing `practice/scales.ts` library. Includes
   preview playback and note-by-note following from onscreen, MIDI, or mic.
4. **Identify scales:** four-choice identification from staff notation.
5. **Identify intervals:** unison through octave, six choices per question.
6. **Construct notes:** choose an exact written pitch on the piano, preview the
   placement on the staff, and check it.

All modes share a session score, grand/treble/bass control, VexFlow notation,
and feedback. The score, current mode, current question, and progress are local
React state and deliberately reset when `TheoryTrainer` unmounts. Settings are
saved, but progress/history are not. Therefore a navigation **Continue** card
can reopen Theory, but cannot honestly promise to resume its exact question
until state is lifted or saved; that remains PENDING.

## Input-needs implication for the nav plan

Theory should not start the microphone merely by opening the page:

- Normal reading, identification, onscreen-piano, playback, and MIDI use need
  neither microphone capture nor pitch analysis.
- The page needs microphone capture **and** analysis only when
  `practice.theory.listening` is on and
  `practice.theory.listenInput === "microphone"`.
- MIDI note answers are accepted without enabling listening. Listening mode is
  specifically used for sequential scale following and automatic inversion
  assessment.
- `TheoryTrainer` currently reads `useLive()` continuously but ignores acoustic
  pitch/chord data unless microphone listening is selected. A static
  `{ mic: false, analysis: false }` page entry plus a conditional `NeedsMic`
  inside the Theory page matches the intended UX better than marking the whole
  page as mic-required.

This is the one place where the proposed static page-needs table needs a local
conditional override (or a page-needs predicate). The existing Practice Lab
wrapper intentionally hides its generic `StartCard` for Theory, so the new
conditional gate should live with the Theory destination during the split.

## Shared pieces and planned trims

- `DigitalKeyboard` accepts a MIDI range, a map of musical states
  (`pressed | target | correct | wrong | playback`), label density, optional
  saved note colors, and an optional press callback. It is SVG, pointer- and
  keyboard-operable, and has explicit light/dark-safe label and key colors.
- `TheoryKeyboard` is only an eight-line adapter that maps Theory selections
  and targets into `DigitalKeyboard`; deleting it during the shared-keyboard
  cleanup is low risk.
- The old score `PianoKeyboard` was not migrated. Rebuilding it on
  `DigitalKeyboard` is independent, but preserve score-specific behavior and
  tests rather than assuming the Theory adapter covers it.
- `trainerLogic.ts` reuses `practice/scales.ts` but still owns the curated
  Theory preset list. Moving that list into the proposed Library catalog is a
  clean follow-up if the existing labels and order remain stable.
- `TheoryStaff.tsx` dynamically loads VexFlow and supports grand staff,
  simultaneous chords, and ledger lines. Folding it into the older notation
  staff is intentionally deferred; that is a broader rendering change.
- `TheoryTrainer` uses the existing sampled preview piano directly through
  `playPreview`/`stopPreview`; it is a good consumer for the proposed shared
  preview-toggle hook.
- `TheoryTrainer.tsx` imports `noteLabel` from `lib/tuner`, while
  `trainerLogic.ts` owns a pitch-class display array with deliberate flat
  spellings for some black keys. Preserve those user-facing spellings if
  note-name tables are unified.

Likely conflict files for the navigation coordinator are
`src/workspaces/PracticeLab.tsx`, `src/settings/registry.ts`,
`docs/projects/settings/SETTINGS_INDEX.md`, and the Practice Lab tests/docs.
The self-contained `src/theory/` and `DigitalKeyboard` files should merge
without navigation conflicts.

## Verification and limits

- Passed: 381 tests, TypeScript typecheck, production build, engine tests,
  `cargo build -p voiceloop`, and native Tauri startup.
- `npm run refs:verify` still reports only the 14 absent git-ignored reference
  packages; there was no code or manifest mismatch.
- Physical MIDI keyboard, acoustic/microphone scoring, VoiceOver, and final
  light/dark visual checks remain PENDING.
- The pre-existing score `PianoKeyboard` was not migrated. New theory surfaces
  use `DigitalKeyboard`; future migrations can happen independently.

## Non-blocking practice follow-up and integration request (2026-12-07)

The branch `fix/practice-nonblocking-feedback` changes live practice from
terminal failure to corrective continuation:

- Theory mistakes remain live and give a next target; only a solved prompt
  completes the question. Scale/chord/construction flows can go back or start
  again.
- Sheet-music Follow and Wait sessions can move back one measure or start from
  the beginning without stopping the session. Live wording says what to try and
  explicitly tells the player to keep playing.
- Melody attempts have **Start from beginning** during capture, and result
  language says “revisit”/“aim toward the target” instead of “wrong note.”

Please merge this and every other completed feature branch/worktree into local
`main` after their checks pass, following the repository integration checkpoint.
Resolve navigation conflicts by preserving all three Assess activities and the
new recovery controls. Do not push.

After integration, give one final Sonnet or Luna agent this cleanup task:

> Audit and clean local build/worktree artifacts after all completed branches
> are merged. First ensure no agent is editing the worktree, require
> `git status --short` to be empty, and prove the branch is contained in `main`
> with both `git branch --merged main` and
> `git merge-base --is-ancestor <branch> main`; then use
> `git worktree remove <exact-path>` and `git branch -d` for only those merged
> worktrees and branches. Never use `-D` or manually delete `.git/worktrees`.
> Removing the isolated practice worktree will also reclaim its local build
> output. Preserve the shared root `target/` cache unless disk cleanup is
> explicitly wanted. Run final checks
> from the root checkout so Tauri can see the local-only preinstalled score
> resources. Investigate two optional-resource seams without fetching or
> committing third-party/reference content: (1) `npm run refs:verify` currently
> reports 14 absent git-ignored reference checkouts as failures even though
> missing optional references should be reported separately from a bad pinned
> hash; never weaken failures for present-but-wrong hashes or malformed manifests.
> (2) a fresh worktree `cargo build -p voiceloop` fails because
> `src-tauri/tauri.conf.json` hard-requires the git-ignored
> `music/preinstalled/catalog.json` and `scores/*`. Propose or implement the
> smallest safe bootstrap/optional-resource behavior, keeping GPL/AGPL sources
> behavior-only, all reference packages out of builds, and only clearly
> redistributable/original scores eligible for bundling. Relevant files:
> `.gitignore`, `scripts/reference-packages.mjs`,
> `reference-packages/README.md`, `src-tauri/tauri.conf.json`,
> `scripts/build-preinstalled-score-catalog.mjs`, `docs/MAC_SETUP.md`, and
> `music/preinstalled/README.md` when present locally. Keep
> `reference-packages/*` evaluation-only and never a build input; treat
> `music/preinstalled/*` separately as catalog-approved runtime seed assets,
> limited to redistributable/original scores. Verify typecheck,
> `refs:verify` semantics, cached `cargo build -p voiceloop`, and a native launch;
> report any absent local-only assets instead of copying or inventing them.

Verification for the non-blocking-practice branch: TypeScript typecheck passed;
43 focused Practice/Score/Theory tests passed; all 271 engine
unit tests and the realtime no-allocation tests passed. A cached root
`cargo build -p voiceloop` passed because that checkout had the local-only
preinstalled assets; the isolated-worktree build could not complete without
them. No native launch was performed. `refs:verify` found 14 absent optional
checkouts in the root and all 25 absent in the isolated worktree; no manifest or
reference code was changed.

## Shared chord-library ready for local integration (2026-12-08)

Active worktree: `.worktrees/shared-chord-library`
Branch: `feat/shared-chord-library`
Base: `docs/product-todos` at `27e3177` (therefore includes the two product-doc
commits that are not yet on `main`). Preserve those docs commits when merging.

Result: one declarative catalog now drives Library entries, Theory inversion
questions, preview sound, DigitalKeyboard state, staff notation, Pocket chord
strips and the Rust recognizer's safe subset. A chord id stores spelled root,
definition id and inversion; pitches and renderings are derived.

Parallel read-only audits completed:

- Theory-app research compared musictheory.net/Tenuto, teoria, ToneSavvy and
  Hooktheory. No browser package was needed. The reference check will preserve
  licensing boundaries: behavior only for restricted/NC/ND sources; no copied
  lesson text, media, code or scraped datasets.
- Repo audit found four independent chord sources. The Rust `CHORD_SHAPES`,
  Theory MIDI arrays and Pocket interval/suffix tables now use generated data.
  Mock chord event labels remain protocol fixtures rather than a catalog.

Implementation and ownership:

- `data/chords.json` owns 51 compact definitions. Edit it, then run
  `npm run chords:generate`; never hand-edit the three generated TS/Rust/Swift
  bindings. `npm run chords:verify` detects stale output.
- Library exposes 51 definitions across 21 written roots (1,071 semantic
  references), browsed one root at a time and searchable by symbol, quality,
  family, tag and alias. A chord item uses one resolved object for audio, piano,
  written tones and staff. F-flat major is retained as `F♭–A♭–C♭` even though
  its MIDI pitches equal E major.
- Theory keeps its current focused 15 prompts but derives all notes and written
  tones from the catalog. Hear chord/scale now marks the visible piano playback
  set. Staff-first modes, settings-selected curriculum and timed note-by-note
  scale highlighting remain documented PENDING.
- Rust includes only the same 11 pre-existing recognition qualities generated
  from the catalog. Do not broaden mixed-audio grading merely because teaching
  and playback support 51 definitions.
- Pocket's supported diatonic triad/seventh/sus variants now read generated
  formulas and suffixes rather than copying them.
- Architecture, licensing, handled gaps and remaining work are in
  `docs/projects/music-theory/{CHORD_CATALOG,REFERENCE_CHECK}.md`.

Latest Theory UX direction: do not make separate pages/modes for each arrow.
Keep Staff, Chord name and Piano panels visible around the same `ChordRef`.
Exactly one is the app's prompt/output; the other two are learner inputs. A
quick panel-role toggle swaps the prompt, yielding Staff → Piano/Name and Name
→ Piano/Staff without changing the chord. Piano → Staff/Name follows naturally.
Add Sound as a fourth representation in the same role model, but disabled by
default; it may later act as prompt playback or MIDI/microphone input. The
current branch provides the shared data/rendering foundation but does not build
this multi-panel exercise UI; it is explicitly PENDING in the Theory docs.

Verification:

- passed catalog generate/verify, TypeScript/CSS checks, 24 focused Library and
  Theory tests, 109 `voiceloop-analysis` tests, 271 engine tests plus both
  realtime no-allocation tests, generated/Pocket Swift typecheck and
  `refs:verify` (25 optional references absent, correctly non-fatal);
- the full frontend run passed 451/453 together; two unrelated 5-second UI
  tests timed out under parallel fresh Rust compilation, then both passed alone
  in 0.8 s and 1.1 s;
- per the request to avoid a massive disposable build, no production bundle,
  `cargo build -p voiceloop`, or native app launch was run. Hardware/MIDI/audio,
  screen-reader and final visual checks remain PENDING.

The existing `fix/theory-staff-contrast` branch/commit `627337f` is separate.
When integrating, preserve its theme-aware staff ink changes; resolve any
`TheoryStaff.tsx` overlap in favor of both high contrast and the new optional
`writtenNotes` input. Merge this feature branch with the other completed local
branches at the integration checkpoint, rerun checks from root, and then use
the already-recorded cleanup-agent instructions. No push/deploy is authorized.
