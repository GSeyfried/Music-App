//! Import one score file into a music library directory and print the report as JSON,
//! or patch an existing work's metadata.
//!
//! `cargo run -q -p voiceloop-score --example import_to_library -- <library dir> <file>`
//! `cargo run -q -p voiceloop-score --example import_to_library -- <library dir> --patch <work id> '<WorkPatch json>'`

use std::path::Path;

use voiceloop_score::{MusicLibrary, WorkPatch};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match args.as_slice() {
        [lib, flag, id, json] if flag == "--patch" => {
            let patch: WorkPatch = serde_json::from_str(json)?;
            let work = MusicLibrary::open(lib)?.update(id, patch)?;
            println!("{}", serde_json::to_string_pretty(&work.summary())?);
        }
        [lib, file] => {
            let report = MusicLibrary::open(lib)?.import_path(Path::new(file));
            println!("{}", serde_json::to_string_pretty(&report)?);
        }
        _ => {
            eprintln!("usage: import_to_library <library dir> <file>");
            eprintln!("       import_to_library <library dir> --patch <work id> <WorkPatch json>");
            std::process::exit(2);
        }
    }
    Ok(())
}
