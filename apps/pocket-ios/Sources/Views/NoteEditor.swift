// Full-screen piano-roll note editor for one melody track
// (REFERENCE_CHECK_EDITOR_LOOPS.md §A). Opened by long-pressing a measure in the
// note strip (focused on that measure) or from the track options.
//
// Gestures (UIKit recognizers, so their priority is explicit):
//   one-finger drag on the background or an unselected note → scroll
//   two fingers → pan + zoom (horizontal spread zooms time, vertical spread pitch)
//   tap a note → select + audition; tap empty → deselect / close the menu
//   drag a selected note → move in time and pitch; drag its handles → start / end
//   long-press empty → add a note there (snapped); long-press a note → its menu:
//     Add note, Remove, Shorten to nearest beat, Taper…
// Every edit is one `store.edit` (undoable) and writes the note's raw beat. Removing a
// note never moves the view.

import SwiftUI
import UIKit

struct NoteEditorView: View {
    @EnvironmentObject private var store: SongStore
    @EnvironmentObject private var settings: PocketSettings
    @Environment(\.dismiss) private var dismiss
    @Environment(\.isSnapshot) private var isSnapshot

    let partId: Int
    let focusBar: Int

    @State private var snap: EditorSnap
    /// Pitch rows shown, fixed for the session so the view never jumps.
    @State private var lo: Int
    @State private var hi: Int
    /// nil until the first gesture: then derived from the view size (focus bar, visible bars).
    @State private var zoomX: CGFloat?
    @State private var rowH: CGFloat
    @State private var offset: CGPoint?
    @State private var rollSize: CGSize = .zero
    @State private var selected: Int?
    @State private var menu: NoteMenu?
    @State private var drag: NoteDrag?
    @State private var pan: PanState?
    @State private var pinch: PinchState?

    struct NoteMenu: Equatable { let noteId: Int; var taper = false }

    private enum DragMode { case move, start, end }
    private struct NoteDrag {
        let noteId: Int
        let mode: DragMode
        /// The note as drawn when the drag began (start at its played position).
        let start: Double, length: Double, midi: Int
        var newStart: Double, newLength: Double, newMidi: Int
    }
    private enum PanState {
        case scroll(from: CGPoint)
        case note(startOffset: CGPoint, location: CGPoint, translation: CGSize)
    }
    private struct PinchState { let zoom: CGFloat; let rowH: CGFloat; let anchorBeat: Double; let anchorRow: Double }

    private let keyColumnW: CGFloat = 46
    private let rulerH: CGFloat = 26

    init(partId: Int, focusBar: Int, song: Song, settings: PocketSettings, selected: Int? = nil, menu: NoteMenu? = nil) {
        self.partId = partId
        self.focusBar = focusBar
        _snap = State(initialValue: EditorSnap.initial(setting: settings.editorSnap, grid: song.grid))
        let range = NoteEditorView.pitchRange(song.parts.first { $0.id == partId }?.notes ?? [],
                                              keyboardBase: (settings.keyboardOctave.clamped(1, 7) + 1) * 12,
                                              span: settings.editorPitchSpan)
        _lo = State(initialValue: range.lowerBound)
        _hi = State(initialValue: range.upperBound)
        _rowH = State(initialValue: CGFloat(settings.editorRowPt))
        _selected = State(initialValue: selected)
        _menu = State(initialValue: menu)
    }

    /// Rows around the notes (and the keyboard octave), at least `span` semitones.
    static func pitchRange(_ notes: [MelodyNote], keyboardBase: Int, span: Int) -> ClosedRange<Int> {
        let pitches = notes.map(\.midi) + [keyboardBase, keyboardBase + 11]
        var lo = (pitches.min() ?? 60) - 5, hi = (pitches.max() ?? 71) + 5
        if hi - lo + 1 < span {
            let extra = span - (hi - lo + 1)
            lo -= extra / 2
            hi += extra - extra / 2
        }
        lo = max(12, lo)
        hi = min(120, max(hi, lo + 11))
        return lo...hi
    }

    // MARK: Data

    private var song: Song { store.song }
    private var part: Part? { song.parts.first { $0.id == partId } }
    private var trackBeats: Double { song.beatsOf(partId: partId) }
    private var bpb: Int { max(1, song.beatsPerBar) }
    private var tint: Color { settings.partColor(.melody) }

    /// A note as drawn: at its played (tightened) position, or the live drag preview.
    private func shown(_ n: MelodyNote) -> (start: Double, length: Double, midi: Int) {
        if let d = drag, d.noteId == n.id { return (d.newStart, d.newLength, d.newMidi) }
        return (song.tightened(n.beat, in: trackBeats), n.length, n.midi)
    }

    private var minLength: Double {
        snap == .off ? settings.editorMinNoteMsSnapOff / 1000 / song.secondsPerBeat : settings.editorMinNoteBeats
    }

    private func snapped(_ beat: Double, floor: Bool = false) -> Double {
        let step = snap.step
        guard step > 0 else { return beat }
        let q = beat / step
        return (floor ? (q + 1e-6).rounded(.down) : q.rounded()) * step
    }

    // MARK: Geometry

