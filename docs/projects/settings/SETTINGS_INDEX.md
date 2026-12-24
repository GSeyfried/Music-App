# Settings index

The source of truth for every setting. See [README.md](README.md) for the rules.

Status values: **exists** or **wired** (in the current tree), **proposed** (not built).
A bare exists/wired row must have a registry entry (`src/settings/registry.ts`; the code
graph checks this). Rows owned elsewhere say where: **(engine)** for Rust config and
constants, **(project)** for transport and metronome state saved with a project,
**(track)** for per-track loop state, **(Pocket)** for the iOS app's own settings.
Ids that look alike but are different settings are listed, with the reason, under
[Similar names, different settings](#similar-names-different-settings).
Descriptions are user-facing drafts.

Scopes: app / project / track / session.

## Tool modes, track templates, and presets (proposed; see [track-system](../track-system/README.md))

These ids reserve product behavior; they are not present in the registry yet.
Mode controls disclosure and workflow policy. It must not discard hidden track
overrides. Templates create editable track configurations, while presets copy
values and profiles hold learned/calibrated data.

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `score.displayMode` | View | Sheet shows notation with a frozen piano guide while the score scrolls. Piano hides notation and uses the full area for the keyboard. Falling notes drops bars (length = duration) onto the keyboard. | Sheet | app | Play along toolbar and practice view | exists |
| `tools.defaultMode` | Default tool mode | Mode first selected for a tool that supports it. Each tool remembers its own project mode; this preference does not switch the entire app at once. | Supportive | app | Preferences › Tools; new tool/workspace setup | proposed |
| `looper.experienceMode` | Looper mode | Supportive recommends reversible setup/cleanup, Hardware follows a controller-style state machine, and Advanced exposes the complete track configuration. Changing mode does not erase hidden values. | Supportive | project | PLAY header; Add Track; Track Details | proposed |
| `looper.supportivePreset` | Supportive setup | Starting behavior for a new Audio Looper, such as Vocal Loop, Beatbox, Acoustic Instrument, Ambient Texture, or Free Idea. The chosen preset copies inspectable values into the track. | Vocal Loop | track | Add Track template; compact track preset chip; Details › Overview | proposed |
| `looper.hardwareProfile` | Hardware controls | Press/hold/double-press transitions and controller feedback. Factory choices are Single switch, Two switch, and Multitrack tabletop; custom mappings are profiles. | Single switch | project | PLAY hardware surface; MIDI mapping editor | proposed |
| `tracks.defaultTemplate` | New track type | Template selected initially when Add Track opens; it can still be changed in the picker. | Audio Looper | app | Add Track picker | proposed |
| `presets.applyBehavior` | Applying presets | Show a value diff before a preset replaces meaningful track overrides, or apply immediately. Destructive data replacement is never allowed. | Show changes | app | Every preset menu | proposed |
| `help.detailLevel` | Help detail | Supportive explanations emphasize purpose and audible result; Technical also shows processing, timing, CPU/latency and value provenance. | Follow tool mode | app | Tooltips, info sheets and Settings help | proposed |

## Pocket keyboard and voice song building (see [mobile products](../ios/PRODUCT_APPS.md))

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `keyboard.octave` | Keyboard octave | Lowest C of the one-octave digital piano. Octave changes affect new touch notes, not recorded notes. | C4–B4 | project | Pocket one-octave keyboard; octave down/up | wired |
| `keyboard.noteLabels` | Piano note labels | Show note names on the digital piano. Accessibility names remain available when visual labels are hidden. Pocket iOS only (its own UserDefaults); hidden on desktop. Kept separate from `keyboard.keyLabels`: a different app with a one-octave keyboard where a bool is enough. | on | app | Pocket one-octave keyboard | wired (Pocket) |
| `pocket.songBpm` | Pocket song tempo | Established beat grid used to place Pocket notes and hits. | 100 BPM | project | Pocket tempo field | wired |
| `pocket.quantizeSubdivision` | Pocket beat grid | Nearest rhythmic division used by Pocket timing correction. | Eighth notes | project | Pocket beat-grid picker | wired |
| `pocket.quantizeStrength` | Pocket tightness | Blend note times toward the beat grid without replacing their original performance times. | 65% | project | Pocket Tightness control and adjusted preview | wired |
| `keyboard.scaleHighlight` | Highlight allowed notes | Mark notes allowed by the selected key/scale or custom note set. | on | app | Voice Melody and practice keyboards | proposed |
| `keyboard.touchVelocity` | Touch key loudness | Fixed plays every touch at one velocity; Position uses where the key is touched when the platform can report it reliably. | Fixed, 0.8 | app | Digital piano | proposed |
| `voiceMelody.tuneAmount` | Tune | How strongly interpreted instrument pitch moves toward the selected chromatic/key/custom note. Raw measured pitch remains unchanged. If continuous pitch bend is unavailable, expose this as Note lock instead. | 100% (Locked) | track | Voice Melody primary screen | proposed |
| `voiceMelody.noteSetMode` | Allowed notes | Use every chromatic note, a key/scale, or a custom set selected on the keyboard. | Key/scale | track | Voice Melody key chip and keyboard | proposed |
| `voiceMelody.noteChangeHoldMs` | Note-change steadiness | How long a new target must remain confident before the interpreted instrument changes note. Lower is more responsive; higher resists vibrato/noise. | 80 ms | track | Voice Melody Advanced | proposed |
| `voiceMelody.keepRawAudio` | Keep my voice recording | Save the microphone performance beside the interpreted notes. Raw pitch observations are always retained for nondestructive correction. | on | track | Voice Melody recording options | proposed |
| `voicePercussion.tightness` | Beat tightness | Blend recorded trigger times toward the selected grid while preserving original timing for undo/readjustment. | 50% | track | Voice Percussion primary screen | proposed |
| `pocket.resumeLastActivity` | Resume where I left off | Put the most recent unfinished song or practice activity at the top of the Pocket home screen. | on | app | Pocket home | proposed |

### Song Builder (wired: VoiceLoop Pocket SwiftUI app; see [song-builder](../song-builder/README.md))

Pocket's registry is `apps/pocket-ios/Sources/SongBuilder/PocketSettings.swift` (same ids as below; stored in UserDefaults). `pocket.songBpm`, `pocket.quantizeSubdivision` and `pocket.quantizeStrength` above are the values a **new** song starts with; each song stores its own tempo, grid and Tightness. Drum kits, melody voices and FX presets are tables in the engine, `crates/voiceloop-engine/src/song.rs` (`DRUM_KITS`, `MELODY_VOICES`, `FX_PRESETS` → `fx_preset`, built from the desktop effect blocks); starter beats are `StarterBeat.all` in `SongModel.swift`. The `scope` column below is where the value lives in Pocket.

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `songBuilder.loopBars` | Loop length (bars) | Length of a new song's loop. Growing repeats existing material; shrinking drops what falls outside (Undo restores). | 2 | project | Song Builder Bars picker (per song) | wired |
| `songBuilder.beatsPerBar` | Beats per bar | Meter of new songs. Starter beats are 4/4 and are trimmed in shorter bars. | 4 | project | — (new songs) | wired |
| `songBuilder.countInBars` | Count-in | Bars of click before recording starts from a stopped song. | 1 | app | Record from stopped | wired |
| `songBuilder.clickMode` | Click | Always / While recording / Off. The count-in always clicks. | Always | app | Click checkbox (Always/Off) | wired |
| `songBuilder.clickVolume` | Click volume | Loudness of the click and count-in. | 0.45 | app | — | wired |
| `songBuilder.masterVolume` | Song volume | Overall Song Builder output level. | 1.0 (was 0.85; too quiet on the iPhone speaker, 2026-11-19) | app | — | wired |
| `songBuilder.loudnessDb` | Loudness boost | Make-up gain into the master soft limiter: louder on small speakers, at the cost of squashing peaks. Engine `SongSpec.loudnessDb`, 0–12 dB. | 6 dB | app | — (internal) | wired |
| `audio.ios.sessionMode` | iOS audio mode | `default`: iOS mic gain on and full speaker level. `measurement`: flat signal, no auto gain, but the built-in mic and speaker are much quieter. Engine `AudioConfig.sessionMode`. | Pocket: default · desktop/engine: measurement | app | — (internal) | wired (Pocket) |
| `songBuilder.defaultKit` | Default drum kit | Kit a new drum part starts with (Studio, 808, Lo-fi). | Studio | app | Add part | wired |
| `songBuilder.padVelocity` | Pad strength | Velocity of touch-pad hits. | 0.85 | app | Drum pads | wired |
| `songBuilder.melodyNoteBeats` | Piano note length | Length in beats of a note recorded from the touch piano. | 0.5 | app | Melody part piano | wired |
| `songBuilder.touchLatencyMs` | Touch timing offset | Extra milliseconds to move recorded taps earlier, beyond the output latency the engine already removes. | 0 ms | app | Pads, piano | wired |
| `songBuilder.earlyHitBeats` | Early-hit window | Hits this many beats before the first downbeat (during the count-in) still count as the downbeat. | 0.5 beat | app | — (internal) | wired |
| `songBuilder.undoDepth` | Undo steps | How many Song Builder edits Undo can step back through. | 50 | app | Undo/Redo | wired |
| `songBuilder.voiceDrums.listen` | Voice drums | Listen to the mic while a drum part is selected and turn mouth sounds into hits. Opens the mic with reason `songBuilder`. | on | app | "Use voice" checkbox | wired |
| `songBuilder.voiceDrums.monitor` | Hear voice hits | Play the drum sound as soon as a mouth sound is recognised (a few tens of ms late). | on | app | — | wired |
| `songBuilder.voiceDrums.classifier` | Sound recognition | Auto (trained once every sound has enough examples, else rules), Rules, or Trained. | Auto | app | Recognition line under the pads | wired |
| `songBuilder.voiceDrums.minLevelDb` | Voice hit level | Quietest attack (dBFS) that counts as a hit. | Derived: = `songBuilder.micSensitivity` gate (−55 dB at the default) | app | — | wired |
| `songBuilder.voiceDrums.minRiseDb` | Voice hit sharpness | How suddenly (dB) a sound must jump to count. Keep at or below `onsetRiseDb`. | 5 dB (was 10, stricter than the engine's onset detector) | app | — | wired |
| `songBuilder.micSensitivity` | Mic sensitivity | One slider for how loud a sound must be to count, with a live input meter. Sets the voice-drum gate, the engine onset floor (gate − 3 dB) and the Voice → piano gate (gate + 5 dB). Gate = −25 − 40 × sensitivity dBFS. | 0.75 (gate −55 dB) | app | Drum dock, piano dock, settings sheet | wired |
| `songBuilder.voiceRecord.mute` | While recording from the mic | `all`: every part goes silent while the mic records (no bleed on the phone speaker); `others`: all but the part recording; `none`: keep playing (headphones). The click and count-in keep playing. Touch pads and keys never mute anything. | all | app | Settings sheet | wired |
| `analysis.hits.attackSeconds` | Hit attack window | Length of the burst measured on its own (`HitTimbre.attackHz`, the burst's RMS frequency): tells a lip "Ba" from a tongue "Da" before the shared vowel. | 0.008 s | app | — (internal) | wired (engine) |
| `songBuilder.voiceDrums.attackWeight` | Ba/Da attack weight | Trained recognition weighs the attack-pitch dimension this much more than the others. `VoiceDrums.attackWeight`. | 2.0 | app | — (internal) | wired |
| `songBuilder.voiceDrums.minSpread` | Trained-sound spread floor | Smallest per-dimension spread assumed for a trained sound, so five near-identical examples don't make it unmatchable. `VoiceDrums.minSpread`. | 0.06 | app | — (internal) | wired |
| `songBuilder.melodyVoices` | Melody voices | Engine `MELODY_VOICES`: Piano (two detuned strings, stretched harmonics that decay faster the higher they are, hammer noise, velocity-dependent tone), Electric piano (FM tine), Soft synth, Bass. | — | app | Sound picker | wired |
| `songBuilder.fxPresets` | FX presets | Engine `FX_PRESETS`: Clean, Room, Big hall, Echo, Punch, Lo-fi, Radio, Warm, Bright, Chorus, Phaser, Wah sweep, Tremolo, Space. | — | app | FX sheet | wired |
| `songBuilder.voice.monitorOnSpeaker` | Hear voice sounds on the speaker | Play recognised voice drums and sung notes live through the phone speaker (or AirPlay, car, HDMI). Off: they play live only on headphones, because the speaker leaks into the mic and retriggers. They still record and play back in the song. Route from the engine's `audioSessionInfo` output port. | off | app | Settings sheet | wired |
| `songBuilder.voiceRecord.clickOnSpeaker` | Click while the mic records (speaker) | Keep the click while the mic records through the speaker. Off: the click drops after the count-in so it isn't recorded as hits. | off | app | Settings sheet | wired |
| `songBuilder.fxPerPart` | FX per part | Presets stacked on one part, run in order (engine `MAX_FX_PER_PART`, part `fx` joined with `+`). | 3 | app | — (internal) | wired |
| `songBuilder.voicePiano.minClarity` | Voice → piano: pitch confidence | Pitch frames less periodic than this are ignored (no stale notes on breath or consonants). | 0.75 | app | — (internal) | wired |
| `songBuilder.voicePiano.startFrames` | Voice → piano: note start | Pitch frames (≈ 10 ms each) a key must hold before it sounds. | 2 | app | — (internal) | wired |
| `songBuilder.voicePiano.releaseFrames` | Voice → piano: note end | Quiet or unpitched frames before the note is released. | 4 (≈ 40 ms) | app | — (internal) | wired |
| `songBuilder.voicePiano.hysteresisSemitones` | Voice → piano: stickiness | The sounding key is kept until another enabled key is nearer by more than this, so notes don't flicker at the boundary. | 0.15 (15 cents) | app | — (internal) | wired |
| `songBuilder.voicePiano.tieBreak` | Between two keys | When a sung pitch is exactly halfway between two enabled keys: `down` (lower) or `up` (higher). Otherwise the nearest enabled key always wins. | down | app | Settings sheet | wired |
| `songBuilder.voicePiano.minNoteSeconds` | Voice → piano: shortest note | Sung notes shorter than this are not recorded. | 0.08 s | app | — (internal) | wired |
| `songBuilder.voicePiano.maxTranspose` | Voice → piano: octave range | Furthest the part's Octave −/+ can shift the sung note (semitones, in steps of 12). Each part stores its own shift (`Part.transpose`). | 24 (±2 octaves) | app | iOS voice → piano dock › Octave −/+ | wired (iOS) |
| `songBuilder.voicePiano.keyPresets` | Voice → piano: quick key sets | Table of one-tap key sets in Edit keys mode: All, C major, A minor pentatonic (`PocketSettings.voicePianoKeyPresets`). | All · C major · A minor pent. | app | iOS voice → piano dock › Edit keys | wired (iOS; table, not user-editable) |
| `songBuilder.micMeter.floorDb` | Mic meter range | Left edge (dBFS) of the live input meter under Mic sensitivity; the right edge is 0 dBFS. The white mark is the gate (`micSensitivity`). | -70 dB | app | — (internal; iOS mic sensitivity meter in voice docks and Song settings) | wired (iOS) |
| `songBuilder.voiceDrums.onsetRiseDb` | Onset sensitivity | Engine onset detector's required rise (`analysis.onsets.riseDb`), sent while listening. Lower hears softer and faster patterns. | 6 dB (engine default 9) | app | — (internal) | wired |
| `songBuilder.voiceDrums.onsetFloorDb` | Onset floor | Derived: the sensitivity gate − 3 dB, sent as `analysis.onsets.floorDb`. | −58 dB at the default sensitivity | app | — (internal) | wired |
| `songBuilder.voiceDrums.minVelocity` | Softest voice hit | Quietest voice hit still plays at this velocity, so soft beatboxing isn't faint. | 0.65 (was 0.35) | app | — (internal) | wired |
| `songBuilder.voiceDrums.latencyMs` | Mic timing offset | Extra milliseconds to move recorded voice hits earlier, beyond the input + output latency the engine already removes (`song_locate`). | 0 ms | app | — | wired |
| `songBuilder.voiceDrums.trainingHits` | Training examples | Examples per sound asked for when training, and needed before Auto uses them. | 5 | app | Train my sounds | wired |
| `songBuilder.voiceDrums.kickMinLow` | Kick: low share | Rules: at least this share of energy below 250 Hz is a kick. | 0.3 (was 0.5) | app | — (internal) | wired |
| `songBuilder.voiceDrums.kickMaxCentroidHz` | Kick: brightness limit | Rules: darker than this centroid is a kick. | 900 Hz (was 450; voiced "bah" went to snare) | app | — (internal) | wired |
| `songBuilder.voiceDrums.kickMaxZcr` | Kick: voiced limit | Rules: a voiced attack (zero-crossing rate below this, per sample) with little hiss is a kick ("bah", "boots"). Checked after hi-hat. | 0.06 | app | — (internal) | wired |
| `songBuilder.voiceDrums.kickMaxHigh` | Kick: hiss limit | Rules: the voiced-kick test also needs less than this share of energy above 3 kHz. | 0.15 | app | — (internal) | wired |
| `songBuilder.voiceDrums.hatMinHigh` | Hi-hat: high share | Rules: at least this share of energy above 3 kHz is a hi-hat. | 0.45 | app | — (internal) | wired |
| `songBuilder.voiceDrums.hatMinCentroidHz` | Hi-hat: brightness | Rules: brighter than this centroid is a hi-hat. | 3200 Hz | app | — (internal) | wired |
| `songBuilder.appearance` | Appearance (Pocket) | Dark (default), System or Light look for the iOS Song Builder. | Dark | app | iOS Song settings › Appearance | wired (iOS) |
| `songBuilder.haptics` | Haptics | Light taps on pads, piano keys, Record and step edits (iOS). | on | app | iOS Song settings › Haptics | wired (iOS) |
| `songBuilder.padFlashMs` | Pad flash time | How long a drum pad stays lit after a touch, voice or training hit. | 160 ms | app | — (internal; iOS drum pads) | wired (iOS) |
| `songBuilder.gridMinStepPt` | Step grid cell width | Narrowest step-grid cell (pt) before the grid scrolls sideways (iOS). | 18 pt | app | — (internal; iOS step grid) | wired (iOS) |
| `songBuilder.phraseLengthMode` | Full phrase | How the song's full phrase follows the track lengths: `fullCycle` (until every track lines up again, the least common multiple: 3 + 4 bars → 12) or `longest` (the longest track; shorter ones restart with it). Per song (`Song.phraseMode`). | fullCycle | project | iOS Song settings › Full phrase; shown as "4-bar phrase" in the transport | wired (iOS) |
| `songBuilder.trackLengths` | Track loop lengths | Bar counts offered for a track's own loop (`Song.trackLengths`); a track can also follow the song (`Part.loopBars` nil). | 1, 2, 3, 4, 6, 8 | app | iOS track options (hold a track) › Track loop; "1 bar" badge on each card | wired (iOS; table) |
| `songBuilder.maxPhraseBars` | Longest automatic phrase | Cap on the full-cycle phrase (`Song.maxPhraseBars`); beyond it the longest track sets the phrase. | 32 bars | app | — (internal) | wired (iOS) |
| `songBuilder.editor.longPressMs` | Long-press time | Hold time for every Song Builder long-press: track options on a part card, opening the note editor on a measure, adding a note / opening a note's menu in the editor. | 400 ms | app | — (internal) | wired (iOS) |
| `songBuilder.editor.longPressSlopPt` | Long-press movement tolerance | Finger movement (pt) that cancels a long-press, so scrolling never opens anything or adds a note. | 10 pt | app | — (internal) | wired (iOS) |
| `songBuilder.editor.snap` | Note editor snap | Snap the piano roll starts with: `song` follows the song grid, or off / sixteenth / eighth / quarter. Changeable in the editor (Off, 1/16, 1/8, 1/4; 1/8T when the song grid is triplet). | song (1/8) | app | Note editor › Snap | wired (iOS) |
| `songBuilder.editor.defaultTaperMs` | Default taper | The taper marked as default in the note menu's Taper list. | 100 ms | app | Note editor › Taper… | wired (iOS) |
| `songBuilder.editor.taperChoicesMs` | Taper choices | Fade-out lengths offered per note (`PocketSettings.editorTaperChoicesMs`), plus None. Clamped to half the note's sounding time (`MelodyNote.taperMs`). | 25, 50, 100, 250, 500 ms | app | Note editor › Taper… | wired (iOS; table) |
| `songBuilder.editor.minNoteBeats` | Shortest note (snap on) | Shortest length a note can be stretched or moved to with snap on. | 0.25 beat | app | — (internal) | wired (iOS) |
| `songBuilder.editor.minNoteMsSnapOff` | Shortest note (snap off) | Shortest note with snap off. | 20 ms | app | — (internal) | wired (iOS) |
| `songBuilder.editor.dragNeedsSelection` | Drag needs selection | On: only a selected note moves when dragged; dragging an unselected note scrolls (avoids accidental moves while scrolling). Off: dragging any note moves it. | on | app | — (internal) | wired (iOS) |
| `songBuilder.editor.handleHitPt` | Note handle touch size | Touch area (pt) of a selected note's start/end handles, however small they look. | 44 pt | app | — (internal) | wired (iOS) |
| `songBuilder.editor.visibleBars` | Editor zoom on open | Bars across the screen when the editor opens (focused on the long-pressed measure). | 1 | app | — (internal) | wired (iOS) |
| `songBuilder.editor.rowPt` | Editor row height | Height of one pitch row when the editor opens (pinch vertically: 16–56 pt). | 30 pt | app | — (internal) | wired (iOS) |
| `songBuilder.editor.pitchSpan` | Editor pitch range | Fewest semitones shown (scrollable) around the track's notes and the keyboard octave; fixed while the editor is open so the view never jumps. | 36 | app | — (internal) | wired (iOS) |
| `songBuilder.editor.maxBeatPt` | Editor max zoom | Widest a beat can be zoomed (pt). The narrowest is the whole track on screen. | 360 pt | app | — (internal) | wired (iOS) |
| `songBuilder.editor.autoscrollPtPerSec` | Editor edge autoscroll | Top speed when dragging a note or handle near the edge (capped so a note can't jump bars). | 260 pt/s | app | — (internal) | wired (iOS) |
| `songBuilder.editor.auditionBeats` | Note audition length | How long a tapped note plays in the editor (at most the note's own length). | 0.5 beat | app | — (internal) | wired (iOS) |
| `songBuilder.key` | Song key | Root (C…B) and major/minor for the chord strips (`Song.keyRoot`, `Song.keyMinor`). | C major | project | iOS Song settings › Key; chords dock › key chip | wired (iOS) |
| `songBuilder.chords.mode` | Piano mode | Touch piano dock shows `notes` (one-octave keyboard) or `chords` (seven key-aware diatonic strips: I · C, ii · Dm …). | notes | app | Piano dock › Notes / Chords | wired (iOS) |
| `songBuilder.chords.variant` | Chord type | Every strip plays a `triad`, `seventh` (maj7 / m7 / 7 / m7♭5 as the key gives), `sus2` or `sus4`. | triad | app | Chords dock; Song settings › Chord strips | wired (iOS) |
| `songBuilder.chords.voicing` | Chord voicing | `close` ("Smooth"): the inversion nearest the middle of the keyboard octave, so changes move little. `root`: root position with the root in the keyboard octave. | close | app | Song settings › Chord strips | wired (iOS) |
| `songBuilder.chords.bassZone` | Chord bass zone | The lower part of each strip also plays the root an octave below the chord. | on | app | Song settings › Chord strips | wired (iOS) |
| `songBuilder.color.<key>` | Song Builder colours | Lane and part colours (hex). Keys and defaults: kick `#FF8A3D`, snare `#4C9DFF`, hat `#34D399`, clap `#B57CFF`, openHat `#2CD3D3`, drums part `#FF5C7A`, melody part `#FFC145`, record `#FF3B4E`. | see description | app | — (internal; iOS pads, grid, part cards, Record) | wired (iOS) |
| `analysis.hits.enabled` | Hit timbre | Engine: describe each onset's timbre (`hit` event). | on | app (engine `AnalysisConfig.hits`) | — | wired (engine) |
| `analysis.hits.windowSeconds` | Hit window | Engine: sound after the onset that is described. | 0.04 s | app (engine) | — | wired (engine) |
| `analysis.hits.lowHz` | Hit low band edge | Engine: upper edge of the low band. | 250 Hz | app (engine) | — | wired (engine) |
| `analysis.hits.highHz` | Hit high band edge | Engine: lower edge of the high band. | 3000 Hz | app (engine) | — | wired (engine) |

## Audio devices and I/O (exists: `AudioConfig`, `routing.rs`; stored in `audio-settings.json`)

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `audio.inputDevice` | Input device | The microphone or interface VoiceLoop records from. | System default | app | Settings › Input; device name display | exists (engine) |
| `audio.outputDevice` | Output device | Where VoiceLoop plays loops, the metronome and monitoring. | System default | app | Settings › Output & format | exists (engine) |
| `audio.missingDevice` | If a device is missing | What to do when the saved device isn't connected. | (see `MissingDevicePolicy`) | app | Settings › Input | exists (engine) |
| `audio.sampleRate` | Sample rate | Requested sample rate. Leave on automatic unless you know you need a specific rate. | Negotiated | app | Settings › Output & format | exists (engine) |
| `audio.bufferSize` | Buffer size | Smaller buffers lower latency but are more likely to click on a busy machine. | Device default | app | Settings › Output & format; diagnostics "Input block" | exists (engine) |
| `audio.inputRoute` | Input channels | Which input channel(s) to record. | (see `InputRoute`) | app | Settings › Input; channel meters | exists (engine) |
| `audio.outputRoute` | Output channels | Which output channels to play through. | (see `OutputRoute`) | app | Settings › Output & format | exists (engine) |
| `audio.monitor` | Monitoring | Whether, and how loudly, you hear your input live. | (see `MonitorConfig`) | app | Settings › Monitoring | exists (engine) |
| `audio.inputLatencyFrames` | Latency compensation | Shifts recordings to line up with what you heard. Set by calibration. | None | app | Settings › Latency & calibration | exists (engine) |
| `midi.inputs` | MIDI inputs | MIDI devices to open at startup. | None | app | Settings › MIDI input | exists (engine) |
| `audio.micMode` | Microphone | Only when needed: the microphone opens for recording, the tuner, live pitch, Practice Lab and games, and closes again afterwards, so the system mic indicator stays off while you only listen. Always on: it stays open while audio runs. | Only when needed | app | Preferences › Audio input; top-bar mic indicator (`MicIndicator`); `src/engine/micNeeds.ts` | wired |
| `input.autoStartOnAction` | Start input when needed | Pressing something that needs the microphone (Record, Start a game, Listen, Follow) starts audio input by itself, so no page asks you to start input before you can see it. Off: input starts only from Start input, and pages show a one-line reminder. | On | app | Preferences › Audio input; `InputGate` strip and `useEnsureInput()` (`src/components/InputGate.tsx`) | wired |
| `audio.micIdleCloseSeconds` | Close the mic after | Seconds the microphone stays open after the last thing that needed it ends (ready again at once). 0 closes it immediately. Sent to the engine as `holdMs` (`set_input_needs`); engine default `mic::DEFAULT_HOLD_MS`. | 10 s | app | Preferences › Audio input (advanced) | wired |
| (engine) `mic::START_TIMEOUT` | Mic start timeout | A record, overdub or calibration waiting for the microphone is cancelled (with an error) if input is not flowing after this long. Not user-facing. | 5 s | app | `crates/voiceloop-engine/src/mic.rs` | internal |
| (engine) `mic::RETRY_AFTER` | Mic retry delay | After the microphone failed to open, wait this long before trying again. Not user-facing. | 3 s | app | `crates/voiceloop-engine/src/mic.rs` | internal |

## Noise reduction (wired: `src/noise`, `crates/voiceloop-engine/src/noise.rs`, `voiceloop-analysis/src/denoise.rs`)

All `noise.*` values are sent to the engine together with `set_noise_config` (`useNoiseConfigSync`). Profiles and per-layer settings are project data (`noiseProfiles`, `LayerDoc.noiseReduction`), not settings.

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `noise.learnMode` | Learn the room's noise | How the app learns background noise: the Learn room button, the quiet moment before each take (between record and the first sung note), or both. | Both | app | Advanced options › Noise reduction; Learn room button (Studio input area) | wired |
| `noise.learnSeconds` | Learn room length | Seconds Learn room records (click muted meanwhile). | 3 s | app | Advanced options › Noise reduction; Learn room countdown | wired |
| `noise.autoApply` | Auto-apply to new layers | Once a profile exists, new layers get noise reduction with the newest profile (raw kept). | On | app | Advanced options › Noise reduction; noise pop-up | wired |
| `noise.defaultAmountDb` | Default reduction | dB that noise is turned down when a layer's noise reduction is switched on. | 12 dB | app | Advanced options › Noise reduction; Track details layer list | wired |
| `noise.defaultSensitivity` | Default sensitivity | dB above the learned noise a sound must be to count as wanted. Higher removes more. | 6 dB | app | Advanced options › Noise reduction | wired |
| `noise.defaultSmoothing` | Default smoothing | 0..1 smoothing of the reduction over time and frequency (fewer artefacts). | 0.5 | app | Advanced options › Noise reduction | wired |
| `noise.clickBleed` | Before-take learning with the click | Skip clicks and knocks (frames far above the median) or learn before takes only while the metronome is off. | Skip clicks and knocks | app | Advanced options › Noise reduction | wired |
| `noise.minAutoMs` | Shortest before-take sample | Room sound before a take shorter than this is not used. | 500 ms | app | internal | internal |
| `noise.autoMaxSeconds` | Longest before-take sample | At most this much room sound before a take is used. | 8 s | app | internal | internal |
| `noise.onsetMarginMs` | Margin before the first note | Room sound this close to the first voiced frame is left out. | 60 ms | app | internal | internal |
| `noise.transientRejectDb` | Click rejection threshold | Frames this far above the median frame are skipped (before-take learning). | 6 dB | app | internal | internal |
| `noise.fftSize` | Analysis size | STFT size (hop 1/4, Hann) for learning; a layer is processed at its profile's size. | 2048 | app | internal | internal |
| `noise.layerIndicator` | Show noise reduction on layer chips | NR badge on layers that play a noise-reduced buffer. | On | app | Advanced options › Noise reduction; Track details layer chips | wired |
| (engine) `noise::PRETAKE_WAIT`, `MAX_ATTEMPTS` | Auto-apply wait, retries | How long auto-apply waits for a before-take profile (2 s); fetch/swap retries before a layer job fails (4). Not user-facing. | 2 s / 4 | app | `crates/voiceloop-engine/src/noise.rs` | internal |

## Transport and metronome (exists: `transport.rs`)

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `transport.bpm` | Tempo | Beats per minute. | 120 BPM | project | Transport bar; loop-circle beat ticks (proposed) | exists (project) |
| `transport.timeSignature` | Time signature | Beats per bar and beat unit. | 4/4 | project | Transport bar; loop-circle measure ticks (proposed) | exists (project) |
| `transport.loopMode` / `loopLength` / `loopFit` | Loop length and fit | How long new loops are, in bars/beats, and how recordings fit. | PENDING: confirm | project | Transport bar | exists |
| `transport.overdubStart` | Overdub start | When an overdub begins after you press Overdub. Loop start waits for the loop's 0 and counts down on the track; Next bar waits for the next bar line; Now starts at once (in Metronome mode, at the next bar). | Loop start | project | Transport bar; "in N" countdown on the track ring | exists |
| `metronome.enabled` | Metronome | Play a click. | on | project | Transport bar | exists (project) |
| `metronome.subdivision` | Click subdivision | Clicks per beat. | 1 (quarter notes) | project | Transport bar | exists (project) |
| `metronome.accentDownbeat` | Accent downbeat | Make the first beat of each bar louder. | on | project | Transport bar | exists (project) |
| `metronome.gainDb` | Click volume | Metronome volume. | −6 dB | project | Transport bar | exists (project) |
| `metronome.countInBars` | Count-in | Bars of click before recording starts. | 1 bar | project | Transport bar | exists (project) |

## Per-track loops (exists: `TrackLoop` in `transport.rs` / `domain.ts`; see [PER_TRACK_LOOPS.md](../looper-01/PER_TRACK_LOOPS.md))

Each track's own values live in the engine (`SetTrackLoop`, saved with the project). The
`looper.trackDefaults.*` settings are what a new track starts with; when they differ from the
engine default (Same as song), the UI sends `setTrackLoop` right after adding the track.

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `track.loop.mode` | Track loop | How this track loops: Same as song, Bars, Multiple (of the base loop) or Free. Changes only while the track is empty. | Same as song | track | Transport bar "Track N loop" group; track card summary; Track details "Loops" | exists (track) |
| `track.loop.bars` / `beats` | Track bars / + beats | Bars mode: this track's loop length on the song's grid. Changes while empty, or while stopped (layers are kept). | 1 bar + 0 | track | Transport bar "Track N loop" group; track ring ticks | exists |
| `track.loop.ratio` | Track multiple | Multiple mode: ×¼, ×½, ×1, ×1.5, ×2, ×3, ×4, ×8 or ×16 of the base loop. Changes while empty, or while stopped. | ×1 | track | Transport bar "Track N loop" group | exists (track) |
| `track.loop.countInBars` | Track count-in | Bars of click before recording on this track starts from stopped. | 1 | track | Transport bar "Track N loop" group | exists (track) |
| `track.loop.overdubStart` | Track overdub start | When an overdub on this track begins. | Loop start | track | Transport bar "Track N loop" group | exists (track) |
| `track.loop.loopFit` | Track fit first take | How this track's first take is fitted (Free, or the first Multiple take). | Nearest | track | Transport bar "Track N loop" group | exists (track) |
| `looper.trackDefaults.mode` | New track loops | How a new track loops. Same as song follows the song's loop; Bars uses its own number of bars on the song's grid; Multiple is a multiple of the first Multiple loop; Free is as long as its first take. | Same as song | app | Settings › New tracks; Add track | exists |
| `looper.trackDefaults.bars` | New track bars | Loop length in whole bars for a new track in Bars mode (plus the extra beats). | 1 | app | Settings › New tracks | exists |
| `looper.trackDefaults.beats` | New track extra beats | Beats added after the whole bars for a new track in Bars mode. | 0 | app | Settings › New tracks | exists |
| `looper.trackDefaults.ratio` | New track multiple | For a new track in Multiple mode: how many times the base loop it lasts. | ×1 | app | Settings › New tracks | exists |
| `looper.trackDefaults.countInBars` | New track count-in | Bars of click before a new track starts recording from stopped. | 1 | app | Settings › New tracks | exists |
| `looper.trackDefaults.overdubStart` | New track overdub start | When an overdub on a new track begins. | Loop start | app | Settings › New tracks | exists |
| `looper.trackDefaults.loopFit` | New track fit | How a new Free track's first take (or the first Multiple take) is fitted when you stop. | Nearest | app | Settings › New tracks | exists |

## Tuner and pitch analysis (exists: `SettingsSheet.tsx` › TunerSettings)

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `tuning.referenceA4` | Reference A4 (Hz) | The pitch of A above middle C. Most music uses 440 Hz; some orchestras tune to 442 and baroque ensembles to 415. The tuner, every pitch and chord reading, and the scales and references the app plays all follow this one value. Replaces `tuner.referenceA4` (engine-only, not persisted), `audio.previewTuningA4` (stored values migrate) and the separate chord A4; `useReferenceA4Sync` pushes it to the engine as `tracker.tuning` and `chords.detector.tuningA4Hz`. | 440 Hz (400–480) | app | Tuner settings; pitch curve; chord readout; preview piano | exists |
| `pitch.minClarity` | Pitch clarity | How clear a sung or played sound must be (0–1) before the app trusts its pitch. 1 is a pure tone; breathy, noisy or very quiet sound scores lower. Shared: `games.minClarity` follows it; Range Finder and Scales start-note override at 0.85; Theory microphone answers override at 0.7; `tuner.minClarity` overrides at 0.9. Kept separate: `practice.minClarity` (engine scoring config, decides which frames of a take are scored). | 0.8 | app | Settings › Tuner › Pitch detection | exists |
| `pitch.matchToleranceCents` | Pitch-match tolerance | How close a live pitch must be to a target note while holding it. Its default is the Medium live-hold column of `PITCH_MATCH_DIFFICULTY`; Scales Wait and Tuner Steady follow it unless overridden. | 25 ¢ | app | Settings › Tuner › Pitch detection; Wait; Steady | exists |
| `session.hold.centerToleranceCents` | Held-note centring tolerance | Distance from the nearest semitone centre allowed while choosing an unprompted note. Scales “Start from my note” follows it. This is centring, not variation over time. | 35 ¢ | app | Settings › Tuner › Pitch detection; Scale card | exists |
| `session.hold.wobbleLimitCents` | Held-note wobble limit | Maximum recent tracker wobble (cents standard deviation) while capturing a held note. Range Finder overrides it at 30¢. This is variation over time, not distance from a semitone centre. | 35 ¢ | app | Settings › Tuner › Pitch detection; Range Finder | exists |
| `session.hold.holdMs` | Steady note hold | How long (ms) to hold a note before it is captured. Scales start note follows it; Range Finder overrides at 800 ms, the games' hands-free start at 250 ms. | 600 ms | app | Settings › Tuner › Pitch detection | exists |
| `keyboard.keyLabels` | Key names | Note names on on-screen keyboards: C keys (with octave), white keys, all keys, or off. Sheet music follows it; Theory overrides at Off. | C keys | app | Settings › General › Keyboard and staff | exists |
| `keyboard.noteColors` | Note colors on keys | Color pressed, target and played keys with the C–B note colors; off uses green/red and the accent color. Sheet music follows it; Theory overrides at On. | off | app | Settings › General › Keyboard and staff | exists |
| `pitch.staleMs` | Pitch freshness | A pitch reading older than this (ms) counts as no reading: the tuner shows Listening…, the glider sinks, the Range Finder stops counting. Default from `STALE_MS` in `src/lib/tuner.ts`. Also the Sheet music keyboard (was 150 ms) and Theory microphone answers (was 180 ms), via `instruments-ui/heldNotes.ts` `pitchFreshMs()`; no stated reason for separate values. | 250 ms | app | Tuner; Pitch Glider; Range Finder; Sheet music keyboard; Theory mic answers | exists (internal) |
| `tuner.inTuneCents` | Tuner in tune within | The tuner and live pitch colours (`pitchStatus`) call a note in tune within this many cents. Stricter than Practice's `practice.notePitchThresholdCents` (25¢) on purpose: a tuner is for tuning, Practice for singing a line. | 5 ¢ | app | Tuner needle band and colour; live pitch status | exists (internal) |
| `tuner.closeCents` | Tuner close within | Beyond in tune but within this many cents shows Close; further is Off. | 15 ¢ | app | Tuner colour; live pitch status | exists (internal) |
| `tuner.minClarity` | Tuner confident clarity | Below this clarity the tuner marks its reading "probably" and dims it. Per-tool override of `pitch.minClarity`, set stricter at 0.9. | 0.9 | app | Tuner "probably" label | exists (internal) |
| `tuner.needleEasing` | Tuner needle easing | Fraction of the way the needle moves toward a new reading each frame (1 jumps). | 0.45 | app | Tuner needle | exists (internal) |
| `tuner.stabilityLabelCents` | Steadiness labels | Stability (std dev, cents) up to 4 / 10 / 25 reads Very steady / Steady / Wavering; above is Unsteady. | 4 / 10 / 25 ¢ | app | Tuner steadiness text | exists (constant `STABILITY_LABEL_CENTS` in `src/lib/tuner.ts`, not shown) |
| `meter.floorDb` | Level meter floor | Quietest level the input meters draw (dBFS, the left edge). | −60 dBFS | app | Input level meter; channel meters | exists (internal) |
| `meter.peakHoldMs` | Level meter peak hold | How long the peak marker stays at the loudest recent level. | 1200 ms | app | Input level meter | exists (internal) |
| `meter.staleMs` | Level meter freshness | A level reading older than this shows as no signal. | 400 ms | app | Input level meter | exists (internal) |
| `meter.release` | Level meter release | Fraction of the way the bar falls toward a quieter level each frame (it rises at once). | 0.25 | app | Input level meter | exists (internal) |
| `meter.hotDb` / `meter.clipDb` | Level meter hot / clip | Peaks above these (dBFS) colour the meter hot or clipping. | −12 / −3 dBFS | app | Input level meter | exists (internal) |
| `tuner.range` | Pitch range | The range of notes the detector listens for. Today it is fixed at 65–1400 Hz (`PitchConfig` `min_hz`/`max_hz` defaults in voiceloop-analysis); the Voice / Low (40–700 Hz) / High (100–2000 Hz) presets are not built. (Was marked exists; no control or code reads this id.) | Voice (65–1400 Hz) | app | Tuner; pitch curve | proposed |
| `analysis.enabled` | Pitch analysis | Turn live pitch detection on or off. | on | app | Tuner; diagnostics "Analysis" | exists (engine) |

## Chord analysis (wired to live analysis and UI readout)

Fields of `ChordConfig` in `crates/voiceloop-analysis/src/chord.rs`. See
[polyphonic-analysis](../polyphonic-analysis/README.md). Most are advanced
tuning; only the first few are likely user-facing.

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `analysis.chord.minConfidence` | Chord confidence | How closely the sound must match a chord before a name is shown (0–1). Higher shows fewer, surer chords. | 0.8 | app | Live chord readout | wired (engine) |
| `analysis.chord.holdFrames` | Chord hold | How many analysis frames in a row a new chord must win before the display changes. Higher is steadier but slower. | 3 | app | (none yet) | exists (engine) |
| `analysis.chord.tuningA4Hz` | Chord reference A4 | Not a separate setting: always follows `tuning.referenceA4`. | follows `tuning.referenceA4` | app | Chord readout | exists (derived) |
| `analysis.chord.minRmsDb` | Chord silence level | Below this level (dBFS) no chord is reported. | -50 dB | app | (none yet) | exists (engine) |
| `analysis.chord.minHz` / `maxHz` | Chord frequency range | Frequencies considered when reading chords and notes. | 55 / 2000 Hz | app | (none yet) | exists |
| `analysis.chord.minFftSize` | Analysis resolution | Each block is padded to at least this many samples before the FFT. | 8192 | app | (none yet) | exists (engine) |
| `analysis.chord.peakFloorDb` | Peak floor | Spectral peaks this many dB below the strongest are ignored. | -40 dB | app | (none yet) | exists (engine) |
| `analysis.chord.significantLevel` | Significant peak level | Fraction of the strongest peak a peak needs to count as the bass or as a fundamental of overtones. | 0.1 | app | (none yet) | exists (engine) |
| `analysis.chord.harmonicWeight` / `maxHarmonic` / `harmonicToleranceCents` | Overtone attenuation | Overtones (up to harmonic 8, within 25 cents) count at this fraction of their strength. | 0.5 / 8 / 25 | app | (none yet) | exists |
| `analysis.chord.bassRootBonus` | Bass root preference | Score bonus for chords whose root is the lowest note; settles sus2/sus4 ambiguity. | 0.03 | app | (none yet) | exists (engine) |
| `analysis.chord.alternatives` | Alternative chords | How many runner-up chords are reported. | 3 | app | (none yet) | exists (engine) |
| `analysis.chord.maxNotes` | Max sounding notes | Most notes reported by the sounding-notes estimate. | 4 | app | (none yet) | exists (engine) |
| `analysis.chord.noteMinSalience` / `noteHarmonics` / `noteHarmonicDecay` | Note detection tuning | Relative strength a note needs, harmonics summed per note, and their weight decay. | 0.25 / 6 / 0.8 | app | (none yet) | exists |

## Practice scoring (exists: `ScoringConfig`, `src/practice/types.ts`)

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `practice.difficulty` | Difficulty | Super Easy, Easy, Medium or Hard set how close pitch and timing must be. Super Easy accepts a note a sharp or flat away (125¢ / 50¢ / 150 ms). Editing a tolerance under Tolerances shows the level the values match, or Custom; the Ignore key/tempo/octave switches never change it. Values: Practice column of `pitch.difficultyTable`. Kept separate from `games.difficulty` on purpose (a singer may want easy games and hard practice). | Medium | app | Practice Lab Difficulty control and its Tolerances editor (`src/practice/difficulty.ts`); tolerance band on the overlay (proposed) | exists |
| `pitch.difficultyTable` | Pitch-matching difficulty table | One table of values per level for every pitch-matching tool, with a column per tool where the job differs: Practice wrong-note / in-tune / timing = 125/50/150, 50/35/100, 50/25/60, 35/12/35; live target-hold tolerance = 50/35/25/12; Pitch Glider opening and wobble = 100/60/40/25, pipe width = 0.10/0.13/0.16/0.20, course pace = 1/16, 1/8, 1/2, 1. Medium practice and live hold are the current defaults. Easy/Hard practice and the first three Glider rows are PENDING real-voice tuning. | see description | app | Practice difficulty; Scales Wait; Tuner Steady; Pitch Glider | exists (constant `PITCH_MATCH_DIFFICULTY` in `registry.ts`, not shown) |
| `practice.wrongNoteCents` | Wrong note beyond | How far off a note can be, in cents, before it counts as a different note. Editable 10–200¢ (step 5) under Difficulty › Tolerances (`TOLERANCE_LIMITS`). | 50 | app (engine practice config) | Practice overlay; Tolerances editor | exists (engine) |
| `practice.notePitchThresholdCents` | In tune within | How close, in cents, a note must be to count as in tune. Editable 5–100¢ under Difficulty › Tolerances. | 25 | app (engine practice config) | Results; overlay colors; Tolerances editor | exists (engine) |
| `practice.noteTimingThresholdMs` | On time within | How early or late, in ms, a note can be and still count as on time. Editable 10–300 ms (step 5) under Difficulty › Tolerances. | 60 | app (engine practice config) | Results; Tolerances editor | exists (engine) |
| `practice.matchWindowMs` | Match window | How far, in ms, VoiceLoop looks to pair a sung note with a reference note. | 250 | app | (none) | exists (engine) |
| `practice.referencePitch` | Reference pitch | Score against the nearest semitone, or against the reference as it was sung. | nearestSemitone | app | Tolerance toggles | exists (engine) |
| `practice.transposition` | Allow transposition | Score the melody shape even when sung in a different key. | off | app | Tolerance toggles | exists (engine) |
| `practice.octaveInvariant` | Ignore octave | Count the right note in any octave as correct. | off | app | Tolerance toggles | exists (engine) |
| `practice.tempoTolerant` | Ignore tempo | Score rhythm relative to your own tempo. | off | app | Tolerance toggles | exists (engine) |
| `practice.minClarity` / `minPitchFrames` / `edgeTrimMs` / `gridSubdivision` / `gridSnapTolerance` | Advanced detection | Low-level note-detection tuning. | 0.8 / 4 / 40 / 4 / 0.25 | app | (none) | exists |
| `practice.legatoGlideMs` / `legatoGapMs` | Legato slides | When you slide smoothly between notes, sung pieces up to this long (ms) that run straight into a note (gap up to `legatoGapMs`) count as part of that note, not as notes of their own. 0 turns it off. | 160 / 50 | app | (none; scoring) | exists (engine ScoringConfig) |
| `practice.maxTakeSeconds` | Maximum take length | Longest reference or attempt recording. | 60 s | app | Record button | exists (engine) |
| `practice.preRollMs` | Pre-roll | Audio kept from just before you press record. | 250 ms | app | (none) | exists (engine) |
| `practice.latencyOverrideMs` | Latency override | Overrides the measured latency for practice scoring only. | None | app | (none) | exists (engine) |
| `practice.stopStudioOnEnter` | Stop Studio in Practice | Stop loop playback when you open Practice Lab. | on | app | Workspace tabs (sends the transport Stop; a Studio take in progress is finished and kept) | exists |
| `practice.scale.octave` | Scale octave | Which octave scale exercises start in. 4 starts on middle C's octave. | 4 | app | Scale exercise card › Scale options | exists |
| `practice.scale.direction` | Scale direction | Sing scale exercises up only, or up and back down. Kept separate from `practice.theory.scales.direction`: that one sets how a scale question is shown (and offers Down), this one what you sing. | Up and down | app | Scale exercise card › Scale options | exists |
| `practice.scale.noteBeats` | Scale note length | How long each scale note lasts, in beats (1 = quarter notes). | 1 beat | app | Scale exercise card › Scale options | exists |
| `practice.scale.defaultBpm` | Scale tempo without looper | Tempo for scale exercises when there is no looper tempo to use (audio output off). Otherwise the looper tempo is used. | 80 BPM | app | Scale exercise card › Scale options | exists |
| `practice.scale.noteGate` | Scale note gate | How much of each note's beat the exercise holds the note; the rest is a short breath. Internal (not shown). | 0.9 | app | (none; affects the "notes short/long" feedback) | exists |
| `notation.view` | Note display | Show the reference, the live attempt and results as a piano roll, a staff (clef mode; the note to sing now is highlighted live), or both. | Piano roll | app | Practice reference card, live attempt, result view | exists |

## Target contour scoring and scale glides (exists: `src/session/contour.ts`, `voiceloop-analysis/src/contour.rs`)

The `practice.scoring.*` values are copied into the engine's `ScoringConfig` (`model`, `contour.*`) by
`src/practice/contourScoring.ts`; the scale glide values are baked into a generated scale's `Take.target`
when it is added (like the scale's tempo and octave). Formula: [practice-lab](../practice-lab/README.md#contour-model-2026-12-09).

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `practice.scoring.model` | Score by | Pitch curve: your voice is compared with the reference curve moment by moment, so sliding between notes is not an error. Note by note: each sung note is matched to a reference note and judged on its centre. | Pitch curve (`contour`) | app | Sing it back result (Score by toggle re-scores); engine `ScoringConfig.model` | exists |
| `practice.scoring.contourTarget` | Curve to match | Recorded references: the curve as sung, the curve with each note centred on its semitone, or exact notes as steps. Generated scales always use their own steps and glides. | As sung | app | Practice settings; engine `contour.target` | exists |
| `practice.scoring.alignment` | Curve alignment | Automatic (fixed time when both takes started on the bar with the click, else follow your timing), follow your timing (bounded DTW), or fixed time. | Automatic | app | Practice settings; engine `contour.alignment` | exists |
| `practice.scoring.transitionWindowMs` | Note-change window | Time (ms) around each jump between notes, and each note start/end next to silence, that counts as a transition. | 120 | app | Practice settings; E12 explainer; engine `contour.transitionWindowMs` | exists |
| `practice.scoring.transitionWeight` | Transition weight | How much transition moments count (0 = ignored). | 0 | app | Practice settings; E12 explainer | exists |
| `practice.scoring.glideWeight` | Glide weight | How much moments on a target glide count; they are scored against the curve. | 1 | app | Practice settings; E12 explainer | exists |
| `practice.scoring.residualSmoothMs` | Vibrato averaging | Credit is taken on the distance from the curve averaged over this window (ms, within one note), so vibrato is not counted as error. 0 = every moment as it is. | 200 | app | Practice settings; E12 explainer | exists |
| `practice.scoring.dtwBandMs` | Timing freedom | How far (ms) the alignment may drift from an even stretch of the reference when following your timing. Internal. | 300 | app | engine `contour.dtwBandMs` | exists |
| `practice.scoring.curveSmoothMs` | Reference curve smoothing | Running-median window (ms) on a recorded reference curve; gaps stay gaps. Internal. | 50 | app | engine `contour.curveSmoothMs` | exists |
| `practice.scoring.minCoverage` | Missed below | A note sung for less than this share of its length counts as missed. Internal. | 0.3 | app | engine `contour.minCoverage` | exists |
| `practice.scale.glideCurve` | Glide shape | How the scale target moves between notes: step, straight, smooth (S-curve) or rounded corners. Tempo mode scores against it; Wait mode draws it. | Smooth (`ease`) | app | Scale exercise options; Wait card curve; E12 explainer | exists |
| `practice.scale.glideLengthMode` | Glide length in | Milliseconds, or a share of the shorter of the two notes. | ms | app | Scale exercise options | exists |
| `practice.scale.glideMs` | Glide length | Glide length (ms), never more than half of either note. | 120 | app | Scale exercise options; E12 explainer | exists |
| `practice.scale.glideFraction` | Glide share | Glide length as a share of the shorter note. | 0.25 | app | Scale exercise options; E12 explainer | exists |
| `practice.scale.glideRadius` | Corner rounding | Rounded shape: share of the glide taken by the two rounded corners (0 = straight, 1 = all curve). | 0.5 | app | Scale exercise options; E12 explainer | exists |
| `practice.scale.glidePlacement` | Glide timing | Centre the glide on the note change, or arrive on the next note's start. | Across the change | app | Scale exercise options; E12 explainer | exists |
| `practice.scale.glideMaxGapMs` | Join notes across gaps up to | Notes separated by a longer silence (ms) are not joined. Internal. | 300 | app | Generated scale target | exists |
| `practice.scoring.skipShare` | Left out: on a neighbour | DTW only: a note whose sung frames sit on a neighbouring note's pitch for at least this share was left out (skipped, counted as missed). 0 = off. Internal. | 0.6 | app | engine `contour.skipShare`; Pitch curve table "left out" | exists |
| `practice.scoring.skipNeighbourCents` | Left out: neighbour within | Cents from the neighbouring note that count as "on the neighbour" for the left-out check. Internal. | 50 | app | engine `contour.skipNeighbourCents` | exists |
| `practice.scoring.skipMinSpan` | Left out: squeezed below | DTW only: a note matched to fewer distinct attempt frames than this share of its expected length was left out. 0 = off. Internal. | 0.25 | app | engine `contour.skipMinSpan`; Pitch curve table "left out" | exists |

## Voice range and games (exists: `src/games/`, Games workspace)

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `voice.rangeLowMidi` | Lowest note | The lowest note you can sing comfortably (MIDI number). Set by the Range Finder; reusable by other features (for example the Practice scale octave, PENDING). | 48 (C3) | app | Games › Range Finder (capture, ±1 nudge); Pitch Glider "My range" | exists |
| `voice.rangeHighMidi` | Highest note | The highest note you can sing comfortably (MIDI number). | 72 (C5) | app | Games › Range Finder; Pitch Glider "My range" | exists |
| `voice.rangeFinder.minClarity` | Range Finder clarity | How clear your voice must be before the Range Finder counts a note (0–1). Per-tool override of `pitch.minClarity` (stored null = follow it). Overrides it at 0.85 so range extremes are real notes. Internal. | 0.85 | app | Range Finder capture | exists |
| `voice.rangeFinder.wobbleLimitCents` | Range Finder wobble limit | Maximum tracker wobble (std dev, cents) while a held note is counted. Per-tool override of `session.hold.wobbleLimitCents` (stored null = follow it). Overrides it at 30¢. Former `maxStabilityCents` values migrate. | 30 ¢ | app | Range Finder capture | exists |
| `voice.rangeFinder.holdMs` | Range Finder hold time | How long a note must be held on the same semitone to be captured. Per-tool override of `session.hold.holdMs` (stored null = follow it). Overrides it at 800 ms. Internal. | 800 ms | app | Range Finder progress ring | exists |
| `games.difficulty` | Game difficulty | Super Easy, Easy, Medium or Hard, the same levels as Practice but chosen separately and with values made for live steering (Glider column of `pitch.difficultyTable`): openings ±100/60/40/25¢, no timing window; harder levels widen pipes and speed up courses. (The old description "Matches Practice" was wrong.) | Medium | app | Games › Pitch Glider controls | exists |
| `games.pitchToleranceCents` | Glider pitch tolerance | Cents of visible craft-centre clearance around a gate's target note: Super Easy / Easy / Medium / Hard = ±100 / ±60 / ±40 / ±25¢. The first three values are PENDING real-voice tuning; Hard is fixed. | by difficulty | app | Pitch Glider pipe opening | exists (Glider column of `PITCH_MATCH_DIFFICULTY`, not shown) |
| `games.stabilityToleranceCents` | Glider wobble threshold | Live `stabilityCents` at which the clearly drawn wobble envelope reaches a pipe edge: Super Easy / Easy / Medium / Hard = 100 / 60 / 40 / 25¢. Greater wobble can collide only while the envelope overlaps a pipe. The first three values are PENDING real-voice tuning; Hard is fixed. | by difficulty | app | Pitch Glider wobble envelope | exists (Glider column of `PITCH_MATCH_DIFFICULTY`, not shown) |
| `games.pipeWidth` | Glider pipe width | Width of a pipe, which determines how long the craft must remain visibly within the opening: Super Easy / Easy / Medium / Hard = 0.10 / 0.13 / 0.16 / 0.20 field widths. At extreme course speed factors it contracts below the inter-note spacing so adjacent solid walls cannot overlap. Values are PENDING real-voice tuning. | by difficulty | app | Pitch Glider pipe | exists (Glider column of `PITCH_MATCH_DIFFICULTY`, not shown) |
| `games.craftRadius` | Glider size | Radius of the drawn glider and its collision envelope as a fraction of the visible pitch viewport height. The pipe opening expands by the same rendered size, so the craft centre retains exactly the selected cents clearance at every zoom level. | 0.035 viewport heights | app | Pitch Glider craft and pipe opening | exists (constant `GAME_CRAFT_RADIUS`, not shown) |
| `games.gateEdgeMargin` | Glider pipe edge margin | Minimum empty space above and below a pipe opening where the selected range permits. | 0.06 field heights | app | Pitch Glider pipe | exists (constant `GAME_GATE_EDGE_MARGIN`, not shown) |
| `games.firstGateDelay` | First glider pipe delay | How far beyond the right edge the first pipe starts. | 0.6 field widths | app | Pitch Glider play field | exists (constant `GAME_FIRST_GATE_DELAY`, not shown) |
| `games.pitchWarpExponent` | Glider pitch magnification | Internal nonlinear curve that magnifies small cents drift near each semitone while preserving pitch order and the selected range endpoints. | 0.55 | app | Pitch Glider position | exists (constant `GAME_PITCH_WARP_EXPONENT`, not shown; PENDING real-voice tuning) |
| `games.range` | Game range | Which notes span the play field: My range (`voice.range*`) or Custom (`games.range*Midi`). | My range | app | Games › Pitch Glider controls | exists |
| `games.rangeLowMidi` | Custom low note | Bottom of the play field when Game range is Custom. | 48 (C3) | app | Pitch Glider custom range nudges | exists |
| `games.rangeHighMidi` | Custom high note | Top of the play field when Game range is Custom. | 72 (C5) | app | Pitch Glider custom range nudges | exists |
| `games.speed` | Scroll speed | How fast gates approach: Slow/Normal/Fast = 0.22/0.32/0.45 play-field heights per second (`GAME_SPEEDS`). In courses, written BPM and the speed factor control rhythm. | Normal | app | Games › Pitch Glider controls | exists |
| `games.courseId` | Glider course | Free flight generates targets forever. A bundled scale/melody or saved Practice reference supplies an exact, finite note order. | Free flight | app | Pitch Glider course picker | exists |
| `games.courseSpeedFactor` | Course speed factor | Directly editable multiplier applied after Song pacing: the pipes scroll faster or slower and keep their rhythmic spacing. 1× keeps the selected pacing, and the range extends from 0.05× to 12× in 0.01× steps. | 1× | app | Pitch Glider course controls | exists |
| `games.coursePacing` | Song pacing | Difficulty pacing slows authored songs to space notes out: Super Easy 16×, Easy 8×, Medium 2×, Hard at written tempo. Written tempo bypasses the difficulty multiplier. | By difficulty | app | Pitch Glider course controls and preview | exists |
| `games.pipeDistanceSemitones` | Maximum pitch jump | In Varied free flight, the largest interval allowed between consecutive generated targets. Fixed jumps use the nearest achievable exact interval. | 5 semitones | app | Games › Pitch Glider controls | exists |
| `games.freeTargetMode` | Free-flight pattern | Varied chooses different intervals up to the maximum and avoids immediate repeats. Fixed jumps preserves the original nearest-exact-interval behavior. | Varied | app | Pitch Glider free-flight controls | exists |
| `games.freeIntervalPatterns` | Free-flight phrase queue | Short signed interval phrases queued and transposed by Varied free flight, constrained by the selected maximum jump and note-name pool. | five 4-step phrases | app | Pitch Glider generated target order | exists (constant `GAME_FREE_INTERVAL_PATTERNS`, not shown) |
| `games.freeNotePitchClasses` | Free-flight notes | Pitch classes that generated free flight may target. At least two remain selected; authored songs and scales keep their written notes. | all 12 | app | Pitch Glider free-flight note picker | exists |
| `games.restEveryNotes` | Breath every notes | Insert a visible, non-scoring breath rest after this many sung targets; 0 disables automatic rests. | 4 notes | app | Pitch Glider course/free-flight stream | exists |
| `games.restBeats` | Breath length | Duration of each automatic breath rest. | 1 beat | app | Pitch Glider rest spacing | exists |
| `games.voiceStartHoldMs` | Hands-free start hold | Continuous time on the randomized prompt note before a game starts. The Play button and Space remain available. Per-tool override of `session.hold.holdMs` (stored null = follow it). Overrides it at 250 ms so a game starts quickly. | 250 ms | app | Pitch Glider start prompt | exists |
| `games.voiceStartToleranceCents` | Hands-free start tolerance | Maximum distance from the prompted semitone while holding it. Any octave currently qualifies; octave-specific starts are PENDING. | 45 cents | app | Pitch Glider start/game-over overlay | exists (internal) |
| `games.viewportSemitones` | Pitch viewport | Number of semitones shown at once. The camera smoothly follows the next pipe target while the full selected range remains eligible. Default is PENDING real-voice/display tuning. | 12 semitones | app | Pitch Glider; Advanced Games | exists |
| `games.pitchSmoothingMs` | Glider response | Time constant of the exponential move toward a clear sung pitch. The 30 ms default is intentionally very fast; PENDING real-voice tuning. | 30 ms | app | Pitch Glider; Advanced Games | exists |
| `games.gravity` | Glider sink rate | How fast the glider visibly sinks without a confident pitch (play-field heights per second). PENDING real-voice tuning. | 0.25 | app | Pitch Glider; Advanced Games | exists |
| `games.bestScores` | Best scores | Removed 2026-12-09: migrated into `scores.best` as `glider:<difficulty>` (`lib/scoreKeys.ts`). | — | app | Pitch Glider game-over screen | removed (migrated) |
| `games.minClarity` | Glider clarity | Clarity a pitch frame needs for the glider to follow it. Per-tool override of `pitch.minClarity` (stored null = follow it). Internal. | follows `pitch.minClarity` (0.8) | app | Pitch Glider | exists |
| `pitchCatcher.choiceCount` | Note choices | Number of possible notes shown in Pitch Catcher. | 2 | app | Pitch Catcher controls | exists |
| `pitchCatcher.autoAdvance` | Automatically get harder | Adds another note choice after a correct streak, up to four. Per-tool override of `games.adaptChallenge` (stored null = follow it). | follows `games.adaptChallenge` (on) | app | Pitch Catcher controls | exists |
| `pitchCatcher.advanceStreak` | Catches to advance | Consecutive correct answers needed to add a choice. | 3 | app | internal Pitch Catcher progression | exists |
| `pitchCatcher.fallSeconds` | Fall time | Seconds colored choices take to reach the catch line; they wait there rather than failing. | 6 s | app | Pitch Catcher controls | exists |
| `pitchCatcher.notePitchClasses` | Notes to include | Colored pitch classes allowed as heard targets and falling choices; at least two remain selected. | all 12 | app | Pitch Catcher note picker | exists |
| `pitchCatcher.octaves` | Octaves | Keep each round in one octave or allow different octaves across the saved voice range. | One octave per round | app | Pitch Catcher controls | exists |
| `reading.clef` | Clef | Treble, bass, or both (bass below middle C and treble at/above it). | Treble | app | Rapid Fire and Wave options/staves | exists |
| `reading.accidentals` | Accidentals | Natural notes only, sharps, flats, or mixed black-key spellings. | Naturals only | app | Reading-note generator and notation | exists |
| `reading.rangeLowMidi` / `reading.rangeHighMidi` | Reading range | Inclusive written-note range for both reading games. | 48 (C3) / 84 (C6) | app | Rapid Fire and Wave options | exists |
| `reading.inputMode` | Answer input | Letters/buttons, MIDI, or microphone. MIDI/microphone activate analysis only on reading pages; microphone also activates the mic. | Letters | app | Reading answer hook; page needs | exists |
| `reading.exactOctave` | Require exact octave | Require the written octave for MIDI or microphone answers; otherwise any matching octave counts. | off | app | Reading answer matcher | exists |
| `reading.sessionNotes` | Wait session notes | Number of questions in a Rapid Fire Wait session. | 20 | app | Rapid Fire Wait | exists |
| `reading.lives` | Lives | Misses allowed in Rapid Fire Hardcore and Wave; 0 is sudden death. | 3 | app | Reading-game run state | exists |
| `reading.feedbackMs` | Answer reveal | Time a wrong answer shows the right written name before advancing. | 700 ms | app | Rapid Fire and Wave feedback | exists (advanced) |
| `reading.rapidMode` | Rapid Fire mode | Wait has no time limit and a finite session; Hardcore speeds up and uses lives. | Wait | app | Rapid Fire options | exists |
| `reading.rapidStartMs` / `reading.rapidMinimumMs` / `reading.rapidRamp` | Hardcore speed | Initial and minimum answer windows, with the multiplier applied after each correct note. | 5000 ms / 900 ms / 0.94 | app | Rapid Fire timer and speed meter | exists (advanced) |
| `reading.waveNotes` | Notes in the wave | Number of simultaneous scrolling notes. | 4 | app | Wave generator | exists |
| `reading.waveStartMs` / `reading.waveMinimumMs` / `reading.waveRamp` | Wave speed | Initial and minimum staff-crossing times, with the multiplier applied after each answer. | 9000 ms / 2800 ms / 0.97 | app | Wave animation | exists (advanced) |
| `reading.waveSpacing` | Wave note spacing | Horizontal distance between generated notes as a fraction of staff width. | 0.22 | app | Wave generator | exists (internal) |
| `reading.defenceInputMode` | Note Defence input | Aim and fire the preset answer queue, or use A–G/MIDI/microphone to hit the nearest matching target. | Launcher queue | app | Note Defence options and input | exists |
| `reading.defenceLives` | Note Defence lives | Wrong shots and escaped targets spend a life; 0 is endless practice with no game over. | 3 | app | Note Defence run state | exists |
| `reading.defenceStartMs` | Starting crossing time | Time a target takes to cross the staff in wave one. | 11000 ms | app | Note Defence movement | exists (advanced) |
| `reading.defenceMinimumMs` | Fastest crossing time | Shortest staff-crossing time reached by later waves. | 3500 ms | app | Note Defence movement | exists (advanced) |
| `reading.defenceRamp` | Wave speed ramp | Crossing-time multiplier applied after each wave. | 0.92 | app | Note Defence movement | exists (advanced) |
| `reading.defenceWaveStartNotes` | First wave size | Targets in wave one. | 3 | app | Note Defence wave generator | exists |
| `reading.defenceWaveGrowth` | Wave growth | Targets added after each completed wave. | 1 | app | Note Defence wave generator | exists (advanced) |
| `reading.defenceWaveMaxNotes` | Largest wave | Maximum targets in one wave. | 7 | app | Note Defence wave generator | exists (advanced) |
| `reading.defenceWaveSpan` | Wave spread | Share of the staff occupied by a newly launched wave. | 0.42 | app | Note Defence wave layout | exists (internal) |
| `reading.defenceBreakMs` | Wave break | Pause between waves. | 1400 ms | app | Note Defence wave pacing | exists (advanced) |
| `reading.defenceQueuePreview` | Queue preview | Preset answers visible, including the loaded answer. | 3 | app | Note Defence launcher | exists |
| `reading.defenceProjectileMs` | Shot travel time | Launcher shot animation duration; reduced motion makes it instant. | 220 ms | app | Note Defence canvas | exists (internal) |
| `groove.difficulty` | Echo difficulty | Controls remembered phrase length, density, and syncopation without displaying future hits. | Easy | app | Games › GROOVE Echo | exists |
| `groove.mode` | GROOVE mode | Beat Practice teaches named subdivision phrases; Echo tests memory; Free drums gives unscored input feedback. | Beat Practice | app | GROOVE mode dropdown | exists |
| `groove.inputMode` | Percussion input | Use three touch pads, a computer-keyboard map, gated microphone onsets, or three MIDI drum notes. Microphone scores combined timing only. | Touch pads | app | GROOVE input dropdown, pads and visual trails | exists |
| `groove.practicePattern` | Practice phrase | Named rhythm course. Pear = quarter; Lemon = two eighths; Coconut = two sixteenths plus an eighth; Watermelon = four sixteenths; also includes count-through rests and triplets. | Coconut coconut | app | GROOVE Beat Practice word cards and phrase generator | exists |
| `groove.beatLab.recommendationMode` | Rhythm recommendation | Prefer new curriculum coverage or the least-developed rhythm family. | Build coverage | app | Rhythm Assessment and Beat Lab next-step recommendation | exists |
| `groove.pulse.bpm` | Pulse tempo | Tempo for the audible guide and silent pulse attempt. Per-tool override of `groove.bpm` that keeps its own default (Shared = follow the GROOVE tempo). | 80 BPM | app | GROOVE Pulse Gap | exists |
| `groove.pulse.silentBars` | Silent bars | Bars tapped after the one-bar click guide disappears. | 2 | app | GROOVE Pulse Gap | exists |
| `groove.pulse.best` | Pulse best | Removed 2026-12-09: migrated into `scores.best` as `pulseGap` (`lib/scoreKeys.ts`). | — | app | GROOVE Pulse Gap card/result | removed (migrated) |
| `groove.practiceLayer` | Practice parts | Perform the kick phrase alone, with an eighth-note hi-hat, or with hi-hat and snare backbeats. | Kick phrase | app | Beat Practice generator, playback, pads and scoring | exists |
| `groove.practiceTiming` | Practice timing | Follow a sounding quarter-note guide at the written tempo or answer freely with tempo-fitted proportional scoring. | Follow the pulse | app | Beat Practice player turn and scoring | exists |
| `groove.keyboardMap` | Keyboard drum map | Computer keys assigned to kick, snare and hi-hat in that order. | F / J / K | app | Beat Practice/Echo/Free drums keyboard input and pad labels | exists |
| `groove.bpm` | GROOVE tempo | Tempo of the phrase, count-ins and Beat Practice pulse. Shared rhythm-game tempo: `groove.beatLab.bpm` and `groove.pulse.bpm` override it. Kept separate: `practice.scale.defaultBpm` (scale fallback when no looper tempo), the Library content tempos and `pocket.songBpm`. | 92 BPM | app | GROOVE Practice/Echo controls | exists |
| `games.adaptChallenge` | Adapt challenge | Games get harder after strong rounds (GROOVE Echo also easier after failed ones). Shared: `pitchCatcher.autoAdvance` and `groove.autoAdvance` follow it unless set. | on | app | Settings › Games | exists |
| `groove.timingToleranceMs` | Rhythm timing window | Maximum early/late match distance; own-tempo modes scale it with the fitted answer tempo. | 140 ms | app | GROOVE Practice/Echo/Beat Lab scoring | exists |
| `groove.latencyOffsetMs` | Rhythm latency offset | Subtracted from every Beat Lab hit to cancel constant input/output delay (mic, Bluetooth). Echo needs none (it times from your first hit). | 0 ms | app | Beat Lab grading | exists |
| `groove.beatLab.beatId` | Beat type | Last chosen Beat Lab beat type. | Steady quarters | app | Beat Lab picker | internal |
| `groove.beatLab.bpm` | Beat Lab tempo | Metronome tempo; choosing a beat type sets its suggested tempo. Per-tool override of `groove.bpm` that keeps its own default (Shared = follow the GROOVE tempo). | 80 BPM | app | Beat Lab | exists |
| `groove.beatLab.bars` | Bars per attempt | Pattern repeats per graded attempt. | 4 | app | Beat Lab | exists |
| `groove.beatLab.demo` | Play a demo first | Hear the beat once before the count-in. | on | app | Beat Lab | exists |
| `groove.beatLab.metronome` | Beat Lab metronome | Throughout / count-in only / off. | Throughout | app | Beat Lab | exists |
| `groove.beatLab.showPattern` | Show the pattern | Static grid always, before start only, or never. No playhead ever. | Always | app | Beat Lab pattern grid | exists |
| `groove.beatLab.gradeStyle` | Grade style | Letters A–E or the app's score bands; the 0–100 score always shows. | Letters | app | Beat Lab result | exists |
| `groove.beatLab.gradeA` / `gradeB` / `gradeC` / `gradeD` | Grade thresholds | Minimum scores for A/B/C/D; below D is E. Beat Lab only (Pulse Gap uses the shared `scores.band*` since 2026-12-09). | 90 / 80 / 70 / 60 | app | `letterFor()` | internal |
| `groove.beatLab.greatMs` | “On time” window | A hit within this many ms counts as on time in the result timeline; outside it is early/late. | 45 ms | app | Beat Lab timeline | internal |
| `groove.beatLab.tempoStep` | Tempo step | BPM change for the Slower/Faster buttons. | 8 | app | Beat Lab result | internal |
| `groove.beatLab.best` | Best per beat | Removed 2026-12-09: migrated into `scores.best` as `beatLab:<beatId>` (`lib/scoreKeys.ts`). | — | app | Beat Lab picker/result | removed (migrated) |
| `groove.micMinLevelDb` | Microphone noise gate | Reject acoustic attacks quieter than this level. Raising toward −6 dB filters more background noise. | −24 dBFS | app | GROOVE microphone input | exists |
| `groove.micMinRiseDb` | Attack contrast | Reject acoustic sounds that do not rise sharply enough over the recent background. | 18 dB | app | GROOVE microphone input | exists |
| `groove.midiKickNote` | External kick note | MIDI note mapped to the kick. Was `groove.midiLowNote` (stored values migrate). | 36 (GM kick) | app | GROOVE external MIDI input | exists |
| `groove.midiSnareNote` | External snare note | MIDI note mapped to the snare. Was `groove.midiHighNote` (stored values migrate). | 38 (GM snare) | app | GROOVE external MIDI input | exists |
| `groove.midiHatNote` | External hi-hat note | MIDI note mapped to the hi-hat. | 42 (GM closed hi-hat) | app | GROOVE external MIDI input | exists |
| `groove.autoAdvance` | Echo: adapt challenge | Scores of 80+ get harder, scores below 55 get easier, and the middle band stays unchanged. Per-tool override of `games.adaptChallenge` (stored null = follow it). | follows `games.adaptChallenge` (on) | app | GROOVE Echo progression/result | exists |
| `groove.continuous` | Keep going | Automatically starts another Echo phrase after each result. | on | app | GROOVE Echo controls | exists |
| `groove.failureThreshold` | Easier below | Scores below this value make the next round easier. Always kept below `groove.successThreshold`: an edit is clamped against it (`ORDERED_SETTINGS` in appSettings.ts). Kept separate from `scores.band*`: these drive round-to-round progression, not how a score is labelled. | 55 | app | internal GROOVE progression | exists |
| `groove.successThreshold` | Harder at | Scores at or above this value make the next round harder. Always kept above `groove.failureThreshold` (clamped). | 80 | app | internal GROOVE progression | exists |
| `groove.nextRoundDelayMs` | Next-round pause | Time the result remains visible before continuous Echo starts again. | 1800 ms | app | internal GROOVE timing | exists |
| `groove.bestScores` | Echo best scores | Removed 2026-12-09: migrated into `scores.best` as `grooveEcho:<difficulty>` (`lib/scoreKeys.ts`). | — | app | GROOVE Echo result | removed (migrated) |

## Steady-note tools (exists: `src/session/hold.ts`; Scales Wait mode, Tuner & range › Steady; REQUESTS_2026-12-09 #2, #15)

Clarity is the shared `pitch.minClarity` and freshness is `pitch.staleMs`. Wait and Steady have separate hold times but both follow `pitch.matchToleranceCents` for their target-note band unless a tool override is stored.

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `practice.scale.pace` | Pace | Tempo: add the scale to your references and sing it in time (scored in Sing it back). Wait: sing it on the card; each note waits until you hold it in tune. | Tempo | app | Scale exercise card | exists |
| `practice.scale.waitHoldMs` | Wait: hold time | How long each note must be held in tune before Wait mode moves on. | 1000 ms | app | Scale Wait run | exists (advanced) |
| `practice.scale.waitToleranceCents` | Wait: in-tune range | Cents from the note that still count as holding it. Per-tool override of `pitch.matchToleranceCents`; stored null follows the shared Medium live-hold value. Existing stored values migrate. | shared (25 ¢) | app | Scale Wait run | exists (advanced) |
| `practice.scale.waitAnyOctave` | Wait: any octave | Accept the right note in any octave, not only the written one. | Off | app | Scale Wait run | exists (advanced) |
| `practice.scale.waitPlayNote` | Wait: play each note | Play each note when it becomes the target. | On | app | Scale Wait run | exists (advanced) |
| `tuner.steady.minHoldMs` | Steady: shortest hold | Shortest random hold before the target changes. | 1000 ms | app | Tuner & range › Steady | exists (advanced) |
| `tuner.steady.maxHoldMs` | Steady: longest hold | Longest random hold before the target changes. | 5000 ms | app | Tuner & range › Steady | exists (advanced) |
| `tuner.steady.toleranceCents` | Steady: in-tune range | Cents from the target that still count as holding it; drifting out restarts that hold. Per-tool override of `pitch.matchToleranceCents`; stored null follows the shared Medium live-hold value. Existing stored values migrate. | shared (25 ¢) | app | Tuner & range › Steady | exists (advanced) |
| `tuner.steady.maxLeapSemitones` | Steady: largest jump | Largest step between targets; targets stay inside the saved voice range. | 7 | app | Tuner & range › Steady | exists (advanced) |
| `tuner.steady.playTarget` | Steady: play each target | Play each new target note. | On | app | Tuner & range › Steady | exists (advanced) |
| `tuner.steady.showStats` | Steady: show steadiness numbers | Live pitch averaged over `practice.scoring.residualSmoothMs`, and per note its median offset and wobble from the contour evaluator (`session/steadyStats.ts`); a session line after Stop. No failure either way. | On | app | Tuner & range › Steady | exists (advanced) |
| `score.loopSlowdownPercent` | Slow down each loop by | Each repeat of a looped selection plays Listen and the click this many percent of the score's tempo slower (the follower follows the player). 0 = off. | 0 | app | Play along › Play along options; Listen; the click while following | exists (advanced) |
| `score.loopSlowdownFloorPercent` | Slow down no further than | The slowest tempo (percent of the score's) slowing down per loop reaches. | 50 | app | Play along › Play along options | exists (advanced) |
| `score.falling.handColors` | Falling notes: colour by hand | Two-staff parts: upper-staff bars take the right-hand colour, lower-staff bars the left-hand colour (instead of note colours). | On | app | Play along › Falling notes | exists (advanced) |
| `score.falling.rightHandColor` | Right hand (upper staff) | Bar colour for the upper staff when colouring by hand. | #4f9cf9 | app | Play along › Falling notes | exists (preferences) |
| `score.falling.leftHandColor` | Left hand (lower staff) | Bar colour for the lower staff when colouring by hand. | #f2994a | app | Play along › Falling notes | exists (preferences) |
| `preview.noteSeconds` | Note preview length | Length of a single played note (was Pitch Catcher's hard-coded 0.9 s). | 0.9 s | app | Pitch Catcher, Scales Wait, Steady | exists (advanced) |

## Navigation, layout density and score bands (see [navigation](../navigation/README.md), [COHESION.md](../navigation/COHESION.md))

| Setting | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `nav.tabOpensTo` | Tabs open to | What a top tab shows when you switch back to it: the page you left, or its home page. | Where I left off | app | `src/nav/navStore.ts` (`tabOpensTo` getter), top tabs | registered |
| `nav.retapTabGoesToHub` | Click a tab again to go home | Clicking the tab you are already on returns to its home page. | on | app | Top tabs (`src/App.tsx`), `NavStore.selectTab` | registered |
| `nav.letterShortcuts` | Letter shortcuts | Single-letter page shortcuts (H to hear in Theory, / to search the wiki). Shared: `practice.theory.letterShortcuts` and `wiki.letterShortcuts` follow it unless set. | on | app | Settings › General › Navigation | exists |
| `nav.escGoesBack` | Esc goes back | Esc goes back one page when no panel, menu, editor, selection or full-screen view is open. ⌘[ always goes back. | on | app | `src/components/Shortcuts.tsx`, `back` in `src/lib/shortcuts.ts` | registered |
| `nav.escAction` | Esc on a page | What Esc does with nothing open on a page with widgets: show the page dashboard (widgets, page settings, keys, Back) or go back (when `nav.escGoesBack` is on). Pages without widgets always go back. | Page dashboard | app | `src/widgets/escDashboard.ts`, `escGoesBack` in `src/components/Shortcuts.tsx` | registered |
| `nav.showContinueCard` | Show Continue card | One Continue card for the last activity in each populated Practice view (Sing, Play and Read). | on | app | `HubContinue` (`src/nav/Hub.tsx`), `src/nav/lastActivity.ts` | registered |
| `practice.hub.view` | Practice opens on | Which view the Practice home shows: Sing, Play, Read or All. Remembers the last one picked (REQUESTS #20). | All | app | Practice home view switch (`src/workspaces/PracticeHub.tsx`), catalog views (`src/nav/catalog.ts`) | registered |
| `practice.hub.kinds` | Practice shows | Which card kinds the Practice home lists: Tools, Games, Widgets. None = all. Set by the filter buttons. | all three | app | Practice home filters (`src/workspaces/PracticeHub.tsx`) | registered |
| `practice.hub.searchAllViews` | Search every view | Practice home search looks across Sing, Play and Read (off: only the view shown). | on | app | `galleryEntries` (`src/nav/catalog.ts`), Practice home search | registered |
| `practice.hub.groupByKind` | Group Practice cards by kind | Tools, Games and Widgets in their own sections on the Practice home (off: one grid in table order). | on | app | Practice home (`src/workspaces/PracticeHub.tsx`) | registered |
| `nav.practiceLiveWidgets` | Live tuner on every Practice page | Also show the tuner, live chord and live pitch panels under Practice activities. | off | app | Practice pages; Tuner & pitch page | registered |
| `ui.density.make` | Density: Play and Produce | Spacing and control size on Play and Produce. | Compact | app | `data-density` on the workspace root; tokens in `src/styles.css` | registered |
| `ui.density.train` | Density: Practice, Games and Library | Spacing and control size on Practice, Games and Library. | Comfortable | app | `data-density` on the workspace root; tokens in `src/styles.css` | registered |
| `scores.bandGreat` | Score: great from | Scores at or above this show as Great everywhere (practice, sheet music, games). Replaces the separate 85 / 90 / 90 cut-offs. | 85 | app | `scoreBand()` (`src/lib/scoreBand.ts`), `ScoreBadge` | registered |
| `scores.bandGood` | Score: good from | Scores at or above this (below Great) show as Good. Replaces 65 / 60 / 70. | 65 | app | `scoreBand()`, `ScoreBadge` | registered |
| `scores.bandFair` | Score: fair from | Scores at or above this (below Good) show as Fair; lower shows as Work on it. | 40 | app | `scoreBand()`, `ScoreBadge` | registered |
| `library.scaleBpm` / `library.chromaticBpm` | Scale course tempo | Written tempo (1× speed) of built-in scale and chromatic courses. | 84 / 72 BPM | app | `src/library/scales.ts` | internal (registry default only) |
| `library.melodyBpm` | Melody tempo | Default written tempo of bundled melodies. | 92 BPM | app | `src/library/melodies.ts` | internal |
| `library.referenceBpm` | Reference tempo | Tempo used for a reference recorded without a click. | 80 BPM | app | `src/library/catalog.ts` | internal |
| `library.recentCap` | Recent items | How many recently opened library items are kept. | 20 | app | `src/library/recent.ts` | internal |
| `library.chordRootOctave` | Chord preview register | Written octave used for a root-position chord before inversions are derived. | 4 | app | `src/library/chords.ts`; Library; Theory | internal |
| `library.chordPreviewSeconds` | Chord preview length | How long simultaneous chord tones sound in Library and Theory previews. | 1.2 s | app | Library; Theory | internal |
| `library.rhythmPreviewBpm` | Beat preview tempo | Fallback tempo when a Library rhythm entry has no tempo. | 90 BPM | app | Library rhythm item preview | exists (preferences) |
| `library.rhythmPreviewBars` | Beat preview bars | Target preview length; a longer authored pattern still plays once through. | 2 bars | app | Library rhythm item preview | exists (preferences) |
| `library.highlight` | Featured Library item | Choose a featured item per launch, deterministically per local day, or turn it off. | Per day | app | Library home | exists (preferences) |
| `library.wikiSection` | Theory wiki in the Library | Library home shows the Theory wiki section (categories, learning path) and wiki articles matching a Library search. | on | app | Library home (`src/library/LibraryTab.tsx`) | exists (preferences) |
| `wiki.defaultCategory` | Wiki opens on | Category the Theory wiki index shows when opened without an article (all, or one of the seven categories). | All categories | app | Theory wiki index (`src/wiki/WikiPage.tsx`) | exists (preferences) |
| `wiki.audioExamples` | Wiki sound examples | Shows the listen (play) blocks in wiki articles; off keeps articles silent. | on | app | Theory wiki articles | exists (preferences) |
| `wiki.termLinkTarget` | Music terms open | Clicking a glossary term outside the wiki opens its article in the side explanation panel, or navigates to the article in the wiki. Inside the wiki, terms always open in place. | In the side panel | app | `src/explain/Term.tsx`, explanation panel | exists (preferences) |
| `wiki.focusPractice` | Practise links focus the tool | A wiki “Practise this” link also applies the article's focus settings (Theory pools, key) before opening the tool. Off opens the tool with the learner's own settings. | on | app | `src/wiki/practiceLinks.ts` | exists (preferences) |
| `wiki.letterShortcuts` | Wiki letter shortcuts | Single-key wiki shortcuts: / search, [ ] back/forward, I index, P practise, R related. Per-tool override of `nav.letterShortcuts` (stored null = follow it). | follows `nav.letterShortcuts` (on) | app | Theory wiki page keys | exists (preferences) |
| `wiki.pathProgress` | Learning path progress | Internal state: learning-path steps the learner checked off (`<pathId>:<step>`). Not in the registry list (like `library.recent`). | none | app | Theory wiki learning path | internal |

## Bug/note reports (exists: `src/feedback/`; see [product-backlog](../product-backlog/README.md#in-app-bug-and-feature-inbox))

| Setting | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `feedback.showButton` | Show the Report button | A bug button in the top bar opens a quick note box. ⌘B opens it either way. Each note is saved with the page you were on. | on | app | Top bar (`src/App.tsx`); `ReportBox` (`src/feedback/ReportBox.tsx`) | exists |
| `feedback.submitKey` | Send a report with | Enter sends at once (Shift+Enter for a new line), or ⌘Enter sends and Enter makes new lines. | Enter | app | Report box textarea | exists |
| `feedback.keepOpen` | Keep the box open after sending | Clear the note and stay open for the next one, instead of closing. | off | app | Report box | exists |
| `feedback.recentClicks` | Recent clicks to include | How many of the last pressed controls (labels only) are listed with each report. 0 leaves them out. | 5 | app | `trackRecentClicks` (`src/feedback/report.ts`) | exists (advanced) |

## Visuals and theme (proposed; see [visualization](../visualization/README.md))

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `theme.mode` | Theme | Light, dark, or follow the system. | System | app | Whole app | exists |
| `ui.pageWidth` | Page width | Fill window (pages grow with the window, incl. full screen), or cap at 1600 / 1100 px, centred. Applied as `--page-max`. | Fill window | app | Page containers: main, banners, Practice hub, Library, Games, Theory | exists |
| `theme.pitchReactive` | Pitch-reactive colors | Tint the app's accent colors with the note you're singing. | off | app | App accents/background | exists |
| `theme.pitchReactiveStrength` | Reactive color strength | How strongly pitch-reactive colors tint the app. | 0.35 | app | App accents | exists |
| `notes.colorMap` | Note colors | The color for each of the 12 note names. | Hue wheel, C = red (PENDING: tuned palette) | app | Pitch curve, piano roll, staff, loop rings, tuner | exists |
| `notes.accuracyEncoding` | Accuracy shading | How accuracy and stability show on note colors: brightness, saturation or opacity. | Saturation | app | Same as note colors | exists |
| `view.loopRingLayers` | Layer rings | Show each loop layer's loudness as its own ring around the track circle. | on | app | Track card ring | exists |
| `view.loopRingBins` | Layer ring resolution | Number of equal loop slices in each compact per-layer peak summary. Fixed as part of the engine/frontend wire contract. Engine constant `LAYER_SUMMARY_BINS` (looper/mod.rs); not a user setting. | 128 | app | Track card ring | exists (engine) |
| `view.loopRingTicks` | Beat and bar ticks | Show beat and bar marks around the loop circle. | on | app | Track card ring | exists |
| `view.playheadEmphasis` | Playhead highlight | Brighten and enlarge the part of the loop being played. | on | app | Track card ring | exists |
| `view.timingReadout` | Timing readout | After each take, show how far your hits landed from the beat. | on | app | Track card | exists |
| `notation.gridSubdivision` | Notation grid | How finely sung timing is rounded for the staff: steps per beat. 4 rounds to sixteenth notes in 4/4; 2 to eighths (cleaner but less exact). | 4 | app | Staff view | exists |
| `notation.meter` | Time signature | Time signature for the staff. Automatic uses the take's beat grid when it has one; otherwise it guesses 4/4, 3/4 or 6/8 from where the long notes fall. | Automatic | app | Staff view | exists |
| `notation.keySignature` | Key signature | Key signature for the staff. Automatic estimates the key from the notes and spells sharps or flats to match. | Automatic | app | Staff view | exists |
| `notation.clef` | Clef | Clef for the staff. Automatic picks the one that needs the fewest ledger lines; tenor-range voices get the treble clef with an 8 below. | Automatic | app | Staff view | exists |
| `notation.colorNotes` | Colored staff notes | Color notes on the staff with the note colors, shaded by accuracy. Off shows plain black-and-white notation. Shared: Theory's staff (`practice.theory.staff.noteColors`) follows it unless set there. | off | app | Staff view; Theory staff | exists |
| `notation.minNote` | Shortest staff note | Sung notes shorter than this are treated as pitch wobble and merged into the note next to them. | 32nd | app | Staff view | exists |
| `notation.minRest` | Shortest staff rest | Gaps between sung notes shorter than this are held over by the earlier note instead of showing as rests. | Eighth | app | Staff view | exists |
| `notation.scale` | Staff size | How large staff notation is drawn. Kept separate from `practice.theory.staff.size` (a small/medium/large panel preset inside Theory's resizable panels) and `score.zoom` (a live zoom of a whole page of score): three different views, each sized for its layout. | 1.25 | app | Staff view | exists |

## Looper limits (exists: `LooperConfig`, engine; set via `set_looper_config`, applied at next audio start)

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `looper.poolLayers` | Layer memory | How many loop layers all tracks can hold together. Each layer reserves memory for the longest loop. | 32 | app | "Loop memory" in diagnostics; layer-limit notice | exists (not in UI) |
| `looper.maxLayersPerTrack` | Layers per track | The most layers (base take plus overdubs) one track can hold. | 16 | app | Track layer count | exists (not in UI) |
| `looper.maxLoopSeconds` | Longest loop | The longest loop you can record. Longer loops use more memory per layer. | 30 s | app | (none) | exists (not in UI) |
| `looper.memoryLimitBytes` | Memory guard | Refuses layer settings that would reserve more than this. | 512 MB | app | Start-audio error | exists (not in UI) |
| `view.loopRingFloorDb` | Layer ring floor | Quietest level drawn on the layer rings; louder parts reach further out. | −48 dBFS | app | Track card layer rings | exists (constant `LAYER_RING_FLOOR_DB`, not in UI) |
| `widgets.hidden` (retired) | Hidden widgets | Folded into `widgets.layouts` on load (2026-12-09, REQUESTS #6); the old `practice:<widget>` keys map to the new pages. | — | app | `src/widgets/pageLayout.ts` `migrateLegacyLayouts` | retired |
| `practice.scale.instrument` | Scale sound | The instrument used when you play a scale or reference to hear it. More instruments are coming. | Piano | app | Scale card "Play"; reference "Play" | exists |
| `audio.previewVolume` | Preview volume | Volume of scales and references played to hear them (not recorded into loops). | 0.5 | app | Scale/reference playback | exists |
| `audio.previewThroughEngine` | Play previews on the output device | Scales and references play with the sampled piano (Salamander Grand) on the chosen output device, mixed after the loops and never recorded. Off, or while audio is stopped: the synthesized Web Audio piano on the system default output. | on | app | Scale/reference playback; games' note previews | exists |
| `practice.startNote.minClarity` | Start note clarity | How clear a sung note must be for "Start from my note". Per-tool override of `pitch.minClarity` (stored null = follow it). Overrides it at 0.85. | 0.85 | app | Scale card | exists (internal) |
| `practice.startNote.centerToleranceCents` | Start note centring tolerance | How far (cents) the sung pitch may sit from the nearest semitone centre while captured. Per-tool override of `session.hold.centerToleranceCents` (stored null = follow it). Former `maxDriftCents` values migrate. | follows (35 ¢) | app | Scale card | exists (internal) |
| `practice.startNote.holdMs` | Start note hold | How long (ms) to hold the note for "Start from my note". Per-tool override of `session.hold.holdMs` (stored null = follow it). | follows (600 ms) | app | Scale card | exists (internal) |
| `view.livePitchPanel` | Live pitch panel | Show the tuner and pitch curve beside the tracks in Studio. Pitch analysis only runs while something needs it (this panel, Practice Lab, Games, or pitch-reactive colors). | off | app | Studio "Live pitch" toggle; tuner, pitch curve | exists |
| `practice.scale.followRange` | Fit scales to my range | When you pick a key, start the scale in the octave that fits the range from the Range Finder (Games tab). | on | app | Scale card octave; "Fit my range" buttons | exists |
| `looper.timing.windowFrames` | Timing energy window | Frames in each RMS window while scanning a completed layer for attacks. | 64 frames | app | Track Details timing readout | exists (engine internal) |
| `looper.timing.minimumRms` | Timing minimum energy | Minimum RMS required for a completed-layer attack. | 0.02 | app | Track Details timing readout | exists (engine internal) |
| `looper.timing.riseRatio` / `releaseRatio` | Timing onset shape | Required RMS rise to mark an attack and fall before another can arm. | 2.0 / 0.6 | app | Track Details timing readout | exists (engine internal) |
| `looper.timing.minimumSpacingMs` | Timing hit spacing | Minimum distance between detected attacks. | 80 ms | app | Track Details timing readout | exists (engine internal) |
| `looper.timing.maxHits` | Timing hit limit | Maximum attack offsets carried in one layer-timing event. | 32 | app | Track Details timing readout | exists (engine internal) |
| `looper.timing.wholeBeatToleranceFrames` | Whole-beat tolerance | Maximum period mismatch allowed before beat-relative timing is withheld. | 1 frame | app | Track Details timing readout | exists (engine internal) |

## Sound library and instruments (proposed; see [sound-library](../sound-library/README.md))

Instrument patches store their resolved articulation values in the project.
These registry entries supply defaults and safety/resource policy for newly
created or imported sounds.

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `library.importStorage` | Imported sound storage | Copy imported audio into the local VoiceLoop library, or reference its current file location. Copying is safer if the original moves. | Copy into library | app | Library › Import | proposed |
| `library.projectEmbedPolicy` | Keep project sounds portable | Which used sounds are copied into a saved project: all, non-factory only, or references only. References only may create missing sounds on another device. | Embed non-factory sounds | app | Preferences › Library; Save/portable export summary | proposed |
| `library.autoAnalyze` | Analyze new sounds | Generate waveform peaks, duration, loudness and a pitch/root-note suggestion after recording or import. Suggestions retain confidence and never rewrite audio. | on | app | Record/Import sound progress; Library details | proposed |
| `instrument.ringDefault` | Ring / Linger | Friendly starting amount for how long a newly created instrument continues while held or after release. Each instrument preset maps this macro to its natural tail, sustain loop and envelope; reverb remains separate. | 50% | track | Compact instrument track; Details › Shape | proposed |
| `instrument.playbackModeDefault` | New sample behavior | Starting playback rule for an unmapped imported sample: One-shot, Gated, Natural, Sustain loop, or Latch. Drum-kit templates override this per pad. | One-shot | track | New Sample; Details › Shape | proposed |
| `instrument.attackMsDefault` | New instrument attack | Starting fade-in time for a newly created sampler instrument. Instrument presets may override it. | 2 ms | track | Details › Shape › Envelope | proposed |
| `instrument.decayMsDefault` | New instrument decay | Time from attack peak to the sustain level for a newly created sampler instrument. | 0 ms | track | Details › Shape › Envelope | proposed |
| `instrument.sustainDefault` | New instrument sustain | Level held after decay while a sustain-capable note remains on. A one-shot or naturally decaying sample may still become silent. | 100% | track | Details › Shape › Envelope | proposed |
| `instrument.releaseMsDefault` | New instrument release | Fade time after Note Off for a newly created sampler instrument. | 60 ms | track | Ring/Linger macro; Details › Shape › Envelope | proposed |
| `instrument.sustainLoopCrossfadeMs` | Sustain-loop smoothing | Crossfade at loop boundaries so a held sample repeats without clicking. | 20 ms | track | Sustain-loop editor | proposed |
| `instrument.maxVoices` | Instrument polyphony | Most sample/synth voices one instrument track may sound at once. The engine preallocates them and steals a voice at the limit. | 32 | app | Instrument diagnostics; Advanced › Voice behavior | proposed |
| `instrument.voiceStealPolicy` | At the voice limit | Which voice ends when polyphony is full. Prefer already-released/quiet voices before the oldest held voice. | Released, then quietest | app | Advanced › Voice behavior | proposed |
| `instrument.maxHeldSeconds` | Longest held note | Optional safety timeout for latch or sustain-loop notes. Off permits a note to continue until Note Off, unlatch, Stop/All Notes Off, or voice stealing. | Off (unlimited) | app | Advanced › Voice behavior; stuck-note warning | proposed |

## PRODUCE engine (exists: `crates/voiceloop-engine/src/arrangement.rs`, `voiceloop-project/src/arrangement.rs`; see [produce](../produce/README.md))

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| (engine) `arrangement::ARRANGEMENT_DECLICK_FRAMES` | Arrangement start/stop fade | Fade when arrangement playback starts or stops, so starting inside a region or stopping never clicks. Not user-facing. | 64 frames | app | PRODUCE play/stop | exists (engine internal) |
| (engine) `arrangement::MAX_SCHEDULED_REGIONS` | Audible region limit | Most audible regions one playback schedule holds. Not user-facing. | 4096 | project | PRODUCE playback | exists (engine internal) |
| (project) `arrangement::MAX_PEAK_BINS` | Asset waveform resolution | Peak bins stored per asset for drawing regions (part of the engine/UI contract). | 1024 | project | PRODUCE region waveforms | exists (engine internal) |
| (engine) bounce format | Bounce format | `arrangement_bounce` writes mono 24-bit WAV at the arrangement rate. PENDING: a user choice like the export options. | mono, 24-bit | app | PRODUCE Bounce | exists (engine internal) |
| (engine) capture repeats range | Bring-in repeats | Loop cycles one captured region spans (clamped). The UI default lives in its own `produce.*` setting. | 1..1024 | session | PRODUCE browser "Bring in from Play" | exists (engine internal) |

## PRODUCE (exists: `src/produce/`; see [produce](../produce/README.md))

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `produce.snap` | Snap | Where moved, trimmed and split edits land: whole bars, beats, eighth or sixteenth notes, or anywhere (Off). | Beat | app | PRODUCE toolbar › Snap; region drag/trim/split, ruler seek, arrow-key nudge | exists |
| `produce.zoom` | Timeline zoom | How wide one second of the arrangement is, in pixels. | 80 px/s | app | PRODUCE toolbar › zoom in/out/fit; `=` / `-` / `Z` | exists |
| `produce.zoomStep` | Zoom step | Zoom in and out multiply or divide the zoom by this. | 1.5 | app | Zoom buttons and keys | internal |
| `produce.trackHeight` | Lane height | Height of each arrangement lane, in pixels. | 88 px | app | Lane headers and lanes | exists |
| `produce.followPlayhead` | Follow playhead | Scroll the timeline to keep the playhead in view while playing. | on | app | PRODUCE toolbar › Follow; `F` | exists |
| `produce.defaultRepeats` | Bring-in repeats | How many loop cycles a looper track fills when you bring it in from PLAY. | 4 | app | Browser › PLAY tracks › Repeats | exists |
| `produce.bringInPerLayer` | Bring in each layer | Bring each overdub layer in as its own lane instead of one mixed lane per track. | off | app | Browser › PLAY tracks › Mixed / Per layer | exists |
| `produce.bringInAtPlayhead` | Bring in at playhead | Place brought-in loops at the playhead (off: at the start of the song). | on | app | Browser › PLAY tracks › At playhead | exists |
| `produce.regionColorMode` | Region colors | Color regions by their lane, by the PLAY track they came from, or plainly. | Lane | app | Regions | exists |
| `produce.waveformStyle` | Waveform style | How region waveforms are drawn (filled, outline, or off). | Filled | app | Regions | exists |
| `produce.mixerVisible` | Show mixer | Show the mixer (a channel strip per lane) under the timeline. | off | app | PRODUCE toolbar › Mixer | exists |
| `produce.browserVisible` | Show browser | Show the browser (PLAY tracks and project audio) beside the timeline. | on | app | PRODUCE toolbar › Browser | exists |
| `produce.inspectorVisible` | Show inspector | Show the inspector for the selected region or lane. | on | app | PRODUCE toolbar › Inspector | exists |
| `produce.bounceLoopRange` | Bounce the loop range | Bounce only the loop range when one is set (off: the whole arrangement). | off | app | PRODUCE toolbar › Bounce | exists |
| `produce.syncDebounceMs` | Arrangement sync delay | Edits are sent to the engine (`arrangement_set`) after this many ms without another edit. | 150 ms | app | `src/produce/arrangementStore.ts` | internal |
| `produce.undoDepth` | Undo steps | How many arrangement edits Undo remembers. | 200 | app | PRODUCE undo/redo | internal |
| `produce.minRegionMs` | Shortest region | Trimming never makes a region shorter than this many ms. | 10 ms | app | Region trim, split | internal |
| `produce.nudgeMs` | Nudge step | Arrow keys move a selected region by this many ms when Snap is Off. | 10 ms | app | Region keyboard nudge | internal |
| `produce.edgeHandlePx` | Edge handle width | Width of the trim zone at a region's edges, in pixels. | 8 px | app | Region trim handles | internal |
| `produce.tailBars` | Space after the end | Empty bars shown after the last region. | 8 | app | Timeline width | internal |
| `produce.headerWidth` | Lane header width | Width of the lane headers, in pixels. | 232 px | app | Lane headers | internal |
| (const) `LANE_PALETTE` | Lane colors | Colors offered by the lane color picker for a lane with no color of its own (mirrors the `--track-1..8` tokens; a lane with `color: null` follows the theme). | Track palette | app | Lane header color, regions, mixer | internal |

## Effects (exists: `src/effects/`; see [effects](../effects/README.md))

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `effects.maxPerTrack` | Filters per track | Most filters one track (or lane) can hold; the engine reserves `MAX_EFFECTS_PER_TRACK` (8). | 8 | app | Add filter button (disabled at the limit), paste | internal |
| `effects.pasteMode` | Paste filters | Pasting adds the copied filters after the track's own (append) or replaces its chain. | Add to the end | app | Settings › Effects; effect context menu, ⌘V | exists |
| `effects.boxLayout` | Filter boxes | Filter boxes under a PLAY track card's controls, or beside them. | Below | app | Settings › Effects; PLAY track cards | exists |
| `effects.controlStyle` | Filter controls | Knobs (drag up/down, arrow keys) or sliders for filter parameters. | Knobs | app | Settings › Effects; every effect box | exists |
| `effects.stemsWet` | Stems include filters | Exported stems rendered with each track's chain (on) or dry; sent as `RenderOptions.wet`. Mixdown and bounce always include filters. | on | app | Settings › Effects; Project › Stems… | exists |
| `effects.presets` | Filter presets | Chains saved with "Save chain as preset" (`{ id, name, chain }[]`). Built-in presets live in `src/effects/presets.ts`. | none | app | Presets menu on every chain | exists |
| `effects.sendIntervalMs` | Filter drag update interval | While a control is dragged, `setTrackEffects` is sent at most this often (ms). | 30 ms | app | PLAY effect boxes | internal |
| `effects.echoTimeoutMs` | Filter edit confirm timeout | How long an edited chain is shown before falling back to the engine's copy when no snapshot confirms it (ms). | 1500 ms | app | PLAY effect boxes | internal |
| `effects.knobDragPixels` | Knob drag distance | Vertical drag (px) for a knob's whole range; Shift is 10x finer. | 160 px | app | Effect knobs | internal |
| (engine) `EFFECT_CROSSFADE_MS` | Filter change crossfade | When a track's chain changes structure (a filter added, removed, reordered, or a choice such as filter type changed), when its DSP is installed, and when a freeze swaps in the rendered layer, old and new sound crossfade over this long. Also how long a layer takes to move into or out of the chain's scope. | 10 ms | app | `crates/voiceloop-engine/src/looper/mod.rs` | internal |
| (engine) `PARAM_SMOOTH_MS` | Filter parameter glide | A changed continuous parameter glides to its new value over this long (no zipper noise). | 20 ms | app | `crates/voiceloop-dsp/src/chain.rs` | internal |
| (engine) `BYPASS_RAMP_MS` | Filter bypass ramp | Bypass, mix and chain-bypass changes ramp over this long; a fully bypassed filter is then skipped (bit-exact dry). | 10 ms | app | `crates/voiceloop-dsp/src/chain.rs` | internal |
| (engine) `FREEZE_FRAMES_PER_BLOCK` | Freeze render pace | Frames of a Freeze render done per audio callback (two passes around the loop). | 8192 | app | `crates/voiceloop-engine/src/looper/mod.rs` | internal |
| (engine) `DELAY_MAX_MS` | Longest delay | The delay buffer size; synced delays are clamped to it. | 2000 ms | app | `crates/voiceloop-dsp/src/fx.rs` | internal |
| (engine) `AUTO_FILTER_ENV_FULL_SCALE` | Auto-filter envelope sensitivity | Input level (linear peak) at which the envelope-driven auto filter reaches its full depth. | 0.25 (−12 dBFS) | app | `crates/voiceloop-dsp/src/fx.rs` | internal |
| (engine) `PHASER_SPAN_OCT` | Phaser sweep span | Octaves either side of the phaser centre at depth 1. | 2 | app | `crates/voiceloop-dsp/src/fx.rs` | internal |
| (engine) `REVERB_OUTPUT_GAIN` | Reverb level | Output gain of the reverb's wet signal. | 0.35 | app | `crates/voiceloop-dsp/src/fx.rs` | internal |
| (engine) `default_mix` | Default mix per kind | The engine's copy of `effects.<kind>.mix`: what a missing `mix` means. Delay 0.35, reverb 0.3, chorus/flanger/phaser 0.5, others 1. | per kind | app | `crates/voiceloop-dsp/src/spec.rs` | internal |

### Effect parameter defaults (`effects.<kind>.<param>`, generated from `EFFECT_DEFS`)

Every entry is an `internal` app setting: the value a new effect of that kind starts with. Ranges and defaults mirror the effects README parameter table; `mix` is the starting dry/wet.

| Kind | Settings (range, default) |
| --- | --- |
| Gain (Tone) | `effects.gain.mix` (0..1, 1); `effects.gain.gainDb` (-36..24 dB, 0) |
| Filter (Tone) | `effects.filter.mix` (0..1, 1); `effects.filter.type` (lowpass / highpass / bandpass / notch / lowshelf / highshelf / peak; lowpass); `effects.filter.cutoffHz` (20..20000 Hz, 1200); `effects.filter.q` (0.1..18, 0.707); `effects.filter.gainDb` (-24..24 dB, 0) |
| 3-band EQ (Tone) | `effects.eq3.mix` (0..1, 1); `effects.eq3.lowDb` (-24..24 dB, 0); `effects.eq3.lowHz` (40..800 Hz, 200); `effects.eq3.midDb` (-24..24 dB, 0); `effects.eq3.midHz` (200..8000 Hz, 1000); `effects.eq3.midQ` (0.2..8, 0.9); `effects.eq3.highDb` (-24..24 dB, 0); `effects.eq3.highHz` (1000..16000 Hz, 4000) |
| Noise gate (Dynamics) | `effects.gate.mix` (0..1, 1); `effects.gate.thresholdDb` (-90..0 dB, -50); `effects.gate.rangeDb` (-90..0 dB, -60); `effects.gate.attackMs` (0.1..50 ms, 1); `effects.gate.holdMs` (0..500 ms, 30); `effects.gate.releaseMs` (5..2000 ms, 120) |
| Compressor (Dynamics) | `effects.compressor.mix` (0..1, 1); `effects.compressor.thresholdDb` (-60..0 dB, -18); `effects.compressor.ratio` (1..20 ratio, 3); `effects.compressor.kneeDb` (0..24 dB, 6); `effects.compressor.attackMs` (0.1..200 ms, 10); `effects.compressor.releaseMs` (5..2000 ms, 120); `effects.compressor.makeupDb` (0..24 dB, 0) |
| Delay (Space) | `effects.delay.mix` (0..1, 0.35); `effects.delay.timeMs` (1..2000 ms, 375); `effects.delay.sync` (off / 1/4 / 1/8 / 1/8d / 1/16 / 1/4t; off); `effects.delay.feedback` (0..0.95, 0.35); `effects.delay.toneHz` (500..16000 Hz, 6000) |
| Reverb (Space) | `effects.reverb.mix` (0..1, 0.3); `effects.reverb.size` (0..1, 0.5); `effects.reverb.decaySec` (0.1..12 s, 1.8); `effects.reverb.damping` (0..1, 0.5); `effects.reverb.preDelayMs` (0..200 ms, 20) |
| Saturation (Character) | `effects.saturation.mix` (0..1, 1); `effects.saturation.driveDb` (0..36 dB, 12); `effects.saturation.mode` (soft / hard / tube / fold; soft); `effects.saturation.toneHz` (500..16000 Hz, 8000); `effects.saturation.outputDb` (-24..12 dB, -3) |
| Bitcrusher (Character) | `effects.bitcrusher.mix` (0..1, 1); `effects.bitcrusher.bits` (1..16 bits, 8); `effects.bitcrusher.downsample` (1..32, 4) |
| Auto filter (Movement) | `effects.autoFilter.mix` (0..1, 1); `effects.autoFilter.type` (lowpass / bandpass / highpass; lowpass); `effects.autoFilter.baseHz` (40..8000 Hz, 400); `effects.autoFilter.depthOct` (0..6 oct, 3); `effects.autoFilter.source` (lfo / envelope; lfo); `effects.autoFilter.rateHz` (0.05..20 Hz, 1); `effects.autoFilter.sync` (off / 1/1 / 1/2 / 1/4 / 1/8; off); `effects.autoFilter.q` (0.5..18, 4); `effects.autoFilter.envAttackMs` (1..200 ms, 10); `effects.autoFilter.envReleaseMs` (10..2000 ms, 200) |
| Chorus (Movement) | `effects.chorus.mix` (0..1, 0.5); `effects.chorus.rateHz` (0.05..5 Hz, 0.8); `effects.chorus.depthMs` (0..15 ms, 4); `effects.chorus.delayMs` (5..40 ms, 15); `effects.chorus.feedback` (0..0.9, 0) |
| Flanger (Movement) | `effects.flanger.mix` (0..1, 0.5); `effects.flanger.rateHz` (0.05..5 Hz, 0.3); `effects.flanger.depthMs` (0..8 ms, 2); `effects.flanger.delayMs` (0.1..10 ms, 1); `effects.flanger.feedback` (-0.95..0.95, 0.6) |
| Phaser (Movement) | `effects.phaser.mix` (0..1, 0.5); `effects.phaser.rateHz` (0.05..5 Hz, 0.5); `effects.phaser.stages` (2 / 4 / 6 / 8 / 12; 6); `effects.phaser.depth` (0..1, 0.8); `effects.phaser.feedback` (0..0.9, 0.5); `effects.phaser.centerHz` (100..4000 Hz, 800) |
| Tremolo (Movement) | `effects.tremolo.mix` (0..1, 1); `effects.tremolo.rateHz` (0.1..20 Hz, 5); `effects.tremolo.depth` (0..1, 0.6); `effects.tremolo.shape` (sine / triangle / square; sine); `effects.tremolo.sync` (off / 1/4 / 1/8 / 1/16; off) |
| Ring mod (Movement) | `effects.ringMod.mix` (0..1, 1); `effects.ringMod.freqHz` (1..4000 Hz, 220) |

## Assess theory trainer (exists: `src/theory/`; expansion: [music-theory](../music-theory/README.md))

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `practice.theory.clef` | Theory staff | Default to a grand staff, or focus generated questions on treble or bass. | Grand staff | app | Theory toolbar and notation | exists |
| `practice.theory.rangeLowMidi` | Theory low note | Inclusive lowest generated note for note reading/construction. | 43 (G2) | app | Question generator | exists |
| `practice.theory.rangeHighMidi` | Theory high note | Inclusive highest generated note for note reading/construction. | 77 (F5) | app | Question generator | exists |
| `practice.theory.keyboardNoteColors` | Color theory piano notes | Use the saved global C–B note palette for target, pressed, and played keys; off uses keyboard state colors. Per-tool override of `keyboard.noteColors` (stored null = follow it). Overrides it at On. | on | app | Theory › Piano panel | exists |
| `practice.theory.listening` | Listen to my playing | Follow notes played onscreen, through connected MIDI, or detected through the microphone in playable theory exercises. | off | app | Theory toolbar; scale and inversion practice | exists |
| `practice.theory.listenInput` | Theory listening input | Use exact MIDI notes or microphone-detected notes/chords for listening mode. | MIDI keyboard | app | Theory toolbar | exists |
| `practice.theory.micMinClarity` | Theory microphone clarity | How clear a microphone pitch must be before Theory accepts it as an answer. Per-tool override of `pitch.minClarity`; 0.7 preserves Theory's former hard-coded gate, while Shared follows the global value. | 0.7 | app | Theory microphone answers | exists (advanced) |
| — | Session score | Correct and answered counts reset when the Theory trainer is remounted. | 0 / 0 | session | Theory header | internal |
| `practice.theory.noteLetters` | Included note letters | Letter names A–G that may be used to generate written-note exercises; accidental selection is separate. | A, B, C, D, E, F and G | app | Theory settings; generated note questions | proposed |
| `practice.theory.accidentals` | Accidentals | Include naturals, sharps and/or flats; double accidentals are a later opt-in. | Naturals, sharps and flats | app | Theory settings; note/chord/scale generation | exists |
| `practice.theory.chordRoots` | Chord roots | Root spellings that may appear in chord and inversion exercises. | C, D, E, F, G, A and B with contextual accidentals | app | Theory settings; generated chords | exists |
| `practice.theory.chordQualities` | Chord qualities | Shared chord-catalog definitions (`data/chords.json` ids) that may appear: triads, suspended, sixth and seventh families. | Major, minor and diminished triads | app | Theory settings; generated chords and answer choices | exists |
| `practice.theory.inversions` | Inversions | Include root position and selected inversion positions. | Root, first and second | app | Theory settings; inversion exercises | exists |
| `practice.theory.chordPromptSurface` | Chord prompt | Which panel reveals the target chord: staff notes, chord name, piano voicing or optional sound. The other enabled panels accept answers. | Staff notes | app | Theory chord translation role toggle | exists |
| `practice.theory.chordAnswerSurfaces` | Chord answer panels | Learner-input panels enabled alongside the single prompt; the prompt panel is skipped, so normally the other two visual representations answer. | Staff, Name and Piano | app | Theory chord translation panels | exists |
| `practice.theory.choiceCount` | Answer choices | Number of plausible answers shown in multiple-choice theory questions. | 6 | app | Theory settings; chord/scale/interval choices | exists |
| `practice.theory.enharmonicAnswers` | Enharmonic answers | Contextual requires exact spelling in notation/name drills but accepts sounding pitch for piano/voice; alternatives always require spelling or always accept equivalents. | Contextual | app | Theory scoring and feedback | exists |

| `practice.theory.rareRoots` | Unusual chord roots | Allow E♯, B♯, F♭ and C♭ as chord roots. | off | app | Theory settings; chord generation | exists |
| `practice.theory.chordVoicingMatch` | Staff chord matching | When Staff is the prompt and Piano an answer: Exact needs the written octaves; Inversion accepts any spacing with the right bass. With a Name, Piano or Sound prompt, any voicing with the right bass is accepted. | Exact keys | app | Theory chord grading | exists |
| `practice.theory.topic` | Theory topic | Last opened topic: Notes, Intervals, Scales or Chords. Replaces the six exercise modes (Match notes = Notes with Staff prompt; Construct notes = Notes with Name prompt). | Notes | app | Theory topic tabs | internal |
| `practice.scale.melodicDescent` | Melodic minor going down | Classical (descends as natural minor) or jazz (same both ways). Shared by Scales & arpeggios and Theory › Scales. | Classical | app | Scale generator, Theory scales | exists |
| `library.seedPreinstalled` | Show bundled scores | Seeds `resources/scores/catalog.json` into the Library once per entry (marker `seeded.json`; deletions stick). Tagged `preinstalled` + catalog tags/genres; rights in notes. | on | app | Library (`MusicLibrary::seed_from_catalog`) | exists |
| `audio.keepAlive` | Keep sound awake | Every 20 s while visible, resume the shared Web Audio context if macOS paused/interrupted it (no sound played). See docs/projects/audio/SOUND_DROPOUTS.md. | on | app | `src/audio/context.ts` | exists |
| `explain.display` | Explanations open | Side panel (docked right; page moves over; scrolls, resizes, full screen; Esc closes) or inline under the answer. App-wide (`src/explain/`). | Side panel | app | Explanation panel | exists |
| `explain.termLinks` | Glossary links | First mention of each glossary term (`src/explain/glossary.ts`) in an explanation is a link: hover = definition, click = term explanation. | on | app | Explanation panel | exists |
| `explain.width` | Explanation panel width | Docked panel width in px; drag its left edge or focus it and use ← →. | 400 | app | Explanation panel | exists |
| `explain.mode` | Explanation style | Which blocks to show: All, Quick, Step by step, Visual, Compare, Why it works. Remembered from the panel tabs. | All | app | Explanation panel | exists |
| `practice.theory.layout` (retired) | Theory panel layout | Folded into `widgets.layouts` under `theory` on load (2026-12-09, REQUESTS #6). Theory is now one page of the shared layout model. | — | app | `src/widgets/pageLayout.ts` `migrateLegacyLayouts` | retired |
| `practice.theory.solveWhen` | Answer in | Any one answer panel solves the question (others then reveal), or every answer panel must be right. | Any panel | app | Theory exercise | exists |
| `practice.theory.letterShortcuts` | Letter shortcuts | H/Space hear, S skip, W why, [ ] topic, O options in Theory. Per-tool override of `nav.letterShortcuts` (stored null = follow it). | follows `nav.letterShortcuts` (on) | app | Theory exercise | exists |
| `practice.theory.showAnswerName` | Name the answer by Next | Shows the solved/revealed chord, scale, interval or note name beside Next. | on | app | Theory exercise Next row | exists |
| `practice.theory.panelDoubleClick` | Double-click a panel | Opens that panel's settings, or toggles half/full width. | Panel settings | app | Theory panels | exists |
| `practice.theory.keyboard.labels` | Key names | Names on the Theory keyboard keys: off, C only, white keys, all, or Shared. Per-tool override of `keyboard.keyLabels` (stored null = follow it). Overrides it at Off so the keys do not give answers away. | Off | app | Theory › Piano panel | exists |
| `practice.theory.keyboard.size` | Keyboard size | Small / medium / large keyboard height. | Medium | app | Theory › Piano panel | exists |
| `practice.theory.keyboard.contrast` | Keyboard contrast | High = darker key outlines, bold names. | Normal | app | Theory › Piano panel | exists |
| `practice.theory.staff.size` | Staff size | Drawing scale 0.8 / 1 / 1.3. | Medium | app | Theory › Staff panel | exists |
| `practice.theory.staff.contrast` | Staff contrast | High = staff and ledger lines as dark as the notes. | Normal | app | Theory › Staff panel | exists |
| `practice.theory.staff.noteColors` | Colour staff notes | Note heads in the note colour map. Per-tool override of `notation.colorNotes` (stored null = follow it). | follows (off) | app | Theory › Staff panel | exists |
| `practice.theory.staff.noteNames` | Name staff notes | Names under the notes, only after the question is answered. | off | app | Theory › Staff panel | exists |
| `practice.theory.name.size` | Name size | Name panel text and answer-button size. | Medium | app | Theory › Name panel | exists |
| `practice.theory.name.detail` | Full name line | Show the long description under the short name. | on | app | Theory › Name panel | exists |
| `practice.theory.soundPanel` | Sound panel | Sound as a fourth panel in every topic: prompt (hear it) or answer (sing/play to the mic; pitch only, any octave). Replaces `chordSoundSurface`. | off | app | Theory exercise | exists |
| `practice.theory.explainOnMistake` | Explanations | After a wrong answer: open the explanation automatically, show a Why? button, or off. Learn is always available (shows the answer only after an attempt or on request). | Open automatically | app | Theory exercise | exists |
| `practice.theory.optionsOpen` | Options drawer open | Whether Theory's options drawer is expanded; collapsed it shows a one-line summary. | closed | app | Theory header | internal |
| `practice.theory.keyPreviewMs` | Key sound length | Sound length of a key press on the Theory piano. | 700 ms | app | Theory piano | exists |
| `practice.theory.melodicStepMs` | Note spacing (one at a time) | Onset spacing for melodic playback (note length = 90%), Theory page and explanation Listen blocks. | 500 ms | app | Theory Hear it, explanation Listen | exists |
| `practice.theory.keyboard.lowMidi` | Piano lowest key | Minimum low key of the Theory piano (widened to fit the question − 2). | 41 (F2) | app | Theory piano | exists |
| `practice.theory.keyboard.highMidi` | Piano highest key | Minimum high key of the Theory piano (widened to fit the question + 2). | 81 (A5) | app | Theory piano | exists |
| `practice.theory.autoNextMs` | Auto-advance | Move on this long after a solve; 0 waits for Enter/N/Next. | 0 | app | Theory exercise | exists |
| `practice.theory.notes.names` | Notes: note names | The 21 single-accidental spellings, individually included/excluded. | Naturals + C♯ D♭ D♯ E♭ F♯ G♭ G♯ A♭ A♯ B♭ | app | Notes pool | exists |
| `practice.theory.notes.maxLedger` | Notes: ledger lines | Most ledger lines above/below the note's staff. | 2 | app | Notes pool | exists |
| `practice.theory.notes.pianoOctave` | Notes: piano octave | Written octave or any octave for piano answers. | Written octave | app | Notes grading | exists |
| `practice.theory.notes.prompt` | Notes: prompt panel | Which panel shows the question (role model per topic). | Staff | app | Notes exercise | exists |
| `practice.theory.notes.answers` | Notes: answer panels | Panels the learner answers in; the prompt panel is skipped. | Staff, Name, Piano | app | Notes exercise | exists |
| `practice.theory.intervals.set` | Intervals: which intervals | P1 m2 M2 A2 m3 M3 d4 P4 A4 d5 P5 A5 m6 M6 d7 m7 M7 P8. | m2–P8 incl. A4 | app | Intervals pool | exists |
| `practice.theory.intervals.directions` | Intervals: direction | Up, down, together (harmonic). | Up | app | Intervals pool | exists |
| `practice.theory.intervals.roots` | Intervals: starting notes | Allowed spellings of the lower note. | Naturals + E♭ F♯ A♭ B♭ | app | Intervals pool | exists |
| `practice.theory.intervals.prompt` | Intervals: prompt panel | Which panel shows the question (role model per topic). | Staff | app | Intervals exercise | exists |
| `practice.theory.intervals.answers` | Intervals: answer panels | Panels the learner answers in; the prompt panel is skipped. | Staff, Name, Piano | app | Intervals exercise | exists |
| `practice.theory.scales.kinds` | Scales: scale types | Any of the 13 scale kinds. | Major, natural minor, harmonic minor | app | Scales pool | exists |
| `practice.theory.scales.tonics` | Scales: starting notes | Allowed tonic spellings. | 17 common spellings | app | Scales pool | exists |
| `practice.theory.scales.maxAccidentals` | Scales: most accidentals | Leaves out scales needing more sharps/flats. | 4 | app | Scales pool | exists |
| `practice.theory.scales.direction` | Scales: direction | Up, down, up and down. | Up | app | Scales exercise | exists |
| `practice.theory.scales.prompt` | Scales: prompt panel | Which panel shows the question (role model per topic). | Staff | app | Scales exercise | exists |
| `practice.theory.scales.answers` | Scales: answer panels | Panels the learner answers in; the prompt panel is skipped. | Staff, Name, Piano | app | Scales exercise | exists |
| `practice.theory.doubleAccidentals` | Double sharps and flats | Allow chords whose tones need 𝄪/𝄫 (D♯ major, E♭dim7). Roots stay single-accidental; distractors are never more altered than the answer. | off | app | Theory chord pool | exists |
| `practice.theory.chordSource` | Chords from | Settings mix (random from the pools) or a key's diatonic chords. A song or Library chord opened from the Library overrides this while open. | Settings mix | app | Chord exercise source bar | exists |
| `practice.theory.chordKeyTonic` | Key | Tonic for key-based chord practice (18 spellings, C♭ to C♯ plus G♯/D♯/A♯ for minor keys). | C | app | Chord exercise source bar | exists |
| `practice.theory.chordKeyMode` | Key mode | Major or minor. | Major | app | Chord exercise source bar | exists |
| `practice.theory.chordKeySevenths` | Key chords as sevenths | Diatonic seventh chords instead of triads. | off | app | Chord exercise source bar | exists |
| `practice.theory.minorKeyChords` | Minor-key chords | Harmonic: V and vii° use the raised leading note; Natural: v and VII from natural minor. | Harmonic | app | `diatonicChords()` | exists |
| `practice.theory.chordSetOrder` | Chord set order | Key, song and Library-chord sets in order (with laps) or shuffled. | In order | app | Chord exercise | exists |

Set-valued curriculum settings use the registry `multi` control kind. Chord exercise panels follow the role model in [music-theory](../music-theory/README.md): one prompt panel, the other enabled panels are answers. Chord tones are
filtered by the Accidentals pool too (naturals only → white-key chords); double
accidentals are never generated yet (PENDING opt-in). `noteLetters` is not yet wired
into note-reading questions (PENDING). `chordQualities` here defaults to major, minor
and diminished; Contextual vs Strict differ only in whether same-keys spellings are
offered as wrong choices.

Reusable digital-keyboard colors (registry `keyboard.colors.*`):

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `keyboard.colors.whiteKey` | Unpressed white keys | Base color of unpressed white piano keys. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#f4f1e8` | app | Digital keyboard | exists |
| `keyboard.colors.blackKey` | Unpressed black keys | Base color of unpressed black piano keys. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#151820` | app | Digital keyboard | exists |
| `keyboard.colors.pressed` | Pressed keys | Fallback pressed color when per-note colors are off. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#6ee7d2` | app | Digital keyboard | exists |
| `keyboard.colors.target` | Target keys | Next expected key. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#f2c94c` | app | Digital keyboard | exists |
| `keyboard.colors.correct` | Correct keys | Correct-answer feedback. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#4ade80` | app | Digital keyboard | exists |
| `keyboard.colors.wrong` | Wrong keys | Incorrect-answer feedback. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#fb7185` | app | Digital keyboard | exists |
| `keyboard.colors.border` | Key outlines | Separates adjacent keys in both themes. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#596174` | app | Digital keyboard | exists |
| `keyboard.colors.whiteLabel` | White-key labels | Note-name text on white keys. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#20242c` | app | Digital keyboard | exists |
| `keyboard.colors.blackLabel` | Black-key labels | Note-name text on black keys. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#f7f8fb` | app | Digital keyboard | exists |
| `keyboard.colors.activeLabel` | Active-key labels | Note-name text on pressed, target, correct, wrong, and playback keys. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#0b0e14` | app | Digital keyboard | exists |
| `keyboard.colors.background` | Keyboard background | Color behind and around the digital keyboard. Left at its default, it follows the theme (`--kb-*` tokens); a changed value overrides in both themes. | `#0e1118` | app | Digital keyboard | exists |


## Sheet music (score library) (exists: `src/score/`, `crates/voiceloop-score`, `engine/src/score_follow.rs`; see [score-library](../score-library/README.md))

Frontend settings (registry `score.*`):

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `score.mode` | Practice mode | Follow: the cursor follows you at your own tempo and recovers from mistakes. Wait: the score waits until you play the right note or chord. | Follow | app | Sheet music toolbar | exists |
| `score.listen` | Listen to | Microphone (single notes plus conservative chord detection) or MIDI (exact keys and voicings). | Microphone | app | Sheet music toolbar | exists |
| `score.tempoPercent` | Tempo | Playback and metronome speed as a percentage of the score's tempo. Following itself adapts to your tempo. | 100% | app | Sheet music toolbar | exists |
| `score.metronome` | Metronome | Click along at the score tempo while you practise. | off | app | Sheet music toolbar | exists |
| `score.loopSelection` | Loop selection | When measures are selected, start again from the first selected measure after the last one, counting each pass. | on | app | Sheet music toolbar | exists |
| `score.octaveTolerant` | Any octave | Count a note sung or played in another octave as right (for voices in a different register). | off | app | Sheet music options | exists |
| `score.transpose` | Transpose | Expect every note this many semitones higher or lower (play in another key). The written score is unchanged. | 0 | app | Sheet music options | exists |
| `score.chordRule` | Chords | Automatic requires all detected pitch classes from a fresh microphone attack, or every exact MIDI key. Any tone and Top note preserve single-line behaviour. | Automatic | app | Sheet music options (advanced) | exists |
| `score.zoom` | Score size | How large the score is drawn. | 1.0 | app | Sheet music view | exists |
| `score.showFeedbackColors` | Mark mistakes | Color wrong and missed notes on the score. | on | app | Sheet music view | exists |
| `score.colorCorrect` | Mark right notes | Also tint notes you played right. Off keeps the score in plain ink. | off | app | Sheet music view | exists |
| `score.autoScroll` | Follow cursor | Scroll the score to keep the cursor in view. | on | app | Sheet music view | exists |
| `score.showLyrics` | Lyrics | Show lyrics under the notes. | on | app | Sheet music view | exists |
| `score.showDynamics` | Dynamics | Show dynamics such as p and mf. | on | app | Sheet music view | exists |
| `score.measureNumbers` | Measure numbers | Show measure numbers at the start of each line, on every measure, or not at all. | Each line | app | Sheet music view | exists |
| `score.cursorStyle` | Cursor | Show the position as a line, by highlighting the next notes, or both. | Both | app | Sheet music view | exists |
| `score.keyboard` | Piano keyboard | Show a piano under the score with the keys to press (accent with a dot), the next keys (faint), playback, and what you play (right/wrong). Automatic picks the smallest standard keyboard that covers the part's sounding range plus Transpose: 25 (C3–C5), 37 (C3–C6), 49 (C2–C6), 61 (C2–C7, the common home size), 76 (E1–G7), 88 (A0–C8). | Automatic | app | Sheet music view (keyboard panel) | exists |
| `score.keyboardLabels` | Key names | Name the C keys with their octave (C4), every white key, every key, or none. Per-tool override of `keyboard.keyLabels` (stored null = follow it). Stored "all" (which drew white keys only) migrates to "white". | follows (C keys) | app | Sheet music keyboard | exists |
| `score.keyboardShowNext` | Show the next keys | Faintly mark the keys of the event after the current one. | on | app | Sheet music keyboard | exists |
| `score.keyboardScroll` | Keyboard on small screens | Fit the whole keyboard, or below 640 px show two octaves (from a C) around the keys to press. | Whole keyboard | app | Sheet music keyboard | exists |
| `score.keyboardNoteColors` | Note colors on pressed keys | Use the global C–B note colors on keys the player presses or sings; off keeps right/wrong green/red fills. Per-tool override of `keyboard.noteColors` (stored null = follow it). | follows (off) | app | Sheet music keyboard | exists |
| `score.keyboardCollapsed` | Start with piano collapsed | In Score view, replace the frozen keyboard with a small vertical Piano pill until opened. | off | app | Sheet music score/piano stage | exists |
| — | Keyboard constants | White key height 4.6 × width; black keys 0.6 wide, 0.62 high; follow window below 640 px (the microphone freshness is now `pitch.staleMs`). Module constants in `src/instruments-ui/keyboardGeometry.ts` / `score/PianoKeyboard.tsx`. | — | app | — (internal) | exists |

Engine-owned (`FollowConfig` in `voiceloop-score/src/follow.rs`, `MicTrackerConfig` in `perf.rs`; sent per session in `SessionSpec.follow` / `score_start.mic`, defaults in Rust):

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `follow.costWrong` | Wrong-note cost | Alignment cost of a played note with the wrong pitch. | 1.0 | session | — (internal) | exists (engine) |
| `follow.costExtra` | Extra-note cost | Alignment cost of a note that is not in the score. | 0.7 | session | — (internal) | exists (engine) |
| `follow.costSkip` | Skipped-note cost | Alignment cost of an expected note left out. | 0.8 | session | — (internal) | exists (engine) |
| `follow.costJump` | Jump cost | Cost of the follower jumping to a different place in the piece. | 3.5 | session | — (internal) | exists (engine) |
| `follow.costRestart` | Restart cost | Cost of jumping back to the start of the selection. | 1.5 | session | — (internal) | exists (engine) |
| `follow.costJumpMeasure` | Measure-start jump cost | Cost of jumping to the first note of a measure. | 2.5 | session | — (internal) | exists (engine) |
| `follow.costOctave` | Octave cost | Cost of an octave error when Any octave is on. | 0.25 | session | — (internal) | exists (engine) |
| `follow.timingWeight` | Timing weight | How much inter-onset timing, scaled to your tempo, helps decide your position. 0 = pitch only. | 0.35 | session | — (internal) | exists (engine) |
| `follow.pauseSeconds` | Pause length | A silence longer than this is a pause: no timing cost and no tempo update across it (s). | 2.0 | session | — (internal) | exists (engine) |
| `follow.minConfidence` | Minimum note confidence | Notes the microphone is less sure of are recorded but do not move the cursor. | 0.35 | session | — (internal) | exists (engine) |
| `follow.jumpMargin` | Jump margin | How much better a distant position must explain the playing before the cursor jumps there. | 1.2 | session | — (internal) | exists (engine) |
| `follow.localAhead` | Free steps ahead | The cursor may move this many notes forward without needing the jump margin. | 3 | session | — (internal) | exists (engine) |
| `follow.jumpStreak` | Notes to confirm a jump | A jump is also accepted after this many right notes in a row support it. | 3 | session | — (internal) | exists (engine) |
| `follow.chordWindowMs` | Chord window | MIDI notes starting within this time form one chord (ms). | 90 | session | — (internal) | exists (engine) |
| `follow.loopEnabled` | Loop | Session flag set from `score.loopSelection` when a range is selected. | off | session | — (internal) | exists (engine) |
| `mic.confirmFrames` | Note start confirmation | Pitched 10 ms frames a sung note needs before it counts as started (about 50 ms). | 5 | session | — (internal) | exists (engine) |
| `mic.minClarity` | Clear-note threshold | Mean clarity at which a sung note gets full confidence. | 0.7 | session | — (internal) | exists (engine) |
| `mic.splitOnOnsets` | Split repeated notes | Split a held pitch into two notes at an attack (re-sung or re-bowed notes). | on | session | — (internal) | exists (engine) |
| `mic.minReattackMs` | Re-attack spacing | An attack this soon after a note's start does not split it (ms). | 120 | session | — (internal) | exists (engine) |
| `mic.polyphonicChords` | Microphone chord scoring | Use onset-gated multi-note analysis for written chords in Automatic/Every tone modes. Off preserves monophonic scoring. | on | session | Sheet music chord scoring | exists (engine) |
| `mic.chordSettleMs` | Chord settle time | Time after a fresh attack before microphone chord evidence may be judged. | 140 ms | session | — (internal) | exists (engine) |
| `mic.chordMaxAgeMs` | Chord decision window | Stop waiting for a usable chord observation this long after its attack. | 450 ms | session | — (internal) | exists (engine) |
| `mic.chordConfirmFrames` | Chord confirmation | Consecutive analysis hops that must agree on the detected pitch classes. | 2 | session | — (internal) | exists (engine) |
| `mic.chordMinSalience` | Chord-tone strength | Minimum relative harmonic strength for a detected tone to participate in score judgment. | 0.30 | session | — (internal) | exists (engine) |
| `mic.chordAttackRatio` | Fresh chord-tone attack | A tone heard before the onset counts as freshly attacked only when its absolute harmonic strength rises by this factor. | 1.15× | session | — (internal) | exists (engine) |
| `mic.chordMinFreshFraction` | Fresh chord coverage | Fraction of target pitch classes that need fresh attack evidence; permits one weak common tone in larger chords but rejects a single note borrowing a resonant tail. | 0.67 | session | — (internal) | exists (engine) |

Internal constants (not user settings):

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `library.maxScoreBytes` | Largest score file | Score files above this are refused (`MAX_SCORE_BYTES`, `library.rs`). | 64 MB | app | — (internal) | exists (engine) |
| `library.mxlMaxUncompressed` | Largest compressed score | Decompressed `.mxl` content cap against zip bombs (`mxl::MAX_UNCOMPRESSED`). | 64 MB | app | — (internal) | exists (engine) |
| `score.defaultQpm` | Default tempo | Tempo assumed when a score has none (`DEFAULT_QPM`); reported as an import warning. | 100 qpm | app | — (internal) | exists (engine) |
| `score.ticksPerQuarter` | Time resolution | Integer ticks per quarter note in the score model (`TICKS_PER_QUARTER`). Changing it needs a score format migration. | 10080 | app | — (internal) | exists (engine) |

## Music acquisition and lead sheets (proposed; see [music-acquisition](../music-acquisition/README.md), [lead-sheets](../lead-sheets/README.md))

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `acquire.maxDownloadMb` | Max download size | Largest file a download may be. | 32 MB | app | CLI; Acquisition page | proposed |
| `acquire.connectTimeoutSec` | Connect timeout | Time to establish a connection. | 10 s | app | CLI; Acquisition page | proposed |
| `acquire.totalTimeoutSec` | Download timeout | Time limit for one download. | 60 s | app | CLI; Acquisition page | proposed |
| `acquire.maxRedirects` | Max redirects | Redirect hops allowed; each is re-checked. | 5 | app | CLI; Acquisition page | proposed |
| `acquire.concurrency` | Parallel downloads | Downloads at once (one per host). | 2 | app | CLI; Acquisition page | proposed |
| `acquire.retries` | Retries | Retries for timeouts and server errors. | 2 | app | CLI | proposed |
| `acquire.allowHttp` | Allow plain HTTP | Permit non-HTTPS downloads. Off by default. | Off | app | CLI; per-entry override | proposed |
| `acquire.requireApproval` | Approval for unverified sources | Require explicit approval before automated download from unverified or independent sources. | On | app | Queue; CLI `approve` | proposed |
| `acquire.maxArchiveEntries` | Archive entry limit | Max entries allowed in an .mxl. | 64 | app | Importer | proposed |
| `acquire.maxXmlDepth` | XML depth limit | Max element nesting accepted in MusicXML. | 256 | app | Importer | proposed |
| `acquire.scannerCommand` | Malware scanner command | Optional local scanner run on staged files. Empty means not scanned. | empty | app | CLI; report | proposed |
| `acquire.museScoreCliPath` | MuseScore CLI path | Optional local MuseScore for converting .mscz. Never required. | auto-detect | app | Conversion | proposed |
| `acquire.preferredBrowser` | Preferred browser | Browser used to open source links (default system, or Chrome if installed). | System default | app | Source directory | proposed |
| `harmony.showChordSymbols` | Show chord symbols | Draw chord symbols above the staff. | On | app | Score view | proposed |
| `harmony.showPanel` | Show harmony help | Panel with current/upcoming chord, tones, voicings. | On | app | Score workspace | proposed |
| `harmony.showKeyboardDiagram` | Keyboard diagram | Show chord tones on a keyboard. | On | app | Harmony panel | proposed |
| `harmony.showRomanNumerals` | Roman numerals | Show only when key is confidently detected. | Off | app | Harmony panel | proposed |
| `harmony.keyConfidenceMin` | Key confidence threshold | Minimum confidence to show Roman numerals. | 0.8 | app | Harmony panel | proposed |
| `harmony.chordNotation` | Chord spelling style | Symbols such as maj7 / M7 / triangle, min / m / -. | maj7 / m | app | Score view | proposed |
| `practice.score.mode` | Practice mode | Melody, Arpeggio, Bass, Chord (MIDI), later Comping and Improvisation. | Melody | session | Score practice | proposed |
| `practice.arpeggio.pattern` | Arpeggio pattern | Order of chord tones (up, down, root-3-5-7, custom). | Up | session | Score practice | proposed |
| `practice.chord.requireInversion` | Exact voicing | Require a specific voicing instead of any valid one. | Off | session | Chord mode | proposed |
| `practice.chord.minNotes` | Chord minimum notes | Notes needed to count a chord. | 3 | session | Chord mode | proposed |
| `transpose.semitones` | Transposition | Semitone shift applied as a view, not stored in the score. | 0 | session | Score view; playback | proposed |
| `transpose.preferFlats` | Prefer flats | Spelling preference when transposing. | Key-based | session | Score view | proposed |
| `accompaniment.enabled` | Accompaniment | Play chords with the score. | Off | session | Transport | proposed |
| `accompaniment.style` | Accompaniment style | Block chords first; later arpeggio, bass, swing, bossa. | Block chords | session | Transport | proposed |
| `accompaniment.volume` | Accompaniment volume | Level of accompaniment. | 0.6 | session | Transport | proposed |

## Shared UI: widgets, popovers, setting details (exists: `src/components/ui/Popover.tsx`, `Widgets.tsx`, `src/settings/details/`; see [SETTING_EXPLAINERS.md](SETTING_EXPLAINERS.md))

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `widgets.sizes` | Widget sizes | Height of each resized widget or Theory panel, keyed `<page>:<widget>` (e.g. `scales:scale`, `theory:piano`). Set by dragging the corner; Reset size in the widget menu clears it. Width moved to `widgets.layouts`; old `practice:<widget>` keys are re-keyed on load. | none | app | Widget and Theory panel resize corner; ⋯ menu › Reset size | internal |
| `widgets.rightClick` | Right-click a widget | Right-click on a widget or Theory panel opens its settings popover, or its menu. | Settings | app | Practice widgets; Theory panels | exists |
| `widgets.minHeightPx` | Smallest widget height | Lower limit for corner resizing. | 80 px | app | Widget resize corner | exists (internal) |
| `widgets.maxHeightPx` | Tallest widget height | Upper limit for corner resizing. | 1600 px | app | Widget resize corner | exists (internal) |
| `widgets.wideSnapPx` | Drag for full width | Sideways drag that switches half/full width. | 120 px | app | Widget resize corner | exists (internal) |
| `widgets.resizeStepPx` | Resize step | Arrow-key height step on a focused resize corner. | 24 px | app | Widget resize corner | exists (internal) |
| `widgets.layouts` | Page layouts | Per page (`theory`, `sing`, `sing-reference`, `sing-result`, `scales`, `sheet`, `tuner`, `range`, `steady`): widget order, hidden widgets and widths that differ from the declared default. Edited by dragging ⠿ (or arrow keys on it), the widget ⋯ menu, the Page/Panels button and the Esc dashboard (Reset layout). Damaged values are repaired against the page declaration on load. | {} (declared defaults) | app | `src/widgets/pageLayout.ts`, `src/widgets/pageWidgets.ts`, `src/widgets/WidgetPage.tsx` | internal |
| `widgets.dashboard.showShortcuts` | Dashboard lists shortcuts | The page dashboard lists the page's own keys (from `usePageShortcuts`). | on | app | `src/widgets/PageDashboard.tsx` | registered |
| `widgets.dashboard.showSettings` | Dashboard shows page settings | The page dashboard shows the page's settings inline; off folds them behind a disclosure. | on | app | `src/widgets/PageDashboard.tsx` | registered |
| `settings.details.openOn` | Open setting details | Right-click, long-press, both or off. Shift+F10 and More… always work. | Both | app | Every setting row | exists |
| `settings.details.longPressMs` | Long-press time | Hold time before details open. | 500 ms | app | Every setting row | exists |
| `settings.details.longPressSlopPx` | Long-press movement | Movement that cancels a long press. | 8 px | app | Every setting row | exists (internal) |
| `settings.details.applyMode` | Changes in details | Live apply, or preview on the explainer with Apply/Cancel. | Live | app | Setting details popover | exists |
| `settings.details.demoSource` | Explainer signal | Explainers follow a generated demo voice or your microphone. | Demo voice | app | Setting details explainer | exists |
| `settings.details.showVisual` | Explainer pictures | Show the explainer visual in setting details. | on | app | Setting details explainer | exists |
| `settings.details.width` | Details width | Remembered popover width. | 340 px | app | Setting details popover | exists (internal) |
| `settings.details.height` | Details height | Remembered popover height; 0 fits the content. | 0 (auto) | app | Setting details popover | exists (internal) |
| `explainers.voice.vibratoCents` | Demo vibrato depth | Synthetic voice vibrato (± cents). | 25 | app | Explainers E1–E3 | exists (internal) |
| `explainers.voice.vibratoHz` | Demo vibrato rate | Synthetic voice vibrato rate (Hz; the mock engine uses 5.5). | 5.5 | app | Explainers E1–E3 | exists (internal) |
| `explainers.voice.driftCents` | Demo drift | Slow wander off the note (± cents). | 12 | app | Explainers E1–E3 | exists (internal) |
| `explainers.voice.jitterCents` | Demo jitter | Frame-to-frame noise (± cents). | 4 | app | Explainers E1–E3 | exists (internal) |
| `explainers.voice.settleMs` | Demo scoop | Attack slide into each note. | 120 ms | app | Explainers E1–E3 | exists (internal) |
| `explainers.hits.jitterMs` | Demo hit spread | Spread of the synthetic drum hits around the beat (± ms). | 25 ms | app | Explainer E5 | exists (internal) |
| `explainers.hits.biasMs` | Demo hit lean | Average early (−) / late (+) lean of the synthetic hits. | 0 ms | app | Explainer E5 | exists (internal) |
| `explainers.hits.latencyMs` | Demo input delay | Delay added to every synthetic hit in the latency picture. | 45 ms | app | Explainer E5 (latency) | exists (internal) |

## Instruments UI and Play along (drift consolidation)

Shared keyboard, pitch-input and Play along settings (see [score-library](../score-library/README.md) and [DRIFT_AUDIT.md](../quality/DRIFT_AUDIT.md)).

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `hardware.midiMonitorKeys` | MIDI monitor keyboard | Key range of the held-note keyboard under the MIDI inputs. Was hard-coded C2–C7. | 61 keys | app | Settings drawer › MIDI (`components/HardwarePanels.tsx` `MidiActivity`) | exists |
| `score.falling.lookaheadSeconds` | Falling notes: seconds shown | Seconds of music above the keyboard in the Falling notes view. | 4 | app | Play along › Falling notes (`instruments-ui/FallingNotes.tsx`) | exists |
| `score.falling.noteColors` | Falling notes: note colours | Colour each bar with its C–B note colour; off uses the accent colour. Per-tool override of `keyboard.noteColors` (null follows it). | Follow keyboard | app | Play along › Falling notes | exists |
| `score.falling.noteNames` | Falling notes: note names | Note name at the foot of each bar, spelled in the piece's key. | On | app | Play along › Falling notes | exists |
| `score.falling.height` | Falling notes: height | Height (px) of the falling-notes area. | 280 | app | Play along › Falling notes | exists |
| `score.hotkeys.midi` | Control keys on the MIDI keyboard | Notes the song does not use act as Back / Forward / Start-stop / Loop; the follower ignores them (`FollowConfig.controlNotes`). | On | app | Play along (`score/hotkeys.ts`) | exists |
| `score.hotkeys.keys` | Control keys on the computer keyboard | `[` / `]` back and forward one measure, K start/stop, L loop start/end/clear. Listed in the shortcut sheet while the page is open. | On | app | Play along (`usePageShortcuts`) | exists |
| `score.hotkeys.backNote` | Back key | MIDI note for Back; 0 = automatic (lowest unused white key). Learn sets it by pressing. | 0 (auto) | app | Play along › Control keys | exists |
| `score.hotkeys.forwardNote` | Forward key | MIDI note for Forward; 0 = automatic. | 0 (auto) | app | Play along › Control keys | exists |
| `score.hotkeys.pauseNote` | Start/stop key | MIDI note for Start/stop; 0 = automatic. | 0 (auto) | app | Play along › Control keys | exists |
| `score.hotkeys.loopNote` | Loop key | MIDI note for Loop (A, then B, then clear); 0 = automatic. | 0 (auto) | app | Play along › Control keys | exists |
| `score.loopRepeats` | Loop repeats | Passes of a looped selection before following stops; 0 = until stopped. | 0 | app | Play along toolbar (selection row) | exists |
| `score.zoomMode` | Score size | Fit scales the sheet so a short piece or selection fills the width (REQUESTS #13); Fixed uses `score.zoom`. | Fit | app | Play along › Sheet (`score/render.ts` `fitScale`) | exists |
| `score.zoomFitMax` | Largest fit size | Upper bound for Fit, as a multiple of normal size. | 1.6 | app | Play along › Sheet | exists |

## Similar names, different settings

Triage of the code graph's "same-meaning settings" groups (`npm run graph`; see
[DRIFT_AUDIT.md](../quality/DRIFT_AUDIT.md)). Groups whose ids are one shared setting
plus per-tool overrides (registry `inherits`) are settled automatically. Each row
here lists ids that look alike but stay separate, and why; the graph stops reporting
a group once one row covers it. True duplicates are merged with `inherits` instead
of being listed here.

| Group | Settings | Why they stay separate |
| --- | --- | --- |
| Voice range | `voice.rangeLowMidi`, `voice.rangeHighMidi`, `games.rangeLowMidi`, `games.rangeHighMidi` | One voice range. The games' pair is the Custom side of `games.range` (my range / custom), an explicit choice rather than an inherited value. |
| Reading range | `practice.theory.rangeLowMidi`, `practice.theory.rangeHighMidi`, `reading.rangeLowMidi`, `reading.rangeHighMidi`, `voice.rangeLowMidi`, `voice.rangeHighMidi`, `games.rangeLowMidi`, `games.rangeHighMidi`, `practice.theory.keyboard.lowMidi`, `practice.theory.keyboard.highMidi` | Theory and the reading games both choose which written notes are asked, but their defaults follow their clefs (grand staff 43–77 vs treble 48–84). PENDING: one reading range with per-tool override once the clef enums are unified (see Clef). The voice range is what you can sing, and the Theory keyboard pair is how many keys are drawn. |
| Mode | `explain.mode`, `looper.trackDefaults.mode`, `theme.mode`, `groove.mode`, `score.mode` | Homonyms: explanation tab, new-track loop mode, light/dark theme, GROOVE activity, score following. |
| Tempo | `practice.scale.defaultBpm`, `groove.bpm`, `groove.beatLab.bpm`, `groove.pulse.bpm` | The rhythm-game tempos are merged (Beat Lab and Pulse Gap override `groove.bpm`). The scale tempo is a fallback used only when there is no looper tempo. |
| Note colours | `notation.colorNotes`, `practice.theory.staff.noteColors`, `keyboard.noteColors`, `score.falling.noteColors`, `practice.theory.keyboardNoteColors`, `score.keyboardNoteColors` | Two shared settings by design: staff note heads (`notation.colorNotes`) and keys and falling bars (`keyboard.noteColors`). Each view overrides one of them. |
| Panel size | `practice.theory.keyboard.size`, `practice.theory.staff.size`, `practice.theory.name.size`, `widgets.sizes` | Each Theory panel is sized on its own; `widgets.sizes` stores dragged widget sizes for every page. |
| Theory per-topic options | `practice.theory.notes.answers`, `practice.theory.intervals.answers`, `practice.theory.scales.answers`, `practice.theory.notes.prompt`, `practice.theory.intervals.prompt`, `practice.theory.scales.prompt` | Per-topic settings with different value sets (note names, interval names, scale degrees). |
| Clef | `practice.theory.clef`, `notation.clef`, `reading.clef` | Different option sets: Theory grand/treble/bass, sung-notation automatic clef (with tenor 8vb), reading games treble/bass/both. PENDING: unify Theory and reading games ("grand" = "both"). |
| Difficulty | `practice.difficulty`, `games.difficulty`, `groove.difficulty` | Chosen separately on purpose (a singer may want easy games and hard practice), and GROOVE difficulty sets phrase density, not pitch tolerance. One `Difficulty` type is DRIFT_AUDIT step 6. |
| Direction | `practice.theory.intervals.directions`, `practice.theory.scales.direction`, `practice.scale.direction` | Different jobs: which interval directions are asked, how a written scale runs, how a sung scale runs (different defaults and option sets). |
| Note names | `practice.theory.staff.noteNames`, `practice.theory.notes.names`, `score.falling.noteNames` | `notes.names` is the set of spellings asked. The other two print names on notes in different views: Theory only after answering (default off, so it never gives answers away), falling notes always (default on). |
| Octave | `keyboard.octave`, `practice.scale.octave`, `pitchCatcher.octaves` | Homonyms: Pocket keyboard position, scale start octave, Pitch Catcher one-octave/across-range. |
| Accidentals | `practice.theory.accidentals`, `reading.accidentals` | Different shapes (Theory multi-select for chords and keys, reading games one choice). PENDING with Clef and Reading range. |
| Bars / beats | `looper.trackDefaults.bars`, `groove.beatLab.bars`, `looper.trackDefaults.beats`, `practice.scale.noteBeats` | Homonyms: loop length, repeats per Beat Lab attempt, scale note length. |
| Choice count | `practice.theory.choiceCount`, `pitchCatcher.choiceCount` | Theory's chord answer buttons (6) vs Pitch Catcher's falling-note choices (2–4, raised by its adaptive challenge). |
| Contrast | `practice.theory.keyboard.contrast`, `practice.theory.staff.contrast` | Per-panel contrast, like Panel size. |
| Demo | `groove.beatLab.demo`, `settings.details.demoSource` | Homonyms: play the beat first vs what explainer pictures follow. |
| Height / width | `settings.details.height`, `score.falling.height`, `explain.width`, `settings.details.width` | Remembered sizes of different panels. |
| Input source | `reading.inputMode`, `groove.inputMode` | Different input sets (letter keys vs drum pads/key map). One input-source enum is DRIFT_AUDIT step 6 (PENDING). |
| Kinds | `practice.theory.scales.kinds`, `practice.hub.kinds` | Homonyms: scale types asked vs card kinds on the Practice home. |
| Key labels | `keyboard.noteLabels`, `practice.theory.keyboard.labels` | `keyboard.noteLabels` is Pocket's (iOS) bool; Theory overrides the desktop `keyboard.keyLabels`. |
| Freshness | `pitch.staleMs`, `meter.staleMs` | Different signals: pitch frames vs level readings. |
| Metronome | `groove.beatLab.metronome`, `score.metronome` | Different option sets: Beat Lab on / count-in only / off vs Sheet music on/off at the score tempo. |
| Overdub start | `looper.trackDefaults.overdubStart`, `transport.overdubStart` | Engine design: the transport value applies to Same-as-song tracks, each own-loop track carries its own (`track.loop.overdubStart`), and the track default seeds new tracks. |
| View | `notation.view`, `practice.hub.view` | Homonyms: piano roll / staff vs which Practice gallery is shown. |
| Zoom | `produce.zoom`, `score.zoom` | Different units: pixels per second on the timeline vs sheet-music scale. |

## Play along: Falling notes (see [learn-songs](../learn-songs/README.md))

| ID | Label | Description | Default | Scope | Connected element | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `learn.keyboard` | Keyboard size | The keys drawn under the falling notes. Match your instrument (a Casio CT-S1 has 61 keys, C2–C7). Songs reaching outside it are warned about and fitted (see Notes outside the keyboard). | 61 keys (C2–C7) · Casio CT-S1 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.outOfRange` | Notes outside the keyboard | When a song has notes your keyboard cannot play: move the whole song by octaves so most notes fit and fold any leftovers by octave, fold only the outside notes, or widen the drawn keyboard instead. | Shift the song by octaves, fold the rest | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.lookaheadSeconds` | Flow speed (seconds of warning) | How many seconds before you play a note it appears at the top. Fewer seconds = faster falling bars. The speed stays the same in Wait and Play along, and while waiting the bars simply stop. | 3 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.flowFollowsTempo` | Flow slows with the tempo | Off: bars fall at the same speed at any tempo (a slower tempo spreads notes further apart). On: the picture is fixed and a slower tempo makes everything fall more slowly. | Off | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.noteNames` | Note names on bars | Write each note's name at the foot of its bar (key-aware spelling). | On | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.measureLines` | Measure and beat lines | Draw a line at each barline (with the measure number) and fainter lines on the beats. | On | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.output` | Play the song on | Where playback sounds: the computer's piano, your MIDI keyboard's own sounds (needs a MIDI output), both, or nowhere. | Automatic (keyboard if connected, else computer) | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.midiOutChannel` | MIDI output channel | Channel notes are sent on. Channel 1 plays the keyboard's main sound on most instruments. | 1 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.echoWindowMs` | Ignore echoed notes (ms) | A key matching a note the app sent to your keyboard within this many milliseconds is treated as the keyboard echoing it back, never as your playing. 0 = off. | 40 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.playbackVelocity` | Playback loudness | Velocity of played-back notes as a percent of the song's own. | 100 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.accompany` | Play the other hand | While you practise one hand, the app plays the other. Off by default: nothing plays unless you choose Listen. Never counts as your playing. | Off | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.guideVelocity` | Play my hand quietly (guide) | Also play the hand you are practising at this percent loudness, as a guide. 0 = off. | 0 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.countIn` | Count-in | One measure of clicks before each pass in Listen and Play along. | On | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.metronome` | Metronome | Click on every beat while the song plays. | Off | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.loop` | Loop the selection | Repeat the selected measures until you stop (or for Repeats passes). | On | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.loopRepeats` | Repeats | Passes before the loop stops. 0 = until you stop. | 0 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.restSeconds` | Rest between repeats | Seconds of pause between loop passes. | 0 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.autoAdvance` | Move on when mastered | After a pass at 100% tempo at the target accuracy, select the next section. | Off | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.keyDetails` | Key panel expanded | Under Key in the side panel: the whole scale, why notes are named as they are, and each sounding note's scale degree. | Off | app | Play along: Falling notes side panel (`KeyPanel`, `keyInfo`/`noteRoles` in `src/learn/harmony.ts`) | exists |
| `learn.groupLines` | Measure markers | Every 2/4/8 measures a thicker barline with the measure number on the right of the falling notes. | Every 4 | app | Play along: Falling notes stage (`GridLine.rightLabel` in `FallingNotes.tsx`) | exists |
| `learn.clickOutput` | Count-in and click sound on | Computer, keyboard (GM woodblocks 76/77 on channel 10, sent in the same schedule as the notes), or both. | Both | app | `src/learn/output.ts` (`DRUM_CHANNEL`, `CLICK_*_NOTE`), `src/learn/learnStore.ts` | exists |
| `learn.scrollSkip` | Scroll to skip | Scrolling on the notes skips through the selection (down = ahead), pausing; Play goes on from there (not counted as progress). | On | app | Falling notes stage (`skipTo`/`skipBy` in `learnStore.ts`) | exists |
| `learn.fullscreenArrows` | Arrow keys skip in full screen | Up = a measure ahead, Down = a measure back (pausing). | On | app | `skipMeasure` in `learnStore.ts` | exists |
| `learn.loopLineGrabPx` | Loop end line double-click reach | Double-click within this of the loop end line adds the next measure; farther away toggles full screen. | 48 px | app | Falling notes stage (`src/learn/LearnPage.tsx`) | exists |
| `learn.chordLabels` | Chord labels on the falling notes | Chord charts: the chord's name and number (Am · vi) fall with it, right of its top note. | Name and number | app | `ChordLabel` in `FallingNotes.tsx`; `LearnSong.chords` from `generateProgressionExercise` | exists |
| `learn.spaceKey` | Space plays and pauses | Play along pages: Space = play / pause, Shift+Space = restart the selection, ahead of the looper's Space. | On | app | `useLearnController` in `src/learn/LearnPage.tsx` | exists |
| `learn.openSelection` | Selection when a song opens | Whole piece, last selection, or first section when a song or exercise opens. | Whole piece | app | `applySong` in `src/learn/learnStore.ts` | exists |
| `learn.countInEveryLoop` | Count in before every loop | Off: count-in only when you start; loops keep going. On: before every repeat. | Off | app | `startPass` in `src/learn/learnStore.ts` | exists |
| `learn.play.changeGraceMs` | Play along: chord change allowance | Extra late time after a hand move (new chord / position, or a leap of a 5th+); inside it counts as on time and is recorded as chord-change speed. | 150 ms | app | `PlayJudge` / `changeNotes` in `src/learn/judge.ts`; side panel "Chord changes" | exists |
| `learn.play.changeDrill` | Chord change drill | Each good Play along pass shrinks the allowance by a step. | Off | app | "Change drill" button (Play along), `finishPass` | exists |
| `learn.play.changeDrillStepMs` | Chord change drill step | Shrink per good pass. | 25 ms | app | `finishPass` | exists |
| `learn.play.changeDrillMinMs` | Chord change drill floor | Lowest allowance the drill reaches. | 0 ms | app | `finishPass` | exists |
| `learn.nextAction` | Full-screen Next goes to | Next section, or forward by the selection's length (right-click Next for either; +1 measure right-click adds 2/4/8). | Next section | app | `FullscreenSteps` in `src/learn/LearnPage.tsx`, `extendBy`/`shiftForward` in `sections.ts` | exists |
| `learn.loopLine` | Show where the loop ends | While Loop is on, a bold line falls with the notes at the end of the selection. | On | app | Play along: Falling notes stage (`src/learn/LearnPage.tsx`, `GridLine.color/width` in `FallingNotes.tsx`) | exists |
| `learn.color.loopEnd` | Loop end line colour | Colour of the loop end line. | #f5a524 | app | `src/learn/LearnPage.tsx` | exists |
| `learn.sectionMode` | Split songs into (Split by: Motifs / Measures on the section bar) | Motifs: sections start where the music repeats or breathes (rests, long notes, cadences), labelled A, A′, B…; Measures: equal chunks. | Motifs | app | Play along: Falling notes sections (`src/learn/phrases.ts`) | exists |
| `learn.motif.preferMeasures` | Motif length to aim for | Phrase length the motif split leans towards when the music does not clearly decide. | 4 | app | `src/learn/phrases.ts` | exists |
| `learn.motif.minMeasures` | Shortest motif | No motif section is shorter than this (a marked part shorter than this stays whole). | 2 | app | `src/learn/phrases.ts` | exists |
| `learn.motif.maxMeasures` | Longest motif | No motif section is longer than this. | 8 | app | `src/learn/phrases.ts` | exists |
| `MOTIF_DEFAULTS.sectionCost`, `lengthWeight`, `repeatSimilarity` | Motif split weights | Cost per extra section (0.6), length penalty weight (0.7), similarity counted as a repeat (0.72). | see code | app | `src/learn/phrases.ts` | internal |
| `learn.chunkMeasures` | Section size | Length of the automatic sections when a song has no named sections. | 4 measures | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.useMarkers` | Use the song's section names | Songs with markers (Intro, Verse, Chorus…) are split there instead of into equal chunks. | On | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.ladder.enabled` | Raise the tempo as I improve | After enough good passes in a row, the tempo goes up a step. | On | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.ladder.target` | Good pass: accuracy at least | Accuracy (percent) a pass needs to count toward the next tempo step. | 90 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.ladder.reps` | Good passes per step | Good passes in a row before the tempo rises. | 3 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.ladder.step` | Tempo step | Percent added to the tempo at each step (up to 100%). | 5 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.wait.earlyMs` | Wait: accept keys early (ms) | In Wait for me, a note can be played this long before its bar reaches the line. | 400 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.wait.requireHeld` | Wait: hold chords together | In Wait for me, every note of a chord must be down together before the music moves on (rolling is fine). Off: each note only has to be struck once. | On |
| `learn.wait.onMistake` | Wait: on a mistake | Wait for the right key; Go back (one jump per mistake, wrong keys while reorienting not counted); or Keep going (a wrong key still moves on, counted). | Wait for the right key | app | "On a mistake" select, Play along: Falling notes (`src/learn/learnStore.ts`, `keepGoing` in `judge.ts`) | exists |
| `learn.wait.backTo` | Back on mistake goes to | A few beats, the start of the measure, or the start of the selection; resets stay put when already on their first note. | A few beats | app | Select next to "Back … on mistake" (`backTarget` in `src/learn/song.ts`) | exists |
| `learn.wait.backBeats` | Beats back on mistake | Beats Back on mistake goes back, from the beat of the missed note; never before the selection. | 1 | app | `src/learn/learnStore.ts`, `beatBefore` (`src/learn/song.ts`) | exists |
| `BACK_DEBOUNCE_MS` | Back on mistake debounce | Wrong keys within this of a jump count once (one smudged chord = one jump). | 400 ms | app | `src/learn/learnStore.ts` | internal |
| `learn.wait.autoStart` | Wait: start when I play | In Wait for me, playing the first note of the selection starts it; playing the awaited note resumes a paused pass. Other keys do nothing. | On | app | Play along: Falling notes (`src/learn/learnStore.ts`) | exists |
| `learn.wait.strict` | Wait: only when all right | The music moves on only when exactly the right keys are down; a held wrong key stops it until released. Keys still sounding from earlier notes are fine. | On | app | Play along: Falling notes (`src/learn/judge.ts`) | exists | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.play.windowMs` | Play along: timing window (ms) | How far (real milliseconds) from its time a key can be and still count for a note. | 180 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.play.perfectMs` | Play along: on-time window (ms) | Hits within this are on time; others are early or late. | 75 | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.theory` | Show harmony | Show the chord at the playhead (root, quality, inversion, intervals, Roman numeral) in the side panel. | Off | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.sidebar` | Side panel | Show progress, harmony and settings beside the falling notes. | On | app | Play along: Falling notes (`src/learn/`) | exists |
| `learn.otherHandBars` | Other hand while practising one | Practising one hand: hide the other hand's bars and key lights (still heard with Other hand on), or show them dimmed. | Hide | app | Play along: Falling notes stage and keyboard | exists |
| `learn.scoreKeyboard` | Keyboard with sheet music | Sheet-music-only view: Hidden, What you played (pressed keys; the right key appears only after a wrong one), or Guide (lit next notes). Reading practice should not show the answer. | What you played | app | `Stage` in `src/learn/LearnPage.tsx` | exists |
| `learn.coach.wrongRateSlower` | Coach: slow down when wrong keys reach | After a pass, the coach suggests slowing down when wrong keys are at least this % of the notes. | 5 % | app | `coachRules.ts` (Fundamentals pass coach) | exists |
| `learn.coach.changeSlowMs` | Coach: late chord changes | Chord / hand-position changes landing this many ms late on average count as slow transitions: slow down and loop the slowest change. | 200 ms | app | `coachRules.ts` (Fundamentals pass coach) | exists |
| `learn.coach.timingOk` | Coach: timing good enough | In Play, timing below this % in time suggests slowing down. | 85 % | app | `coachRules.ts` (Fundamentals pass coach) | exists |
| `learn.coach.roughAccuracy` | Coach: rough pass below | Note accuracy below this % is a rough pass: much slower, Wait for me, loop the trouble spot. | 70 % | app | `coachRules.ts` (Fundamentals pass coach) | exists |
| `learn.coach.greatAccuracy` | Coach: great pass from | Note accuracy from this % (with few wrong keys and good changes) is a great pass: faster, next step or a new key. | 95 % | app | `coachRules.ts` (Fundamentals pass coach) | exists |
| `learn.coach.slowerStep` | Coach: slow-down step | Tempo points the coach takes off (twice this for a rough pass). | 15 % | app | `coachRules.ts` (Fundamentals pass coach) | exists |
| `learn.coach.fasterStep` | Coach: speed-up step | Tempo points the coach adds after a great pass. | 10 % | app | `coachRules.ts` (Fundamentals pass coach) | exists |
| `learn.coach.feedback` | Feedback after each pass | The feedback card outside guided lessons: grade, reasons, next actions. | On | app | `FeedbackCard` in `src/learn/GuidedLessons.tsx` | exists |
| `learn.coach.hideSeconds` | Feedback hides after (s) | Playing hides the feedback; while looping it hides after this many seconds (0 = stays). | 5 s | app | `FundamentalsPage` coach | exists |
| `learn.coach.auto` | Coach adjusts automatically | Apply the suggested tempo / mode change before the next pass; the card says what changed. | On | app | `PassCoach` in `src/learn/GuidedLessons.tsx` | exists |
| `learn.noteLabelMaxPx` | Note name size on falling notes | Largest note-name size on bars (shrinks to fit); fingers in a badge above. | 18 px | app | `drawNoteLabel` in `src/instruments-ui/FallingNotes.tsx` | exists |
| `learn.tempoMax` | Fastest tempo (%) | Ceiling for the play-along tempo (slider, − / = keys, full-screen stepper, coach). | 200 % | app | `LearnStore.setTempo`, `Toolbar`, `TempoStepper` | exists |
| `learn.fullscreenHeader` | Header in full screen | Thin top line in full screen: page items (title, key, hands, view, next), chord now · numeral → next, chord you hold, measure, mode, tempo. | On | app | `FullscreenHeader` in `src/learn/LearnPage.tsx` | exists |
| `learn.fullscreenLearnOpen` | Learn panel open in full screen | Full-screen Learn pill/panel for generated exercises: exercise, key, what to practise, live chord you are playing. Remembers open/closed. | Off (collapsed) | app | `FullscreenLearn` in `src/learn/LearnPage.tsx` | exists |
| `learn.fullscreenHelp` | Help pill in full screen | After a pass with mistakes, a Help pill on the stage opens the feedback and suggestion (Do that) without leaving full screen. | On | app | `FullscreenHelp` in `src/learn/LearnPage.tsx` | exists |
| `learn.helpPauses` | Opening Help pauses | Opening the full-screen Help box pauses the music. | On | app | `FullscreenHelp` in `src/learn/LearnPage.tsx` | exists |
| `learn.doubleClickFullscreen` | Double-click for full screen | Double-click the falling notes to practise full screen; double-click again or Esc to leave. | On | app | Play along: Falling notes stage (`src/learn/LearnPage.tsx`) | exists |
| `learn.fullscreenWindow` | Full screen fills the display | Full-screen practice also puts the window into macOS full screen; off = the app window only. | On | app | `src/learn/LearnPage.tsx`, `setWindowFullscreen` (bridge) | exists |
| `learn.lastWorkId` | Last song | Internal: the song last opened, reopened on the next visit. Not in the registry list. | none | app | `src/learn/LearnPage.tsx` | internal |
| `learn.exercise.type` | Practice exercise | Generated scale, arpeggio, common progression or a Library song's chords. | Scale | app | Play along: Practice | exists |
| `learn.exercise.tonic` | Exercise key | Pitch class for generated scales and progressions (0 = C). | C | app | Play along: Practice | exists |
| `learn.exercise.view` | Practice view | Play along: Practice opens on preset cards (Recent, Recommended, All, search) or the player. | Presets | app | Play along: Practice | internal (page control) |
| `learn.exercise.recent` | Recent practice presets | Internal: preset ids opened recently, newest first (12). | empty | app | Play along: Practice | internal |
| `learn.exercise.everyKey` | Every key | Scales/arpeggios in all 12 keys round the circle of fifths, one section per key (Key menu › Every key). | Off | app | Play along: Practice | exists |
| `learn.exercise.everyType` | Every scale / chord type | Every scale type (scales) or major, minor, dominant 7th (arpeggios), one section each. | Off | app | Play along: Practice | exists |
| `learn.exercise.scaleKind` | Exercise scale | Scale or mode generated from the shared scale catalog. | Major | app | Play along: Practice | exists |
| `learn.exercise.octaves` | Exercise octaves | Range of generated scales and arpeggios. | 1 octave | app | Play along: Practice | exists |
| `learn.exercise.hands` | Exercise hands | Right, left one octave lower, or both in parallel octaves. | Right | app | Play along: Practice | exists |
| `learn.exercise.noteValue` | Exercise note value | Rhythm used by generated scale and arpeggio notes. | Quarter notes | app | Play along: Practice | exists |
| `learn.exercise.direction` | Scale direction | Ascending, descending, or both. | Up and down | app | Play along: Practice | exists |
| `learn.exercise.chordRoot` | Arpeggio root | Written root of the chord-library arpeggio. | C | app | Play along: Practice | exists |
| `learn.exercise.chordQuality` | Arpeggio chord | Major, minor or dominant-seventh voicing from the chord library. | Major | app | Play along: Practice | exists |
| `learn.exercise.inversions` | Arpeggio inversions | All valid positions or one selected inversion. | All inversions | app | Play along: Practice | exists |
| `learn.exercise.customProgression` | Custom progression | Text for the Custom… progression: Roman numerals (I vi ii V7, i ♭VI ♭III ♭VII) or chord names (C Am F G7); one chord per measure. | I vi ii V7 | app | Play along: Practice header (`parseProgression` in `src/learn/exercises.ts`) | internal (edited in the header) |
| `learn.exercise.progressionHands` | Chord chart hands | Which hand you play in progressions / song chords: both, right (chords), left (bass). | Both | app | Play along: Practice header | exists |
| `learn.exercise.progression` | Chord progression | Common chord chart generated in the selected key. | I–V–vi–IV | app | Play along: Practice | exists |
| `learn.exercise.leftHand` | Progression left hand | Held bass root or root–fifth–octave broken pattern. | Bass root | app | Play along: Practice | exists |
| `learn.exercise.qpm` | Exercise tempo | Base quarter-note tempo before the learning page's tempo percentage. | 60 bpm | app | Play along: Practice | exists |
| `learn.exerciseProgress` | Generated exercise progress | Internal `LearnPrefs` registry keyed by generated exercise identity. | empty | app | `src/learn/learnStore.ts` | internal |
| `learn.fundamentals.module` | Fundamentals module | Module selected on Play Along: Fundamentals (filters the exercise list). | 02 · Scales | app | Fundamentals header | internal (page control) |
| `learn.fundamentals.exercise` | Fundamentals exercise | Stable exercise definition id; choosing one applies its defaults (never the tonic). | One octave ascending and descending | app | Fundamentals header | internal (page control) |
| `learn.fundamentals.stage` | Fundamentals stage | Filter the exercise list by Learn, Drill, Test or Integrate; nothing is locked. | All stages | app | Fundamentals header | exists |
| `learn.fundamentals.tonic` | Fundamentals tonic | Pitch class used to resolve generated relative material. | C | app | Fundamentals header | exists |
| `learn.fundamentals.scaleKind` | Fundamentals scale | Shared scale-catalog kind used by applicable exercises. | Major | app | Fundamentals header | exists |
| `learn.fundamentals.difficulty` | Fundamentals difficulty | Register, phrase complexity and variation tier. | Beginner | app | Fundamentals header | exists |
| `learn.fundamentals.hands` | Fundamentals hands | Right, left or both when supported. | Right | app | Fundamentals header | exists |
| `learn.fundamentals.qpm` | Fundamentals tempo | Base quarter-note tempo before the player percentage. | 60 bpm | app | Fundamentals header | exists |
| `learn.fundamentals.meter` | Fundamentals meter | Written time signature and main-beat grouping. Compound meters click dotted-quarter beats; 5/4 groups 3+2 and 7/8 groups 2+2+3. | 4/4 | app | Fundamentals advanced | exists |
| `learn.fundamentals.seed` | Fundamentals variation seed | Deterministic seed: Replay preserves it and Regenerate changes it. | 1 | app | Fundamentals generator | internal |
| `learn.fundamentals.advanced` | Fundamentals advanced controls | Whether the relevant-only advanced configuration panel is expanded. | off | app | Fundamentals header | internal |
| `learn.fundamentals.octaveRange` | Fundamentals octave range | One to three octaves for definitions that support range selection. | 1 octave | app | Fundamentals advanced | exists |
| `learn.fundamentals.direction` | Fundamentals direction | Ascending, descending or both. | Both | app | Fundamentals advanced | exists |
| `learn.fundamentals.chordQualities` | Fundamentals chord qualities | Comma-separated stable chord-catalog ids allowed by the exercise. | major, minor | app | Fundamentals advanced | internal (page control) |
| `learn.fundamentals.scaleDegrees` | Fundamentals scale degrees | Comma-separated scale degrees allowed by the exercise. | 1–7 | app | Fundamentals advanced | internal (page control) |
| `learn.fundamentals.inversions` | Fundamentals inversions | Comma-separated zero-based chord positions allowed by the exercise. | root, first, second | app | Fundamentals advanced | internal (page control) |
| `learn.fundamentals.subdivision` | Fundamentals subdivision | Reusable rhythmic subdivision, independent of pitch order. | Quarter notes | app | Fundamentals advanced | exists |
| `learn.fundamentals.measures` | Fundamentals measures | Generated exercise length. | 8 measures | app | Fundamentals advanced | exists |
| `learn.fundamentals.ordering` | Fundamentals ordering | Teaching order or deterministic seeded shuffle. | Sequential | app | Fundamentals advanced | exists |
| `learn.fundamentals.accompaniment` | Fundamentals accompaniment | Supporting LH part under single-line exercises (intervals, scales, melodies): none, roots, chords, broken chords or arpeggio. | None | app | Fundamentals advanced | exists |
| `learn.fundamentals.melodyComplexity` | Fundamentals melody complexity | Motif, leap and chromatic-approach complexity. | Simple | app | Fundamentals advanced | exists |
| `learn.fundamentals.texture` | Fundamentals texture | Progression texture: whole-note chords, quarter chords, broken, arpeggio, LH roots + RH chords, LH chords + RH melody. | Whole-note chords | app | Fundamentals advanced | exists |
| `learn.fundamentals.voicing` | Fundamentals voicing | Root position, prescribed inversions or closest voicing. | Closest | app | Fundamentals advanced | exists |
| `learn.fundamentals.holdCommonTones` | Hold common tones | A note shared by consecutive chords is held instead of re-struck. | off | app | Fundamentals advanced | exists |
| `learn.fundamentals.view` | Fundamentals view | Modules (the course), Browse (cards: Recent, Recommended, all exercises with search) or Practice (the player). | Modules | app | Fundamentals page | internal (page control) |
| `learn.fundamentals.display` | Fundamentals view | Automatic per exercise (`displayFor` in `registry.ts`: easy reading → sheet music, harder → falling notes, every third → both; tests → falling), or always sheet music / falling notes / both. Right-click the stage. | Automatic | app | Fundamentals stage, right-click menu | exists |
| `learn.fundamentals.guided` | Guided step in progress | Internal: "training#step" of the guided lesson open on the player, or empty. | empty | app | Fundamentals guided lessons (`lessons/`) | internal |
| `learn.fundamentals.guidedDone` | Guided steps passed | Internal: steps passed at the lesson accuracy, for ticks and Continue. | empty | app | Fundamentals Lessons view | internal |
| `learn.fundamentals.changeAfter` | Change after loops | While looping, change the exercise after N whole passes (0 = never). | 0 | app | Fundamentals header toggles | exists |
| `learn.fundamentals.changeMode` | Change to | Smart (shape drills → next key; musical exercises → new notes, then key) / new notes / next key / mix / next step. | Smart | app | Fundamentals header toggles | exists |
| `learn.fundamentals.atEnd` | At the end of an exercise | Loop, or continue to the next lesson and start it (bottom bar toggle; Skip to next is always there). Sets `learn.loop` when changed. | Loop | app | Fundamentals bottom bar | exists |
| `learn.fundamentals.judging` | Fundamentals judging | Per-exercise judging (pitch class, rhythm only, free play) or always exact keys. | Per exercise | app | Fundamentals advanced, `learnStore.openGenerated` | exists |
| `NOTE_GATE`, `GENERATED_RANGE`, `HAND_SPAN`, `FLUENT_ACCURACY` | Fundamentals generator constants | Sounding fraction of a generated note (0.92), generated range C2–C8, one-hand span 14 semitones, fluency threshold 90 %. | see code | app | `src/learn/fundamentals/` | exists (constants) |
| `learn.fundamentals.noteNames` | Fundamentals note names | Key-aware note-name hints, independent of practice mode. | on | app | Fundamentals hints | exists |
| `learn.fundamentals.fingerings` | Fundamentals fingerings | Conventional fingering next to note names: major/minor scales (1–2 octaves) and triad/7th arpeggios from `data/piano-fingering.json` (`npm run fingering:gen` → `fingeringData.ts`). | on | app | Fundamentals hints | exists |
| `learn.fundamentals.conceptLabels` | Fundamentals concept labels | Current chord, Roman numeral, degree or interval labels. | on | app | Fundamentals hints | exists |
| `learn.fundamentals.favorites` | Fundamentals favorites | Internal saved normalized configurations and seeds. | empty | app | Fundamentals persistence | internal |
| `learn.fundamentals.progress` | Fundamentals progress | Internal history plus separate conceptual/key execution mastery. | empty | app | Fundamentals persistence | internal |
| `hardware.midiAutoOpen` | Open MIDI inputs automatically | Open every MIDI keyboard as soon as it is connected; a port closed by hand stays closed. | On | app | `src/engine/EngineContext.tsx`, Settings › MIDI input | exists |
| `hardware.midiClosedPorts` | MIDI inputs closed by hand | Internal: names auto-open skips. Not in the registry list. | none | app | `src/engine/EngineContext.tsx` | internal |
| `ui.presetSearchThreshold` | Search box on card pages after | Card pages (Practice presets, Fundamentals Browse) show a forgiving keyword search above this many cards. | 15 | app | `src/components/ui/PresetCards.tsx` | exists |
| `ui.settingsShortcut` | D opens | What the D key opens: the full settings window or the quick sheet. | Full settings | app | `src/components/Shortcuts.tsx` | exists |
| `MIDI_OUT_POLL`, `TEST_NOTE_SECONDS` | MIDI output hot-plug poll, test note | Output port re-scan interval (2 s) and test-note length (0.6 s). | 2 s, 0.6 s | app | `crates/voiceloop-engine/src/midi_out.rs` | exists (engine) |
| `GRID_SIXTEENTH`, `GRID_TRIPLET`, `HAND_SPAN`, `IDLE_HAND_SPREAD`, `MAX_VOICES_PER_STAFF` | MIDI import quantize and hands | Quantize grid (16ths when ≥ 90 % of onsets sit on it, else 1/12 quarter), hand span 14 semitones, split wide one-hand groups above 7 semitones, 4 voices per hand. | see code | app | `crates/voiceloop-score/src/midi_import.rs` | exists (engine) |

### Study

| Registry entry | Purpose | Default |
| --- | --- | --- |
| study.records | Editable analysis and collection snapshots | Empty |
| study.history | Recently opened interactive scenes | Empty |
| study.resume | Continue exploring | Empty, uses STUDY |
| STUDY | Scene defaults for pitches, key, scale, layers, layout, pattern, builder and playback | C major, chromatic, Build chord, quarter note at 90 BPM |
| STUDY_LIMITS | Duration choices, click velocity, gate, phrase length, history, trails, rotation, ring and branch bounds | See src/settings/registry.ts |
