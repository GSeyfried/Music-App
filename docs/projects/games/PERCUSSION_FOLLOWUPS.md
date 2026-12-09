# Percussion follow-up scaffolding

Status: **typed seams added 2026-12-08; product flows below remain PENDING.**

The small build-out deliberately reuses the existing beat engine, audio
scheduler, drum adapters, VexFlow loader, Library catalog and Beat Lab grader.
`src/games/percussionContracts.ts` now provides dependency-light contracts so
later work does not need to invent incompatible shapes:

- `PercussionScorePart` / `PercussionScoreEvent`: a versioned, unpitched
  part with meter, tempo, kit identity and stable instrument ids.
- `EditableGrooveDocument`: the same part plus bars/revision for a future
  Song Builder editor rather than a second sequencer.
- `SampleKitDefinition`: Library-owned resource ids per drum voice; never raw
  filesystem paths or audio over the Tauri bridge.
- `estimateLatency`: robust median offset and jitter/confidence from explicit
  calibration taps. Its sample count and confidence threshold are arguments,
  so no hidden product defaults were introduced.
- `percussionPartFromPattern`: adapter from today's `RhythmPattern` to the
  future unpitched score seam.

## Next implementation slices

1. **Canonical mixed score (PENDING):** extend mirrored Rust and TypeScript
   score domain types with unpitched instrument/display-step semantics, then
   adapt `PercussionScorePart`. Render melody/harmony and percussion staves
   from one tempo map. MusicXML unpitched import/export belongs here.
2. **Calibration flow (PENDING):** schedule known clicks, collect at least the
   registry-defined sample count per input mode, call `estimateLatency`, show
   measured jitter, and ask before replacing the manual offset. Bluetooth
   output and microphone input delay may need separate values.
3. **Groove editor (PENDING):** add a percussion lane to Song Builder backed by
   `EditableGrooveDocument`. Reuse Beat Lab patterns as insertable templates,
   Library search for discovery, and the shared notation renderer for preview.
4. **Sample kits (PENDING):** have the sound/library project own resource
   acquisition and licensing. Beat Practice should select a kit id and keep
   synthesized drums as the offline-safe fallback.
5. **Hardware/accessibility (PENDING):** tune onset thresholds and latency on
   acoustic drums and MIDI hardware; complete screen-reader, keyboard-only and
   high-contrast timing passes.

The temporary contracts intentionally remain under `src/games` until the
canonical score/editor owners consume them. At that point move shared domain
types to a neutral `src/rhythm` module in one refactor; do not duplicate them.
