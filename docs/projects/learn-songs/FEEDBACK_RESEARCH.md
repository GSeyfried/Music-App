# Practice feedback research: timing, marking, follow speed, drills

**Status:** research only (2026-12-20). Nothing here is built yet. It feeds the
learn-songs project ([README.md](README.md)) and extends
[score-library/README.md](../score-library/README.md) (sections "Score following"
and "Evaluation"). Process: [REFERENCE_AUDIT.md](../quality/REFERENCE_AUDIT.md).

**What the user reported:** score following and piano practice feel clunky. The
complaints are about how timing works, how right and wrong notes are marked, and
how fast the view follows. They want detailed, actionable feedback such as "too
slow here", "uneven eighths in m. 5, try again at 80 %", and "held too long is
not a wrong note". They also want falling notes and score views for scale, chord
and arpeggio drills.

**Method:** web search plus reading public docs, forums, reviews and papers
(about 40 minutes). Commercial apps were studied for behaviour only. No code was
read from any GPL/AGPL project. Some app internals are not published. Those
points come from forum or review reports, or from general knowledge, and are
marked **(unverified)**.

---

## 1. Summary of recommendations

| # | Pri | Recommendation |
| --- | --- | --- |
| 1 | **P0** | **Split "what" from "when" in every note result.** Each matched note gets a pitch result (`right / wrong / missed / extra`) and, separately, an onset grade (`perfect / good / early / late / veryEarly / veryLate`) and a duration grade (`ok / short / long`). Wrong pitch is the only thing that turns a note red. Timing and duration never do. |
| 2 | **P0** | **Use timing windows in real milliseconds at the speed you are actually playing, not in song time.** Defaults: perfect ±35 ms, good ±75 ms, early/late ±150 ms. Past that the note is "very early/late" but still the right note. Cap every window at 40 % of the local inter-onset interval (IOI) so fast passages stay separable. Windows do not grow at slow tempos. One setting each, in the registry. |
| 3 | **P0** | **Add a fixed-tempo clock ("Play at tempo").** Falling notes move at a constant speed (practice tempo %, with a count-in), and timing is judged against the grid. Keep Follow (your own tempo) and Wait as the other two clocks. The "follow speed" complaint is largely that the falling view's clock today *is* the follower's cursor, which only moves when notes arrive. |
| 4 | **P0** | **Make the Follow-mode playhead predictive and continuous.** Between onsets, advance at the estimated local tempo. Ease (do not snap) toward the matched position. Soft-stop roughly one beat past the next unplayed event. The score cursor sweeps smoothly within the measure, with a setting to choose note-to-note jumps instead. |
| 5 | **P0** | **Add a post-run diagnostic report.** Up to 3 prioritized findings, each with measure numbers, what was detected, and one concrete remedy (tempo %, loop m. a–b, hands separately). The catalogue (section 4) starts with rushing/dragging, uneven subdivisions, hesitations, held long/short, and chord spread. |
| 6 | **P1** | **Use a light, separate duration score.** Weights: pitch 1.0, onset 0.3, duration 0.1. Judge key release only when the sustain pedal (CC64) is up. With the pedal down, show "duration not judged (pedal)". Held-too-long counts only when it overlaps the next note in the same hand by more than 60 ms *and* more than 25 % of the written length. Never count it as a miss. |
| 7 | **P1** | **Mark timing on the falling bars.** Show a ghost tick where the key was actually struck, plus a small early/late arrow, an amber tail for held too long, and a hollow remainder for released early. Mark wrong notes on the *played* key, not the target. A missed note becomes a grey outline as it passes. |
| 8 | **P1** | **Generate drills as virtual scores.** A scale/arpeggio/chord `ExerciseSpec` produces the same `ExpectedEvent` sequence as an imported score, so follower, evaluator, falling notes and the score view all work unchanged. Add a tempo ladder with pass criteria (section 6). |
| 9 | **P1** | **Make the Wait-mode chord rule a setting.** Options: `accumulate` (tones may arrive one by one while earlier ones are held, default for beginners) or `together` (all tones within the chord window). Tied/held notes never need a re-strike. Repeated notes always need a release then a new strike. Record hesitation time per event as the Wait-mode "timing" metric. |
| 10 | **P1** | **Add hand/voice diagnostics.** Report chord spread (within-hand onset range), between-hand asynchrony (median signed LH−RH), and in drills, unevenness at thumb-crossing points as a *fingering proxy*. Word findings as "possible", never "wrong finger". |
| 11 | **P2** | **Detect a forgotten accidental or key-signature note.** The same scale degree played a semitone off in at least 2 occurrences gives the message "F♯ in the key signature: you played F natural 3×". |
| 12 | **P2** | **Add a velocity evenness metric** (dynamics consistency in runs, CV of velocity). Show it in drills only, as a secondary "evenness" badge. |
| 13 | **P2** | **Add a measure heat map and trends over time.** Colour measures by the worst finding. Keep per-item history (tempo reached, accuracy, evenness) so the ladder can resume. |
| 14 | **P2** | **Add a "sight-reading" preset** (no live marks, report only) and a "rhythm only" preset (pitch cost 0). Both are already PENDING in score-library and reuse this timing model. |

