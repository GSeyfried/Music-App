# Piano fingering research

**Status (2026-12-20): research done, data not wired in.** The dataset is at
[`data/piano-fingering.json`](../../../data/piano-fingering.json). The app still reads only
`src/learn/fundamentals/fingering.ts`, which holds one-octave major scales.

## Method

1. Collected fingering tables and charts from teaching and university sources (list below). Only
   finger numbers were recorded. No prose or tables were copied.
2. Cross-checked every entry against at least two independent sources. Sources that give only part
   of a fingering also count: the Miami chart places the 4th finger, and the Mansfield handout
   groups keys under shared patterns.
3. Stored one-octave fingerings and derived two-octave ones with the **cycle rule**: the one-octave
   pattern repeats. The middle tonic takes the RH start finger or the LH end finger. For major
   scales, this rule reproduces every two-octave line in the Mansfield chart. For minor scales the
   Kelley and Miami sources state the same idea.
4. A script check found no scale entry with a thumb on a black key, a 5th finger mid-run or a
   repeated finger. Entries that break a rule carry `flags`, which show up only in pentatonic data
   and all-black-key arpeggios.

Confidence values: `verified` means two or more sources agree, `single-source` means only one
source, and `disputed` means sources differ. For `disputed`, `fingers` holds the most common
option and the others are in `alternatives`. A difference in the first finger alone, such as B♭
RH starting on 4, 2 or 3, still counts as `verified` with alternatives. In that case the sources
agree on the repeating pattern.

## Sources

