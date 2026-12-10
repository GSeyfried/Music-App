// Expression (dynamics, articulation, ornaments) and Pitch (the maths of music, modes
// overview lives with scales) articles for REQUESTS #21. Original text; ornaments are shown
// in one common modern reading, and the text says their exact execution depends on style.

import type { WikiArticle } from "../types";
import { deep, keys, listen, remember, rule, staff, steps, strip, text } from "./build";

export const EXPRESSION_ARTICLES: WikiArticle[] = [
  {
    id: "dynamics",
    title: "Dynamics",
    category: "expression",
    origin: "article",
    summary: "Dynamics are how loud or soft music is, and how that changes over time. They are written with Italian letters and hairpin signs.",
    terms: ["dynamics"],
    tags: ["loud", "soft", "piano", "forte", "crescendo", "volume"],
    body: [
      text("The same melody can whisper or shout. Dynamics mark which, and where it grows or fades."),
      strip(["pp", "p", "mp", "mf", "f", "ff"], "Pianissimo (very soft) to fortissimo (very loud). m = mezzo, “moderately”."),
      steps([
        "p (piano) = soft; f (forte) = loud. Doubling the letter makes it more so.",
        "mp and mf are the moderate middle: most music lives here.",
        "Crescendo (cresc. or <) = gradually louder; diminuendo or decrescendo (dim. or >) = gradually softer.",
        "sfz (sforzando) = a sudden strong accent on one note.",
      ]),
      rule("Dynamics are relative: f in a lullaby is quieter than f in a march. Contrast matters more than the absolute level."),
      deep("Dynamics shape phrases: a phrase often grows towards its high point and relaxes at the cadence. Singers and players add this shaping even where nothing is written."),
    ],
    related: ["articulation", "phrases-and-cadences"],
    practice: [{ label: "Watch your level while singing (Tuner & range)", to: "tuner" }],
  },
  {
    id: "articulation",
    title: "Articulation",
    category: "expression",
    origin: "article",
    summary: "Articulation is how each note begins, lasts and ends: short and separated, smooth and connected, or stressed.",
    terms: ["articulation"],
    tags: ["staccato", "legato", "accent", "tenuto", "slur", "marcato"],
    body: [
      text("Two players can play the same notes at the same volume and still sound different. Much of the difference is articulation."),
      steps([
        "Staccato (dot over or under the note): short, detached.",
        "Legato (a slur over the notes): smooth, joined, no gaps.",
        "Accent (>): play this note stronger than its neighbours.",
        "Tenuto (a short line): hold the note for its full value, gently stressed.",
        "Marcato (^): a strong, marked accent.",
      ]),
      strip(["·", "⌒", ">", "–", "^"], "Staccato, slur (legato), accent, tenuto, marcato."),
      listen([
        { label: "Legato", notes: "C4 D4 E4 F4 G4", beats: [1, 1, 1, 1, 2] },
        { label: "Staccato-like (short notes)", notes: "C4 D4 E4 F4 G4", beats: [0.5, 0.5, 0.5, 0.5, 0.5] },
      ], "The preview piano plays every note with the same length and gap, so this only hints at the difference."),
      rule("Singers articulate with consonants and breath; string players with the bow; wind players with the tongue."),
    ],
    related: ["dynamics", "ornaments"],
  },
  {
    id: "ornaments",
    title: "Ornaments: trills, mordents, turns, grace notes and appoggiaturas",
    category: "expression",
    origin: "article",
    summary: "Ornaments are small decorating notes around a main note. They are written as signs or small notes; how exactly they are played depends on the style and period.",
    terms: ["ornament", "trill", "mordent", "grace-note", "appoggiatura"],
    tags: ["trill", "mordent", "turn", "grace note", "acciaccatura", "appoggiatura", "decoration", "embellishment"],
    body: [
      text("Ornaments decorate a note without changing the melody's shape. Each uses the main note's neighbours, usually the scale notes just above and below."),
      steps([
        "Trill (tr): alternate quickly between the main note and the note above.",
        "Mordent: main – neighbour – main, one quick flick. Upper mordent uses the note above; the lower mordent (a line through the sign) uses the note below.",
        "Turn (a sideways S): note above, main, note below, main, wrapping around the note.",
        "Grace note (small note with a slash, acciaccatura): crushed in just before the main note, taking almost no time.",
        "Appoggiatura (small note, no slash): leans on the beat, takes real time, and resolves by step into the main note.",
      ]),
      staff("C5 D5 C5 D5 C5 D5 C5", "A trill on C, written out (in Baroque music it often starts from the upper note)."),
      staff("C5 D5 C5", "Upper mordent on C, written out."),
      staff("D5 C5 B4 C5", "A turn on C, written out."),
      listen([
        { label: "Trill", notes: "C5 D5 C5 D5 C5 D5 C5 D5 C5", beats: [0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 0.25, 2] },
        { label: "Mordent", notes: "C5 D5 C5", beats: [0.25, 0.25, 2] },
        { label: "Turn", notes: "D5 C5 B4 C5", beats: [0.33, 0.33, 0.33, 2] },
        { label: "Grace note", notes: "D5 C5", beats: [0.15, 2] },
        { label: "Appoggiatura", notes: "D5 C5", beats: [1, 1] },
      ], "Played slowly enough to hear each note."),
      keys("C5", "The main note (highlighted) and its two neighbours.", "B4 D5"),
      rule("A grace note steals almost no time; an appoggiatura takes half (or more) of the main note's time and is the stressed note."),
      deep("An appoggiatura is a non-chord tone on a strong beat, which is why it sounds expressive: it is a small, planned dissonance that resolves. Trills at cadences add energy just before the resolution."),
    ],
    related: ["articulation", "chord-tones-and-scale-tones", "suspensions", "tension-and-resolution"],
  },
];

