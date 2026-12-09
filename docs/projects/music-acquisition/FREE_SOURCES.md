# Free music sources — variety research (2026-12-08)

## OpenScore Lieder: searchable index, fetched on demand
We don't bundle the 1,462 songs. `data/indexes/openscore-lieder.json` (metadata only: id, title,
composer, years, set, lyricist, language) is committed; scores are downloaded when wanted:

    npm run lieder -- search erlkönig            # words match title/composer/set/lyricist
    npm run lieder -- search --composer schubert --lang DE --limit 50
    npm run lieder -- fetch 29062370             # → music/downloads/openscore-lieder/*.mxl (git-ignored)
    npm run lieder -- index                      # rebuild the index from upstream metadata

Fetched `.mxl` files import directly in the Library (verified: Schubert "Der Erlkönig" imports with
no warnings). Licence CC0; credit to OpenScore requested. PENDING: browse/fetch from inside the
Library UI (would need a network permission decision).

Rule of thumb: US public domain = published 1930 or earlier (as of 2026). Verdicts: **bundle**,
**per-item** (bundle only after checking each piece), **import-only** (user brings it), **avoid**.
Anything unconfirmed is PENDING. Downloads of large datasets need the user's go-ahead.

| Source | Format | Licence | Chords | Verdict |
|---|---|---|---|---|
| OpenScore Lieder (github.com/OpenScore/Lieder) | .mscx (~1,300 songs, voice+piano) | CC0 (credit requested) | No | bundle (convert with MuseScore CLI at build time) |
| OpenScore String Quartets | .mscx | CC0 | No | bundle |
| PDMX (zenodo.org/records/15571083) | .mxl, 250k; `no_license_conflict` subset | files CC0/PDM; dataset CC-BY 4.0 (cite); uploader tags can be wrong | some | per-item — widest variety |
| Freed Jazz (freedjazz.org) | .mscz | released to US PD | Yes | bundle (in use; chord data loss PENDING) |
| Mutopia | LilyPond/MIDI/PDF | per piece: PD, CC BY, CC BY-SA | rare | bundle PD/CC BY; needs conversion (PENDING quality) |
| Eyes and Ears / The Trained Ear | LilyPond / MusicXML sight-singing | CC BY-SA or GPLv3; melodies often PD | No | bundle as separate files with SA notice (PENDING confirm) |
| Groove MIDI (magenta) | MIDI drums | CC BY 4.0 | n/a | bundle (needs MIDI → drum staff) |
| OpenEWLD | .mxl lead sheets | "intended" PD — contains in-copyright songs | Yes | per-item, 1930-or-earlier only |
| IMSLP | mostly PDF | PD scans; user editions CC BY-SA/CC0/PD; no mass download | rare | import-only; source scans for our own encodings |
| Hymnary.org FlexScores | MusicXML | edition terms unclear | No | import-only (PENDING) |
| Open Hymnal | ABC | "freely distributable", no licence file | some | import-only (PENDING) |
| CPDL | PDF/mxl/mscz | per edition, incl. copyleft and "religious use only" | No | import-only |
| Nottingham Music Database | ABC (~1,000) | not stated; part rights-held | Yes (ABC) | import-only (PENDING) |
| The Session data | ABC in JSON | ODbL + "may not process with Large Language Models" | No | **avoid** (our agent pipeline would breach it) |
| music21 corpus / KernScores / Bach chorales / Essen | mixed / kern | NC or unclear | — | avoid bundling |
| SymbTr (Turkish makam), Jingju | MusicXML | NC | — | avoid bundling (user import fine) |
| Lakh MIDI, Weimar Jazz DB, DCML ABC | — | copyrighted material / NC | — | avoid |
| MuseScore.com / Wikifonia archive | — | ToS-gated / defunct | — | avoid (use PDMX / vetted OpenEWLD) |
| MusicBrainz | metadata | CC0 core | — | dates/metadata checks only |

## Gaps
No free MusicXML for Concone/Vaccai/Marchesi vocalises or solfeggi (encode ourselves from IMSLP
scans, release CC0); no open drum notation corpus (write rudiments/grooves, convert Groove MIDI);
children's songs only as PDF anthologies; non-Western notation with open licences is scarce
(PDMX tags PENDING). ABC and kern import aren't supported; abc2xml is LGPL (build-time tool only),
abcjs MIT (PENDING verify).

## Variety pack plan (60 pieces = 10 categories × 6)
Jazz lead sheets · art song · choral/SATB hymns · folk Anglo/Celtic · folk European/Nordic · world ·
children's · vocalises · sight-singing · rhythm/drums. Criteria: PD/CC0/CC BY source, ≤1930 or PD
composer, passes `build-preinstalled-score-catalog.mjs`, spread of voice ranges, ≥15 with `<harmony>`,
beginner/intermediate mix. Catalog fields to add: `licenceId`, `attribution`, `sourceUrl`, `shareAlike`.
One in-app credits screen (PDMX, OpenScore, Mutopia, Groove MIDI).

**Needs the user's go-ahead:** downloading PDMX (1.9 GB), MuseScore CLI conversion of OpenScore,
importing PENDING-licence sources.
