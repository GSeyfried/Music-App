//! Tauri shell: exposes engine commands to the frontend and forwards engine
//! events as a single `engine://event` stream. No audio processing happens
//! here, and no raw samples cross the bridge: only ~30 Hz level readings and
//! looper state, status changes, notices, and errors.

use tauri::{Emitter, Manager, RunEvent, State};
use voiceloop_engine::devices::DeviceList;
use voiceloop_engine::mic::InputNeeds;
use voiceloop_engine::midi_in::MidiPortInfo;
use voiceloop_engine::midi_out::{MidiOut, MidiOutPort, MidiOutStatus, OutSchedule};
use voiceloop_engine::model::AudioDevice;
use voiceloop_engine::platform::MicPermission;
use voiceloop_engine::preview::{PreviewRequest, PreviewStarted};
use voiceloop_engine::{
    AnalysisConfig, AudioConfig, AudioSettings, Engine, EngineError, EngineStatus, EngineWarning, InputRoute,
    LooperCommand, MonitorConfig, OutputRoute,
};

pub const ENGINE_EVENT: &str = "engine://event";

#[tauri::command]
fn list_input_devices(engine: State<'_, Engine>) -> Result<Vec<AudioDevice>, EngineError> {
    engine.list_input_devices()
}

#[tauri::command]
fn start_input(engine: State<'_, Engine>, device_id: Option<String>) -> Result<EngineStatus, EngineError> {
    engine.start_input(device_id)
}

#[tauri::command]
fn stop_input(engine: State<'_, Engine>) -> Result<EngineStatus, EngineError> {
    engine.stop_input()
}

/// All looper/transport actions go through one command carrying a tagged enum,
/// e.g. `{ "type": "record", "track": 0 }`. Results arrive as `looper` events.
#[tauri::command]
fn looper_command(engine: State<'_, Engine>, command: LooperCommand) -> Result<(), EngineError> {
    engine.looper(command)
}

/// Looper limits; omitted fields keep their current value. A higher
/// `maxTracks` adds tracks immediately while audio runs; other fields apply
/// at the next audio start. Returns the resulting config.
#[tauri::command]
fn set_looper_config(
    engine: State<'_, Engine>,
    config: serde_json::Value,
) -> Result<voiceloop_engine::LooperConfig, EngineError> {
    engine.patch_looper_config(config)
}

/// Pitch / note / onset analysis settings; any omitted field keeps its default.
/// Results arrive as `pitch`, `note`, and `onset` events.
#[tauri::command]
fn set_analysis_config(engine: State<'_, Engine>, config: AnalysisConfig) -> Result<(), EngineError> {
    engine.set_analysis_config(config)
}

#[tauri::command]
fn engine_status(engine: State<'_, Engine>) -> Result<EngineStatus, EngineError> {
    engine.status()
}

// --- Hardware I/O (docs/projects/hardware-io/INTERFACE.md) ---

/// Every input and output device with supported configurations. Also a re-scan.
#[tauri::command]
fn list_audio_devices(engine: State<'_, Engine>) -> Result<DeviceList, EngineError> {
    engine.list_audio_devices()
}

/// Start (or restart) audio with explicit devices, rate, buffer, routes, monitoring.
#[tauri::command]
fn start_audio(engine: State<'_, Engine>, config: AudioConfig) -> Result<EngineStatus, EngineError> {
    engine.start_audio(config)
}

#[tauri::command]
fn set_input_route(engine: State<'_, Engine>, route: InputRoute) -> Result<EngineStatus, EngineError> {
    engine.set_input_route(route)
}

#[tauri::command]
fn set_output_route(engine: State<'_, Engine>, route: OutputRoute) -> Result<EngineStatus, EngineError> {
    engine.set_output_route(route)
}

#[tauri::command]
fn set_monitor(engine: State<'_, Engine>, monitor: MonitorConfig) -> Result<EngineStatus, EngineError> {
    engine.set_monitor(monitor)
}

#[tauri::command]
fn list_midi_inputs(engine: State<'_, Engine>) -> Result<Vec<MidiPortInfo>, EngineError> {
    engine.list_midi_inputs()
}

