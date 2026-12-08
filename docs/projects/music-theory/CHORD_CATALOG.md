# Shared chord catalog

Status: **implemented foundation (2026-12-08)**.

`data/chords.json` is the authored source for chord quality, formula, symbol,
aliases and curriculum tags. Its 51 compact definitions cover practical
triads, power/suspended chords, sixths, sevenths, added tones, ninths,
elevenths, thirteenths and altered dominants. Roots and inversions are derived;
the repository does not store a copied row for every key or UI.

Run `npm run chords:generate` after an intentional edit and
`npm run chords:verify` in checks. The generator validates degrees and emits:

- `src/library/generatedChordCatalog.ts` for Library and Theory;
- `crates/voiceloop-analysis/src/generated_chord_catalog.rs` for the existing
  audio/MIDI recognizer subset;
- `apps/pocket-ios/Sources/SongBuilder/GeneratedChordCatalog.swift` for Pocket
  chord strips.

Generated files say `DO NOT EDIT`; change the JSON and regenerate instead.

## Semantic references and adapters

A selected chord is a small `ChordRef`: written root, definition id and
zero-based inversion. `src/library/chords.ts` derives the symbol, compound
tones, MIDI pitches, correctly spelled staff keys and keyboard state from that
reference. For example, F-flat major and E major deliberately produce the same
piano pitches but retain `F♭–A♭–C♭` and `E–G♯–B` respectively.

Library exposes all 51 definitions across 21 root spellings and uses the same
resolved chord for preview sound, `TheoryStaff` and `DigitalKeyboard`. Theory's
focused 15 inversion prompts are now generated from the catalog instead of
copying MIDI arrays. Pocket derives its currently supported chord variants from
the Swift binding. Further Theory directions, saved user chord cards and lesson
examples should store/reuse `ChordRef` rather than note arrays.

## Recognition boundary

The broad teaching library is not the same as the reliably detectable set.
Exactly the 11 pre-existing recognized qualities are flagged in the JSON and
generated into Rust. Extended and altered chords are available for playback,
notation and exact MIDI work, but remain excluded from mixed-audio recognition
until their reliability is measured. Adding a teaching definition must never
silently broaden microphone grading.

## Remaining work

- PENDING: saved user chord-card CRUD and opening an exact Library chord in a
  configured Theory question.
- Done: the role-based Staff/Name/Piano translation surface, curriculum filters
  and semantic distractors (`src/theory/ChordTranslation.tsx`,
  `chordCurriculum.ts`). Sound uses the same role model, off by default;
  microphone answers are graded only for catalog chords with a
  `recognitionQuality`.
- PENDING: one timed preview event stream so scales/melodies highlight the
  currently sounding piano key rather than the full preview set.
- PENDING: native visual, MIDI, microphone, screen-reader and Dark/Light checks.
