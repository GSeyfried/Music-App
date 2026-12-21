//! MusicXML (partwise and timewise, 1.0–4.0) → [`Score`].
//!
//! Durations come from `<duration>` (exact, in the file's divisions), not
//! from `<type>`, which is kept only for drawing. Positions follow the
//! MusicXML cursor model: notes advance it, `<chord/>` notes share the
//! previous start, `<backup>`/`<forward>` move it.
//!
//! Everything the model cannot represent is counted in `Score::unsupported`
//! with what happens instead (see [`Unsupported`]).

use crate::model::*;
use crate::xml::{self, Element, XmlError};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportIssue {
    /// Machine-readable code, e.g. "inexactDuration", "noTempo".
    pub code: String,
    pub message: String,
    pub measure: Option<u32>,
    pub part: Option<String>,
}

#[derive(Debug)]
pub struct ImportOutput {
    pub score: Score,
    /// Recoverable problems (the score is usable).
    pub warnings: Vec<ImportIssue>,
}

#[derive(Debug, thiserror::Error)]
pub enum ImportError {
    #[error("{0}")]
    Xml(#[from] XmlError),
    #[error("this is not a MusicXML score (root element <{0}>)")]
    NotMusicXml(String),
    #[error("the score has no parts")]
    NoParts,
    #[error("the score has no measures")]
    NoMeasures,
    #[error("the file is not valid UTF-8 or UTF-16 text")]
    Encoding,
    #[error("compressed MusicXML: {0}")]
    Archive(String),
    #[error("MIDI file: {0}")]
    Midi(String),
}

/// Decode file bytes as text: UTF-8 (with or without BOM) or UTF-16 with a BOM.
pub fn decode_text(bytes: &[u8]) -> Result<String, ImportError> {
    if let Some(rest) = bytes.strip_prefix(&[0xEF, 0xBB, 0xBF]) {
        return String::from_utf8(rest.to_vec()).map_err(|_| ImportError::Encoding);
    }
    let utf16 = |le: bool, rest: &[u8]| {
        let units: Vec<u16> = rest
            .as_chunks::<2>().0.iter()
            .map(|c| if le { u16::from_le_bytes([c[0], c[1]]) } else { u16::from_be_bytes([c[0], c[1]]) })
            .collect();
        String::from_utf16(&units).map_err(|_| ImportError::Encoding)
    };
    if let Some(rest) = bytes.strip_prefix(&[0xFF, 0xFE]) {
        return utf16(true, rest);
    }
    if let Some(rest) = bytes.strip_prefix(&[0xFE, 0xFF]) {
        return utf16(false, rest);
    }
    String::from_utf8(bytes.to_vec()).map_err(|_| ImportError::Encoding)
}

pub fn import_bytes(bytes: &[u8]) -> Result<ImportOutput, ImportError> {
    import_str(&decode_text(bytes)?)
}

pub fn import_str(text: &str) -> Result<ImportOutput, ImportError> {
    let root = xml::parse(text)?;
    let parts: Vec<(String, Vec<Element>)> = match root.name.as_str() {
        "score-partwise" => root
            .children_named("part")
            .map(|p| (p.attr("id").unwrap_or("").to_string(), p.children_named("measure").cloned().collect()))
            .collect(),
        "score-timewise" => timewise_to_partwise(&root),
        other => return Err(ImportError::NotMusicXml(other.to_string())),
    };
    if parts.is_empty() {
        return Err(ImportError::NoParts);
    }
    if parts.iter().all(|(_, m)| m.is_empty()) {
        return Err(ImportError::NoMeasures);
    }
    let mut cx = Importer::default();
    cx.metadata(&root);
    let list = part_list(&root);
    let measure_count = parts.iter().map(|(_, m)| m.len()).max().unwrap_or(0);
    cx.measures = (0..measure_count)
        .map(|i| MeasureInfo {
            index: i as u32,
            number: (i + 1).to_string(),
            start: 0,
            duration: 0,
            time: TimeSignature::COMMON,
            key: KeySignature::default(),
            implicit: false,
            repeat_start: false,
            repeat_end: None,
            ending: None,
            new_system: false,
            end_bar: None,
        })
        .collect();
    for (k, (id, measures)) in parts.iter().enumerate() {
        let info = list.iter().find(|p| &p.0 == id);
        let part = cx.part(k == 0, id, info, measures, measure_count);
        cx.parts.push(part);
    }
    cx.finish()
}

fn timewise_to_partwise(root: &Element) -> Vec<(String, Vec<Element>)> {
    let mut parts: Vec<(String, Vec<Element>)> = Vec::new();
    for m in root.children_named("measure") {
        for p in m.children_named("part") {
            let id = p.attr("id").unwrap_or("").to_string();
            let measure = Element { name: "measure".into(), attrs: m.attrs.clone(), children: p.children.clone(), text: String::new() };
            match parts.iter_mut().find(|(pid, _)| *pid == id) {
                Some((_, list)) => list.push(measure),
                None => parts.push((id, vec![measure])),
            }
        }
    }
    parts
}

/// (id, name, abbreviation, midi program)
type PartListEntry = (String, String, Option<String>, Option<u8>);

fn part_list(root: &Element) -> Vec<PartListEntry> {
    let Some(list) = root.child("part-list") else { return Vec::new() };
    list.children_named("score-part")
        .map(|sp| {
            let name = sp.child_text("part-name").map(str::to_string).unwrap_or_default();
            let abbr = sp.child_text("part-abbreviation").map(str::to_string);
            let program = sp.children_named("midi-instrument").find_map(|mi| mi.child_parse::<u8>("midi-program"));
            (sp.attr("id").unwrap_or("").to_string(), name, abbr, program)
        })
        .collect()
}

#[derive(Default)]
struct Importer {
    metadata: ScoreMetadata,
    measures: Vec<MeasureInfo>,
    parts: Vec<Part>,
    /// (measure index, offset in measure, qpm, text)
    tempo: Vec<(u32, Ticks, f64, Option<String>)>,
    unsupported: Vec<Unsupported>,
    warnings: Vec<ImportIssue>,
}

impl Importer {
    fn metadata(&mut self, root: &Element) {
        let m = &mut self.metadata;
        m.source_format = "musicxml".into();
        m.title = root
            .path("work/work-title")
            .map(|e| e.text.trim().to_string())
            .filter(|t| !t.is_empty())
            .or_else(|| root.child_text("movement-title").map(str::to_string))
            .unwrap_or_default();
        if root.path("work/work-title").is_some() {
            m.subtitle = root.child_text("movement-title").map(str::to_string).filter(|s| *s != m.title);
        }
        if let Some(id) = root.child("identification") {
            for c in id.children_named("creator") {
                let text = Some(c.text.trim().to_string()).filter(|t| !t.is_empty());
                match c.attr("type") {
                    Some("composer") => m.composer = text,
                    Some("lyricist") | Some("poet") => m.lyricist = text,
                    Some("arranger") => m.arranger = text,
                    _ => {}
                }
            }
            m.rights = id.child_text("rights").map(str::to_string);
            m.software = id.path("encoding/software").map(|e| e.text.trim().to_string()).filter(|s| !s.is_empty());
        }
        // Many exporters put the title only in a <credit> on page 1.
        if m.title.is_empty() {
            m.title = root
                .children_named("credit")
                .find(|c| c.child_text("credit-type") == Some("title"))
                .and_then(|c| c.child_text("credit-words"))
                .map(str::to_string)
                .unwrap_or_default();
        }
    }

