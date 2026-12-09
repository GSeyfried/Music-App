# Lead sheets and harmonic awareness (Milestones B-C)

Status (2026-12-09): **partly built.** MusicXML `<harmony>` with a root is now
parsed into `Harmony` (`crates/voiceloop-score/src/model.rs`, `musicxml.rs`;
`PartMeasure.harmonies`) and Theory practises a song's chords from it
(`src/theory/chordSources.ts`). Not built: the chord-text parser and
`harmony.rs` model below, chord-symbol rendering (B4) and the practice/
accompaniment modes (C1–C3). The audit table is from 2026-12-03.
Written 2026-12-03 against the score-library work (merged into `main` 2026-12-05).
Companion: [music-acquisition](../music-acquisition/README.md).

## Audit result (current code)

| Capability | State |
| --- | --- |
| MusicXML `<harmony>` | **Not parsed.** `musicxml.rs` counts it as unsupported kind `"chordSymbol"`; the text is lost. |
| Canonical model | No harmony type. `Score > parts > measures > events > notes`, ticks at 10080 per quarter. |
| Rendering | VexFlow 5 staff in `src/notation/`; no chord-symbol layer. |
| Playback / following | `follow.rs`, `evaluate.rs`, `session.rs` track notes; no harmonic targets. Engine preview piano (`preview.rs`) can play note lists; looper metronome exists. |
| Theory | `voiceloop-analysis/src/theory.rs` (scales, intervals, chord identification) is reusable for chord-tone and scale lookups. `chord.rs` (chroma chord recognition) is not validated for assessment. |
| Input | Mic is monophonic. MIDI is polyphonic. |

## Harmony model (`voiceloop-score/src/harmony.rs`, new)

Replaces the `"chordSymbol"` unsupported entry. Original text is always kept.

```
HarmonyEvent { id, tick (position within measure, ticks), duration_ticks?, symbol: ChordSymbol,
               source_text: String, offset_ticks?: i32, staff?: u8 }
ChordSymbol  { root: PitchName{step A-G, alter i8}, quality: Major|Minor|Dominant|Diminished|HalfDiminished|
               Augmented|Suspended2|Suspended4|Power|None, seventh?: Major|Minor|Diminished|None,
               extension?: 6|9|11|13, alterations: [{degree, alter}], adds: [degree], omits: [degree],
               bass?: PitchName, parse: Exact|Normalized|Ambiguous|Unrecognized }
```