#[tauri::command]
fn open_midi_input(engine: State<'_, Engine>, port_id: String) -> Result<MidiPortInfo, EngineError> {
    engine.open_midi_input(port_id)
}

#[tauri::command]
fn close_midi_input(engine: State<'_, Engine>, port_id: String) -> Result<(), EngineError> {
    engine.close_midi_input(port_id)
}

// --- MIDI output (play songs on an external keyboard's own sounds) ---

#[tauri::command]
fn midi_out_list(out: State<'_, MidiOut>) -> Result<Vec<MidiOutPort>, EngineError> {
    out.list()
}

#[tauri::command]
fn midi_out_open(out: State<'_, MidiOut>, port_id: String) -> Result<MidiOutPort, EngineError> {
    out.open(port_id)
}

#[tauri::command]
fn midi_out_close(out: State<'_, MidiOut>) -> Result<(), EngineError> {
    out.close()
}

/// Notes relative to now; `keep` lets held notes finish (see midi_out.rs).
#[tauri::command]
fn midi_out_schedule(out: State<'_, MidiOut>, schedule: OutSchedule) -> Result<(), EngineError> {
    out.schedule(schedule)
}

/// Release every note and the pedal, clear the schedule.
#[tauri::command]
fn midi_out_stop(out: State<'_, MidiOut>) -> Result<(), EngineError> {
    out.stop()
}

#[tauri::command]
fn midi_out_test_note(out: State<'_, MidiOut>, midi: Option<u8>, velocity: Option<u8>, channel: Option<u8>) -> Result<(), EngineError> {
    out.test_note(midi, velocity, channel)
}

#[tauri::command]
fn midi_out_status(out: State<'_, MidiOut>) -> Result<MidiOutStatus, EngineError> {
    out.status()
}

#[tauri::command]
fn get_audio_settings(engine: State<'_, Engine>) -> Result<AudioSettings, EngineError> {
    engine.audio_settings()
}

#[tauri::command]
fn save_audio_settings(engine: State<'_, Engine>) -> Result<(), EngineError> {
    engine.save_audio_settings()
}

/// Loopback latency calibration; the result arrives as a `calibration` event.
#[tauri::command]
fn start_latency_calibration(engine: State<'_, Engine>, apply: bool) -> Result<(), EngineError> {
    engine.start_latency_calibration(apply)
}

/// Microphone permission (iOS shows the prompt). Returns the current state;
/// the answer arrives as an `audioSession` event of kind `micPermission`.
#[tauri::command]
fn request_mic_permission(engine: State<'_, Engine>) -> Result<MicPermission, EngineError> {
    engine.request_mic_permission()
}

/// Warnings raised while loading settings at startup (emitted before the webview listened).
#[tauri::command]
fn startup_warnings(engine: State<'_, Engine>) -> Result<Vec<EngineWarning>, EngineError> {
    engine.startup_warnings()
}

// --- Preview instrument (reference/scale playback on the engine's output) ---

/// Play notes on the output device; fails when audio output is not running.
#[tauri::command]
fn preview_play(engine: State<'_, Engine>, request: PreviewRequest) -> Result<PreviewStarted, EngineError> {
    engine.preview_play(request)
}

#[tauri::command]
fn preview_stop(engine: State<'_, Engine>) -> Result<(), EngineError> {
    engine.preview_stop()
}

/// What the UI needs the microphone for (replaces the previous set) and the
/// release hold. The mic opens only while a reason exists ("mic only when needed").
#[tauri::command]
fn set_input_needs(engine: State<'_, Engine>, needs: InputNeeds) -> Result<EngineStatus, EngineError> {
    engine.set_input_needs(needs)
}

// --- Projects and file interchange (docs/projects/persistence/INTERFACE.md) ---

/// New / save / open / export / import / recovery settings. Returns at once;
/// progress and results arrive as `project` events.
#[tauri::command]
fn project_command(
    engine: State<'_, Engine>,
    request: voiceloop_engine::ProjectRequest,
) -> Result<voiceloop_engine::ProjectReply, EngineError> {
    engine.project(request)
}

/// The crash-recovery session in `dir`, if any.
#[tauri::command]
fn find_recovery(dir: String) -> Result<Option<voiceloop_engine::project::RecoveryInfo>, EngineError> {
    voiceloop_engine::project::find_recovery(std::path::Path::new(&dir))
}

