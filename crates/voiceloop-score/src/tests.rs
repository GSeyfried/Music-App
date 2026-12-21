//! Crate tests on original fixtures (`tests/fixtures`) with synthetic
//! performances: no microphone, no timing nondeterminism.

use crate::evaluate::NoteResult;
use crate::follow::*;
use crate::library::*;
use crate::model::*;
use crate::musicxml::{import_bytes, import_str, ImportError};
use crate::perf::*;
use crate::session::*;
use crate::timeline::*;

const MELODY: &str = include_str!("../tests/fixtures/melody.musicxml");
const REPEATS: &str = include_str!("../tests/fixtures/repeats.musicxml");
const PIANO: &str = include_str!("../tests/fixtures/piano.musicxml");
const MALFORMED: &str = include_str!("../tests/fixtures/malformed.musicxml");
const NOT_A_SCORE: &str = include_str!("../tests/fixtures/not_a_score.xml");

/// Melody's expected pitches: C D E F | G G A - | E F G~ | ~G F E D | C
const MELODY_PITCHES: [i32; 14] = [60, 62, 64, 65, 67, 67, 69, 64, 65, 67, 65, 64, 62, 60];

fn melody() -> Score {
    import_str(MELODY).unwrap().score
}

fn seq(score: &Score) -> ExpectedSequence {
    let occ = performance_order(&score.measures);
    expected_sequence(score, &PartSelection { part_id: score.parts[0].id.clone(), ..Default::default() }, &occ)
}

/// Play `notes` (MIDI numbers) one per `ioi` seconds, each held 90% of it.
fn play(f: &mut ScoreFollower, notes: &[i32], start: f64, ioi: f64, first_id: u64) -> Vec<FollowUpdate> {
    let mut out = Vec::new();
    for (k, &n) in notes.iter().enumerate() {
        let t = start + k as f64 * ioi;
        let id = first_id + k as u64;
        f.push(&PerformanceEvent::note_on(t, id, n));
        f.push(&PerformanceEvent::note_off(t + ioi * 0.9, id, n));
        out.extend(f.drain_updates());
    }
    out
}

fn follower(score: &Score, config: FollowConfig) -> (ScoreFollower, ExpectedSequence) {
    let s = seq(score);
    (ScoreFollower::new(config, &s.events), s)
}

fn results(f: &mut ScoreFollower, s: &ExpectedSequence) -> crate::evaluate::Evaluation {
    f.finish();
    crate::evaluate::evaluate(f.config(), &s.events, f.performed(), f.passes())
}

// ---------------------------------------------------------------- import

#[test]
fn imports_final_barline_style() {
    let s = melody();
    assert_eq!(s.measures.last().unwrap().end_bar, Some(BarStyle::Final));
    assert_eq!(s.measures[0].end_bar, None);
    let r = import_str(REPEATS).unwrap().score;
    // A backward repeat keeps its light-heavy style; the repeat sign wins when drawn.
    assert_eq!(r.measures[2].end_bar, Some(BarStyle::Final));
}

#[test]
fn melody_imports_with_metadata_ties_and_tempo() {
    let out = import_str(MELODY).unwrap();
    let s = &out.score;
    assert_eq!(s.metadata.title, "Test Melody");
    assert_eq!(s.metadata.composer.as_deref(), Some("VoiceLoop Tests"));
    assert_eq!(s.measures.len(), 5);
    assert_eq!(s.parts.len(), 1);
    assert_eq!(s.parts[0].name, "Voice");
    assert_eq!(s.parts[0].midi_program, Some(53));
    assert_eq!(s.tempo.len(), 1);
    assert!((s.tempo[0].qpm - 100.0).abs() < 1e-9);
    assert_eq!(s.measures[1].start, 4 * TICKS_PER_QUARTER);
    assert!(s.measures.iter().all(|m| m.duration == 4 * TICKS_PER_QUARTER));
    let m3 = &s.parts[0].measures[2];
    assert!(m3.events[2].notes[0].tie_start);
    assert_eq!(m3.events[2].note_type.as_deref(), Some("half"));
    assert!(s.parts[0].measures[0].events[0].slur_start);
    assert_eq!(s.parts[0].measures[1].events[1].articulations, vec!["staccato".to_string()]);
    assert!(s.unsupported.is_empty(), "{:?}", s.unsupported);
    assert!(out.warnings.is_empty(), "{:?}", out.warnings);
    // Ids are stable and unique.
    let ids: Vec<&str> = s.parts[0].measures.iter().flat_map(|m| m.events.iter().map(|e| e.id.as_str())).collect();
    let mut dedup = ids.clone();
    dedup.sort();
    dedup.dedup();
    assert_eq!(ids.len(), dedup.len());
    assert_eq!(ids[0], "P1-m0-e0");
    // Re-import gives the same ids (identity survives re-import of an unchanged file).
    assert_eq!(import_str(MELODY).unwrap().score, out.score);
}

#[test]
fn melody_expected_sequence_merges_tie_and_skips_rest() {
    let s = melody();
    let e = seq(&s);
    let pitches: Vec<i32> = e.events.iter().map(|x| x.pitches[0]).collect();
    assert_eq!(pitches, MELODY_PITCHES);
    // The tied G lasts a half plus a quarter.
    assert_eq!(e.events[9].duration, 3 * TICKS_PER_QUARTER);
    // Nominal time at 100 qpm: 0.6 s per quarter.
    assert!((e.events[4].time - 4.0 * 0.6).abs() < 1e-9);
    assert!((e.events[13].time - 16.0 * 0.6).abs() < 1e-9);
}

