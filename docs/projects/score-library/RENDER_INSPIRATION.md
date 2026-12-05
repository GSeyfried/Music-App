# Score render: inspiration and implementation notes

Research note (2026-12-03) for `src/score/render.ts`, `layout.ts`,
`ScoreView.tsx` and `ScorePractice.tsx`. It covers how other renderers and
practice apps draw and present scores, and how to draw the items we do not draw
yet with VexFlow 5.

**Licence rule (AGENTS.md):** GPL, AGPL and LGPL projects (MuseScore,
webmscore, PianoBooster, Verovio) were studied for behaviour only.
OSMD (BSD-3), abcjs (MIT) and alphaTab (MPL-2.0) are permissive or
file-copyleft, but this note still borrows only ideas and option names, not
code. The VexFlow API claims were checked against
`node_modules/vexflow/build/esm/src` (v5.0.0) and its bundled tests. Claims
about closed apps come from vendor blogs and general knowledge; they are
marked "(unverified)" where they were not confirmed.

## (a) Project comparison

| Project | Licence | Renders well | Practice / cursor UI worth borrowing |
| --- | --- | --- | --- |
| [VexFlow 5](https://github.com/vexflow/vexflow) | MIT | Glyph-level engraving: notes, beams, tuplets, ties, `Curve`, `StaveHairpin`, `ChordSymbol`, `Annotation`, voltas | None: it is a low-level engraver. **Its modifiers are placed per note, with no system-wide "skyline" pass,** so text and lines do not share a baseline (see (c)) |
| [OpenSheetMusicDisplay](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay) (OSMD) | BSD-3 | Full MusicXML on top of VexFlow. Slurs shaped against a skyline/bottomline (`SlurFlattenToObstacle`), wedges split across systems, lyric lines with dashes and extenders, chord symbols on one aligned line (`ChordSymbolYAlignmentScope: "staffline"`) | 5 cursor types (`Standard` notes, `ThinLeft` line, `ShortThinTopLeft`, `CurrentArea` measure, `CurrentAreaLeft`), several cursors at once with their own colour/alpha/`follow`; `followCursor`; `drawFromMeasureNumber`/`drawUpToMeasureNumber`; `renderSingleHorizontalStaffline`; `newSystemFromXML` (default **off**); `darkMode`; `colorStemsLikeNoteheads`; `pageFormat` "Endless" or A4; CSS classes `osmd-slur`, `osmd-lyrics`, `osmd-chord-symbol`. [Options](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/blob/develop/src/OpenSheetMusicDisplay/OSMDOptions.ts), [EngravingRules](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/blob/develop/src/MusicalScore/Graphical/EngravingRules.ts) |
| [Verovio](https://github.com/rism-digital/verovio) | LGPL-3 (behaviour only) | Publication-grade engraving (MEI, MusicXML, ABC, Humdrum); slur collision avoidance; options `slurCurveFactor`, `slurMaxSlope` (60°), `hairpinSize`, `lyricSize`, `harmDist` | `breaks`: none, auto, line, smart, encoded. "Smart" honours encoded breaks only where they fit. Playback highlighting: `getElementsAtTime(ms)` → note ids, with a CSS class toggled; page turn when the returned page changes ([book](https://book.verovio.org/interactive-notation/playing-midi.html), [options](https://book.verovio.org/toolkit-reference/toolkit-options.html)) |
| [abcjs](https://github.com/paulrosen/abcjs) | MIT | ABC lead sheets: clean chord symbols, `jazzchords` (quality superscripted, bass subscripted), `germanAlphabet`, `chordGrid` above the music | `responsive: "resize"`; `wrap` with `preferredMeasuresPerLine`/`minSpacing`/`maxSpacing`/`lastLineLimit`; `expandToWidest`; `oneSvgPerLine`; `add_classes` on every element; `clickListener`; `selectionColor`; `foregroundColor: currentColor` (theme-friendly); `visualTranspose`. [Options](https://docs.abcjs.net/visual/render-abc-options.html) |
| [alphaTab](https://github.com/CoderLine/alphaTab) | MPL-2.0 | Guitar Pro/MusicXML, notation and tab, lyrics (`lyricLinesPaddingBetween`) | Layout `Page` / `Horizontal` (/ "Parchment" in newer docs). `scrollMode`: Off, Continuous, **OffScreen**, Smooth. Separate **bar cursor and beat cursor** (`enableAnimatedBeatCursor`); `enableElementHighlighting` of the playing beat; `enablePlaybackRangeSelection` (click-drag a range), `resetPlaybackRangeOnClick`, `enableSeekToClick`. [Settings](https://alphatab.net/docs/reference/settings), [ScrollMode](https://alphatab.net/docs/reference/types/scrollmode) |
| [MuseScore 4](https://github.com/musescore/MuseScore) | GPL-3 (behaviour only) | Reference engraving: autoplace skylines, slurs/hairpins split at system breaks, lyric dashes and melisma lines, chord symbols aligned per system ("maximum shift above") | Playback cursor = tinted current measure plus a line; "pan score automatically"; page / continuous horizontal / continuous vertical views; loop in/out markers. Forum issues recur on slurs and hairpins at system breaks ([1](https://musescore.org/node/279340), [2](https://musescore.org/node/279063)) |
| [webmscore](https://github.com/LibreScore/webmscore) | GPL-3 (behaviour only) | MuseScore's engraving in WASM; per-page SVG plus measure/segment positions JSON | Shows the "engrave to SVG + a positions map, overlay the cursor yourself" model, the same split we use |
| [music21j](https://github.com/cuthbertLab/music21j) | BSD-3 | Small stream snippets via (older) VexFlow | Click-to-edit and playback-highlight demos for teaching; little to borrow beyond confirming the VexFlow-from-own-model approach |
| [Flat.io](https://flat.io) embed | Closed | Web-engraved scores, mobile friendly | Embed API with cursor/position events, part selection, auto-scroll, zoom, print (general knowledge) |
| [Soundslice](https://www.soundslice.com/features) | Closed | Responsive re-layout, notation plus tab plus video sync | **Drag across notation to loop**, with resizable loop edges; on touch, double-tap a measure to loop and drag with one finger ([touch](https://www.soundslice.com/blog/22/better-touch-device-support)); loop menu with "Play once" and count-in before each loop ([loop menu](https://www.soundslice.com/blog/269/new-loop-menu-and-improved-count-in)); **Focus mode** renders only the selection as a standalone piece with clef/key/time, handling slurs and hairpins that cross the boundary ([focus](https://www.soundslice.com/blog/211/introducing-focus-mode/)); Paged and Auto layouts, adjustable stave width, pinch zoom; toggles for lyrics and chords |
| flowkey, Simply Piano, Piano Marvel | Closed | — | Horizontal single-line score with a fixed playhead (flowkey, Simply Piano); wait mode with the awaited note highlighted; right notes turn green and wrong ones red; Piano Marvel scores per note with a measure-level summary (general knowledge, unverified details) |
| [PianoBooster](https://github.com/pianobooster/PianoBooster) | GPL-3 (behaviour only) | Its own scrolling staff | "Follow you" mode: the music waits for the player; right and wrong notes sound different |
| [ftrain/sightreading](https://github.com/ftrain/sightreading) | unverified | Verovio | Web MIDI sight-reading; confirms the "engraver + own matching" split |

## (b) UI features to adopt (prioritised)

Effort: S < 1 day, M 1–3 days, L > 3 days. Each new variable gets a registry
row (Settings principle).

| # | Feature | Effort | Why / source | Notes for us |
| --- | --- | --- | --- | --- |
| 1 | **Fix: the cursor colour hides "wrong"** | S | Bug | `.score-view .mark-cursor .vf-notehead path` (0,3,1 specificity) beats `.score-view .mark-wrong path` (0,2,1). Exclude marked heads, e.g. `.mark-cursor .vf-notehead:not(.mark-wrong, .mark-correct, .mark-missed) path`, or move the wrong/correct rules after it at equal specificity. Better still: show the cursor with an outline/halo, not a fill, so it never competes with a feedback colour |
| 2 | **Scroll modes** (`score.scrollMode`: `offScreen` (today's behaviour), `lookAhead` (default), `continuous`, `off`) | S | alphaTab ScrollMode; reading needs to see the *next* system | `lookAhead`: when the cursor changes system, scroll so its system sits about 25 % from the top (`score.scrollAnchor`), keeping the next system visible. Do not scroll within a system. Respect `prefers-reduced-motion` |
| 3 | **Measure-area cursor** in addition to the line/notes (`cursorStyle: "measure"`) | S | OSMD `CurrentArea`; MuseScore; alphaTab bar + beat cursor | Reuse `result.measures` boxes as a faint tint. Readable from a distance and stable when the follower is uncertain (also the right display when `confidence < 0.4`) |
| 4 | **Drag to select measures**, with handles to resize the selection; touch: long-press then drag; double-tap a measure to loop it | M | Soundslice, alphaTab `enablePlaybackRangeSelection` | Pointer events on `.score-view-hits`; keep shift-click and keyboard. Handles at the band ends |
| 5 | **Wait-mode feedback on the staff:** pulse the awaited heads; draw the wrong played pitch as a small red "ghost" head (or a letter) beside the awaited note, cleared on the next try | M | flowkey/Piano Marvel/Synthesia-style feedback | An overlay `<g>` positioned with `Stave.getYForNote` from a stored per-event stave. Needs `render.ts` to return the stave/line → y mapping per event |
| 6 | **Focus mode:** render only the selected range as a standalone piece (header with clef/key/time, ties and slurs crossing the edge drawn as partials) | M | Soundslice focus, OSMD `drawFromMeasureNumber` | `planPart` over a slice, plus a "carry-in" header. Helps small screens and loops |
| 7 | **Horizontal single-line layout** with a fixed or moving playhead (`score.layout: "wrap" \| "horizontal"`) | M | OSMD `renderSingleHorizontalStaffline`, alphaTab Horizontal, flowkey | `breakLines` returns one line; the stage scrolls on x. Virtualise drawing (only draw nearby measures) for long scores |
| 8 | **Count-in before start and before each loop pass** (1–2 bars) | S–M | Soundslice loop menu | The metronome already exists; this is a start-delay plus a click pattern. Setting `score.countInBars` |
| 9 | **Results on the score:** after a session, tint each measure box by accuracy (the `data-level` colours of the strip) | S | Piano Marvel-style measure summary | Same boxes as the selection bands; a toggle in Results |
| 10 | **Colour stems and beams like the heads** (`score.colorStems`) | S | OSMD `colorStemsLikeNoteheads` | Apply the mark class to the event group instead of the heads only when every head has the same mark |
| 11 | **Playback highlight of every sounding note** (not just the onset event) | S | Verovio `getElementsAtTime` | Mark events whose `[tick, tick + duration)` covers the playback time |
| 12 | Pinch / Ctrl+wheel zoom, debounced re-layout | S | Soundslice, OSMD `zoom` | `score.zoom` exists; add gesture input |
| 13 | Toggle chord symbols (with lead sheets), lyrics verse selector | S | Soundslice appearance menu | `score.showChords`, `score.lyricVerses` ("all" \| "1" …) |

Not adopted: page-format (A4) layout (not useful in the webview; PENDING if
printing is wanted) and dark mode (already handled through theme ink tokens).

## (c) Undrawn items: VexFlow 5 implementation notes

**Cross-cutting finding.** VexFlow places `Annotation` (BOTTOM: `y = lowest
notehead + (textLine+1)·10`) and `ChordSymbol` (TOP: `min(stave top-text line,
topY − 10, stem top)`) relative to *each note*. That is why lyrics and dynamics
currently sit on a ragged baseline. OSMD, MuseScore and Verovio all solve this
with a per-system **skyline/bottomline**: the highest and lowest ink per x
slice, then text rows placed on one baseline below/above it. We should add a
small `systemExtents` step in `render.ts`:

1. After `Formatter.format` and before drawing text, collect each note's
   `getBoundingBox()` and the beams, per staff, per system.
2. Compute `bottom = max(y)` and `top = min(y)` per staff per system.
   Coarse is fine; per-measure granularity is a cheap improvement later.
3. Draw lyrics, dynamics, hairpins and chord symbols on fixed rows derived
   from those, and feed the row heights back into the existing
   `staffRoom.above/below` computation (which today guesses
   `hasText * LYRIC_ROOM`).

To keep horizontal spacing (VexFlow widens tick contexts for modifier widths),
keep attaching an `Annotation`/`ChordSymbol`, but subclass it with a no-op
`draw()` and draw the text ourselves at the shared baseline. `x` comes from
`note.getModifierStartXY(Modifier.Position.BELOW, 0).x` (or `getAbsoluteX() +
glyphWidth/2`) minus half the text width.

| Item | VexFlow 5 support (verified in source) | How others behave | Guidance for `render.ts` / `layout.ts` |
| --- | --- | --- | --- |
| **Slurs** | `Curve(from, to, {cps, position, positionEnd, openingDirection, invert, xShift, yShift, thickness})`. `position: "nearHead" \| "nearTop"` picks note-head or stem-tip anchoring; `openingDirection: "up" \| "down" \| "auto"`. **Partial curves are supported:** `from` or `to` may be null, and the curve then uses `stave.getTieStartX()/getTieEndX()`, the same as our half ties (`curve.js` L91–106; tests `curve_tests.js`). Default `cps` `[{0,10},{0,10}]` | OSMD: placement from XML if given (`SlurPlacementFromXML`), else above when stems are mixed or down, below when all stems are up; height grows with length but flattens for long slurs (`SlurHeightFlattenLongSlursFactorByWidth` 0.24); raised to clear intermediate notes (`SlurFlattenToObstacle`, margin 2). Verovio caps slope (`slurMaxSlope` 60°). Dorico splits at a system break with each end about 1 space outside the staff | Model: `slurStart/slurStop` booleans only. **Add `number` and `placement`** (MusicXML `<slur number placement>`) or nested and overlapping slurs cannot be paired. PENDING model change; until then pair per (staff, voice) with a stack. Rules: (1) direction = XML placement, else multi-voice: voice rank 0 above, rank 1 below; else below when every stem in the span is up, otherwise above with `position/positionEnd: "nearTop"` when the end stems point up. (2) Height: `cps.y = clamp(0.12·spanPx, 8, 24)`, then raise it so the curve clears the highest (lowest) notehead/stem in the span: compute the gap against the chord line between the end points from the bounding boxes. (3) Skip a slur that coincides with a tie on the same two notes. (4) Across systems: draw a partial at the end of the first system and the start of the last. For a slur over 3+ systems, draw a stave-wide bezier ourselves (`ctx.bezierCurveTo`) on the middle systems. Effort M |
| **Hairpins** (wedges) | `StaveHairpin({firstNote, lastNote}, StaveHairpin.type.CRESC \| DECRESC)`, `.setPosition(Modifier.Position.BELOW/ABOVE)`, `renderOptions {height, yShift, leftShiftPx, rightShiftPx}`; `StaveHairpin.FormatByTicksAndDraw(ctx, formatter, notes, type, position, {leftShiftTicks, rightShiftTicks})` for tick offsets. Both notes are **required** (throws `NoNote`), and y comes from the *first* note's stave, so it cannot span systems by itself | OSMD aligns wedges and dynamics on one row per staff line; it splits at system ends (`GraphicalContinuousDynamicExpression` split parts), uses a reduced opening at the split (`WedgeMeasureEndOpeningLength` 0.75 vs 1.2), keeps margins from dynamic text (`WedgeHorizontalMargin` 0.6) and a minimum length (2.0). MuseScore issues show collapse at system ends when the split isn't handled | Wedges are in the model (`Direction.kind.type === "wedge"`, value crescendo/diminuendo/stop) but `planPart` drops them. Plan them as spans `{staff, startTick@measure, stopTick@measure, type}`. **Draw them ourselves** (two `ctx` lines; simpler than `StaveHairpin` and it handles splits). x from tick → x by interpolating between drawn event x positions in the measure (fall back to the measure box edges); y = the staff's dynamics row from `systemExtents`, so `p < f` sit on one line. At a system break: the first part ends at the stave end with the opening at about 60 % for a crescendo (diminuendo: starts full, ends at about 40 %); the continuation starts at the next system's note start. Trim 0.6 sp from adjacent dynamic text. Minimum length 2 sp. Effort S–M |
| **Cancellation naturals** | `stave.addKeySignature(newSpec, cancelSpec)` and `KeySignature.cancelKey(spec)`. VexFlow adds naturals only for accidentals that disappear (all of them if the accidental type changes) (`keysignature.js` `convertToCancelAccList`; tests use it). Courtesy key at the end of a system: `stave.setEndKeySignature(spec, cancelSpec)` | Traditional engraving cancels every removed accidental; many modern editions (Gould) cancel only when going to C major/A minor or when the type changes; MuseScore has a style toggle for this (general knowledge) | `layout.ts` knows `keyChanged` and the previous fifths. Pass `keySpec(prev.key.fifths)` as `cancelSpec` according to the setting `score.keyCancel: "traditional" \| "modern" \| "never"` (default `traditional`). Also add a **courtesy key/time/clef at the end of a system** when the next system opens with a change (`setEndKeySignature`, `setEndTimeSignature`, `addEndClef(name, "small")`), with `score.courtesySignatures` (default on). Effort S |
| **Mid-measure clef changes** | `ClefNote(type, "small", annotation)` (a `Note` with `ignoreTicks = true`), and `NoteSubGroup([ClefNote…])` attached as a LEFT modifier of the following note (`note.addModifier(new NoteSubGroup([clefNote]), 0)`), as in `notesubgroup_tests.js` "Basic - ClefNote, TimeSigNote and BarNote". The subgroup approach is safer with several voices, because it widens the note's modifier context instead of inserting a tick-less tickable into one voice | OSMD, MuseScore: a small clef before the first note at the change tick; a courtesy clef at the end of the previous system when the change falls on a barline | `planPart` uses `clefAt(part, mi, s, 0)` for the whole measure. Change it to (1) give each event the clef in force at its tick (`vfKey` and `StaveNote({clef})` must use it, or pitches draw on the wrong lines); (2) emit `clefChangeBefore: ClefSpec` on the first event at or after a change tick > 0 in the first voice of that staff; render it as a `NoteSubGroup([new ClefNote(name, "small", annotation)])`; (3) set `prevClef` to the **end-of-measure** clef so the next measure does not repeat it. Ghost-note gaps: attach to the next real note; if none, use the stave end clef (`addEndClef`). Effort S–M |
| **Lyrics, verse 2+** | Several `Annotation`s on one note stack downwards (`Annotation.format` advances `state.textLine`); test "Lyrics" in `annotation_tests.js` | OSMD: one row per verse (`VerticalBetweenLyricsDistance` 0.5), verse number left of the first syllable, hyphens between syllables spaced by `MinimumDistanceBetweenDashes`, extender lines (`LyricUnderscoreLineWidth`), lyrics allowed to overlap into the next measure (`LyricOverlapAllowedIntoNextMeasure`) and padding for long syllables. Verovio `lyricVerseCollapse` | Plan `lyrics: {verse, text, syllabic}[]`, not one string. Use the no-op `Annotation` subclass for width, one per verse, and draw verse rows at `bottom + verseIdx·rowHeight`. Hyphen: when `syllabic` is begin/middle, draw "-" centred in the gap to the next syllable in the same verse (repeat every about 10 sp for wide gaps; omit if the gap is less than the dash width). Extender: needs MusicXML `<extend>` in the model (PENDING); approximate with an underscore line from an end/single syllable over following tied or slurred notes that have no lyric. Setting `score.lyricVerses`. Effort M |
| **`newSystem` breaks** | n/a (our own `breakLines`) | OSMD `newSystemFromXML` default **false**; Verovio `breaks: smart` honours encoded breaks only when the result fits | `breakLines(..., honorHints)` already exists and is hard-coded `false`. Add `score.systemBreaks: "auto" \| "encoded" \| "smart"` (default `smart`): honour a hint when the forced line is ≥ 60 % full and the next line fits; otherwise ignore it. Effort S |
| **Grace notes markable** | `GraceNote` extends `StaveNote`, so `setAttribute("id", …)` and per-head ids work the same way | — | In `buildMeasure`, give graces `ev-${e.id}` and the `nh-` ids like normal notes, and add them to `drawnNotes`. The follower does not require graces, so show them with a neutral "optional" style (no red) unless played. Effort S |
| **Cursor overrides "wrong"** | — | OSMD cursor is a separate translucent element, so it never recolours heads | See (b) #1 |

## (d) Chord symbols (lead-sheet work)

**VexFlow 5 `ChordSymbol`** (verified): `new ChordSymbol().addText("C")
.addGlyphOrText("b")` (maps `b`/`#` to SMuFL `csymAccidentalFlat/Sharp`) and
`.addTextSuperscript("7")`. Further methods: `addGlyphSuperscript("majorSeventh")`
(△), `addGlyph("minor" | "diminished" | "halfDiminished" | "augmented")`,
`addTextSubscript(...)`, and `addGlyph("/")` (`csymDiagonalArrangementSlash`)
for a slash bass. Glyph map keys: `dim`, `halfDiminished`, `+`,
`majorSeventh`, `minor`/`-`, `leftBracket`/`rightBracket`, `/`/`over`, `#`,
`b`. `setVertical("top")`, `setHorizontal("left" | "center" | "right" |
"centerStem")`, `setReportWidth(true)`: the default is to **reserve horizontal
space**, so adjacent symbols do not overlap. `ChordSymbol.format` stacks
superscript and subscript blocks; when a subscript follows a superscript, the
two are stacked vertically.

**Limits:** y is per note (ragged, like `Annotation`), and a symbol must be
attached to a note. A harmony that falls between note onsets (common in lead
sheets: a chord change under a held note) has no anchor.

| Topic | How others do it | Guidance |
| --- | --- | --- |
| Vertical placement | OSMD: `ChordSymbolYAlignment: true`, scope `"staffline"`: every symbol in a system sits on one baseline above the skyline, at least `ChordSymbolMinimumBaselineAboveStaff` 1.5 sp. MuseScore: one baseline per system, with a "maximum shift above" before an outlier gets its own height (general knowledge). iReal Pro: chords are the only content, in a fixed grid | One row per system above `top` from `systemExtents`, minimum 1.5 sp above the top line; above volta brackets. Setting `score.chordAlign: "system" \| "measure"` |
| Horizontal anchor | OSMD: left-aligned at the note x with a small negative offset (`ChordSymbolRelativeXOffset` −1); a whole-measure rest shifts it to the measure start; `ChordOverlapAllowedIntoNextMeasure` 0 | Left-align the root's left edge with the notehead's left edge. For off-note harmonies, add an invisible **harmony voice** of `GhostNote`s split at harmony ticks and joined in the same `Formatter`, so a tick context exists at every chord change; attach the symbol to the ghost note (or draw at its x) |
| Collisions | `reportWidth` widens spacing; OSMD `ChordSymbolXSpacing` 1.0; long symbols push notes apart rather than overlap | Keep `reportWidth` on. If two symbols still overlap (dense changes), shrink the font to 85 % before pushing |
| Typography | abcjs `jazzchords`: root full size, quality and extensions smaller and raised, bass after a slash. iReal/Real Book style: "−" for minor, "△" for maj7, "ø", "°", altered tensions in parentheses or stacked. Classical: "m", "maj7", "dim" | Setting `score.chordStyle: "jazz" \| "text"` (default `jazz`). Jazz: root text, accidentals as csym glyphs (`♭♯` look right in Bravura text, not the UI font's ♭/♯), quality glyph, extensions as superscript, `/bass` normal size. Font: a serif text face (VexFlow's default text font) at about 1.6–2.0 sp; OSMD uses `ChordSymbolTextHeight` 2.0 |
| Extras | abcjs `chordGrid` (bar grid of chords above or instead of the music); `germanAlphabet`; capo/transpose display | A chord-grid view is a natural lead-sheet mode: PENDING in lead-sheets. `visualTranspose`-style display transpose fits our existing transpose model |

## (e) Should we reconsider VexFlow-from-model vs OSMD (D-023)?

Every undrawn item above needs work that OSMD already contains. Slurs avoid
obstacles, wedges split across systems, lyric rows have dashes and extenders,
chord symbols align, and encoded breaks are honoured. The common gap is the
system-level skyline pass. VexFlow does not have one, and OSMD is largely that
pass on top of VexFlow.

On the other side, the reasons recorded in D-023 still hold:

- Stable `ScoreEvent`/`ScoreNote` ids for the cursor and marks.
- Scores from non-MusicXML importers (MIDI, OMR, transcription).
- Focus mode and slices drawn from our own model.

OSMD's cursor walks its own iterator, so mapping it to our ids would need a
MusicXML element-index bridge. OSMD layout is also known to be slow on large
scores, which is unverified for our sizes.

**Recommendation: keep D-023, and add one shared component: a
`systemExtents` (skyline-lite) step in `render.ts`.** Slurs, hairpins,
lyrics, dynamics and chord symbols all use it. That is about M effort, after
which each item is S–M.

Revisit D-023 if, after slurs, lyrics and chord symbols are done, a sample of
about 20 real-world MusicXML files (for example OSMD's `test/data` set and
the MusicXML test suite) still shows frequent collisions. In that case,
prototype OSMD behind `score.renderer: "vexflow" | "osmd"` with an id bridge.
Building both now would roughly triple the work, so this is recorded as
**PENDING**, not built.

A visual regression page that renders those files side by side is worth
building either way.

## Settings to register (when implemented)

`score.scrollMode`, `score.scrollAnchor`, `score.cursorStyle` (+ `"measure"`),
`score.countInBars`, `score.colorStems`, `score.layout`,
`score.systemBreaks`, `score.keyCancel`, `score.courtesySignatures`,
`score.lyricVerses`, `score.showChords`, `score.chordStyle`,
`score.chordAlign`, plus the engraving constants this introduces (slur height
clamp, wedge opening, lyric row height, chord baseline minimum). All go in the
registry and in `SETTINGS_INDEX.md`, even if hidden.

## Sources

- VexFlow 5.0.0 source and tests in `node_modules/vexflow/build/esm/{src,tests}`: `curve.js`, `stavehairpin.js`, `keysignature.js`, `clefnote.js`, `notesubgroup.js`, `annotation.js`, `chordsymbol.js`, `stave.js`
- OSMD [OSMDOptions.ts](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/blob/develop/src/OpenSheetMusicDisplay/OSMDOptions.ts), [EngravingRules.ts](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/blob/develop/src/MusicalScore/Graphical/EngravingRules.ts), [Exploring the demo](https://github.com/opensheetmusicdisplay/opensheetmusicdisplay/wiki/Exploring-the-Demo)
- [Verovio options](https://book.verovio.org/toolkit-reference/toolkit-options.html), [Verovio MIDI highlighting](https://book.verovio.org/interactive-notation/playing-midi.html)
- [abcjs render options](https://docs.abcjs.net/visual/render-abc-options.html)
- [alphaTab settings](https://alphatab.net/docs/reference/settings), [ScrollMode](https://alphatab.net/docs/reference/types/scrollmode), [LayoutMode](https://alphatab.net/docs/reference/types/layoutmode/)
- Soundslice: [features](https://www.soundslice.com/features), [loop button](https://soundslice.com/blog/104/introducing-the-loop-button), [loop menu/count-in](https://www.soundslice.com/blog/269/new-loop-menu-and-improved-count-in), [focus mode](https://www.soundslice.com/blog/211/introducing-focus-mode/), [touch](https://www.soundslice.com/blog/22/better-touch-device-support), [player redesign](https://soundslice.com/blog/224/introducing-our-player-redesign)
- MuseScore forum on slurs and hairpins at system breaks: [279340](https://musescore.org/node/279340), [279063](https://musescore.org/node/279063); [Dorico slurs over system breaks](https://steinberg.help/dorico/v1/en/dorico/topics/notation_reference/notation_reference_slurs_system_frame_breaks_c.html)
- [PianoBooster](https://github.com/pianobooster/PianoBooster)
