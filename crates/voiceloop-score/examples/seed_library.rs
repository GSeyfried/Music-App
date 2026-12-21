//! Add the preinstalled catalog to a library directory (what the app does at start).
//!
//! cargo run -p voiceloop-score --example seed_library -- <library dir> [catalog.json]
//! Default catalog: music/preinstalled/catalog.json. Idempotent (seeded.json marker).

use voiceloop_score::library::MusicLibrary;

fn main() {
    let mut args = std::env::args().skip(1);
    let Some(dir) = args.next() else {
        eprintln!("usage: seed_library <library dir> [catalog.json]");
        std::process::exit(2);
    };
    let catalog = args.next().unwrap_or_else(|| concat!(env!("CARGO_MANIFEST_DIR"), "/../../music/preinstalled/catalog.json").into());
    let lib = MusicLibrary::open(&dir).expect("open library");
    let report = lib.seed_from_catalog(std::path::Path::new(&catalog)).expect("seed");
    println!("added {} · already {} · failed {}", report.added.len(), report.already, report.failed.len());
    for (id, why) in &report.failed {
        println!("  failed {id}: {why}");
    }
}
