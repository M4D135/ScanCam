# Read-only detection through the same native loader shipped with ScanCam.
# This test helper is not included in the application distribution.
[CmdletBinding()]
param([Parameter(Mandatory)][string]$Executable)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$executablePath = [IO.Path]::GetFullPath($Executable)
if (-not (Test-Path -LiteralPath $executablePath -PathType Leaf)) { throw 'Build the portable application before probing its WebView2 runtime.' }
$loader = Join-Path (Split-Path -Parent $executablePath) 'WebView2Loader.dll'
if (-not (Test-Path -LiteralPath $loader -PathType Leaf)) { throw 'The published native WebView2Loader.dll is missing.' }
if (-not ('ScanCamSmokeRuntime' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
public sealed class ScanCamRuntimeResult {
    public int HResult;
    public string Version;
}
public static class ScanCamSmokeRuntime {
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode, SetLastError=true)]
    private static extern IntPtr LoadLibraryEx(string path, IntPtr reserved, uint flags);
    [DllImport("kernel32.dll", CharSet=CharSet.Ansi, ExactSpelling=true, SetLastError=true)]
    private static extern IntPtr GetProcAddress(IntPtr library, string name);
    [DllImport("kernel32.dll")] private static extern bool FreeLibrary(IntPtr library);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int GetVersion(IntPtr folder, out IntPtr version);
    public static ScanCamRuntimeResult Probe(string path) {
        // Absolute loader path; dependencies may only come from its directory or
        // the normal trusted Windows DLL directories.
        IntPtr library = LoadLibraryEx(path, IntPtr.Zero, 0x00000100 | 0x00001000);
        if (library == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error());
        try {
            IntPtr entry = GetProcAddress(library, "GetAvailableCoreWebView2BrowserVersionString");
            if (entry == IntPtr.Zero) throw new Win32Exception(Marshal.GetLastWin32Error());
            GetVersion getVersion = (GetVersion)Marshal.GetDelegateForFunctionPointer(entry, typeof(GetVersion));
            IntPtr version;
            int result = getVersion(IntPtr.Zero, out version);
            try {
                return new ScanCamRuntimeResult { HResult = result,
                    Version = version == IntPtr.Zero ? null : Marshal.PtrToStringUni(version) };
            } finally { if (version != IntPtr.Zero) Marshal.FreeCoTaskMem(version); }
        } finally { FreeLibrary(library); }
    }
}
'@
}
$probe = [ScanCamSmokeRuntime]::Probe($loader)
[ordered]@{
    available = ($probe.HResult -eq 0 -and -not [string]::IsNullOrWhiteSpace($probe.Version))
    hresult = ('0x{0:X8}' -f ([long]$probe.HResult -band 0xffffffffL))
    version = $probe.Version
    loader = $loader
    method = 'GetAvailableCoreWebView2BrowserVersionString'
} | ConvertTo-Json -Compress