#[tauri::command]
fn discard_recovery(dir: String) -> Result<(), EngineError> {
    voiceloop_engine::project::discard_recovery(std::path::Path::new(&dir))
}

// ---- Bug/note reports (docs/projects/product-backlog/README.md) ------------------

/// Append one report from the Report box. Built from a checkout of this repo,
/// it lands in the repo's git-ignored `feedback/reports.jsonl` (read with
/// `npm run reports`); otherwise in the app data folder. Returns the file path.
#[tauri::command]
fn feedback_save(app: tauri::AppHandle, report: serde_json::Value) -> Result<String, EngineError> {
    let repo = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).parent();
    let app_data = app.path().app_data_dir().map_err(|e| EngineError::Io(e.to_string()))?;
    let dir = voiceloop_engine::feedback::reports_dir(repo, &app_data);
    voiceloop_engine::feedback::append_report(&dir, &report).map(|p| p.display().to_string())
}

// ---- Practice Lab (docs/projects/practice-lab/INTERFACE.md) ----------------------

use voiceloop_engine::practice::{
    AttemptRecord, CaptureOptions, PracticeConfig, PracticeLibrary, PracticeScoring, PracticeStatus, ReferenceDetail,
    ReferenceSummary,
};

/// Record a reference. Ends with `practice_stop` (or by itself); the result
/// arrives as a `practiceTake` event of kind `reference`.
#[tauri::command]
fn practice_start_reference(
    engine: State<'_, Engine>,
    options: Option<CaptureOptions>,
) -> Result<PracticeStatus, EngineError> {
    engine.practice_start_reference(options.unwrap_or_default())
}

/// Record an attempt against a reference; the scored result arrives as a
/// `practiceTake` event of kind `attempt`.
#[tauri::command]
fn practice_start_attempt(
    engine: State<'_, Engine>,
    reference_id: String,
    options: Option<CaptureOptions>,
) -> Result<PracticeStatus, EngineError> {
    engine.practice_start_attempt(reference_id, options.unwrap_or_default())
}

#[tauri::command]
fn practice_stop(engine: State<'_, Engine>) -> Result<PracticeStatus, EngineError> {
    engine.practice_stop()
}

#[tauri::command]
fn practice_cancel(engine: State<'_, Engine>) -> Result<PracticeStatus, EngineError> {
    engine.practice_cancel()
}

#[tauri::command]
fn practice_status(engine: State<'_, Engine>) -> Result<PracticeStatus, EngineError> {
    engine.practice_status()
}

#[tauri::command]
fn practice_list_references(engine: State<'_, Engine>) -> Result<Vec<ReferenceSummary>, EngineError> {
    engine.practice_list_references()
}

#[tauri::command]
fn practice_get_reference(engine: State<'_, Engine>, reference_id: String) -> Result<ReferenceDetail, EngineError> {
    engine.practice_get_reference(reference_id)
}

#[tauri::command]
fn practice_rename_reference(engine: State<'_, Engine>, reference_id: String, name: String) -> Result<(), EngineError> {
    engine.practice_rename_reference(reference_id, name)
}

#[tauri::command]
fn practice_delete_reference(engine: State<'_, Engine>, reference_id: String) -> Result<(), EngineError> {
    engine.practice_delete_reference(reference_id)
}

#[tauri::command]
fn practice_get_attempt(
    engine: State<'_, Engine>,
    reference_id: String,
    attempt_id: String,
) -> Result<AttemptRecord, EngineError> {
    engine.practice_get_attempt(reference_id, attempt_id)
}

#[tauri::command]
fn practice_delete_attempt(
    engine: State<'_, Engine>,
    reference_id: String,
    attempt_id: String,
) -> Result<(), EngineError> {
    engine.practice_delete_attempt(reference_id, attempt_id)
}

/// Score a stored attempt again; `scoring` omitted = the current configuration.
#[tauri::command]
fn practice_rescore_attempt(
    engine: State<'_, Engine>,
    reference_id: String,
    attempt_id: String,
    scoring: Option<PracticeScoring>,
) -> Result<AttemptRecord, EngineError> {
    engine.practice_rescore_attempt(reference_id, attempt_id, scoring)
}

