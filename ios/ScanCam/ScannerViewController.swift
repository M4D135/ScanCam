import os
import UIKit
import WebKit

/// The reader page (dist/ScanCam.html, bundled as Web/index.html) in a web
/// view, and what a page cannot do on its own: the Taptic Engine, the Files
/// app and the share sheet for CSV files, a screen kept on while the camera
/// runs, the camera without a question at every session.
final class ScannerViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, UIDocumentPickerDelegate {
    private let log = Logger(subsystem: "fr.estrasse.scancam", category: "app")
    private var webView: WKWebView!
    private var pageColor = UIColor(red: 13 / 255, green: 18 / 255, blue: 30 / 255, alpha: 1)
    private var lightPage = false
    private var cameraOn = false
    private var pendingSave: String?
    private var services: NativeServices?

    override var preferredStatusBarStyle: UIStatusBarStyle {
        lightPage ? .darkContent : .lightContent
    }

    override func loadView() {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        // Sound without a tap first: the confirmation beeps of automatic reads.
        configuration.mediaTypesRequiringUserActionForPlayback = []
        let content = WKUserContentController()
        content.addUserScript(WKUserScript(source: HostProtocol.bootstrapScript, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let relay = MessageRelay(owner: self)
        content.add(relay, name: HostProtocol.handlerName)
        content.add(relay, name: HostProtocol.logHandlerName)
        configuration.userContentController = content

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = pageColor
        webView.scrollView.backgroundColor = pageColor
        // The page lays itself out under the status bar and home indicator
        // (viewport-fit=cover and its safe-area paddings).
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        webView.allowsBackForwardNavigationGestures = false
        #if DEBUG && compiler(>=5.8)
        // Safari's Web Inspector on a Mac can open the page (Xcode 14.3 or later).
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        #endif
        self.webView = webView
        view = webView
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        // Establish native migration evidence before the new page creates any storage.
        NativeServices.prepareLegacy { [weak self] result in
            DispatchQueue.main.async {
                guard let self else { return }
                guard case .success(let legacy) = result else {
                    self.showStartupFailure(); return
                }
                self.services = NativeServices(owner: self, legacy: legacy) { [weak self] message in self?.sendNative(message) }
                self.installLocalContentPolicy()
            }
        }
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(wentToBackground), name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(cameToForeground), name: UIApplication.willEnterForegroundNotification, object: nil)
    }

    private func showStartupFailure() {
        let label = UILabel()
        label.text = "ScanCam : stockage local indisponible. Vos données existantes sont conservées. / Local storage unavailable. Existing data is preserved."
        label.numberOfLines = 0
        label.textAlignment = .center
        label.textColor = .label
        label.backgroundColor = .systemBackground
        view = label
    }

    private func installLocalContentPolicy() {
        // The HTML includes all required resources. No business content can be sent by the WebView.
        let rules = #"[{"trigger":{"url-filter":"^https?://"},"action":{"type":"block"}}]"#
        WKContentRuleListStore.default().compileContentRuleList(forIdentifier: "scancam-local-only-v2", encodedContentRuleList: rules) { [weak self] rules, _ in
            DispatchQueue.main.async {
                guard let self else { return }
                guard let rules else { self.showStartupFailure(); return }
                self.webView.configuration.userContentController.add(rules)
                self.loadReader()
            }
        }
    }

    private func loadReader() {
        guard let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "Web"),
              let html = try? String(contentsOf: url, encoding: .utf8) else {
            log.error("ScanCam : lecteur absent de l’application")
            return
        }
        webView.loadHTMLString(html, baseURL: HostProtocol.appOrigin)
    }

    @objc private func wentToBackground() {
        // The page releases the camera, as in the Android app.
        send("lifecycle", ["state": "hidden"])
        services?.background()
    }

    @objc private func cameToForeground() {
        send("lifecycle", ["state": "visible"])
        services?.foreground()
    }

    private func sendNative(_ message: [String: Any]) {
        guard JSONSerialization.isValidJSONObject(message),
              let data = try? JSONSerialization.data(withJSONObject: message),
              let json = String(data: data, encoding: .utf8), let script = HostProtocol.deliveryScript(json) else { return }
        webView.evaluateJavaScript(script, completionHandler: nil)
    }

    private func send(_ type: String, _ fields: [String: Any] = [:]) {
        guard let message = HostProtocol.message(type, fields),
              let script = HostProtocol.deliveryScript(message) else { return }
        webView.evaluateJavaScript(script, completionHandler: nil)
    }