    fn unsupported(&mut self, kind: &str, effect: &str, measure: u32, part: Option<&str>) {
        if let Some(u) = self.unsupported.iter_mut().find(|u| u.kind == kind && u.part.as_deref() == part) {
            u.count += 1;
            return;
        }
        self.unsupported.push(Unsupported {
            kind: kind.into(),
            effect: effect.into(),
            count: 1,
            first_measure: Some(measure),
            part: part.map(str::to_string),
        });
    }

    fn warn_once(&mut self, code: &str, message: String, measure: Option<u32>, part: Option<&str>) {
        if self.warnings.iter().any(|w| w.code == code && w.part.as_deref() == part) {
            return;
        }
        self.warnings.push(ImportIssue { code: code.into(), message, measure, part: part.map(str::to_string) });
    }

    fn part(
        &mut self,
        first: bool,
        id: &str,
        info: Option<&PartListEntry>,
        measures: &[Element],
        count: usize,
    ) -> Part {
        let id_str = if id.is_empty() { format!("P{}", self.parts.len() + 1) } else { id.to_string() };
        let mut part = Part {
            id: id_str.clone(),
            name: info.map(|i| i.1.clone()).filter(|n| !n.is_empty()).unwrap_or_else(|| format!("Part {}", self.parts.len() + 1)),
            abbreviation: info.and_then(|i| i.2.clone()),
            midi_program: info.and_then(|i| i.3),
            staves: 1,
            transpose: Transpose::default(),
            measures: Vec::with_capacity(count),
        };
        if info.is_none() {
            self.warn_once("partNotListed", format!("Part {id_str} is missing from the part list."), None, Some(&id_str));
        }
        let mut st = PartState { divisions: 1, ending: None, transpose_set: false, ..Default::default() };
        for (i, m) in measures.iter().enumerate().take(count) {
            let pm = self.measure(first, &mut part, &mut st, i as u32, m);
            part.measures.push(pm);
        }
        if measures.len() < count {
            self.warn_once(
                "missingMeasures",
                format!("Part {} has {} measures; the score has {count}. The rest are left empty.", part.name, measures.len()),
                Some(measures.len() as u32),
                Some(&id_str),
            );
        }
        while part.measures.len() < count {
            part.measures.push(PartMeasure::default());
        }
        if !part.measures.iter().any(|m| !m.clefs.is_empty()) {
            if let Some(m0) = part.measures.first_mut() {
                m0.clefs.push(ClefChange { tick: 0, staff: 1, sign: ClefSign::G, line: 2, octave_change: 0 });
            }
        }
        part
    }