#[tauri::command]
fn practice_get_config(engine: State<'_, Engine>) -> Result<PracticeConfig, EngineError> {
    engine.practice_get_config()
}

#[tauri::command]
fn practice_set_config(engine: State<'_, Engine>, config: PracticeConfig) -> Result<PracticeConfig, EngineError> {
    engine.practice_set_config(config)
}

#[tauri::command]
fn practice_export_library(engine: State<'_, Engine>) -> Result<PracticeLibrary, EngineError> {
    engine.practice_export_library()
}

/// Write every reference and attempt (with takes), the Practice config and
/// `extra` (UI settings) to a JSON file at `path` (chosen with a save dialog).
#[tauri::command]
fn practice_export_file(
    engine: State<'_, Engine>,
    path: String,
    extra: serde_json::Value,
) -> Result<voiceloop_engine::practice::api::PracticeExportSummary, EngineError> {
    engine.practice_export_file(std::path::Path::new(&path), extra)
}

/// Load a file written by `practice_export_file` (or a bare library JSON).
#[tauri::command]
fn practice_import_file(
    engine: State<'_, Engine>,
    path: String,
    replace: bool,
) -> Result<voiceloop_engine::practice::api::PracticeExportSummary, EngineError> {
    engine.practice_import_file(std::path::Path::new(&path), replace)
}

#[tauri::command]
fn practice_import_library(
    engine: State<'_, Engine>,
    library: PracticeLibrary,
    replace: bool,
) -> Result<(), EngineError> {
    engine.practice_import_library(library, replace)
}

// ---- PRODUCE arrangement (docs/projects/produce/README.md, "Contract") -----------

use voiceloop_engine::arrangement::ArrangementDoc;
use voiceloop_engine::arrangement::{
    ArrangementReply, ArrangementRequest, ArrangementView, Bounced, FrameRange, SentToLooper,
};

/// Run an arrangement request off the main thread (capture, send and bounce
/// wait for their operation to finish).
async fn arrangement(engine: &Engine, request: ArrangementRequest) -> Result<ArrangementReply, EngineError> {
    let engine = engine.clone();
    tauri::async_runtime::spawn_blocking(move || engine.arrangement(request))
        .await
        .map_err(|_| EngineError::EngineStopped)?
}

fn unexpected() -> EngineError {
    EngineError::Invalid("unexpected arrangement reply".into())
}

async fn arrangement_view(engine: &Engine, request: ArrangementRequest) -> Result<ArrangementView, EngineError> {
    match arrangement(engine, request).await? {
        ArrangementReply::View(v) => Ok(v),
        _ => Err(unexpected()),
    }
}

#[tauri::command]
async fn arrangement_get(engine: State<'_, Engine>) -> Result<ArrangementView, EngineError> {
    arrangement_view(&engine, ArrangementRequest::Get).await
}

/// Replace the arrangement (validated; marks the project unsaved).
#[tauri::command]
async fn arrangement_set(
    engine: State<'_, Engine>,
    arrangement: ArrangementDoc,
) -> Result<ArrangementView, EngineError> {
    arrangement_view(&engine, ArrangementRequest::Set { arrangement }).await
}

#[tauri::command]
async fn arrangement_study(
    engine: State<'_, Engine>,
    request: PreviewRequest,
    seconds: f64,
) -> Result<ArrangementView, EngineError> {
    arrangement_view(&engine, ArrangementRequest::Study { request, seconds }).await
}

/// Render looper tracks to assets and append a lane per track (or per layer).
#[tauri::command]
async fn arrangement_capture_from_looper(
    engine: State<'_, Engine>,
    tracks: Vec<u32>,
    per_layer: bool,
    repeats: u32,
    start_frame: u64,
) -> Result<ArrangementView, EngineError> {
    arrangement_view(&engine, ArrangementRequest::CaptureFromLooper { tracks, per_layer, repeats, start_frame }).await
}

/// Load a rendered region into a looper track (a new one when `looperTrack` is null).
#[tauri::command]
async fn arrangement_send_to_looper(
    engine: State<'_, Engine>,
    region_id: String,
    looper_track: Option<u32>,
) -> Result<SentToLooper, EngineError> {
    match arrangement(&engine, ArrangementRequest::SendToLooper { region_id, looper_track }).await? {
        ArrangementReply::Sent(s) => Ok(s),
        _ => Err(unexpected()),
    }
}

