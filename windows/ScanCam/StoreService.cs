using System.IO;
using System.Text.Json;
using System.Windows.Threading;
using global::Windows.ApplicationModel;
using global::Windows.Services.Store;

namespace ScanCam.Windows;

internal sealed record StoreConfiguration(string Edition, string PackageIdentityName, string PackagePublisher, string ProductStoreId)
{
    public static StoreConfiguration Load()
    {
        var free = new StoreConfiguration("free", "", "", "");
        var path = Path.Combine(AppContext.BaseDirectory, "store-config.json");
        if (!File.Exists(path)) return free;
        // Configuration is native, beside the executable in a Store-signed package. The web page cannot set it.
        try
        {
            if (new FileInfo(path).Length > 16 * 1024) return new("store", "", "", "");
            var value = JsonSerializer.Deserialize<StoreConfiguration>(File.ReadAllText(path),
                new JsonSerializerOptions { PropertyNameCaseInsensitive = true });
            return value?.Edition == "free" ? free : value is { Edition: "store" } ? value : new("store", "", "", "");
        }
        catch { return new("store", "", "", ""); }
    }

    public bool MatchesPackage
    {
        get
        {
            if (Edition != "store" || string.IsNullOrWhiteSpace(PackageIdentityName) || string.IsNullOrWhiteSpace(PackagePublisher) ||
                ProductStoreId is not { Length: 12 } || !ProductStoreId.All(char.IsAsciiLetterOrDigit)) return false;
            try { return Package.Current.Id.Name == PackageIdentityName && Package.Current.Id.Publisher == PackagePublisher; }
            catch { return false; }
        }
    }
}

internal sealed record Entitlement(string state, bool owned, string source, string? price = null);

internal sealed class StoreService : IDisposable
{
    private readonly StoreConfiguration config;
    private readonly Dispatcher dispatcher;
    private readonly StoreContext? context;
    private Entitlement current = new("discovery", false, "none");
    private StoreProduct? product;
    private bool purchaseInProgress;
    private readonly SemaphoreSlim refreshLock = new(1, 1);
    public string Edition => config.Edition == "store" ? "store" : "free";
    public bool IsAvailable => context is not null;
    public Entitlement Current => current;
    public event Action<Entitlement>? Changed;

    public StoreService(nint window, Dispatcher dispatcher)
    {
        config = StoreConfiguration.Load();
        this.dispatcher = dispatcher;
        if (!config.MatchesPackage) return;
        try
        {
            context = StoreContext.GetDefault();
            WinRT.Interop.InitializeWithWindow.Initialize(context, window);
            context.OfflineLicensesChanged += OnLicensesChanged;
        }
        catch { context = null; }
    }

    private void Set(Entitlement value)
    {
        current = value;
        Changed?.Invoke(value);
    }

    private void OnLicensesChanged(StoreContext sender, object args)
    {
        _ = dispatcher.InvokeAsync(async () => { try { await RefreshAsync(CancellationToken.None); } catch { /* Next foreground refresh retries. */ } });
    }

    public async Task<Entitlement> RefreshAsync(CancellationToken token)
    {
        if (context is null)
        {
            Set(current with { state = Edition == "store" ? "unavailable" : "discovery" });
            return current;
        }
        await refreshLock.WaitAsync(token);
        try
        {
            // Microsoft documents that offline calls return the Store-managed license cache.
            // Never replace a failed query with an invented 'not purchased' result.
            var license = await context.GetAppLicenseAsync().AsTask(token);
            // AddOnLicenses contains currently valid durable rights; StoreLicense.IsActive
            // is reserved and always true, so it is deliberately not used as verification.
            var owned = license.AddOnLicenses.Values.Any(item =>
                (item.SkuStoreId == config.ProductStoreId || item.SkuStoreId.StartsWith(config.ProductStoreId + "/", StringComparison.OrdinalIgnoreCase)));
            var nextState = owned ? "purchased" : current.owned ? "revoked" : "discovery";
            Set(new Entitlement(nextState, owned, owned ? "store" : "none", current.price));
            return current;
        }
        catch (OperationCanceledException) { throw; }
        catch
        {
            Set(current with { state = "unavailable" });
            return current;
        }
        finally { refreshLock.Release(); }
    }

    public async Task<Entitlement> LoadProductAsync(CancellationToken token)
    {
        if (context is null) return await RefreshAsync(token);
        try
        {
            var result = await context.GetStoreProductsAsync(["Durable"], [config.ProductStoreId]).AsTask(token);
            if (result.ExtendedError is not null || !result.Products.TryGetValue(config.ProductStoreId, out product) || product.ProductKind != "Durable")
            {
                product = null;
                Set(current with { state = "unavailable" });
                return current;
            }
            Set(current with { price = product.Price.FormattedPrice });
            return current;
        }
        catch (OperationCanceledException) { throw; }
        catch { product = null; Set(current with { state = "unavailable" }); return current; }
    }

    public async Task<Entitlement> PurchaseAsync(CancellationToken token)
    {
        if (context is null) throw new BridgeUnavailableException("store-not-configured");
        if (purchaseInProgress) throw new BridgeInputException("purchase-in-progress");
        purchaseInProgress = true;
        try
        {
            await LoadProductAsync(token);
            if (product is null) throw new BridgeUnavailableException("store-product-unavailable");
            await RefreshAsync(token);
            if (current.owned) return current;
            Set(current with { state = "purchasing" });
            // UI-thread call, owned by this WPF window; never invoked by page-load or an automatic retry.
            var purchase = await context.RequestPurchaseAsync(config.ProductStoreId).AsTask(token);
            if (purchase.Status is StorePurchaseStatus.Succeeded or StorePurchaseStatus.AlreadyPurchased)
            {
                await RefreshAsync(token);
                if (!current.owned) Set(current with { state = "pending" });
            }
            else if (purchase.Status == StorePurchaseStatus.NotPurchased) Set(current with { state = "cancelled" });
            else Set(current with { state = "unavailable" });
            return current;
        }
        catch (OperationCanceledException) { Set(current with { state = "cancelled" }); throw; }
        finally { purchaseInProgress = false; }
    }

    public void Dispose()
    {
        if (context is not null) context.OfflineLicensesChanged -= OnLicensesChanged;
        // In-flight WinRT calls may be unwinding; do not dispose their semaphore underneath them.
    }
}
