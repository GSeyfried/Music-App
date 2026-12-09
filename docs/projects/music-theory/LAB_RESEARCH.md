# Theory lab — research, gaps and roadmap (2026-12-08)

Four review agents (UI/UX, curriculum, robustness, competitor/forum research) plus the earlier
explanation review. Status: **built** (on `feat/theory-lab`), **PENDING** (not built).

## Built from this review
- Robustness: piano-answered melodic intervals, MIDI chords in one frame, extended-chord
  inversion crash, wrong-direction grading, choice values carry their own notes, “accept” no
  longer offers several correct choices, Fisher–Yates shuffles (answer was in slot 1 ~28%),
  results tied to their question, timers/panel cleanup. Regression tests: `src/theory/robustness.test.tsx`.
- UI quick wins: Enter-skip bug, focus management, Show answer, wrong/correct key states,
  live region + ✗, letter shortcuts (`practice.theory.letterShortcuts`), Esc closes Options,
  first-try score, summary opens Options, AA accent text (light theme), clearer labels.
- Explanations: Listen block (answer vs yours), interval quality ladder.

## UI — PENDING (by impact)
1. **Compact mode** (`practice.theory.compact`, auto under ~820 px height): inline Segmented
   labels, roles row merged into the topbar, single clef unless notes cross middle C, piano ≤150 px,
   sticky Next/Skip bar. Estimated page height today ≈ 1000 px, so Next is below the fold at 1280×720.
2. **Options as an overlay** (right popover, focus trap) so changes are visible live.
3. **Explanation auto-open mode**: `explain.autoOpen` = open / mark Why? (avoid page reflow) and
   `explain.layout` = push / overlay.
4. **Roving tabindex** for DigitalKeyboard (one tab stop, ←/→) and Segmented (radiogroup arrows).
5. **Double-click consistency** with dashboard widgets: add “Enlarge” to panels (`panelDoubleClick` = enlarge).
6. **Streaks and celebration** (reduced-motion aware), auto-next 800 ms preset.
7. **Saved history** per topic (first-try %, most-missed items) and a session summary.
8. Registry clean-up: arpeggio timing, key preview length, keyboard range, staff widths.

## Curriculum — PENDING (by learner value for a singer)
1. **Scale degrees / solfège by ear and sung** (new `degrees` topic; `Rendering.context` for a cadence/drone).
2. **Ear presets** for intervals/chords (Sound prompt; `gradeName` gets `prompt`; quality-only judging).
3. **Key signatures** + enharmonic keys (VexFlow key signatures in TheoryStaff).
4. **Circle of fifths, relative/parallel keys** (`circle` block).
5. **Roman numerals, function, cadences** (multi-chord `Rendering.groups`).
6. Alto/tenor clefs · 7. figured-bass inversion labels · 8. modes by character ·
9. compound intervals · 10. transposition (transposing-instrument presets) ·
11. note values/time signatures (reading; links to Beat Lab) · 12. non-chord tones · 13. voice leading.

## Learning system — PENDING
Attempt records with `skill(q)`; adaptive weighting (Leitner + recency + misses;
`practice.theory.selection`); mastery per skill (heat grid); session goals and summary; history
sparkline; placement test; daily review across topics; hints ladder (`hints?(q)`); glossary with
hover terms (`src/explain/glossary.ts`, `[[term]]` links); Learn mini-lessons per topic
(`src/theory/lessons/*`, “Drill this”); `MistakeKind` diagnosis with “avoid this next time”.

## Competitor research — what to adopt (behaviour only)
Tools: musictheory.net/Tenuto, teoria, ToneSavvy, EarMaster 7, Functional Ear Trainer, Complete
Ear Trainer, Perfect Ear, Auralia/Musition, Hooktheory, OpenEar (MIT).
- Shareable/deep-linkable exercise settings (presets as links).
- Resolution feedback: after an answer, resolve the note to the tonic.
- Leniency per exercise (we have enharmonic policies; expose per topic).
- Mastery gating with stars, paired with an adaptive pool.
- Context-first harmony: scale degrees / Roman numerals in a key, real-song examples, separate cadence/note volumes.
Top complaints to avoid: mic grading jumping early (need onset gate + min hold + noise calibration),
enharmonic pedantry, no mistake explanations (✓ we have them), overwhelming defaults, settings not
saved per exercise (✓), range locked to clef, no replay after a miss (✓ Hear it always), no tonal
centre for intervals (PENDING cadence/drone option), no progress tracking, repetitive questions
(PENDING weighting), transposing instruments/bass clef neglect.
Sources: see the agent report summary in the session; key links — musictheory.net/products/tenuto/features,
teoria.com/en/help, github.com/ShacharHarshuv/open-ear/issues, apps.apple.com listings for Functional Ear Trainer,
Complete Ear Trainer, Perfect Ear, EarMaster 7.

## Game pitches (original designs) — backlog, not scheduled
1. **Harmony Stack** — sing a chord one tone at a time into the looper; graded per tone (cents)
   and by live chord recognition of the stacked loop. Triads → 7ths → inversions → ii–V–I voice leading.
2. **Resolve** — a progression stops on a tension chord; sing the resolution note before the timer.
3. **Key Cartographer** — explore a circle-of-fifths map; unlock neighbouring keys by naming/playing
   signatures and relative keys; missed keys fog over and return for review.
4. **Chord Detective** — a Library song's progression plays with gaps; fill each by Roman numeral
   or by playing the chord (mic/MIDI). I/IV/V songs → vi/ii → secondary dominants → borrowed chords.
