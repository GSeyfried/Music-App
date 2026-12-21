//! USB-MIDI output through `midir` (MIT): play songs on an external
//! instrument's own sounds (e.g. a Casio keyboard's piano), and a test note.
//!
//! ```text
//!  UI (Learn a song) ── schedule(notes, pedals, keep) ──▶ MidiOut thread ── midir ──▶ keyboard
//!                    ── stop / test note / open / close ─▶   Planner (pure, tested)
//! ```
//!
//! A schedule is relative to the moment it arrives. The UI sends a song in
//! segments (to the next wait point, loop end or section end), so the
//! [`Planner`] keeps the rules that stop stuck and doubled notes:
//!
//! - `keep = true` drops pending note-ons and pedal changes from the previous
//!   segment but keeps the note-offs of notes already sounding, so a held
//!   note ends at its own time; `keep = false` silences everything first.
//! - A note-on for a pitch that is already sounding sends a note-off first
//!   (a fresh attack, never a doubled note), and the older note's pending
//!   note-off is cancelled so it cannot cut the new note short.
//! - Stop, close and a lost port send a note-off for every sounding note,
//!   sustain off (CC 64 = 0) and All Notes Off (CC 123) on every channel used.
//!
//! This runs on its own thread, never on an audio callback: it sleeps until
//! the next due message (`recv_timeout`, about 1 ms resolution on macOS).
//! Hot-plug: the port list is re-scanned every [`MIDI_OUT_POLL`]; a port that
//! disappears is closed (and reported `lost`), and reopened when it returns.

use std::collections::{HashMap, HashSet};
use std::sync::mpsc::{self, RecvTimeoutError};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

use crate::error::EngineError;
use crate::midi_in::CLIENT_NAME;

/// How often the output port list is re-scanned for hot-plug.
pub const MIDI_OUT_POLL: Duration = Duration::from_secs(2);
/// Notes in one schedule.
pub const MAX_OUT_NOTES: usize = 8_192;
/// Length of the test note.
pub const TEST_NOTE_SECONDS: f64 = 0.6;

/// One note to send. Times are seconds from when the schedule arrives.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OutNote {
    pub midi: u8,
    pub start: f64,
    pub duration: f64,
    /// 1..=127.
    pub velocity: u8,
    /// 0..=15 (MIDI channel 1 is 0).
    #[serde(default)]
    pub channel: u8,
}

/// A sustain pedal change.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OutPedal {
    pub time: f64,
    pub down: bool,
    #[serde(default)]
    pub channel: u8,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct OutSchedule {
    pub notes: Vec<OutNote>,
    #[serde(default)]
    pub pedals: Vec<OutPedal>,
    /// Keep notes already sounding (see the module docs).
    #[serde(default)]
    pub keep: bool,
}

