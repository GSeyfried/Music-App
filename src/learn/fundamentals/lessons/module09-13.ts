// Guided Modules 9–13: seventh chords, voice leading, tension and resolution,
// jazz colour, and creative integration. Keys are pitch classes (0 = C).

import type { GuidedModule } from "./types";

const MAJ = { scaleKind: "major" as const };
const MIN = { scaleKind: "naturalMinor" as const };

export const MODULES_9_13: GuidedModule[] = [
  {
    number: 9,
    slug: "seventh-chords",
    title: "Seventh chords",
    intro: "Add one more third to a triad and its colour becomes richer. Build the five main seventh-chord qualities, turn them through their inversions, then use them in ii–V–I progressions.",
    trainings: [
      {
        slug: "m9-major-minor-sevenths", letter: "a", title: "Major and minor sevenths",
        intro: "A seventh chord is still a stack of thirds: root, third, fifth, seventh.",
        steps: [
          { id: "seventh-chords.major-seventh-construction", ...MAJ, tonic: 0, hands: "right", say: "Build Cmaj7 one note at a time: C, E, G, B. The B sits a half step below the octave C, giving the chord its gentle pull.", praise: "Good. A major triad plus a major seventh makes maj7." },
          { id: "seventh-chords.minor-seventh-construction", ...MIN, tonic: 9, hands: "right", say: "Now Am7: A, C, E, G. It is an A minor triad plus a minor seventh.", praise: "Hear how Am7 is softer and more open than a plain A minor triad." },
          { id: "seventh-chords.triad-to-seventh-chord-transformations", ...MAJ, tonic: 5, hands: "left", say: "Left hand now. Build each triad, then add its seventh without changing the lower three notes.", tip: "Name the stack from the bottom: 1–3–5–7. Add only the new top note." },
        ],
      },
      {
        slug: "m9-dominant-seventh", letter: "b", title: "The dominant seventh",
        intro: "A dominant seventh is a major triad with a minor seventh. Its tritone makes it want to resolve.",
        steps: [
          { id: "seventh-chords.dominant-seventh-construction", ...MAJ, tonic: 7, hands: "right", say: "Build G7: G, B, D, F. B and F form a tritone; listen to how unfinished the chord sounds by itself.", praise: "That restless sound is the engine of V7." },
          { id: "tension-resolution.g7-to-c-and-transpositions", ...MAJ, tonic: 0, hands: "both", say: "Play G7 to C. Keep G if it is already in place; let B rise to C and F fall to E.", praise: "Two half-step moves release the whole chord.", tip: "Listen for B going up and F going down. Those are the guide tones." },
          { id: "seventh-chords.dominant-seventh-construction", ...MAJ, tonic: 2, hands: "left", say: "Build D7 with the left hand: D, F♯, A, C. Use a relaxed hand; the notes matter more than forcing one fixed fingering." },
        ],
      },
      {
        slug: "m9-diminished-sevenths", letter: "c", title: "Diminished sevenths",
        intro: "Two diminished seventh chords sound tense, but their top notes are different.",
        steps: [
          { id: "seventh-chords.half-diminished-seventh", ...MAJ, tonic: 2, hands: "right", say: "D half-diminished seventh is D, F, A♭, C: a diminished triad plus a minor seventh. Its symbol is Dø7." },
          { id: "seventh-chords.fully-diminished-seventh", scaleKind: "harmonicMinor", tonic: 11, hands: "right", say: "B diminished seventh is B, D, F, A♭. Every neighbouring note is a minor third apart, so the shape is perfectly even.", praise: "Four equal minor thirds make the fully diminished seventh." },
          { id: "seventh-chords.mixed-seventh-qualities", ...MAJ, tonic: 0, hands: "right", config: { chordQualities: ["major-7", "minor-7", "dominant-7", "half-diminished-7", "diminished-7"] }, say: "Now mix the qualities. Build the triad first, then decide whether the seventh is major, minor, or diminished.", tip: "Do not guess the whole hand shape. Check 1–3–5 first, then place 7." },
        ],
      },
      {
        slug: "m9-diatonic-sevenths", letter: "d", title: "Sevenths inside a key",
        intro: "Use only the notes of one major scale and every scale degree produces its own seventh-chord quality.",
        steps: [
          { id: "seventh-chords.diatonic-seventh-chords-ascending-and-descending", ...MAJ, tonic: 0, hands: "right", say: "Climb through C major: Cmaj7, Dm7, Em7, Fmaj7, G7, Am7, Bø7. No black keys are needed.", praise: "The pattern is maj7, m7, m7, maj7, 7, m7, ø7 in every major key." },
          { id: "seventh-chords.diatonic-seventh-chords-ascending-and-descending", ...MAJ, tonic: 5, hands: "left", say: "Repeat the same quality pattern in F major with the left hand. Remember B♭ from the key signature." },
          { id: "seventh-chords.seventh-chord-arpeggios", ...MAJ, tonic: 7, hands: "right", config: { subdivision: "eighth" }, say: "Roll each seventh chord as 1–3–5–7–8–7–5–3. Keep the eighth notes even and hear each chord as one sound." },
        ],
      },
      {
        slug: "m9-inversions", letter: "e", title: "Four positions",
        intro: "Seventh chords have four notes, so they have root position and three inversions.",
        steps: [
          { id: "seventh-chords.four-position-inversion-cycles", ...MAJ, tonic: 0, hands: "right", say: "Turn Cmaj7 upward one note at a time: C-E-G-B, E-G-B-C, G-B-C-E, B-C-E-G. Name the bass note in each position.", praise: "When the seventh is in the bass, that is third inversion." },
          { id: "seventh-chords.four-position-inversion-cycles", ...MIN, tonic: 9, hands: "left", config: { chordQualities: ["minor-7"] }, say: "Cycle Am7 with the left hand. Move only the bottom note to the top each time." },
          { id: "seventh-chords.seventh-chord-progressions", ...MAJ, tonic: 0, hands: "both", config: { voicing: "closest" }, say: "Connect Cmaj7, Am7, Dm7, G7 with the nearest inversions. Left hand gives the roots; right hand stays in one small area.", tip: "Before moving, look for notes shared by both chords and leave them where they are." },
        ],
      },
      {
        slug: "m9-ii-v-i", letter: "f", title: "Putting it together: ii–V–I",
        intro: "The ii–V–I progression lets seventh chords point clearly back home.",
        steps: [
          { id: "jazz-harmony.ii7-V7-Imaj7", ...MAJ, tonic: 0, hands: "both", config: { voicing: "closest" }, say: "In C: Dm7, G7, Cmaj7. Notice C in Dm7 falls to B in G7, then rises back to C at home." },
          { id: "jazz-harmony.ii7-V7-Imaj7", ...MAJ, tonic: 5, hands: "both", config: { voicing: "closest" }, say: "Move the same ii–V–I to F: Gm7, C7, Fmaj7. Keep the right hand close." },
          { id: "jazz-harmony.iihd7-V7-i", scaleKind: "harmonicMinor", tonic: 9, hands: "both", config: { voicing: "closest" }, say: "Minor ii–V–i: Bø7, E7, Am. The G♯ in E7 is the raised leading tone pulling to A.", praise: "You can now hear and play the main major and minor cadences." },
        ],
      },
    ],
  },
  {
    number: 10,
    slug: "voice-leading",
    title: "Voice leading",
    intro: "A chord progression is several melodic lines moving together. Keep common tones, move the other notes by the shortest path, and shape the bass and top voice on purpose.",
    trainings: [
      {
        slug: "m10-common-tones", letter: "a", title: "Notes that stay",
        intro: "When two chords share a note, hold it while the other voices move.",
        steps: [
          { id: "voice-leading.preserve-common-tones-between-two-chords", ...MAJ, tonic: 0, hands: "right", config: { holdCommonTones: true }, say: "C to F shares C. Keep that C under one finger while E moves to F and G moves to A.", praise: "One held note makes two chords sound connected." },
          { id: "voice-leading.preserve-common-tones-between-two-chords", ...MAJ, tonic: 7, hands: "left", config: { holdCommonTones: true }, say: "Try the same idea with the left hand in G. Find the shared note before you move." },
          { id: "voice-leading.alternate-between-two-nearby-voicings", ...MAJ, tonic: 5, hands: "right", say: "Alternate nearby shapes without jumping back to root position. Let each finger travel as little as possible." },
        ],
      },
      {
        slug: "m10-smallest-motion", letter: "b", title: "The shortest path",
        intro: "If a note cannot stay, send it to the nearest useful chord tone.",
        steps: [
          { id: "voice-leading.move-remaining-voices-by-minimum-distance", ...MAJ, tonic: 0, hands: "right", config: { voicing: "closest" }, say: "Connect C, Am, F, G. Keep shared notes and move the rest by step whenever possible.", praise: "Smooth harmony is mostly small movements, not clever jumps." },
          { id: "voice-leading.connect-four-chord-progressions-smoothly", ...MAJ, tonic: 2, hands: "right", config: { voicing: "closest" }, say: "Now D, A, Bm, G. Black keys change, but the rule stays: choose the nearest inversion." },
          { id: "voice-leading.connect-four-chord-progressions-smoothly", ...MAJ, tonic: 10, hands: "both", config: { voicing: "closest" }, say: "Add left-hand roots in B♭ while the right hand uses close voicings. Listen for one connected phrase, not four separate blocks.", tip: "Practise the right hand alone first, then add each left-hand root on beat one." },
        ],
      },
      {
        slug: "m10-guide-tones", letter: "c", title: "Guide tones",
        intro: "The third and seventh tell the ear what a seventh chord is and where it should go.",
        steps: [
          { id: "seventh-chords.third-and-seventh-shell-voicings", ...MAJ, tonic: 0, hands: "right", say: "Play only each chord's third and seventh. These two guide tones carry the quality even without the root and fifth." },
          { id: "voice-leading.seventh-chord-guide-tone-movement", ...MAJ, tonic: 0, hands: "both", say: "Through Dm7–G7–Cmaj7, follow the guide tones: F stays, then falls to E; C falls to B, then rises to C.", praise: "You heard the harmony with only two moving lines." },
          { id: "jazz-harmony.guide-tone-voice-leading", ...MAJ, tonic: 3, hands: "both", say: "Move the same guide-tone pattern to E♭. Left hand supplies roots; right hand plays the third and seventh." },
        ],
      },
      {
        slug: "m10-outer-voices", letter: "d", title: "Shape the outside lines",
        intro: "Listeners notice the bass and top note most. Give each one a clear direction.",
        steps: [
          { id: "voice-leading.descending-bass-lines", ...MAJ, tonic: 0, hands: "both", config: { voicing: "prescribed" }, say: "Follow the bass from C down step by step while the upper chord notes connect smoothly. Hear the bass as its own melody." },
          { id: "voice-leading.ascending-top-voice", ...MAJ, tonic: 5, hands: "right", say: "Keep your ear on the highest note as it climbs. The inner notes support it quietly." },
          { id: "voice-leading.descending-top-voice", ...MAJ, tonic: 7, hands: "both", say: "Now shape a descending top line over left-hand roots. Bring out the top finger without striking harder everywhere." },
        ],
      },
      {
        slug: "m10-moving-bass", letter: "e", title: "Bass lines under chords",
        intro: "The bass can connect chords with passing notes instead of jumping root to root.",
        steps: [
          { id: "voice-leading.independent-bass-movement", ...MAJ, tonic: 0, hands: "both", say: "Hold the right-hand harmony steady while the left hand walks between roots. Treat the bass as a slow melody." },
          { id: "two-hand-independence.rh-triads-lh-moving-bass-melody", ...MAJ, tonic: 5, hands: "both", say: "Right hand plays triads while the left hand moves. Practise each line alone, then listen for both at once." },
          { id: "jazz-harmony.walking-bass-with-rh-chords", ...MAJ, tonic: 7, hands: "both", say: "Walk quarter notes in the bass under seventh chords. Keep the left hand even while the right hand changes lightly.", tip: "If the hands rush together, count four steady bass notes aloud and add the right hand only on its chord changes." },
        ],
      },
      {
        slug: "m10-smooth-song", letter: "f", title: "Putting it together",
        intro: "Combine common tones, guide tones, and purposeful outer voices.",
        steps: [
          { id: "progressions.I-V-vi-IV", ...MAJ, tonic: 0, hands: "both", config: { voicing: "closest", texture: "quarters" }, say: "Play C–G–Am–F. Hold shared tones when you can, keep the right hand compact, and let the left-hand roots anchor the changes." },
          { id: "seventh-chords.seventh-chord-progressions", ...MAJ, tonic: 2, hands: "both", config: { voicing: "closest" }, say: "Connect Dmaj7–Bm7–Em7–A7. Listen for semitone guide-tone movement into each new chord." },
          { id: "creative.independent-accompaniment-and-melody", ...MAJ, tonic: 0, hands: "both", free: true, say: "Free play: keep a smooth left-hand progression and make a simple top-line melody. Repeat any top note that sounds good before moving it." },
        ],
      },
    ],
  },
  {
    number: 11,
    slug: "tension-and-resolution",
    title: "Tension and resolution",
    intro: "Some notes sound as if they lean toward a neighbour. Learn those pulls, hear the punctuation of cadences, then briefly make other chords sound like home with secondary dominants.",
    trainings: [
      {
        slug: "m11-leading-tone", letter: "a", title: "Seven rises to one",
        intro: "The leading tone is one half step below the tonic, so the ear expects it to rise home.",
        steps: [
          { id: "tension-resolution.leading-tone-to-tonic", ...MAJ, tonic: 0, hands: "right", say: "Play B, then C. Stop once on B and feel the unfinished pull; then let it rise the final half step.", praise: "That 7̂-to-1̂ pull defines the key." },
          { id: "tension-resolution.leading-tone-to-tonic", ...MAJ, tonic: 7, hands: "left", say: "In G, F♯ is the leading tone. Let it rise to G with the left hand." },
          { id: "voice-leading.leading-tone-resolution", ...MAJ, tonic: 5, hands: "both", say: "Hear the same pull inside chords in F major. E rises to F while the rest of the harmony settles." },
        ],
      },
      {
        slug: "m11-four-to-three", letter: "b", title: "Four falls to three",
        intro: "Scale degree 4 often leans down to 3, especially over dominant-to-tonic motion.",
        steps: [
          { id: "tension-resolution.fourth-scale-degree-to-third", ...MAJ, tonic: 0, hands: "right", say: "Play F, then E in C major. F is 4̂; its half-step fall to 3̂ relaxes the line." },
          { id: "tension-resolution.fourth-scale-degree-to-third", ...MAJ, tonic: 2, hands: "left", say: "In D major, G falls to F♯. Listen for the same sigh in a key with black notes." },
          { id: "tension-resolution.isolated-tritone-resolution", ...MAJ, tonic: 0, hands: "both", say: "Play B and F together, then resolve outward to C and E. Each voice moves only a half step, but the change is dramatic.", praise: "You resolved both tendency tones of G7 at once." },
        ],
      },
      {
        slug: "m11-cadences", letter: "c", title: "Musical punctuation",
        intro: "Cadences end phrases with different strengths: authentic is firm, plagal is warm, deceptive avoids home.",
        steps: [
          { id: "tension-resolution.authentic-cadences", ...MAJ, tonic: 0, hands: "both", config: { voicing: "closest" }, say: "Play IV–V7–I in C. The dominant-to-tonic ending is an authentic cadence: a full stop.", praise: "V7–I gives the strongest arrival." },
          { id: "tension-resolution.plagal-cadences", ...MAJ, tonic: 5, hands: "both", config: { voicing: "closest" }, say: "Now IV–I in F. The plagal cadence is gentler; it is often called the 'Amen' sound." },
          { id: "tension-resolution.deceptive-resolutions", ...MAJ, tonic: 7, hands: "both", config: { voicing: "closest" }, say: "Expect V7 to land on I, but let it move to vi instead. That surprise is a deceptive cadence.", tip: "Keep the leading tone moving up even though the bass goes to vi." },
        ],
      },
      {
        slug: "m11-minor-resolution", letter: "d", title: "A strong ending in minor",
        intro: "Natural minor has a whole step below the tonic. Raise its seventh to create a leading tone and a major V chord.",
        steps: [
          { id: "minor-tonality.compare-v-i-against-v-i", ...MIN, tonic: 9, hands: "right", say: "Compare Em–Am with E–Am. G♯ in the E major chord pulls more strongly to A than G natural does.", praise: "Raising 7̂ turns minor v into a strong major V." },
          { id: "minor-tonality.compare-v7-i-against-v7-i", ...MIN, tonic: 2, hands: "both", say: "In D minor, compare Am7–Dm with A7–Dm. C♯ is the raised leading tone that points to D." },
          { id: "tension-resolution.e7-to-am-and-transpositions", ...MIN, tonic: 9, hands: "both", config: { voicing: "closest" }, say: "Resolve E7 to Am, then follow the exercise through new minor keys. Find the raised seventh before each cadence." },
        ],
      },
      {
        slug: "m11-secondary-dominants", letter: "e", title: "A temporary pull",
        intro: "A secondary dominant briefly treats a chord other than I as home.",
        steps: [
          { id: "secondary-dominants.v-v-v-i", ...MAJ, tonic: 0, hands: "both", config: { voicing: "closest" }, say: "In C, D7 is V7/V: its F♯ is outside C major and pulls to G. Then G leads home to C." },
          { id: "secondary-dominants.v-vi-vi-v-i", ...MAJ, tonic: 0, hands: "both", config: { voicing: "closest" }, say: "E7 points to Am, the vi chord. Hear Am sound briefly like a destination before G brings you back to C." },
          { id: "secondary-dominants.v-ii-ii-v-i", ...MAJ, tonic: 5, hands: "both", config: { voicing: "closest" }, say: "In F, A7 points to Gm, then C7 points back to F. Follow each new accidental to the chord it targets.", tip: "A secondary dominant's third is often the new accidental. Let it rise a half step into the target root." },
        ],
      },
      {
        slug: "m11-resolution-story", letter: "f", title: "Putting it together",
        intro: "Build a phrase that delays home, increases tension, and finally releases it.",
        steps: [
          { id: "tension-resolution.unresolved-phrases-followed-by-resolution", ...MAJ, tonic: 0, hands: "both", config: { voicing: "closest" }, say: "The first phrase stops on V; leave the question hanging. The second continues through V7–I and answers it." },
          { id: "secondary-dominants.temporary-tonicization-followed-by-return-home", ...MAJ, tonic: 3, hands: "both", config: { voicing: "closest" }, say: "In E♭, follow each temporary tonic, but keep E♭ in your ear as the real home." },
          { id: "creative.chromatic-approach-notes", ...MAJ, tonic: 0, hands: "right", free: true, say: "Free play: approach a chord tone from one key above or below, then resolve onto it. The outside note is tension; the chord tone is release." },
        ],
      },
    ],
  },
  {
    number: 12,
    slug: "colour-and-jazz-harmony",
    title: "Colour: ninths and jazz harmony",
    intro: "Ninths extend seventh chords without changing their basic function. Learn what the symbols mean, divide wide chords between the hands, then use rootless voicings, comping, and walking bass.",
    trainings: [
      {
        slug: "m12-add9-or-nine", letter: "a", title: "Add9 or ninth?",
        intro: "An add9 chord has a triad plus 9; a ninth chord also includes the seventh.",
        steps: [
          { id: "ninth-chords.add9-versus-major-9", ...MAJ, tonic: 0, hands: "both", say: "Compare Cadd9 (C-E-G-D) with Cmaj9 (C-E-G-B-D). The B is the seventh; its presence changes add9 into maj9.", praise: "The symbol tells you whether the seventh belongs." },
          { id: "ninth-chords.minor-add9-versus-minor-9", ...MIN, tonic: 9, hands: "both", say: "Compare Am(add9), A-C-E-B, with Am9, A-C-E-G-B. Again, the seventh is the difference." },
          { id: "ninth-chords.seventh-to-ninth-transformations", ...MAJ, tonic: 5, hands: "both", say: "Start with each seventh chord, then add its ninth. Keep the lower chord steady so your ear hears one new colour." },
        ],
      },
      {
        slug: "m12-three-ninths", letter: "b", title: "Major, minor, dominant",
        intro: "Major 9, minor 9, and dominant 9 keep the quality of their seventh chord and add the ninth above.",
        steps: [
          { id: "ninth-chords.major-ninth-construction", ...MAJ, tonic: 0, hands: "both", say: "Build Cmaj9: C in the left hand; E, G, B, D in the right. The top D is the ninth." },
          { id: "ninth-chords.minor-ninth-construction", ...MIN, tonic: 2, hands: "both", say: "Build Dm9: D below, then F, A, C, E. The minor third and minor seventh keep its minor colour." },
          { id: "ninth-chords.dominant-ninth-construction", ...MAJ, tonic: 7, hands: "both", say: "Build G9: G, B, D, F, A. The F is a minor seventh, so G9 means dominant ninth, not Gmaj9.", praise: "No 'maj' in the symbol means the dominant form: major triad, minor seventh, major ninth." },
        ],
      },
      {
        slug: "m12-compact-voicings", letter: "c", title: "Make five notes fit",
        intro: "Wide chords become playable when the hands share the work and unneeded notes are omitted.",
        steps: [
          { id: "ninth-chords.split-hand-extended-voicings", ...MAJ, tonic: 0, hands: "both", say: "Left hand takes the root; right hand takes the colour tones. Keep the right hand relaxed and near middle C." },
          { id: "ninth-chords.compact-voicings-omitting-the-fifth", ...MAJ, tonic: 5, hands: "both", say: "Leave out the fifth. Root, third, seventh, and ninth still tell the ear the chord's function and colour." },
          { id: "ninth-chords.ninth-chord-arpeggios", ...MAJ, tonic: 2, hands: "right", config: { subdivision: "eighth" }, say: "Arpeggiate 1–3–5–7–9 so every extension is clear. Say the degree numbers as you play.", tip: "The ninth is the second scale degree one octave higher; do not stop at the octave root." },
        ],
      },
      {
        slug: "m12-rootless", letter: "d", title: "Rootless voicings",
        intro: "When a bass part supplies the root, the chord hand can focus on 3, 7, and colour tones.",
        steps: [
          { id: "ninth-chords.rootless-voicings-with-supplied-bass", ...MAJ, tonic: 0, hands: "both", say: "Let the left hand or backing supply each root. In the right hand, guide tones identify the chord and the ninth adds colour." },
          { id: "jazz-harmony.ii9-V9-Imaj9", ...MAJ, tonic: 5, hands: "both", say: "Play Gm9–C9–Fmaj9. Keep the right-hand notes close while the left hand marks G, C, F." },
          { id: "jazz-harmony.guide-tone-voice-leading", ...MAJ, tonic: 10, hands: "both", say: "Strip the progression back to thirds and sevenths in B♭. Hear that the harmony still works before adding ninths again." },
        ],
      },
      {
        slug: "m12-comping", letter: "e", title: "Comp and walk",
        intro: "Jazz accompaniment is not only which notes you play, but when and how lightly you place them.",
        steps: [
          { id: "jazz-harmony.syncopated-chord-comping", ...MAJ, tonic: 0, hands: "both", say: "Place short chords around the beat instead of on every beat. Keep counting 1, 2, 3, 4 so the syncopations stay grounded." },
          { id: "jazz-harmony.walking-bass-with-rh-chords", ...MAJ, tonic: 5, hands: "both", say: "Left hand walks one note per beat; right hand answers with light seventh chords. The bass owns the pulse." },
          { id: "jazz-harmony.chord-extensions-over-repeated-grooves", ...MAJ, tonic: 7, hands: "both", say: "Alternate seventh and ninth colours over the same groove. Notice that the function stays put while the surface colour changes." },
        ],
      },
      {
        slug: "m12-jazz-chorus", letter: "f", title: "Play with it",
        intro: "Use a familiar jazz progression as a frame, then choose how much colour and rhythm to add.",
        steps: [
          { id: "jazz-harmony.Imaj7-vi7-ii7-V7", ...MAJ, tonic: 0, hands: "both", config: { voicing: "closest" }, say: "Play Cmaj7–Am7–Dm7–G7 smoothly. First use whole notes, then repeat with a light comping rhythm." },
          { id: "ninth-chords.ninth-chord-progressions", ...MAJ, tonic: 3, hands: "both", say: "Colour the same family of changes with ninths in E♭. Keep roots separate from the compact right-hand voicings." },
          { id: "creative.improvisation-over-seventh-and-ninth-chords", ...MAJ, tonic: 0, hands: "right", free: true, say: "Free play over Cmaj9–Am9–Dm9–G9. Start with chord tones; add a scale step between them only when you can still hear the next chord." },
        ],
      },
    ],
  },
  {
    number: 13,
    slug: "make-music",
    title: "Make music",
    intro: "Turn scales and chords into phrases of your own. Start with safe chord tones, shape short motifs, answer yourself, then keep an accompaniment going while the melody becomes independent.",
    trainings: [
      {
        slug: "m13-chord-tone-lines", letter: "a", title: "Land on chord tones",
        intro: "Chord tones sound settled over their chord, especially on strong beats.",
        steps: [
          { id: "creative.chord-tone-improvisation", ...MAJ, tonic: 0, hands: "right", free: true, say: "Over C–Am–F–G, use only each chord's 1, 3, and 5. Play one or two notes per chord and leave space." },
          { id: "creative.target-chord-tones-on-strong-beats", ...MAJ, tonic: 5, hands: "right", free: true, say: "In F, aim for a chord tone on beats 1 and 3. Notes between those targets may travel by step." },
          { id: "creative.scale-based-improvisation", ...MAJ, tonic: 7, hands: "right", free: true, say: "Use the G major scale over the progression, but keep listening for the current chord. A scale is your note supply; the chords give it direction." },
        ],
      },
      {
        slug: "m13-motifs", letter: "b", title: "Say less, repeat more",
        intro: "A motif is a tiny musical idea. Repetition lets the listener recognize it; one change keeps it alive.",
        steps: [
          { id: "creative.repeating-and-developing-motifs", ...MAJ, tonic: 0, hands: "right", free: true, say: "Make a three-note idea, then repeat it exactly. On the third time, change only the last note." },
          { id: "melodic-reading.motif-variation", ...MAJ, tonic: 2, hands: "right", say: "Play the written motif and its variation. Notice what stays recognizable: rhythm, contour, or starting shape." },
          { id: "creative.repeating-and-developing-motifs", ...MIN, tonic: 9, hands: "left", free: true, say: "Invent a small A minor motif with the left hand. Repeat it in a new register or start it on another chord tone." },
        ],
      },
      {
        slug: "m13-call-response", letter: "c", title: "Call and response",
        intro: "A phrase feels conversational when one idea asks and another answers.",
        steps: [
          { id: "melodic-reading.question-and-answer-phrases", ...MAJ, tonic: 0, hands: "right", say: "Play the written question, then its answer. The question rises or pauses away from home; the answer settles toward C." },
          { id: "creative.call-and-response", ...MAJ, tonic: 5, hands: "right", free: true, say: "Make a two-bar call, leave a breath, then answer it with the same rhythm and a lower ending." },
          { id: "creative.call-and-response", ...MIN, tonic: 2, hands: "right", free: true, say: "Try the conversation in D minor. Let the call end on A, then let the answer return to D." },
        ],
      },
      {
        slug: "m13-colour-and-approach", letter: "d", title: "Tension inside a melody",
        intro: "A passing or approach note works when it clearly leads somewhere.",
        steps: [
          { id: "creative.chromatic-approach-notes", ...MAJ, tonic: 0, hands: "right", free: true, say: "Choose the next chord tone first. Approach it from the key immediately above or below, then land on time." },
          { id: "melodic-reading.approaching-chord-tones-from-above-and-below", ...MAJ, tonic: 7, hands: "right", config: { accompaniment: "chords" }, say: "Play the written approaches over G harmony. Hear the outside note as a short lean, never a new resting place." },
          { id: "creative.minor-pentatonic-improvisation", ...MIN, tonic: 9, hands: "right", free: true, say: "Use A minor pentatonic: A, C, D, E, G. Bend the rhythm, repeat notes, and leave gaps; five notes are enough." },
        ],
      },
      {
        slug: "m13-accompany-yourself", letter: "e", title: "Accompaniment and melody",
        intro: "Keep one hand simple enough that the other hand can speak freely.",
        steps: [
          { id: "two-hand-independence.lh-held-root-rh-half-note-melody", ...MAJ, tonic: 0, hands: "both", say: "Hold one left-hand root while the right hand plays a slow melody. Release shoulder and wrist tension before every change." },
          { id: "arpeggios.arpeggios-underneath-a-sustained-melody", ...MAJ, tonic: 5, hands: "both", config: { subdivision: "eighth" }, say: "Keep the left-hand broken chord even while the right hand holds long notes. The melody should float above, not fight the pattern." },
          { id: "creative.independent-accompaniment-and-melody", ...MAJ, tonic: 7, hands: "both", free: true, say: "Use a simple repeating accompaniment in the left hand and improvise a right-hand phrase. If the hands tangle, simplify the left hand to roots.", tip: "Build independence in layers: left alone, right alone, then right-hand notes only on beat one before adding more." },
        ],
      },
      {
        slug: "m13-your-chorus", letter: "f", title: "Your own chorus",
        intro: "Bring the whole course together: harmony, voice leading, rhythm, tension, and a memorable melodic idea.",
        steps: [
          { id: "creative.harmonized-improvisation", ...MAJ, tonic: 0, hands: "right", free: true, say: "Improvise a C-major melody, then add a third or sixth to one important note in each phrase. Keep the rest single-note and clear." },
          { id: "creative.improvisation-over-seventh-and-ninth-chords", ...MAJ, tonic: 5, hands: "right", free: true, say: "Over the extended chords in F, make one motif and carry it through every chord. Adjust only the notes that clash." },
          { id: "creative.independent-accompaniment-and-melody", ...MIN, tonic: 9, hands: "both", free: true, say: "Final free play in A minor: left hand supports, right hand states a motif, develops it, builds tension, and resolves to A. Anything you play counts.", praise: "You are no longer only playing exercises—you are making musical choices." },
        ],
      },
    ],
  },
];
