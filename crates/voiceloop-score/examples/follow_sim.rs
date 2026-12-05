//! Simulate imperfect performances of real scores through the follower and
//! report how well it keeps its place. Deterministic (seeded).
//!
//! ```sh
//! cargo run -p voiceloop-score --example follow_sim -- a.musicxml b.mxl ...
//! ```
//! Each score is played monophonically (top note of each onset, MIDI-like
//! input with rule Top) with ~5% wrong notes, ~5% skipped, ~3% extra notes
//! and ±20% tempo drift; plus a run in Wait mode.

use voiceloop_score::evaluate::NoteResult;
use voiceloop_score::follow::{ChordRule, FollowConfig, FollowMode, ScoreFollower};
use voiceloop_score::perf::PerformanceEvent;
use voiceloop_score::timeline::{expected_sequence, performance_order};
use voiceloop_score::PartSelection;

struct Rng(u64);
impl Rng {
    fn next(&mut self) -> f64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 % 1_000_000) as f64 / 1_000_000.0
    }
}

fn main() {
    for path in std::env::args().skip(1) {
        let bytes = std::fs::read(&path).expect("readable");
        let bytes = if voiceloop_score::mxl::is_zip(&bytes) { voiceloop_score::mxl::extract_score(&bytes).unwrap() } else { bytes };
        let score = voiceloop_score::musicxml::import_bytes(&bytes).unwrap().score;
        let sel = PartSelection { part_id: score.parts[0].id.clone(), ..Default::default() };
        let seq = expected_sequence(&score, &sel, &performance_order(&score.measures));
        let n = seq.events.len();
        let cfg = FollowConfig { chord_rule: Some(ChordRule::Top), ..Default::default() };
        let mut f = ScoreFollower::new(cfg, &seq.events);
        let mut rng = Rng(0x9E37_79B9_7F4A_7C15 ^ n as u64);
        let (mut t, mut id) = (0.0, 0u64);
        let (mut wrong, mut skipped, mut extra) = (0, 0, 0);
        let mut max_lag = 0usize;
        for (i, e) in seq.events.iter().enumerate() {
            let top = *e.pitches.iter().max().unwrap();
            let ioi = seq.events.get(i + 1).map(|x| x.time - e.time).unwrap_or(0.5).max(0.05);
            let drift = 1.0 + 0.2 * (i as f64 / 40.0).sin();
            let r = rng.next();
            if r < 0.05 {
                skipped += 1;
            } else {
                let note = if r < 0.10 {
                    wrong += 1;
                    top + if rng.next() < 0.5 { 1 } else { -2 }
                } else {
                    top
                };
                id += 1;
                f.push(&PerformanceEvent::note_on(t, id, note));
                f.push(&PerformanceEvent::note_off(t + ioi * drift * 0.9, id, note));
                if rng.next() < 0.03 {
                    extra += 1;
                    id += 1;
                    f.push(&PerformanceEvent::note_on(t + ioi * drift * 0.5, id, top + 5));
                }
            }
            for u in f.drain_updates() {
                if u.jumped && std::env::var("SIM_DEBUG").is_ok() {
                    eprintln!("  jump at expected {i} -> cursor {} (pass {}) confidence {:.2}", u.cursor, u.pass, u.confidence);
                }
            }
            t += ioi * drift;
            max_lag = max_lag.max((i + 1).saturating_sub(f.cursor()));
        }
        f.finish();
        let ev = voiceloop_score::evaluate::evaluate(f.config(), &seq.events, f.performed(), f.passes());
        let o: Vec<NoteResult> = ev.passes.iter().flat_map(|p| p.outcomes.iter().map(|x| x.result)).collect();
        let c = |r: NoteResult| o.iter().filter(|x| **x == r).count();
        // Wait mode with a perfect performance must reach the end.
        let mut w = ScoreFollower::new(FollowConfig { mode: FollowMode::Wait, chord_rule: Some(ChordRule::Top), ..Default::default() }, &seq.events);
        for (i, e) in seq.events.iter().enumerate() {
            w.push(&PerformanceEvent::note_on(i as f64 * 0.3, i as u64, *e.pitches.iter().max().unwrap()));
        }
        println!(
            "{:36} n={:5} end cursor={:5} passes={} maxLag={:2} | injected wrong={} skip={} extra={} | eval correct={} wrong={} missed={} extra={} | wait ok={}",
            std::path::Path::new(&path).file_name().unwrap().to_string_lossy(),
            n, f.cursor(), ev.passes.len(), max_lag, wrong, skipped, extra,
            c(NoteResult::Correct), c(NoteResult::WrongPitch), c(NoteResult::Missed), ev.summary.extra, w.cursor() == n
        );
    }
}