    fn ticks(&mut self, divs: i64, st: &PartState, measure: u32, part: &str) -> Ticks {
        let num = divs * TICKS_PER_QUARTER;
        let d = st.divisions.max(1);
        if num % d != 0 {
            self.warn_once(
                "inexactDuration",
                format!("Some durations ({divs}/{d} of a quarter) are not exact in VoiceLoop's time grid and were rounded."),
                Some(measure),
                Some(part),
            );
        }
        (num as f64 / d as f64).round() as Ticks
    }

    fn measure(&mut self, first: bool, part: &mut Part, st: &mut PartState, index: u32, el: &Element) -> PartMeasure {
        let pid = part.id.clone();
        let mut pm = PartMeasure::default();
        if first {
            let info = &mut self.measures[index as usize];
            if let Some(n) = el.attr("number") {
                info.number = n.to_string();
            }
            info.implicit = el.attr("implicit") == Some("yes");
            info.time = st.time;
            info.key = st.key;
        }
        let mut cursor: Ticks = 0;
        let mut max_cursor: Ticks = 0;
        let mut last_start: Ticks = 0;
        let mut last_event: Option<usize> = None;
        let mut event_no = 0u32;
        for child in &el.children {
            match child.name.as_str() {
                "attributes" => self.attributes(first, part, st, index, cursor, child, &mut pm),
                "note" => {
                    let chord = child.has("chord");
                    let grace = child.has("grace");
                    let dur_divs: i64 = child.child_parse("duration").unwrap_or(0);
                    let dur = if grace { 0 } else { self.ticks(dur_divs, st, index, &pid) };
                    let start = if chord { last_start } else { cursor };
                    let voice: u8 = child.child_text("voice").and_then(|v| v.parse().ok()).unwrap_or(1);
                    let staff: u8 = child.child_parse("staff").unwrap_or(1);
                    if staff > part.staves {
                        part.staves = staff;
                    }
                    let note = self.note(child, index, &pid);
                    if chord {
                        // A chord tone joins the previous note's event.
                        if let (Some(k), Some(n)) = (last_event, note) {
                            let e: &mut ScoreEvent = &mut pm.events[k];
                            let nid = format!("{}-n{}", e.id, e.notes.len());
                            e.notes.push(ScoreNote { id: nid, ..n });
                            self.notations(child, e);
                        }
                    } else {
                        let is_rest = child.has("rest");
                        if !is_rest && note.is_none() {
                            // Unpitched percussion or an unreadable pitch: keep the time, drop the note.
                            cursor += dur;
                            max_cursor = max_cursor.max(cursor);
                            continue;
                        }
                        let eid = format!("{}-m{}-e{}", pid, index, event_no);
                        event_no += 1;
                        let tm = child.child("time-modification");
                        let mut event = ScoreEvent {
                            id: eid.clone(),
                            kind: if is_rest { EventKind::Rest } else { EventKind::Note },
                            voice,
                            staff,
                            tick: start,
                            duration: dur,
                            note_type: child.child_text("type").map(str::to_string),
                            dots: child.children_named("dot").count() as u8,
                            tuplet: tm.map(|t| Tuplet {
                                actual: t.child_parse("actual-notes").unwrap_or(3),
                                normal: t.child_parse("normal-notes").unwrap_or(2),
                                start: false,
                                stop: false,
                            }),
                            grace,
                            cue: child.has("cue"),
                            measure_rest: child.child("rest").and_then(|r| r.attr("measure")) == Some("yes"),
                            notes: note.into_iter().map(|n| ScoreNote { id: format!("{eid}-n0"), ..n }).collect(),
                            articulations: Vec::new(),
                            slur_start: false,
                            slur_stop: false,
                            lyrics: Vec::new(),
                        };
                        self.notations(child, &mut event);
                        for l in child.children_named("lyric") {
                            let text: String = l.children_named("text").map(|t| t.text.trim()).collect::<Vec<_>>().join("");
                            if !text.is_empty() {
                                event.lyrics.push(Lyric {
                                    number: l.attr("number").unwrap_or("1").to_string(),
                                    text,
                                    syllabic: l.child_text("syllabic").map(str::to_string),
                                });
                            }
                        }
                        if grace {
                            self.unsupported(
                                "graceNote",
                                "Grace notes are drawn but not required when following; playing them is not counted as extra.",
                                index,
                                Some(&pid),
                            );
                        }
                        pm.events.push(event);
                        last_event = Some(pm.events.len() - 1);
                        last_start = start;
                        if !grace {
                            cursor += dur;
                        }
                    }
                    max_cursor = max_cursor.max(cursor);
                }
                "backup" => {
                    let d: i64 = child.child_parse("duration").unwrap_or(0);
                    let t = self.ticks(d, st, index, &pid);
                    cursor -= t;
                    if cursor < 0 {
                        self.warn_once("backupBeforeMeasure", "A <backup> moved before the start of a measure; it was clamped.".into(), Some(index), Some(&pid));
                        cursor = 0;
                    }
                }
                "forward" => {
                    let d: i64 = child.child_parse("duration").unwrap_or(0);
                    cursor += self.ticks(d, st, index, &pid);
                    max_cursor = max_cursor.max(cursor);
                }
                "direction" => self.direction(first, st, index, cursor, child, &mut pm, &pid),
                "sound" => self.sound(index, cursor, child, &pid),
                "barline" => self.barline(first, st, index, child, &pid),
                "print" => {
                    if first && child.attr("new-system") == Some("yes") {
                        self.measures[index as usize].new_system = true;
                    }
                }
                "harmony" => self.harmony(st, index, cursor, child, &mut pm, &pid),
                "figured-bass" => self.unsupported("figuredBass", "Figured bass is not shown.", index, Some(&pid)),
                _ => {}
            }
        }
        // Ending spans carry over measures until they stop.
        if first {
            if let Some(numbers) = st.ending.clone() {
                self.measures[index as usize].ending = Some(numbers);
            }
            if st.ending_closes {
                st.ending = None;
                st.ending_closes = false;
            }
        }
        let info = &mut self.measures[index as usize];
        info.duration = info.duration.max(max_cursor);
        for e in &mut pm.events {
            e.notes.sort_by_key(|n| n.pitch.midi());
        }
        mark_tuplet_brackets(&mut pm.events);
        pm.harmonies.sort_by_key(|h| h.tick);
        pm.events.sort_by_key(|e| (e.tick, e.voice));
        pm
    }

