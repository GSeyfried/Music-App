use std::{fs, io, path::Path};

/// Stage the optional, git-ignored preinstalled score library into
/// `resources/scores/` so the Tauri bundle config never hard-requires it.
/// Present: `../music/preinstalled/{catalog.json,scores/*}` is copied.
/// Absent: an empty catalog is written (the app then shows no preinstalled scores).
/// Files are written only when their contents differ and stale ones removed,
/// so an unchanged build touches nothing (`tauri dev` watches this folder and
/// would otherwise rebuild forever).
fn stage_preinstalled_scores() -> io::Result<()> {
    let src = Path::new("../music/preinstalled");
    let dst = Path::new("resources/scores");
    println!("cargo:rerun-if-changed=../music/preinstalled");
    let mut wanted: Vec<(std::ffi::OsString, Vec<u8>)> = Vec::new();
    let catalog = src.join("catalog.json");
    if catalog.is_file() {
        wanted.push(("catalog.json".into(), fs::read(&catalog)?));
        if let Ok(entries) = fs::read_dir(src.join("scores")) {
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_file() {
                    wanted.push((entry.file_name(), fs::read(&path)?));
                }
            }
        }
    } else {
        wanted.push((
            "catalog.json".into(),
            b"{\n  \"schemaVersion\": 1,\n  \"description\": \"No preinstalled scores in this build.\",\n  \"count\": 0,\n  \"entries\": []\n}\n".to_vec(),
        ));
    }
    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(dst)?.flatten() {
        let keep = entry.path().is_file() && wanted.iter().any(|(name, _)| *name == entry.file_name());
        if !keep {
            let path = entry.path();
            if path.is_dir() { fs::remove_dir_all(&path)?; } else { fs::remove_file(&path)?; }
        }
    }
    for (name, bytes) in &wanted {
        let path = dst.join(name);
        if fs::read(&path).ok().as_deref() != Some(bytes.as_slice()) {
            fs::write(&path, bytes)?;
        }
    }
    Ok(())
}

fn main() {
    stage_preinstalled_scores().expect("failed to stage preinstalled scores");
    tauri_build::build()
}
