import AVFoundation
import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        // The beeps play even with the silent switch on, mixed with music
        // already playing instead of stopping it.
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
        let window = UIWindow(frame: UIScreen.main.bounds)
        window.rootViewController = ScannerViewController()
        window.makeKeyAndVisible()
        self.window = window
        return true
    }
}