/// An output port.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MidiOutPort {
    pub id: String,
    pub name: String,
    pub open: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct MidiOutStatus {
    /// The port in use, if any.
    pub port: Option<MidiOutPort>,
    /// A port was chosen but is unplugged; it reopens when it returns.
    pub waiting_for: Option<String>,
    /// Notes currently held on the instrument.
    pub sounding: usize,
    /// Messages that could not be sent (cumulative).
    pub send_errors: u64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Kind {
    On { gen: u64, velocity: u8 },
    Off { gen: u64 },
    Pedal { down: bool },
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Pending {
    /// Nanoseconds on the planner's clock.
    at: u64,
    channel: u8,
    note: u8,
    kind: Kind,
}

/// The scheduling rules, independent of time sources and ports (tested).
/// Messages are produced as raw MIDI bytes.
#[derive(Debug, Default)]
pub struct Planner {
    pending: Vec<Pending>,
    /// (channel, note) → generation of the note-on that is sounding.
    sounding: HashMap<(u8, u8), u64>,
    next_gen: u64,
    channels_used: HashSet<u8>,
    pedal_down: HashSet<u8>,
}

fn secs_ns(s: f64) -> u64 {
    (s.max(0.0) * 1e9).round() as u64
}

impl Planner {
    /// Notes held right now.
    pub fn sounding(&self) -> usize {
        self.sounding.len()
    }

    pub fn has_pending(&self) -> bool {
        !self.pending.is_empty()
    }

    /// Nanoseconds of the next due message.
    pub fn next_due(&self) -> Option<u64> {
        self.pending.iter().map(|p| p.at).min()
    }

    /// Add a schedule that starts at `now`. With `keep = false`, everything
    /// sounding is silenced first (returned messages).
    pub fn schedule(&mut self, now: u64, s: &OutSchedule) -> Result<Vec<[u8; 3]>, EngineError> {
        if s.notes.len() > MAX_OUT_NOTES {
            return Err(EngineError::Invalid(format!("a MIDI schedule has at most {MAX_OUT_NOTES} notes")));
        }
        for n in &s.notes {
            if !(n.start.is_finite() && n.duration.is_finite()) || n.start < 0.0 || n.midi > 127 || n.channel > 15 {
                return Err(EngineError::Invalid("MIDI notes need finite, non-negative times, notes 0–127 and channels 0–15".into()));
            }
        }
        let mut out = Vec::new();
        if s.keep {
            self.pending.retain(|p| matches!(p.kind, Kind::Off { .. }));
        } else {
            out = self.silence();
        }
        for n in &s.notes {
            let gen = self.next_gen;
            self.next_gen += 1;
            let on = now + secs_ns(n.start);
            let off = on + secs_ns(n.duration).max(1_000_000);
            let (channel, note) = (n.channel, n.midi);
            self.pending.push(Pending { at: on, channel, note, kind: Kind::On { gen, velocity: n.velocity.clamp(1, 127) } });
            self.pending.push(Pending { at: off, channel, note, kind: Kind::Off { gen } });
        }
        for p in &s.pedals {
            if p.channel <= 15 && p.time.is_finite() {
                self.pending.push(Pending { at: now + secs_ns(p.time), channel: p.channel, note: 64, kind: Kind::Pedal { down: p.down } });
            }
        }
        // Stable order at equal times: offs, then pedal, then ons (a repeated note re-attacks cleanly).
        self.pending.sort_by_key(|p| (p.at, match p.kind { Kind::Off { .. } => 0, Kind::Pedal { .. } => 1, Kind::On { .. } => 2 }));
        Ok(out)
    }

    /// Messages due at `now`, in order.
    pub fn due(&mut self, now: u64) -> Vec<[u8; 3]> {
        let mut out = Vec::new();
        let split = self.pending.iter().position(|p| p.at > now).unwrap_or(self.pending.len());
        let due: Vec<Pending> = self.pending.drain(..split).collect();
        for p in due {
            let ch = p.channel & 0x0F;
            match p.kind {
                Kind::On { gen, velocity } => {
                    if self.sounding.contains_key(&(p.channel, p.note)) {
                        out.push([0x80 | ch, p.note, 0]); // fresh attack, never doubled
                    }
                    self.sounding.insert((p.channel, p.note), gen);
                    self.channels_used.insert(p.channel);
                    out.push([0x90 | ch, p.note, velocity]);
                }
                Kind::Off { gen } => {
                    if self.sounding.get(&(p.channel, p.note)) == Some(&gen) {
                        self.sounding.remove(&(p.channel, p.note));
                        out.push([0x80 | ch, p.note, 0]);
                    }
                }
                Kind::Pedal { down } => {
                    let was = self.pedal_down.contains(&p.channel);
                    if was != down {
                        if down {
                            self.pedal_down.insert(p.channel);
                        } else {
                            self.pedal_down.remove(&p.channel);
                        }
                        self.channels_used.insert(p.channel);
                        out.push([0xB0 | ch, 64, if down { 127 } else { 0 }]);
                    }
                }
            }
        }
        out
    }

    /// Clear everything pending and release everything sounding: note-offs,
    /// sustain off and All Notes Off on every channel used.
    pub fn silence(&mut self) -> Vec<[u8; 3]> {
        self.pending.clear();
        let mut out: Vec<[u8; 3]> = self.sounding.drain().map(|((ch, note), _)| [0x80 | (ch & 0x0F), note, 0]).collect();
        out.sort();
        let mut chans: Vec<u8> = self.channels_used.drain().collect();
        chans.sort();
        for ch in chans {
            out.push([0xB0 | (ch & 0x0F), 64, 0]);
            out.push([0xB0 | (ch & 0x0F), 123, 0]);
        }
        self.pedal_down.clear();
        out
    }
}

enum Cmd {
    List(mpsc::Sender<Result<Vec<MidiOutPort>, EngineError>>),
    Open(String, mpsc::Sender<Result<MidiOutPort, EngineError>>),
    Close(mpsc::Sender<Result<(), EngineError>>),
    Schedule(OutSchedule, mpsc::Sender<Result<(), EngineError>>),
    Stop(mpsc::Sender<Result<(), EngineError>>),
    Status(mpsc::Sender<MidiOutStatus>),
}

/// Handle to the MIDI output thread. Cheap to share; dropping the last handle stops the thread.
#[derive(Clone)]
pub struct MidiOut {
    tx: Arc<Mutex<mpsc::Sender<Cmd>>>,
}

fn midi_err(e: impl std::fmt::Display) -> EngineError {
    EngineError::Midi(e.to_string())
}

fn scan_outputs() -> Result<Vec<(String, String)>, EngineError> {
    let out = midir::MidiOutput::new(CLIENT_NAME).map_err(midi_err)?;
    Ok(out.ports().iter().map(|p| (p.id(), out.port_name(p).unwrap_or_else(|_| "<unnamed port>".into()))).collect())
}

struct Worker {
    epoch: Instant,
    planner: Planner,
    conn: Option<(midir::MidiOutputConnection, MidiOutPort)>,
    /// Port name to reopen after an unplug.
    wanted: Option<String>,
    last_poll: Instant,
    send_errors: u64,
}

impl Worker {
    fn now(&self) -> u64 {
        self.epoch.elapsed().as_nanos() as u64
    }

    fn send(&mut self, msgs: &[[u8; 3]]) {
        if let Some((conn, _)) = self.conn.as_mut() {
            for m in msgs {
                if conn.send(m).is_err() {
                    self.send_errors += 1;
                }
            }
        }
    }

    fn connect(&mut self, id: &str, name: &str) -> Result<MidiOutPort, EngineError> {
        let out = midir::MidiOutput::new(CLIENT_NAME).map_err(midi_err)?;
        let port = out.find_port_by_id(id).ok_or_else(|| EngineError::DeviceNotFound(name.into()))?;
        let conn = out.connect(&port, "voiceloop-out").map_err(midi_err)?;
        let info = MidiOutPort { id: id.into(), name: name.into(), open: true };
        self.conn = Some((conn, info.clone()));
        Ok(info)
    }

    fn close(&mut self) {
        let msgs = self.planner.silence();
        self.send(&msgs);
        if let Some((conn, _)) = self.conn.take() {
            conn.close();
        }
    }

    fn open(&mut self, id_or_name: &str) -> Result<MidiOutPort, EngineError> {
        let ports = scan_outputs()?;
        let (id, name) = ports
            .iter()
            .find(|(id, _)| id == id_or_name)
            .or_else(|| ports.iter().find(|(_, n)| n == id_or_name))
            .cloned()
            .ok_or_else(|| EngineError::DeviceNotFound(format!("MIDI output {id_or_name}")))?;
        if self.conn.as_ref().is_some_and(|(_, p)| p.id == id) {
            self.wanted = Some(name.clone());
            return Ok(MidiOutPort { id, name, open: true });
        }
        self.close();
        let info = self.connect(&id, &name)?;
        self.wanted = Some(name);
        Ok(info)
    }

    fn poll_hotplug(&mut self) {
        self.last_poll = Instant::now();
        let Ok(ports) = scan_outputs() else { return };
        if let Some((_, info)) = &self.conn {
            if !ports.iter().any(|(id, _)| id == &info.id) {
                // Gone: forget what was sounding (the device cannot hear note-offs) and close.
                self.planner.silence();
                if let Some((conn, _)) = self.conn.take() {
                    conn.close();
                }
            }
        } else if let Some(name) = self.wanted.clone() {
            if let Some((id, n)) = ports.iter().find(|(_, n)| *n == name).cloned() {
                let _ = self.connect(&id, &n);
            }
        }
    }

    fn status(&self) -> MidiOutStatus {
        MidiOutStatus {
            port: self.conn.as_ref().map(|(_, p)| p.clone()),
            waiting_for: if self.conn.is_none() { self.wanted.clone() } else { None },
            sounding: self.planner.sounding(),
            send_errors: self.send_errors,
        }
    }

    fn run(mut self, rx: mpsc::Receiver<Cmd>) {
        loop {
            let now = self.now();
            let due = self.planner.due(now);
            self.send(&due);
            if self.last_poll.elapsed() >= MIDI_OUT_POLL {
                self.poll_hotplug();
            }
            let wait = self
                .planner
                .next_due()
                .map(|t| Duration::from_nanos(t.saturating_sub(self.now())))
                .unwrap_or(MIDI_OUT_POLL)
                .min(MIDI_OUT_POLL.saturating_sub(self.last_poll.elapsed()).max(Duration::from_millis(1)));
            let cmd = match rx.recv_timeout(wait) {
                Ok(c) => c,
                Err(RecvTimeoutError::Timeout) => continue,
                Err(RecvTimeoutError::Disconnected) => {
                    self.close();
                    return;
                }
            };
            match cmd {
                Cmd::List(reply) => {
                    let current = self.conn.as_ref().map(|(_, p)| p.id.clone());
                    let r = scan_outputs()
                        .map(|ports| ports.into_iter().map(|(id, name)| MidiOutPort { open: current.as_deref() == Some(id.as_str()), id, name }).collect());
                    let _ = reply.send(r);
                }
                Cmd::Open(port, reply) => {
                    let r = self.open(&port);
                    let _ = reply.send(r);
                }
                Cmd::Close(reply) => {
                    self.close();
                    self.wanted = None;
                    let _ = reply.send(Ok(()));
                }
                Cmd::Schedule(s, reply) => {
                    let now = self.now();
                    let r = self.planner.schedule(now, &s).map(|msgs| self.send(&msgs));
                    let _ = reply.send(r);
                }
                Cmd::Stop(reply) => {
                    let msgs = self.planner.silence();
                    self.send(&msgs);
                    let _ = reply.send(Ok(()));
                }
                Cmd::Status(reply) => {
                    let _ = reply.send(self.status());
                }
            }
        }
    }
}

impl MidiOut {
    /// Start the output thread (no port open).
    pub fn start() -> Self {
        let (tx, rx) = mpsc::channel();
        let worker = Worker {
            epoch: Instant::now(),
            planner: Planner::default(),
            conn: None,
            wanted: None,
            last_poll: Instant::now(),
            send_errors: 0,
        };
        std::thread::Builder::new()
            .name("voiceloop-midi-out".into())
            .spawn(move || worker.run(rx))
            .expect("failed to spawn the MIDI output thread");
        Self { tx: Arc::new(Mutex::new(tx)) }
    }

    fn ask<T>(&self, make: impl FnOnce(mpsc::Sender<T>) -> Cmd) -> Result<T, EngineError> {
        let (reply, rx) = mpsc::channel();
        self.tx
            .lock()
            .map_err(|_| EngineError::Midi("MIDI output thread is unavailable".into()))?
            .send(make(reply))
            .map_err(|_| EngineError::Midi("MIDI output thread stopped".into()))?;
        rx.recv_timeout(Duration::from_secs(5)).map_err(|_| EngineError::Midi("MIDI output did not answer".into()))
    }

    pub fn list(&self) -> Result<Vec<MidiOutPort>, EngineError> {
        self.ask(Cmd::List)?
    }

    /// Open a port by id or name (closing any other); it reopens after an unplug.
    pub fn open(&self, port: String) -> Result<MidiOutPort, EngineError> {
        self.ask(|r| Cmd::Open(port, r))?
    }

    /// Silence and close the port; stop reopening it.
    pub fn close(&self) -> Result<(), EngineError> {
        self.ask(Cmd::Close)?
    }

    pub fn schedule(&self, schedule: OutSchedule) -> Result<(), EngineError> {
        self.ask(|r| Cmd::Schedule(schedule, r))?
    }

    /// Clear the schedule and release every note and the pedal.
    pub fn stop(&self) -> Result<(), EngineError> {
        self.ask(Cmd::Stop)?
    }

    /// Play one note now (middle C by default), on top of anything playing.
    pub fn test_note(&self, midi: Option<u8>, velocity: Option<u8>, channel: Option<u8>) -> Result<(), EngineError> {
        let note = OutNote { midi: midi.unwrap_or(60), start: 0.0, duration: TEST_NOTE_SECONDS, velocity: velocity.unwrap_or(100), channel: channel.unwrap_or(0) };
        self.schedule(OutSchedule { notes: vec![note], pedals: vec![], keep: true })
    }

    pub fn status(&self) -> Result<MidiOutStatus, EngineError> {
        self.ask(Cmd::Status)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const MS: u64 = 1_000_000;

    fn n(midi: u8, start: f64, duration: f64) -> OutNote {
        OutNote { midi, start, duration, velocity: 90, channel: 0 }
    }

    fn sched(notes: Vec<OutNote>, keep: bool) -> OutSchedule {
        OutSchedule { notes, pedals: vec![], keep }
    }

    #[test]
    fn notes_turn_on_and_off_at_their_times() {
        let mut p = Planner::default();
        assert!(p.schedule(0, &sched(vec![n(60, 0.0, 0.5), n(64, 0.25, 0.5)], false)).unwrap().is_empty());
        assert_eq!(p.due(0), vec![[0x90, 60, 90]]);
        assert!(p.due(200 * MS).is_empty());
        assert_eq!(p.due(250 * MS), vec![[0x90, 64, 90]]);
        assert_eq!(p.sounding(), 2);
        assert_eq!(p.due(500 * MS), vec![[0x80, 60, 0]]);
        assert_eq!(p.due(800 * MS), vec![[0x80, 64, 0]]);
        assert_eq!(p.sounding(), 0);
        assert!(!p.has_pending());
    }

    #[test]
    fn a_repeated_note_reattacks_and_the_old_off_does_not_cut_it() {
        let mut p = Planner::default();
        // Overlapping same pitch: second attack at 0.3 while the first is held to 0.5.
        p.schedule(0, &sched(vec![n(60, 0.0, 0.5), n(60, 0.3, 0.5)], false)).unwrap();
        p.due(0);
        assert_eq!(p.due(300 * MS), vec![[0x80, 60, 0], [0x90, 60, 90]], "fresh attack, never doubled");
        assert!(p.due(500 * MS).is_empty(), "the first note's off is stale");
        assert_eq!(p.due(800 * MS), vec![[0x80, 60, 0]]);
    }

    #[test]
    fn keep_lets_held_notes_end_on_time_and_drops_old_pending_ons() {
        let mut p = Planner::default();
        p.schedule(0, &sched(vec![n(48, 0.0, 2.0), n(72, 1.0, 0.5)], false)).unwrap();
        p.due(0);
        // New segment at 0.5 s: the old 72 at 1.0 s is dropped, 48 still ends at 2.0 s.
        assert!(p.schedule(500 * MS, &sched(vec![n(76, 0.1, 0.2)], true)).unwrap().is_empty());
        assert_eq!(p.due(600 * MS), vec![[0x90, 76, 90]]);
        assert_eq!(p.due(1_100 * MS), vec![[0x80, 76, 0]]);
        assert!(p.due(1_999 * MS).is_empty());
        assert_eq!(p.due(2_000 * MS), vec![[0x80, 48, 0]]);
    }

    #[test]
    fn stop_and_replacement_release_everything_including_the_pedal() {
        let mut p = Planner::default();
        let s = OutSchedule { notes: vec![n(60, 0.0, 5.0), OutNote { channel: 1, ..n(43, 0.0, 5.0) }], pedals: vec![OutPedal { time: 0.0, down: true, channel: 0 }], keep: false };
        p.schedule(0, &s).unwrap();
        let first = p.due(0);
        assert!(first.contains(&[0xB0, 64, 127]));
        let off = p.silence();
        assert_eq!(off, vec![[0x80, 60, 0], [0x81, 43, 0], [0xB0, 64, 0], [0xB0, 123, 0], [0xB1, 64, 0], [0xB1, 123, 0]]);
        assert_eq!(p.sounding(), 0);
        assert!(p.due(10_000 * MS).is_empty(), "nothing left pending");
        // A replacing schedule (keep = false) silences first.
        p.schedule(0, &sched(vec![n(60, 0.0, 1.0)], false)).unwrap();
        p.due(0);
        let msgs = p.schedule(0, &sched(vec![n(62, 0.0, 1.0)], false)).unwrap();
        assert_eq!(msgs[0], [0x80, 60, 0]);
    }

    #[test]
    fn bad_schedules_are_refused() {
        let mut p = Planner::default();
        assert!(p.schedule(0, &sched(vec![n(60, -1.0, 0.5)], false)).is_err());
        assert!(p.schedule(0, &sched(vec![n(60, f64::NAN, 0.5)], false)).is_err());
        assert!(p.schedule(0, &sched(vec![n(200, 0.0, 0.5)], false)).is_err());
    }

    /// End-to-end through CoreMIDI: a virtual destination in this process receives the notes.
    #[cfg(target_os = "macos")]
    #[test]
    fn virtual_destination_receives_scheduled_notes_and_stop() {
        use midir::os::unix::VirtualInput;
        let Ok(input) = midir::MidiInput::new("VoiceLoop out test") else { return };
        let name = format!("VoiceLoop Out Test {}", std::process::id());
        let got = Arc::new(Mutex::new(Vec::<Vec<u8>>::new()));
        let sink = got.clone();
        let Ok(_dest) = input.create_virtual(&name, move |_, bytes, _| sink.lock().unwrap().push(bytes.to_vec()), ()) else {
            eprintln!("cannot create a virtual MIDI destination here; skipping");
            return;
        };
        let out = MidiOut::start();
        let mut opened = None;
        for _ in 0..50 {
            if let Ok(p) = out.open(name.clone()) {
                opened = Some(p);
                break;
            }
            std::thread::sleep(Duration::from_millis(20));
        }
        let port = opened.expect("the virtual destination appears as an output port");
        assert!(out.list().unwrap().iter().any(|p| p.id == port.id && p.open));
        out.schedule(OutSchedule { notes: vec![n(60, 0.0, 0.05), n(62, 0.0, 5.0)], pedals: vec![], keep: false }).unwrap();
        std::thread::sleep(Duration::from_millis(200));
        assert_eq!(out.status().unwrap().sounding, 1);
        out.stop().unwrap();
        std::thread::sleep(Duration::from_millis(100));
        let msgs = got.lock().unwrap().clone();
        assert!(msgs.contains(&vec![0x90, 60, 90]) && msgs.contains(&vec![0x80, 60, 0]), "{msgs:?}");
        assert!(msgs.contains(&vec![0x80, 62, 0]), "stop releases the held note");
        assert!(msgs.contains(&vec![0xB0, 123, 0]), "all notes off");
        out.close().unwrap();
        assert!(out.status().unwrap().port.is_none());
    }
}
