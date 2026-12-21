//! The music library: musical works on disk, app-wide (not per project).
//!
//! ```text
//! <root>/
//!   works/<work id>/
//!     work.json                      versioned Work (metadata, assets, arrangements)
//!     assets/<asset id>-<name>       original files, byte-for-byte (never modified)
//!     arrangements/<arr id>.score.json   canonical Score
//!     sessions/<session id>.json     finished practice sessions
//!   trash/<work id>-<ms>/            removed works (recoverable by hand)
//! ```
//!
//! There is no separate index: listing reads each `work.json`, so a crash
//! can never leave an index that disagrees with the works. Every JSON write
//! goes to a temporary file first and is renamed into place.
//!
//! Importing is a list of [`ScoreImporter`]s. A file no importer converts
//! (PDF, audio, images, MIDI for now) is still stored as a source asset, so
//! OMR, transcription and MIDI conversion can attach an arrangement later.
//! Arrangements made by such converters must be reviewed before they count
//! as authoritative (`Arrangement::verified`).

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};

use serde::{Deserialize, Serialize};

use crate::model::{Score, Unsupported, SCORE_FORMAT_VERSION};
use crate::musicxml::{self, ImportError, ImportIssue, ImportOutput};
use crate::mxl;
use crate::session::{SessionRecord, SessionSummary};

pub const WORK_FORMAT_VERSION: u32 = 1;
/// Score files larger than this are refused (MusicXML of a full opera is ~20 MB).
pub const MAX_SCORE_BYTES: u64 = 64 * 1024 * 1024;