    #[allow(clippy::too_many_arguments)]
    fn attributes(
        &mut self,
        first: bool,
        part: &mut Part,
        st: &mut PartState,
        index: u32,
        cursor: Ticks,
        a: &Element,
        pm: &mut PartMeasure,
    ) {
        let pid = part.id.clone();
        if let Some(d) = a.child_parse::<i64>("divisions") {
            if d > 0 {
                st.divisions = d;
            }
        }
        if let Some(k) = a.child("key") {
            if let Some(fifths) = k.child_parse::<i8>("fifths") {
                let mode = match k.child_text("mode") {
                    Some("minor") => KeyMode::Minor,
                    None | Some("major") => KeyMode::Major,
                    _ => KeyMode::Other,
                };
                st.key = KeySignature { fifths: fifths.clamp(-7, 7), mode };
                if first {
                    if cursor == 0 {
                        self.measures[index as usize].key = st.key;
                    } else {
                        self.unsupported("midMeasureKeyChange", "A key change inside a measure is shown from the next measure.", index, None);
                    }
                }
            } else {
                self.unsupported("nonTraditionalKey", "Non-traditional key signatures are shown as C major.", index, Some(&pid));
            }
        }
        if let Some(t) = a.child("time") {
            if t.has("senza-misura") {
                self.unsupported("senzaMisura", "Unmeasured passages are treated as one long measure.", index, Some(&pid));
            } else {
                // Composite signatures ("3+2") add up; multiple <beats> groups use the first beat-type.
                let beats: u16 = t
                    .children_named("beats")
                    .flat_map(|b| b.text.split('+').map(|x| x.trim().parse::<u16>().unwrap_or(0)).collect::<Vec<_>>())
                    .sum();
                let beat_type: u16 = t.child_parse("beat-type").unwrap_or(4);
                if beats > 0 && beat_type > 0 {
                    st.time = TimeSignature { beats, beat_type };
                    if first {
                        if cursor == 0 {
                            self.measures[index as usize].time = st.time;
                        } else {
                            self.unsupported("midMeasureTimeChange", "A time signature change inside a measure is shown from the next measure.", index, None);
                        }
                    }
                }
            }
        }
        if let Some(n) = a.child_parse::<u8>("staves") {
            part.staves = part.staves.max(n.max(1));
        }
        for c in a.children_named("clef") {
            let sign = match c.child_text("sign") {
                Some("G") => ClefSign::G,
                Some("F") => ClefSign::F,
                Some("C") => ClefSign::C,
                Some("percussion") => ClefSign::Percussion,
                Some("TAB") => ClefSign::Tab,
                _ => ClefSign::None,
            };
            let default_line = match sign {
                ClefSign::G => 2,
                ClefSign::F => 4,
                _ => 3,
            };
            if matches!(sign, ClefSign::Tab) {
                self.unsupported("tablature", "Tablature staves are drawn as standard notation.", index, Some(&pid));
            }
            pm.clefs.push(ClefChange {
                tick: cursor,
                staff: c.attr("number").and_then(|n| n.parse().ok()).unwrap_or(1),
                sign,
                line: c.child_parse("line").unwrap_or(default_line),
                octave_change: c.child_parse("clef-octave-change").unwrap_or(0),
            });
        }
        if let Some(t) = a.child("transpose") {
            let tr = Transpose {
                chromatic: t.child_parse("chromatic").unwrap_or(0),
                diatonic: t.child_parse("diatonic").unwrap_or(0),
                octave_change: t.child_parse("octave-change").unwrap_or(0),
            };
            if !st.transpose_set {
                part.transpose = tr;
                st.transpose_set = true;
            } else if tr != part.transpose {
                self.unsupported(
                    "transposeChange",
                    "A change of transposition mid-part is ignored; the first transposition applies throughout.",
                    index,
                    Some(&pid),
                );
            }
        }
        if a.has("measure-style") {
            self.unsupported("measureStyle", "Multi-measure rests and slash notation are drawn measure by measure.", index, Some(&pid));
        }
    }

