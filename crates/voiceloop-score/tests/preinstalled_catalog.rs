use std::fs;
use std::path::PathBuf;

use serde::Deserialize;
use voiceloop_score::{ImportStatus, MusicLibrary};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Catalog {
    count: usize,
    entries: Vec<CatalogEntry>,
}

#[derive(Deserialize)]
struct CatalogEntry {
    title: String,
    file: String,
    bytes: u64,
    sha256: String,
}

#[test]
fn every_preinstalled_score_imports_as_a_playable_arrangement() {
    let catalog_path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../music/preinstalled/catalog.json");
    let catalog: Catalog = serde_json::from_slice(&fs::read(&catalog_path).unwrap()).unwrap();
    assert_eq!(catalog.entries.len(), catalog.count);
    assert!(!catalog.entries.is_empty());

    let temp = std::env::temp_dir().join(format!(
        "voiceloop-preinstalled-{}-{}",
        std::process::id(),
        std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()
    ));
    let library = MusicLibrary::open(&temp).unwrap();
    let score_root = catalog_path.parent().unwrap();

    for entry in catalog.entries {
        assert_eq!(entry.sha256.len(), 64, "{} has an invalid catalog hash", entry.title);
        let file = score_root.join(&entry.file);
        assert_eq!(fs::metadata(&file).unwrap().len(), entry.bytes, "{} has stale byte metadata", entry.title);
        let report = library.import_path(&file);
        assert_eq!(report.status, ImportStatus::Imported, "{} failed: {:?}", entry.title, report.error);
        let summary = report.work.expect("an imported score must create a work");
        assert!(summary.arrangements > 0, "{} created no arrangement", entry.title);
        assert!(summary.measures > 0, "{} created no measures", entry.title);
    }

    fs::remove_dir_all(temp).unwrap();
}
