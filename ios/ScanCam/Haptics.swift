import UIKit

/// The Taptic Engine says how a read went without a look at the screen.
enum Haptics {
    static func play(_ kind: HapticKind) {
        switch kind {
        case .newCode:
            // One firm tap.
            UIImpactFeedbackGenerator(style: .heavy).impactOccurred()
        case .repeatedCode:
            // Two short taps: the code was already in the list.
            let generator = UIImpactFeedbackGenerator(style: .rigid)
            generator.impactOccurred()
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) { generator.impactOccurred() }
        case .miss:
            // The error pattern: nothing was read.
            UINotificationFeedbackGenerator().notificationOccurred(.error)
        }
    }
}
