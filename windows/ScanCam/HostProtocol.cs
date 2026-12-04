using System.Text;
using System.Text.Json;

namespace ScanCam.Windows;

internal sealed record BridgeRequest(string Id, string Action, JsonElement Body);
internal sealed record ExportFile(string Name, string Mime, byte[] Bytes);

/// <summary>Pure validation shared with the executable protocol regression suite.</summary>
internal static class HostProtocol
{
    public const string AppHost = "app.scancam.invalid";
    public const string AppOrigin = "https://app.scancam.invalid";
    public const string AppUrl = AppOrigin + "/ScanCam.html";
    public const int MaxFileBytes = 16 * 1024 * 1024;
    public const int MaxImageBytes = 4 * 1024 * 1024;
    public const int MaxImagePixels = 4_000_000;
    public const int MaxMessageChars = ((MaxFileBytes + 2) / 3 * 4) + 32 * 1024;
    public static readonly string[] FileMimes = ["text/csv", "application/json", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];
    private static readonly HashSet<string> Actions = ["capabilities", "ocr", "save-file", "share-file", "purchase", "restore", "entitlement"];

    public static bool IsAppUrl(string? value)
    {
        return Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
            uri.Scheme == "https" && uri.Host == AppHost && uri.IsDefaultPort &&
            uri.UserInfo.Length == 0 && uri.AbsolutePath == "/ScanCam.html" && uri.Query.Length == 0;
    }

    public static bool IsAppOrigin(string? value)
    {
        return Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
            uri.Scheme == "https" && uri.Host == AppHost && uri.IsDefaultPort && uri.UserInfo.Length == 0;
    }

    public static Uri? ExternalUrl(string? value)
    {
        return value is { Length: > 0 and <= 4096 } && Uri.TryCreate(value, UriKind.Absolute, out var uri) &&
            (uri.Scheme == "https" || uri.Scheme == "http") && uri.Host.Length > 0 &&
            uri.Host != AppHost && uri.UserInfo.Length == 0 ? uri : null;
    }

    public static bool IsId(string? value) => value is { Length: >= 1 and <= 64 } &&
        value.All(c => c is >= 'a' and <= 'z' or >= 'A' and <= 'Z' or >= '0' and <= '9' or '.' or '_' or ':' or '-');

    public static bool TryMessage(string? text, out JsonElement body)
    {
        body = default;
        if (text is null || text.Length > MaxMessageChars) return false;
        try
        {
            using var json = JsonDocument.Parse(text, new JsonDocumentOptions { MaxDepth = 12 });
            if (json.RootElement.ValueKind != JsonValueKind.Object) return false;
            // Ambiguous duplicate properties must not disagree between native and JS parsers.
            var keys = new HashSet<string>(StringComparer.Ordinal);
            foreach (var item in json.RootElement.EnumerateObject()) if (!keys.Add(item.Name)) return false;
            body = json.RootElement.Clone();
            return true;
        }
        catch (JsonException) { return false; }
    }

    public static string? String(JsonElement body, string key) =>
        body.TryGetProperty(key, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    public static bool TryRequest(JsonElement body, out BridgeRequest? request)
    {
        request = null;
        if (!body.TryGetProperty("v", out var version) || version.ValueKind != JsonValueKind.Number || !version.TryGetInt32(out var v) || v != 2 ||
            String(body, "type") != "request") return false;
        var id = String(body, "id");
        var action = String(body, "action");
        if (!IsId(id) || action is null || !Actions.Contains(action)) return false;
        request = new BridgeRequest(id!, action, body);
        return true;
    }

    public static byte[]? DecodeBase64(JsonElement body, int maximum)
    {
        var value = String(body, "base64");
        if (value is null || value.Length > ((maximum + 2) / 3 * 4) || value.Any(char.IsWhiteSpace)) return null;
        try
        {
            var bytes = Convert.FromBase64String(value);
            return bytes.Length <= maximum ? bytes : null;
        }
        catch (FormatException) { return null; }
    }

    public static ExportFile? Export(JsonElement body, bool allowLegacyText = false)
    {
        var mime = String(body, "mime");
        if (mime is null || !FileMimes.Contains(mime)) return null;
        byte[]? bytes;
        if (body.TryGetProperty("base64", out _))
        {
            if (body.TryGetProperty("text", out _)) return null;
            bytes = DecodeBase64(body, MaxFileBytes);
        }
        else if (allowLegacyText && mime != FileMimes[2] && String(body, "text") is string text && Encoding.UTF8.GetByteCount(text) <= MaxFileBytes)
            bytes = Encoding.UTF8.GetBytes(text);
        else return null;
        return bytes is null ? null : new ExportFile(SafeName(String(body, "name"), mime), mime, bytes);
    }

    public static string SafeName(string? value, string mime)
    {
        var extension = mime == FileMimes[2] ? ".xlsx" : mime == "application/json" ? ".json" : ".csv";
        var name = new string((value ?? "ScanCam").Where(c => char.IsLetterOrDigit(c) || c is ' ' or '-' or '_' or '.').Take(160).ToArray()).Trim(' ', '.');
        if (name.EndsWith(extension, StringComparison.OrdinalIgnoreCase)) name = name[..^extension.Length];
        name = name.Trim(' ', '.');
        if (name.Length > 110) name = name[..110];
        if (string.IsNullOrWhiteSpace(name)) name = "ScanCam";
        var reserved = name.Split('.')[0].ToUpperInvariant();
        if (reserved is "CON" or "PRN" or "AUX" or "NUL" ||
            (reserved.Length == 4 && (reserved.StartsWith("COM") || reserved.StartsWith("LPT")) && reserved[3] is >= '0' and <= '9')) name = "ScanCam-" + name;
        return name + extension;
    }
}
