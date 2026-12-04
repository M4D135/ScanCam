using System.Diagnostics;
using System.IO;
using System.Text.Json;
using System.Windows;
using System.Windows.Interop;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;

namespace ScanCam.Windows;

public partial class MainWindow : Window
{
    private readonly Dictionary<string, CancellationTokenSource> active = new(StringComparer.Ordinal);
    private readonly HashSet<string> activeActions = new(StringComparer.Ordinal);
    private readonly HashSet<string> completed = new(StringComparer.Ordinal);
    private readonly Queue<string> completionOrder = new();
    private StoreService? store;
    private int generation;
    private int ownedDialogDepth;
    private bool closed;

    public MainWindow()
    {
        InitializeComponent();
        Loaded += async (_, _) => await InitializeAsync();
        StateChanged += (_, _) => SetHidden(WindowState == WindowState.Minimized);
        Deactivated += (_, _) =>
        {
            // Owned file/Store dialogs are part of the current action, not an app switch.
            if (ownedDialogDepth == 0 && !activeActions.Contains("save-file") && !activeActions.Contains("purchase")) SetHidden(true);
        };
        Activated += async (_, _) =>
        {
            SetHidden(false);
            if (store is not null)
            {
                using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(15));
                try { await store.RefreshAsync(timeout.Token); } catch (OperationCanceledException) { }
            }
        };
        SystemEvents.SessionSwitch += OnSessionSwitch;
        Closed += (_, _) =>
        {
            Send(new { v = 2, type = "lifecycle", state = "hidden" });
            closed = true;
            CancelAll();
            SystemEvents.SessionSwitch -= OnSessionSwitch;
            store?.Dispose();
            Browser.Dispose();
        };
    }

    private async Task InitializeAsync()
    {
        try
        {
            _ = CoreWebView2Environment.GetAvailableBrowserVersionString();
            var webDirectory = Path.Combine(AppContext.BaseDirectory, "Web");
            if (!File.Exists(Path.Combine(webDirectory, "ScanCam.html")))
                throw new FileNotFoundException("Reader missing from application package.");
            // Preserve this path and the virtual origin across all releases. No local HTTP server.
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ScanCam", "WebView2");
            Directory.CreateDirectory(profile);
            var environment = await CoreWebView2Environment.CreateAsync(userDataFolder: profile);
            await Browser.EnsureCoreWebView2Async(environment);
            var core = Browser.CoreWebView2;
            core.Settings.AreHostObjectsAllowed = false;
            core.Settings.IsWebMessageEnabled = true;
            core.Settings.IsStatusBarEnabled = false;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
#if !DEBUG
            core.Settings.AreDevToolsEnabled = false;
#endif
            core.SetVirtualHostNameToFolderMapping(HostProtocol.AppHost, webDirectory, CoreWebView2HostResourceAccessKind.Deny);
            core.NavigationStarting += (_, args) =>
            {
                if (!HostProtocol.IsAppUrl(args.Uri)) { args.Cancel = true; return; }
                CancelAll();
                completed.Clear();
                completionOrder.Clear();
            };
            core.FrameNavigationStarting += (_, args) => args.Cancel = true;
            core.NewWindowRequested += (_, args) =>
            {
                args.Handled = true;
                if (args.IsUserInitiated && HostProtocol.IsAppUrl(core.Source)) OpenExternal(args.Uri);
            };
            // Keep scanned images, codes and lists local. The native Store uses its own APIs.
            core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            core.WebResourceRequested += (_, args) =>
            {
                if (Uri.TryCreate(args.Request.Uri, UriKind.Absolute, out var uri) &&
                    (uri.Scheme == "http" || uri.Scheme == "https") && !HostProtocol.IsAppOrigin(args.Request.Uri))
                    args.Response = environment.CreateWebResourceResponse(null, 403, "Local content only", "Content-Type: text/plain");
            };
            core.PermissionRequested += PermissionRequested;
            core.WebMessageReceived += MessageReceived;
            core.NavigationCompleted += (_, args) =>
            {
                if (args.IsSuccess && HostProtocol.IsAppUrl(core.Source)) StartupPanel.Visibility = Visibility.Collapsed;
                else ShowStartupError("Le lecteur ne peut pas s’ouvrir. Ferme puis relance ScanCam. / The reader could not open. Close and reopen ScanCam.");
            };
            core.ProcessFailed += (_, _) =>
            {
                CancelAll();
                ShowStartupError("Le lecteur s’est interrompu. Ferme puis relance ScanCam ; les données enregistrées sont conservées. / The reader stopped. Close and reopen ScanCam; saved data is retained.");
            };
            await core.AddScriptToExecuteOnDocumentCreatedAsync(Bootstrap);
            store = new StoreService(new WindowInteropHelper(this).Handle, Dispatcher);
            store.Changed += value => Send(WithEnvelope(value, "entitlement"));
            core.Navigate(HostProtocol.AppUrl);
        }
        catch (WebView2RuntimeNotFoundException)
        {
            ShowStartupError("Le runtime Microsoft Edge WebView2 est nécessaire. Installe-le puis relance ScanCam. / Microsoft Edge WebView2 Runtime is required. Install it, then reopen ScanCam.");
            RuntimeHelp.Visibility = Visibility.Visible;
        }
        catch
        {
            ShowStartupError("Impossible d’ouvrir ScanCam. Vérifie que le dossier Web et ton dossier utilisateur sont accessibles. / ScanCam could not open. Check that the Web folder and your user data folder are accessible.");
        }
    }

    private void ShowStartupError(string text)
    {
        StartupMessage.Text = text;
        StartupPanel.Visibility = Visibility.Visible;
    }

    private void PermissionRequested(object? sender, CoreWebView2PermissionRequestedEventArgs args)
    {
        args.SavesInProfile = false;
        if (args.PermissionKind != CoreWebView2PermissionKind.Camera || !HostProtocol.IsAppOrigin(args.Uri) ||
            !HostProtocol.IsAppUrl(Browser.CoreWebView2.Source))
        { args.State = CoreWebView2PermissionState.Deny; return; }
        ownedDialogDepth++;
        try
        {
            var consent = MessageBox.Show(this,
                "Autoriser ScanCam à utiliser la caméra pour lire les étiquettes ? Les images restent sur cet appareil.\n\nAllow ScanCam to use the camera to read labels? Images stay on this device.",
                "ScanCam — Caméra / Camera", MessageBoxButton.YesNo, MessageBoxImage.Question);
            args.State = consent == MessageBoxResult.Yes ? CoreWebView2PermissionState.Allow : CoreWebView2PermissionState.Deny;
            // The user can retry a denial, and Windows privacy settings remain authoritative.
            args.SavesInProfile = consent == MessageBoxResult.Yes;
        }
        finally { ownedDialogDepth--; }
    }

    private async void MessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (closed || !HostProtocol.IsAppUrl(args.Source) || !HostProtocol.IsAppUrl(Browser.CoreWebView2.Source)) return;
        string text;
        try { text = args.TryGetWebMessageAsString(); } catch { return; }
        if (!HostProtocol.TryMessage(text, out var body)) return;
        if (!body.TryGetProperty("v", out var version) || version.ValueKind != JsonValueKind.Number || !version.TryGetInt32(out var v) || (v != 1 && v != 2)) return;
        var type = HostProtocol.String(body, "type");
        if (v == 2 && type == "cancel")
        {
            var id = HostProtocol.String(body, "id");
            if (HostProtocol.IsId(id) && active.TryGetValue(id!, out var cancellation)) cancellation.Cancel();
            return;
        }
        if (HostProtocol.TryRequest(body, out var request))
        {
            await ProcessRequestAsync(request!);
            return;
        }
        // Existing, narrowly scoped v1 actions keep the shared reader compatible.
        try
        {
            switch (type)
            {
                case "hello": Send(new { v = 2, type = "hello", platform = "windows", protocolVersion = 2 }); break;
                case "copy":
                    var copy = HostProtocol.String(body, "text");
                    if (copy is { Length: > 0 and <= 1_000_000 }) Clipboard.SetText(copy);
                    break;
                case "open-url": OpenExternal(HostProtocol.String(body, "url")); break;
                case "open-settings": Process.Start(new ProcessStartInfo("ms-settings:privacy-webcam") { UseShellExecute = true }); break;
                case "state": break;
                case "save-file":
                    var file = HostProtocol.Export(body, allowLegacyText: true);
                    if (file is null) { Send(new { v = 1, type = "save-result", status = "failed" }); break; }
                    await LegacySaveAsync(file);
                    break;
                case "share-file": Send(new { v = 1, type = "save-result", status = "failed" }); break;
            }
        }
        catch { Send(new { v = 1, type = "save-result", status = "failed" }); }
    }

    private async Task ProcessRequestAsync(BridgeRequest request)
    {
        if (completed.Contains(request.Id) || active.ContainsKey(request.Id)) { Reply(request.Id, "failed", new { error = "duplicate-id" }); return; }
        if (active.Count >= 8 || ((request.Action is "ocr" or "save-file" or "purchase") && activeActions.Contains(request.Action)))
        { Reply(request.Id, "failed", new { error = "busy" }); return; }
        using var cancellation = new CancellationTokenSource(TimeSpan.FromSeconds(request.Action is "save-file" or "purchase" ? 300 : 15));
        active.Add(request.Id, cancellation);
        activeActions.Add(request.Action);
        var epoch = generation;
        try
        {
            object? result = null;
            switch (request.Action)
            {
                case "capabilities":
                    result = new { platform = "windows", edition = store?.Edition ?? "free", ocr = OcrService.IsAvailable,
                        files = HostProtocol.FileMimes, purchases = store?.IsAvailable == true,
                        limits = new { maxFileBytes = HostProtocol.MaxFileBytes, maxImageBytes = HostProtocol.MaxImageBytes, maxImagePixels = HostProtocol.MaxImagePixels } };
                    break;
                case "ocr": result = await OcrService.RecognizeAsync(request.Body, cancellation.Token); break;
                case "save-file":
                    var file = HostProtocol.Export(request.Body) ?? throw new BridgeInputException("invalid-file");
                    var saved = await SaveAsync(file, cancellation.Token);
                    if (saved is null) throw new OperationCanceledException(cancellation.Token);
                    result = new { name = saved };
                    break;
                case "share-file": throw new BridgeUnavailableException("use-save-file");
                case "entitlement":
                    if (store is null) throw new BridgeUnavailableException("store-not-ready");
                    await store.RefreshAsync(cancellation.Token);
                    result = await store.LoadProductAsync(cancellation.Token);
                    break;
                case "restore":
                    if (store?.IsAvailable != true) throw new BridgeUnavailableException("store-not-configured");
                    result = await store.RefreshAsync(cancellation.Token);
                    break;
                case "purchase":
                    if (store is null) throw new BridgeUnavailableException("store-not-ready");
                    result = await store.PurchaseAsync(cancellation.Token);
                    break;
            }
            if (request.Action != "save-file") cancellation.Token.ThrowIfCancellationRequested();
            if (epoch == generation) Reply(request.Id, "ok", result);
        }
        catch (OperationCanceledException) { if (epoch == generation) Reply(request.Id, "cancelled"); }
        catch (BridgeUnavailableException error) { if (epoch == generation) Reply(request.Id, "unavailable", new { error = error.Message }); }
        catch (BridgeInputException error) { if (epoch == generation) Reply(request.Id, "failed", new { error = error.Message }); }
        catch { if (epoch == generation) Reply(request.Id, "failed", new { error = "native-operation-failed" }); }
        finally
        {
            active.Remove(request.Id);
            activeActions.Remove(request.Action);
            completed.Add(request.Id);
            completionOrder.Enqueue(request.Id);
            while (completionOrder.Count > 256) completed.Remove(completionOrder.Dequeue());
        }
    }

    private async Task<string?> SaveAsync(ExportFile file, CancellationToken token)
    {
        token.ThrowIfCancellationRequested();
        var extension = Path.GetExtension(file.Name);
        var picker = new SaveFileDialog { FileName = file.Name, DefaultExt = extension, AddExtension = true,
            Filter = $"ScanCam (*{extension})|*{extension}", OverwritePrompt = true, CheckPathExists = true,
            Title = "Enregistrer / Save — ScanCam" };
        if (picker.ShowDialog(this) != true) return null;
        token.ThrowIfCancellationRequested();
        // Only a path picked by the user reaches the filesystem. Preserve a previous export until the replacement is complete.
        var directory = Path.GetDirectoryName(picker.FileName)!;
        var temporary = Path.Combine(directory, ".scancam-" + Guid.NewGuid().ToString("N") + ".tmp");
        try
        {
            await using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None, 64 * 1024, FileOptions.Asynchronous | FileOptions.WriteThrough))
            {
                await output.WriteAsync(file.Bytes, token);
                await output.FlushAsync(token);
            }
            token.ThrowIfCancellationRequested();
            File.Move(temporary, picker.FileName, overwrite: true);
            return Path.GetFileName(picker.FileName);
        }
        finally
        {
            Array.Clear(file.Bytes);
            if (File.Exists(temporary)) { try { File.Delete(temporary); } catch { /* No user data is removed on cleanup failure. */ } }
        }
    }

    private async Task LegacySaveAsync(ExportFile file)
    {
        if (activeActions.Contains("save-file")) { Send(new { v = 1, type = "save-result", status = "failed" }); return; }
        activeActions.Add("save-file");
        var id = "legacy-" + Guid.NewGuid().ToString("N");
        using var token = new CancellationTokenSource(TimeSpan.FromMinutes(5));
        active.Add(id, token);
        var epoch = generation;
        try
        {
            var saved = await SaveAsync(file, token.Token);
            if (epoch == generation) Send(new { v = 1, type = "save-result", status = saved is not null ? "saved" : "cancelled", name = saved ?? file.Name });
        }
        catch (OperationCanceledException) { if (epoch == generation) Send(new { v = 1, type = "save-result", status = "cancelled" }); }
        catch { if (epoch == generation) Send(new { v = 1, type = "save-result", status = "failed" }); }
        finally { active.Remove(id); activeActions.Remove("save-file"); }
    }

    private static Dictionary<string, object?> WithEnvelope(object? payload, string type, string? id = null, string? status = null)
    {
        var result = new Dictionary<string, object?>();
        if (payload is not null)
        {
            foreach (var item in JsonSerializer.SerializeToElement(payload).EnumerateObject()) result[item.Name] = item.Value.Clone();
        }
        result["v"] = 2;
        result["type"] = type;
        if (id is not null) result["id"] = id;
        if (status is not null) result["status"] = status;
        return result;
    }

    private void Reply(string id, string status, object? payload = null) => Send(WithEnvelope(payload, "response", id, status));
    private void Send(object message)
    {
        if (!Dispatcher.CheckAccess()) { _ = Dispatcher.InvokeAsync(() => Send(message)); return; }
        if (closed || Browser.CoreWebView2 is null || !HostProtocol.IsAppUrl(Browser.CoreWebView2.Source)) return;
        try { Browser.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(message)); } catch { /* The document may have just closed. */ }
    }

    private void CancelAll()
    {
        generation++;
        foreach (var cancellation in active.Values.ToArray()) cancellation.Cancel();
    }

    private void SetHidden(bool hidden)
    {
        Send(new { v = 2, type = "lifecycle", state = hidden ? "hidden" : "visible" });
        if (hidden) CancelAll();
    }

    private void OnSessionSwitch(object sender, SessionSwitchEventArgs args)
    {
        if (args.Reason is SessionSwitchReason.SessionLock or SessionSwitchReason.SessionLogoff)
            _ = Dispatcher.InvokeAsync(() => SetHidden(true));
    }

    private void OpenExternal(string? value)
    {
        var url = HostProtocol.ExternalUrl(value);
        if (url is null) return;
        try { Process.Start(new ProcessStartInfo(url.AbsoluteUri) { UseShellExecute = true }); } catch { /* No data or arbitrary command is exposed. */ }
    }

    private void OpenRuntimeHelp(object sender, RoutedEventArgs e) => OpenExternal("https://developer.microsoft.com/microsoft-edge/webview2/");

    private const string Bootstrap = """
        (() => {
          if (location.origin !== 'https://app.scancam.invalid' || window.top !== window || window.ScanCamHost) return;
          const listeners = new Set();
          const host = Object.freeze({
            platform: 'windows', protocolVersion: 2,
            postMessage(message) { if (typeof message === 'string') chrome.webview.postMessage(message); },
            addEventListener(type, listener) { if (type === 'message' && typeof listener === 'function') listeners.add(listener); },
            removeEventListener(type, listener) { if (type === 'message') listeners.delete(listener); }
          });
          chrome.webview.addEventListener('message', event => {
            const data = typeof event.data === 'string' ? event.data : JSON.stringify(event.data);
            for (const listener of listeners) { try { listener({data}); } catch (_) {} }
          });
          Object.defineProperty(window, 'ScanCamHost', {value: host});
        })();
        """;
}