    private func minZoom(_ width: CGFloat) -> CGFloat { max(8, width / CGFloat(trackBeats)) }
    private func maxZoom() -> CGFloat { CGFloat(settings.editorMaxBeatPt) }

    private func zoom(_ size: CGSize) -> CGFloat {
        if let zoomX { return zoomX }
        let visible = min(trackBeats, settings.editorVisibleBars * Double(bpb))
        return (size.width / CGFloat(max(1, visible))).clamped(minZoom(size.width), maxZoom())
    }

    private func contentSize(_ size: CGSize) -> CGSize {
        CGSize(width: CGFloat(trackBeats) * zoom(size), height: CGFloat(hi - lo + 1) * rowH)
    }

    private func clampOffset(_ p: CGPoint, _ size: CGSize) -> CGPoint {
        let c = contentSize(size)
        return CGPoint(x: p.x.clamped(0, max(0, c.width - size.width)), y: p.y.clamped(0, max(0, c.height - size.height)))
    }

    private func scroll(_ size: CGSize) -> CGPoint {
        if let offset { return clampOffset(offset, size) }
        let z = zoom(size)
        let barStart = Double(min(focusBar, max(0, song.barsOf(partId: partId) - 1)) * bpb)
        let inBar = (part?.notes ?? []).filter { n in
            let s = song.tightened(n.beat, in: trackBeats)
            return s >= barStart && s < barStart + Double(bpb)
        }
        let pool = inBar.isEmpty ? (part?.notes ?? []) : inBar
        let sorted = pool.map(\.midi).sorted()
        let mid = sorted.isEmpty ? (settings.keyboardOctave.clamped(1, 7) + 1) * 12 + 6 : sorted[sorted.count / 2]
        let y = CGFloat(hi - mid) * rowH + rowH / 2 - size.height / 2
        return clampOffset(CGPoint(x: CGFloat(barStart) * z, y: y), size)
    }

    private func x(_ beat: Double, _ size: CGSize) -> CGFloat { CGFloat(beat) * zoom(size) - scroll(size).x }
    private func y(_ midi: Int, _ size: CGSize) -> CGFloat { CGFloat(hi - midi) * rowH - scroll(size).y }
    private func beat(atX px: CGFloat, _ size: CGSize) -> Double { Double((px + scroll(size).x) / zoom(size)) }
    private func midi(atY py: CGFloat, _ size: CGSize) -> Int { hi - Int(((py + scroll(size).y) / rowH).rounded(.down)) }

    /// Freeze the derived zoom/offset into state before a gesture changes them.
    private func materialize() {
        let size = rollSize
        let z = zoom(size), o = scroll(size)
        zoomX = z
        offset = o
    }

    // MARK: Body

    var body: some View {
        VStack(spacing: 0) {
            topBar
            toolbar
            GeometryReader { g in
                let rollSz = CGSize(width: max(1, g.size.width - keyColumnW), height: max(1, g.size.height - rulerH))
                VStack(spacing: 0) {
                    HStack(spacing: 0) {
                        Color.pocketCard.frame(width: keyColumnW, height: rulerH)
                        ruler(rollSz).frame(width: rollSz.width, height: rulerH)
                    }
                    HStack(spacing: 0) {
                        keyColumn(rollSz).frame(width: keyColumnW, height: rollSz.height)
                        roll(rollSz).frame(width: rollSz.width, height: rollSz.height).clipped()
                    }
                }
                .onAppear { rollSize = rollSz }
                .onChange(of: g.size) { _, _ in rollSize = rollSz }
            }
            inspector
        }
        .background(Color.pocketCard.ignoresSafeArea())
        .onChange(of: song) { _, s in
            // Undo can remove the selected note: drop the selection, never the viewport.
            if let id = selected, s.note(partId, id) == nil { selected = nil; menu = nil }
        }
    }

    // MARK: Bars

    private var topBar: some View {
        HStack(spacing: 4) {
            VStack(alignment: .leading, spacing: 1) {
                Text(part?.name ?? "Notes").font(.system(.headline, design: .rounded)).lineLimit(1)
                Text("\(part?.notes.count ?? 0) notes · \(song.barsOf(partId: partId)) \(song.barsOf(partId: partId) == 1 ? "bar" : "bars")")
                    .font(.caption.weight(.medium)).foregroundStyle(.secondary).monospacedDigit()
            }
            .accessibilityElement(children: .combine)
            Spacer(minLength: 4)
            CircleIconButton(systemImage: store.playing ? "stop.fill" : "play.fill", label: store.playing ? "Stop" : "Play", size: 36) { store.togglePlay() }
            CircleIconButton(systemImage: "arrow.uturn.backward", label: "Undo", size: 36) { store.undo() }
                .disabled(!store.canUndo)
            CircleIconButton(systemImage: "arrow.uturn.forward", label: "Redo", size: 36) { store.redo() }
                .disabled(!store.canRedo)
            Button { dismiss() } label: { ChipLabel(text: "Done", tint: .indigo, active: true) }
                .buttonStyle(PressScale())
                .padding(.leading, 4)
        }
        .padding(.horizontal, 14)
        .padding(.top, 8)
    }

    private var snapOptions: [EditorSnap] {
        song.grid == .triplet ? [.off, .sixteenth, .eighth, .triplet, .quarter] : [.off, .sixteenth, .eighth, .quarter]
    }

