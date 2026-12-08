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

## Verification and limits

- Passed: 381 tests, TypeScript typecheck, production build, engine tests,
  `cargo build -p voiceloop`, and native Tauri startup.
- `npm run refs:verify` still reports only the 14 absent git-ignored reference
  packages; there was no code or manifest mismatch.
- Physical MIDI keyboard, acoustic/microphone scoring, VoiceOver, and final
  light/dark visual checks remain PENDING.
- The pre-existing score `PianoKeyboard` was not migrated. New theory surfaces
  use `DigitalKeyboard`; future migrations can happen independently.