    fn note(&mut self, n: &Element, index: u32, pid: &str) -> Option<ScoreNote> {
        if n.has("unpitched") {
            self.unsupported("unpitched", "Unpitched (percussion) notes are skipped.", index, Some(pid));
            return None;
        }
        let p = n.child("pitch")?;
        let step = p.child_text("step")?.chars().next()?.to_ascii_uppercase();
        if !"CDEFGAB".contains(step) {
            return None;
        }
        let alter_f: f64 = p.child_parse("alter").unwrap_or(0.0);
        if alter_f.fract().abs() > 1e-6 {
            self.unsupported("microtone", "Microtonal alterations are rounded to the nearest semitone.", index, Some(pid));
        }
        let octave: i8 = p.child_parse("octave")?;
        let tie = |kind: &str| {
            n.children_named("tie").any(|t| t.attr("type") == Some(kind))
                || n.children_named("notations").any(|nt| nt.children_named("tied").any(|t| t.attr("type") == Some(kind)))
        };
        Some(ScoreNote {
            id: String::new(),
            pitch: Pitch { step, alter: alter_f.round().clamp(-3.0, 3.0) as i8, octave },
            tie_start: tie("start"),
            tie_stop: tie("stop"),
            velocity: None,
        })
    }

    fn notations(&mut self, n: &Element, e: &mut ScoreEvent) {
        for nt in n.children_named("notations") {
            for c in &nt.children {
                match c.name.as_str() {
                    "slur" => match c.attr("type") {
                        Some("start") => e.slur_start = true,
                        Some("stop") => e.slur_stop = true,
                        _ => {}
                    },
                    "articulations" => {
                        for a in &c.children {
                            if !e.articulations.contains(&a.name) {
                                e.articulations.push(a.name.clone());
                            }
                        }
                    }
                    "fermata" => {
                        if !e.articulations.iter().any(|a| a == "fermata") {
                            e.articulations.push("fermata".into());
                        }
                    }
                    "tuplet" => {
                        if let Some(t) = e.tuplet.as_mut() {
                            match c.attr("type") {
                                Some("start") => t.start = true,
                                Some("stop") => t.stop = true,
                                _ => {}
                            }
                        }
                    }
                    "ornaments" => {
                        for o in &c.children {
                            if !e.articulations.contains(&o.name) {
                                e.articulations.push(o.name.clone());
                            }
                        }
                    }
                    "arpeggiate" | "glissando" | "slide"
                        if !e.articulations.contains(&c.name) => {
                            e.articulations.push(c.name.clone());
                        }
                    _ => {}
                }
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    /// `<harmony>`: keeps rooted chord symbols. Function/numeral-only harmonies have no root
    /// and are reported as unsupported.
    fn harmony(&mut self, st: &PartState, index: u32, cursor: Ticks, h: &Element, pm: &mut PartMeasure, pid: &str) {
        let offset: i64 = h.child_parse("offset").unwrap_or(0);
        let tick = (cursor + self.ticks(offset, st, index, pid)).max(0);
        let name = |el: Option<&Element>, step: &str, alter: &str| -> Option<PitchName> {
            let el = el?;
            let letter = el.child_text(step)?.trim().chars().next()?.to_ascii_uppercase();
            if !('A'..='G').contains(&letter) {
                return None;
            }
            let alter = el.child_text(alter).and_then(|t| t.trim().parse::<f32>().ok()).unwrap_or(0.0).round().clamp(-2.0, 2.0) as i8;
            Some(PitchName { step: letter, alter })
        };
        let Some(root) = name(h.child("root"), "root-step", "root-alter") else {
            self.unsupported("chordFunction", "Chord symbols without a root (Roman numerals, functions) are not shown.", index, Some(pid));
            return;
        };
        let kind_el = h.child("kind");
        let kind = kind_el.map(|k| k.text.trim().to_string()).filter(|k| !k.is_empty()).unwrap_or_else(|| "major".into());
        let text = kind_el.and_then(|k| k.attr("text")).map(str::to_string);
        let bass = name(h.child("bass"), "bass-step", "bass-alter").filter(|b| *b != root);
        let degrees = h
            .children_named("degree")
            .filter_map(|d| {
                Some(HarmonyDegree {
                    value: d.child_parse("degree-value")?,
                    alter: d.child_text("degree-alter").and_then(|t| t.trim().parse::<f32>().ok()).unwrap_or(0.0).round() as i8,
                    kind: d.child_text("degree-type").unwrap_or("add").trim().to_string(),
                })
            })
            .collect();
        pm.harmonies.push(Harmony { tick, root, kind, text, bass, degrees });
    }

    fn direction(&mut self, first: bool, st: &PartState, index: u32, cursor: Ticks, d: &Element, pm: &mut PartMeasure, pid: &str) {
        let offset: i64 = d.child_parse("offset").unwrap_or(0);
        let tick = (cursor + self.ticks(offset, st, index, pid)).max(0);
        let staff: u8 = d.child_parse("staff").unwrap_or(1);
        for dt in d.children_named("direction-type") {
            for c in &dt.children {
                match c.name.as_str() {
                    "dynamics" => {
                        for dyn_el in &c.children {
                            let text = if dyn_el.name == "other-dynamics" { dyn_el.text.trim().to_string() } else { dyn_el.name.clone() };
                            pm.directions.push(Direction { tick, staff, kind: DirectionKind::Dynamic(text) });
                        }
                    }
                    "words" => {
                        let text = c.text.trim();
                        if !text.is_empty() {
                            pm.directions.push(Direction { tick, staff, kind: DirectionKind::Words(text.to_string()) });
                        }
                    }
                    "wedge" => {
                        if let Some(t) = c.attr("type") {
                            pm.directions.push(Direction { tick, staff, kind: DirectionKind::Wedge(t.to_string()) });
                        }
                    }
                    "metronome" => {
                        let unit = c.child_text("beat-unit").and_then(quarters_of_type);
                        let dots = c.children_named("beat-unit-dot").count() as i32;
                        let per_minute: Option<f64> = c.child_text("per-minute").and_then(|t| t.trim().parse().ok());
                        if let (Some(unit), Some(pm_)) = (unit, per_minute) {
                            let unit = unit * (2.0 - 0.5f64.powi(dots));
                            let text = d
                                .children_named("direction-type")
                                .flat_map(|x| x.children_named("words"))
                                .map(|w| w.text.trim().to_string())
                                .find(|w| !w.is_empty());
                            self.add_tempo(index, tick, pm_ * unit, text, false);
                        }
                    }
                    "segno" | "coda" => self.unsupported(
                        "navigationMark",
                        "Segno and coda jumps are not followed; the score is played straight through after repeats.",
                        index,
                        None,
                    ),
                    _ => {}
                }
            }
        }
        if let Some(s) = d.child("sound") {
            self.sound(index, tick, s, pid);
        }
        let _ = first;
    }

    fn sound(&mut self, index: u32, tick: Ticks, s: &Element, _pid: &str) {
        if let Some(t) = s.attr("tempo").and_then(|t| t.trim().parse::<f64>().ok()) {
            if t > 0.0 {
                self.add_tempo(index, tick, t, None, true);
            }
        }
        for attr in ["dacapo", "dalsegno", "tocoda", "fine"] {
            if s.attr(attr).is_some() {
                self.unsupported(
                    "navigation",
                    "D.C., D.S., To Coda and Fine are not followed; the score is played straight through after repeats.",
                    index,
                    None,
                );
            }
        }
    }

    /// `authoritative`: a `<sound tempo>` replaces a metronome mark at the same place.
    fn add_tempo(&mut self, measure: u32, tick: Ticks, qpm: f64, text: Option<String>, authoritative: bool) {
        if !(qpm.is_finite() && qpm > 1.0 && qpm < 1000.0) {
            return;
        }
        if let Some(t) = self.tempo.iter_mut().find(|t| t.0 == measure && t.1 == tick) {
            if authoritative {
                t.2 = qpm;
            }
            if t.3.is_none() {
                t.3 = text;
            }
            return;
        }
        self.tempo.push((measure, tick, qpm, text));
    }

    fn barline(&mut self, first: bool, st: &mut PartState, index: u32, b: &Element, _pid: &str) {
        let location = b.attr("location").unwrap_or("right");
        let info = &mut self.measures[index as usize];
        if location == "right" {
            match b.child_text("bar-style") {
                Some("light-light") => info.end_bar = Some(BarStyle::Double),
                Some("light-heavy") => info.end_bar = Some(BarStyle::Final),
                _ => {}
            }
        }
        if let Some(r) = b.child("repeat") {
            match r.attr("direction") {
                Some("forward") => info.repeat_start = true,
                Some("backward") => {
                    let times: u8 = r.attr("times").and_then(|t| t.parse().ok()).unwrap_or(2);
                    info.repeat_end = Some(times.clamp(2, 16));
                }
                _ => {}
            }
        }
        if !first {
            return;
        }
        if let Some(e) = b.child("ending") {
            let numbers: Vec<u8> = e
                .attr("number")
                .unwrap_or("")
                .split([',', ' '])
                .filter_map(|n| n.trim().parse().ok())
                .collect();
            match e.attr("type") {
                Some("start") if location != "right" || st.ending.is_none() => {
                    st.ending = Some(if numbers.is_empty() { vec![1] } else { numbers });
                }
                Some("stop") | Some("discontinue") => {
                    if st.ending.is_none() && !numbers.is_empty() {
                        st.ending = Some(numbers);
                    }
                    st.ending_closes = true;
                }
                _ => {}
            }
        }
    }

    fn finish(mut self) -> Result<ImportOutput, ImportError> {
        // Measure starts, and full-measure length for empty measures.
        let mut start = 0;
        for m in &mut self.measures {
            if m.duration == 0 {
                m.duration = m.time.measure_ticks();
            }
            m.start = start;
            start += m.duration;
        }
        // A first measure shorter than its time signature is a pickup.
        if let Some(m0) = self.measures.first() {
            if m0.duration < m0.time.measure_ticks() && !m0.implicit {
                self.measures[0].implicit = true;
            }
        }
        let mut tempo: Vec<TempoMark> = self
            .tempo
            .iter()
            .map(|(m, off, qpm, text)| TempoMark { tick: self.measures[*m as usize].start + off, qpm: *qpm, text: text.clone() })
            .collect();
        tempo.sort_by_key(|t| t.tick);
        tempo.dedup_by(|b, a| a.tick == b.tick);
        if tempo.is_empty() {
            self.warnings.push(ImportIssue {
                code: "noTempo".into(),
                message: format!("The score has no tempo marking; {DEFAULT_QPM} quarter notes per minute is assumed."),
                measure: None,
                part: None,
            });
        }
        if self.metadata.title.is_empty() {
            self.metadata.title = "Untitled score".into();
        }
        Ok(ImportOutput {
            score: Score {
                format_version: SCORE_FORMAT_VERSION,
                metadata: self.metadata,
                measures: self.measures,
                parts: self.parts,
                tempo,
                unsupported: self.unsupported,
                markers: Vec::new(),
            },
            warnings: self.warnings,
        })
    }
}

#[derive(Default)]
struct PartState {
    divisions: i64,
    key: KeySignature,
    time: TimeSignature,
    ending: Option<Vec<u8>>,
    ending_closes: bool,
    transpose_set: bool,
}

impl Default for TimeSignature {
    fn default() -> Self {
        Self::COMMON
    }
}

/// Quarter-note length of a `<type>` / `<beat-unit>` value.
pub fn quarters_of_type(t: &str) -> Option<f64> {
    Some(match t.trim() {
        "maxima" => 32.0,
        "long" => 16.0,
        "breve" => 8.0,
        "whole" => 4.0,
        "half" => 2.0,
        "quarter" => 1.0,
        "eighth" => 0.5,
        "16th" => 0.25,
        "32nd" => 0.125,
        "64th" => 0.0625,
        "128th" => 0.03125,
        "256th" => 0.015625,
        _ => return None,
    })
}

/// Files often mark only the first and last note of a tuplet; fill the bracket ends
/// per voice when they are missing.
fn mark_tuplet_brackets(events: &mut [ScoreEvent]) {
    let has_marks = events.iter().any(|e| e.tuplet.is_some_and(|t| t.start || t.stop));
    if has_marks {
        return;
    }
    // Group consecutive tuplet events per voice in file order into groups of `actual`.
    let mut voices: Vec<u8> = events.iter().map(|e| e.voice).collect();
    voices.sort_unstable();
    voices.dedup();
    for v in voices {
        let mut run = 0u16;
        let idx: Vec<usize> = (0..events.len()).filter(|&i| events[i].voice == v && !events[i].grace).collect();
        for (k, &i) in idx.iter().enumerate() {
            if events[i].tuplet.is_none() {
                run = 0;
                continue;
            }
            let t = events[i].tuplet.as_mut().map(|tt| {
                if run == 0 {
                    tt.start = true;
                }
                *tt
            });
            run += 1;
            let next_is_tuplet = idx.get(k + 1).is_some_and(|&j| events[j].tuplet.is_some());
            if run >= t.map(|x| x.actual).unwrap_or(3) || !next_is_tuplet {
                if let Some(tt) = events[i].tuplet.as_mut() {
                    tt.stop = true;
                }
                run = 0;
            }
        }
    }
}
