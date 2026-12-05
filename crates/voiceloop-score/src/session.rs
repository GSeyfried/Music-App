//! A score practice session: one score, one selection, one mode. Every
//! practice mode is a configuration of this one type (see
//! `docs/projects/score-library/README.md`): Free following and Wait mode
//! are [`FollowMode`]s, loop practice is a measure range with
//! `loop_enabled`, and the remaining modes add evaluation rules on top of the
//! same expected sequence and performance events.

use serde::{Deserialize, Serialize};

use crate::evaluate::{evaluate, Evaluation, Summary};
use crate::follow::{FollowConfig, FollowMode, FollowUpdate, PassStart, PerformedNote, ScoreFollower};
use crate::model::Score;
use crate::perf::{InputSource, PerformanceEvent};
use crate::timeline::{expected_sequence, occurrences_in_range, performance_order, ExpectedSequence, PartSelection};

pub const SESSION_FORMAT_VERSION: u32 = 1;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SessionSpec {
    pub work_id: String,
    pub arrangement_id: String,
    pub selection: PartSelection,
    /// Written measure indices `[first, last]`, inclusive. `None` = the whole piece.
    pub range: Option<(u32, u32)>,
    pub follow: FollowConfig,
    /// Playback / metronome tempo as a percentage of the score's (recorded for history).
    pub tempo_percent: f32,
}

impl Default for SessionSpec {
    fn default() -> Self {
        Self {
            work_id: String::new(),
            arrangement_id: String::new(),
            selection: PartSelection::default(),
            range: None,
            follow: FollowConfig::default(),
            tempo_percent: 100.0,
        }
    }
}

#[derive(Debug, thiserror::Error, PartialEq)]
pub enum SessionError {
    #[error("the selected part has no notes to play in this range")]
    NothingToPlay,
    #[error("measure range {0}..={1} is outside the score")]
    BadRange(u32, u32),
}

pub struct PracticeSession {
    pub spec: SessionSpec,
    pub expected: ExpectedSequence,
    follower: ScoreFollower,
    started_ms: u64,
    sources: Vec<InputSource>,
}

impl PracticeSession {
    pub fn new(score: &Score, spec: SessionSpec, now_ms: u64) -> Result<Self, SessionError> {
        let all = performance_order(&score.measures);
        let occurrences = match spec.range {
            Some((a, b)) => {
                if a > b || b as usize >= score.measures.len() {
                    return Err(SessionError::BadRange(a, b));
                }
                occurrences_in_range(&all, a, b)
            }
            None => all,
        };
        let expected = expected_sequence(score, &spec.selection, &occurrences);
        if expected.events.is_empty() {
            return Err(SessionError::NothingToPlay);
        }
        let follower = ScoreFollower::new(spec.follow, &expected.events);
        Ok(Self { spec, expected, follower, started_ms: now_ms, sources: Vec::new() })
    }

    pub fn push(&mut self, event: &PerformanceEvent) {
        if !self.sources.contains(&event.source) {
            self.sources.push(event.source);
        }
        self.follower.push(event);
    }

    pub fn tick(&mut self, now: f64) {
        self.follower.tick(now);
    }

    pub fn drain_updates(&mut self) -> Vec<FollowUpdate> {
        self.follower.drain_updates()
    }

    pub fn cursor(&self) -> usize {
        self.follower.cursor()
    }

    pub fn follower(&self) -> &ScoreFollower {
        &self.follower
    }

    /// Continue from the first expected event of written measure `measure`
    /// (its first occurrence in the session's sequence).
    pub fn reposition_to_measure(&mut self, measure: u32) -> bool {
        match self.expected.events.iter().position(|e| e.measure == measure) {
            Some(i) => {
                self.follower.reposition(i);
                true
            }
            None => false,
        }
    }

    pub fn reposition_to_event(&mut self, index: usize) {
        self.follower.reposition(index);
    }

    /// End the session and evaluate it.
    pub fn finish(mut self, id: String, now_ms: u64) -> SessionRecord {
        self.follower.finish();
        let evaluation = evaluate(
            self.follower.config(),
            &self.expected.events,
            self.follower.performed(),
            self.follower.passes(),
        );
        SessionRecord {
            format_version: SESSION_FORMAT_VERSION,
            id,
            started_ms: self.started_ms,
            ended_ms: now_ms,
            duration_s: now_ms.saturating_sub(self.started_ms) as f64 / 1000.0,
            spec: self.spec,
            sources: self.sources,
            expected_events: self.expected.events.len() as u32,
            evaluation,
            performed: self.follower.performed().to_vec(),
            passes: self.follower.passes().to_vec(),
        }
    }
}

/// A finished session as stored in the library (`sessions/<id>.json`).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionRecord {
    pub format_version: u32,
    pub id: String,
    pub started_ms: u64,
    pub ended_ms: u64,
    /// Wall-clock length of the session.
    pub duration_s: f64,
    pub spec: SessionSpec,
    pub sources: Vec<InputSource>,
    pub expected_events: u32,
    pub evaluation: Evaluation,
    pub performed: Vec<PerformedNote>,
    pub passes: Vec<PassStart>,
}

impl SessionRecord {
    pub fn summary(&self) -> SessionSummary {
        SessionSummary {
            id: self.id.clone(),
            arrangement_id: self.spec.arrangement_id.clone(),
            started_ms: self.started_ms,
            duration_s: self.duration_s,
            mode: self.spec.follow.mode,
            range: self.spec.range,
            part_id: self.spec.selection.part_id.clone(),
            passes: self.evaluation.passes.len() as u32,
            summary: self.evaluation.summary.clone(),
        }
    }
}

/// History list entry.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionSummary {
    pub id: String,
    pub arrangement_id: String,
    pub started_ms: u64,
    pub duration_s: f64,
    pub mode: FollowMode,
    pub range: Option<(u32, u32)>,
    pub part_id: String,
    pub passes: u32,
    pub summary: Summary,
}
