# VoiceLoop Pocket Song Builder — next features reference check

**Date:** 2026-11-19  
**Scope:** pre-build, read-only review of A–F. No files changed; no app, microphone, Cargo, or Xcode commands run. GPL/AGPL projects were considered for behavior only; no code was inspected or reused.

## Summary

The requested features fit the existing architecture, with three important boundaries:

1. The phone piano roll should be a dedicated editor, not expanded inline inside `PartCard`. Mobile piano-roll complaints consistently come from scroll, zoom, selection, and note-resize gestures competing for the same touch.
2. Per-track loop clocks and layered overdubbing already exist in `crates/voiceloop-engine/src/looper`. Song Builder should reuse those primitives. `song.rs` should remain the scheduled drum/melody player, not grow a second audio-clip and overdub engine.
3. The lock/unlock bug is primarily lifecycle ownership. SwiftUI `scenePhase` is UI visibility, not audio-session state. Pocket currently stops on `.background` and blindly starts again on `.active`, while the Rust engine separately observes interruptions, routes, and media resets. That creates competing recovery paths.

Recommended defaults:

| Feature | Default |
| --- | --- |
| Piano-roll snap | Existing song grid: **1/8 note**; choices Off, 1/16, 1/8, 1/4 |
| New note length | Existing `songBuilder.melodyNoteBeats`: **0.5 beat** |
| Minimum note length | **1/16 note** |
| Piano-roll long press | **400 ms**, with movement tolerance so scrolling never creates notes |
| Note taper | **100 ms** default; choices 25, 50, 100, 250, 500 ms |
| Chord surface | Seven **key-aware diatonic chord strips**, triads by default |
| Track length | 1, 2, 3, 4, 6, or 8 bars initially |
| Combined phrase | **LCM of track lengths**, capped at 32 bars; explicit alternate “Longest track” setting |
| Looper overdub | Next track-loop boundary; 100% feedback/no decay; each pass is its own undoable layer |
| Piano sound | Small, derived Salamander sample set: roughly **10–20 MB compressed**, 2 velocity layers, 25–30 zones |

---

## Reference check — A. Phone piano-roll note editor

Compared with:

