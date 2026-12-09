//! Bundled scores appear in the Library without an import step, once each.

use std::fs;
use std::path::PathBuf;

use voiceloop_score::MusicLibrary;

fn temp(name: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("voiceloop-seed-{name}-{}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).unwrap();
    dir
}

#[test]
fn seeds_bundled_scores_once_and_respects_deletions() {
    let bundle = temp("bundle");
    fs::create_dir_all(bundle.join("scores")).unwrap();
    let fixture = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/melody.musicxml");
    fs::copy(&fixture, bundle.join("scores/melody.musicxml")).unwrap();
    fs::write(
        bundle.join("catalog.json"),
        r#"{"schemaVersion":1,"entries":[
            {"id":"melody","title":"Bundled Melody","composer":"Trad.","genres":["Folk"],"tags":["preinstalled","practice"],"file":"scores/melody.musicxml","rights":"public domain"},
            {"id":"missing","title":"Missing","file":"scores/nope.musicxml"}
        ]}"#,
    )
    .unwrap();
    let library = MusicLibrary::open(temp("library")).unwrap();

    let first = library.seed_from_catalog(&bundle.join("catalog.json")).unwrap();
    assert_eq!(first.added, vec!["Bundled Melody".to_string()]);
    assert_eq!(first.failed.len(), 1, "a missing file is reported, not fatal");
    let works = library.list(None).unwrap();
    assert_eq!(works.len(), 1);
    assert_eq!(works[0].title, "Bundled Melody");
    assert!(works[0].tags.iter().any(|t| t == "preinstalled"));
    assert!(works[0].tags.iter().any(|t| t == "folk"));

    // Idempotent: nothing is added twice.
    let again = library.seed_from_catalog(&bundle.join("catalog.json")).unwrap();
    assert!(again.added.is_empty());
    assert_eq!(again.already, 1);

    // Deleted by the user: stays deleted.
    library.remove(&works[0].id).unwrap();
    let after_delete = library.seed_from_catalog(&bundle.join("catalog.json")).unwrap();
    assert!(after_delete.added.is_empty());
    assert!(library.list(None).unwrap().is_empty());
}

#[test]
fn a_missing_catalog_is_not_an_error() {
    let library = MusicLibrary::open(temp("nocat")).unwrap();
    let report = library.seed_from_catalog(&temp("empty").join("catalog.json")).unwrap();
    assert!(report.added.is_empty() && report.failed.is_empty());
}
