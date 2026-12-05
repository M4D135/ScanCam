# External CI launcher; drops privileges before the real application is launched.
# No account, registry, policy, ACL or distributed binary is changed.
[CmdletBinding()]
param([ValidateSet('free', 'store')][string[]]$Edition = @())
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$script = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'smoke.mjs'))
# -CommandType makes Get-Command enumerate additional PATH matches even without
# -All. Select one ApplicationInfo before reading its path; never stringify an array.
$scancamNodeCommands = @(Get-Command node.exe -CommandType Application -ErrorAction Stop)
$node = [IO.Path]::GetFullPath($scancamNodeCommands[0].Path)
$output = Join-Path $root 'windows/output/integration'
New-Item -ItemType Directory -Force -Path $output | Out-Null
$run = [Guid]::NewGuid().ToString('N')
$stdout = Join-Path $output "$run-standard-user.stdout.log"
$stderr = Join-Path $output "$run-standard-user.stderr.log"
$record = [ordered]@{
    format = 'scancam-standard-user-launcher/v1'
    startedAt = [DateTime]::UtcNow.ToString('o')
    status = 'running'
    mechanism = 'SAFER and LUA restricted token, verified Medium integrity; AsUser or WithToken using an already enabled privilege; child opens its own logs'
    timeoutSeconds = 900
    stdout = $stdout
    stderr = $stderr
    paths = [ordered]@{
        node = $node
        script = $script
        nodeCandidates = $scancamNodeCommands.Count
        nodeExists = [IO.File]::Exists($node)
        scriptExists = [IO.File]::Exists($script)
    }
}
$exitCode = 1
try {
    if (-not $record.paths.nodeExists) { throw "The selected Node executable does not exist: $node" }
    if (-not $record.paths.scriptExists) { throw "The smoke script does not exist: $script" }
    Add-Type -Path @((Join-Path $PSScriptRoot 'process-security.cs'), (Join-Path $PSScriptRoot 'standard-user.cs'))
    $record.caller = [ScanCamProcessSecurity]::DescribeProcess($PID)
    $exitCode = [ScanCamStandardUserLauncher]::Run($node, $script, $root, $stdout, $stderr, $Edition, 900000)
    $record.childExitCode = $exitCode
    $record.status = if ($exitCode -eq 0) { 'passed' } else { 'failed' }
} catch {
    $record.status = 'failed'
    $record.error = $_.Exception.ToString()
    Write-Output $record.error
} finally {
    if ('ScanCamStandardUserLauncher' -as [type]) {
        $record.saferToken = [ScanCamStandardUserLauncher]::SaferToken
        $record.derivedToken = [ScanCamStandardUserLauncher]::DerivedToken
        $record.childToken = [ScanCamStandardUserLauncher]::ChildToken
        $record.luaRestrictionApplied = [ScanCamStandardUserLauncher]::LuaRestrictionApplied
        $record.tokenStage = [ScanCamStandardUserLauncher]::TokenStage
        $record.creationApi = [ScanCamStandardUserLauncher]::CreationApi
        $record.primaryCreationError = [ScanCamStandardUserLauncher]::PrimaryCreationError
        $record.callerCanImpersonate = [ScanCamStandardUserLauncher]::CallerCanImpersonate
        $record.childProcessId = [ScanCamStandardUserLauncher]::ChildProcessId
        $record.timedOut = [ScanCamStandardUserLauncher]::TimedOut
    }
    $record.completedAt = [DateTime]::UtcNow.ToString('o')
    $record | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $output 'standard-user-launcher.json') -Encoding utf8
    foreach ($log in @($stdout, $stderr)) {
        if (Test-Path -LiteralPath $log) { Get-Content -LiteralPath $log | Write-Output }
    }
}
exit $exitCode