export const PITCH_ARTICLES: WikiArticle[] = [
  {
    id: "math-of-music",
    title: "The maths of music: frequency, ratios and cents",
    category: "pitch",
    origin: "article",
    summary: "Pitch is frequency. Octaves double it, simple ratios make the consonant intervals, equal temperament splits the octave into 12 equal steps, and cents measure the small differences.",
    terms: ["frequency", "cent", "equal-temperament"],
    tags: ["math", "maths", "physics", "hertz", "ratio", "tuning", "temperament", "440"],
    body: [
      text("A note is a vibration. How many times it repeats per second is its frequency, measured in hertz (Hz). A4, the A above middle C, is usually tuned to 440 Hz."),
      steps([
        "Up an octave doubles the frequency: A3 = 220 Hz, A4 = 440 Hz, A5 = 880 Hz.",
        "Simple ratios make the most consonant intervals: octave 2:1, perfect 5th 3:2, perfect 4th 4:3, major 3rd 5:4.",
        "Equal temperament divides the octave into 12 equal half steps. Each one multiplies the frequency by the 12th root of 2, about 1.0595.",
        "So a note n half steps above A4 has frequency 440 × 2^(n/12). Middle C (9 half steps below A4) is about 261.6 Hz.",
        "A cent is 1/100 of an equal half step; an octave is 1200 cents. The distance between two frequencies in cents is 1200 × log₂(f₂ ÷ f₁).",
      ]),
      strip(["Octave 2:1 = 1200¢", "5th 3:2 ≈ 702¢ (ET 700)", "4th 4:3 ≈ 498¢ (ET 500)", "M3 5:4 ≈ 386¢ (ET 400)", "m3 6:5 ≈ 316¢ (ET 300)"], "Pure ratios against equal temperament (ET)."),
      rule("Equal temperament makes every key sound the same, at a small cost: 5ths are about 2 cents narrow of pure, major 3rds about 14 cents wide."),
      listen([
        { label: "A3 → A4 (×2)", notes: "A3 A4" },
        { label: "Octave together", notes: "A3 A4", together: true },
        { label: "5th (≈3:2)", notes: "A3 E4", together: true },
        { label: "Major 3rd (≈5:4)", notes: "A3 C#4", together: true },
      ], "These play in equal temperament, the tuning the app uses."),
      keys("A3 A4", "Twelve equal half steps from A3 to A4: each one ×1.0595, all twelve ×2."),
      remember("Doubling = octave. ×1.5 = fifth. 100 cents = one half step."),
      deep("Why 12? Stacking pure 5ths (×3/2) twelve times almost lands on seven octaves (×128), but overshoots by about 23.5 cents (the Pythagorean comma). Equal temperament shares that small error out among all twelve 5ths, so each is just under 2 cents narrow and the circle closes. Tuners show cents because intonation work happens at that scale: differences of a few cents up to a few tens of cents."),
    ],
    related: ["consonance-and-dissonance", "interval/P8", "interval/P5", "keys-and-key-signatures", "term/enharmonic"],
    practice: [
      { label: "See cents live (Tuner & range)", to: "tuner" },
      { label: "Hold notes in tune (Steady)", to: "steady" },
    ],
  },
];