    private var toolbar: some View {
        HStack(spacing: 8) {
            Text("Snap").font(.subheadline.weight(.semibold)).foregroundStyle(.secondary).accessibilityHidden(true)
            Segments(options: snapOptions, selection: snap, label: { $0.label }, height: 32) { s in
                Haptics.tick(settings)
                snap = s
            }
            .accessibilityLabel("Snap")
            Spacer(minLength: 0)
            CircleIconButton(systemImage: "minus.magnifyingglass", label: "Zoom out", size: 34) { zoomBy(1 / 1.5) }
            CircleIconButton(systemImage: "plus.magnifyingglass", label: "Zoom in", size: 34) { zoomBy(1.5) }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 4)
    }

    private func zoomBy(_ f: CGFloat) {
        let size = rollSize
        let centerBeat = beat(atX: size.width / 2, size)
        let z = (zoom(size) * f).clamped(minZoom(size.width), maxZoom())
        zoomX = z
        offset = clampOffset(CGPoint(x: CGFloat(centerBeat) * z - size.width / 2, y: scroll(size).y), size)
    }

    // MARK: Ruler and keys

    private func ruler(_ size: CGSize) -> some View {
        Canvas { ctx, sz in
            let z = zoom(size)
            let first = max(0, Int(beat(atX: 0, size)) - 1), last = min(Int(trackBeats), Int(beat(atX: size.width, size)) + 1)
            guard first <= last else { return }
            for b in first...last {
                let px = x(Double(b), size)
                let isBar = b % bpb == 0
                ctx.fill(Path(CGRect(x: px - 0.5, y: isBar ? 4 : sz.height - 8, width: isBar ? 1.5 : 1, height: isBar ? sz.height - 4 : 8)),
                         with: .color(.primary.opacity(isBar ? 0.45 : 0.25)))
                if b < Int(trackBeats) && (isBar || z >= 60) {
                    let label = isBar ? "\(b / bpb + 1)" : "\(b / bpb + 1).\(b % bpb + 1)"
                    ctx.draw(Text(label).font(.caption2.weight(isBar ? .bold : .medium)).foregroundColor(isBar ? .primary : .secondary),
                             at: CGPoint(x: px + 4, y: sz.height / 2), anchor: .leading)
                }
            }
            if let p = playheadBeat {
                let px = x(p, size)
                ctx.fill(Path(ellipseIn: CGRect(x: px - 4, y: sz.height - 9, width: 8, height: 8)), with: .color(.primary))
            }
        }
        .background(Color.pocketCard)
        .accessibilityHidden(true)
    }

    private func isBlack(_ midi: Int) -> Bool { [1, 3, 6, 8, 10].contains(((midi % 12) + 12) % 12) }

    private func keyColumn(_ size: CGSize) -> some View {
        Canvas { ctx, sz in
            for m in lo...hi {
                let top = y(m, size)
                guard top + rowH >= 0, top <= sz.height else { continue }
                let rect = CGRect(x: 0, y: top, width: sz.width, height: rowH)
                ctx.fill(Path(rect), with: .color(isBlack(m) ? Color.primary.opacity(0.14) : Color.primary.opacity(0.03)))
                ctx.fill(Path(CGRect(x: 0, y: top + rowH - 0.5, width: sz.width, height: 0.5)), with: .color(.primary.opacity(0.12)))
                let c = m % 12 == 0
                if rowH >= 14 {
                    ctx.draw(Text(c ? NoteName.of(m) : NoteName.names[m % 12])
                                .font(.system(size: min(12, rowH * 0.45), weight: c ? .heavy : .semibold, design: .rounded))
                                .foregroundColor(c ? .primary : .secondary),
                             at: CGPoint(x: sz.width - 6, y: top + rowH / 2), anchor: .trailing)
                }
            }
            ctx.fill(Path(CGRect(x: sz.width - 1, y: 0, width: 1, height: sz.height)), with: .color(.primary.opacity(0.2)))
        }
        .background(Color.pocketCard)
        .accessibilityHidden(true)
    }

    private var playheadBeat: Double? {
        store.playing && store.pass >= 0 ? Song.wrap(store.beat, trackBeats) : nil
    }

    // MARK: Roll

    private func roll(_ size: CGSize) -> some View {
        let notes = part?.notes ?? []
        return ZStack(alignment: .topLeading) {
            Canvas { ctx, sz in
                drawGrid(&ctx, sz, size)
                for n in notes { drawNote(&ctx, n, size) }
                if let p = playheadBeat {
                    let px = x(p, size)
                    ctx.fill(Path(roundedRect: CGRect(x: px - 1.25, y: 0, width: 2.5, height: sz.height), cornerRadius: 1.25), with: .color(.primary))
                }
            }
            .background(PocketBackground())
            .accessibilityElement(children: .contain)
            .accessibilityLabel("Notes")
            .accessibilityChildren {
                ForEach(notes.sorted { $0.beat < $1.beat }) { n in
                    Button(describe(n)) { select(n.id, audition: true) }
                        .accessibilityAddTraits(selected == n.id ? .isSelected : [])
                }
            }

            if !isSnapshot {
                RollGestures(
                    longPressSeconds: settings.longPressMs / 1000,
                    slop: CGFloat(settings.longPressSlopPt),
                    onTap: { tap($0) },
                    onLongPress: { longPress($0) },
                    onPan: { state, loc, tr in panChanged(state, loc, tr) },
                    onPinch: { state, sx, sy, c in pinchChanged(state, sx, sy, c) },
                    onFrame: { dt in autoscroll(dt) })
            }

            if notes.isEmpty && menu == nil {
                Text("Hold anywhere to add a note")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(.secondary)
                    .padding(.horizontal, 12).padding(.vertical, 6)
                    .background(Capsule().fill(Color.pocketCard.opacity(0.92)))
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .allowsHitTesting(false)
            }

            if let m = menu, let n = song.note(partId, m.noteId) {
                noteMenu(m, n, size)
            }
        }
    }