Every new number above is a registry setting with a row in
[SETTINGS_INDEX.md](../settings/SETTINGS_INDEX.md) (AGENTS.md settings principle).
Suggested keys are given inline as `score.feedback.*`.

---

## 2. What other apps do

### 2.1 Behaviour table

| App | Timing windows | Wait mode / chords | Marking | Scoring / post-run text |
| --- | --- | --- | --- | --- |
| **Synthesia** | Hidden setting `Gameplay.NoteWindowUs`. A forum reply puts the default at about 0.4 s *total* window. Whether that means ±200 ms is asked in the thread but not answered (unverified). `Gameplay.NoteWindowUsAfterFirst` (reported 30 000 µs = 30 ms) mostly decides which onsets count as "one chord" in melody practice ([forum](https://www.synthesiagame.com/forum/viewtopic.php?p=45763)). | "Melody practice" waits for the right note(s) before moving on ([synthesiagame.com](https://synthesiagame.com/)). | Key/bar turns green for hit; grey when outside the timing window (forum question in the same thread). | Points plus combo. Detailed post-run text is minimal (unverified). |
| **Simply Piano** (JoyTunes) | Lenient. One reviewer found early/late and wrong rhythms still came out all green. Yellow appears mainly when you hesitate or are helped ([Pianist's Compass](https://pianistscompass.org/?p=9588)). | "Wait for me" practice: won't progress until the right note. Practice tempos 85 % / 95 % (same review). | Green / red / yellow. | Stars. Reviewer: "no specifics on poor timing, rhythm, or phrasing"; chords sometimes register wrong notes inconsistently. |
| **flowkey** | Not published (unverified). | Wait mode (waits for the right notes); loop and slow-down; hands separately. MIDI recommended over microphone ([help](https://help.flowkey.com/en/articles/412925-connect-your-instrument-with-your-pc-mac)). | Notes turn green when played (unverified). | Little post-run detail (unverified). |
| **Piano Marvel** | Not published. Its support says "even small timing differences can affect scoring", and also counts cutting notes short, holding them too long, and ignoring rests ([support: scoring](https://support.pianomarvel.com/portal/en/kb/articles/scoring)). | Chord tones must be pressed together. A delay between fingers or a missing note can mark the chord. Pedal does not affect MIDI scoring. | Notes are coloured on the score; a timing bar is shown. | Score = note + rhythm accuracy over the whole piece. Medals at 80 / 90 / 96 / 100 % ([Play mode](https://pianomarvel.com/feature/play-mode)). Dynamics and articulation are not judged. SASR picks the next piece from your score ([SASR](https://pianomarvel.com/feature/sasr)). |
| **Yousician** (piano) | Not published. Feedback labels such as "perfect" or "a bit late" appear per note (app review, unverified). Feedback is given per hand ([yousician.com/piano](https://yousician.com/piano)). | Practice mode slows and loops; Play mode runs at tempo ([support](https://support.yousician.com/hc/en-us/articles/204796991-Practice-vs-Play-mode-Piano-), page blocked to fetch). | Per-note colours and timing labels. | 1–3 stars, where gold needs "everything right with good timing"; a 5× multiplier for runs of good notes ([support: scoring](https://support.yousician.com/hc/en-us/articles/208014795-Song-scoring-and-leaderboards)). |
| **Skoove** | Rhythm is not judged in the note-learning step. | Stalls until a chord or note is recognized. One reviewer says this makes fluent, rhythmic playing impossible ([reviews](https://justuseapp.com/en/app/1160668178/skoove-learn-to-play-piano/reviews)). | Green / red dot above each note ([Pianist's Compass](https://pianistscompass.com/?p=5737)). | "x of y notes correct" at the end. |
| **Playground Sessions** | Users find it "unbelievably picky about late notes" on some songs and forgiving on others. Beginners learn to play early to avoid "late" marks. Feedback-sensitivity settings existed under Advanced Settings in older builds ([UserVoice](https://playgroundsessions.uservoice.com/forums/941134-windows-beta-app/category/420295-interactive-sheet-music); forum thread now redirects). | (unverified) | Green notes on the score; early/late colouring (unverified). | Review: "100 % note accuracy and 90 % timing or you fail" (Trustpilot, unverified). Another review: note *duration* is not interpreted. |
| **Melodics** (keys) | Per-note timing precision; "tighter timing earns more" ([scoring](https://support.melodics.com/en/articles/15092017-lesson-scoring)). Exact ms not published. | No wait; lessons run at tempo and step tempo up in practice mode (unverified). | Separate indicators for perfect / early / late / missed / misplayed ([getstarted](https://melodics.com/getstarted)). | Uncapped score; streaks; stars up to "Platinum" (all-green). |
| **osu!mania** (rhythm-game reference) | Published, fixed ms (half-widths) at OD 5: 16 / 49 / 82 / 112 / 136, miss 173 ms. Holds are judged on head error plus tail-release error combined ([wiki](https://osu.ppy.sh/wiki/en/Gameplay/Judgement/osu%21mania)). | n/a | Per-judgement labels; hit-error bar. | Accuracy %. Releasing during a hold caps the grade (MEH), rather than counting a miss. |

### 2.2 Recurring complaints (seen several times)

1. **Rhythm isn't really judged** (Simply Piano, Skoove), so learners pass with wrong rhythms. Our evaluator already measures timing. The gap is in *reporting* it.
2. **The opposite: unpredictable strictness on "late"** (Playground Sessions). Tolerance differs by song, with no setting. Learners compensate by playing early. Root causes are probably tolerances that change with tempo, and latency nobody compensated for (unverified).
3. **Wait mode kills the rhythm** (Skoove, flowkey-style). The app stops dead, so you never practise continuity. Users want "wait only when wrong, otherwise keep going".
4. **Chord recognition feels inconsistent** (Simply Piano, Piano Marvel). Slightly rolled chords or one late finger get marked wrong with no explanation of *which* tone or *how late*.
5. **Held/duration errors are treated as wrong notes, or ignored entirely.** Piano Marvel counts them against you. Playground Sessions reportedly ignores them. Neither tells you which it was.
6. **No specifics.** Only green or red, with no "where" or "what to do next".

---

## 3. Recommended timing model

### 3.1 Clocks (the "follow speed" fix)

| Clock | Falling notes and score cursor | Timing reference | Use for |
| --- | --- | --- | --- |
| `tempo` (new, P0) | Constant speed = written tempo × practice % (`score.practiceTempoPercent`); count-in 1 bar | Absolute grid: `ExpectedEvent.tick` at the set tempo, plus a latency offset (`score.feedback.latencyMs`, calibrated) | Drills, "Play" runs, rhythm diagnosis |
| `follow` (existing, improved) | **Predictive**: after each matched onset, playhead = matched score time + (now − onset time) × local tempo. When the follower's estimate moves, ease toward it over about 120 ms (`score.follow.easeMs`). Soft-stop at the next unplayed event + 1 beat, never past it by more than `score.follow.maxLeadBeats` (1) | Player's own tempo: local Theil–Sen fit over the last 8–12 right notes (global fit stays for the summary) | Learning a piece at your own pace |
| `wait` (existing) | Advances at the practice tempo until the next event reaches the hit line, then stops. No jump. After the right strike it resumes immediately. Option `waitOnlyOnError` (`score.wait.onlyOnError`): keep the tempo clock and stop only if the event is missed or wrong (Synthesia-style continuity) | None for onsets. Records **hesitation** = strike time − arrival time | Note learning |

Score cursor, all clocks: `score.cursor.motion = smooth | jump` (default
smooth). Smooth moves the cursor between events in proportion to the playhead.
Jump moves it note to note. Page/line turn happens once the playhead passes
2/3 of the last visible system (`score.cursor.turnAt`).

### 3.2 Onset grades (real time, after latency compensation)

Literature anchors:

- **Detection threshold in an even sequence:** about 6 ms for IOIs below about 240 ms, and about 2.5 % of the IOI above that. Musical training made no difference (Friberg & Sundberg 1995, JASA 98:2524; [1993 ASA abstract](https://auditory.org/asamtgs/asa93dnv/4pPP/4pPP2.html)).
- **Skilled pianists' scale unevenness:** SD of IOI about 8–9 ms at 8 notes/s (125 ms IOI). Irregularity became *audible* at about 10 ms (8 % of the IOI) ([van Vugt et al. 2013](https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2013.00134/full)).
- **Rhythm games:** osu!mania's top tiers are 16 / 49 / 82 ms. Most players read ±50 ms as "on time".
- **Synthesia** accepts about ±200 ms as a hit (unverified, see 2.1).

Recommended defaults (half-widths, `score.feedback.window.*`):

| Grade | Default | Cap at fast tempo | Counts as |
| --- | --- | --- | --- |
| perfect | ±35 ms | ≤ 0.15 × IOI | right, full onset credit |
| good | ±75 ms | ≤ 0.25 × IOI | right, 0.7 onset credit |
| early / late | ±150 ms | ≤ 0.40 × IOI | right, 0.3 onset credit, labelled |
| very early / very late | ≤ ±300 ms or 0.5 × IOI, whichever is smaller | — | right pitch, 0 onset credit, labelled; **not** a wrong note |
| beyond | — | — | missed (+ extra if a note was played) |

- Windows **do not grow** at slow practice tempos (absolute ms, as players perceive it), and **shrink** only via the IOI cap. A setting `score.feedback.windowScaling = fixed | ioi` keeps the alternative (proportional to IOI, rhythm-game style) available.
- Three presets set all windows at once: `lenient` (×1.5), `normal`, `strict` (×0.6).
- In `follow`, deviations are measured from the *local* fitted tempo. A whole passage played consistently slower is therefore not "late". It shows up as a tempo finding (4.1) instead.
- Grace notes, ornaments and arpeggiated chords (`<arpeggiate>`) are excluded from onset grading.

### 3.3 Duration (held too long / too short), judged lightly

| Rule | Detection | Credit |
| --- | --- | --- |
| Not judged | sustain pedal down at release (CC64 ≥ 64); last note of a slur followed by a rest less than 1 beat away; staccato marks (judged separately, below); Wait clock | — |
| `short` | held < 50 % of written length at current tempo **and** ≥ 150 ms short (`score.feedback.duration.shortRatio`, `.shortMinMs`) | 0.5 duration credit |
| `long` | key still down when the next note *in the same hand* starts, overlap > 60 ms **and** > 25 % of the written length (`.longOverlapMs`, `.longOverlapRatio`); or held > 150 % of written length into a rest | 0.5 duration credit |
| staccato | marked staccato but held > 70 % of written length | articulation finding only |

Normal legato has a key overlap (positive key-overlap time) that grows at
slower tempos (Repp 1997, JASA; Bresin & Battel 2000, [JNMR](https://informahealthcare.com/doi/abs/10.1076/jnmr.29.3.211.3092)).
That is why the overlap rule needs both an absolute and a relative threshold,
so ordinary legato is never flagged (exact ms values in those papers:
unverified).

Overall score (if one is shown at all; the evaluator deliberately has none
today): `100 × Σ(pitch + 0.3·onset + 0.1·duration) ÷ Σ(1.4)` over reached
notes. Extras count as −0.5 pitch. Weights live in `score.feedback.weight.*`.
Pitch accuracy stays the primary number shown, and timing and duration appear
as separate bars. This follows the evaluator's "nothing folded" principle while
still allowing a medal.

### 3.4 Chords

- **Grouping window:** `chordWindowMs` (existing, 90) becomes `min(90, 0.5 × IOI to the next event)`. With `<arpeggiate>` it widens to 400 ms.
- **Spread grading** (within one hand), from onset range: ≤ 30 ms *together*; 30–70 ms *slightly spread* (no penalty, finding only if repeated); > 70 ms *rolled* (onset credit uses the **earliest** tone; finding). Expert melody lead is about 30 ms, between hands usually > 50 ms ([Goebl 2001](https://iwk.mdw.ac.at/goebl/papers/Goebl_JASA2001_melodyLead.pdf)). So 30 ms is "normal pianistic" and must not be penalized.
- **Partial chord:** the right tones are reported as right, and the missing tone(s) are named ("missed the E in the C-major chord, m. 12"). This avoids a single red mark for the whole chord. `all` rule semantics stay the same for follower cost.
- **Between-hand asynchrony:** median signed (LH − RH) onset over events where both hands start together. Finding if |median| > 40 ms over ≥ 6 events.

### 3.5 Wait-mode rules

| Situation | Rule (default) | Alternative (setting) |
| --- | --- | --- |
| Chord tones arrive one by one | `accumulate`: tones struck after the event became current count while held | `together`: all within the chord window (`score.wait.chordRule`) |
| Wrong note while collecting a chord | Doesn't reset the collected tones; increments `wrongTries` | `resetOnWrong` |
| Tied or still-held note from the previous event | Counts without a re-strike | — |
| Repeated note (same pitch in consecutive events) | Requires note-off then a new note-on | — |
| Held-over key from an earlier event, not tied | Must be re-struck | — |
| Feedback | Hesitation per event (ms past arrival); top 3 hesitation spots → "you paused 1.2 s before m. 9 beat 3 (LH jump)" | — |

---

## 4. Diagnostic feedback catalogue

Shared rules: a finding needs ≥ 3 supporting notes (or ≥ 2 passes). Rank
findings by (affected notes × severity). Show at most 3 after a run
(`score.feedback.maxFindings`), and keep the rest in a "details" list. Messages
name measures and beats, and say what to do next. "IOI" here is the time between
note onsets.

### 4.1 Tempo and timing

| Finding | Detection rule | Example message | Remedy |
| --- | --- | --- | --- |
| **Rushing in a passage** | Local tempo ratio (Theil–Sen over 4 beats) > 1.08 × the run's median for ≥ 2 beats; in `tempo` clock: mean signed deviation < −40 ms over ≥ 4 notes | "You sped up in m. 5–6 (about 12 % faster)." | Loop m. 5–6 with the click at 90 %. |
| **Dragging / slowing** | Ratio < 0.92 × median, or signed deviation > +40 ms | "You slowed down in m. 14–15, where the left hand jumps." | Loop LH alone, then hands together at 80 %. |
| **Overall drift** | Slope of local tempo vs time over the run: \|Δ\| > 10 % start→end (Kato et al. use RMS of local vs median tempo as a stability score, [ECTEL 2023](https://eita-nakamura.github.io/articles/Kato_PianoPerformanceAutomaticEvaluation_%20ECTEL2023.pdf)) | "You started at 92 bpm and ended at 104." | Play with the click; count-in. |
| **Unstable tempo** | CV of local tempo ratios > 0.10 (existing `tempoVariation`) | "Tempo wobbled through the piece." | Lower the tempo by 10 % and use the click. |
| **Uneven subdivisions** | For runs of equal written values (≥ 4 notes): CV of IOI > max(8 %, 15 ms ÷ IOI). For written-even eighth pairs: long/short ratio > 1.25 (unintended swing) or < 0.8 | "Your eighth notes in m. 5 were uneven (long-short). Try again at 75 % and count '1-and'." | Tempo 75 %, loop the measure, click on subdivisions (`score.click.subdivide`). |
| **Dotted rhythm flattened** | Written 3:1 played below 2.2:1 (or triplet 2:1 played as 1:1) in ≥ 2 of 3 occurrences | "Dotted rhythms in m. 3 came out nearly even; make the short note shorter." | Loop at 70 %, subdivision click. |
| **Consistently early / late (in `tempo` clock)** | Median signed deviation over the run beyond ±30 ms | "You're about 45 ms ahead of the beat overall." | If the cause could be latency, offer calibration first. |
| **Hesitation / stall** | Gap > 1.8 × expected IOI (and > 300 ms) followed by a right note; Wait: hesitation > 1 s | "You hesitated before m. 9 beat 3 (3 times)." | Isolate the 2 notes around the stall and loop them. |
| **Restart hotspot** | Backward jumps (new pass) starting at the same measure ≥ 2× | "You restarted at m. 7 three times." | Loop m. 6–8, hands separately. |
| **Rests cut short** | Next onset after a rest early by > 25 % of the rest length | "Rests in m. 10 were cut short." | Count the rest aloud; tempo 85 %. |

### 4.2 Duration and articulation

| Finding | Detection | Example message | Remedy |
| --- | --- | --- | --- |
| **Held too long** | 3.3 `long`, ≥ 3 notes in a phrase | "Notes in m. 2 overlapped the next note (held too long). That's fine for the pitch score; lift each finger as the next one plays." | Play legato slowly, listening for blurring. |
| **Released too early** | 3.3 `short`, ≥ 3 notes | "Half notes in m. 8 were held only half their value." | Count the full value; 85 %. |
| **Staccato not detached** | 3.3 staccato rule | "Staccato in m. 4 was played legato." | — |
| **Gaps in a legato phrase** | Under a slur, negative key-overlap > 40 ms between consecutive notes | "Gaps between notes under the slur in m. 6." | Slow legato practice. |

### 4.3 Pitch and chords

| Finding | Detection | Example message | Remedy |
| --- | --- | --- | --- |
| **Forgotten key signature / accidental** | Same written pitch played ±1 semitone ≥ 2× | "F♯ in the key signature: you played F natural 3 times (m. 2, 6, 9)." | Highlight that pitch on the keyboard guide. |
| **Wrong octave** | Pitch class right, octave off ≥ 2× | "Right notes, wrong octave in m. 11 (LH)." | — |
| **Missing chord tone** | Same chord voice missing ≥ 2× | "You often missed the top note (E) of the chord in m. 12." | Block the chord silently, then play. |
| **Chord spread / rolled** | 3.4 > 70 ms in ≥ 3 chords | "Chords in m. 16 were rolled (about 90 ms between first and last note)." | Play the chord as one hand-drop; 80 %. |
| **Hands not together** | 3.4 between-hand rule | "Your left hand is about 50 ms behind the right." | Hands together at 70 %, focus on beat 1. |
| **Extra notes (brushing)** | Extras within 1 semitone of a right note and < 40 ms apart, low velocity | "Extra neighbouring keys brushed in m. 3." | Slow down; curve fingers. |

### 4.4 Fingering proxies (drills mainly)

MIDI cannot tell which finger played a note. The best fingering *estimators*
(higher-order HMMs) agree with human annotators only 64.5 % of the time, against
71.4 % between humans. Correct fingering is not unique
([Nakamura et al. 2019, PIG dataset](https://arxiv.org/abs/1904.10237)). So we
show **proxies** and phrase them as possibilities.

| Proxy | Detection | Example message |
| --- | --- | --- |
| **Thumb-under/finger-over bump** | In a scale with standard fingering, IOIs at the crossing points are > 1.25× the run median in ≥ 2 of 3 octaves/passes, or the velocity at the crossing differs > 15 % | "There's a bump where the thumb passes under (after E going up in C major). Possible fingering or thumb-preparation issue." |
| **Weak finger / uneven velocity** | Same scale degree's velocity < 0.8 × run median across passes | "The 4th note in each group is consistently softer." |
| **Position-shift hesitation** | Hesitation at intervals > 5th within one hand | "Pause before the leap in m. 9; plan the hand shift." |

Camera hand tracking that could see fingering is PENDING (out of scope).

---

## 5. Visual marking

### 5.1 Falling notes

| Result | Bar (target note) | Key / played-note marker |
| --- | --- | --- |
| perfect | Bar fills with the hand colour plus a brief glow | Key flashes green |
| good | Same fill, no glow | Green |
| early / late | Fill, plus a **ghost tick** on the bar at the actual strike position and a small ▲ early / ▼ late chevron | Green key, amber edge |
| very early / very late | Fill dimmed, tick plus label "early" / "late" | Amber |
| held too long | Amber **tail** extending past the bar end (drawn as you hold) | — |
| released too early | Unplayed remainder of the bar goes **hollow** (outline) | — |
| wrong pitch | Target bar stays unfilled. A short **red stub** appears on the key actually pressed | Red key |
| missed | Bar passes the line and turns grey outline with a small ✕ | — |
| extra | Red stub on the pressed key only | Red key |
| chord partly right | Right tones fill. The missing tone's bar pulses until it passes | — |

All colours come from tokens with settings (`score.feedback.color.*`), and
early/late also use shape (chevrons), not colour alone, for colour-blind users.
A **hit-error bar** (rhythm-game style) under the hit line is optional
(`score.feedback.hitErrorBar`). It shows the last 20 deviations as ticks around
centre, which makes a steady early or late bias visible at a glance.

### 5.2 Score view

- Noteheads: green right, red wrong (with the played pitch shown as a small grey notehead), grey missed. A tiny ← / → above the note marks early/late, and a dash-tail marks held too long.
- Live marks are provisional (the evaluator re-aligns at stop). Re-colour after the stop without animation, so revisions don't look like flicker.
- After a run: a **measure heat map** (background tint by worst finding) and pins on the measures each finding names. Clicking a pin selects the loop range and applies the suggested tempo.

---

## 6. Exercises (scales, chords, arpeggios) in falling notes and score view

### 6.1 Data model

Generate a **virtual score** so nothing downstream changes:

```text
ExerciseSpec {
  kind: scale | arpeggio | brokenChord | blockChord | chordProgression | contraryScale | chromatic
  root: PitchClass, quality: major | naturalMinor | harmonicMinor | melodicMinor | mode(..) | dom7 | ...
  octaves: 1..4, direction: up | down | upDown
  hands: RH | LH | both, motion: parallel | contrary, handOffsetOctaves: 1
  rhythm: quarter | eighth | triplet | sixteenth, groupAccent: bool
  tempoBpm, practicePercent, repeats
  inversion (chords/arpeggios), progression (e.g. I–IV–V7–I)
  fingering: standard | none   // from a standard fingering table; shown, not judged
}
→ generateScore(spec) → Score { parts, measures, ExpectedEvent[] (ticks, pitches, staff=hand, finger hints) }
```

- It is generated in the score crate (Rust) so the follower, evaluator and library all consume it. A drill is a library item with `source: generated` and its spec stored, not MusicXML.
- Spelling comes from the key (existing key-aware spelling). The melodic-minor setting already exists (classical vs jazz descending).
- Fingering hints render as small numbers on bars and noteheads. Drill findings (4.4) use the crossing points from the fingering table.

### 6.2 Progression and pass criteria

Tempo ladder per drill (`score.drill.*`). The defaults are a recommendation;
apps don't publish theirs. Piano Marvel's Scale Ninja ties speed belts to
tempo, for example ♩=100 → 80 %, ♩=150 → 95 % (summary of the
[Scale Ninja chart](https://www.mtna.org/downloads/virtual/Piano%20Marvel%20-%20How%20to%20Gain%20Speed%20With%20Your%20Scales.pdf)).

| Step | Rule |
| --- | --- |
| Start | 60 bpm in quarters (or the last tempo passed − 10 %). Hands separately first; both after a pass in each hand |
| Pass | pitch accuracy ≥ 95 % **and** median \|onset dev\| ≤ 35 ms **and** IOI CV ≤ 10 % **and** no stall |
| Clean pass | the same with 100 % pitch and CV ≤ 6 %: counts double toward advancing |
| Advance | 2 passes (or 1 clean) → tempo +6 % (`score.drill.stepPercent`) |
| Subdivision step | At about 120 bpm in quarters, switch to eighths at 60 (same notes/s), then triplets, then sixteenths |
| Fail | 2 consecutive fails → tempo −10 %, then suggest isolating the worst finding (e.g. loop the thumb crossing) |
| Mastery | Target tempo reached with a clean pass on 2 different days |

Drills always use the `tempo` clock with a click. Wait mode is offered only for
the first "learn the notes" pass.

---

## 7. Gaps against current VoiceLoop (from score-library docs)

- The evaluator times notes relative to a *global* Theil–Sen line. Local-tempo findings (rushing, dragging, drift) need a windowed fit. That is an extension of `evaluate.rs`, not a rewrite.
- Live follow emits right/wrong only. Onset and duration grades are computed only offline. Add provisional live onset grades (cheap: current local tempo plus the last match).
- Falling notes use the follower cursor (smoothed) as their clock, which explains the jumpy "follow speed". See 3.1.
- Wait mode has `noTimingInWaitMode`. Hesitation time gives it a useful timing metric.
- The tempo-locked mode is already PENDING in score-library. This doc gives it its timing model.
- No latency calibration for MIDI onset grading (USB MIDI is usually < 10 ms, but Bluetooth MIDI adds more: unverified). Add a tap-along calibration that sets `score.feedback.latencyMs`.

---

## 8. Reference check (2026-12-20)

Compared with: Synthesia, Simply Piano, flowkey, Piano Marvel, Yousician,
Skoove, Playground Sessions, Melodics (all commercial; behaviour from docs,
forums and reviews), and osu!mania (open source, judgement *rules* from its
public wiki only). No GPL/AGPL code was read.

| Tool | Relevant behaviour | Known complaints | Gap here |
| --- | --- | --- | --- |
| Synthesia | Configurable note window (default about 0.4 s total, unverified split); melody practice waits; chord grouping window about 30 ms | Settings hidden (Shift at launch); no duration feedback (unverified) | Window as a visible setting with presets: PENDING (3.2). Chord window: handled (90 ms), refine to IOI cap: PENDING |
| Simply Piano | Lenient timing; Wait for me; 85/95 % practice tempos | "No specifics on timing"; wrong rhythms pass; inconsistent chord recognition | Timing already measured offline; reporting it: PENDING (rec. 1, 5). Named missing chord tones: PENDING (3.4) |
| flowkey | Wait mode, loop, slow-down, separate hands | Microphone detection unreliable, MIDI preferred | Loop plus slow-down per repeat: handled. Hands separately: PENDING (existing) |
| Piano Marvel | Note + rhythm accuracy; duration errors penalized; chords must be together; medals 80/90/96/100 % | Small timing/duration differences mark notes wrong without explanation | Duration as a *light*, separate grade with pedal exemption: PENDING (3.3). Medal thresholds: optional (3.3) |
| Yousician | Per-note "perfect / a bit late" labels; per-hand feedback; 1–3 stars; Practice vs Play | (Piano) not researched in depth (support page blocked) | Early/late labels: PENDING (5.1). Per-hand findings: PENDING (3.4) |
| Skoove | Note learning ignores rhythm; end tally x/y | Stalls until a chord is recognized, so no fluency | `waitOnlyOnError`: PENDING (3.1). Tally: handled (per-measure results) |
| Playground Sessions | Early/late colouring; sensitivity setting in old builds | "Unbelievably picky" about late, inconsistent across songs; learners play early to compensate; duration ignored | Fixed-ms windows + presets + latency calibration: PENDING (3.2, 7). Duration grade: PENDING |
| Melodics | Perfect/early/late/missed/misplayed; precision-weighted score; streaks | — (not researched) | Grades: PENDING (3.2). Streaks: not applicable (deliberately no gamified multiplier for now) |
| osu!mania | Published fixed-ms tiers; hold judged by head + release; early release caps the grade | — | Model for "held too long/short = reduced grade, not a miss": adopted in 3.3 |

Recurring problems checked for:

- **Rhythm not judged / no specifics:** evaluator measures it. Report: PENDING (section 4).
- **Unpredictable strictness:** fixed-ms windows, visible presets, latency calibration: PENDING.
- **Wait mode breaks continuity:** `waitOnlyOnError` and smooth Wait clock: PENDING.
- **Whole chord marked wrong for one late or missing tone:** named-tone feedback and spread grading: PENDING.
- **Duration counted as a wrong note:** separate light grade: PENDING.
- **Pedal confusing duration:** CC64 exemption: PENDING.

Deliberately different: no single multiplier/streak score. Pitch, onset and
duration stay separate bars, matching the evaluator's "nothing folded" principle.
An optional medal uses the weighted formula in 3.3.

---

## 9. Sources

- Synthesia forum, note window: <https://www.synthesiagame.com/forum/viewtopic.php?p=45763>
- Simply Piano review (Pianist's Compass): <https://pianistscompass.org/?p=9588>
- Skoove review: <https://pianistscompass.com/?p=5737>; reviews: <https://justuseapp.com/en/app/1160668178/skoove-learn-to-play-piano/reviews>
- Piano Marvel scoring: <https://support.pianomarvel.com/portal/en/kb/articles/scoring>; Play mode: <https://pianomarvel.com/feature/play-mode>; SASR: <https://pianomarvel.com/feature/sasr>; scale speed: <https://pianomarvel.com/article/how-to-gain-speed-with-your-scales>
- Yousician scoring: <https://support.yousician.com/hc/en-us/articles/208014795-Song-scoring-and-leaderboards>
- Melodics scoring: <https://support.melodics.com/en/articles/15092017-lesson-scoring>
- Playground Sessions UserVoice: <https://playgroundsessions.uservoice.com/forums/941134-windows-beta-app/category/420295-interactive-sheet-music>
- osu!mania judgement: <https://osu.ppy.sh/wiki/en/Gameplay/Judgement/osu%21mania>
- Friberg & Sundberg 1995, time discrimination in an isochronous sequence (JASA 98:2524)
- van Vugt, Jabusch & Altenmüller 2013, scale evenness: <https://www.frontiersin.org/journals/psychology/articles/10.3389/fpsyg.2013.00134/full>
- Goebl 2001, melody lead: <https://iwk.mdw.ac.at/goebl/papers/Goebl_JASA2001_melodyLead.pdf>
- Nakamura, Saito & Yoshii 2019, piano fingering / PIG: <https://arxiv.org/abs/1904.10237>
- Kato et al. 2023, automatic evaluation of piano performance (tempo stability): <https://eita-nakamura.github.io/articles/Kato_PianoPerformanceAutomaticEvaluation_%20ECTEL2023.pdf>
- Kim, Ramoneda, Miron & Serra 2022, overview of automatic piano performance assessment: <https://www.scitepress.org/Papers/2022/111376/111376.pdf>
- Repp 1997 (legato key overlap, JASA); Bresin & Battel 2000 (JNMR 29:211)