/// Play the arrangement from `fromFrame` (stops the looper transport).
#[tauri::command]
async fn arrangement_play(engine: State<'_, Engine>, from_frame: u64) -> Result<(), EngineError> {
    arrangement(&engine, ArrangementRequest::Play { from_frame }).await.map(|_| ())
}

#[tauri::command]
async fn arrangement_stop(engine: State<'_, Engine>) -> Result<(), EngineError> {
    arrangement(&engine, ArrangementRequest::Stop).await.map(|_| ())
}

/// Offline render of the arrangement (or `range`) to a mono 24-bit WAV at `path`.
#[tauri::command]
async fn arrangement_bounce(
    engine: State<'_, Engine>,
    path: String,
    range: Option<FrameRange>,
) -> Result<Bounced, EngineError> {
    match arrangement(&engine, ArrangementRequest::Bounce { path, range }).await? {
        ArrangementReply::Bounced(b) => Ok(b),
        _ => Err(unexpected()),
    }
}

// --- Background noise reduction (docs/projects/effects/README.md "Noise reduction") ---

use voiceloop_engine::noise::{
    LayerNoiseSettings, NoiseConfig, NoiseLayersView, NoiseProfileInfo, NoiseReply, NoiseRequest,
};

fn noise(engine: &Engine, request: NoiseRequest) -> Result<NoiseReply, EngineError> {
    engine.noise(request)
}

/// Record the room for `seconds` (default `noise.learnSeconds`) with the click
/// muted; progress arrives as `noiseLearn` events, the profile as `noiseProfile`.
#[tauri::command]
fn noise_learn(engine: State<'_, Engine>, seconds: Option<f32>) -> Result<(), EngineError> {
    noise(&engine, NoiseRequest::Learn { seconds }).map(|_| ())
}

#[tauri::command]
fn noise_cancel_learn(engine: State<'_, Engine>) -> Result<(), EngineError> {
    noise(&engine, NoiseRequest::CancelLearn).map(|_| ())
}

#[tauri::command]
fn noise_profiles(engine: State<'_, Engine>) -> Result<Vec<NoiseProfileInfo>, EngineError> {
    match noise(&engine, NoiseRequest::Profiles)? {
        NoiseReply::Profiles(p) => Ok(p),
        _ => Err(EngineError::Backend("unexpected reply".into())),
    }
}

#[tauri::command]
fn noise_delete_profile(engine: State<'_, Engine>, id: String) -> Result<(), EngineError> {
    noise(&engine, NoiseRequest::DeleteProfile { id }).map(|_| ())
}

#[tauri::command]
fn noise_rename_profile(engine: State<'_, Engine>, id: String, name: String) -> Result<(), EngineError> {
    noise(&engine, NoiseRequest::RenameProfile { id, name }).map(|_| ())
}

/// `settings: null` turns it off and restores the raw layer. Rendering runs in
/// the background; status arrives as `noiseLayers` events.
#[tauri::command]
fn set_layer_noise_reduction(
    engine: State<'_, Engine>,
    track: u8,
    layer: u8,
    settings: Option<LayerNoiseSettings>,
) -> Result<(), EngineError> {
    noise(&engine, NoiseRequest::SetLayer { track, layer, settings }).map(|_| ())
}

#[tauri::command]
fn set_noise_config(engine: State<'_, Engine>, config: NoiseConfig) -> Result<(), EngineError> {
    noise(&engine, NoiseRequest::SetConfig { config }).map(|_| ())
}

#[tauri::command]
fn noise_layers(engine: State<'_, Engine>) -> Result<NoiseLayersView, EngineError> {
    match noise(&engine, NoiseRequest::Layers)? {
        NoiseReply::Layers(v) => Ok(v),
        _ => Err(EngineError::Backend("unexpected reply".into())),
    }
}

/// Menu actions forwarded to the frontend as `app://menu` with the item id.
pub const MENU_EVENT: &str = "app://menu";

// --- Music library and score following (docs/projects/score-library/INTERFACE.md) ---

