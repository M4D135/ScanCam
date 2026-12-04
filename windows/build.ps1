[CmdletBinding()]
param(
    [ValidateSet('win-x64', 'win-arm64')][string]$Runtime = 'win-x64',
    [switch]$Store,
    [switch]$Package,
    [string]$IdentityName,
    [string]$Publisher,
    [string]$PublisherDisplayName,
    [string]$ProductStoreId
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = Split-Path -Parent $PSScriptRoot
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw 'A three-part numeric package.json version is required for Windows packaging.' }
if (-not (Test-Path -LiteralPath (Join-Path $root 'dist/ScanCam.html'))) { throw 'Run npm ci and npm run build from the repository root first.' }
if ($Package) {
    if ($IdentityName -notmatch '^[A-Za-z0-9.-]{3,50}$' -or [string]::IsNullOrWhiteSpace($Publisher) -or [string]::IsNullOrWhiteSpace($PublisherDisplayName)) {
        throw '-IdentityName, -Publisher and -PublisherDisplayName must be supplied from the real package identity; no sample identity is generated.'
    }
}
if ($Store -and $Package -and $ProductStoreId -notmatch '^[A-Za-z0-9]{12}$') { throw '-ProductStoreId must be the actual durable add-on Store ID.' }
$edition = if ($Store) { 'store' } else { 'free' }
$output = Join-Path $PSScriptRoot "output/$version/$Runtime/$edition"
$publish = Join-Path $output 'publish'
New-Item -ItemType Directory -Force -Path $publish | Out-Null