    private func drawGrid(_ ctx: inout GraphicsContext, _ sz: CGSize, _ size: CGSize) {
        for m in lo...hi {
            let top = y(m, size)
            guard top + rowH >= 0, top <= sz.height else { continue }
            if isBlack(m) { ctx.fill(Path(CGRect(x: 0, y: top, width: sz.width, height: rowH)), with: .color(.primary.opacity(0.045))) }
            let c = m % 12 == 0
            ctx.fill(Path(CGRect(x: 0, y: top + rowH - 0.5, width: sz.width, height: c ? 1 : 0.5)), with: .color(.primary.opacity(c ? 0.2 : 0.07)))
        }
        let z = zoom(size)
        let step = snap.step > 0 ? snap.step : 1.0 / Double(song.grid.stepsPerBeat)
        let showSteps = CGFloat(step) * z >= 10
        let firstBeat = max(0, beat(atX: 0, size)), lastBeat = min(trackBeats, beat(atX: sz.width, size))
        var b = (firstBeat / step).rounded(.down) * step
        while b <= lastBeat + 1e-9 {
            let onBeat = abs(b - b.rounded()) < 1e-6
            let isBar = onBeat && Int(b.rounded()) % bpb == 0
            if onBeat || showSteps {
                let px = x(b, size)
                ctx.fill(Path(CGRect(x: px - (isBar ? 0.75 : 0.5), y: 0, width: isBar ? 1.5 : (onBeat ? 1 : 0.5), height: sz.height)),
                         with: .color(.primary.opacity(isBar ? 0.35 : onBeat ? 0.14 : 0.06)))
            }
            b += step
        }
        // Past the track's end.
        let end = x(trackBeats, size)
        if end < sz.width {
            ctx.fill(Path(CGRect(x: end, y: 0, width: sz.width - end, height: sz.height)), with: .color(.black.opacity(0.25)))
            ctx.fill(Path(CGRect(x: end - 1, y: 0, width: 2, height: sz.height)), with: .color(.primary.opacity(0.5)))
        }
    }

    private func noteRect(_ n: MelodyNote, _ size: CGSize) -> CGRect {
        let s = shown(n)
        let x0 = x(s.start, size), x1 = x(s.start + s.length, size)
        return CGRect(x: x0, y: y(s.midi, size) + 1, width: max(6, x1 - x0), height: rowH - 2)
    }