#[test]
fn repeats_endings_and_transposition() {
    let s = import_str(REPEATS).unwrap().score;
    assert_eq!(s.metadata.title, "Repeat Study");
    assert_eq!(s.parts[0].name, "Clarinet in B♭");
    assert_eq!(s.parts[0].transpose.semitones(), -2);
    assert_eq!(s.measures[0].key.fifths, 2);
    assert_eq!(s.measures[0].time, TimeSignature { beats: 3, beat_type: 4 });
    assert!(s.measures[1].repeat_start);
    assert_eq!(s.measures[2].repeat_end, Some(2));
    assert_eq!(s.measures[2].ending, Some(vec![1]));
    assert_eq!(s.measures[3].ending, Some(vec![2]));
    assert_eq!(s.measures[4].ending, None);
    let order: Vec<u32> = performance_order(&s.measures).iter().map(|o| o.measure).collect();
    assert_eq!(order, vec![0, 1, 2, 1, 3, 4]);
    let e = seq(&s);
    // Written D4 F#4 A4 sounds C4 E4 G4.
    assert_eq!(e.events[0].pitches, vec![60]);
    assert_eq!(e.events[1].pitches, vec![64]);
    // Measure 2 is played twice: same written events, different occurrences.
    let m2: Vec<&ExpectedEvent> = e.events.iter().filter(|x| x.measure == 1).collect();
    assert_eq!(m2.len(), 6);
    assert_eq!(m2[0].event_ids, m2[3].event_ids);
    assert_ne!(m2[0].occurrence, m2[3].occurrence);
    assert!((s.tempo[0].qpm - 90.0).abs() < 1e-9);
}

#[test]
fn piano_chords_voices_staves_and_unsupported() {
    let out = import_str(PIANO).unwrap();
    let s = &out.score;
    assert_eq!(s.parts[0].staves, 2);
    assert!(s.measures[0].implicit);
    assert_eq!(s.measures[0].duration, TICKS_PER_QUARTER);
    assert_eq!(s.measures[1].start, TICKS_PER_QUARTER);
    assert_eq!(s.measures[1].key.fifths, -1);
    let clefs = &s.parts[0].measures[0].clefs;
    assert_eq!(clefs.len(), 2);
    assert_eq!((clefs[1].staff, clefs[1].sign), (2, ClefSign::F));
    let m1 = &s.parts[0].measures[1];
    let chord = m1.events.iter().find(|e| e.notes.len() == 3).unwrap();
    assert_eq!(chord.notes.iter().map(|n| n.pitch.midi()).collect::<Vec<_>>(), vec![69, 72, 77]);
    let bass = m1.events.iter().find(|e| e.staff == 2).unwrap();
    assert_eq!((bass.voice, bass.tick, bass.duration, bass.dots), (5, 0, 3 * TICKS_PER_QUARTER, 1));
    assert!(m1.directions.iter().any(|d| d.kind == DirectionKind::Dynamic("mf".into())));
    let kinds: Vec<&str> = s.unsupported.iter().map(|u| u.kind.as_str()).collect();
    for k in ["graceNote", "navigation", "unpitched"] {
        assert!(kinds.contains(&k), "missing {k} in {kinds:?}");
    }
    // Chord symbols are kept now, not reported as unsupported.
    assert!(!kinds.contains(&"chordSymbol"));
    let h = &m1.harmonies;
    assert_eq!(h.len(), 1);
    assert_eq!((h[0].root, h[0].kind.as_str(), h[0].bass), (PitchName { step: 'F', alter: 0 }, "major", None));
    // Expected sequence: grace notes excluded; simultaneous staves merge into one chord onset.
    let e = seq(s);
    assert_eq!(e.events[0].pitches, vec![72]);
    assert_eq!(e.events[1].pitches, vec![53, 60, 69, 72, 77]);
    assert_eq!(e.events.len(), 1 + 4 + 3 + 1);
    // A top-line selection keeps the melody.
    let occ = performance_order(&s.measures);
    let top = expected_sequence(s, &PartSelection { part_id: "P1".into(), staff: Some(1), top_line_only: true, ..Default::default() }, &occ);
    assert_eq!(top.events.iter().map(|x| x.pitches[0]).collect::<Vec<_>>(), vec![72, 77, 76, 74, 72, 70, 69, 65]);
}

#[test]
fn malformed_and_wrong_files_are_rejected_with_reasons() {
    assert!(matches!(import_str(MALFORMED), Err(ImportError::Xml(_))));
    assert!(matches!(import_str(NOT_A_SCORE), Err(ImportError::NotMusicXml(r)) if r == "html"));
    assert!(matches!(import_str("<score-partwise/>"), Err(ImportError::NoParts)));
    assert!(import_bytes(&[0xff, 0xfe, 0x00, 0xd8]).is_err());
    // UTF-16 with BOM is accepted.
    let mut u16le = vec![0xFF, 0xFE];
    for u in MELODY.encode_utf16() {
        u16le.extend_from_slice(&u.to_le_bytes());
    }
    assert_eq!(import_bytes(&u16le).unwrap().score.metadata.title, "Test Melody");
}

#[test]
fn compressed_musicxml_imports() {
    let container = br#"<?xml version="1.0"?><container><rootfiles><rootfile full-path="melody.xml"/></rootfiles></container>"#;
    let z = crate::mxl::tests::zip(&[("META-INF/container.xml", container), ("melody.xml", MELODY.as_bytes())], true);
    let lib_dir = tempdir("mxl");
    let lib = MusicLibrary::open(&lib_dir).unwrap();
    let r = lib.import_bytes("melody.mxl", &z);
    assert_eq!(r.status, ImportStatus::Imported, "{:?}", r.error);
    let w = lib.get(&r.work.unwrap().id).unwrap();
    assert_eq!(w.assets[0].kind, AssetKind::CompressedMusicXml);
    let score = lib.load_score(&w.id, &w.arrangements[0].id).unwrap();
    assert_eq!(score.metadata.source_format, "mxl");
    let _ = std::fs::remove_dir_all(lib_dir);
}

