//! Print the canonical score of a MusicXML / .mxl file as JSON, plus import
//! warnings on stderr. Inspection tool and fixture generator:
//!
//! ```sh
//! cargo run -p voiceloop-score --example score_json -- path/to/score.musicxml > score.json
//! cargo run -p voiceloop-score --example score_json -- path/to/score.musicxml --expected > expected.json
//! ```
//!
//! `--expected` prints the expected sequence of the first part (repeats expanded) instead.

fn main() {
    let Some(path) = std::env::args().nth(1) else {
        eprintln!("usage: score_json <file.musicxml|file.mxl>");
        std::process::exit(2);
    };
    let bytes = std::fs::read(&path).unwrap_or_else(|e| {
        eprintln!("cannot read {path}: {e}");
        std::process::exit(1);
    });
    let result = if voiceloop_score::mxl::is_zip(&bytes) {
        voiceloop_score::mxl::extract_score(&bytes).and_then(|b| voiceloop_score::musicxml::import_bytes(&b))
    } else {
        voiceloop_score::musicxml::import_bytes(&bytes)
    };
    match result {
        Ok(out) => {
            for w in &out.warnings {
                eprintln!("warning [{}]: {}", w.code, w.message);
            }
            for u in &out.score.unsupported {
                eprintln!("unsupported [{}] x{}: {}", u.kind, u.count, u.effect);
            }
            if std::env::args().any(|a| a == "--expected") {
                let score = &out.score;
                let occ = voiceloop_score::timeline::performance_order(&score.measures);
                let sel = voiceloop_score::PartSelection { part_id: score.parts[0].id.clone(), ..Default::default() };
                let seq = voiceloop_score::timeline::expected_sequence(score, &sel, &occ);
                println!("{}", serde_json::to_string(&seq).expect("serializable"));
            } else {
                println!("{}", serde_json::to_string(&out.score).expect("serializable"));
            }
        }
        Err(e) => {
            eprintln!("import failed: {e}");
            std::process::exit(1);
        }
    }
}