use std::sync::Mutex;
use voiceloop_engine::score_follow::{ListenSource, ScoreRequest, ScoreResponse, ScoreStart, ScoreStatus};
use voiceloop_engine::voiceloop_score::library::{self as lib, LibraryError, MusicLibrary};
use voiceloop_engine::voiceloop_score::perf::MicTrackerConfig;
use voiceloop_engine::voiceloop_score::session::{SessionRecord, SessionSpec, SessionSummary};
use voiceloop_engine::voiceloop_score::{ImportReport, Score, Work, WorkPatch, WorkSummary};

/// The app-wide music library (`<app data>/library`). `None` until setup opens it.
struct Library(Mutex<Option<MusicLibrary>>);

fn lib_err(e: LibraryError) -> EngineError {
    match e {
        LibraryError::Io(e) => EngineError::Io(e.to_string()),
        LibraryError::NotFound(m) => EngineError::Invalid(format!("not found: {m}")),
        other => EngineError::Invalid(other.to_string()),
    }
}

fn with_library<T>(state: &State<'_, Library>, f: impl FnOnce(&MusicLibrary) -> Result<T, LibraryError>) -> Result<T, EngineError> {
    let guard = state.0.lock().map_err(|_| EngineError::Backend("library lock poisoned".into()))?;
    let library = guard.as_ref().ok_or_else(|| EngineError::Io("the music library folder could not be opened".into()))?;
    f(library).map_err(lib_err)
}

#[tauri::command]
fn library_list(library: State<'_, Library>, query: Option<String>) -> Result<Vec<WorkSummary>, EngineError> {
    with_library(&library, |l| l.list(query.as_deref()))
}

/// Add the bundled (preinstalled) scores to the library once each, so they show up
/// without an import step. Cheap after the first run (a marker file lists what's done).
#[tauri::command]
async fn library_seed_preinstalled(app: tauri::AppHandle, library: State<'_, Library>) -> Result<voiceloop_engine::voiceloop_score::SeedReport, EngineError> {
    let Ok(dir) = app.path().resource_dir() else { return Ok(Default::default()) };
    let catalog = dir.join("resources").join("scores").join("catalog.json");
    with_library(&library, |l| l.seed_from_catalog(&catalog))
}

#[tauri::command]
fn library_get(library: State<'_, Library>, work_id: String) -> Result<Work, EngineError> {
    with_library(&library, |l| l.get(&work_id))
}

/// Import files picked in a native dialog. One report per file, in order.
#[tauri::command]
async fn library_import(library: State<'_, Library>, paths: Vec<String>) -> Result<Vec<ImportReport>, EngineError> {
    with_library(&library, |l| Ok(paths.iter().map(|p| l.import_path(std::path::Path::new(p))).collect()))
}

#[tauri::command]
fn library_add_asset(library: State<'_, Library>, work_id: String, path: String) -> Result<ImportReport, EngineError> {
    with_library(&library, |l| l.add_asset(&work_id, std::path::Path::new(&path)))
}

#[tauri::command]
fn library_update(library: State<'_, Library>, work_id: String, patch: WorkPatch) -> Result<Work, EngineError> {
    with_library(&library, |l| l.update(&work_id, patch))
}

/// Moves the work to the library's trash folder.
#[tauri::command]
fn library_remove(library: State<'_, Library>, work_id: String) -> Result<(), EngineError> {
    with_library(&library, |l| l.remove(&work_id))
}

#[tauri::command]
fn library_score(library: State<'_, Library>, work_id: String, arrangement_id: String) -> Result<Score, EngineError> {
    with_library(&library, |l| l.load_score(&work_id, &arrangement_id))
}

/// The expected event sequence for a part selection and optional measure range
/// (repeats expanded). Maps follower marks and session outcomes onto the score.
#[tauri::command]
fn score_expected(
    library: State<'_, Library>,
    work_id: String,
    arrangement_id: String,
    selection: voiceloop_engine::voiceloop_score::PartSelection,
    range: Option<(u32, u32)>,
) -> Result<voiceloop_engine::voiceloop_score::ExpectedSequence, EngineError> {
    use voiceloop_engine::voiceloop_score::timeline::{expected_sequence, occurrences_in_range, performance_order};
    let score = with_library(&library, |l| l.load_score(&work_id, &arrangement_id))?;
    let all = performance_order(&score.measures);
    let occ = match range {
        Some((a, b)) => occurrences_in_range(&all, a, b),
        None => all,
    };
    Ok(expected_sequence(&score, &selection, &occ))
}

