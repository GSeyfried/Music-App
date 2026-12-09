# Games (Pitch Glider, Pitch Catcher, GROOVE Beat Practice, Beat Lab, Pulse Gap)

Navigation (2026-12-07): the Games tab opens on a hub grouped by skill
(Pitch: Pitch Glider · Ear: Pitch Catcher · Rhythm: GROOVE Beat Practice/Echo,
Beat Lab, Pulse Gap, and Rhythm Assessment). Range Finder
moved to Practice › Voice check (`src/practice/VoiceCheck.tsx`). Glider courses
come from the shared Library catalog (`src/library/`). See
[navigation](../navigation/README.md).

Rhythm-game direction, Echo, and the shared mnemonic/layered Beat Practice
engine live in [GROOVE](groove.md).
The larger percussion score/editor/calibration seams and their ownership are
tracked in [percussion follow-ups](PERCUSSION_FOLLOWUPS.md).

Pitch Catcher is an implemented no-microphone ear-training game: hear one
pitch, then catch its matching colored note while two, three, or four choices
fall from the sky. The notes wait at the catch line instead of failing a slow
answer. It supports 1–4 keyboard choices and replay, reveals both the caught
and correct pitch colors, and can add a choice after three correct catches.
The colored note picker controls which pitch classes can appear. Octave mode
either keeps every choice in one octave for that round or allows different
octaves across the saved voice range.

Status: Games tab built (merged 1d34530). Pitch Glider and the Range Finder
were tested with the simulated engine only; the user is now playing them on
real hardware.

Pitch Glider now supports finite courses as well as free flight. Bundled
courses include six scales and four complete public-domain melodies (Twinkle,
Mary Had a Little Lamb, Ode to Joy, and Frère Jacques). Saved Practice
references also become courses through their summarized note/timing data; raw
audio never crosses the bridge. Courses move by whole octaves toward the saved
voice range, retain their relative durations, can be previewed with the piano,
and end with a distinct completion state.

Pitch Glider currently scores one target note at a time. Full sing-through
melody matching—such as singing all of Twinkle and receiving per-note
matches/misses—fits the Practice Lab's reference-performance workflow and
remains PENDING there rather than being duplicated inside the arcade game.

Pitch Glider now uses exact semitone targets and has no hidden pitch or
stability verdict. Every pipe opening is drawn from that target's cents
tolerance plus the visible craft radius. Live `stabilityCents` expands a
clearly drawn wobble envelope, and the game only ends when that exact rendered
envelope touches a solid pipe. Pipe width provides the required steady-hold
time. The Super Easy/Easy/Medium values are PENDING real-voice tuning; Hard's
craft-centre clearance is fixed at ±25¢.

## Difficulty and note colors (implemented 2026-11-17)

1. **Difficulty and stability.** Super Easy / Easy / Medium / Hard use
   descending visible pitch-clearance targets. Hard gives the craft centre
   exactly ±25¢ around the exact target semitone. Wider pipes at harder levels
   require the player to stay in that visible opening longer. Live stability
   expands the visible wobble envelope used for collision, so it can never
   cause a hidden death.
2. **Wall colors.** Each wall and opening takes the color of its exact target note
   (note color map `notes.colorMap`).
3. **Glider color.** The glider (and its trail) takes the color of the note
   currently being sung. A continuous nonlinear pitch mapping magnifies small
   cents changes near each semitone without changing note order or range ends.
4. **Target cues.** Every approaching pipe shows its exact colored target note
   and an up/down cue relative to the glider. Cues clamp to the visible band
   and keep their direction arrow when their target lies beyond it.
5. **Adaptive view.** The complete selected range remains eligible for pipe
   targets, while a smooth, zoomed pitch viewport follows the next pipe. The
   same pure transform maps craft and pipe collision geometry for drawing, so
   zooming cannot create a visual/collision mismatch. A stage fullscreen button
   uses the available monitor; the regular stage grows responsively as well.
6. **Adjustable pipe distance.** `games.pipeDistanceSemitones` sets the desired
   interval between consecutive exact-note targets. The nearest achievable
   interval is used at range edges, so raising it creates larger pitch jumps
   without changing the time available between pipes.
7. **Hands-free start.** Each round randomizes a prompted note name. Holding
   that pitch class in any octave for 250 ms starts the game; Play and Space
   remain available. Octave-specific prompts are PENDING.

## Reusable performance-to-start pattern (future/PENDING)

Games and practice tools should retain an explicit Play control while allowing
an optional musical prompt to start hands-free. Pitch Glider currently proves
the simplest form: sing a randomized note name. Future prompt recognizers may
ask the player to perform a piano chord, a scale, an interval such as a perfect
fifth, or copy a short bongo rhythm. The recognizer and latency rules must be
specific to voice, acoustic audio, MIDI, or touch input, but successful prompts
should feed one shared start action. Exact prompts, scoring, accessibility, and
whether octave matters remain PENDING.
4. **Play scales and Practice references in the game (implemented).** One
   opening is generated per note and spacing follows note duration. Course
   speed is a directly editable 0.05×–12× factor, with 1× derived from the
   course's written BPM rather than the old arbitrary scroll spacing.
5. **Public-domain song library (first set implemented).** Four melodies are
   bundled. Difficulty grouping and a larger catalog remain PENDING.
6. **Bring your own songs (research).** Import a melody from a MIDI or
   MusicXML file (MIDI import already exists). Getting a playable vocal line
   from a full mix (MP3, Spotify/Apple Music/YouTube) needs source separation
   plus pitch tracking, which is a heavy-model task (see
   polyphonic-analysis). Streaming services do not allow downloading or
   analysing their audio, so local files the user owns are the only route.
   PENDING.
