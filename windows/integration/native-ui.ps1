# External test driver only. This file is never included in ScanCam's publish output.
# Windows PowerShell 5.1 provides the .NET Framework UI Automation client assemblies.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('preflight', 'diagnose', 'inspect', 'fit', 'capture', 'save', 'cancel', 'close')][string]$Mode,
    [int]$TargetProcessId,
    [string]$ExpectedExecutable,
    [string]$TestRoot,
    [int]$DebugPort,
    [string]$OutputDirectory,
    [string]$Destination,
    [string]$Screenshot
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)

if ($Mode -eq 'preflight') {
    Add-Type -Path (Join-Path $PSScriptRoot 'process-security.cs')
    $os = Get-CimInstance Win32_OperatingSystem
    [ordered]@{
        userInteractive = [Environment]::UserInteractive
        sessionId = [Diagnostics.Process]::GetCurrentProcess().SessionId
        operatingSystem = $os.Caption
        operatingSystemVersion = $os.Version
        powershell = $PSVersionTable.PSVersion.ToString()
        alreadyRunning = @(Get-Process -Name ScanCam -ErrorAction SilentlyContinue).Count
        processSecurity = [ScanCamProcessSecurity]::DescribeProcess($PID)
        webViewRuntime = (& (Join-Path $PSScriptRoot 'runtime-probe.ps1') -Executable $ExpectedExecutable | ConvertFrom-Json)
    } | ConvertTo-Json -Compress
    exit 0
}