    private func drawNote(_ ctx: inout GraphicsContext, _ n: MelodyNote, _ size: CGSize) {
        let r = noteRect(n, size)
        let isSel = selected == n.id
        let shape = Path(roundedRect: r, cornerRadius: min(6, r.height / 3), style: .continuous)
        ctx.fill(shape, with: .color(tint.opacity(isSel ? 1 : 0.55 + 0.4 * n.velocity)))
        // Taper: the note fades over its last ms (gradient) with a falling line (shape, not only colour).
        if n.taperMs > 0 {
            let w = min(r.width, max(4, CGFloat(n.taperMs / 1000 / song.secondsPerBeat) * zoom(size)))
            let band = CGRect(x: r.maxX - w, y: r.minY, width: w, height: r.height)
            var c = ctx
            c.clip(to: shape)
            c.fill(Path(band), with: .linearGradient(Gradient(colors: [Color.black.opacity(0), Color.black.opacity(0.5)]),
                                                     startPoint: CGPoint(x: band.minX, y: 0), endPoint: CGPoint(x: band.maxX, y: 0)))
            var slope = Path()
            slope.move(to: CGPoint(x: band.minX, y: r.minY + 3))
            slope.addLine(to: CGPoint(x: band.maxX - 2, y: r.maxY - 3))
            c.stroke(slope, with: .color(.black.opacity(0.45)), style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
        }
        if isSel {
            ctx.stroke(shape, with: .color(.white), lineWidth: 2)
            // Start/end handles: visible pills; the touch area is wider (handleHitPt).
            for hx in [r.minX, r.maxX] {
                let h = CGRect(x: hx - 6, y: r.midY - min(14, r.height / 2 + 4), width: 12, height: min(28, r.height + 8))
                let pill = Path(roundedRect: h, cornerRadius: 6)
                ctx.fill(pill, with: .color(.white))
                ctx.stroke(pill, with: .color(tint), lineWidth: 2)
                ctx.fill(Path(CGRect(x: hx - 0.75, y: h.midY - 5, width: 1.5, height: 10)), with: .color(tint))
            }
        }
        if r.width > 26 && rowH >= 18 {
            ctx.draw(Text(NoteName.of(shown(n).midi)).font(.system(size: min(11, rowH * 0.42), weight: .bold, design: .rounded))
                        .foregroundColor(.black.opacity(0.65)),
                     at: CGPoint(x: r.minX + 8, y: r.midY), anchor: .leading)
        }
    }

    // MARK: Hit testing

    private enum Hit { case start(Int), end(Int), body(Int) }

    private func hitTest(_ p: CGPoint) -> Hit? {
        let size = rollSize
        let notes = part?.notes ?? []
        let half = CGFloat(settings.editorHandleHitPt) / 2
        if let id = selected, let n = notes.first(where: { $0.id == id }) {
            let r = noteRect(n, size)
            let inner = min(half, r.width / 3)
            let vPad = max(0, (2 * half - r.height) / 2)
            let rowBand = p.y >= r.minY - vPad && p.y <= r.maxY + vPad
            if rowBand && p.x >= r.minX - half && p.x <= r.minX + inner { return .start(id) }
            if rowBand && p.x >= r.maxX - inner && p.x <= r.maxX + half { return .end(id) }
        }
        // Topmost (last drawn) first; a little vertical slack on thin rows.
        let vSlack = max(0, (30 - rowH) / 2)
        for n in notes.reversed() {
            let r = noteRect(n, size).insetBy(dx: 0, dy: -vSlack)
            if r.contains(p) { return .body(n.id) }
        }
        return nil
    }

    // MARK: Gestures

    private func select(_ id: Int, audition: Bool) {
        selected = id
        if audition, let n = song.note(partId, id) {
            store.audition(partId: partId, midi: n.midi, beats: min(n.length, settings.editorAuditionBeats))
        }
    }

    private func tap(_ p: CGPoint) {
        if menu != nil { withAnimation(.easeOut(duration: 0.15)) { menu = nil }; return }
        switch hitTest(p) {
        case .body(let id)?, .start(let id)?, .end(let id)?:
            Haptics.tick(settings)
            select(id, audition: true)
        case nil:
            selected = nil
        }
    }

    private func longPress(_ p: CGPoint) {
        let size = rollSize
        if case .body(let id)? = hitTest(p) {
            Haptics.tick(settings)
            selected = id
            withAnimation(.spring(response: 0.25, dampingFraction: 0.85)) { menu = NoteMenu(noteId: id) }
            return
        }
        if case .start(let id)? = hitTest(p) { selected = id; menu = NoteMenu(noteId: id); return }
        if case .end(let id)? = hitTest(p) { selected = id; menu = NoteMenu(noteId: id); return }
        menu = nil
        let b = snapped(beat(atX: p.x, size), floor: true)
        let m = midi(atY: p.y, size)
        guard b >= 0, b < trackBeats, (lo...hi).contains(m) else { return }
        addNote(at: b, midi: m, length: settings.melodyNoteBeats)
    }

    private func addNote(at beat: Double, midi: Int, length: Double) {
        var id = -1
        let len = max(minLength, min(length, max(minLength, trackBeats - beat)))
        store.edit { id = $0.addNote(partId, midi: midi, beat: beat, length: len, velocity: settings.padVelocity) }
        Haptics.key(settings)
        if id >= 0 { select(id, audition: true) }
    }

    private func panChanged(_ state: UIGestureRecognizer.State, _ loc: CGPoint, _ tr: CGSize) {
        switch state {
        case .began:
            materialize()
            menu = nil
            let start = CGPoint(x: loc.x - tr.width, y: loc.y - tr.height)
            let hit = hitTest(start)
            let needsSel = settings.editorDragNeedsSelection
            func begin(_ id: Int, _ mode: DragMode) {
                guard let n = song.note(partId, id) else { return }
                let s = shown(n)
                selected = id
                drag = NoteDrag(noteId: id, mode: mode, start: s.start, length: s.length, midi: s.midi,
                                newStart: s.start, newLength: s.length, newMidi: s.midi)
                pan = .note(startOffset: offset ?? .zero, location: loc, translation: tr)
            }
            switch hit {
            case .start(let id)?: begin(id, .start)
            case .end(let id)?: begin(id, .end)
            case .body(let id)? where !needsSel || selected == id: begin(id, .move)
            default: pan = .scroll(from: offset ?? .zero)
            }
            if drag == nil { pan = .scroll(from: offset ?? .zero) }
            panChanged(.changed, loc, tr)
        case .changed:
            switch pan {
            case .scroll(let from)?:
                offset = clampOffset(CGPoint(x: from.x - tr.width, y: from.y - tr.height), rollSize)
            case .note(let startOffset, _, _)?:
                pan = .note(startOffset: startOffset, location: loc, translation: tr)
                updateDrag(tr, startOffset)
            case nil: break
            }
        default:
            if case .note? = pan, let d = drag { commit(d) }
            drag = nil
            pan = nil
        }
    }

    /// Apply the finger's travel (plus any autoscroll since the drag began) to the dragged note.
    private func updateDrag(_ tr: CGSize, _ startOffset: CGPoint) {
        guard var d = drag else { return }
        let size = rollSize
        let o = offset ?? startOffset
        let dx = tr.width + (o.x - startOffset.x), dy = tr.height + (o.y - startOffset.y)
        let dBeat = Double(dx / zoom(size))
        let dRows = Int((dy / rowH).rounded())
        let end = d.start + d.length
        let maxEnd = max(trackBeats, end)
        switch d.mode {
        case .move:
            d.newStart = snapped(d.start + dBeat).clamped(0, max(0, trackBeats - minLength))
            d.newLength = d.length
            let m = (d.midi - dRows).clamped(lo, hi)
            if m != d.newMidi { store.audition(partId: partId, midi: m, beats: 0.25) }
            d.newMidi = m
        case .start:
            d.newStart = snapped(d.start + dBeat).clamped(0, end - minLength)
            d.newLength = end - d.newStart
        case .end:
            let newEnd = snapped(end + dBeat).clamped(d.start + minLength, maxEnd)
            d.newLength = newEnd - d.start
        }
        drag = d
    }

    private func commit(_ d: NoteDrag) {
        guard d.newStart != d.start || d.newLength != d.length || d.newMidi != d.midi else { return }
        store.edit { $0.setNote(partId, d.noteId, beat: d.newStart, length: d.newLength, midi: d.newMidi) }
    }

    /// While a note or handle is dragged near an edge, scroll at a capped speed.
    private func autoscroll(_ dt: Double) {
        guard case .note(let startOffset, let loc, let tr)? = pan, drag != nil, let o = offset else { return }
        let size = rollSize
        let edge: CGFloat = 36
        let speed = CGFloat(settings.editorAutoscrollPtPerSec)
        func v(_ p: CGFloat, _ length: CGFloat) -> CGFloat {
            if p < edge { return -speed * min(1, (edge - p) / edge) }
            if p > length - edge { return speed * min(1, (p - (length - edge)) / edge) }
            return 0
        }
        let vx = v(loc.x, size.width), vy = v(loc.y, size.height)
        guard vx != 0 || vy != 0 else { return }
        let next = clampOffset(CGPoint(x: o.x + vx * CGFloat(dt), y: o.y + vy * CGFloat(dt)), size)
        guard next != o else { return }
        offset = next
        updateDrag(tr, startOffset)
    }

    private func pinchChanged(_ state: UIGestureRecognizer.State, _ sx: CGFloat, _ sy: CGFloat, _ c: CGPoint) {
        let size = rollSize
        switch state {
        case .began:
            materialize()
            menu = nil
            pinch = PinchState(zoom: zoom(size), rowH: rowH, anchorBeat: beat(atX: c.x, size),
                               anchorRow: Double((c.y + scroll(size).y) / rowH))
        case .changed:
            guard let p = pinch else { return }
            let z = (p.zoom * sx).clamped(minZoom(size.width), maxZoom())
            let r = (p.rowH * sy).clamped(16, 56)
            zoomX = z
            rowH = r
            offset = clampOffset(CGPoint(x: CGFloat(p.anchorBeat) * z - c.x, y: CGFloat(p.anchorRow) * r - c.y), size)
        default:
            pinch = nil
        }
    }

    // MARK: Note menu

    private func noteMenu(_ m: NoteMenu, _ n: MelodyNote, _ size: CGSize) -> some View {
        let r = noteRect(n, size)
        let w: CGFloat = 236
        let h: CGFloat = m.taper ? 330 : 236
        let x0 = (r.midX - w / 2).clamped(8, max(8, size.width - w - 8))
        let below = r.maxY + 8 + h < size.height
        let y0 = (below ? r.maxY + 8 : r.minY - 8 - h).clamped(8, max(8, size.height - h - 8))
        return VStack(spacing: 0) {
            if m.taper {
                taperList(n)
            } else {
                menuRow("Add note", "plus", detail: "After this one") { addAfter(n) }
                menuDivider
                menuRow("Remove", "trash", destructive: true) { remove(n) }
                menuDivider
                menuRow("Shorten to nearest beat", "arrow.left.to.line") { shorten(n) }
                menuDivider
                menuRow("Taper…", "waveform.path.ecg", detail: n.taperMs > 0 ? "\(Int(n.taperMs)) ms" : "None", chevron: true) {
                    withAnimation(.easeOut(duration: 0.15)) { menu = NoteMenu(noteId: n.id, taper: true) }
                }
            }
        }
        .frame(width: w)
        .background(RoundedRectangle(cornerRadius: 16, style: .continuous).fill(Color.pocketRaised)
            .shadow(color: .black.opacity(0.35), radius: 18, y: 6))
        .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(Color.pocketStroke, lineWidth: 1))
        .offset(x: x0, y: y0)
        .transition(.scale(scale: 0.9, anchor: .top).combined(with: .opacity))
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Note options")
    }