#[test]
fn timewise_scores_are_converted() {
    let tw = r#"<score-timewise version="4.0"><part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list>
      <measure number="1"><part id="P1"><attributes><divisions>1</divisions><time><beats>2</beats><beat-type>4</beat-type></time></attributes>
        <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
        <note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note></part></measure>
      <measure number="2"><part id="P1"><note><pitch><step>C</step><octave>5</octave></pitch><duration>2</duration><type>half</type></note></part></measure>
    </score-timewise>"#;
    let s = import_str(tw).unwrap().score;
    assert_eq!(s.measures.len(), 2);
    assert_eq!(seq(&s).events.iter().map(|e| e.pitches[0]).collect::<Vec<_>>(), vec![69, 71, 72]);
}

#[test]
fn triplets_and_odd_divisions_are_exact() {
    let x = r#"<score-partwise><part-list><score-part id="P1"><part-name>X</part-name></score-part></part-list><part id="P1">
      <measure number="1"><attributes><divisions>3</divisions><time><beats>1</beats><beat-type>4</beat-type></time></attributes>
        <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification></note>
        <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification></note>
        <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification></note>
      </measure></part></score-partwise>"#;
    let out = import_str(x).unwrap();
    let ev = &out.score.parts[0].measures[0].events;
    assert_eq!(ev.iter().map(|e| e.tick).collect::<Vec<_>>(), vec![0, TICKS_PER_QUARTER / 3, 2 * TICKS_PER_QUARTER / 3]);
    assert!(ev[0].tuplet.unwrap().start && ev[2].tuplet.unwrap().stop);
    assert!(out.warnings.iter().all(|w| w.code != "inexactDuration"));
}

// ---------------------------------------------------------------- following

#[test]
fn exact_performance_is_followed_to_the_end() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig::default());
    let ups = play(&mut f, &MELODY_PITCHES, 0.0, 0.6, 1);
    // The cursor advances one event per note.
    for (k, u) in ups.iter().enumerate() {
        assert_eq!(u.cursor as usize, k + 1, "after note {k}");
        assert_eq!(u.played.as_ref().unwrap().live, LiveClass::Correct);
    }
    assert!(ups.last().unwrap().pass_complete);
    let r = results(&mut f, &e);
    assert_eq!(r.summary.correct, 14);
    assert_eq!((r.summary.wrong, r.summary.missed, r.summary.extra), (0, 0, 0));
    assert_eq!(r.summary.note_accuracy, Some(100.0));
    assert!((r.summary.tempo_ratio.unwrap() - 1.0).abs() < 0.2, "{:?}", r.summary.tempo_ratio);
}

#[test]
fn wrong_note_is_flagged_and_follower_recovers() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig::default());
    let mut notes = MELODY_PITCHES.to_vec();
    notes[2] = 63; // E♭ instead of E
    let ups = play(&mut f, &notes, 0.0, 0.6, 1);
    // The wrong note is reported as wrong against the expected E.
    let third = ups[2].played.as_ref().unwrap();
    assert_eq!(third.live, LiveClass::Wrong);
    assert_eq!(third.expected, Some(2));
    // Not stuck: the next right note puts the cursor after it.
    assert_eq!(ups[3].cursor, 4);
    assert_eq!(ups.last().unwrap().cursor, 14);
    let r = results(&mut f, &e);
    assert_eq!(r.passes.len(), 1);
    assert_eq!(r.passes[0].outcomes[2].result, NoteResult::WrongPitch);
    assert_eq!(r.summary.correct, 13);
    assert_eq!((r.summary.wrong, r.summary.missed, r.summary.extra), (1, 0, 0));
}

#[test]
fn skipped_note_is_missed_and_follower_recovers() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig::default());
    let notes: Vec<i32> = MELODY_PITCHES.iter().enumerate().filter(|(k, _)| *k != 6).map(|(_, &p)| p).collect();
    let ups = play(&mut f, &notes, 0.0, 0.6, 1);
    assert_eq!(ups.last().unwrap().cursor, 14);
    // The skipped A was marked as skipped live.
    assert!(ups.iter().any(|u| u.marks.contains(&(6, LiveMark::Skipped))));
    let r = results(&mut f, &e);
    assert_eq!(r.passes[0].outcomes[6].result, NoteResult::Missed);
    assert_eq!((r.summary.correct, r.summary.missed, r.summary.wrong, r.summary.extra), (13, 1, 0, 0));
}

#[test]
fn extra_note_is_extra_not_a_shift() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig::default());
    let mut notes = MELODY_PITCHES.to_vec();
    notes.insert(4, 71); // a B between F and G
    let ups = play(&mut f, &notes, 0.0, 0.6, 1);
    assert_eq!(ups[4].cursor, 4, "extra note must not advance the cursor");
    assert_eq!(ups.last().unwrap().cursor, 14);
    let r = results(&mut f, &e);
    assert_eq!(r.summary.correct, 14);
    assert_eq!(r.summary.extra, 1);
    assert_eq!(r.passes[0].extras.len(), 1);
    // The extra is counted in measure 1 (index 0), where it was played.
    assert_eq!(r.measures[0].extra, 1);
}

