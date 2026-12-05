import Foundation
import ImageIO
import UIKit
import UniformTypeIdentifiers
import Vision
import WebKit

@MainActor final class NativeServices: NSObject, UIDocumentPickerDelegate {
    private weak var owner: UIViewController?
    private let send: ([String: Any]) -> Void
    private let queue = DispatchQueue(label: "fr.estrasse.scancam.local-work", qos: .userInitiated)
    private var requests = Set<String>()
    private var completed: [String: [String: Any]] = [:]
    private var completedOrder: [String] = []
    private var tasks: [String: Task<Void, Never>] = [:]
    private var purchaseInProgress = false
    private var closed = false
    private var purchases: NativePurchases!
    private final class OCRJob {
        let id: String
        let request: VNRecognizeTextRequest
        var cancelled = false
        var timeout: DispatchWorkItem?
        init(id: String, request: VNRecognizeTextRequest) { self.id = id; self.request = request }
    }
    private var ocrJob: OCRJob?
    private struct Export { let id: String; let url: URL; let name: String }
    private var pendingExport: Export?
    private var preparingExport: String?

    init(owner: UIViewController, legacy: Bool, send: @escaping ([String: Any]) -> Void) {
        self.owner = owner
        self.send = send
        super.init()
        purchases = NativePurchases(legacy: legacy) { [weak self] fields in
            guard let self, !self.closed else { return }
            var event = fields; event["v"] = 2; event["type"] = "entitlement"; self.send(event)
        }
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("exports-v2", isDirectory: true)
        queue.async {
            let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.contentModificationDateKey])) ?? []
            for file in files {
                if let date = try? file.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate,
                   date < Date().addingTimeInterval(-86_400) { try? FileManager.default.removeItem(at: file) }
            }
        }
    }

    /// Before loading the v2 page, an atomic native marker records existing origin data.
    /// No JavaScript boolean can manufacture a Store purchase or change this marker.
    static func prepareLegacy(completion: @escaping (Result<Bool, Error>) -> Void) {
        do {
            let folder = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            let file = folder.appendingPathComponent("scancam-commercial-v2.json")
            if FileManager.default.fileExists(atPath: file.path) {
                let data = try Data(contentsOf: file)
                guard let json = try JSONSerialization.jsonObject(with: data) as? [String: Any],
                      json["version"] as? Int == 2, let legacy = json["legacy"] as? Bool else {
                    throw NSError(domain: "ScanCam", code: 1, userInfo: [NSLocalizedDescriptionKey: "Invalid native migration state"])
                }
                completion(.success(legacy)); return
            }
            WKWebsiteDataStore.default().fetchDataRecords(ofTypes: [WKWebsiteDataTypeLocalStorage]) { records in
                // WebKit's display name may be the registrable domain, not the full origin host.
                let legacy = !NativeProtocol.storeEdition || records.contains {
                    $0.displayName == HostProtocol.appHost || $0.displayName == "scancam.invalid"
                }
                do {
                    let data = try JSONSerialization.data(withJSONObject: ["version": 2, "legacy": legacy])
                    try data.write(to: file, options: .atomic)
                    var values = URLResourceValues(); values.isExcludedFromBackup = true
                    var url = file; try url.setResourceValues(values)
                    completion(.success(legacy))
                } catch { completion(.failure(error)) }
            }
        } catch { completion(.failure(error)) }
    }

    func request(_ request: NativeRequest) {
        let id = request.id
        guard !closed else { return }
        if let old = completed[id] { send(old); return }
        if !requests.contains(id) && (requests.count >= 8 || tasks.count >= 8) { complete(id, "failed", ["error": "busy"]); return }
        guard requests.insert(id).inserted else { return }
        switch request.action {
        case "capabilities":
            complete(id, "ok", ["platform": "ios", "edition": NativeProtocol.storeEdition ? "store" : "free", "ocr": true,
                "purchases": purchases.configured, "files": Array(NativeProtocol.fileTypes.keys).sorted(),
                "limits": ["maxFileBytes": NativeProtocol.maxFileBytes, "maxImageBytes": NativeProtocol.maxImageBytes,
                           "maxImagePixels": NativeProtocol.maxImagePixels]])
        case "entitlement", "restore":
            tasks[id] = Task { [weak self] in
                guard let self else { return }
                let restore = request.action == "restore"
                let fields = await self.purchases.refresh(restore: restore, loadCatalogue: restore)
                self.complete(id, "ok", fields)
                if !restore { await self.purchases.loadProducts() }
                self.tasks.removeValue(forKey: id)
            }
        case "purchase":
            guard !purchaseInProgress else { complete(id, "failed", ["error": "purchase-busy"]); return }
            purchaseInProgress = true
            tasks[id] = Task { [weak self] in
                guard let self else { return }
                let (status, fields) = await self.purchases.purchase()
                self.purchaseInProgress = false
                self.complete(id, status, fields)
                self.tasks.removeValue(forKey: id)
            }
        case "ocr": recognize(request)
        case "save-file", "share-file": export(request)
        default: complete(id, "failed", ["error": "unknown-action"])
        }
    }

    private func complete(_ id: String, _ status: String, _ fields: [String: Any] = [:]) {
        guard !closed, completed[id] == nil else { return }
        requests.remove(id)
        var response = fields
        response["v"] = 2; response["type"] = "response"; response["id"] = id; response["status"] = status
        completed[id] = response
        completedOrder.append(id)
        if completedOrder.count > 64 { completed.removeValue(forKey: completedOrder.removeFirst()) }
        send(response)
    }

    func cancel(_ id: String) {
        guard requests.contains(id) else { return }
        if let job = ocrJob, job.id == id { job.cancelled = true; job.request.cancel(); job.timeout?.cancel() }
        // Forget this page request, not the Store transaction or system authentication.
        // The task keeps the purchase slot until the native Store finishes its flow.
        if pendingExport?.id == id {
            owner?.presentedViewController?.dismiss(animated: true)
            pendingExport = nil
        }
        complete(id, "cancelled")
    }

    private func export(_ request: NativeRequest) {
        guard preparingExport == nil, pendingExport == nil, owner?.presentedViewController == nil else {
            complete(request.id, "failed", ["error": "file-busy"]); return
        }
        guard let mime = request.mime, let name = NativeProtocol.fileName(request.name, mime: mime) else {
            complete(request.id, "failed", ["error": "invalid-file"]); return
        }
        preparingExport = request.id
        queue.async { [weak self] in
            var url: URL?
            do {
                let data: Data?
                if request.base64 != nil { data = NativeProtocol.bytes(request.base64, limit: NativeProtocol.maxFileBytes) }
                else { data = mime == NativeProtocol.xlsx ? nil : request.text?.data(using: .utf8) }
                guard let data, data.count <= NativeProtocol.maxFileBytes else { throw CocoaError(.fileWriteInapplicableStringEncoding) }
                let folder = FileManager.default.temporaryDirectory.appendingPathComponent("exports-v2/" + UUID().uuidString, isDirectory: true)
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                let target = folder.appendingPathComponent(name)
                try data.write(to: target, options: .atomic)
                url = target
            } catch { /* No user data or recognition text is logged. */ }
            DispatchQueue.main.async {
                guard let self else { return }
                self.preparingExport = nil
                guard !self.closed, self.requests.contains(request.id), let owner = self.owner else {
                    if let url { try? FileManager.default.removeItem(at: url) }; return
                }
                guard let url else { self.complete(request.id, "failed", ["error": "file-preparation"]); return }
                guard owner.presentedViewController == nil else { self.complete(request.id, "failed", ["error": "file-busy"]); return }
                self.pendingExport = Export(id: request.id, url: url, name: name)
                if request.action == "share-file" {
                    let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                    if let popover = sheet.popoverPresentationController {
                        popover.sourceView = owner.view
                        popover.sourceRect = CGRect(x: owner.view.bounds.midX, y: owner.view.bounds.maxY - 80, width: 1, height: 1)
                    }
                    sheet.completionWithItemsHandler = { [weak self] _, completed, _, error in
                        DispatchQueue.main.async {
                            guard let self else { return }
                            self.pendingExport = nil
                            self.complete(request.id, error != nil ? "failed" : completed ? "ok" : "cancelled",
                                ["delivered": completed, "saved": false, "name": name])
                        }
                    }
                    owner.present(sheet, animated: true)
                } else {
                    let picker = UIDocumentPickerViewController(forExporting: [url], asCopy: true)
                    picker.delegate = self
                    owner.present(picker, animated: true)
                }
            }
        }
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let operation = pendingExport else { return }
        pendingExport = nil
        complete(operation.id, urls.isEmpty ? "failed" : "ok", ["saved": !urls.isEmpty, "name": urls.first?.lastPathComponent ?? operation.name])
        try? FileManager.default.removeItem(at: operation.url)
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        guard let operation = pendingExport else { return }
        pendingExport = nil
        complete(operation.id, "cancelled")
        try? FileManager.default.removeItem(at: operation.url)
    }

    private func recognize(_ request: NativeRequest) {
        guard ocrJob == nil else { complete(request.id, "failed", ["error": "ocr-busy"]); return }
        guard let mime = request.mime, ["image/png", "image/jpeg"].contains(mime), let base64 = request.base64 else {
            complete(request.id, "failed", ["error": "invalid-image"]); return
        }
        let vision = VNRecognizeTextRequest()
        vision.recognitionLevel = .accurate
        vision.usesLanguageCorrection = false
        let job = OCRJob(id: request.id, request: vision)
        ocrJob = job
        let timeout = DispatchWorkItem { [weak self, weak job] in
            guard let self, let job, self.ocrJob === job, !job.cancelled else { return }
            job.cancelled = true; job.request.cancel()
            self.complete(job.id, "failed", ["error": "ocr-timeout"])
        }
        job.timeout = timeout
        DispatchQueue.main.asyncAfter(deadline: .now() + 15, execute: timeout)
        queue.async { [weak self] in
            var lines: [[String: Any]] = []
            var failure: String?
            do {
                guard let bytes = NativeProtocol.bytes(base64, limit: NativeProtocol.maxImageBytes),
                      let source = CGImageSourceCreateWithData(bytes as CFData, nil),
                      let imageType = CGImageSourceGetType(source) as String?,
                      imageType == (mime == "image/png" ? UTType.png.identifier : UTType.jpeg.identifier),
                      let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
                      let width = properties[kCGImagePropertyPixelWidth] as? Int,
                      let height = properties[kCGImagePropertyPixelHeight] as? Int,
                      width > 0, height > 0, width <= NativeProtocol.maxImagePixels / height,
                      (properties[kCGImagePropertyOrientation] as? Int ?? 1) == 1,
                      let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
                    throw CocoaError(.fileReadCorruptFile)
                }
                // This is the upright crop of the page's current camera, not a second capture session.
                try VNImageRequestHandler(cgImage: image, orientation: .up).perform([vision])
                lines = (vision.results ?? []).compactMap { observation in
                    guard let candidate = observation.topCandidates(1).first else { return nil }
                    return ["text": candidate.string, "confidence": candidate.confidence]
                }
                if lines.count > 200 || lines.reduce(0, { $0 + (($1["text"] as? String)?.utf8.count ?? 0) }) > 65_536 {
                    failure = "ocr-result-too-large"; lines = []
                }
            } catch { failure = "ocr-failed" }
            DispatchQueue.main.async {
                guard let self else { return }
                job.timeout?.cancel()
                if self.ocrJob === job { self.ocrJob = nil }
                guard !job.cancelled, !self.closed else { return }
                if let failure { self.complete(request.id, "failed", ["error": failure]) }
                else { self.complete(request.id, "ok", ["text": lines.compactMap { $0["text"] as? String }.joined(separator: "\n"), "lines": lines]) }
            }
        }
    }

    func foreground() { Task { [weak self] in _ = await self?.purchases.refresh() } }
    func background() { if let job = ocrJob { cancel(job.id) } }
    func close() {
        closed = true
        ocrJob?.cancelled = true; ocrJob?.request.cancel(); ocrJob?.timeout?.cancel()
        tasks.values.forEach { $0.cancel() }; tasks.removeAll()
        purchases.close()
    }
}
