use std::{fs, io, path::Path};

/// Stage the optional, git-ignored preinstalled score library into
/// `resources/scores/` so the Tauri bundle config never hard-requires it.
/// Present: `../music/preinstalled/{catalog.json,scores/*}` is copied.
/// Absent: an empty catalog is written (the app then shows no preinstalled scores).
fn stage_preinstalled_scores() -> io::Result<()> {
    let src = Path::new("../music/preinstalled");
    let dst = Path::new("resources/scores");
    println!("cargo:rerun-if-changed=../music/preinstalled");
    if dst.exists() {
        fs::remove_dir_all(dst)?;
    }
    fs::create_dir_all(dst)?;
    let catalog = src.join("catalog.json");
    if catalog.is_file() {
        fs::copy(&catalog, dst.join("catalog.json"))?;
        if let Ok(entries) = fs::read_dir(src.join("scores")) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_file() {
                    fs::copy(&path, dst.join(entry.file_name()))?;
                }
            }
        }
    } else {
        fs::write(
            dst.join("catalog.json"),
            "{\n  \"schemaVersion\": 1,\n  \"description\": \"No preinstalled scores in this build.\",\n  \"count\": 0,\n  \"entries\": []\n}\n",
        )?;
    }
    Ok(())
}

fn main() {
    stage_preinstalled_scores().expect("failed to stage preinstalled scores");
    tauri_build::build()
}