#[test]
fn repeated_pitches_and_sustained_notes() {
    // G G (repeated) and the tied G (one long onset) are each followed exactly.
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig::default());
    let times = [0.0, 0.6, 1.2, 1.8, 2.4, 3.0, 3.6, 4.8, 5.4, 6.0, 7.8, 8.4, 9.0, 9.6];
    for (k, (&t, &n)) in times.iter().zip(MELODY_PITCHES.iter()).enumerate() {
        f.push(&PerformanceEvent::note_on(t, k as u64 + 1, n));
        let hold = if k == 9 { 1.75 } else { 0.5 };
        f.push(&PerformanceEvent::note_off(t + hold, k as u64 + 1, n));
    }
    assert_eq!(f.cursor(), 14);
    let r = results(&mut f, &e);
    assert_eq!(r.summary.correct, 14);
    // The tied note was held for its tied length.
    let tied = &r.passes[0].outcomes[9];
    assert!((tied.duration_ratio.unwrap() - 1.0).abs() < 0.15, "{:?}", tied.duration_ratio);
}

#[test]
fn pauses_and_tempo_changes_do_not_lose_the_place() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig::default());
    // First half slowly, a 6 s pause, then twice as fast.
    play(&mut f, &MELODY_PITCHES[..7], 0.0, 1.0, 1);
    assert_eq!(f.cursor(), 7);
    let ups = play(&mut f, &MELODY_PITCHES[7..], 13.0, 0.3, 100);
    assert_eq!(ups.last().unwrap().cursor, 14);
    assert!(ups.iter().all(|u| u.played.as_ref().unwrap().live == LiveClass::Correct));
    let r = results(&mut f, &e);
    assert_eq!(r.summary.correct, 14);
    assert!(r.summary.tempo_variation.unwrap() > 0.2, "tempo change should show as variation");
}

#[test]
fn low_confidence_onsets_are_ignored() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig::default());
    for (k, &n) in MELODY_PITCHES.iter().enumerate() {
        let t = k as f64 * 0.6;
        f.push(&PerformanceEvent::note_on(t, k as u64 + 1, n));
        if k == 3 {
            // A breathy blip between notes, reported with low confidence.
            f.push(&PerformanceEvent {
                time: t + 0.3,
                source: InputSource::Microphone,
                kind: PerfKind::NoteOn { id: 999, note: 50, midi: Some(50.2), velocity: None, confidence: 0.1 },
            });
        }
    }
    assert_eq!(f.cursor(), 14);
    let r = results(&mut f, &e);
    assert_eq!((r.summary.correct, r.summary.extra), (14, 0));
    assert!(r.limitations.iter().any(|l| l == "uncertainNotesIgnored"));
}

#[test]
fn restart_from_the_top_is_recognised() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig::default());
    play(&mut f, &MELODY_PITCHES[..9], 0.0, 0.6, 1);
    assert_eq!(f.cursor(), 9);
    // The player starts over.
    let ups = play(&mut f, &MELODY_PITCHES, 7.0, 0.6, 100);
    let jump = ups.iter().position(|u| u.jumped).expect("a jump back");
    assert!(jump <= 4, "restart recognised after {} notes", jump + 1);
    assert_eq!(ups.last().unwrap().cursor, 14);
    let r = results(&mut f, &e);
    assert_eq!(r.passes.len(), 2);
    assert_eq!(r.passes[1].reason, PassReason::Jump);
    // The second pass is complete and correct from where it restarted.
    let second = &r.passes[1].summary;
    assert_eq!(second.wrong + second.missed, 0);
    assert!(second.correct >= 13);
}

#[test]
fn ambiguous_repeated_material_does_not_jump_on_one_note() {
    // Playing G (which occurs in measures 2, 3 and 4) right after the start must
    // not jump the cursor across the piece.
    let s = melody();
    let (mut f, _) = follower(&s, FollowConfig::default());
    play(&mut f, &[60, 62], 0.0, 0.6, 1);
    let ups = play(&mut f, &[67], 1.2, 0.6, 10);
    assert!(!ups[0].jumped);
    assert!(ups[0].cursor <= 2 + FollowConfig::default().local_ahead);
}

#[test]
fn revised_note_label_is_reconsidered() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig::default());
    play(&mut f, &MELODY_PITCHES[..2], 0.0, 0.6, 1);
    // A scoop reported as D♯, then settled on E.
    f.push(&PerformanceEvent::note_on(1.2, 50, 63));
    let u1 = f.drain_updates();
    assert_eq!(u1[0].played.as_ref().unwrap().live, LiveClass::Wrong);
    f.push(&PerformanceEvent { time: 1.3, source: InputSource::Synthetic, kind: PerfKind::NoteRevised { id: 50, note: 64, midi: Some(64.0) } });
    let u2 = f.drain_updates();
    assert_eq!(u2.last().unwrap().played.as_ref().unwrap().live, LiveClass::Correct);
    assert_eq!(f.cursor(), 3);
    play(&mut f, &MELODY_PITCHES[3..], 1.8, 0.6, 60);
    let r = results(&mut f, &e);
    assert_eq!(r.summary.correct, 14);
}

#[test]
fn octave_tolerance_for_singers() {
    let s = melody();
    let down: Vec<i32> = MELODY_PITCHES.iter().map(|p| p - 12).collect();
    let (mut strict, _) = follower(&s, FollowConfig::default());
    play(&mut strict, &down, 0.0, 0.6, 1);
    assert!(strict.performed().iter().all(|p| p.live != LiveClass::Correct));
    let (mut tolerant, e) = follower(&s, FollowConfig { octave_tolerant: true, ..Default::default() });
    play(&mut tolerant, &down, 0.0, 0.6, 1);
    assert_eq!(tolerant.cursor(), 14);
    assert_eq!(results(&mut tolerant, &e).summary.correct, 14);
}

#[test]
fn transpose_setting_shifts_expectations() {
    let s = melody();
    let up: Vec<i32> = MELODY_PITCHES.iter().map(|p| p + 2).collect();
    let (mut f, e) = follower(&s, FollowConfig { transpose: 2, ..Default::default() });
    play(&mut f, &up, 0.0, 0.6, 1);
    assert_eq!(results(&mut f, &e).summary.correct, 14);
}

