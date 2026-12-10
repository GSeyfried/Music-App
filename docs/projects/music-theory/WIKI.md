# Theory wiki (REQUESTS #14, seeds #19 and #21)

Status: **built 2026-12-09** (first pass). User request: “Our music theory should have a
library sort of view … I wanna be able to click through it like a wiki.” Long-term (#21):
tension, dynamics, scale types and mood, ornamentation, song building, improvisation;
tutorials, examples, maths.

## What it is

One browsable knowledge base over the content the app already has, with no copies:

- **One article model** (`src/wiki/types.ts`): id, title, category, summary, body (the
  explanation block kinds from `src/explain/types.ts`: text, steps, rule, mnemonic, staff,
  keyboard, strip, listen clips), related ids, tags, claimed glossary terms and “practise
  this” links into the Practice catalog (`src/nav/catalog.ts`).
- **Sources** (`src/wiki/content/`):
  - `generated.ts` builds lesson pages from `src/theory/lessons.ts`, a page per scale kind
    from `practice/scales.ts` step tables (plus whole-tone), a page per common interval from
    `music/spelling.ts`, a page per chord family from the shared chord catalog, and the
    Modes and Scale moods overviews.
  - Hand-written, original text: `connect.ts` (how scales, chords, arpeggios and keys fit;
    diatonic harmony; arpeggios; chord tones vs scale tones; keys and key signatures;
    progressions; first steps in improvising), `tension.ts` (consonance/dissonance,
    tension and resolution, tonic/subdominant/dominant, suspensions), `formRhythm.ts`
    (beat/tempo/meter, time signatures, note values, syncopation, phrases and cadences,
    motifs, song form), `expressionPitch.ts` (dynamics, articulation, ornaments, the maths
    of music). Character data: `scaleMoods.ts`, `intervalNotes.ts`, `chordFamilies.ts`.
  - Glossary terms (`src/explain/glossary.ts`, now 60 terms; 32 added) resolve to the article that
    claims them (`WikiArticle.terms`), or to a generated `term/<id>` page.
- **Registry** (`src/wiki/registry.ts`): index by category, search (title > tags/terms >
  summary > body), outgoing links (related + every term mentioned), “what links here”,
  `articleDoc()` for the side panel.
- Diatonic chords in examples are computed by `src/wiki/scaleChords.ts` from the shared
  spelling, so every chord example is spelled the way Theory spells it.

Counts (2026-12-09): 80 articles. Pitch & notes 8, Intervals 15, Scales & modes 23,
Chords & harmony 24, Rhythm & meter 4, Form 3, Expression 3. By origin: 24 hand-written,
4 lessons, 14 scales, 13 intervals, 10 chord families, 15 glossary pages.

## Where it lives

One nav page, `wiki` in the Library tab (`src/wiki/WikiPage.tsx`, params `{ article?,
category? }`), reached from:

- the Library home's **Theory wiki** section (`library.wikiSection`): categories, the
  learning path, and wiki articles matching the Library search;
- **Practice › Read › Theory wiki** (catalog entry `wiki`, `tab: "library"`);
- glossary terms anywhere (`wiki.termLinkTarget`: side panel, default, or the wiki);
- the explanation panel's **Open in wiki** button (any doc with a `wiki` id, a term or a
  lesson) and its **Read more** links; Theory question explanations (Why?, Shift+E) carry
  their article (`src/wiki/theoryLinks.ts`: interval, scale kind, chord family, lesson).

The page is on the shared page layout (`wiki` in `src/widgets/pageWidgets.ts`): Article,
Links & practice, Categories, Learning path widgets. Back/forward history is the wiki's own
(`src/wiki/history.ts`); the current article is mirrored into the nav page title. Terms in
an article open the linked article in place (`TermOpenContext`).

Page keys (`usePageShortcuts`, `wiki.letterShortcuts`): `/` search, `[` `]` back/forward,
`I` index, `P` first practise link, `R` related links.

Settings: `wiki.defaultCategory`, `wiki.audioExamples`, `wiki.termLinkTarget`,
`wiki.focusPractice` (practise links also narrow the tool, e.g. Theory pools or key),
`wiki.letterShortcuts`, `library.wikiSection`, internal `wiki.pathProgress`.

Integrity test (`src/wiki/wiki.test.ts`): every article and term link, every practice link
(catalog entry, Library item, scale id, setting ids and option values) and every learning
path step resolves; every glossary term resolves to an article; every hand-written article
has a backlink.

## Curriculum hooks (#19)

`src/wiki/paths.ts`: a learning path is an ordered list of steps, each **learn** (an
article) → **practise** (a practice link) → **check** (one multiple-choice question,
progress remembered). One starter path: **From scales to chords** (7 steps: building
scales, how it fits, diatonic harmony, arpeggios, chord tones, keys, the dominant).

PENDING: the curriculum design itself (which paths, ordering by level, prerequisites,
spaced review, whether checks become real Theory exercises with scores).

## PENDING

- More paths and the curriculum design (above).
- Dynamics and articulation sound examples: the preview piano has no velocity or gate
  control, so those articles only hint at the sound. Needs a velocity/gate field on
  `PreviewNote`.
- Ornament clips are played slowly; style-specific execution (Baroque trills from the upper
  note) is described, not played.
- Rhythm articles use pitched clips and strips; a percussion notation block (the Beat Lab
  notation) as an explain block kind is PENDING.
- Improvisation and song building have one starter article each; tutorials with backing
  loops are PENDING (#21 long-term).
- Explain panel: no back history of its own; reading several terms in a row goes through
  **Open in wiki**.
- Interval reference songs, circle-of-fifths diagram block (already PENDING in README).

## Reference check

Compared from memory of their public behaviour (no code or text copied): Wikipedia (music
theory articles), musictheory.net lessons, Open Music Theory (open textbook), Hooktheory's
theory book. Recurring problems and status:

- Articles that define terms in isolation without connecting them (the user's pain) —
  *handled*: connecting articles, chords computed inside every scale page, the learning path.
- Jargon-heavy pages where every term needs another lookup — *handled*: glossary hovers and
  in-place term links; summaries first.
- Theory explained without sound — *handled*: listen clips on every musical example
  (switchable, `wiki.audioExamples`).
- Inconsistent enharmonic spelling across pages — *handled*: all examples come from the
  shared spelling model; a test checks the C major and A harmonic minor chord sets.
- Dead links as content grows — *handled*: integrity test.
- Reading without doing — *handled*: practise links and checks; deeper exercises PENDING.
- Mobile reading of wide tables — *partly*: strips wrap; long chord-family lists are
  steps lists. Not verified on a phone.
- Licensing — *handled*: original text only.