#[tauri::command]
fn library_sessions(library: State<'_, Library>, work_id: String) -> Result<Vec<SessionSummary>, EngineError> {
    with_library(&library, |l| l.sessions(&work_id))
}

#[tauri::command]
fn library_session(library: State<'_, Library>, work_id: String, session_id: String) -> Result<SessionRecord, EngineError> {
    with_library(&library, |l| l.session(&work_id, &session_id))
}

#[tauri::command]
fn library_delete_session(library: State<'_, Library>, work_id: String, session_id: String) -> Result<(), EngineError> {
    with_library(&library, |l| l.delete_session(&work_id, &session_id))
}

fn score_status_of(r: ScoreResponse) -> Result<ScoreStatus, EngineError> {
    match r {
        ScoreResponse::Status(s) => Ok(s),
        ScoreResponse::Finished(_) => Err(EngineError::Backend("unexpected score response".into())),
    }
}

/// Start following: the score is loaded from the library here, so it never crosses the bridge.
#[tauri::command]
fn score_start(
    engine: State<'_, Engine>,
    library: State<'_, Library>,
    spec: SessionSpec,
    listen: ListenSource,
    mic: Option<MicTrackerConfig>,
) -> Result<ScoreStatus, EngineError> {
    let score = with_library(&library, |l| l.load_score(&spec.work_id, &spec.arrangement_id))?;
    let start = ScoreStart { score, spec, listen, mic: mic.unwrap_or_default() };
    score_status_of(engine.score_request(ScoreRequest::Start(Box::new(start)))?)
}

/// End the session; with `save` (default) the evaluated record is stored in the work's history.
#[tauri::command]
fn score_stop(engine: State<'_, Engine>, library: State<'_, Library>, save: Option<bool>) -> Result<SessionRecord, EngineError> {
    let ScoreResponse::Finished(record) = engine.score_request(ScoreRequest::Stop { id: lib::new_id("s") })? else {
        return Err(EngineError::Backend("unexpected score response".into()));
    };
    if save.unwrap_or(true) && !record.performed.is_empty() {
        let work_id = record.spec.work_id.clone();
        with_library(&library, |l| l.save_session(&work_id, &record))?;
    }
    Ok(*record)
}

#[tauri::command]
fn score_cancel(engine: State<'_, Engine>) -> Result<ScoreStatus, EngineError> {
    score_status_of(engine.score_request(ScoreRequest::Cancel)?)
}

/// Continue from a written measure (`measure`) or an expected event (`event`).
#[tauri::command]
fn score_reposition(engine: State<'_, Engine>, measure: Option<u32>, event: Option<u32>) -> Result<ScoreStatus, EngineError> {
    let request = match (measure, event) {
        (Some(m), _) => ScoreRequest::RepositionMeasure(m),
        (None, Some(e)) => ScoreRequest::RepositionEvent(e),
        (None, None) => return Err(EngineError::Invalid("give a measure or an event".into())),
    };
    score_status_of(engine.score_request(request)?)
}

/// Arm or cancel one-note MIDI capture for Play along control-key learning.
#[tauri::command]
fn score_capture_next_midi(engine: State<'_, Engine>, enabled: bool) -> Result<ScoreStatus, EngineError> {
    score_status_of(engine.score_request(ScoreRequest::CaptureNextMidi(enabled))?)
}

#[tauri::command]
fn score_status(engine: State<'_, Engine>) -> Result<ScoreStatus, EngineError> {
    score_status_of(engine.score_request(ScoreRequest::Status)?)
}

const MENU_SETTINGS: &str = "settings";