    // MARK: Messages from the page

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, HostProtocol.isAppOrigin(message.frameInfo.securityOrigin),
              let text = message.body as? String else { return }
        if message.name == HostProtocol.logHandlerName {
            let line = String(text.prefix(300))
            log.notice("\(line, privacy: .public)")
            return
        }
        guard let request = HostProtocol.parse(text) else { return }
        switch request {
        case .hello:
            log.notice("Page prête, pont actif")
        case .state(let state):
            apply(state)
        case .copy(let value):
            UIPasteboard.general.string = value
        case .share(let name, let csv):
            share(name: name, csv: csv)
        case .save(let name, let csv):
            save(name: name, csv: csv)
        case .open(let url):
            UIApplication.shared.open(url)
        case .haptic(let kind):
            Haptics.play(kind)
        case .openSettings:
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        case .native(let request):
            services?.request(request)
        case .cancel(let id):
            services?.cancel(id)
        }
    }

    private func apply(_ state: HostState) {
        if cameraOn != state.camera {
            cameraOn = state.camera
            UIApplication.shared.isIdleTimerDisabled = state.camera
        }
        if let rgb = state.page {
            pageColor = UIColor(red: rgb.r, green: rgb.g, blue: rgb.b, alpha: 1)
            webView.backgroundColor = pageColor
            webView.scrollView.backgroundColor = pageColor
        }
        if lightPage != state.light {
            lightPage = state.light
            setNeedsStatusBarAppearanceUpdate()
        }
    }

    // MARK: CSV files

    /// The CSV in the app's own temporary folder, under the name the page chose.
    private func exportFile(name: String, csv: String) -> URL? {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("export", isDirectory: true)
        try? FileManager.default.removeItem(at: folder)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let url = folder.appendingPathComponent(name)
            try csv.write(to: url, atomically: true, encoding: .utf8)
            return url
        } catch {
            log.error("ScanCam : fichier CSV impossible à préparer")
            return nil
        }
    }

    private func share(name: String, csv: String) {
        guard let url = exportFile(name: name, csv: csv) else {
            send("save-result", ["status": "failed"])
            return
        }
        let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
        if let popover = sheet.popoverPresentationController {
            popover.sourceView = view
            popover.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY - 80, width: 1, height: 1)
        }
        present(sheet, animated: true)
    }

    /// « Enregistrer » : the Files app (iPhone, iCloud Drive, another provider).
    private func save(name: String, csv: String) {
        guard let url = exportFile(name: name, csv: csv) else {
            send("save-result", ["status": "failed"])
            return
        }
        let picker = UIDocumentPickerViewController(forExporting: [url], asCopy: true)
        picker.delegate = self
        pendingSave = name
        present(picker, animated: true)
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        let name = urls.first?.lastPathComponent ?? pendingSave ?? ""
        pendingSave = nil
        send("save-result", ["status": "saved", "name": name])
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        pendingSave = nil
        send("save-result", ["status": "cancelled"])
    }

    // MARK: Web view

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        if HostProtocol.isAppURL(url) || url.absoluteString == "about:blank" {
            decisionHandler(.allow)
            return
        }
        // Links from a scanned code open in Safari; nothing else replaces the reader.
        if navigationAction.navigationType == .linkActivated, let external = HostProtocol.safeExternalURL(url.absoluteString) {
            UIApplication.shared.open(external)
        }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, let external = HostProtocol.safeExternalURL(url.absoluteString) {
            UIApplication.shared.open(external)
        }
        return nil
    }

    /// iOS asks once for the camera (NSCameraUsageDescription); the page is not asked again at every session.
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(frame.isMainFrame && HostProtocol.isAppOrigin(origin) && type == .camera ? .grant : .deny)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        webView.evaluateJavaScript("[window.isSecureContext, Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)].join(' / ')") { [weak self] value, _ in
            let report = String(describing: value ?? "?")
            self?.log.notice("ScanCam contexte sécurisé / caméra : \(report, privacy: .public)")
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        log.error("ScanCam : moteur web arrêté, rechargement")
        services?.background()
        cameraOn = false
        UIApplication.shared.isIdleTimerDisabled = false
        loadReader()
    }

    deinit { NotificationCenter.default.removeObserver(self) }
}

/// The content controller keeps its handlers: this relay keeps the view controller weak.
private final class MessageRelay: NSObject, WKScriptMessageHandler {
    weak var owner: WKScriptMessageHandler?

    init(owner: WKScriptMessageHandler) {
        self.owner = owner
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        owner?.userContentController(userContentController, didReceive: message)
    }
}
