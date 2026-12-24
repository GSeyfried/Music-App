# Study

Study joins the global tab stack. Open Mandalas, select a key and scale, or search with ⌘K / Ctrl K. Try Gm9, B flat major, Perfect fourth, Dorian or ii V I. Theory Library opens existing wiki articles. My Analyses reads the first arrangement of a selected Library score and labels symbol-based and inferred chords separately.

## Play and build

- **Build chord** toggles pitches on the wheel or absolute notes on the keyboard. Clear removes the selection. Add chord appends the selection as one simultaneous step.
- **Play live** lets clicks overlap for the chosen note length. MIDI is observed without echoing it. Capture MIDI keeps the current voicing when you release the keys.
- **Write in order** appends each click, including repeated pitches. Select a duration or choose Other and enter quarter-note beats as a decimal or fraction. Press Enter to apply. Rest advances time. Pick an existing step to recall its pitches, then Replace or Retime it. Clear phrase leaves the current selection intact.
- Play phrase and both send actions use the step list when present and otherwise the selection. Match project copies the current transport tempo. Send to Produce adds a sampled piano audio lane at frame zero. Produce + new loop sends that region to a new Play track too. If the looper refuses the transfer, the Produce lane remains. The clip duration includes rests and is limited to two minutes and 4,096 notes.
- Save to collection preserves the editable steps, key, display settings, tags and notes. A rendered region is independent of later edits. Copy link encodes the scene in a URL fragment on this app origin. It excludes personal annotations.

## Architecture audit

- The existing NavStore holds each page and scene. The Study hub uses the app settings store for resume, recent scenes and saved snapshots. No Library data is rewritten. Songs use library_list, library_get, library_score and the same songChords analysis as Practice.
- src/study/music.ts uses the Library chord catalog, Practice scale table and music/spelling. It matches exact pitch-class sets, including competing roots, and keeps MIDI octaves for inversions and voice leading. Learn's weighted passage analysis stays separate. The inspector uses the wiki's scaleChords and Practice links. Chords open their inversion set. Other concepts open their Theory topic.
- The SVG wheel and DigitalKeyboard share a selection. The heldNotes event drain feeds a per-channel sustain tracker local to the explorer. The existing preview and SongOutput players handle auditions.
- The arrangement_study command passes note events and seconds only. ProjectGlue renders with a private preview player at the project rate and validates the new arrangement before installing it. The existing region-to-looper path handles Play. No realtime callback changes.

## Reference check

Compared the requested [mandala reference](https://briancallimusic.com/en/apps/mandalas), [Digital Piano's circle](https://digitalpiano.app/circle-of-fifths/) and [muted.io](https://muted.io/app/) for pitch navigation, chord audition and connected theory tools. The comparison was limited to available public descriptions. No reference code was used.

| Concern | Source | Outcome |
| --- | --- | --- |
| Pedal persistence and overlapping channels | [MIDIVisualizer issues](https://github.com/kosua20/MIDIVisualizer/issues) | Separate key counts and pedal latches, tested with a second port and disconnect |
| Labels disappear or compete with geometry | Same tracker | Switchable names, interval, distance and degree layers. PENDING visual device checks |
| Audition availability | Digital Piano and MIDIVisualizer | Existing engine preview and web fallback. Native transfer needs the sample bank |

## Verification and open work

Tests cover pitch matching, inversions, spelling, geometry, sustain, scene restoration, navigation, ordered clicks, custom duration, transfer into simulated Produce and actual offline rendering at a non-default sample rate. PENDING physical MIDI, actual looper and speaker playback, visual checks on phones, full reference audit and frame-rate profiling. Mobile panels currently stack below the wheel. Dedicated geometry scoring, editing MIDI regions inside Produce, exhaustive analysis-source aggregation and cross-device links remain PENDING.
