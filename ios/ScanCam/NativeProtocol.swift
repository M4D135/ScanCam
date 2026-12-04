import Foundation

struct NativeRequest: Equatable {
    let id: String
    let action: String
    let name: String?
    let mime: String?
    let base64: String?
    let text: String?
}

enum NativeProtocol {
    static let maxFileBytes = 16 * 1024 * 1024
    static let maxImageBytes = 4 * 1024 * 1024
    static let maxImagePixels = 4_000_000
    static let xlsx = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    static let fileTypes = ["text/csv": "csv", "application/json": "json", xlsx: "xlsx"]
    static var storeEdition: Bool { (Bundle.main.object(forInfoDictionaryKey: "ScanCamStoreEdition") as? String) == "YES" }
    static var productID: String { Bundle.main.object(forInfoDictionaryKey: "ScanCamUnlockProductID") as? String ?? "fr.estrasse.scancam.unlock" }

    static func validID(_ value: String) -> Bool {
        value.range(of: "^[A-Za-z0-9._:-]{1,64}$", options: .regularExpression) != nil && !value.contains("\n")
    }

    static func bytes(_ base64: String?, limit: Int) -> Data? {
        guard let base64, base64.utf8.count <= ((limit + 2) / 3) * 4,
              let data = Data(base64Encoded: base64), data.count <= limit else { return nil }
        return data
    }

    static func fileName(_ raw: String?, mime: String) -> String? {
        guard let ext = fileTypes[mime] else { return nil }
        guard raw == nil || raw!.utf8.count <= 512 else { return nil }
        let allowed = CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-")
        var clean = String((raw ?? "ScanCam").unicodeScalars.map { allowed.contains($0) ? Character(String($0)) : "_" })
            .trimmingCharacters(in: CharacterSet(charactersIn: "._-"))
        clean = String(clean.prefix(100))
        if clean.lowercased().hasSuffix("." + ext) { clean = String(clean.dropLast(ext.count + 1)) }
        return (clean.isEmpty ? "ScanCam" : clean) + "." + ext
    }
}