if (-not (Test-Path -LiteralPath (Join-Path $TestRoot '.scancam-native-smoke'))) { throw 'The isolated test directory marker is missing.' }
$target = Get-Process -Id $TargetProcessId -ErrorAction SilentlyContinue
if (-not $target) {
    if ($Mode -eq 'close') { @{ exited = $true } | ConvertTo-Json -Compress; exit 0 }
    throw 'The launched ScanCam process has exited.'
}
if (-not [string]::Equals([IO.Path]::GetFullPath($target.Path), [IO.Path]::GetFullPath($ExpectedExecutable), [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Refusing to operate on an executable other than the one launched by this test.'
}

if ($Mode -eq 'diagnose') {
    # Startup failure evidence only: exact child process, runtime flags and the
    # static WPF status TextBlock. Do not inspect HTML or unverified user data.
    Add-Type -Path (Join-Path $PSScriptRoot 'process-security.cs')
    $hostSecurity = [ScanCamProcessSecurity]::DescribeProcess($TargetProcessId)
    $processes = @(Get-CimInstance Win32_Process)
    $descendants = [Collections.Generic.HashSet[int]]::new()
    [void]$descendants.Add($TargetProcessId)
    do {
        $changed = $false
        foreach ($candidate in $processes) {
            if ($descendants.Contains([int]$candidate.ParentProcessId) -and $descendants.Add([int]$candidate.ProcessId)) { $changed = $true }
        }
    } while ($changed)
    $isolated = [IO.Path]::GetFullPath((Join-Path $TestRoot 'profile')).TrimEnd('\')
    $children = @($processes | Where-Object { $descendants.Contains([int]$_.ProcessId) -and $_.ProcessId -ne $TargetProcessId } | ForEach-Object {
        $profileMatch = [regex]::Match([string]$_.CommandLine, '--user-data-dir=(?:"(?<quoted>[^"]+)"|(?<plain>\S+))', 'IgnoreCase')
        $profileMatches = $false
        if ($profileMatch.Success) {
            $value = if ($profileMatch.Groups['quoted'].Success) { $profileMatch.Groups['quoted'].Value } else { $profileMatch.Groups['plain'].Value }
            $effective = [IO.Path]::GetFullPath($value).TrimEnd('\')
            $profileMatches = $effective.Equals($isolated, [StringComparison]::OrdinalIgnoreCase) -or $effective.StartsWith($isolated + '\', [StringComparison]::OrdinalIgnoreCase)
        }
        [ordered]@{ processId = $_.ProcessId; parentProcessId = $_.ParentProcessId; executableName = $_.Name
            profileArgumentPresent = $profileMatch.Success; profileIsolated = $profileMatches
            requestedDebugPortPresent = ([string]$_.CommandLine -match ('--remote-debugging-port=' + $DebugPort + '(?:\s|$)')) }
    })
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $DebugPort -ErrorAction SilentlyContinue | ForEach-Object {
        @{ address = $_.LocalAddress; owningProcess = $_.OwningProcess; ownedByTestTree = $descendants.Contains([int]$_.OwningProcess) }
    })
    $startup = @{ status = 'not-found' }
    try {
        Add-Type -AssemblyName UIAutomationClient
        Add-Type -AssemblyName UIAutomationTypes
        $target.Refresh()
        if ($target.MainWindowHandle -ne [IntPtr]::Zero) {
            $window = [Windows.Automation.AutomationElement]::FromHandle($target.MainWindowHandle)
            $condition = [Windows.Automation.AndCondition]::new(
                [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::AutomationIdProperty, 'StartupMessage'),
                [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::FrameworkIdProperty, 'WPF'))
            $message = $window.FindFirst([Windows.Automation.TreeScope]::Descendants, $condition)
            if ($message -and -not $message.Current.IsOffscreen) {
                $caption = $message.Current.Name
                if ($caption -match '^(Ouverture du lecteur|Le runtime Microsoft Edge WebView2|Impossible d|Le lecteur ne peut pas|Le lecteur s)') {
                    $startup = @{ status = 'visible'; automationId = 'StartupMessage'; framework = 'WPF'; text = $caption }
                }
            }
        }
    } catch { $startup = @{ status = 'unavailable'; error = $_.Exception.Message } }
    @{ appProcessId = $TargetProcessId; mainWindowPresent = ($target.MainWindowHandle -ne [IntPtr]::Zero); processSecurity = $hostSecurity
       childProcesses = $children; debugListeners = $listeners; startupMessage = $startup } | ConvertTo-Json -Depth 6 -Compress
    exit 0
}

if ($Mode -eq 'inspect') {
    Add-Type -Path (Join-Path $PSScriptRoot 'process-security.cs')
    $hostSecurity = [ScanCamProcessSecurity]::DescribeProcess($TargetProcessId)
    if (-not $hostSecurity.standardUser) { throw 'Refusing to attach to a ScanCam process that is not running as a standard user at Medium integrity.' }
    # Check the effective runtime command line, not merely the requested environment.
    # Only descendants of this test's WPF process are considered; no other profile is read.
    $processes = @(Get-CimInstance Win32_Process)
    $descendants = [Collections.Generic.HashSet[int]]::new()
    [void]$descendants.Add($TargetProcessId)
    do {
        $changed = $false
        foreach ($candidate in $processes) {
            if ($descendants.Contains([int]$candidate.ParentProcessId) -and $descendants.Add([int]$candidate.ProcessId)) { $changed = $true }
        }
    } while ($changed)
    $browsers = @($processes | Where-Object {
        $descendants.Contains([int]$_.ProcessId) -and $_.Name -ieq 'msedgewebview2.exe' -and $_.CommandLine -notmatch '(?:^|\s)--type='
    })
    if ($browsers.Count -ne 1) { throw "Expected one WebView2 browser child; observed $($browsers.Count)." }
    $runtime = $browsers[0]
    $match = [regex]::Match($runtime.CommandLine, '--user-data-dir=(?:"(?<quoted>[^"]+)"|(?<plain>\S+))', 'IgnoreCase')
    if (-not $match.Success) { throw 'The runtime did not expose its effective user data directory.' }
    $effective = if ($match.Groups['quoted'].Success) { $match.Groups['quoted'].Value } else { $match.Groups['plain'].Value }
    $effective = [IO.Path]::GetFullPath($effective).TrimEnd('\')
    $isolated = [IO.Path]::GetFullPath((Join-Path $TestRoot 'profile')).TrimEnd('\')
    if (-not ($effective.Equals($isolated, [StringComparison]::OrdinalIgnoreCase) -or $effective.StartsWith($isolated + '\', [StringComparison]::OrdinalIgnoreCase))) {
        throw 'Isolation check failed: the runtime is not using this test profile. No inventory action is permitted.'
    }
    $listeners = @(Get-NetTCPConnection -State Listen -LocalPort $DebugPort -ErrorAction Stop)
    if ($listeners.Count -eq 0) { throw 'The debugging listener was not found.' }
    foreach ($listener in $listeners) {
        if ($listener.LocalAddress -notin @('127.0.0.1', '::1') -or $listener.OwningProcess -ne $runtime.ProcessId) {
            throw 'The debugging listener must belong to this WebView2 child and bind only to loopback.'
        }
    }
    [ordered]@{
        appProcessId = $TargetProcessId
        appSessionId = $target.SessionId
        appFileVersion = $target.MainModule.FileVersionInfo.FileVersion
        appProductVersion = $target.MainModule.FileVersionInfo.ProductVersion
        processSecurity = $hostSecurity
        runtimeProcessId = $runtime.ProcessId
        runtimeFileVersion = [Diagnostics.FileVersionInfo]::GetVersionInfo($runtime.ExecutablePath).FileVersion
        effectiveProfile = $effective
        profileIsolated = $true
        listenerAddresses = @($listeners.LocalAddress)
        debugPort = $DebugPort
    } | ConvertTo-Json -Depth 4 -Compress
    exit 0
}

if ($Mode -eq 'close') {
    if (-not $target.CloseMainWindow()) { throw 'The test application did not accept a normal close request.' }
    if (-not $target.WaitForExit(20000)) { throw 'The test application did not close within 20 seconds.' }
    @{ exited = $true; graceful = $true } | ConvertTo-Json -Compress
    exit 0
}

Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.Windows.Forms
Add-Type -ReferencedAssemblies @([Windows.Automation.AutomationElement].Assembly.Location, [Windows.Automation.AutomationPattern].Assembly.Location) -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class ScanCamSmokeWindows {
    // Use a normal managed call frame for the Framework proxy loader. Dynamic
    // PowerShell call sites are not a reliable place for its caller inspection.
    public static void RegisterClientProviders(System.Reflection.AssemblyName assembly) {
        System.Windows.Automation.ClientSettings.RegisterClientSideProviderAssembly(assembly);
    }
    public static void ReplaceEditText(IntPtr dialog, IntPtr parent, IntPtr edit, uint processId, string text) {
        if (String.IsNullOrEmpty(text) || text.Length > 1024 || text.IndexOfAny(new char[] {'\0', '\r', '\n'}) >= 0)
            throw new ArgumentException("The test destination is not valid single-line edit text.");
        UIntPtr result;
        CheckEditTarget(dialog, parent, edit, processId);
        SetLastError(0);
        if (SendMessageTimeoutNumber(edit, 0x00B1, UIntPtr.Zero, new IntPtr(-1), 0x0023, 2000, out result) == IntPtr.Zero)
            throw new InvalidOperationException("EM_SETSEL failed or timed out; Win32 error " + Marshal.GetLastWin32Error());
        CheckEditTarget(dialog, parent, edit, processId);
        SetLastError(0);
        if (SendMessageTimeoutText(edit, 0x00C2, new UIntPtr(1), text, 0x0023, 2000, out result) == IntPtr.Zero)
            throw new InvalidOperationException("EM_REPLACESEL failed or timed out; Win32 error " + Marshal.GetLastWin32Error());
    }
    private static void CheckEditTarget(IntPtr dialog, IntPtr parent, IntPtr edit, uint expectedProcess) {
        uint owner;
        GetWindowThreadProcessId(edit, out owner);
        StringBuilder className = new StringBuilder(256);
        if (owner != expectedProcess || GetParent(edit) != parent || !IsChild(dialog, edit) ||
            !IsWindowVisible(edit) || !IsWindowEnabled(edit) || GetForegroundWindow() != dialog ||
            GetClassName(edit, className, className.Capacity) == 0 || !String.Equals(className.ToString(), "Edit", StringComparison.Ordinal))
            throw new InvalidOperationException("The native edit target or foreground dialog changed before text input.");
    }
    public delegate bool EnumCallback(IntPtr hwnd, IntPtr state);
    [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] public static extern bool EnumWindows(EnumCallback callback, IntPtr state);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int length);
    [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern bool IsChild(IntPtr parent, IntPtr child);
    [DllImport("user32.dll")] public static extern IntPtr GetParent(IntPtr hwnd);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr hwnd, StringBuilder text, int length);
    [DllImport("kernel32.dll")] private static extern void SetLastError(uint error);
    [DllImport("user32.dll", EntryPoint="SendMessageTimeoutW", SetLastError=true)]
    private static extern IntPtr SendMessageTimeoutNumber(IntPtr hwnd, uint message, UIntPtr wParam, IntPtr lParam, uint flags, uint timeout, out UIntPtr result);
    [DllImport("user32.dll", EntryPoint="SendMessageTimeoutW", CharSet=CharSet.Unicode, SetLastError=true)]
    private static extern IntPtr SendMessageTimeoutText(IntPtr hwnd, uint message, UIntPtr wParam, [MarshalAs(UnmanagedType.LPWStr)] string text, uint flags, uint timeout, out UIntPtr result);
    [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hwnd, out Rect rect);
    [DllImport("user32.dll", SetLastError=true)] public static extern bool SetWindowPos(IntPtr hwnd, IntPtr insertAfter, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hwnd);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hwnd, int command);
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
}
'@
[void][ScanCamSmokeWindows]::SetProcessDPIAware()

function Read-WindowBounds([IntPtr]$handle) {
    $rect = [ScanCamSmokeWindows+Rect]::new()
    if (-not [ScanCamSmokeWindows]::GetWindowRect($handle, [ref]$rect)) { throw 'Window bounds could not be read.' }
    return [Drawing.Rectangle]::FromLTRB($rect.Left, $rect.Top, $rect.Right, $rect.Bottom)
}

function Describe-Bounds([Drawing.Rectangle]$bounds) {
    return @{ x = $bounds.X; y = $bounds.Y; width = $bounds.Width; height = $bounds.Height }
}

function Fit-TestWindow([IntPtr]$handle) {
    # Move/resize only the test-owned window, never the display or screenshot pixels.
    if (-not [Environment]::UserInteractive) { return @{ status = 'unavailable'; reason = 'No interactive Windows desktop.' } }
    try {
        if ([ScanCamSmokeWindows]::IsIconic($handle)) { [void][ScanCamSmokeWindows]::ShowWindow($handle, 9) }
        $screen = [Windows.Forms.Screen]::FromHandle($handle)
        $work = $screen.WorkingArea
        $before = Read-WindowBounds $handle
        $width = [Math]::Min($before.Width, $work.Width - 16)
        $height = [Math]::Min($before.Height, $work.Height - 16)
        if ($width -lt 100 -or $height -lt 100) { throw 'No usable desktop working area.' }
        $x = [Math]::Max($work.Left + 8, [Math]::Min($before.Left, $work.Right - 8 - $width))
        $y = [Math]::Max($work.Top + 8, [Math]::Min($before.Top, $work.Bottom - 8 - $height))
        $changed = $before.X -ne $x -or $before.Y -ne $y -or $before.Width -ne $width -or $before.Height -ne $height
        if ($changed) {
            # SWP_NOZORDER | SWP_NOACTIVATE: do not affect other windows or focus.
            if (-not [ScanCamSmokeWindows]::SetWindowPos($handle, [IntPtr]::Zero, $x, $y, $width, $height, 0x0014)) {
                throw [ComponentModel.Win32Exception]::new([Runtime.InteropServices.Marshal]::GetLastWin32Error())
            }
            Start-Sleep -Milliseconds 250
        }
        $after = Read-WindowBounds $handle
        return @{ status = 'observed'; changed = $changed; fitsWorkingArea = $work.Contains($after)
            before = (Describe-Bounds $before); after = (Describe-Bounds $after)
            display = (Describe-Bounds $screen.Bounds); workingArea = (Describe-Bounds $work)
            virtualDesktop = (Describe-Bounds ([Windows.Forms.SystemInformation]::VirtualScreen)) }
    } catch { return @{ status = 'unavailable'; reason = $_.Exception.Message } }
}

if ($Mode -eq 'fit') {
    $target.Refresh()
    if ($target.MainWindowHandle -eq [IntPtr]::Zero) { throw 'The WPF main window is unavailable.' }
    Fit-TestWindow $target.MainWindowHandle | ConvertTo-Json -Depth 4 -Compress
    exit 0
}

function Find-SaveDialog {
    $found = [Collections.Generic.List[IntPtr]]::new()
    $callback = [ScanCamSmokeWindows+EnumCallback] {
        param([IntPtr]$handle, [IntPtr]$unused)
        $owner = [uint32]0
        [void][ScanCamSmokeWindows]::GetWindowThreadProcessId($handle, [ref]$owner)
        if ($owner -eq $TargetProcessId -and [ScanCamSmokeWindows]::IsWindowVisible($handle)) {
            $caption = [Text.StringBuilder]::new(512)
            [void][ScanCamSmokeWindows]::GetWindowText($handle, $caption, $caption.Capacity)
            if ($caption.ToString() -like '*Save*ScanCam*') { $found.Add($handle) }
        }
        return $true
    }
    [void][ScanCamSmokeWindows]::EnumWindows($callback, [IntPtr]::Zero)
    if ($found.Count -gt 1) { throw 'More than one ScanCam save dialog is present; refusing an ambiguous target.' }
    if ($found.Count -eq 1) { return $found[0] }
    return [IntPtr]::Zero
}

function Save-WindowCapture([IntPtr]$handle) {
    if (-not $Screenshot) { return @{ status = 'not-requested' } }
    if (-not [Environment]::UserInteractive) { return @{ status = 'unavailable'; reason = 'No interactive Windows desktop.' } }
    try {
        $placement = Fit-TestWindow $handle
        [void][ScanCamSmokeWindows]::SetForegroundWindow($handle)
        Start-Sleep -Milliseconds 250
        if ([ScanCamSmokeWindows]::GetForegroundWindow() -ne $handle) { throw 'The target window could not be foregrounded; no unrelated desktop is captured.' }
        $bounds = Read-WindowBounds $handle
        $visible = [Drawing.Rectangle]::Intersect($bounds, [Windows.Forms.SystemInformation]::VirtualScreen)
        if ($visible.Width -lt 100 -or $visible.Height -lt 100) { throw 'No usable visible window area.' }
        $bitmap = [Drawing.Bitmap]::new($visible.Width, $visible.Height)
        $graphics = [Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.CopyFromScreen($visible.Location, [Drawing.Point]::Empty, $visible.Size)
            $bitmap.Save($Screenshot, [Drawing.Imaging.ImageFormat]::Png)
        } finally { $graphics.Dispose(); $bitmap.Dispose() }
        return @{ status = 'captured'; path = $Screenshot; width = $visible.Width; height = $visible.Height; clipped = ($visible -ne $bounds)
            windowPlacement = $placement; source = 'Windows desktop, actual foreground application window' }
    } catch { return @{ status = 'unavailable'; reason = $_.Exception.Message } }
}

if ($Mode -eq 'capture') {
    $target.Refresh()
    if ($target.MainWindowHandle -eq [IntPtr]::Zero) { throw 'The WPF main window is unavailable.' }
    Save-WindowCapture $target.MainWindowHandle | ConvertTo-Json -Depth 4 -Compress
    exit 0
}

$deadline = [DateTime]::UtcNow.AddSeconds(25)
$dialogHandle = [IntPtr]::Zero
do {
    $dialogHandle = Find-SaveDialog
    if ($dialogHandle -ne [IntPtr]::Zero) { break }
    Start-Sleep -Milliseconds 100
} while ([DateTime]::UtcNow -lt $deadline)
if ($dialogHandle -eq [IntPtr]::Zero) { throw 'The real ScanCam SaveFileDialog did not appear within 25 seconds.' }
$dialog = [Windows.Automation.AutomationElement]::FromHandle($dialogHandle)
$scope = [Windows.Automation.TreeScope]::Descendants
$allowed = [IO.Path]::GetFullPath($OutputDirectory).TrimEnd('\') + '\'
$diagnosticPath = [IO.Path]::ChangeExtension([IO.Path]::GetFullPath($Screenshot), '.json')
if (-not $diagnosticPath.StartsWith($allowed, [StringComparison]::OrdinalIgnoreCase) -or (Test-Path -LiteralPath $diagnosticPath)) {
    throw 'Native dialog diagnostics must use a new file inside this test output directory.'
}
if ($dialog.Current.ProcessId -ne $TargetProcessId -or [IntPtr]::new($dialog.Current.NativeWindowHandle) -ne $dialogHandle) {
    throw 'The UI Automation root does not match the test-owned native dialog.'
}
$evidence = [ordered]@{ format = 'scancam-native-file-dialog/v1'; action = $Mode; status = 'observed'
    dialog = @{ name = $dialog.Current.Name; className = $dialog.Current.ClassName; processId = $dialog.Current.ProcessId; nativeHandle = $dialogHandle.ToInt64() }
    screenshot = (Save-WindowCapture $dialogHandle); controls = @(); selections = @()
    clientProviders = @{ status = 'not-started'; method = 'ClientSettings.RegisterClientSideProviderAssembly' } }
$script:observedControls = @()

function Describe-Control($element) {
    $current = $element.Current
    $parent = [Windows.Automation.TreeWalker]::RawViewWalker.GetParent($element)
    $parentEvidence = $null
    if ($parent) {
        $parentEvidence = @{ automationId = $parent.Current.AutomationId; className = $parent.Current.ClassName
            controlType = $parent.Current.ControlType.ProgrammaticName; nativeHandle = $parent.Current.NativeWindowHandle }
    }
    $invokePattern = $null; $valuePattern = $null
    $hasInvoke = $element.TryGetCurrentPattern([Windows.Automation.InvokePattern]::Pattern, [ref]$invokePattern)
    $hasValue = $element.TryGetCurrentPattern([Windows.Automation.ValuePattern]::Pattern, [ref]$valuePattern)
    return @{ automationId = $current.AutomationId; name = $current.Name; className = $current.ClassName
        controlType = $current.ControlType.ProgrammaticName; processId = $current.ProcessId; nativeHandle = $current.NativeWindowHandle
        visible = (-not $current.IsOffscreen); enabled = $current.IsEnabled; invokePattern = $hasInvoke; valuePattern = $hasValue; parent = $parentEvidence }
}

function Read-DialogControls {
    # No file-list items, paths, values or unrelated windows are dumped. These
    # control properties are scoped to this dialog and bounded before recording.
    $condition = [Windows.Automation.OrCondition]::new([Windows.Automation.Condition[]]@(
        [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::Button),
        [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::Edit),
        [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::ComboBox)))
    $found = $dialog.FindAll($scope, $condition)
    if ($found.Count -gt 128) { throw 'The native dialog control inventory exceeds its diagnostic bound.' }
    $script:observedControls = @($found | ForEach-Object { $_ })
    $evidence.controls = @($script:observedControls | ForEach-Object { Describe-Control $_ })
}

function Test-UsableControl($element, $type) {
    return $element.Current.ControlType -eq $type -and $element.Current.IsEnabled -and -not $element.Current.IsOffscreen
}

function Confirm-Control($element, [string]$purpose, [string]$strategy) {
    if ($element.Current.ProcessId -ne $TargetProcessId) { throw 'The selected control belongs to another process.' }
    $handle = [IntPtr]::new($element.Current.NativeWindowHandle)
    if ($handle -ne [IntPtr]::Zero) {
        $owner = [uint32]0
        [void][ScanCamSmokeWindows]::GetWindowThreadProcessId($handle, [ref]$owner)
        if ($owner -ne $TargetProcessId -or -not [ScanCamSmokeWindows]::IsChild($dialogHandle, $handle)) {
            throw 'The selected native control is not a child of the exact test dialog.'
        }
    }
    $evidence.selections += @{ purpose = $purpose; strategy = $strategy; control = (Describe-Control $element) }
    return $element
}

function Find-Button([string]$id, [string]$observedName) {
    $buttons = @($script:observedControls | Where-Object { Test-UsableControl $_ ([Windows.Automation.ControlType]::Button) })
    $matchingButtons = @($buttons | Where-Object { $_.Current.AutomationId -eq $id })
    if ($matchingButtons.Count -eq 1) { return Confirm-Control $matchingButtons[0] $Mode 'automation-id' }
    $idCount = $matchingButtons.Count
    # These exact English button labels were observed in the real CI11 dialog.
    # Other locales can still use their control ID; no broad label match is used.
    $matchingButtons = @($buttons | Where-Object { $_.Current.Name -ceq $observedName })
    if ($matchingButtons.Count -eq 1) { return Confirm-Control $matchingButtons[0] $Mode 'observed-exact-label' }
    if ($idCount -gt 1 -or $matchingButtons.Count -gt 1) { throw 'The visible, enabled native action remains ambiguous by both ID and observed exact label.' }
    return $null
}

function Find-FileName {
    $edits = @($script:observedControls | Where-Object { Test-UsableControl $_ ([Windows.Automation.ControlType]::Edit) })
    $matchingEdits = @($edits | Where-Object { $_.Current.AutomationId -eq '1001' })
    if ($matchingEdits.Count -eq 1) { return Confirm-Control $matchingEdits[0] 'file-name' 'automation-id' }
    $idCount = $matchingEdits.Count
    $hostCondition = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::AutomationIdProperty, 'FileNameControlHost')
    $hosts = $dialog.FindAll($scope, $hostCondition)
    $hostEditCount = 0
    if ($hosts.Count -eq 1) {
        $editCondition = [Windows.Automation.PropertyCondition]::new([Windows.Automation.AutomationElement]::ControlTypeProperty, [Windows.Automation.ControlType]::Edit)
        $matchingEdits = @($hosts[0].FindAll($scope, $editCondition) | Where-Object { Test-UsableControl $_ ([Windows.Automation.ControlType]::Edit) })
        $hostEditCount = $matchingEdits.Count
        if ($matchingEdits.Count -eq 1) { return Confirm-Control $matchingEdits[0] 'file-name' 'unique-edit-in-file-name-host' }
    }
    $matchingEdits = @($edits | Where-Object { $_.Current.Name -ceq 'File name:' })
    if ($matchingEdits.Count -eq 1) { return Confirm-Control $matchingEdits[0] 'file-name' 'observed-exact-label' }
    if ($idCount -gt 1 -or $hosts.Count -gt 1 -or $hostEditCount -gt 1 -or $matchingEdits.Count -gt 1) {
        throw 'The native file-name edit remains ambiguous by ID, host and observed exact label.'
    }
    return $null
}

try {
    # Register only the Microsoft Framework providers, in this external client
    # process. No registry, app code, desktop policy or access token is changed.
    Add-Type -AssemblyName UIAutomationClientsideProviders
    $providerAssembly = [UIAutomationClientsideProviders.UIAutomationClientSideProviders].Assembly
    $providerName = $providerAssembly.GetName()
    $clientName = [Windows.Automation.AutomationElement].Assembly.GetName()
    $evidence.clientProviders.assembly = $providerName.FullName
    $evidence.clientProviders.location = $providerAssembly.Location
    if ($providerName.Name -ine 'UIAutomationClientsideProviders' -or $providerName.Version -ne $clientName.Version -or
        [Convert]::ToBase64String($providerName.GetPublicKeyToken()) -cne [Convert]::ToBase64String($clientName.GetPublicKeyToken())) {
        throw 'The Win32 UI Automation providers must match the Microsoft Framework client identity and version.'
    }
    [ScanCamSmokeWindows]::RegisterClientProviders($providerName)
    $evidence.clientProviders.status = 'registered'
    $controlDeadline = [DateTime]::UtcNow.AddSeconds(10)
    $button = $null; $name = $null
    do {
        $evidence.selections = @()
        Read-DialogControls
        if ($Mode -eq 'save') {
            $name = Find-FileName
            $button = Find-Button '1' 'Save'
        } else { $button = Find-Button '2' 'Cancel' }
        if ($button -and ($Mode -ne 'save' -or $name)) { break }
        Start-Sleep -Milliseconds 200
    } while ([DateTime]::UtcNow -lt $controlDeadline)
    if (-not $button) { throw 'A unique visible and enabled native Save/Cancel button was not found; see the scoped dialog diagnostic.' }
    if ($Mode -eq 'save') {
        $destinationPath = [IO.Path]::GetFullPath($Destination)
        if (-not $destinationPath.StartsWith($allowed, [StringComparison]::OrdinalIgnoreCase) -or (Test-Path -LiteralPath $destinationPath)) {
            throw 'Exports must use a new file inside this test output directory.'
        }
        if (-not $name) { throw 'A unique native file-name edit was not found; no keyboard input is sent.' }
        $value = $null
        if (-not $name.TryGetCurrentPattern([Windows.Automation.ValuePattern]::Pattern, [ref]$value) -or $value.Current.IsReadOnly) {
            throw 'The native file-name edit does not expose a writable ValuePattern.'
        }
        # CI14/15 exposed this exact native ComboBox/Edit relationship. Both
        # ValuePattern setters changed displayed text without selecting that path.
        $nameHost = [Windows.Automation.TreeWalker]::RawViewWalker.GetParent($name)
        if (-not $nameHost -or $nameHost.Current.AutomationId -cne 'FileNameControlHost' -or
            -not (Test-UsableControl $nameHost ([Windows.Automation.ControlType]::ComboBox))) {
            throw 'The file-name edit must belong to the observed FileNameControlHost ComboBox.'
        }
        $nameHost = Confirm-Control $nameHost 'file-name-host' 'observed-parent-combobox'
        $hostHandle = [IntPtr]::new($nameHost.Current.NativeWindowHandle)
        $editHandle = [IntPtr]::new($name.Current.NativeWindowHandle)
        if ($hostHandle -eq [IntPtr]::Zero -or $editHandle -eq [IntPtr]::Zero -or -not [ScanCamSmokeWindows]::IsChild($hostHandle, $editHandle)) {
            throw 'The selected Edit HWND is not a native child of the file-name ComboBox.'
        }
        $hostValue = $null
        if (-not $nameHost.TryGetCurrentPattern([Windows.Automation.ValuePattern]::Pattern, [ref]$hostValue) -or $hostValue.Current.IsReadOnly) {
            throw 'The file-name ComboBox does not expose a writable ValuePattern.'
        }
        $name.SetFocus()
        $focusDeadline = [DateTime]::UtcNow.AddSeconds(2)
        while (-not $name.Current.HasKeyboardFocus -and [DateTime]::UtcNow -lt $focusDeadline) { Start-Sleep -Milliseconds 50 }
        if (-not $name.Current.HasKeyboardFocus -or [ScanCamSmokeWindows]::GetForegroundWindow() -ne $dialogHandle) {
            throw 'The exact native file-name edit must have focus in the foreground test dialog.'
        }
        # One complete input path, addressed only to this HWND. These documented
        # edit messages replace the selection; no global keyboard or invented
        # parent notification is sent. Each dispatch is bounded to two seconds.
        [ScanCamSmokeWindows]::ReplaceEditText($dialogHandle, $hostHandle, $editHandle, $TargetProcessId, $destinationPath)
        if (-not $name.Current.HasKeyboardFocus -or [ScanCamSmokeWindows]::GetForegroundWindow() -ne $dialogHandle) {
            throw 'The native file-name edit lost focus during text input.'
        }
        foreach ($actual in @($hostValue.Current.Value, $value.Current.Value)) {
            if (-not [string]::Equals([IO.Path]::GetFullPath($actual), $destinationPath, [StringComparison]::OrdinalIgnoreCase)) {
                throw 'The file-name ComboBox and Edit must both retain the exact test destination.'
            }
        }
        $evidence.destinationMethod = 'EM_SETSEL + EM_REPLACESEL on verified Edit HWND; reread in ComboBox and Edit'
        $evidence.editInput = @{ timeoutMillisecondsPerMessage = 2000; foregroundAndFocusVerifiedBeforeAndAfter = $true }
        $evidence.destinationVerified = $true
    }
    $invoke = $null
    if (-not $button.TryGetCurrentPattern([Windows.Automation.InvokePattern]::Pattern, [ref]$invoke)) {
        throw 'The selected native button does not expose InvokePattern.'
    }
    $invoke.Invoke()
    $evidence.status = 'invoked'
    $deadline = [DateTime]::UtcNow.AddSeconds(15)
    while ([ScanCamSmokeWindows]::IsWindowVisible($dialogHandle) -and [DateTime]::UtcNow -lt $deadline) { Start-Sleep -Milliseconds 100 }
    if ([ScanCamSmokeWindows]::IsWindowVisible($dialogHandle)) { throw 'The native save dialog did not close after its action.' }
    $evidence.status = 'completed'
    @{ action = $Mode; nativeDialog = $true; screenshot = $evidence.screenshot; diagnostic = $diagnosticPath } | ConvertTo-Json -Depth 4 -Compress
} catch {
    $evidence.status = 'failed'; $evidence.error = $_.Exception.Message
    throw
} finally {
    $stream = [IO.File]::Open($diagnosticPath, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
    $writer = [IO.StreamWriter]::new($stream, [Text.UTF8Encoding]::new($false))
    try { $writer.WriteLine(($evidence | ConvertTo-Json -Depth 8)) } finally { $writer.Dispose() }
}