& dotnet run --project (Join-Path $PSScriptRoot 'ScanCam.ProtocolTests/ScanCam.ProtocolTests.csproj') --configuration Release
if ($LASTEXITCODE -ne 0) { throw 'Windows protocol regression tests failed.' }
& dotnet publish (Join-Path $PSScriptRoot 'ScanCam/ScanCam.csproj') --configuration Release --runtime $Runtime --self-contained true `
    "-p:Version=$version" '-p:ContinuousIntegrationBuild=true' '-p:PublishSingleFile=false' '-p:RestoreLockedMode=true' --output $publish
if ($LASTEXITCODE -ne 0) { throw 'Windows publish failed.' }

# Preserve the exact redistribution terms from the packages actually restored.
$assetGraph = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'ScanCam/obj/project.assets.json') -Raw | ConvertFrom-Json
$licenseRoot = Join-Path $publish 'licenses'
New-Item -ItemType Directory -Force -Path $licenseRoot | Out-Null
$webViewLicenseCopied = $false
foreach ($packageRoot in $assetGraph.packageFolders.PSObject.Properties.Name) {
    $packagePaths = @($assetGraph.libraries.PSObject.Properties | Where-Object { $_.Value.type -eq 'package' } | ForEach-Object { $_.Value.path })
    foreach ($runtimePack in @("microsoft.netcore.app.runtime.$Runtime", "microsoft.windowsdesktop.app.runtime.$Runtime")) {
        $packRoot = Join-Path $packageRoot $runtimePack
        if (Test-Path -LiteralPath $packRoot) { $packagePaths += @(Get-ChildItem -LiteralPath $packRoot -Directory | ForEach-Object { "$runtimePack/$($_.Name)" }) }
    }
    foreach ($packagePath in $packagePaths | Select-Object -Unique) {
        $packageDirectory = Join-Path $packageRoot $packagePath
        if (-not (Test-Path -LiteralPath $packageDirectory)) { continue }
        foreach ($notice in Get-ChildItem -LiteralPath $packageDirectory -Recurse -File | Where-Object { $_.Name -match '^(LICENSE|THIRD.?PARTY.*NOTICE)' }) {
            $destinationDirectory = Join-Path $licenseRoot ($packagePath -replace '/', '-')
            New-Item -ItemType Directory -Force -Path $destinationDirectory | Out-Null
            Copy-Item -LiteralPath $notice.FullName -Destination (Join-Path $destinationDirectory $notice.Name) -Force
            if ($packagePath -like 'microsoft.web.webview2/*') { $webViewLicenseCopied = $true }
        }
    }
}
if (-not $webViewLicenseCopied) { throw 'The restored WebView2 license must accompany the Windows archive.' }

@{ edition = $edition; packageIdentityName = $IdentityName; packagePublisher = $Publisher; productStoreId = $ProductStoreId } |
    ConvertTo-Json | Set-Content -LiteralPath (Join-Path $publish 'store-config.json') -Encoding utf8
$zip = Join-Path $output "ScanCam-$version-$Runtime-$edition.zip"
Compress-Archive -Path (Join-Path $publish '*') -DestinationPath $zip -Force
Write-Output "Windows archive: $zip"
if ($Store -and -not $Package) { Write-Output 'Store-discovery preview only: no package identity, no purchasable product or fabricated entitlement.' }

if ($Package) {
    $layout = Join-Path $output ('package-layout-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $layout | Out-Null
    Copy-Item -Path (Join-Path $publish '*') -Destination $layout -Recurse
    $assets = Join-Path $layout 'Assets'
    New-Item -ItemType Directory -Path $assets | Out-Null
    # Derive exact packaging sizes from the existing project icon, without introducing a different brand asset.
    Add-Type -AssemblyName System.Drawing
    $sourceIcon = [System.Drawing.Image]::FromFile((Join-Path $root 'ios/ScanCam/Assets.xcassets/AppIcon.appiconset/AppIcon.png'))
    try {
        foreach ($size in @(44, 50, 150)) {
            $bitmap = [System.Drawing.Bitmap]::new($size, $size)
            $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
            try {
                $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $graphics.DrawImage($sourceIcon, 0, 0, $size, $size)
                $bitmap.Save((Join-Path $assets "Logo$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
            } finally { $graphics.Dispose(); $bitmap.Dispose() }
        }
    } finally { $sourceIcon.Dispose() }
    $safeName = [System.Security.SecurityElement]::Escape($IdentityName)
    $safePublisher = [System.Security.SecurityElement]::Escape($Publisher)
    $safeDisplay = [System.Security.SecurityElement]::Escape($PublisherDisplayName)
    $architecture = if ($Runtime -eq 'win-arm64') { 'arm64' } else { 'x64' }
    $manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:uap10="http://schemas.microsoft.com/appx/manifest/uap/windows10/10"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap uap10 rescap">
  <Identity Name="$safeName" Publisher="$safePublisher" Version="$version.0" ProcessorArchitecture="$architecture" />
  <Properties><DisplayName>ScanCam</DisplayName><PublisherDisplayName>$safeDisplay</PublisherDisplayName><Logo>Assets\Logo50.png</Logo></Properties>
  <Resources><Resource Language="fr-fr" /><Resource Language="en-us" /></Resources>
  <Dependencies><TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.19041.0" MaxVersionTested="10.0.26100.0" /></Dependencies>
  <Applications><Application Id="ScanCam" Executable="ScanCam.exe" uap10:RuntimeBehavior="packagedClassicApp" uap10:TrustLevel="mediumIL">
    <uap:VisualElements DisplayName="ScanCam" Description="Local barcode and inventory reader" Square150x150Logo="Assets\Logo150.png" Square44x44Logo="Assets\Logo44.png" BackgroundColor="#14181F" />
  </Application></Applications>
  <Capabilities><rescap:Capability Name="runFullTrust" /><DeviceCapability Name="webcam" /></Capabilities>
</Package>
"@
    [IO.File]::WriteAllText((Join-Path $layout 'AppxManifest.xml'), $manifest, [Text.UTF8Encoding]::new($false))
    $sdk = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits/10/bin'
    $makeappx = Get-ChildItem -Path (Join-Path $sdk '*/x64/makeappx.exe') | Sort-Object FullName | Select-Object -Last 1
    if (-not $makeappx) { throw 'Windows SDK MakeAppx.exe is required to produce MSIX. The executable ZIP remains available.' }
    $msix = Join-Path $output "ScanCam-$version-$Runtime-$edition-unsigned.msix"
    & $makeappx.FullName pack /d $layout /p $msix /o /h SHA256
    if ($LASTEXITCODE -ne 0) { throw 'MakeAppx validation failed.' }
    Write-Output "Unsigned MSIX (not installable without signing or developer registration): $msix"
    Write-Output "Development registration layout: $layout"
}
