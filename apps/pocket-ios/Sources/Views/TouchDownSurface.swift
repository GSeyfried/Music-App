// Immediate touch-down/up for instrument keys and pads. SwiftUI gestures
// decide "is this a drag?" before firing, which made piano notes start late;
// UIKit touchesBegan fires on the first contact. Each surface tracks its own
// touches, so several fingers can hold several keys.

import SwiftUI
import UIKit

struct TouchDownSurface: UIViewRepresentable {
    var down: () -> Void
    var up: () -> Void

    func makeUIView(context: Context) -> TouchView {
        let v = TouchView()
        v.backgroundColor = .clear
        v.isMultipleTouchEnabled = false
        v.isExclusiveTouch = false
        return v
    }

    func updateUIView(_ v: TouchView, context: Context) {
        v.onDown = down
        v.onUp = up
    }

    final class TouchView: UIView {
        var onDown: (() -> Void)?
        var onUp: (() -> Void)?
        private var active = false

        override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
            guard !active else { return }
            active = true
            onDown?()
        }
        override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) { release() }
        override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) { release() }
        override func didMoveToWindow() {
            super.didMoveToWindow()
            if window == nil { release() }
        }
        private func release() {
            guard active else { return }
            active = false
            onUp?()
        }
    }
}
