# Music Theory: exercises and learning material

Status: **PENDING product expansion, documented from user feedback
2026-12-08.** The current `src/theory/` trainer is an early exercise shell. It
has note matching, a small hard-coded inversion list, scale/interval choices
and construction prompts, but it is not yet the teaching and configurable
theory system described here.

This project owns theory pedagogy and exercise behavior. It should reuse the
shared notation, keyboard, preview playback, Library content and theory model;
it must not grow separate note-name, piano or staff implementations.

## Chord and inversion exercises

“Chord inversions” should primarily train recognition from notation, not reveal
the chord name and ask the learner to rebuild the already-named answer.

Required exercise directions:

1. **Staff → keyboard:** show a chord voicing on the staff with no answer in the
   prompt. The learner clicks/plays the exact piano keys. Checking distinguishes
   correct chord but wrong inversion from wrong chord quality or root.
2. **Staff → chord symbol/name:** show the staff and choose the matching answer
   from several chord symbols/names. Distractors should be plausible: another
   inversion, parallel major/minor, diminished/augmented or a nearby root—not
   random obviously unrelated choices.
3. **Chord symbol/name → keyboard:** keep the constructive direction as a
   separate exercise. It may require a named inversion or accept any voicing,
   according to the prompt.
4. **Sound → staff/symbol** is a later ear-training direction using the same
   chord curriculum and answer components.

The staff must correctly place simultaneous notes, accidentals and ledger
lines. Keyboard input may be mouse/touch or MIDI. Microphone chord answers stay
informational until polyphonic detection is reliable enough for assessment.

## Playback and keyboard visualization

Whenever the user presses **Play/Hear** for a note, interval, chord, scale,
example or score passage and a piano keyboard is visible, the sounding keys
must highlight for their actual note-on/note-off durations. This applies across
Theory and should be shared by other listening surfaces rather than wired one
preview at a time.

- Use the shared note-color map when note colors are enabled; otherwise use the
  keyboard playback color.
- Chords highlight all sounding keys together; scales and melodies advance key
  by key; overlapping notes remain highlighted independently.
- Playback highlighting is visual state only and must not submit an answer.
- Theme changes and light/dark contrast must work while playback is active.
- The same playback event/timeline should drive audio, staff cursor/highlight
  and keyboard keys so they cannot drift apart.

## Learn section below each topic

Every Theory topic gets a **Learn** section beneath the exercise. It should be
useful as a reference before, during and after practice, not merely a tooltip.

Each topic lesson includes:

- a plain-language definition and why the concept matters;
- construction rules, notation conventions and vocabulary;
- several progressively varied examples, not one token example;
- staff examples paired with piano renderings and synchronized playback;
- examples in multiple roots, clefs, keys and registers;
- common confusions and a short explanation of why each answer is right;
- links that start a focused exercise using that example/topic.

Initial topics: staff notes and accidentals; intervals; scales/modes; triads;
major/minor/diminished/augmented quality; root position and inversions; seventh
chords; chord symbols; enharmonic spelling. Content should be structured data
(lesson blocks plus reusable musical examples), reviewable in source and usable
offline. Scores/examples must be original or clearly redistributable and follow
the repository's preinstalled-music rules.

## Curriculum settings

Theory settings must let the learner narrow or expand what can appear without
editing presets. Required independent pools:

- note spellings/letter names and staff range;
- naturals, sharps and flats (double accidentals can be a later opt-in level);
- clefs;
- chord roots;
- chord qualities: major, minor, diminished, augmented, suspended and later
  seventh/extended qualities;
- allowed inversion positions (root, first, second and, for seventh chords,
  third);
- exercise direction (staff→keyboard, staff→name, name→keyboard, later sound);
- number and difficulty of multiple-choice distractors.

Empty or musically impossible combinations must be prevented or explained.
Difficulty presets may select sensible groups, but the underlying pools remain
individually editable. Proposed registry rows are in the Theory section of
[SETTINGS_INDEX.md](../settings/SETTINGS_INDEX.md).

## Accidentals and intelligent enharmonic spelling

The data model must represent a written pitch as a letter step plus alteration
and octave, not only a MIDI number or pitch class. `F♭` and `E` sound alike in
equal temperament but are not interchangeable in every theory question.

Default spelling behavior is contextual:

1. Preserve an imported or authored score's spelling.
2. For generated scales, spell each scale degree with the next letter name;
   choose its accidental from the interval pattern (for example an F-based
   scale needs an F of some alteration, not an E substituted for it).
3. For generated chords, spell root, third, fifth and extensions as chord
   degrees relative to the named root.
4. Respect the current key signature and conventional sharp/flat direction;
   avoid theoretically misleading convenience names.
5. Use common names only when there is no harmonic/notation context, while
   still allowing the user to include sharp and flat spellings in drills.

Answer equivalence is exercise-aware. A piano key or sung pitch can prove the
sounding pitch but cannot distinguish `F♭` from `E`; a notation/name exercise
can require the exact spelling. Feedback should say “same piano key, different
spelling” rather than simply “wrong.” Never silently rewrite source notation
to the app's current `NOTE_NAMES` preference.

Before implementation, introduce one shared `SpelledPitch`/`PitchName` domain
type and spelling service used by Theory, notation, score/lead-sheet display
and chord labels. Do not add another local note-name table.

## Relationship to current code

- Replace the hard-coded `CHORD_INVERSIONS` curriculum with generated examples
  from selected roots, qualities and inversions.
- `TheoryStaff` should converge with the shared notation renderer, including
  simultaneous chords and playback highlights.
- `DigitalKeyboard` remains the shared keyboard; add a reusable playback-state
  adapter rather than Theory-only highlighting.
- Extend `voiceloop-analysis/src/theory.rs` (pure theory) and mirror only the
  domain types needed by the frontend. Keep Tauri as an adapter.
- Lesson content and example metadata belong outside React component code.

## Reference check

Required before the build and briefly after it, per
[REFERENCE_AUDIT.md](../quality/REFERENCE_AUDIT.md). Compare 2–4 established
theory trainers/learning tools for inversion question directions, distractor
quality, lesson/example structure, curriculum filters, accidental spelling and
accessibility. Record recurring user complaints and mark each gap handled,
PENDING or not applicable. Study GPL/AGPL tools for behavior only.

## Delivery slices

1. Written-pitch model and contextual spelling tests, including `F♭` versus
   `E`, `E♯` versus `F`, sharp/flat keys, scales and chord degrees.
2. Generated chord/inversion curriculum and staff→keyboard/staff→name drills.
3. Shared synchronized preview highlighting for keyboard and staff.
4. Settings-backed curriculum filters and difficulty presets.
5. Structured Learn sections with multiple original examples per topic.
6. Native keyboard/MIDI, screen-reader, light/dark and real-audio verification.
