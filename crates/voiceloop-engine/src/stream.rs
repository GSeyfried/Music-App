//! Stream plumbing shared by the input stream (`capture.rs`) and the output
//! stream (`looper/io.rs`): resolving the stream config, dispatching on the
//! device's sample format, watching callback timestamps for xruns, and the
//! error callback. What each stream does with its samples stays in its file.
//!
//! [`CallbackClock::observe`] and the closure from [`error_callback`] run on
//! the realtime thread: no allocation, locking, logging, or I/O.

use std::sync::Arc;

use crate::clock::{StreamStats, XrunDetector};
use crate::devices;

/// A device's supported config turned into the config a stream opens with.
pub struct StreamSetup {
    pub config: cpal::StreamConfig,
    pub sample_format: cpal::SampleFormat,
    /// Buffer size requested from the device (`None` = device default).
    pub requested_buffer_size: Option<u32>,
}

/// Apply a requested buffer size (clamped to what the device supports).
pub fn stream_setup(supported: cpal::SupportedStreamConfig, buffer_size: Option<u32>) -> StreamSetup {
    let sample_format = supported.sample_format();
    let (buffer, _clamped) = devices::buffer_size_for(buffer_size, supported.buffer_size());
    let mut config: cpal::StreamConfig = supported.into();
    config.buffer_size = buffer;
    let requested_buffer_size = match config.buffer_size {
        cpal::BufferSize::Fixed(n) => Some(n),
        cpal::BufferSize::Default => None,
    };
    StreamSetup { config, sample_format, requested_buffer_size }
}

/// Call `$build::<T>(args…)` for the sample type matching `$format`, from the
/// listed formats only; any other format is `EngineError::UnsupportedFormat`.
macro_rules! build_for_format {
    ($format:expr, $build:ident $args:tt, [$($variant:ident => $ty:ty),+ $(,)?]) => {{
        match $format {
            $(cpal::SampleFormat::$variant => $build::<$ty> $args,)+
            other => Err($crate::error::EngineError::UnsupportedFormat(other.to_string())),
        }
    }};
}
pub(crate) use build_for_format;

/// Per-stream callback timing: the first callback's timestamp and the xrun
/// detector. Lives inside the callback closure (created before the stream).
#[derive(Default)]
pub struct CallbackClock {
    origin: Option<cpal::StreamInstant>,
    xrun: XrunDetector,
}

impl CallbackClock {
    /// Record this callback's hardware timestamp and publish any time the
    /// backend skipped (an xrun) to `stats`. Realtime-safe.
    #[inline]
    pub fn observe(&mut self, callback: cpal::StreamInstant, frames: usize, sample_rate: u32, stats: &StreamStats) {
        let origin = *self.origin.get_or_insert(callback);
        if let Some(cb) = callback.checked_duration_since(origin) {
            if let Some(lost) = self.xrun.observe(cb.as_nanos() as u64, frames, sample_rate) {
                stats.on_discontinuity(lost);
            }
        }
    }
}

/// The stream error callback: stores a `clock::STREAM_*` code only. It may run
/// on the realtime thread (CPAL on CoreAudio reports timestamp failures from
/// inside the data callback), so the message is formatted on the control thread.
pub fn error_callback(stats: Arc<StreamStats>) -> impl FnMut(cpal::Error) + Send + 'static {
    move |err| stats.on_stream_error(devices::stream_error_code(err))
}
