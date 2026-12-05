# Score library: completion handoff (2026-12-03)

The feature checkpoint passed its automated checks and native smoke test. This
file retains the renderer gaps and reproduction notes for follow-up work.

## State

| Area | Status |
| --- | --- |
| `crates/voiceloop-score` (model, MusicXML/.mxl, repeats, follower, evaluation, library) | Built. 46 tests pass, including a synthesized voice through the real pitch tracker. |
| Engine `score_follow.rs` + 16 Tauri commands (`library_*`, `score_*`) | Built. Engine tests pass (272). `cargo build -p voiceloop` OK. |
| Real scores (`music/preinstalled/scores/`, 23 files; validated public-domain and redistributable per `music/preinstalled/README.md` (local only), but git-ignored as a precaution) | All import. `follow_sim` with ~13% injected errors follows 22/23 in one pass. "Makin' Whoopee" still makes one false restart (AABA repeat). |
| Frontend `src/score/*` (library, practice view, renderer, piano keyboard, simulator) | Built. 372 vitest tests pass, typecheck OK. Headless-Chrome screenshots checked. |
| Native smoke test | Passed: import/open → microphone follow → results → restart → library/history persistence. The microphone heard an audible synthesized phrase, not a human performance. |
| Docs | README, INTERFACE, DECISIONS D-022..024, SETTINGS_INDEX rows, RENDER_INSPIRATION. |

## Next steps for whoever continues

1. Validate with a human voice/instrument and MIDI keyboard.
2. Renderer gaps: see the "Renderer status" section below and `RENDER_INSPIRATION.md` (slurs, hairpins, mid-measure clefs, system breaks, verses 2+).
3. Lead sheets / acquisition: `docs/projects/lead-sheets/README.md` and
   `docs/projects/music-acquisition/README.md`. Harmony is still counted as
   unsupported `chordSymbol`. The research manifest is `music/voiceloop_musicxml_links.csv`.

## Tools

- `cargo run -p voiceloop-score --example score_json -- file.musicxml [--expected]`: canonical JSON or the expected sequence.
- `cargo run --release -p voiceloop-score --example follow_sim -- files…`: robustness simulation (`SIM_DEBUG=1` prints jumps).

## Known limits

Monophonic mic only (chords need MIDI). Timing is relative to the player's own
tempo. D.C./D.S./coda not followed. The piano keyboard shows sounding pitch.
Pocket FFI commands are not wired. No human-performance or MIDI-hardware validation yet.

## Renderer status (handoff)

VexFlow 5 renderer in `src/score/` (`ScoreView.tsx`, `layout.ts` = pure plan, `render.ts` = drawing,
`scoreView.css`, `layout.test.ts`). Checked visually in headless Chrome on the melody, piano and repeats
fixtures plus two real scores (a jazz lead sheet and a two-page piano rag).

**Fixed after the first visual check:**
- Grand staff: there is now one brace and a single-line connector at each system start, with 16px reserved left of the staves.
- Grace notes are small and slashed, attached before their chord through a GraceNoteGroup.
- Note marks colour only the note-head glyph. Lyrics, dynamics and grace notes nested in the head group keep the normal ink colour.
- Only `measureRest` events get the centred whole rest. The piano pickup now shows a quarter rest.
- Volta brackets are drawn above the top staff across the ending's measures, with begin and end hooks and the label. They break correctly across lines.
- A piece that fits on one line stretches up to 2.2× its natural width, so it fills the row. On multi-line pieces the last line is still capped at 1.3×.
- New: slurs (`planSlurs`, drawn as VexFlow `Curve`, split into halves across line breaks) and hairpins (`planHairpins` from wedge directions, `StaveHairpin` below the staff). Both are hidden together with dynamics.

**Still broken or not drawn:**
- A volta label can overlap the system's measure number (e.g. the rag at m20).
- Slur placement is basic. The curve sits above the notes for stem-up and below for stem-down, with no collision avoidance. Cross-voice and cross-staff slurs are not checked.
- Hairpins are not checked on a real score, because no fixture has wedges.
- Dense piano writing sometimes has beams or stems crossing between voices. Spacing is VexFlow's default.
- Not drawn: segno/coda/D.S. glyphs (D.C. shows only as text), pedal marks, ottava lines, fermatas, tremolos, arpeggios, multi-measure rests, chord symbols, lyric verses beyond 1, cross-staff beams.
- System-break hints are ignored (`breakLines(..., honorHints=false)`). A setting `score.honorSystemBreaks` is suggested.

**Screenshot harness recipe (deleted; recreate locally, don't commit):**
1. Create `score-harness.html` at the repo root: `<div id="root"></div><script type="module" src="/src/score/_harness.tsx"></script>` (plus the app's CSS variables for theme colours).
2. Create `src/score/_harness.tsx`. It should read `?s=<fixture>` and `?theme=light|dark`, import the fixture JSON, and mark the first 6 note events (index 2 wrong, 4 missed, the rest correct). Then render `<ScoreView score partId={parts[0].id} cursorEventIds={[7th note id]} noteMarks selection={{first:1,last:2}} colorCorrect />`.
3. Run `npx vite --port 1420`, then:
   `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --hide-scrollbars --window-size=1100,1400 --virtual-time-budget=6000 --screenshot=/path/x.png "http://localhost:1420/score-harness.html?s=piano"`
4. Keep real copyrighted scores out of the tree. Put them in a git-ignored folder, or delete them afterwards. Stop vite with `lsof -ti:1420 | xargs kill`.

## Status 2026-12-05

- All checks pass: engine tests 270, typecheck, vitest 374, `cargo build -p voiceloop`.
- Native app builds and opens. The import → follow → results → restart flow has **not** been checked yet.
- The temporary harness and `_tmp_*` real-score fixtures are deleted.
- Codex was editing `score_follow.rs` concurrently, so nothing is committed. The next session should check `git diff` first.
- `npm run app:dev` needs `export PATH="$HOME/.cargo/bin:$PATH"` in non-login shells.