    private func taperList(_ n: MelodyNote) -> some View {
        let maxMs = Song.clampTaper(.infinity, length: n.length, secondsPerBeat: song.secondsPerBeat)
        let choices: [Double] = [0] + PocketSettings.editorTaperChoicesMs
        return VStack(spacing: 0) {
            HStack {
                Button { withAnimation(.easeOut(duration: 0.15)) { menu = NoteMenu(noteId: n.id) } } label: {
                    Image(systemName: "chevron.left").font(.system(size: 14, weight: .bold)).frame(width: 44, height: 44)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Back")
                Text("Taper (fade out)").font(.subheadline.weight(.bold))
                Spacer()
            }
            .padding(.trailing, 8)
            menuDivider
            ForEach(choices, id: \.self) { ms in
                let applied = Song.clampTaper(ms, length: n.length, secondsPerBeat: song.secondsPerBeat)
                let on = abs(n.taperMs - applied) < 0.5 && (ms == 0) == (n.taperMs == 0)
                let label = ms == 0 ? "None" : "\(Int(ms)) ms\(ms == settings.editorDefaultTaperMs ? " (default)" : "")"
                menuRow(label, on ? "checkmark" : "", detail: applied < ms ? "max \(Int(maxMs)) ms on this note" : nil) {
                    setTaper(n, ms)
                }
            }
        }
    }

    private var menuDivider: some View { Rectangle().fill(Color.pocketStroke).frame(height: 1) }

    private func menuRow(_ title: String, _ icon: String, detail: String? = nil, destructive: Bool = false, chevron: Bool = false,
                         _ run: @escaping () -> Void) -> some View {
        Button(action: run) {
            HStack(spacing: 10) {
                Image(systemName: icon.isEmpty ? "circle" : icon)
                    .font(.system(size: 14, weight: .semibold))
                    .frame(width: 22)
                    .opacity(icon.isEmpty ? 0 : 1)
                VStack(alignment: .leading, spacing: 0) {
                    Text(title).font(.subheadline.weight(.semibold))
                    if let detail { Text(detail).font(.caption2).foregroundStyle(.secondary) }
                }
                Spacer(minLength: 0)
                if chevron { Image(systemName: "chevron.right").font(.system(size: 11, weight: .bold)).foregroundStyle(.secondary) }
            }
            .foregroundStyle(destructive ? Color.red : Color.primary)
            .padding(.horizontal, 12)
            .frame(minHeight: 44)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(icon == "checkmark" ? .isSelected : [])
    }

    // MARK: Note actions

    private func addAfter(_ n: MelodyNote) {
        menu = nil
        let s = shown(n)
        let start = s.start + s.length
        guard start < trackBeats - 1e-6 else { return }
        addNote(at: start, midi: n.midi, length: n.length)
    }

    private func remove(_ n: MelodyNote) {
        menu = nil
        selected = nil
        // The viewport is left exactly where it is.
        store.edit { $0.removeNote(partId, n.id) }
    }

    private func shorten(_ n: MelodyNote) {
        menu = nil
        let s = shown(n)
        let step = snap.step > 0 ? snap.step : 1.0 / Double(song.grid.stepsPerBeat)
        let length = Song.shortenedToBeat(start: s.start, length: s.length, gridStep: step)
        let spb = song.secondsPerBeat
        store.edit { $0.updateNote(partId, n.id) { note in
            note.length = length
            note.taperMs = Song.clampTaper(note.taperMs, length: length, secondsPerBeat: spb)
        } }
    }

    private func setTaper(_ n: MelodyNote, _ ms: Double) {
        menu = nil
        let spb = song.secondsPerBeat
        store.edit { $0.updateNote(partId, n.id) { $0.taperMs = Song.clampTaper(ms, length: $0.length, secondsPerBeat: spb) } }
    }

    // MARK: Inspector (selected note; also the VoiceOver way to edit)

    private var inspector: some View {
        Group {
            if let id = selected, let n = song.note(partId, id) {
                let s = shown(n)
                HStack(spacing: 6) {
                    VStack(alignment: .leading, spacing: 1) {
                        Text(NoteName.of(s.midi)).font(.system(.headline, design: .rounded).weight(.heavy))
                        Text("\(position(s.start)) · \(beatsText(s.length))\(n.taperMs > 0 ? " · taper \(Int(n.taperMs)) ms" : "")")
                            .font(.caption.weight(.medium)).foregroundStyle(.secondary).monospacedDigit().lineLimit(2)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .accessibilityElement(children: .combine)
                    Spacer(minLength: 2)
                    CircleIconButton(systemImage: "chevron.down", label: "Pitch down", size: 34) { nudgePitch(n, -1) }
                    CircleIconButton(systemImage: "chevron.up", label: "Pitch up", size: 34) { nudgePitch(n, 1) }
                    CircleIconButton(systemImage: "trash", label: "Remove note", size: 34, tint: .red) { remove(n) }
                    CircleIconButton(systemImage: "ellipsis", label: "Note options", size: 34) {
                        withAnimation(.spring(response: 0.25, dampingFraction: 0.85)) { menu = NoteMenu(noteId: n.id) }
                    }
                }
            } else {
                Text("Tap a note to select it · hold empty space to add one · drag to scroll · pinch to zoom")
                    .font(.footnote.weight(.medium))
                    .foregroundStyle(.secondary)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .frame(minHeight: 60)
        .background(Color.pocketCard)
        .overlay(alignment: .top) { Rectangle().fill(Color.pocketStroke).frame(height: 1) }
    }

    private func nudgePitch(_ n: MelodyNote, _ d: Int) {
        let m = (n.midi + d).clamped(lo, hi)
        guard m != n.midi else { return }
        store.edit { $0.updateNote(partId, n.id) { $0.midi = m } }
        store.audition(partId: partId, midi: m, beats: 0.25)
    }

    private func position(_ beat: Double) -> String {
        let bar = Int(beat) / bpb + 1
        let inBar = beat - Double((bar - 1) * bpb) + 1
        return "bar \(bar), beat \(String(format: inBar.truncatingRemainder(dividingBy: 1) < 0.001 ? "%.0f" : "%.2f", inBar))"
    }

    private func beatsText(_ b: Double) -> String {
        let s = abs(b - b.rounded()) < 0.001 ? String(format: "%.0f", b) : String(format: "%.2f", b)
        return "\(s) \(abs(b - 1) < 0.001 ? "beat" : "beats")"
    }

    private func describe(_ n: MelodyNote) -> String {
        let s = shown(n)
        return "\(NoteName.spokenOf(s.midi)), \(position(s.start)), \(beatsText(s.length))"
    }
}

// MARK: UIKit gestures

/// Tap, long-press, one-finger pan and two-finger pinch over the roll, with explicit priority:
/// a long-press must fail (movement beyond `slop` or an early lift) before a tap or a pan starts,
/// so scrolling never creates a note. A display link ticks during a pan for edge autoscroll.
struct RollGestures: UIViewRepresentable {
    var longPressSeconds: Double
    var slop: CGFloat
    var onTap: (CGPoint) -> Void
    var onLongPress: (CGPoint) -> Void
    var onPan: (UIGestureRecognizer.State, CGPoint, CGSize) -> Void
    var onPinch: (UIGestureRecognizer.State, CGFloat, CGFloat, CGPoint) -> Void
    var onFrame: (Double) -> Void

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> UIView {
        let v = UIView()
        v.backgroundColor = .clear
        v.isMultipleTouchEnabled = true
        let c = context.coordinator
        let long = UILongPressGestureRecognizer(target: c, action: #selector(Coordinator.long(_:)))
        long.minimumPressDuration = longPressSeconds
        long.allowableMovement = slop
        let tap = UITapGestureRecognizer(target: c, action: #selector(Coordinator.tap(_:)))
        tap.require(toFail: long)
        let pan = UIPanGestureRecognizer(target: c, action: #selector(Coordinator.pan(_:)))
        pan.maximumNumberOfTouches = 1
        let pinch = UIPinchGestureRecognizer(target: c, action: #selector(Coordinator.pinch(_:)))
        pinch.delegate = c
        pan.delegate = c
        for g in [long, tap, pan, pinch] as [UIGestureRecognizer] { v.addGestureRecognizer(g) }
        return v
    }

    func updateUIView(_ v: UIView, context: Context) {
        context.coordinator.parent = self
        for g in v.gestureRecognizers ?? [] {
            if let l = g as? UILongPressGestureRecognizer {
                l.minimumPressDuration = longPressSeconds
                l.allowableMovement = slop
            }
        }
    }

    final class Coordinator: NSObject, UIGestureRecognizerDelegate {
        var parent: RollGestures
        private var link: CADisplayLink?
        private var span0: CGSize = .zero
        private var lastScale: (CGFloat, CGFloat) = (1, 1)

        init(_ parent: RollGestures) { self.parent = parent }

        func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { false }

        @objc func tap(_ g: UITapGestureRecognizer) { parent.onTap(g.location(in: g.view)) }

        @objc func long(_ g: UILongPressGestureRecognizer) {
            if g.state == .began { parent.onLongPress(g.location(in: g.view)) }
        }

        @objc func pan(_ g: UIPanGestureRecognizer) {
            let t = g.translation(in: g.view)
            parent.onPan(g.state, g.location(in: g.view), CGSize(width: t.x, height: t.y))
            switch g.state {
            case .began:
                link?.invalidate()
                let l = CADisplayLink(target: self, selector: #selector(frame(_:)))
                l.add(to: .main, forMode: .common)
                link = l
            case .ended, .cancelled, .failed:
                link?.invalidate()
                link = nil
            default: break
            }
        }

        @objc func frame(_ l: CADisplayLink) {
            parent.onFrame(max(0, min(0.05, l.targetTimestamp - l.timestamp)))
        }

        @objc func pinch(_ g: UIPinchGestureRecognizer) {
            let c = g.location(in: g.view)
            var span = span0
            if g.numberOfTouches >= 2, let v = g.view {
                let a = g.location(ofTouch: 0, in: v), b = g.location(ofTouch: 1, in: v)
                span = CGSize(width: abs(a.x - b.x), height: abs(a.y - b.y))
            }
            if g.state == .began {
                span0 = span
                lastScale = (1, 1)
            }
            // Per axis: a mostly horizontal spread zooms time, a vertical one zooms pitch.
            let sx = span0.width > 40 ? span.width / span0.width : lastScale.0
            let sy = span0.height > 40 ? span.height / span0.height : lastScale.1
            lastScale = (sx, sy)
            parent.onPinch(g.state, sx, sy, c)
        }
    }
}