#[derive(Debug, thiserror::Error)]
pub enum LibraryError {
    #[error("file error: {0}")]
    Io(#[from] std::io::Error),
    #[error("stored data is damaged: {0}")]
    Corrupt(String),
    #[error("no work with id {0}")]
    NotFound(String),
    #[error("{0}")]
    Invalid(String),
    #[error("this work was saved by a newer VoiceLoop (format {0})")]
    TooNew(u32),
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AssetKind {
    MusicXml,
    CompressedMusicXml,
    Midi,
    Pdf,
    Image,
    Audio,
    Other,
}

impl AssetKind {
    pub fn of(name: &str, bytes_head: &[u8]) -> Self {
        let ext = Path::new(name).extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase();
        match ext.as_str() {
            "mxl" => Self::CompressedMusicXml,
            "musicxml" | "xml" => Self::MusicXml,
            "mid" | "midi" | "smf" => Self::Midi,
            "pdf" => Self::Pdf,
            "png" | "jpg" | "jpeg" | "tif" | "tiff" | "gif" | "bmp" | "heic" => Self::Image,
            "wav" | "mp3" | "flac" | "m4a" | "aac" | "ogg" | "aif" | "aiff" | "caf" => Self::Audio,
            _ if mxl::is_zip(bytes_head) => Self::CompressedMusicXml,
            _ if bytes_head.starts_with(b"%PDF") => Self::Pdf,
            _ if bytes_head.starts_with(b"MThd") => Self::Midi,
            _ => Self::Other,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Asset {
    pub id: String,
    pub kind: AssetKind,
    /// Path relative to the work folder.
    pub file: String,
    pub original_name: String,
    pub bytes: u64,
    pub imported_ms: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ArrangementOrigin {
    /// Converted from a structured file (MusicXML): authoritative as imported.
    Imported,
    /// Produced by recognition or transcription: needs review.
    Generated,
    /// Entered or edited in VoiceLoop.
    Edited,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PartSummary {
    pub id: String,
    pub name: String,
    pub staves: u8,
    /// Written → sounding semitones.
    pub transpose: i32,
    pub voices: Vec<u8>,
    /// Lowest and highest sounding MIDI note.
    pub range: Option<(i32, i32)>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Arrangement {
    pub id: String,
    pub name: String,
    pub origin: ArrangementOrigin,
    /// Asset it was made from.
    pub source_asset: Option<String>,
    /// Relative path of the canonical score JSON.
    pub score_file: String,
    pub created_ms: u64,
    pub parts: Vec<PartSummary>,
    pub measures: u32,
    pub unsupported: Vec<Unsupported>,
    pub warnings: Vec<ImportIssue>,
    /// May be used as a practice reference. Generated arrangements start unverified.
    pub verified: bool,
}

/// One musical work: its files, its arrangements and its practice history.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Work {
    pub format_version: u32,
    pub id: String,
    pub title: String,
    pub composer: Option<String>,
    pub arranger: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub notes: String,
    pub created_ms: u64,
    pub modified_ms: u64,
    #[serde(default)]
    pub last_practiced_ms: Option<u64>,
    #[serde(default)]
    pub session_count: u32,
    pub assets: Vec<Asset>,
    pub arrangements: Vec<Arrangement>,
    /// Practice preferences the UI remembers per work (part, tempo, mode...). Opaque here.
    #[serde(default)]
    pub practice: serde_json::Value,
}

/// Library list entry.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkSummary {
    pub id: String,
    pub title: String,
    pub composer: Option<String>,
    pub arranger: Option<String>,
    pub tags: Vec<String>,
    pub created_ms: u64,
    pub modified_ms: u64,
    pub last_practiced_ms: Option<u64>,
    pub session_count: u32,
    pub asset_kinds: Vec<AssetKind>,
    pub arrangements: u32,
    pub measures: u32,
    pub parts: Vec<String>,
}

impl Work {
    pub fn summary(&self) -> WorkSummary {
        let mut kinds: Vec<AssetKind> = self.assets.iter().map(|a| a.kind).collect();
        kinds.dedup();
        let first = self.arrangements.first();
        WorkSummary {
            id: self.id.clone(),
            title: self.title.clone(),
            composer: self.composer.clone(),
            arranger: self.arranger.clone(),
            tags: self.tags.clone(),
            created_ms: self.created_ms,
            modified_ms: self.modified_ms,
            last_practiced_ms: self.last_practiced_ms,
            session_count: self.session_count,
            asset_kinds: kinds,
            arrangements: self.arrangements.len() as u32,
            measures: first.map(|a| a.measures).unwrap_or(0),
            parts: first.map(|a| a.parts.iter().map(|p| p.name.clone()).collect()).unwrap_or_default(),
        }
    }

    fn matches(&self, q: &str) -> bool {
        let q = q.to_lowercase();
        let hay = |s: &str| s.to_lowercase().contains(&q);
        hay(&self.title)
            || self.composer.as_deref().is_some_and(hay)
            || self.arranger.as_deref().is_some_and(hay)
            || self.tags.iter().any(|t| hay(t))
            || hay(&self.notes)
            || self.arrangements.iter().any(|a| a.parts.iter().any(|p| hay(&p.name)))
    }
}

/// Fields the user can edit. `None` leaves a field unchanged.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct WorkPatch {
    pub title: Option<String>,
    /// `Some("")` clears it.
    pub composer: Option<String>,
    pub arranger: Option<String>,
    pub tags: Option<Vec<String>>,
    pub notes: Option<String>,
    pub practice: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum ImportStatus {
    /// A playable score was made.
    Imported,
    /// Kept as a source file; nothing converts this kind yet.
    StoredOnly,
    Failed,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportReport {
    pub status: ImportStatus,
    pub file_name: String,
    pub work: Option<WorkSummary>,
    pub warnings: Vec<ImportIssue>,
    pub unsupported: Vec<Unsupported>,
    /// Why it failed, in plain words, when `status` is `Failed`.
    pub error: Option<String>,
}

/// A converter from a file to a canonical [`Score`]. Register new formats in [`importers`].
pub trait ScoreImporter: Send + Sync {
    fn name(&self) -> &'static str;
    fn accepts(&self, kind: AssetKind) -> bool;
    fn import(&self, bytes: &[u8]) -> Result<ImportOutput, ImportError>;
    /// Whether the result can be used as a practice reference without review.
    fn authoritative(&self) -> bool {
        true
    }
}

struct MusicXmlImporter;
impl ScoreImporter for MusicXmlImporter {
    fn name(&self) -> &'static str {
        "MusicXML"
    }
    fn accepts(&self, kind: AssetKind) -> bool {
        kind == AssetKind::MusicXml
    }
    fn import(&self, bytes: &[u8]) -> Result<ImportOutput, ImportError> {
        musicxml::import_bytes(bytes)
    }
}

struct MxlImporter;
impl ScoreImporter for MxlImporter {
    fn name(&self) -> &'static str {
        "Compressed MusicXML"
    }
    fn accepts(&self, kind: AssetKind) -> bool {
        kind == AssetKind::CompressedMusicXml
    }
    fn import(&self, bytes: &[u8]) -> Result<ImportOutput, ImportError> {
        let inner = mxl::extract_score(bytes)?;
        let mut out = musicxml::import_bytes(&inner)?;
        out.score.metadata.source_format = "mxl".into();
        Ok(out)
    }
}

struct MidiImporter;
impl ScoreImporter for MidiImporter {
    fn name(&self) -> &'static str {
        "MIDI"
    }
    fn accepts(&self, kind: AssetKind) -> bool {
        kind == AssetKind::Midi
    }
    fn import(&self, bytes: &[u8]) -> Result<ImportOutput, ImportError> {
        crate::midi_import::import_bytes(bytes)
    }
}

/// Registered importers, tried in order.
pub fn importers() -> Vec<Box<dyn ScoreImporter>> {
    vec![Box::new(MusicXmlImporter), Box::new(MxlImporter), Box::new(MidiImporter)]
}

fn store_only_message(kind: AssetKind) -> Option<&'static str> {
    Some(match kind {
        AssetKind::Pdf => "PDF kept as the original sheet music. Reading notes from PDFs is not available yet.",
        AssetKind::Image => "Image kept as the original sheet music. Reading notes from images is not available yet.",
        AssetKind::Audio => "Recording kept as reference audio. Turning recordings into notation is not available yet.",
        _ => return None,
    })
}

static COUNTER: AtomicU32 = AtomicU32::new(0);

pub fn now_ms() -> u64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

/// Short sortable id: prefix + base-36 milliseconds + a process counter.
pub fn new_id(prefix: &str) -> String {
    let ms = now_ms();
    let n = COUNTER.fetch_add(1, Ordering::Relaxed);
    format!("{prefix}{}{:0>2}", base36(ms), base36(n as u64 % 1296))
}

fn base36(mut v: u64) -> String {
    const D: &[u8] = b"0123456789abcdefghijklmnopqrstuvwxyz";
    if v == 0 {
        return "0".into();
    }
    let mut s = Vec::new();
    while v > 0 {
        s.push(D[(v % 36) as usize]);
        v /= 36;
    }
    s.reverse();
    String::from_utf8(s).unwrap_or_default()
}

fn valid_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

fn safe_file_name(name: &str) -> String {
    let base = Path::new(name).file_name().and_then(|n| n.to_str()).unwrap_or("file");
    let cleaned: String = base
        .chars()
        .map(|c| if c.is_alphanumeric() || matches!(c, '.' | '-' | '_' | ' ') { c } else { '_' })
        .collect();
    let trimmed = cleaned.trim().trim_start_matches('.');
    let t: String = trimmed.chars().take(80).collect();
    if t.is_empty() {
        "file".into()
    } else {
        t
    }
}

fn write_json<T: Serialize>(path: &Path, value: &T) -> Result<(), LibraryError> {
    let tmp = path.with_extension("json.tmp");
    let text = serde_json::to_vec_pretty(value).map_err(|e| LibraryError::Corrupt(e.to_string()))?;
    fs::write(&tmp, text)?;
    fs::rename(&tmp, path)?;
    Ok(())
}

fn read_json<T: for<'de> Deserialize<'de>>(path: &Path) -> Result<T, LibraryError> {
    let bytes = fs::read(path)?;
    serde_json::from_slice(&bytes).map_err(|e| LibraryError::Corrupt(format!("{}: {e}", path.display())))
}

/// Upgrade an older `work.json` in place (in memory). Version 1 is current.
fn migrate_work(mut value: serde_json::Value) -> Result<Work, LibraryError> {
    let version = value.get("formatVersion").and_then(|v| v.as_u64()).unwrap_or(1) as u32;
    if version > WORK_FORMAT_VERSION {
        return Err(LibraryError::TooNew(version));
    }
    // Future migrations: match version { 1 => { ...; value["formatVersion"] = 2.into(); } }
    if let Some(obj) = value.as_object_mut() {
        obj.insert("formatVersion".into(), WORK_FORMAT_VERSION.into());
    }
    serde_json::from_value(value).map_err(|e| LibraryError::Corrupt(e.to_string()))
}

fn migrate_score(value: serde_json::Value) -> Result<Score, LibraryError> {
    let version = value.get("formatVersion").and_then(|v| v.as_u64()).unwrap_or(1) as u32;
    if version > SCORE_FORMAT_VERSION {
        return Err(LibraryError::TooNew(version));
    }
    serde_json::from_value(value).map_err(|e| LibraryError::Corrupt(e.to_string()))
}

pub fn part_summaries(score: &Score) -> Vec<PartSummary> {
    score
        .parts
        .iter()
        .map(|p| {
            let pitches: Vec<i32> = p
                .measures
                .iter()
                .flat_map(|m| m.events.iter())
                .flat_map(|e| e.notes.iter())
                .map(|n| p.sounding_midi(&n.pitch))
                .collect();
            PartSummary {
                id: p.id.clone(),
                name: p.name.clone(),
                staves: p.staves,
                transpose: p.transpose.semitones(),
                voices: p.voices(),
                range: pitches.iter().min().zip(pitches.iter().max()).map(|(a, b)| (*a, *b)),
            }
        })
        .collect()
}

pub struct MusicLibrary {
    root: PathBuf,
}

impl MusicLibrary {
    pub fn open(root: impl Into<PathBuf>) -> Result<Self, LibraryError> {
        let root = root.into();
        fs::create_dir_all(root.join("works"))?;
        Ok(Self { root })
    }

    pub fn root(&self) -> &Path {
        &self.root
    }

    fn work_dir(&self, id: &str) -> Result<PathBuf, LibraryError> {
        if !valid_id(id) {
            return Err(LibraryError::Invalid(format!("bad work id {id:?}")));
        }
        Ok(self.root.join("works").join(id))
    }

    /// Works, most recently modified first, optionally filtered by a search
    /// over title, composer, arranger, tags, notes and part names.
    pub fn list(&self, query: Option<&str>) -> Result<Vec<WorkSummary>, LibraryError> {
        let mut out = Vec::new();
        let dir = self.root.join("works");
        for entry in fs::read_dir(&dir)? {
            let entry = entry?;
            let path = entry.path().join("work.json");
            if !path.is_file() {
                continue;
            }
            // A damaged work is skipped, not fatal for the whole library.
            let Ok(value) = read_json::<serde_json::Value>(&path) else { continue };
            let Ok(work) = migrate_work(value) else { continue };
            if query.is_none_or(|q| q.trim().is_empty() || work.matches(q.trim())) {
                out.push(work.summary());
            }
        }
        out.sort_by(|a, b| b.modified_ms.cmp(&a.modified_ms).then_with(|| a.title.cmp(&b.title)));
        Ok(out)
    }

    pub fn get(&self, id: &str) -> Result<Work, LibraryError> {
        let path = self.work_dir(id)?.join("work.json");
        if !path.is_file() {
            return Err(LibraryError::NotFound(id.into()));
        }
        migrate_work(read_json(&path)?)
    }

    fn save(&self, work: &Work) -> Result<(), LibraryError> {
        write_json(&self.work_dir(&work.id)?.join("work.json"), work)
    }

    /// Import a file from disk as a new work.
    pub fn import_path(&self, path: &Path) -> ImportReport {
        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("file").to_string();
        let fail = |msg: String| ImportReport {
            status: ImportStatus::Failed,
            file_name: name.clone(),
            work: None,
            warnings: Vec::new(),
            unsupported: Vec::new(),
            error: Some(msg),
        };
        let meta = match fs::metadata(path) {
            Ok(m) => m,
            Err(e) => return fail(format!("Could not read the file: {e}")),
        };
        let mut head = [0u8; 8];
        if let Ok(mut f) = fs::File::open(path) {
            use std::io::Read;
            let _ = f.read(&mut head);
        }
        let kind = AssetKind::of(&name, &head);
        let convertible = importers().iter().any(|i| i.accepts(kind));
        if convertible && meta.len() > MAX_SCORE_BYTES {
            return fail("The score file is too large (over 64 MB).".into());
        }
        if convertible {
            match fs::read(path) {
                Ok(bytes) => self.import_bytes(&name, &bytes),
                Err(e) => fail(format!("Could not read the file: {e}")),
            }
        } else {
            self.store_only(&name, kind, |dest| fs::copy(path, dest).map(|_| ()), meta.len())
        }
    }

    /// Import file contents as a new work (also used by tests and by hosts without paths).
    pub fn import_bytes(&self, name: &str, bytes: &[u8]) -> ImportReport {
        let kind = AssetKind::of(name, bytes);
        let fail = |msg: String| ImportReport {
            status: ImportStatus::Failed,
            file_name: name.to_string(),
            work: None,
            warnings: Vec::new(),
            unsupported: Vec::new(),
            error: Some(msg),
        };
        let list = importers();
        let Some(importer) = list.iter().find(|i| i.accepts(kind)) else {
            return self.store_only(name, kind, |dest| fs::write(dest, bytes), bytes.len() as u64);
        };
        let out = match importer.import(bytes) {
            Ok(o) => o,
            Err(e) => return fail(format!("{} could not be read: {e}", importer.name())),
        };
        match self.create_work(name, kind, |dest| fs::write(dest, bytes), bytes.len() as u64, Some((out, importer.authoritative())))
        {
            Ok((work, warnings, unsupported)) => ImportReport {
                status: ImportStatus::Imported,
                file_name: name.to_string(),
                work: Some(work.summary()),
                warnings,
                unsupported,
                error: None,
            },
            Err(e) => fail(format!("Could not save it in the library: {e}")),
        }
    }

    fn store_only(
        &self,
        name: &str,
        kind: AssetKind,
        write: impl FnOnce(&Path) -> std::io::Result<()>,
        bytes: u64,
    ) -> ImportReport {
        match self.create_work(name, kind, write, bytes, None) {
            Ok((work, _, _)) => ImportReport {
                status: ImportStatus::StoredOnly,
                file_name: name.to_string(),
                work: Some(work.summary()),
                warnings: store_only_message(kind)
                    .map(|m| ImportIssue { code: "storedOnly".into(), message: m.into(), measure: None, part: None })
                    .into_iter()
                    .collect(),
                unsupported: Vec::new(),
                error: None,
            },
            Err(e) => ImportReport {
                status: ImportStatus::Failed,
                file_name: name.to_string(),
                work: None,
                warnings: Vec::new(),
                unsupported: Vec::new(),
                error: Some(format!("Could not save it in the library: {e}")),
            },
        }
    }

    #[allow(clippy::type_complexity)]
    fn create_work(
        &self,
        name: &str,
        kind: AssetKind,
        write: impl FnOnce(&Path) -> std::io::Result<()>,
        bytes: u64,
        imported: Option<(ImportOutput, bool)>,
    ) -> Result<(Work, Vec<ImportIssue>, Vec<Unsupported>), LibraryError> {
        let id = loop {
            let id = new_id("w");
            if !self.work_dir(&id)?.exists() {
                break id;
            }
        };
        let dir = self.work_dir(&id)?;
        fs::create_dir_all(dir.join("assets"))?;
        let result = (|| {
            let now = now_ms();
            let asset_id = new_id("a");
            let file = format!("assets/{asset_id}-{}", safe_file_name(name));
            write(&dir.join(&file))?;
            let asset = Asset { id: asset_id.clone(), kind, file, original_name: name.to_string(), bytes, imported_ms: now };
            let stem = Path::new(name).file_stem().and_then(|s| s.to_str()).unwrap_or("Untitled").to_string();
            let mut work = Work {
                format_version: WORK_FORMAT_VERSION,
                id: id.clone(),
                title: stem,
                composer: None,
                arranger: None,
                tags: Vec::new(),
                notes: String::new(),
                created_ms: now,
                modified_ms: now,
                last_practiced_ms: None,
                session_count: 0,
                assets: vec![asset],
                arrangements: Vec::new(),
                practice: serde_json::Value::Null,
            };
            let mut warnings = Vec::new();
            let mut unsupported = Vec::new();
            if let Some((out, authoritative)) = imported {
                let score = out.score;
                if !score.metadata.title.is_empty() && score.metadata.title != "Untitled score" {
                    work.title = score.metadata.title.clone();
                }
                work.composer = score.metadata.composer.clone();
                work.arranger = score.metadata.arranger.clone();
                let arr = self.add_arrangement_files(&dir, &score, Some(asset_id), out.warnings.clone(), authoritative)?;
                warnings = out.warnings;
                unsupported = score.unsupported.clone();
                work.arrangements.push(arr);
            }
            self.save(&work)?;
            Ok::<_, LibraryError>((work, warnings, unsupported))
        })();
        if result.is_err() {
            let _ = fs::remove_dir_all(&dir);
        }
        result
    }

    fn add_arrangement_files(
        &self,
        dir: &Path,
        score: &Score,
        source_asset: Option<String>,
        warnings: Vec<ImportIssue>,
        authoritative: bool,
    ) -> Result<Arrangement, LibraryError> {
        fs::create_dir_all(dir.join("arrangements"))?;
        let arr_id = new_id("r");
        let score_file = format!("arrangements/{arr_id}.score.json");
        write_json(&dir.join(&score_file), score)?;
        let name = if score.parts.len() == 1 { score.parts[0].name.clone() } else { "Full score".to_string() };
        Ok(Arrangement {
            id: arr_id,
            name,
            origin: if authoritative { ArrangementOrigin::Imported } else { ArrangementOrigin::Generated },
            source_asset,
            score_file,
            created_ms: now_ms(),
            parts: part_summaries(score),
            measures: score.measures.len() as u32,
            unsupported: score.unsupported.clone(),
            warnings,
            verified: authoritative,
        })
    }

    /// Attach another file (a PDF of the same piece, a recording...) to an existing work.
    /// A convertible file also adds an arrangement.
    pub fn add_asset(&self, work_id: &str, path: &Path) -> Result<ImportReport, LibraryError> {
        let mut work = self.get(work_id)?;
        let dir = self.work_dir(work_id)?;
        let name = path.file_name().and_then(|n| n.to_str()).unwrap_or("file").to_string();
        let bytes = fs::read(path)?;
        let kind = AssetKind::of(&name, &bytes);
        let asset_id = new_id("a");
        let file = format!("assets/{asset_id}-{}", safe_file_name(&name));
        fs::create_dir_all(dir.join("assets"))?;
        fs::write(dir.join(&file), &bytes)?;
        work.assets.push(Asset {
            id: asset_id.clone(),
            kind,
            file,
            original_name: name.clone(),
            bytes: bytes.len() as u64,
            imported_ms: now_ms(),
        });
        let mut report = ImportReport {
            status: ImportStatus::StoredOnly,
            file_name: name,
            work: None,
            warnings: Vec::new(),
            unsupported: Vec::new(),
            error: None,
        };
        if let Some(importer) = importers().into_iter().find(|i| i.accepts(kind)) {
            match importer.import(&bytes) {
                Ok(out) => {
                    let arr = self.add_arrangement_files(&dir, &out.score, Some(asset_id), out.warnings.clone(), importer.authoritative())?;
                    report.status = ImportStatus::Imported;
                    report.warnings = out.warnings;
                    report.unsupported = out.score.unsupported.clone();
                    work.arrangements.push(arr);
                }
                Err(e) => {
                    report.warnings.push(ImportIssue {
                        code: "notConverted".into(),
                        message: format!("Kept the file, but {} could not read it: {e}", importer.name()),
                        measure: None,
                        part: None,
                    });
                }
            }
        } else if let Some(m) = store_only_message(kind) {
            report.warnings.push(ImportIssue { code: "storedOnly".into(), message: m.into(), measure: None, part: None });
        }
        work.modified_ms = now_ms();
        self.save(&work)?;
        report.work = Some(work.summary());
        Ok(report)
    }

    pub fn update(&self, id: &str, patch: WorkPatch) -> Result<Work, LibraryError> {
        let mut work = self.get(id)?;
        let opt = |v: String| {
            let t = v.trim().to_string();
            (!t.is_empty()).then_some(t)
        };
        if let Some(t) = patch.title {
            let t = t.trim().to_string();
            if t.is_empty() {
                return Err(LibraryError::Invalid("the title cannot be empty".into()));
            }
            work.title = t;
        }
        if let Some(c) = patch.composer {
            work.composer = opt(c);
        }
        if let Some(a) = patch.arranger {
            work.arranger = opt(a);
        }
        if let Some(tags) = patch.tags {
            let mut t: Vec<String> = tags.into_iter().map(|t| t.trim().to_string()).filter(|t| !t.is_empty()).collect();
            t.dedup();
            work.tags = t;
        }
        if let Some(n) = patch.notes {
            work.notes = n;
        }
        if let Some(p) = patch.practice {
            work.practice = p;
        } else {
            work.modified_ms = now_ms();
        }
        self.save(&work)?;
        Ok(work)
    }

    /// Remove a work from the library. Its folder moves to `trash/`, so nothing is destroyed.
    pub fn remove(&self, id: &str) -> Result<(), LibraryError> {
        let dir = self.work_dir(id)?;
        if !dir.join("work.json").is_file() {
            return Err(LibraryError::NotFound(id.into()));
        }
        let trash = self.root.join("trash");
        fs::create_dir_all(&trash)?;
        fs::rename(&dir, trash.join(format!("{id}-{}", now_ms())))?;
        Ok(())
    }

    pub fn load_score(&self, work_id: &str, arrangement_id: &str) -> Result<Score, LibraryError> {
        let work = self.get(work_id)?;
        let arr = work
            .arrangements
            .iter()
            .find(|a| a.id == arrangement_id)
            .ok_or_else(|| LibraryError::NotFound(format!("{work_id}/{arrangement_id}")))?;
        migrate_score(read_json(&self.work_dir(work_id)?.join(&arr.score_file))?)
    }

    /// Absolute path of an asset (to open the original PDF, play the recording...).
    pub fn asset_path(&self, work_id: &str, asset_id: &str) -> Result<PathBuf, LibraryError> {
        let work = self.get(work_id)?;
        let a = work.assets.iter().find(|a| a.id == asset_id).ok_or_else(|| LibraryError::NotFound(asset_id.into()))?;
        Ok(self.work_dir(work_id)?.join(&a.file))
    }

    pub fn save_session(&self, work_id: &str, record: &SessionRecord) -> Result<(), LibraryError> {
        if !valid_id(&record.id) {
            return Err(LibraryError::Invalid("bad session id".into()));
        }
        let mut work = self.get(work_id)?;
        let dir = self.work_dir(work_id)?.join("sessions");
        fs::create_dir_all(&dir)?;
        write_json(&dir.join(format!("{}.json", record.id)), record)?;
        work.session_count += 1;
        work.last_practiced_ms = Some(record.ended_ms);
        self.save(&work)
    }

    /// Practice history of a work, newest first. Damaged session files are skipped.
    pub fn sessions(&self, work_id: &str) -> Result<Vec<SessionSummary>, LibraryError> {
        let dir = self.work_dir(work_id)?.join("sessions");
        let mut out = Vec::new();
        if !dir.is_dir() {
            return Ok(out);
        }
        for entry in fs::read_dir(dir)? {
            let path = entry?.path();
            if path.extension().and_then(|e| e.to_str()) != Some("json") {
                continue;
            }
            if let Ok(r) = read_json::<SessionRecord>(&path) {
                out.push(r.summary());
            }
        }
        out.sort_by_key(|a| std::cmp::Reverse(a.started_ms));
        Ok(out)
    }

    pub fn session(&self, work_id: &str, session_id: &str) -> Result<SessionRecord, LibraryError> {
        if !valid_id(session_id) {
            return Err(LibraryError::Invalid("bad session id".into()));
        }
        let path = self.work_dir(work_id)?.join("sessions").join(format!("{session_id}.json"));
        if !path.is_file() {
            return Err(LibraryError::NotFound(session_id.into()));
        }
        read_json(&path)
    }

    pub fn delete_session(&self, work_id: &str, session_id: &str) -> Result<(), LibraryError> {
        if !valid_id(session_id) {
            return Err(LibraryError::Invalid("bad session id".into()));
        }
        let path = self.work_dir(work_id)?.join("sessions").join(format!("{session_id}.json"));
        fs::remove_file(path)?;
        let mut work = self.get(work_id)?;
        work.session_count = work.session_count.saturating_sub(1);
        self.save(&work)
    }
}

// ---- Bundled scores ---------------------------------------------------------------------

/// The preinstalled score catalog (`music/preinstalled/catalog.json`, bundled as
/// `resources/scores/catalog.json`). Only the fields the library needs.
#[derive(Debug, Deserialize)]
struct SeedCatalog {
    #[serde(default)]
    entries: Vec<SeedEntry>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SeedEntry {
    id: String,
    title: Option<String>,
    composer: Option<String>,
    #[serde(default)]
    genres: Vec<String>,
    #[serde(default)]
    tags: Vec<String>,
    file: String,
    rights: Option<String>,
}

/// Which catalog entries were already added (`seeded.json` in the library root), so a
/// bundled score the user deleted is not added again.
#[derive(Debug, Default, Serialize, Deserialize)]
struct SeedMarker {
    #[serde(default)]
    seeded: Vec<String>,
}

/// Result of [`MusicLibrary::seed_from_catalog`].
#[derive(Debug, Default, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SeedReport {
    /// Titles added this time.
    pub added: Vec<String>,
    /// Entries already added before (or deleted by the user since).
    pub already: usize,
    /// `(catalog id, reason)` for entries that could not be added; retried next time.
    pub failed: Vec<(String, String)>,
}

impl MusicLibrary {
    /// Add the bundled scores to the library, once each: the user sees them in the Library
    /// without importing anything. Entries are tagged `preinstalled` plus their catalog tags
    /// and genres; the rights note goes into the work's notes. Idempotent.
    pub fn seed_from_catalog(&self, catalog_path: &Path) -> Result<SeedReport, LibraryError> {
        let mut report = SeedReport::default();
        if !catalog_path.is_file() {
            return Ok(report);
        }
        let catalog: SeedCatalog = read_json(catalog_path)?;
        let base = catalog_path.parent().unwrap_or_else(|| Path::new("."));
        let marker_path = self.root.join("seeded.json");
        let mut marker: SeedMarker = if marker_path.is_file() { read_json(&marker_path).unwrap_or_default() } else { SeedMarker::default() };
        for entry in &catalog.entries {
            if marker.seeded.iter().any(|id| id == &entry.id) {
                report.already += 1;
                continue;
            }
            // The catalog names files relative to music/preinstalled ("scores/x.mxl"); the app
            // bundle flattens them next to catalog.json. Accept both layouts.
            let nested = base.join(&entry.file);
            let file = if nested.is_file() {
                nested
            } else {
                Path::new(&entry.file).file_name().map(|n| base.join(n)).filter(|p| p.is_file()).unwrap_or(nested)
            };
            let imported = self.import_path(&file);
            let Some(summary) = imported.work.filter(|_| imported.status != ImportStatus::Failed) else {
                report.failed.push((entry.id.clone(), imported.error.unwrap_or_else(|| "not imported".into())));
                continue;
            };
            let mut tags: Vec<String> = summary.tags.clone();
            for t in std::iter::once("preinstalled".to_string()).chain(entry.tags.iter().cloned()).chain(entry.genres.iter().map(|g| g.to_lowercase())) {
                if !tags.iter().any(|x| x.eq_ignore_ascii_case(&t)) {
                    tags.push(t);
                }
            }
            let patch = WorkPatch {
                title: entry.title.clone().filter(|t| !t.trim().is_empty()),
                composer: if summary.composer.is_none() { entry.composer.clone() } else { None },
                arranger: None,
                tags: Some(tags),
                notes: entry.rights.as_ref().map(|r| format!("Bundled with VoiceLoop. Rights: {r}")),
                practice: None,
            };
            let _ = self.update(&summary.id, patch);
            report.added.push(entry.title.clone().unwrap_or(summary.title));
            marker.seeded.push(entry.id.clone());
        }
        if !report.added.is_empty() {
            write_json(&marker_path, &marker)?;
        }
        Ok(report)
    }
}