#[test]
fn control_notes_are_never_scored() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig { control_notes: [21, 22, -1, -1], ..Default::default() });
    let mut notes: Vec<i32> = vec![21, 22];
    notes.extend_from_slice(&MELODY_PITCHES);
    play(&mut f, &notes, 0.0, 0.6, 1);
    let r = results(&mut f, &e);
    assert_eq!(r.summary.correct, 14);
    assert_eq!(r.summary.extra, 0);
}

#[test]
fn wait_mode_holds_on_wrong_notes() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig { mode: FollowMode::Wait, ..Default::default() });
    let ups = play(&mut f, &[60, 62, 63, 66, 64, 65], 0.0, 0.6, 1);
    let cursors: Vec<u32> = ups.iter().map(|u| u.cursor).collect();
    assert_eq!(cursors, vec![1, 2, 2, 2, 3, 4]);
    assert_eq!(ups[3].wrong_tries, 2);
    assert_eq!(ups[4].wrong_tries, 0);
    play(&mut f, &MELODY_PITCHES[4..], 4.0, 0.6, 100);
    assert_eq!(f.cursor(), 14);
    let r = results(&mut f, &e);
    assert_eq!(r.passes[0].outcomes[2].result, NoteResult::Corrected);
    assert_eq!(r.passes[0].outcomes[2].wrong_tries, 2);
    assert_eq!(r.summary.correct, 13);
    assert_eq!(r.summary.corrected, 1);
    assert_eq!(r.summary.wrong_tries, 2);
    assert!(r.summary.timing_median_abs_ms.is_none());
}

#[test]
fn wait_mode_midi_chords_need_every_tone() {
    let s = import_str(PIANO).unwrap().score;
    let (mut f, _) = follower(&s, FollowConfig { mode: FollowMode::Wait, ..Default::default() });
    let mut midi = MidiNoteAdapter::default();
    // Pickup C5.
    f.push(&midi.note_on(0.0, 72, 90));
    f.push(&midi.note_off(0.4, 72).unwrap());
    assert_eq!(f.cursor(), 1);
    // The five-note chord, struck one key at a time: advances only on the last.
    for (k, n) in [53u8, 60, 69, 72].iter().enumerate() {
        f.push(&midi.note_on(1.0 + k as f64 * 0.05, *n, 80));
        assert_eq!(f.cursor(), 1);
    }
    f.push(&midi.note_on(1.3, 77, 80));
    assert_eq!(f.cursor(), 2);
    // A wrong key on the next event does not advance.
    f.push(&midi.note_on(2.0, 75, 80));
    assert_eq!(f.cursor(), 2);
    f.push(&midi.note_on(2.1, 76, 80));
    assert_eq!(f.cursor(), 3);
}

#[test]
fn follow_mode_midi_chords_are_gathered() {
    let s = import_str(PIANO).unwrap().score;
    let (mut f, e) = follower(&s, FollowConfig::default());
    let mut midi = MidiNoteAdapter::default();
    let mut t = 0.0;
    for ev in &e.events {
        for (k, &p) in ev.pitches.iter().enumerate() {
            f.push(&midi.note_on(t + k as f64 * 0.01, p as u8, 80));
        }
        t += 0.5;
        for &p in &ev.pitches {
            if let Some(off) = midi.note_off(t - 0.05, p as u8) {
                f.push(&off);
            }
        }
    }
    f.tick(t + 1.0);
    assert_eq!(f.cursor(), e.events.len());
    let r = results(&mut f, &e);
    assert_eq!(r.summary.correct as usize, e.events.len());
    // Missing one tone of a chord counts as a wrong (incomplete) chord, not a lost place.
    let (mut f2, e2) = follower(&s, FollowConfig::default());
    let mut midi = MidiNoteAdapter::default();
    let mut t = 0.0;
    for (i, ev) in e2.events.iter().enumerate() {
        for (k, &p) in ev.pitches.iter().enumerate() {
            if i == 1 && k == 0 {
                continue;
            }
            f2.push(&midi.note_on(t + k as f64 * 0.01, p as u8, 80));
        }
        t += 0.5;
    }
    f2.tick(t + 1.0);
    assert_eq!(f2.cursor(), e2.events.len());
    let r2 = results(&mut f2, &e2);
    assert_eq!(r2.passes[0].outcomes[1].result, NoteResult::WrongPitch);
}

#[test]
fn transcribed_chords_require_the_full_pitch_class_set() {
    let c = FollowConfig::default();
    // Written voicing doubles C. Acoustic transcription compares pitch
    // classes, so the octave doubling is not required.
    let expected = [48, 60, 64, 67];
    assert!(pitch_cost(&c, &[60, 64, 67], &expected, ChordRule::All, true).1);
    assert!(!pitch_cost(&c, &[60], &expected, ChordRule::All, true).1);
    assert!(!pitch_cost(&c, &[60, 64], &expected, ChordRule::All, true).1);
    // A ringing B is not silently accepted as part of C major.
    assert!(!pitch_cost(&c, &[60, 64, 67, 71], &expected, ChordRule::All, true).1);
    // MIDI keeps exact-note/voicing semantics.
    assert!(!pitch_cost(&c, &[60, 64, 67], &expected, ChordRule::All, false).1);
}

