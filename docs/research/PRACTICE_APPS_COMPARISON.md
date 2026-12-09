# Practice apps — comparison and ideas (research, 2026-12-08)

Behaviour-only comparison of Yousician, Simply Piano/Sing, Melodics, Flowkey, Singing Carrots,
Vocal Pitch Monitor, SingSharp, Erol Singer's Studio, Smule, Sight Reading Factory, Rocksmith+,
Fender Play, Modacity, Tonestro, Piano Marvel, Chordify. Sources: vendor help pages and store
listings (e.g. support.melodics.com lesson scoring/streaks, support.yousician.com, piano-help.hellosimply.com
streaks, sightreadingfactory.com/focus/autoAssessment, pianomarvel.com/feature/sasr).

## Complaints → our status
1. Mic marks correct notes wrong — mostly handled (uncertain ≠ wrong). PENDING: mic-check wizard (noise floor, onset gate, min hold).
2. Vocal lag / Bluetooth echo — mostly handled (clock mapping, calibration). PENDING: Bluetooth-output warning.
3. Paywalls — not applicable.
4. Rigid path / stalls after beginner — PENDING adaptive weighting + placement (Theory LAB_RESEARCH).
5. "Where should I focus?" — handled in Theory; PENDING one "work on this next" line in Sing it back results.
6. Scoring feels unfair — handled (documented ramps, presets); PENDING tuning on real takes.
7. Extra notes penalised for beginners — PENDING `practice.scoring.penalizeExtras` (off on Super Easy).
8. Nagging streak notifications — no notifications today; if streaks come, weekly + freezes, no OS reminders by default.
9. Failing out halts progress — PENDING Pitch Glider no-fail practice option.
10. Shrinking licensed catalogs — handled (PD + user files).
11. Freezes during play — handled by realtime rules.
12. Exercises outside the singer's range — handled in Glider; PENDING for Scales.

## Feature ideas (priority) — backlog

**Status: backlog, not scheduled (user, 2026-12-08: "cool, keep them in our docs, not needed right now").**

1. Mic-check wizard (Tuner & range). 2. Loop + auto-tempo ramp (Sheet music, Sing it back).
3. Note-level colour verdicts on the staff. 4. Grading focus modes (rhythm-only / pitch-only / both).
5. Range-aware warm-up routines (Scales & arpeggios). 6. Practice session builder + journal.
7. Progress dashboard (trends, range over time, Theory mastery grid, personal bests).
8. Phrase-growing adaptivity (Sing it back). 9. Drone / I–IV–V pad for tonal context. 10. Full-melody sing-through from the Library.

## Fun without nagging
- Ghost take: faint pitch curve of your best previous take on the live graph; uncapped score.
- Quiet weekly rhythm (weeks practised, automatic freezes, in-app only; `progress.streak.mode`, `progress.reminders` default off).
- Takes become music: drop a clean scale/warm-up/phrase into the Studio looper as a layer (toward Harmony Stack).