- Preferred source: structured MusicXML `<root>`, `<kind>` (+ `text` attr), `<degree>`, `<bass>`. Fallback: parse `kind/@text` or free text (`C7b9`, `Dm7/G`, `Cmaj7#11`) with a tolerant parser; failure sets `Unrecognized`, keeps text, never drops the event.
- Spelling preserved (F# vs Gb); no enharmonic normalisation except in derived pitch classes.
- `PartMeasure` gains `harmony: Vec<HarmonyEvent>` (serde default for backwards-compatible `*.score.json`; bump nothing if default works, else schema version). Mirror in `src/models/domain.ts` and `transport.rs` in the same change.
- Position: tick offsets honoured; repeats expand through `timeline.rs` so a chord at a given expanded tick is queryable (`chord_at(tick)`, `next_chord(tick)`).
- A chord is a set of pitch classes plus a bass, not fixed keys; any octave/voicing/inversion satisfies a chord target.
- Derived (not stored): chord tones, guide tones (3rd/7th), compatible scales (via `theory.rs`; offered as options, never "the" scale), Roman numerals only when key confidence is high.

## Rendering and UI (inside the existing score workspace)

Chord symbols above the staff in `src/notation/`; notation stays primary. A collapsible "Harmony" panel shows current/upcoming chord, chord tones, suggested voicings, keyboard diagram, scale degrees, progression and Roman numerals; hide-able. All text rendered as plain text. Transposition applied at display time.

## Practice modes = session configurations

Each is a `ScoreSession` configuration (expected-event generator + rule set + input policy) on the existing follow/evaluate pipeline; no new session type.

| Mode | Expected events | Input | Assessment |
| --- | --- | --- | --- |
| Melody | written melody notes (current behaviour) | mic or MIDI | exact notes/rhythm; chords shown only |
| Arpeggio | chord tones sequence per chord (pattern/order configurable) | mic or MIDI | note-level, mono OK |
| Bass | chord roots, or slash bass when present | mic or MIDI | note-level, mono OK |
| Chord | pitch-class set per chord, any valid voicing (exact-voicing exercise is a separate rule) | **MIDI only** until polyphonic detection is validated | ChordRule `All`/set match on pitch classes |
| Comping (later) | chord compatibility + rhythm grid | MIDI | no specific voicing |
| Improvisation (later) | none (descriptive) | mic or MIDI | report chord-tone share, approach notes, tension/resolution, rhythm, phrasing; non-chord tones are never errors |

Honest limits: a monophonic mic cannot assess chords, so Chord mode must refuse/explain on mic input; `chord.rs` output may be shown as a hint but must not score.

## Accompaniment

Phase 1: block chord playback of `HarmonyEvent`s through the existing preview piano, synced to transport tempo, measure selection and loops, explicit fixed-tempo mode. Later: simple voicings, arpeggios, root/walking bass, swing/bossa feel, basic drums (all registry settings). Adaptive tempo is later. Recommend headphones so accompaniment is not picked up by the mic. No full arranger.

## Transposition

A transposition is a view setting (`semitones`, `prefer_flats`, `written_vs_sounding`) applied to melody, chord roots, slash bass, key signatures, playback, accompaniment and expectations; the stored score is unchanged (no duplicated sources). Spelling uses key-aware rules from `theory.rs`. Respect `<transpose>` (written vs sounding) from the file.

## Future harmonic intelligence (document only)

Cross-song progression search, ii-V-I detection, function across keys, chord-tone/arpeggio exercises, difficult-transition finder, ear training from imported songs, loops from progressions, recording improvisations over lead sheets, comparing session tendencies.

## Milestones

| # | Task |
| --- | --- |
| B1 | `harmony.rs` model + chord-text parser + tests (maj/min/7/ext/alt/sus/aug/dim/add/omit/slash/unrecognized) |
| B2 | MusicXML importer parses `<harmony>` (and `<degree>`, `<bass>`, `<offset>`), removes the unsupported counter; fixtures: original lead sheet, chord at repeat boundary |
| B3 | Domain mirror (`model.rs`/`transport.rs`/`domain.ts`), `chord_at`/`next_chord` on timeline |
| B4 | VexFlow chord-symbol rendering + current/upcoming chord panel + keyboard diagram |
| C1 | Melody practice on lead sheets with chords visible; measure selection and loops |
| C2 | Arpeggio and Bass modes; transposition |
| C3 | Chord mode on MIDI; block-chord accompaniment |
| D | Validation on real jazz/folk lead sheets from acquisition, regression and build checks, limitations write-up |

## Settings (proposed)

See SETTINGS_INDEX.md section "Music acquisition and lead sheets".

## Reference check

From memory, no web access; medium confidence. MuseScore: chord symbols imported from `<harmony>`, falls back to text when unparseable, offers transposition; known problems are non-standard `kind` text and chord-position offsets. iReal Pro: chord-first charts, tolerant of voicing, auto accompaniment with styles; no melody notation. forScore: chord display is image-only (PDF). Band-in-a-Box (commercial): chord parsing with rich qualities; users report ambiguity in `+`, `alt`, `o7`. music21: `harmony.ChordSymbol` parses figure strings with documented gaps for exotic alterations. Handled by design: preserve original text, ambiguous flag, multiple valid voicings. PENDING: parse coverage for `alt`, `sus` ambiguities, polychords (`C/D` vs slash bass), and `N.C.`.
