// Track options: opened by long-pressing a part card (or its More button).
// Track loop length (1/2/3/4/6/8 bars or Follow song) plus Edit notes,
// Duplicate, Clear and Delete. A sheet rather than a confirmation dialog so the
// loop-length choice is one tap and every option is visible at once.

import SwiftUI

struct TrackOptionsSheet: View {
    @EnvironmentObject private var store: SongStore
    @EnvironmentObject private var settings: PocketSettings
    @Environment(\.dismiss) private var dismiss
    let partId: Int
    /// "Edit notes" (melody tracks): the card opens the editor once this sheet has closed.
    var editNotes: () -> Void = {}

    var body: some View {
        if let part = store.song.parts.first(where: { $0.id == partId }) {
            content(part)
        } else {
            Color.clear.onAppear { dismiss() }
        }
    }

    private func content(_ part: Part) -> some View {
        let song = store.song
        let tint = settings.partColor(part.kind)
        return VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 12) {
                ZStack {
                    RoundedRectangle(cornerRadius: 12, style: .continuous).fill(tint)
                    Image(systemName: part.systemImage).font(.system(size: 18, weight: .bold)).foregroundStyle(.white)
                }
                .frame(width: 42, height: 42)
                .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 1) {
                    Text(part.name).font(.system(.title3, design: .rounded).weight(.bold)).lineLimit(1)
                    Text("Track options").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                }
                Spacer()
                Button { dismiss() } label: { ChipLabel(text: "Done", tint: .indigo, active: true) }
                    .buttonStyle(PressScale())
            }

            VStack(alignment: .leading, spacing: 8) {
                Label("Track loop", systemImage: "repeat")
                    .font(.footnote.weight(.bold)).textCase(.uppercase).foregroundStyle(.secondary)
                Segments(options: [Int?.none] + Song.trackLengths.map { Optional($0) }, selection: part.loopBars,
                         label: { $0.map(String.init) ?? "Song" }, height: 38, fill: true) { bars in
                    Haptics.tick(settings)
                    store.edit { $0.setTrackBars(partId, bars) }
                }
                .accessibilityLabel("Track loop length in bars")
                Text(loopHelp(part, song))
                    .font(.footnote).foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .pocketCard(padding: 12)

            VStack(spacing: 0) {
                if part.kind == .melody {
                    action("Edit notes", "pianokeys.inverse", detail: "Piano roll: move, stretch, add and taper notes") { editNotes() }
                    divider
                }
                action("Duplicate", "plus.square.on.square") {
                    store.edit { $0.duplicatePart(partId) }
                    dismiss()
                }
                if part.eventCount > 0 {
                    divider
                    action("Clear \(part.kind == .drums ? "hits" : "notes")", "eraser") {
                        store.edit { $0.update(partId) { $0.hits.removeAll(); $0.notes.removeAll() } }
                        dismiss()
                    }
                }
                divider
                action("Delete track", "trash", destructive: true) {
                    dismiss()
                    withAnimation(.spring(response: 0.4)) { store.deletePart(partId) }
                }
            }
            .pocketCard(padding: 4)

            Text("Undo brings back a cleared or deleted track.")
                .font(.caption).foregroundStyle(.secondary)
                .frame(maxWidth: .infinity, alignment: .center)
            Spacer(minLength: 0)
        }
        .padding(20)
        .background(PocketBackground().ignoresSafeArea())
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }

    private func loopHelp(_ part: Part, _ song: Song) -> String {
        let n = song.barsOf(part)
        let repeats = part.loopBars == nil ? "Follows the song: \(n) \(n == 1 ? "bar" : "bars")." : "Repeats every \(n) \(n == 1 ? "bar" : "bars")."
        return "\(repeats) Full phrase: \(song.phraseBars) \(song.phraseBars == 1 ? "bar" : "bars"). Shorter drops what falls outside; Undo brings it back."
    }

    private var divider: some View {
        Rectangle().fill(Color.pocketStroke).frame(height: 1).padding(.leading, 52)
    }

    private func action(_ title: String, _ icon: String, detail: String? = nil, destructive: Bool = false, _ run: @escaping () -> Void) -> some View {
        Button(action: run) {
            HStack(spacing: 12) {
                Image(systemName: icon)
                    .font(.system(size: 16, weight: .semibold))
                    .frame(width: 28)
                VStack(alignment: .leading, spacing: 1) {
                    Text(title).font(.body.weight(.semibold))
                    if let detail { Text(detail).font(.caption).foregroundStyle(.secondary) }
                }
                Spacer(minLength: 0)
            }
            .foregroundStyle(destructive ? Color.red : Color.primary)
            .padding(.horizontal, 12)
            .frame(minHeight: 52)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