- **GarageBand iPhone:** double-tap region → Edit; one-finger scroll, vertical pitch scroll, pinch zoom; selected notes move by dragging; a dedicated end handle changes duration. Adding notes requires an explicit Add Notes mode rather than overloading ordinary scrolling. [Apple’s note-editor guide](https://support.apple.com/en-asia/guide/garageband-iphone/chsf2f99dfe/ios)
- **FL Studio Mobile:** tap empty grid to add; long-press note to delete; tap note for Copy/Delete/Snap; long-press background begins box selection; explicit snap choices from 1/64 through bars. [FL Studio Mobile editor manual](https://www.image-line.com/fl-studio-learning/fl-studio-mobile-online-manual/html/plugins/FL%20Studio%20Mobile_Editors.htm)
- **Ableton Note:** full-screen MIDI editor with grid, loop brace, operations, quantization and velocity; note length uses a right-side handle. [Ableton Note manual](https://www.ableton.com/en/note/manual/)
- **BandLab mobile:** conventional long-press note editing, but user reports repeatedly describe ambiguity between moving and stretching notes.

### Recommended interaction

Opening:

- Long-press a measure in `MelodyNoteStrip` for 400 ms → full-screen editor focused on that measure.
- A small “Edit notes” action should also exist in the track’s `…` menu for discoverability and accessibility.
- “Long-press anywhere on a track for more options” applies to the card outside interactive controls. Menu: Edit notes, Loop length, Duplicate, Clear, Delete, Track settings.
- Gesture precedence:
  1. Controls such as level/FX buttons win.
  2. Long-pressing a melody measure opens the note editor.
  3. Long-pressing the remaining card opens track options.

Inside the editor:

- One-finger drag on empty background: horizontal/vertical scroll.
- Pinch: zoom both axes around the fingers.
- Tap note: select and audition it.
- Drag note body: move time and pitch.
- Drag left/right handles: change start/end independently.
- Handles may look about 12–16 pt wide, but require invisible **44 pt minimum hit areas**.
- Long-press empty space: add at the snapped time/pitch using the current default length.
- Long-press note: menu exactly matching the requested actions:
  - Add note
  - Remove
  - Shorten to nearest beat
  - Taper…
- “Taper…” opens 25/50/100/250/500 ms choices and stores the fade nondestructively on the note.
- Two-finger pan should always pan, even when starting over a note.
- While a handle is active, autoscroll near screen edges, but cap speed so a note cannot jump several bars.

Defaults:

- Snap follows the song’s existing `pocket.quantizeSubdivision`, currently 1/8.
- Editor picker: Off / 1/16 / 1/8 / 1/4. Triplets can be added later.
- New notes: 0.5 beat, preserving the existing setting.
- Minimum note: 0.25 beat, unless Snap is Off; then use 20 ms internally.
- “Shorten to nearest beat”: move the end to the closest preceding beat boundary that remains after the start; if that would erase the note, use one grid step.
- Taper: 100 ms default, clamped to at most half the sounding duration.
- Preserve raw note timing. Snapping changes the editable rendered position, not the original performance timestamp.

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Scroll is misread as selection or note movement | FL Studio Mobile users report oversensitive piano-roll touches and scrolling selecting content. [Discussion](https://www.reddit.com/r/FLStudioMobile/comments/1lnt1rb/genuinely_feel_like_tearing_my_hair_out/) | Missing editor | **Handled in plan:** movement threshold, background pan, two-finger pan priority |
| Deleting a note unexpectedly scrolls or snaps the view | Recurring FL Studio Mobile review complaint. [App Store reviews](https://apps.apple.com/us/app/fl-studio-mobile/id432850619?see-all=reviews) | Missing editor | **Handled in plan:** context deletion never changes viewport |
| Start/end handles are difficult to distinguish on a phone | BandLab and FL mobile complaints; GarageBand exposes a dedicated duration handle | Missing | **Handled in plan:** explicit handles and large hit targets |
| Long-press empty space conflicts with scrolling | Common consequence of gesture overloading | Missing | **Handled in plan:** 400 ms plus movement cancellation |
| No multi-note selection or bulk quantize | GarageBand and FL support selection | Missing | **PENDING:** lasso/multi-select after the single-note editor is stable |
| Velocity editing | All three editors expose it | Velocity already exists in `SongEvent`, but no editor | **PENDING:** selected-note velocity slider |
| Taper/fade per MIDI note is unusual | Audio editors expose fades; MIDI editors normally expose gate/release | `SongEvent` has length only; instrument release is global | **PENDING:** per-event taper field and renderer envelope |
| Accessible editing without gestures | GarageBand has VoiceOver-specific note editing | Missing | **PENDING:** selected-note inspector with Start, Length, Pitch, Fade and Delete controls |

Deliberately different: long-press-empty adds a note because the owner requested direct creation. GarageBand’s explicit Add Notes mode is safer for bulk entry, so a future “Draw” toggle remains reasonable.

---

## Reference check — B. Chord shortcuts on the one-octave piano

Compared with:

- **GarageBand iPhone:** chord strips replace the keyboard; each strip has five upper voicing/register segments and three bass segments, plus custom chords and autoplay patterns. [Keyboard/chord-strip guide](https://support.apple.com/en-kz/guide/garageband-iphone/chs39282dbe/ios)
- **GarageBand custom chords:** root, quality, extension and alternate bass can be edited per strip and shared across the song. [Custom-chord guide](https://support.apple.com/en-asia/guide/garageband-iphone/chsab9d1c4c/ios)
- **Logic Pro for iPad:** separate chord-strip play surface with upper chord and lower bass regions; chords can be edited.
- **Logic chord progressions:** represents progressions as key-relative Roman numerals so they transpose with the project key. [Logic progression guide](https://support.apple.com/en-ca/guide/logicpro-ipad/lpip4c6c1f2f/ipados)

### Recommended design

Add a `Notes | Chords` switch above `PianoKeyboard`.

In Chords mode:

- Replace the 12-key surface with seven wide strips for the project’s scale degrees.
- Show both function and actual chord: `I · C`, `ii · Dm`, `iii · Em`, `IV · F`, `V · G`, `vi · Am`, `vii° · Bdim`.
- Tap: play/record the triad.
- Upper half: normal/root voicing.
- Lower half: bass note plus chord, borrowing GarageBand’s split-strip idea without five tiny vertical zones.
- Swipe up/down before release: next/previous inversion.
- Long-press: choose triad, 7, maj7, m7, sus2, sus4, or edit individual notes.
- Chord notes are recorded as ordinary simultaneous note events. The piano roll therefore needs no special chord object to render or edit them.

Defaults:

- Key-aware diatonic chords, C major for a new song until a project key/scale setting exists.
- Triads by default.
- Closed voicing centered near the current keyboard octave.
- Inversions chosen to minimize movement from the preceding chord when `Auto voice leading` is enabled; default **on**.
- Provide a second behavior behind a setting, per the project rule:
  - **Key-aware** — default.
  - **Fixed/custom strips** — preserve exact named chords through key changes.

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Pocket has no project key/scale model | Key-aware strips in GarageBand/Logic depend on song key | Only per-track enabled pitch classes exist | **PENDING, prerequisite:** project key and scale, default C major |
| Chord strips take over too much phone space | GarageBand uses a separate mode | Current piano already uses most available width | **Handled in plan:** Notes/Chords mode switch |
| Users cannot find custom chord editing | Recurring GarageBand questions despite the feature existing | Not built | **Handled in plan:** long-press a strip, plus Edit chords in track menu |
| Chords become surprising after a key change | Key-relative versus fixed chords are both reasonable | Not defined | **Handled in plan:** key-aware/fixed setting; do not silently rewrite fixed chords |
| Dense extensions sound muddy on phone speakers | Mobile chord instruments commonly crowd the low register | Not handled | **Handled in plan:** triads default, constrained voicing, optional bass |
| Strips can get “stuck” if touch cancellation is lost | Existing piano already explicitly handles cancelled touches | Existing `PianoKey` handles cancellation | **Handled:** reuse the same touch-down/release surface |
| Arpeggiator and comping patterns | GarageBand offers both | Missing | **PENDING, nice-to-have** |

Deliberately different: seven scale-degree strips instead of eight arbitrary chord slots. The key-relative labels teach the harmonic role and transpose cleanly, while fixed/custom mode covers songs that need borrowed chords.

---

## Reference check — C. Different loop lengths per track

Compared with:

- **GarageBand Live Loops:** cells in one column may have different durations, start together, and loop independently; launch changes obey a Time Snap value. [Live Loops guide](https://support.apple.com/en-mide/guide/garageband-iphone/chsd95b06794/ios)
- **Loopy Pro:** first loop often establishes a master cycle, but individual clips may have custom lengths; phase preservation is on by default and the longest playing loop defines musical phase. Length quantization defaults on. [Loopy Pro manual](https://loopypro.com/manual/)
- **Ableton Note:** fixed capture lengths of 1, 2, 4 or 8 bars, free capture, and clips up to 16 bars. [Capture guide](https://help.ableton.com/hc/en-us/articles/5953167728796-Capture-in-Note)
- **Launchpad hardware/apps:** fixed-length recording commonly exposes 1–8 bars directly.

The desktop looper has already implemented Bars, Multiple, Free and Song modes with independent per-track clocks. Song Builder still has one global `SongSpec.loop_beats`.

### Recommended model and UI

For Song Builder, begin with grid-locked lengths only:

- Each part stores `loopBars`.
- Picker: 1, 2, 3, 4, 6, 8 bars.
- New parts default to the current song length, currently 2 bars.
- Track card shows a visible `1 bar`, `3 bars`, etc. badge.
- The overview ruler shows the full combined phrase.
- Shrinking a track does not delete out-of-range notes immediately; retain them as hidden source data so Undo or re-expansion restores them.

Combined phrase:

- Compute the true repeating phrase as `LCM(track lengths)`.
- Examples:
  - 1 + 4 bars → 4 bars.
  - 3 + 4 bars → 12 bars.
  - 2 + 6 bars → 6 bars.
- Cap automatic LCM at 32 bars. If it exceeds the cap, require an explicit song phrase length instead of silently creating a very long editor.
- Also implement the reasonable alternative behind `songBuilder.phraseLengthMode`:
  - `fullCycle` — LCM, recommended default.
  - `longestTrack` — display/arrange only through the longest track while shorter tracks continue cycling.
- Playback itself must always use absolute track phases from a shared song origin; the phrase-length choice affects the editing/arrangement horizon, not timing.

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Track length is hard to see | Live-loop tools expose length on each clip/cell | Pocket shows one global bar count | **Handled in plan:** per-card badge and track ruler |
| “Song length” is ambiguous for 3-vs-4-bar loops | Loopy uses a master/longest phase; mathematical full repeat is 12 | Undefined | **Handled in plan:** LCM default plus explicit Longest mode |
| LCM can explode | General polymeter problem | Track range can produce very long phrases | **Handled in plan:** 32-bar cap and explicit phrase length |
| Changing loop length may destroy material | Mobile loop editors often crop destructively | Current global shrink drops material, though Undo restores it | **PENDING:** hidden nondestructive source span per track |
| Launching or recording starts at the wrong phase | Loopy Pro documents substantial phase-preservation behavior | `song.rs` only has one schedule | **Handled in plan:** common origin, absolute grid math, next own-loop boundary |
| Users confuse track loop length with project section length | Recurring Live Loops confusion | Both currently called Bars | **Handled in plan:** labels “Track loop” and “Full phrase” |
| Free unsynced loops | Loopy Pro supports them | Desktop engine supports Free; Song Builder does not need it initially | **Not applicable for first Song Builder slice**; later expose as an advanced mode |

---

## Reference check — D. Looper track

Compared with:

- **Loopy Pro:** preset or free recording, independent count-in/count-out, phase preservation, overdub-specific quantization, retrospective capture and layered undo. Length quantization and auto count-out default on. [Loopy Pro manual](https://loopypro.com/manual/)
- **GarageBand Live Loops:** audio recording into cells; MIDI instruments can merge new recordings into existing cell content. [GarageBand recording guide](https://support.apple.com/en-lb/guide/garageband-iphone/chsd0ccaf923/ios)
- **Koala Sampler:** sequence-length recording, global Undo/Redo and resampling; its workflow is sample/sequencer-oriented rather than a true layer-preserving looper. [Koala sequence manual](https://manual.koalasampler.com/mobile/5-sequence/)
- **BandLab:** cycle recording and Undo/Redo, but its mobile “Looper” primarily launches prepared sample packs rather than acting as a VoiceLoop-style audio looper.

### Recommendation: reuse `crates/voiceloop-engine/src/looper`

Do **not** add raw audio clips, capture buffers, overdub mixing and undo stacks directly to `song.rs`.

Use the existing looper implementation because it already provides:

- realtime-safe preallocated recording buffers;
- independent per-track clocks;
- latency-aligned input;
- immutable base takes plus separate overdub layers;
- Undo/Redo by layer;
- pool exhaustion and maximum-length handling;
- loop seam fades and absolute-frame scheduling;
- persistence/export infrastructure already designed around audio layers.

Suggested implementation boundary:

```text
Song transport: tempo, meter, shared origin
        │
        ├── SongPlayer: drum and melody event schedule
        │
        └── Looper-backed audio parts:
              per-track clock derived from Song transport
              immutable base take
              additive overdub layers
              per-track FX/gain/mute
```

The cleanest route is to extract or expose the looper’s track/layer recorder and renderer behind a shared engine-internal interface. A Pocket looper part should follow the Song transport’s tempo and origin rather than run an unrelated second transport. `song.rs` may coordinate the shared clock and mix buses, but should not own audio-layer algorithms.

Recommended behavior:

- First recording and overdubs start at the next boundary of that track’s loop.
- Record exactly one track cycle by default.
- One-bar count-in only when starting from stopped.
- Each overdub pass creates one layer.
- Undo removes only the latest overdub; base take remains.
- Redo restores it until a new overdub invalidates redo.
- Feedback/decay: **100%** by default—previous layers remain unchanged.
- Optional decay belongs behind a setting later; never rewrite immutable layers.
- Stop recording on interruption or input-route loss and retain the valid portion as a recoverable incomplete take.
- Show layer count and an obvious Undo last layer action on the track card.

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Accidental timing error on first loop determines everything | Loopy exposes preset lengths, phase preservation and free modes | Existing looper handles synced/free/fitted takes | **Handled:** use preset Song Builder track length by default |
| Undo erases too much | Layered loopers distinguish last overdub from clearing the loop | Existing looper layer Undo/Redo | **Handled** |
| Feedback decay is destructive or difficult to undo | Loopy exposes decay and layer peeling | Existing layers are immutable | **Handled by default:** no decay; **PENDING** nondestructive rendered decay |
| Speaker bleed is rerecorded | Common phone-looper problem | Pocket already mutes parts during mic capture | **Partly handled; PENDING:** confirm tail/send muting and headphones behavior |
| Memory grows with track length × layers | Existing fixed layer pool reserves substantial memory | Known looper limitation | **PENDING:** Pocket-specific pool budget and clear capacity UI |
| Song and looper transports drift or restart differently | Risk unique to combining existing engines | `SongPlayer` and `LooperCore` currently have separate state | **PENDING, must-have:** shared origin/tempo and restart tests |
| Mono looper cannot preserve stereo imports or effects | Current capture path is mono | Not required for phone mic capture | **Not applicable initially; PENDING for imported stereo clips** |
| CPU spikes/crackling with complex routing and mismatched rates | Recurring multi-app looper complaint. [Example](https://www.reddit.com/r/LoopyPro/comments/1wbn35c/loopy_pro_ableton_setup/) | Pocket is single-app but still has many FX buses | **PENDING:** fixed per-track voice/layer budget and device stress test |

---

## Reference check — E. Better piano sound without a huge app

Compared with:

- Current VoiceLoop synthesized piano: essentially zero sample footprint, but it cannot reproduce the attack, body and velocity-dependent timbre of a real piano.
- **Salamander Grand Piano V3:** Yamaha C5, 48 kHz/24-bit, 16 velocity layers, **394+ MB** in the listed distribution; CC BY 3.0. [SFZ Instruments catalog](https://sfzinstruments.github.io/pianos/)
- **University of Iowa MIS Piano:** chromatic Steinway Model B recordings at pp/mf/ff; individual raw AIFF files are roughly 1–13 MB each. The university explicitly says the recordings may be downloaded and used “for any projects, without restrictions.” [MIS collection](https://theremin.music.uiowa.edu/mis.html), [piano files](https://theremin.music.uiowa.edu/MISPiano.html)
- **Pianobook:** many high-quality packs, but its FAQ permits use in compositions while forbidding redistribution of libraries and admits it cannot guarantee every upload’s copyright status. That makes bundling samples in an app unsuitable without direct permission from the particular uploader. [Pianobook FAQ](https://www.pianobook.co.uk/faq/)
- **GeneralUser GS:** 30.8 MB for the whole GM SoundFont, with a permissive project license, but its own license warns that some contained samples have uncertain provenance. [File size](https://github.com/mrbumpy409/GeneralUser-GS/blob/main/GeneralUser-GS.sf2), [license](https://github.com/mrbumpy409/GeneralUser-GS/blob/main/documentation/LICENSE.txt)

### Recommendation

Use a deliberately reduced **Salamander-derived piano**, not a complete SoundFont and not synthesis alone:

- 25–30 source notes spaced every minor third.
- Two velocity layers initially: medium and hard.
- Mono downmix.
- Trim long room tails.
- Short looped sustain section plus a shared or per-zone release tail.
- Store compressed assets; decode/preload outside the realtime callback.
- Estimated app payload: **10–20 MB compressed**.
- Expected decoded mono working set: approximately **20–40 MB**, depending on sustain-loop length.
- Required attribution: “Salamander Grand Piano V3 by Alexander Holm, CC BY 3.0,” plus the license text and a note describing downmixing, trimming, looping and compression.

This is materially better than the existing oscillator piano while remaining far smaller than the full 394+ MB library. Keep the synthesized voice as a zero-download fallback and for low-memory conditions.

University of Iowa is a credible alternate source, especially because its permission language is broad and it offers only three velocity layers. Before shipping, preserve a snapshot/PDF of that permission page and request written confirmation if App Store redistribution risk needs to be minimized.

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Full piano libraries are too large | Salamander 394+ MB; several alternatives are 650 MB–4.9 GB | Current synth is tiny | **Handled in plan:** reduced 10–20 MB pack |
| One velocity layer sounds static | Sample-library and piano-player expectation | Current synth changes amplitude/timbre algorithmically only | **Handled in plan:** two recorded velocity layers |
| Sparse zones sound transposed or “chipmunked” | Common small-bank compromise | Not applicable yet | **Handled in plan:** minor-third spacing; audition boundary notes |
| Sample starts add latency | Piano-library recurring problem | Existing synth attacks immediately | **PENDING:** trim leading silence and test note-on latency |
| Voice stealing clicks | Mobile polyphony limit | Existing `SongPlayer` steals the quietest voice | **PENDING:** short steal fade and piano-specific polyphony budget |
| Sustain/release consumes memory | Full samples have long tails | No sampled piano yet | **Handled in plan:** looped sustain and bounded releases |
| Pianobook redistribution is not allowed by its general terms | Pianobook FAQ | Would require bundling source samples | **Not applicable:** do not bundle Pianobook content without direct permission |
| GeneralUser sample provenance is uncertain | GeneralUser’s own license | A commercial app needs clean provenance | **Not applicable:** do not use it as the bundled default |
| University of Iowa has permission language but no standard SPDX/CC identifier | MIS page | Legally usable wording, but less conventional than CC BY | **PENDING:** archive permission evidence or obtain written confirmation |

---

## Reference check — F. Locking, unlocking, background audio and interruptions

Compared with:

- **GarageBand iPhone:** exposes “Run in Background”; playback and active recording may continue after leaving the app. [GarageBand guide](https://support.apple.com/en-asia/guide/garageband-iphone/chsb34ba051/ios)
- **Koala Sampler:** explicit Background Audio switch on iOS. [Koala settings](https://manual.koalasampler.com/mobile/8-settings/)
- **Loopy Pro:** also exposes background audio; users who miss the setting report audio stopping immediately after swiping away. [Example discussion](https://www.reddit.com/r/LoopyPro/comments/1uh1b2j/splitscreen_possible/)
- **Apple platform behavior:** background/lock continuation requires an appropriate audio-session category plus the Audio background mode. [Apple media playback configuration](https://developer.apple.com/documentation/avfoundation/configuring-your-app-for-media-playback)

### Current Pocket gaps

The inspected code already observes legacy interruption, route-change and media-reset notifications in Rust, but:

- `PocketApp` treats `.background` as an instruction to stop and `.active` as an instruction to call `start_audio`.
- Swift and Rust can therefore race to recover the same session.
- `appWentBackground()` calls `stop_input`, but does not clearly stop/deactivate the output session despite its comment.
- The native Pocket Xcode target does not currently declare the Audio background mode; the separate Tauri plist does.
- The engine automatically restarts after a media-services reset, while current Apple guidance says to recreate audio objects but not restart playback/recording until user action.
- Route changes currently restart audio generically. Apple specifically recommends pausing when headphones are disconnected to avoid suddenly playing through the speaker. [Apple route-change guidance](https://developer.apple.com/documentation/avfaudio/responding-to-audio-route-changes.md)

### Correct lifecycle handling

#### 1. Scene phase

Use `scenePhase` only for UI/application visibility:

- `.background`: save project/UI state, stop display timers and clear transient touch states.
- Do not stop or restart audio solely because the scene changed.
- `.active`: refresh displayed engine/session status and retry only if the engine reports that audio should be active but is not.

Apple describes `ScenePhase` as scene operational state and warns that background can precede termination; it is not an audio-session interruption signal. [ScenePhase documentation](https://developer.apple.com/documentation/swiftui/scenephase.md)

#### 2. Background/lock policy

Add Audio background mode to the actual `VoiceLoopPocket` target.

Expose one app setting:

- `songBuilder.backgroundAudio`
  - `whilePlaying` — recommended default: continue while playing or recording; deactivate when idle.
  - `always` — useful with other music apps/controllers.
  - `off` — stop and deactivate on background.

When the setting permits it:

- Keep playback running across screen lock.
- Keep microphone input only while an actual take, overdub, training operation, or explicitly armed live-input mode needs it.
- Never hold the microphone merely to keep the process alive.
- On becoming idle, stop input first, then deactivate the nonmixable session with `notifyOthersOnDeactivation`.

#### 3. Interruption

For the deployment range through iOS 26:

- On `.began`: mark interrupted, stop/park streams, end or preserve an incomplete take, remember whether playback was active, and update the UI.
- On `.ended`: reactivate and resume only when `.shouldResume` is present and the user had not paused during the interruption.
- Do not assume every began notification receives an ended notification.

For iOS 27+, adopt the new `didBecomeInactive`, `didBecomeActive`, and `resumptionRecommendation` notifications; Apple introduced these specifically because legacy begin/end events can become unmatched. [Apple interruption guidance](https://developer.apple.com/documentation/avfaudio/handling-audio-interruptions.md)

One component should own this state machine—preferably the Rust control thread, with Swift forwarding foreground intent/settings only.

#### 4. Route changes

On `routeChangeNotification`:

- Re-read the granted sample rate, buffer duration, channel counts, latencies and current route.
- `newDeviceAvailable`: rebuild streams if the format changed; preserve playback state.
- `oldDeviceUnavailable`:
  - stop recording immediately;
  - if the removed route carried output, pause rather than switching audible playback to the phone speaker;
  - show “Headphones disconnected.”
- `categoryChange`, `routeConfigurationChange`, Bluetooth/AirPlay transitions: rebuild only when the granted format or usable route changed.
- Preserve song and looper musical positions, but restart input clock anchors and latency mapping.

#### 5. Media services reset

On `mediaServicesWereResetNotification`:

- Dispose of every orphaned CPAL/RemoteIO stream and converter.
- Reapply category, mode, options, preferred rate and preferred buffer.
- Recreate streams and clock anchors.
- Restore song/looper data in a stopped state.
- Require the user to tap Play/Record again.

Apple explicitly requires recreating audio objects and session configuration and says not to restart media processing until user action. [Media-services reset documentation](https://developer.apple.com/documentation/avfaudio/avaudiosession/mediaserviceswereresetnotification.md)

#### 6. Microphone in the background

`playAndRecord` is appropriate while recording. Background recording is allowed when the Audio background mode is present, but it should be tied to a user-visible, active recording operation.

Policy:

- Continue an active take through lock if `backgroundAudio != off`.
- Do not leave voice-drum recognition or pitch tracking active indefinitely after playback/recording stops.
- If the session is interrupted or the input route disappears, close the take at the last valid captured frame and mark it incomplete/recoverable.
- On unlock, show what happened; do not silently overwrite or resume microphone capture.

| Gap or known problem | Source | Us | Action |
| --- | --- | --- | --- |
| Output dies after unlock | Common symptom when the session/streams are not reactivated coherently | Pocket has competing scene and engine recovery paths | **PENDING, must-fix:** one event-driven state machine |
| Background audio entitlement missing from Pocket target | Apple requires Audio background mode | Present only in Tauri plist | **PENDING:** add to native target |
| Scene background stops audio even when user expects playback | GarageBand/Koala/Loopy expose explicit policy | Pocket always suspends | **PENDING:** backgroundAudio setting |
| Missing end-interruption leaves app stuck | Apple explicitly warns legacy begin/end can desynchronize | Current engine waits for an end or Swift active restart | **PENDING:** foreground reconciliation; iOS 27 lifecycle notifications |
| Headphone removal suddenly plays on speaker | Apple privacy guidance | Current generic route restart may resume | **PENDING:** pause on old output removal |
| Media reset auto-resumes unexpectedly | Apple says recreate but await user action | Current engine restart path resumes running audio | **PENDING:** rebuild stopped |
| Background recording regressions occur across OS releases | GarageBand users report recording stopping despite its setting after OS updates. [Discussion](https://www.reddit.com/r/GarageBand/comments/1nnrvjs/garageband_wont_run_in_background_after_ios_26/) | Device validation has not run | **PENDING:** lock/unlock/interruption matrix on every supported iOS generation |
| Session owns mic while idle | Privacy/battery concern | Pocket already opens mic on demand | **Handled:** retain on-demand `InputReason`; verify after recovery |
| Route changes alter rate/buffer/latency | Apple route documentation | Engine snapshots granted values and has restart support | **Partly handled:** add reason-specific policy and clock-anchor tests |

## Recommended verification matrix

When implementation begins, the minimum native-device matrix should cover:

- Playing → lock 30 seconds → unlock.
- Recording mic → lock → unlock.
- Idle → lock → unlock → Play.
- Phone call accepted, declined and ended.
- Siri interruption with a spoken Pause command.
- Alarm interruption.
- Wired/USB headphones connected and removed during playback and recording.
- AirPods connected/disconnected and Bluetooth profile change.
- Control Center route change.
- Developer “Reset Media Services.”
- Background Audio setting Off / While Playing / Always.
- Every case checked for preserved song position, no duplicate engine, no dead output, no unintended speaker playback, correct mic indicator and recoverable partial take.

No repository changes were made.