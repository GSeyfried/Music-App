// Chord shortcuts for the touch piano (REFERENCE_CHECK_EDITOR_LOOPS.md §B): seven
// key-aware diatonic strips for the song key, each showing its function and name
// ("I · C", "ii · Dm"). A strip plays every chord note on touch-down and releases
// them on lift (UIKit TouchDownSurface, so chords start on first contact). The
// lower part of a strip adds the root an octave down. Recorded as ordinary notes.

import SwiftUI

struct ChordStrips: View {
    @EnvironmentObject private var store: SongStore
    @EnvironmentObject private var settings: PocketSettings
    let part: Part

    private var tint: Color { settings.partColor(.melody) }

    var body: some View {
        let song = store.song
        let center = (settings.keyboardOctave.clamped(1, 7) + 1) * 12 + 6
        let chords = Chords.diatonic(root: song.keyRoot, minor: song.keyMinor, variant: settings.chordVariant,
                                     center: center, closeVoicing: settings.chordVoicing != "root")
        HStack(spacing: 5) {
            ForEach(chords) { chord in
                ChordStrip(chord: chord, tint: tint, bassZone: settings.chordBassZone,
                           down: { notes in for m in notes { store.keyDown(m) }; Haptics.key(settings) },
                           up: { notes in for m in notes { store.keyUp(m) } })
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Chords in \(Chords.keyName(root: song.keyRoot, minor: song.keyMinor))")
    }
}

struct ChordStrip: View {
    @Environment(\.isSnapshot) private var isSnapshot
    let chord: DiatonicChord
    let tint: Color
    let bassZone: Bool
    let down: ([Int]) -> Void
    let up: ([Int]) -> Void

    /// Which zone is held (chord or chord + bass) and the exact notes sent, so the release
    /// matches even if the key or octave changed meanwhile.
    @State private var held: (bass: Bool, notes: [Int])?

    private var bassNote: Int {
        let low = chord.notes.min() ?? 60
        return low - ((low - chord.rootPc) % 12 + 12) % 12 - 12
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 14, style: .continuous)
        let lit = held != nil
        VStack(spacing: 0) {
            zone(bass: false) {
                VStack(spacing: 4) {
                    Text(chord.numeral)
                        .font(.system(size: 19, weight: .heavy, design: .serif))
                        .minimumScaleFactor(0.6)
                    Text(chord.name)
                        .font(.system(size: 13, weight: .bold, design: .rounded))
                        .minimumScaleFactor(0.6)
                        .opacity(0.85)
                }
                .lineLimit(1)
                .padding(.horizontal, 2)
            }
            if bassZone {
                Rectangle().fill(lit ? Color.white.opacity(0.35) : Color.pocketStroke).frame(height: 1)
                zone(bass: true) {
                    VStack(spacing: 1) {
                        Image(systemName: "plus").font(.system(size: 9, weight: .heavy))
                        Text("bass").font(.system(size: 10, weight: .bold, design: .rounded))
                    }
                    .opacity(0.75)
                }
                .frame(height: 46)
            }
        }
        .foregroundStyle(lit ? Color.white : Color.primary)
        .background(shape.fill(lit ? AnyShapeStyle(tint) : AnyShapeStyle(Color.pocketRaised)))
        .overlay(shape.strokeBorder(lit ? Color.white.opacity(0.9) : Color.pocketStroke, lineWidth: lit ? 2 : 1))
        .scaleEffect(lit ? 0.97 : 1)
        .animation(.easeOut(duration: 0.1), value: lit)
        .onDisappear { release() }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(chord.numeral), \(chord.name.replacingOccurrences(of: "♭", with: " flat").replacingOccurrences(of: "♯", with: " sharp"))")
        .accessibilityAddTraits([.isButton, .playsSound])
        .accessibilityAction { down(chord.notes); up(chord.notes) }
        .accessibilityAction(named: "Play with bass") { let n = [bassNote] + chord.notes; down(n); up(n) }
    }

    private func zone<C: View>(bass: Bool, @ViewBuilder _ label: () -> C) -> some View {
        ZStack {
            Rectangle().fill(held?.bass == bass ? Color.white.opacity(0.14) : .clear)
            label()
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .contentShape(Rectangle())
        .overlay {
            if !isSnapshot {
                TouchDownSurface(
                    down: {
                        guard held == nil else { return }
                        let notes = bass ? [bassNote] + chord.notes : chord.notes
                        held = (bass, notes)
                        down(notes) // straight from touchesBegan
                    },
                    up: { release() })
            }
        }
    }

    private func release() {
        guard let h = held else { return }
        held = nil
        up(h.notes)
    }
}

/// Song key: 12 roots and major/minor. Used from the chords dock and Song settings.
struct KeyPicker: View {
    @EnvironmentObject private var store: SongStore
    @EnvironmentObject private var settings: PocketSettings

    var body: some View {
        let song = store.song
        let flats = Chords.usesFlats(root: song.keyRoot, minor: song.keyMinor)
        VStack(alignment: .leading, spacing: 8) {
            Segments(options: [false, true], selection: song.keyMinor, label: { $0 ? "Minor" : "Major" }, height: 34, fill: true) { minor in
                Haptics.tick(settings)
                store.edit { $0.keyMinor = minor }
            }
            .accessibilityLabel("Scale")
            VStack(spacing: 6) {
                ForEach(0..<2, id: \.self) { row in
                    HStack(spacing: 6) {
                        ForEach(0..<6, id: \.self) { col in
                            let pc = row * 6 + col
                            let on = pc == song.keyRoot
                            Button {
                                Haptics.tick(settings)
                                store.edit { $0.keyRoot = pc }
                            } label: {
                                Text(Chords.name(pc, flats: flats))
                                    .font(.subheadline.weight(.bold))
                                    .foregroundStyle(on ? Color.white : Color.primary)
                                    .frame(maxWidth: .infinity, minHeight: 40)
                                    .background(RoundedRectangle(cornerRadius: 10, style: .continuous)
                                        .fill(on ? AnyShapeStyle(Color.indigo) : AnyShapeStyle(Color.pocketRaised)))
                                    .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous)
                                        .strokeBorder(on ? Color.white.opacity(0.8) : .clear, lineWidth: 2))
                                    .frame(minHeight: 44)
                                    .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                            .accessibilityLabel("Key root \(Chords.name(pc, flats: flats))")
                            .accessibilityAddTraits(on ? .isSelected : [])
                        }
                    }
                }
            }
        }
    }
}

/// Popover around KeyPicker, for the chords dock.
struct KeyPopover: View {
    @EnvironmentObject private var store: SongStore
    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Song key: \(Chords.keyName(root: store.song.keyRoot, minor: store.song.keyMinor))")
                .font(.subheadline.weight(.semibold))
            KeyPicker()
        }
        .padding(16)
        .frame(width: 320)
    }
}
