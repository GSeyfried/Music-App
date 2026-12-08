# Music Theory reference check

Checked 2026-12-08 before the shared chord-library build. This is a behavioral
comparison only. Do not copy source, lesson prose, media or datasets from these
products. The VoiceLoop catalog, formulas, examples and explanations remain
original and reviewable in this repository.

| Product | Relevant behavior | Recurring gap / lesson for VoiceLoop |
| --- | --- | --- |
| [musictheory.net / Tenuto](https://www.musictheory.net/exercises/) | Reuses the same concepts across staff identification/construction, keyboard identification and ear training; custom exercise configurations can be shared | Strong precedent for one chord model with several render/input adapters. Its [license](https://www.musictheory.net/legal) restricts interactive source/UI/media reuse, so behavior only |
| [teoria](https://www.teoria.com/en/help/exercises/c3i.php) | Triad identification filters quality, inversion, position, clef and accidentals; retry/timer behavior is configurable. Ear training can answer by name, keyboard or MIDI | Its [revision history](https://www.teoria.com/en/help/revision-history.php) repeatedly corrects inversion/accidental/position cases: generate and exhaustively test these centrally. Exercise material is CC BY-NC-ND, so do not adapt it into the app |
| [ToneSavvy](https://tonesavvy.com/music-practice-exercise/257/chord-identification-game-grand/) | Explicit root, accidental, quality and inversion filters; separate staff identification, construction, keyboard and [ear-training](https://tonesavvy.com/music-practice-exercise/216/chord-identification-ear-training-game/) surfaces | Benchmark for curriculum controls and plausible quality/inversion answers. Its saved/custom model centers assignments, leaving room for our reusable user chord library |
| [Hookpad](https://api.hooktheory.com/hookpad-3-user-guide) | Chord semantics feed blocks, sound/voicings, piano lighting, staff guides, suggestions, explanations and export | Official forum reports show the danger of derived views drifting: [enharmonic spelling after key changes](https://forum.hooktheory.com/t/incorrect-spelling-in-hookpad-after-changing-project-key/8617) and [search modifier equivalence](https://forum.hooktheory.com/t/issues-with-chord-search/10117). Recompute every view from canonical context and allow independent matching of inversion/extensions/alterations/spelling. Its [terms](https://api.hooktheory.com/terms) prohibit scraping/redistribution |

## Requirements derived from the check

- One compact `ChordDefinition` catalog: stable quality id, theoretical degrees,
  aliases/symbols and curriculum tags. Generate roots and inversions; do not
  save a copied row for every rendering.
- A saved chord keeps canonical identity plus spelled root, inversion and
  voicing. Sounding pitch classes support MIDI/audio equivalence; spelled tones
  support staff, labels and exact theory grading.
- Adapters derive symbol, staff tones, piano keys, MIDI preview and distractors.
  One preview timeline drives audio and visible highlighting.
- Search may normalize enharmonic or modifier differences, but display always
  preserves the saved spelling and exact mode remains available.
- Distractors use one explainable semantic mutation (root, quality, inversion,
  alteration or spelling), never random unrelated labels.
- Exhaustive tests cover every built-in definition × root × valid inversion,
  plus staff/piano/MIDI pitch agreement and contextual spelling cases.

## After-build check

Revisited after the Library and first Theory adapters were wired:

- **Handled:** one compact definition catalog; generated roots/inversions;
  stable semantic references; shared sound, staff and piano derivation;
  exact enharmonic display (`F♭` versus `E`); 11-quality recognition boundary;
  central generator validation and focused agreement tests.
- **Partial:** Library search matches symbols, aliases, family and tags, but an
  explicit exact-versus-enharmonic search mode is still PENDING. Playback marks
  chord keys together; timed per-note highlighting for scales is PENDING.
- **Handled (second pass, chord translation build):** one-step semantic
  distractors (inversion, neighbouring quality, bass-note-as-root, nearby root,
  spelling); settings-backed root/accidental/quality/inversion pools with
  explained empty combinations; every pooled root × triad/seventh/sus quality ×
  valid inversion is tested for degree spelling and staff/MIDI agreement.
- **PENDING:** saved custom chord cards; distractor difficulty levels; exhaustive
  tests for the sixth/added/extended families; native keyboard/MIDI/
  screen-reader/Dark/Light verification.
