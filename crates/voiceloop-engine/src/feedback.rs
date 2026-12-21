//! In-app bug/note reports (docs/projects/product-backlog/README.md, "In-app
//! bug and feature inbox"). Each report is one JSON line appended to
//! `reports.jsonl`. When the app was built from a checkout of this repo, the
//! file lives in the repo's git-ignored `feedback/` folder, so agents working
//! in the repo can read it (`npm run reports`); otherwise it goes to the app
//! data folder.

use std::fs::OpenOptions;
use std::io::Write;
use std::path::{Path, PathBuf};

use crate::error::EngineError;

/// File name inside the reports folder.
pub const REPORTS_FILE: &str = "reports.jsonl";

/// Where reports go: `<repo>/feedback` when `repo_root` is a checkout of this
/// repo (it has `AGENTS.md`), else `<app_data>/feedback`.
pub fn reports_dir(repo_root: Option<&Path>, app_data: &Path) -> PathBuf {
    match repo_root {
        Some(root) if root.join("AGENTS.md").is_file() => root.join("feedback"),
        _ => app_data.join("feedback"),
    }
}

/// Append one report as a single JSON line. Returns the file written.
pub fn append_report(dir: &Path, report: &serde_json::Value) -> Result<PathBuf, EngineError> {
    if !report.is_object() {
        return Err(EngineError::Invalid("a report must be a JSON object".into()));
    }
    std::fs::create_dir_all(dir).map_err(|e| EngineError::Io(e.to_string()))?;
    let path = dir.join(REPORTS_FILE);
    // serde_json's compact form never contains a raw newline.
    let mut line = serde_json::to_string(report).map_err(|e| EngineError::Invalid(e.to_string()))?;
    line.push('\n');
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&path)
        .map_err(|e| EngineError::Io(e.to_string()))?;
    file.write_all(line.as_bytes()).map_err(|e| EngineError::Io(e.to_string()))?;
    Ok(path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn temp_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("voiceloop-feedback-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        dir
    }

    #[test]
    fn repo_checkout_wins_over_app_data() {
        let repo = temp_dir("repo");
        std::fs::create_dir_all(&repo).unwrap();
        let app = Path::new("/app-data");
        assert_eq!(reports_dir(Some(&repo), app), app.join("feedback"), "no AGENTS.md: not the repo");
        std::fs::write(repo.join("AGENTS.md"), "x").unwrap();
        assert_eq!(reports_dir(Some(&repo), app), repo.join("feedback"));
        assert_eq!(reports_dir(None, app), app.join("feedback"));
        std::fs::remove_dir_all(&repo).unwrap();
    }

    #[test]
    fn appends_one_line_per_report() {
        let dir = temp_dir("append");
        append_report(&dir, &json!({ "id": "a", "note": "line one\nline two" })).unwrap();
        let path = append_report(&dir, &json!({ "id": "b", "note": "second" })).unwrap();
        let text = std::fs::read_to_string(path).unwrap();
        let lines: Vec<serde_json::Value> = text.lines().map(|l| serde_json::from_str(l).unwrap()).collect();
        assert_eq!(lines.len(), 2);
        assert_eq!(lines[0]["note"], "line one\nline two");
        assert_eq!(lines[1]["id"], "b");
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn rejects_non_objects() {
        let dir = temp_dir("reject");
        assert!(append_report(&dir, &json!("just text")).is_err());
    }
}