| Key | Source | Covers |
|---|---|---|
| ps | [pianoscales.org major](https://www.pianoscales.org/major.html), [minor](https://www.pianoscales.org/minor.html), [harmonic](https://www.pianoscales.org/minor-harmonic.html), [pentatonic](https://www.pianoscales.org/pentatonic.html), [fingerings](https://www.pianoscales.org/fingerings.html) | per-note scale fingerings, all keys |
| mansfield | [Commonwealth Univ. (Mansfield) piano handout](https://commonwealthu.edu/documents/music-piano-handout-new-students-mansfield) | two-octave major/white-key minor scale patterns, arpeggios, I–IV–I–V7–I blocks |
| kelley | [R. Kelley scale chart](https://robertkelleyphd.com/home/scalfing.htm), [arpeggio chart](https://robertkelleyphd.com/home/arpfing.htm) | all major/minor scales (cyclic, avoids 5), arpeggio patterns, rules |
| miami | [Univ. of Miami chart (Prof. Escadon, via B. Rosenberg)](https://www.cs.miami.edu/home/burt/music/finger-charts.html) | 4th-finger placement for all scales and modes; triad arpeggios incl. inversions |
| wikiversity | [Wikiversity: scales with proper technique](https://en.wikiversity.org/wiki/Piano/How_to_read_piano_music_and_play_scales_using_proper_technique) | 8 major keys |
| chromatic | [piano-keyboard-guide](https://www.piano-keyboard-guide.com/?p=254), [Skoove](https://www.skoove.com/blog/how-much-do-you-know-about-the-chromatic-scale/) | chromatic RH/LH |
| blues | [Piano With Jonny](https://pianowithjonny.com/piano-lessons/blues-scale-for-piano-beginner-guide/), [Lady D Piano](https://ladydpiano.blogspot.com/2017/06/recommended-fingering-for-blues-scale.html) | C blues RH |
| triads | [Piano Guide Lessons](https://pianoguidelessons.com/?p=4136), [MuseScore: inverting triads](https://musescore.com/articles/all-about-piano/inverting-major-triads) (search excerpt only, page refused fetch), mansfield | block triad inversions |
| 7ths | Art of Piano Fingering ch. [11 (dom7)](https://dfp.informance.biz/content/pages/6-the-art-of-piano-fingering/447-chapter-11-arpeggios-of-the-dominant-seventh) / [12 (dim7)](https://www.informance.biz/wiki/6-the-art-of-piano-fingering/448-chapter-12-arpeggios-of-the-diminished-seventh) | basic 1-2-3-4 only (rest paywalled) |

## Coverage

The dataset has 587 entries. Scale and arpeggio entries exist for both hands and for 1 and 2
octaves. Block chords have one entry per hand and inversion and apply to any key.

| Category | Keys | Entries | Confidence |
|---|---|---|---|
| Major scales | 12 | 48 | all verified |
| Natural minor | 12 | 48 | all verified |
| Harmonic minor | 12 | 48 | all verified |
| Melodic minor (asc; `descending` = natural minor) | 12 | 48 | all verified |
| Chromatic (from C, plus a per-pitch-class map for any start) | any | 4 | verified |
| Major / minor pentatonic | 12 + 12 | 48 | single-source (pianoscales); no standard exists |
| Minor blues | C, RH only | 1 | disputed; no standard exists |
| Triad arpeggios, root position | 12 major + 12 minor | 96 | 90 verified, 4 single-source (E♭ minor), 2 disputed (F♯ major LH) |
| Triad arpeggios, 1st/2nd inversion | 12 major + 11 minor (no E♭ minor) | 184 | single-source (Miami chart only) |
| Dominant 7th / diminished 7th arpeggios, root position | white-key roots (7 each) | 56 | single-source; LH follows the mirror rule |
| Block triads, root / 1st / 2nd inversion | any | 6 | 5 verified, LH 1st inversion disputed |

### Existing `fingering.ts` check

All 12 keys match the verified primary fingering in both hands. **No errors were found.** Two
notes:

- B♭ RH starts on 4 (4-1-2-3-1-2-3-4), as in Mansfield and Kelley. pianoscales.org starts on 2
  and says 2, 3 or 4 are all fine. Only the first note differs.
- D♭ and F♯ LH end on 3 and 4, as in pianoscales and Kelley. Wikiversity ends both on 2, which
  works only when the scale stops at the top without turning back down.

## Disagreements

- **Starting finger on black-key tonics.** For B♭ major, B♭/F♯/G♯ minor and A♭/D♭/E♭ major arpeggios
  the sources pick different first fingers (2, 3 or 4) but the same cycle. Stored as alternatives.
- **Kelley's chart** turns some white-key minor scales so that 5 is never used, for example
  E natural minor RH 3-4-1-2-3-1-2-3. He labels these as non-traditional. We kept the traditional
  C-major pattern, which agrees with pianoscales, Mansfield and Miami.
- **B♭ melodic minor LH.** The primary is 2-1-3-2-1-4-3-2 with 4 on G, which agrees with Miami and
  with Kelley's alternative. Kelley's main fingering is 2-1-4-3-2-1-3-2.
- **C/F/G major and white-key minor arpeggio LH.** The primary is 5-4-2-1, from Miami and Kelley.
  Mansfield uses 5-3-2-1 for majors and mentions it for minors.
- **F♯ major arpeggio LH.** Kelley gives 5-3-2-1 and Miami gives 5-4-2-1.
- **Block triad LH 1st inversion.** Piano Guide Lessons gives 5-3-1. The MuseScore excerpt gives
  5-2-1.
- **C blues RH.** Jonny gives 1-3-1-3-1-3 and calls it the most common. Lady D gives 1-2-3-4-1-3-4.
- **Melodic minor at the top turn.** C♯ and F♯ melodic RH go up ending on 2 but come down as
  natural minor starting on 3. The top note can change finger at the turn.

## General rules

Use these when there's no table entry, such as for modes or exotic scales. They are also how to
check generated fingerings. Sources: Kelley's charts, the Miami notes, pianoscales fingerings,
the Mansfield hints and Piano Guide Lessons.

1. **Thumb on white keys only**, except where the chord or scale has no white keys (F♯ major
   arpeggio, E♭ minor arpeggio). Never cross to or from a thumb that is on a black key.
2. **4th finger appears once per octave** and usually on a black key when the scale has one. In
   RH it usually falls on B♭/A♯. In LH it usually falls on the first flat met going up. In
   C/D/E/G/A, every mode puts the LH 4 on degree 2 and the RH 4 on degree 7.
3. **Group fingers 1-2-3 + 1-2-3-4** in each octave, in either order. The thumb goes under 3 or 4,
   and 3 or 4 crosses over the thumb. Line the thumb up with the white key that follows a group
   of black keys.
4. **5th finger only at an end or a turn**: RH top, LH bottom. Don't use it mid-run.
5. **Multi-octave**: repeat the one-octave cycle. The middle tonic takes the RH start finger or
   the LH end finger.
6. **Harmonic minor**: keep the augmented 2nd inside the hand, between 1-2 or 2-3. E♭/D♯ minor
   LH is the exception.
7. **Chromatic**: 3 on every black key. RH plays 1 on white keys, but 1-2 on E-F and B-C. LH
   plays 1 on white keys, but 2-1 on E-F and B-C. Coming down uses the same finger per key.
8. **Triad arpeggios**: the pattern repeats every 3 notes, so 1-2-3 or 1-2-4 depends on the size
   of the gap. Use 4 when the top interval is a 4th in RH or the bottom interval is a 4th in LH.
   5 goes only at the extremes.
9. **7th-chord arpeggios**: 1-2-3-4 per octave, thumb on the root when it's white.
10. **Block triads**: close position uses RH 1-3-5 for root position and 2nd inversion and 1-2-5
    for 1st inversion. LH uses 5-3-1 for root position and 1st inversion and 5-2-1 for 2nd
    inversion. Rule of thumb: put 2 next to the finger on the 4th-wide side and 3 next to the
    3rd-wide side.
11. **Align hands**: when choosing among valid options, prefer the one where the thumbs land
    together. This is a Kelley and Mansfield hint.

## PENDING

- **Arpeggio inversions** need a second source. Only the Miami chart has them. Baylor *Piano
  Basics* (openbooks.library.baylor.edu/pianobasics) has diagrams but refused automated fetch.
- **Dominant and diminished 7th arpeggios** need per-key data, especially for black-key roots, and
  inversions. A second source is also needed: ABRSM/Trinity scale books, or the eCampusOntario
  *Grade Fundamentals* PDFs, which refused fetch.
- **Seventh-chord blocks** (root position and inversions, both hands) have no reliable source, so
  no data was recorded. A rule-derived default would be RH 1-2-3-5 and LH 5-3-2-1 for root
  position, but it is unverified.
- **E♭ minor arpeggio** needs a second source.
- **Pentatonic and blues scales** have no recognised standard. The pianoscales data has rule
  violations (`flags`) for F♯ major, D♯ minor, B major and G♯ minor. A rule-based generator is
  probably better than using that data as-is. Blues LH and keys other than C are not covered.
- **Melodic minor descending** reuses the natural-minor fingering. The finger on the top note at
  the turn is not confirmed for C♯ and F♯.
- **ABRSM/Trinity/RCM scale books** were not checked first-hand because they are printed and
  paywalled. That check would settle the starting-finger variants.