#[test]
fn loop_practice_counts_passes() {
    let s = melody();
    let spec = SessionSpec {
        selection: PartSelection { part_id: "P1".into(), ..Default::default() },
        range: Some((0, 1)),
        follow: FollowConfig { loop_enabled: true, ..Default::default() },
        ..Default::default()
    };
    let mut session = PracticeSession::new(&s, spec, 1_000).unwrap();
    assert_eq!(session.expected.events.len(), 7);
    let pass1 = [60, 62, 64, 65, 67, 67, 69];
    let pass2 = [60, 62, 64, 65, 67, 66, 69]; // F# for the second G
    let mut ups = Vec::new();
    for (k, &n) in pass1.iter().chain(pass2.iter()).enumerate() {
        let t = k as f64 * 0.6 + if k >= 7 { 1.0 } else { 0.0 };
        session.push(&PerformanceEvent::note_on(t, k as u64 + 1, n));
        session.push(&PerformanceEvent::note_off(t + 0.5, k as u64 + 1, n));
        ups.extend(session.drain_updates());
    }
    assert!(ups[6].pass_complete);
    assert_eq!(ups[7].pass, 1);
    assert_eq!(ups[7].cursor, 1);
    let rec = session.finish("s1".into(), 20_000);
    let ev = &rec.evaluation;
    assert_eq!(ev.passes.len(), 2);
    assert_eq!(ev.passes[0].reason, PassReason::Start);
    assert_eq!(ev.passes[1].reason, PassReason::Loop);
    assert_eq!(ev.passes[0].summary.correct, 7);
    assert_eq!(ev.passes[1].summary.correct, 6);
    assert_eq!(ev.passes[1].outcomes[5].result, NoteResult::WrongPitch);
    // Measure 2 (index 1) over both passes: 8 played, 7 right.
    let m2 = ev.measures.iter().find(|m| m.measure == 1).unwrap();
    assert_eq!((m2.passes, m2.expected, m2.correct, m2.wrong), (2, 6, 5, 1));
    assert!((rec.duration_s - 19.0).abs() < 1e-9);
}

#[test]
fn reposition_starts_a_pass_at_the_chosen_measure() {
    let s = melody();
    let spec = SessionSpec { selection: PartSelection { part_id: "P1".into(), ..Default::default() }, ..Default::default() };
    let mut session = PracticeSession::new(&s, spec, 0).unwrap();
    assert!(session.reposition_to_measure(2));
    assert_eq!(session.cursor(), 7);
    for (k, &n) in MELODY_PITCHES[7..].iter().enumerate() {
        session.push(&PerformanceEvent::note_on(k as f64 * 0.6, k as u64 + 1, n));
    }
    assert_eq!(session.cursor(), 14);
    let rec = session.finish("s2".into(), 1);
    assert_eq!(rec.evaluation.passes.len(), 1);
    assert_eq!(rec.evaluation.passes[0].first, 7);
    assert_eq!(rec.evaluation.summary.correct, 7);
    assert!(!session_error_range(&s));
}

fn session_error_range(s: &Score) -> bool {
    PracticeSession::new(s, SessionSpec { range: Some((3, 9)), ..Default::default() }, 0).is_ok()
}

#[test]
fn intonation_is_measured_for_microphone_notes() {
    let s = melody();
    let (mut f, e) = follower(&s, FollowConfig::default());
    for (k, &n) in MELODY_PITCHES.iter().enumerate() {
        let t = k as f64 * 0.6;
        let sung = n as f32 - 0.2; // 20 cents flat
        f.push(&PerformanceEvent {
            time: t,
            source: InputSource::Microphone,
            kind: PerfKind::NoteOn { id: k as u64, note: n, midi: Some(sung), velocity: None, confidence: 0.95 },
        });
        f.push(&PerformanceEvent {
            time: t + 0.5,
            source: InputSource::Microphone,
            kind: PerfKind::NoteOff { id: k as u64, note: n, midi: Some(sung), cents: Some(-20.0), stability_cents: Some(5.0) },
        });
    }
    let r = results(&mut f, &e);
    assert!((r.summary.cents_bias.unwrap() + 20.0).abs() < 0.5);
    assert!((r.summary.mean_abs_cents.unwrap() - 20.0).abs() < 0.5);
    assert!(r.limitations.iter().any(|l| l == "monophonic"));
}

#[test]
fn large_score_updates_stay_fast() {
    // 3000 expected notes; 3000 played: the whole performance must align quickly.
    let n = 3000;
    let events: Vec<ExpectedEvent> = (0..n)
        .map(|i| ExpectedEvent {
            index: i as u32,
            occurrence: (i / 4) as u32,
            measure: (i / 4) as u32,
            tick_in_measure: (i % 4) as i64 * TICKS_PER_QUARTER,
            tick: i as i64 * TICKS_PER_QUARTER,
            duration: TICKS_PER_QUARTER,
            time: i as f64 * 0.5,
            pitches: vec![60 + ((i * 7) % 12) as i32],
            event_ids: vec![],
            note_ids: vec![],
        })
        .collect();
    let mut f = ScoreFollower::new(FollowConfig::default(), &events);
    let start = std::time::Instant::now();
    for (i, e) in events.iter().enumerate() {
        f.push(&PerformanceEvent::note_on(i as f64 * 0.5, i as u64, e.pitches[0]));
    }
    let per_note = start.elapsed().as_secs_f64() / n as f64;
    assert_eq!(f.cursor(), n);
    // Debug builds included: far below one analysis hop (10 ms).
    assert!(per_note < 0.005, "{:.3} ms per note", per_note * 1000.0);
}

// ---------------------------------------------------------------- full microphone path