/// The platform default menu plus "Settings…" (⌘,) in the app menu.
#[cfg(desktop)]
fn app_menu<R: tauri::Runtime>(handle: &tauri::AppHandle<R>) -> tauri::Result<tauri::menu::Menu<R>> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
    let menu = Menu::default(handle)?;
    let settings = MenuItem::with_id(handle, MENU_SETTINGS, "Settings…", true, Some("CmdOrCtrl+,"))?;
    if let Some(app_sub) = menu.items()?.first().and_then(|i| i.as_submenu().cloned()) {
        app_sub.insert_items(&[&PredefinedMenuItem::separator(handle)?, &settings], 1)?;
    }
    Ok(menu)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(desktop)]
    let builder = builder.menu(app_menu).on_menu_event(|app, event| {
        if event.id().as_ref() == MENU_SETTINGS {
            let _ = app.emit(MENU_EVENT, MENU_SETTINGS);
        }
    });
    let app = builder
        // Open/save pickers for projects and exports; paths are passed to `project_command`.
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // First CoreMIDI client on the main thread (run loop) so hot-plugged
            // keyboards appear without a restart (midi_in::prime_hotplug_notifications).
            voiceloop_engine::midi_in::prime_hotplug_notifications();
            let handle = app.handle().clone();
            let engine = Engine::start(Box::new(move |event| {
                // Runs on the engine control thread (never the audio callback).
                let _ = handle.emit(ENGINE_EVENT, event);
            }));
            // Hardware settings live in the app config dir; the engine only sees a path.
            // Applied now (MIDI ports reopen; the next start uses the saved devices).
            if let Ok(dir) = app.path().app_config_dir() {
                let _ = engine.use_settings_file(dir.join(voiceloop_engine::settings::SETTINGS_FILE_NAME));
            }
            // Bundled preview piano (resources/piano, Salamander Grand, CC-BY 3.0).
            // Without it previews fall back to the webview's synthesized piano.
            if let Ok(dir) = app.path().resource_dir() {
                let _ = engine.use_preview_samples(dir.join("resources").join("piano"));
            }
            app.manage(engine);
            app.manage(MidiOut::start());
            // Music library: app-wide, beside the other app data (not inside projects).
            let library = app.path().app_data_dir().ok().and_then(|d| MusicLibrary::open(d.join("library")).ok());
            app.manage(Library(Mutex::new(library)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            list_input_devices,
            start_input,
            stop_input,
            engine_status,
            looper_command,
            set_analysis_config,
            list_audio_devices,
            start_audio,
            set_input_route,
            set_output_route,
            set_monitor,
            list_midi_inputs,
            open_midi_input,
            close_midi_input,
            midi_out_list,
            midi_out_open,
            midi_out_close,
            midi_out_schedule,
            midi_out_stop,
            midi_out_test_note,
            midi_out_status,
            get_audio_settings,
            save_audio_settings,
            start_latency_calibration,
            startup_warnings,
            request_mic_permission,
            project_command,
            set_looper_config,
            find_recovery,
            discard_recovery,
            feedback_save,
            practice_start_reference,
            practice_start_attempt,
            practice_stop,
            practice_cancel,
            practice_status,
            practice_list_references,
            practice_get_reference,
            practice_rename_reference,
            practice_delete_reference,
            practice_get_attempt,
            practice_delete_attempt,
            practice_rescore_attempt,
            practice_get_config,
            practice_set_config,
            practice_export_library,
            practice_import_library,
            practice_export_file,
            practice_import_file,
            preview_play,
            preview_stop,
            set_input_needs,
            arrangement_get,
            arrangement_set,
            arrangement_study,
            arrangement_capture_from_looper,
            arrangement_send_to_looper,
            arrangement_play,
            arrangement_stop,
            arrangement_bounce,
            noise_learn,
            noise_cancel_learn,
            noise_profiles,
            noise_delete_profile,
            noise_rename_profile,
            set_layer_noise_reduction,
            set_noise_config,
            noise_layers,
            library_list,
            library_seed_preinstalled,
            library_get,
            library_import,
            library_add_asset,
            library_update,
            library_remove,
            library_score,
            library_sessions,
            library_session,
            library_delete_session,
            score_expected,
            score_start,
            score_stop,
            score_cancel,
            score_reposition,
            score_capture_next_midi,
            score_status
        ])
        .build(tauri::generate_context!())
        .expect("error while building VoiceLoop");

    app.run(|app, event| {
        if let RunEvent::Exit = event {
            // Release audio devices and join the control thread.
            app.state::<Engine>().shutdown();
        }
    });
}
