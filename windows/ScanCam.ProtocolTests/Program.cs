using System.Text;
using System.Text.Json;
using ScanCam.Windows;

var checks = 0;
void Check(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
    checks++;
}
JsonElement Parse(object body) => JsonSerializer.SerializeToElement(body);

Check(HostProtocol.IsAppUrl("https://app.scancam.invalid/ScanCam.html#list"), "Trusted document should be accepted.");
foreach (var value in new[] { "https://app.scancam.invalid.evil/ScanCam.html", "http://app.scancam.invalid/ScanCam.html",
    "https://user@app.scancam.invalid/ScanCam.html", "https://app.scancam.invalid:8443/ScanCam.html",
    "https://app.scancam.invalid/foreign.html", "https://app.scancam.invalid/ScanCam.html?x=1", "file:///ScanCam.html", "about:blank" })
    Check(!HostProtocol.IsAppUrl(value), "Untrusted document accepted: " + value);
foreach (var value in new[] { "javascript:alert(1)", "data:text/html,test", "file:///C:/test", "ftp://example.com", "https://a:b@example.com", "https://app.scancam.invalid/" })
    Check(HostProtocol.ExternalUrl(value) is null, "Unsafe external URI accepted.");
Check(HostProtocol.ExternalUrl("https://example.com/path?a=1") is not null, "Normal external link rejected.");

Check(HostProtocol.IsId("sc-1234:abc_def.0"), "Expected request ID rejected.");
foreach (var id in new[] { "", new string('a', 65), "id\n2", "idé", "id quoted\"", "id/2" })
    Check(!HostProtocol.IsId(id), "Malformed request ID accepted.");

Check(!HostProtocol.TryMessage("[]", out _), "Array protocol message accepted.");
Check(!HostProtocol.TryMessage("{\"v\":2,\"v\":1}", out _), "Duplicate top-level properties accepted.");
Check(!HostProtocol.TryMessage("{", out _), "Invalid JSON accepted.");
Check(!HostProtocol.TryMessage(new string(' ', HostProtocol.MaxMessageChars + 1), out _), "Oversized message accepted.");
Check(HostProtocol.TryMessage("{\"v\":2,\"type\":\"request\",\"id\":\"sc-1\",\"action\":\"capabilities\"}", out var message) &&
      HostProtocol.TryRequest(message, out var request) && request?.Id == "sc-1", "Valid request rejected.");
foreach (var version in new object[] { "2", true, new { bogus = 2 }, 1, 3, 2.5 })
    Check(!HostProtocol.TryRequest(Parse(new { v = version, type = "request", id = "sc-2", action = "capabilities" }), out _), "Malformed version accepted or crashed.");
Check(!HostProtocol.TryRequest(Parse(new { v = 2, type = "request", id = "sc-2", action = "execute" }), out _), "Arbitrary native action accepted.");

var values = "00000123;1234567890123456789012345;1E10;01-02;O0I1;'original;é\n=SUM(A1:A2)";
var bytes = Encoding.UTF8.GetBytes(values);
var file = HostProtocol.Export(Parse(new { name = "inventaire.csv", mime = "text/csv", base64 = Convert.ToBase64String(bytes) }));
Check(file is not null && bytes.SequenceEqual(file.Bytes), "Text payload changed during binary transfer.");
Check(HostProtocol.Export(Parse(new { name = "x.xlsx", mime = HostProtocol.FileMimes[2], text = "fake csv" }), true) is null, "XLSX incorrectly accepted as legacy text.");
Check(HostProtocol.Export(Parse(new { name = "x", mime = "text/html", base64 = "" })) is null, "Unsupported MIME accepted.");
Check(HostProtocol.Export(Parse(new { name = "x", mime = "text/csv", base64 = "AA==", text = "both" })) is null, "Ambiguous file representations accepted.");
Check(HostProtocol.DecodeBase64(Parse(new { base64 = "A A==" }), 100) is null, "Whitespace base64 accepted.");
Check(HostProtocol.DecodeBase64(Parse(new { base64 = "%%%" }), 100) is null, "Invalid base64 accepted.");
Check(HostProtocol.DecodeBase64(Parse(new { base64 = Convert.ToBase64String(new byte[101]) }), 100) is null, "Decoded byte limit ignored.");
var safe = HostProtocol.SafeName("../../CON.csv", "text/csv");
Check(safe == "ScanCam-CON.csv", "Filename traversal or reserved name not removed.");
Check(HostProtocol.SafeName("../../.xlsx", HostProtocol.FileMimes[2]) == "xlsx.xlsx", "Filename fallback differs unexpectedly.");
Check(HostProtocol.SafeName("étiquette", "application/json") == "étiquette.json", "Unicode filename lost or extension incorrect.");
Check(HostProtocol.SafeName("aux", "application/json") == "ScanCam-aux.json", "Windows reserved basename accepted.");

Console.WriteLine($"Windows protocol: {checks} safety and transfer checks passed.");