#[test]
fn synthesized_voice_through_pitch_tracking_is_followed() {
    use voiceloop_analysis::note::Tuning;
    use voiceloop_analysis::signal::{self, VOICE_PARTIALS};
    use voiceloop_analysis::{OnsetConfig, OnsetDetector, PitchTracker, TrackerConfig};
    const SR: u32 = 48_000;
    let s = melody();
    let spec = SessionSpec { selection: PartSelection { part_id: "P1".into(), ..Default::default() }, ..Default::default() };
    let mut session = PracticeSession::new(&s, spec, 0).unwrap();
    // Sing the melody at 100 qpm with the 3rd note a semitone flat and the 7th left out.
    let q = (0.6 * SR as f64) as usize;
    let mut audio = signal::silence(SR as usize / 4);
    let durations = [1, 1, 1, 1, 1, 1, 2, 1, 1, 3, 1, 1, 1, 4];
    for (k, (&p, &d)) in MELODY_PITCHES.iter().zip(durations.iter()).enumerate() {
        let len = q * d;
        if k == 6 {
            audio.extend(signal::silence(len));
            continue;
        }
        let p = if k == 2 { p - 1 } else { p };
        let hz = Tuning::default().midi_to_hz(p as f32) as f64;
        let tone = signal::shape(signal::harmonic(hz, SR, len - 2_400, &VOICE_PARTIALS), 480, 480);
        audio.extend(tone);
        audio.extend(signal::silence(2_400));
    }
    let mut tracker = PitchTracker::new(TrackerConfig::default(), SR).unwrap();
    let mut onsets = OnsetDetector::new(OnsetConfig::default(), SR).unwrap();
    let mut mic = MicNoteTracker::new(MicTrackerConfig::default(), SR, tracker.hop_frames());
    for chunk in audio.chunks(480) {
        onsets.push(chunk, |o| mic.push_onset(&o));
        tracker.push(chunk, |f| mic.push_pitch(&f));
        for ev in mic.drain() {
            session.push(&ev);
        }
    }
    mic.flush();
    for ev in mic.drain() {
        session.push(&ev);
    }
    assert_eq!(session.cursor(), 14);
    let rec = session.finish("mic".into(), 10_000);
    let o = &rec.evaluation.passes[0].outcomes;
    let results: Vec<NoteResult> = o.iter().map(|x| x.result).collect();
    assert_eq!(results[2], NoteResult::WrongPitch, "{results:?}");
    assert_eq!(results[6], NoteResult::Missed, "{results:?}");
    assert_eq!(results.iter().filter(|r| **r == NoteResult::Correct).count(), 12, "{results:?}");
    assert_eq!(rec.evaluation.summary.extra, 0);
    // Pitch measured on synthetic tones is within a few cents.
    assert!(rec.evaluation.summary.mean_abs_cents.unwrap() < 5.0);
}

// ---------------------------------------------------------------- library

fn tempdir(tag: &str) -> std::path::PathBuf {
    let d = std::env::temp_dir().join(format!("voiceloop-score-{tag}-{}-{}", std::process::id(), new_id("t")));
    let _ = std::fs::remove_dir_all(&d);
    d
}

#[test]
fn library_import_persist_search_edit_remove() {
    let dir = tempdir("lib");
    let lib = MusicLibrary::open(&dir).unwrap();
    let r = lib.import_bytes("melody.musicxml", MELODY.as_bytes());
    assert_eq!(r.status, ImportStatus::Imported);
    let id = r.work.as_ref().unwrap().id.clone();
    let r2 = lib.import_bytes("Repeat Study.musicxml", REPEATS.as_bytes());
    assert_eq!(r2.status, ImportStatus::Imported);
    // PDFs are kept as source assets.
    let r3 = lib.import_bytes("Scan.pdf", b"%PDF-1.4 fake");
    assert_eq!(r3.status, ImportStatus::StoredOnly);
    assert_eq!(r3.warnings[0].code, "storedOnly");
    // A broken score fails and leaves nothing behind.
    let r4 = lib.import_bytes("broken.musicxml", MALFORMED.as_bytes());
    assert_eq!(r4.status, ImportStatus::Failed);
    assert!(r4.error.unwrap().contains("MusicXML could not be read"));

    // Persistence: a fresh handle sees the same works.
    let lib = MusicLibrary::open(&dir).unwrap();
    let all = lib.list(None).unwrap();
    assert_eq!(all.len(), 3);
    let found = lib.list(Some("melody")).unwrap();
    assert_eq!(found.len(), 1);
    assert_eq!(found[0].title, "Test Melody");
    assert_eq!(lib.list(Some("voicel")).unwrap().len(), 1, "composer is searchable");
    assert_eq!(lib.list(Some("clarinet")).unwrap().len(), 1, "part names are searchable");

    // The original file is preserved byte for byte.
    let w = lib.get(&id).unwrap();
    let original = std::fs::read(lib.asset_path(&id, &w.assets[0].id).unwrap()).unwrap();
    assert_eq!(original, MELODY.as_bytes());
    assert_eq!(lib.load_score(&id, &w.arrangements[0].id).unwrap(), melody());

    // Edit metadata.
    let w = lib
        .update(&id, WorkPatch { title: Some("My Melody".into()), tags: Some(vec!["warm-up".into(), " ".into()]), composer: Some("".into()), ..Default::default() })
        .unwrap();
    assert_eq!(w.title, "My Melody");
    assert_eq!(w.tags, vec!["warm-up".to_string()]);
    assert_eq!(w.composer, None);
    assert!(lib.update(&id, WorkPatch { title: Some("  ".into()), ..Default::default() }).is_err());
    assert_eq!(lib.list(Some("warm")).unwrap().len(), 1);

    // Sessions persist and update the work.
    let score = lib.load_score(&id, &w.arrangements[0].id).unwrap();
    let spec = SessionSpec { work_id: id.clone(), arrangement_id: w.arrangements[0].id.clone(), ..Default::default() };
    let mut session = PracticeSession::new(&score, spec, 1_000).unwrap();
    for (k, &n) in MELODY_PITCHES.iter().enumerate() {
        session.push(&PerformanceEvent::note_on(k as f64 * 0.6, k as u64, n));
    }
    let sid = new_id("s");
    let rec = session.finish(sid.clone(), 11_000);
    lib.save_session(&id, &rec).unwrap();
    let lib = MusicLibrary::open(&dir).unwrap();
    let hist = lib.sessions(&id).unwrap();
    assert_eq!(hist.len(), 1);
    assert_eq!(hist[0].summary.correct, 14);
    assert_eq!(lib.session(&id, &sid).unwrap(), rec);
    let w = lib.get(&id).unwrap();
    assert_eq!((w.session_count, w.last_practiced_ms), (1, Some(11_000)));

    // Removing moves the work to the trash.
    lib.remove(&id).unwrap();
    assert_eq!(lib.list(None).unwrap().len(), 2);
    assert!(lib.get(&id).is_err());
    let trash: Vec<_> = std::fs::read_dir(dir.join("trash")).unwrap().collect();
    assert_eq!(trash.len(), 1);
    // Ids cannot escape the library folder.
    assert!(lib.get("../etc").is_err());
    let _ = std::fs::remove_dir_all(dir);
}

