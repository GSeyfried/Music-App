// Key-aware diatonic chords for the chord strips (REFERENCE_CHECK_EDITOR_LOOPS.md §B).
// Seven strips, one per scale degree of the song key (`Song.keyRoot`, `Song.keyMinor`):
// function + name ("I · C", "ii · Dm"), played as ordinary simultaneous notes, so the
// piano roll needs no chord object. No audio here.

import Foundation

/// Chord type applied to every strip (`songBuilder.chords.variant`).
enum ChordVariant: String, CaseIterable, Identifiable {
    case triad, seventh, sus2, sus4
    var id: String { rawValue }
    var label: String {
        switch self {
        case .triad: "Triad"
        case .seventh: "7th"
        case .sus2: "sus2"
        case .sus4: "sus4"
        }
    }
}

struct DiatonicChord: Identifiable, Equatable {
    /// Scale degree 0…6.
    let degree: Int
    /// Roman numeral: upper case major, lower case minor, ° diminished ("vii°").
    let numeral: String
    /// Chord name in the key's spelling ("Dm", "B♭maj7", "Bdim").
    let name: String
    /// Root pitch class 0…11.
    let rootPc: Int
    /// MIDI notes to play, low to high.
    let notes: [Int]
    var id: Int { degree }
}

enum Chords {
    static let majorScale = [0, 2, 4, 5, 7, 9, 11]
    static let minorScale = [0, 2, 3, 5, 7, 8, 10]
    static let sharpNames = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]
    static let flatNames = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"]
    private static let numerals = ["i", "ii", "iii", "iv", "v", "vi", "vii"]

    /// Keys written with flats: F, B♭, E♭, A♭, D♭ major (and their relative minors).
    static func usesFlats(root: Int, minor: Bool) -> Bool {
        let relativeMajor = ((minor ? root + 3 : root) % 12 + 12) % 12
        return [5, 10, 3, 8, 1].contains(relativeMajor)
    }

    static func name(_ pc: Int, flats: Bool) -> String {
        (flats ? flatNames : sharpNames)[((pc % 12) + 12) % 12]
    }

    static func keyName(root: Int, minor: Bool) -> String {
        "\(name(root, flats: usesFlats(root: root, minor: minor))) \(minor ? "minor" : "major")"
    }

    /// The seven diatonic chords of the key. `center` is the MIDI note the voicing gathers
    /// around ("close": the inversion nearest to it; "root": root position, root in its octave).
    static func diatonic(root: Int, minor: Bool, variant: ChordVariant, center: Int, closeVoicing: Bool) -> [DiatonicChord] {
        let scale = minor ? minorScale : majorScale
        let flats = usesFlats(root: root, minor: minor)
        func degreePc(_ i: Int) -> Int { (root + scale[i % 7] + 12 * (i / 7)) }
        return (0..<7).map { d in
            let r = degreePc(d)
            let third = degreePc(d + 2) - r, fifth = degreePc(d + 4) - r, seventh = degreePc(d + 6) - r
            let quality: String
            switch (third, fifth) {
            case (4, 7): quality = "maj"
            case (3, 6): quality = "dim"
            case (4, 8): quality = "aug"
            default: quality = "min"
            }
            let definitionId: String
            switch variant {
            case .triad:
                definitionId = quality == "maj" ? "major" : quality == "min" ? "minor" : quality == "dim" ? "diminished" : "augmented"
            case .seventh:
                switch (quality, seventh) {
                case ("maj", 11): definitionId = "major-7"
                case ("maj", _): definitionId = "dominant-7"
                case ("dim", 10): definitionId = "half-diminished-7"
                case ("dim", _): definitionId = "diminished-7"
                default: definitionId = "minor-7"
                }
            case .sus2: definitionId = "sus2"
            case .sus4: definitionId = "sus4"
            }
            // The desktop Library, recognizer and Pocket strips share these formulas.
            let definition = GeneratedChordCatalog.byId[definitionId]!
            let intervals = definition.semitoneIntervals
            let suffix = definition.symbolSuffix.replacingOccurrences(of: "b", with: "♭")
            var numeral = numerals[d]
            if quality == "maj" || quality == "aug" { numeral = numeral.uppercased() }
            if quality == "dim" { numeral += "°" }
            if quality == "aug" { numeral += "+" }
            let pcs = intervals.map { r + $0 }
            return DiatonicChord(degree: d, numeral: numeral, name: name(r, flats: flats) + suffix,
                                 rootPc: ((r % 12) + 12) % 12, notes: voice(pcs, center: center, close: closeVoicing))
        }
    }

    /// Place chord tones (as semitone offsets above an arbitrary root) near `center`.
    static func voice(_ tones: [Int], center: Int, close: Bool) -> [Int] {
        guard let first = tones.first else { return [] }
        let octaveBase = center - 6 // octave starting a tritone below the centre
        if !close {
            // Root position with the root inside [octaveBase, octaveBase + 11].
            let rootMidi = octaveBase + ((first - octaveBase) % 12 + 12) % 12
            return tones.map { rootMidi + ($0 - first) }
        }
        // Every inversion of the closed chord; keep the one whose average is nearest the centre.
        let rel = tones.map { $0 - first }
        var best: [Int] = []
        var bestDist = Double.infinity
        for inv in 0..<rel.count {
            let rotated = (0..<rel.count).map { i -> Int in
                let j = (i + inv) % rel.count
                return rel[j] + (i + inv >= rel.count ? 12 : 0)
            }
            for octave in -2...2 {
                let root = octaveBase + ((first - octaveBase) % 12 + 12) % 12 + octave * 12
                let notes = rotated.map { root + $0 }
                let avg = Double(notes.reduce(0, +)) / Double(notes.count)
                let dist = abs(avg - Double(center))
                if dist < bestDist - 1e-9 { bestDist = dist; best = notes }
            }
        }
        return best.sorted()
    }
}
