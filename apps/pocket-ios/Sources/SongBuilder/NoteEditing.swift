// Note-editor operations on the song (piano roll, REFERENCE_CHECK_EDITOR_LOOPS.md §A).
// All edits write the note's *raw* beat; notes that aren't touched keep their
// performed timing. Views call these through `store.edit` so each is one undo step.

import Foundation

/// Editor snap choices (Off / 1/16 / 1/8 / 1/4; 1/8 triplet when the song grid is triplet).
enum EditorSnap: String, CaseIterable, Identifiable {
    case off, sixteenth, eighth, triplet, quarter
    var id: String { rawValue }
    var label: String {
        switch self {
        case .off: "Off"
        case .sixteenth: "1/16"
        case .eighth: "1/8"
        case .triplet: "1/8T"
        case .quarter: "1/4"
        }
    }
    /// Step in beats (0 = no snap).
    var step: Double {
        switch self {
        case .off: 0
        case .sixteenth: 0.25
        case .eighth: 0.5
        case .triplet: 1.0 / 3
        case .quarter: 1
        }
    }
    static func from(_ grid: Grid) -> EditorSnap {
        switch grid {
        case .quarter: .quarter
        case .eighth: .eighth
        case .triplet: .triplet
        case .sixteenth: .sixteenth
        }
    }
    /// The setting's starting snap ("song" follows the song grid).
    static func initial(setting: String, grid: Grid) -> EditorSnap {
        EditorSnap(rawValue: setting) ?? from(grid)
    }
}

extension Song {
    func barsOf(partId: Int) -> Int { parts.first { $0.id == partId }.map(barsOf) ?? bars }

    func note(_ partId: Int, _ noteId: Int) -> MelodyNote? {
        parts.first { $0.id == partId }?.notes.first { $0.id == noteId }
    }

    mutating func updateNote(_ partId: Int, _ noteId: Int, _ change: (inout MelodyNote) -> Void) {
        update(partId) { p in
            guard let i = p.notes.firstIndex(where: { $0.id == noteId }) else { return }
            change(&p.notes[i])
        }
    }

    mutating func removeNote(_ partId: Int, _ noteId: Int) {
        update(partId) { $0.notes.removeAll { $0.id == noteId } }
    }

    /// Set a note's start, length and pitch (raw beat, wrapped into the track).
    mutating func setNote(_ partId: Int, _ noteId: Int, beat: Double, length: Double, midi: Int) {
        let L = beatsOf(partId: partId), spb = secondsPerBeat
        updateNote(partId, noteId) {
            $0.beat = Song.wrap(beat, L)
            $0.length = length
            $0.midi = midi.clamped(0, 127)
            $0.taperMs = Song.clampTaper($0.taperMs, length: length, secondsPerBeat: spb)
        }
    }

    /// Move the end back to the closest beat boundary before it that is still after the start;
    /// if that would erase the note, make it one grid step long.
    static func shortenedToBeat(start: Double, length: Double, gridStep: Double) -> Double {
        let end = start + length
        var boundary = (end - 1e-6).rounded(.down)
        if boundary >= end - 1e-6 { boundary -= 1 }
        if boundary > start + 1e-6 { return boundary - start }
        return min(length, max(gridStep, 1e-3))
    }

    /// A taper is at most half the note's sounding time.
    static func clampTaper(_ ms: Double, length: Double, secondsPerBeat: Double) -> Double {
        max(0, min(ms, length * secondsPerBeat * 1000 / 2))
    }
}