#[test]
fn damaged_and_newer_works_are_skipped_not_fatal() {
    let dir = tempdir("damaged");
    let lib = MusicLibrary::open(&dir).unwrap();
    let id = lib.import_bytes("melody.musicxml", MELODY.as_bytes()).work.unwrap().id;
    std::fs::create_dir_all(dir.join("works/wbroken")).unwrap();
    std::fs::write(dir.join("works/wbroken/work.json"), b"{ not json").unwrap();
    std::fs::create_dir_all(dir.join("works/wnewer")).unwrap();
    std::fs::write(dir.join("works/wnewer/work.json"), br#"{"formatVersion": 99}"#).unwrap();
    let list = lib.list(None).unwrap();
    assert_eq!(list.len(), 1);
    assert_eq!(list[0].id, id);
    assert!(matches!(lib.get("wnewer"), Err(LibraryError::TooNew(99))));
    let _ = std::fs::remove_dir_all(dir);
}

#[test]
fn stored_json_round_trips() {
    let s = import_str(PIANO).unwrap().score;
    let json = serde_json::to_string(&s).unwrap();
    let back: Score = serde_json::from_str(&json).unwrap();
    assert_eq!(back, s);
    // Field names are camelCase for the frontend mirror.
    assert!(json.contains("\"formatVersion\":1"));
    assert!(json.contains("\"tieStart\""));
    assert!(json.contains("\"measureRest\""));
}

#[test]
fn lead_sheet_chord_symbols() {
    let xml = r#"<?xml version="1.0"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Lead</part-name></score-part></part-list>
<part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
<harmony><root><root-step>B</root-step><root-alter>-1</root-alter></root><kind text="m7">minor-seventh</kind></harmony>
<note><pitch><step>D</step><octave>5</octave></pitch><duration>2</duration><type>half</type></note>
<harmony><root><root-step>E</root-step><root-alter>-1</root-alter></root><kind>dominant</kind><degree><degree-value>9</degree-value><degree-alter>-1</degree-alter><degree-type>add</degree-type></degree></harmony>
<note><pitch><step>D</step><octave>5</octave></pitch><duration>2</duration><type>half</type></note></measure>
<measure number="2"><harmony><root><root-step>C</root-step></root><kind>major</kind><bass><bass-step>E</bass-step></bass></harmony>
<harmony><function>V</function><kind>dominant</kind></harmony>
<note><pitch><step>E</step><octave>5</octave></pitch><duration>4</duration><type>whole</type></note></measure></part></score-partwise>"#;
    let out = import_str(xml).unwrap();
    let m = &out.score.parts[0].measures;
    let h0 = &m[0].harmonies;
    assert_eq!(h0.len(), 2);
    assert_eq!(h0[0].root, PitchName { step: 'B', alter: -1 });
    assert_eq!((h0[0].kind.as_str(), h0[0].text.as_deref()), ("minor-seventh", Some("m7")));
    assert_eq!(h0[1].tick, 2 * TICKS_PER_QUARTER);
    assert_eq!(h0[1].degrees, vec![HarmonyDegree { value: 9, alter: -1, kind: "add".into() }]);
    assert_eq!(m[1].harmonies[0].bass, Some(PitchName { step: 'E', alter: 0 }));
    // A rootless functional harmony is reported, not invented.
    assert_eq!(m[1].harmonies.len(), 1);
    assert!(out.score.unsupported.iter().any(|u| u.kind == "chordFunction"));
}

#[test]
fn seeding_finds_scores_in_the_flat_bundle_layout_and_the_source_layout() {
    for nested in [false, true] {
        let dir = tempdir(if nested { "seed-nested" } else { "seed-flat" });
        let catalog_dir = dir.join("bundle");
        let score_dir = if nested { catalog_dir.join("scores") } else { catalog_dir.clone() };
        std::fs::create_dir_all(&score_dir).unwrap();
        std::fs::write(score_dir.join("melody.musicxml"), MELODY).unwrap();
        std::fs::write(
            catalog_dir.join("catalog.json"),
            r#"{"entries":[{"id":"melody","title":"Seeded Melody","file":"scores/melody.musicxml","tags":["test"]}]}"#,
        )
        .unwrap();
        let lib = MusicLibrary::open(dir.join("lib")).unwrap();
        let report = lib.seed_from_catalog(&catalog_dir.join("catalog.json")).unwrap();
        assert_eq!(report.added, vec!["Seeded Melody".to_string()], "nested = {nested}: {report:?}");
        assert!(report.failed.is_empty());
        let again = lib.seed_from_catalog(&catalog_dir.join("catalog.json")).unwrap();
        assert_eq!((again.added.len(), again.already), (0, 1), "once each");
        let _ = std::fs::remove_dir_all(&dir);
    }
}
