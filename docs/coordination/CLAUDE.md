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
- `src/components/DigitalKeyboard.tsx` is the reusable keyboard surface. It is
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
