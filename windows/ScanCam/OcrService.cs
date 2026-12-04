using System.Text.Json;
using global::Windows.ApplicationModel;
using global::Windows.Graphics.Imaging;
using global::Windows.Media.Ocr;
using global::Windows.Storage.Streams;

namespace ScanCam.Windows;

internal static class OcrService
{
    private static int running;
    public static bool HasPackageIdentity
    {
        get { try { return Package.Current.Id.Name.Length > 0; } catch { return false; } }
    }

    public static bool IsAvailable
    {
        get
        {
            if (!HasPackageIdentity) return false;
            try { return OcrEngine.TryCreateFromUserProfileLanguages() is not null; }
            catch { return false; }
        }
    }

    public static async Task<object> RecognizeAsync(JsonElement body, CancellationToken token)
    {
        token.ThrowIfCancellationRequested();
        if (!IsAvailable) throw new BridgeUnavailableException("ocr-language-or-package-unavailable");
        if (Interlocked.CompareExchange(ref running, 1, 0) != 0) throw new BridgeInputException("ocr-busy");
        Task<object> recognition;
        try
        {
            var mime = HostProtocol.String(body, "mime");
            if (mime != "image/png" && mime != "image/jpeg") throw new BridgeInputException("invalid-image-type");
            var bytes = HostProtocol.DecodeBase64(body, HostProtocol.MaxImageBytes);
            if (bytes is null || bytes.Length == 0) throw new BridgeInputException("invalid-image-size");
            recognition = RecognizeCoreAsync(bytes, mime);
        }
        catch { Volatile.Write(ref running, 0); throw; }
        // A timeout ends the caller's wait, not necessarily the Windows operation.
        // Keep the backend slot and image alive until real completion; never stack OCR jobs.
        _ = recognition.ContinueWith(failed => { _ = failed.Exception; }, CancellationToken.None,
            TaskContinuationOptions.OnlyOnFaulted | TaskContinuationOptions.ExecuteSynchronously, TaskScheduler.Default);
        return await recognition.WaitAsync(token);
    }

    private static async Task<object> RecognizeCoreAsync(byte[] bytes, string mime)
    {
        try
        {
            // The page supplies a crop from its existing camera; this host never opens a second camera.
            using var stream = new InMemoryRandomAccessStream();
            using (var writer = new DataWriter(stream))
            {
                writer.WriteBytes(bytes);
                await writer.StoreAsync().AsTask().ConfigureAwait(false);
                writer.DetachStream();
            }
            Array.Clear(bytes);
            stream.Seek(0);
            var decoder = await BitmapDecoder.CreateAsync(stream).AsTask().ConfigureAwait(false);
            var expectedCodec = mime == "image/png" ? BitmapDecoder.PngDecoderId : BitmapDecoder.JpegDecoderId;
            if (decoder.DecoderInformation.CodecId != expectedCodec || decoder.PixelWidth == 0 || decoder.PixelHeight == 0 ||
                (long)decoder.PixelWidth * decoder.PixelHeight > HostProtocol.MaxImagePixels ||
                decoder.PixelWidth > OcrEngine.MaxImageDimension || decoder.PixelHeight > OcrEngine.MaxImageDimension)
                throw new BridgeInputException("invalid-image-dimensions");

            using var bitmap = await decoder.GetSoftwareBitmapAsync(BitmapPixelFormat.Bgra8, BitmapAlphaMode.Premultiplied).AsTask().ConfigureAwait(false);
            var engine = OcrEngine.TryCreateFromUserProfileLanguages() ?? throw new BridgeUnavailableException("ocr-language-unavailable");
            var result = await engine.RecognizeAsync(bitmap).AsTask().ConfigureAwait(false);
            // No spelling replacement, certainty score or retained image: the web UI asks for confirmation.
            return new { text = result.Text, lines = result.Lines.Select(line => new { text = line.Text }).ToArray() };
        }
        finally { Array.Clear(bytes); Volatile.Write(ref running, 0); }
    }
}

internal sealed class BridgeInputException(string code) : Exception(code) { }
internal sealed class BridgeUnavailableException(string code) : Exception(code) { }
