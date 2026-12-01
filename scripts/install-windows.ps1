param(
    [string] $Prefix,
    [ValidateSet('core')][string] $Profile = 'core'
)
$ErrorActionPreference = 'Stop'
if ($env:OS -ne 'Windows_NT') { throw 'Run this installer in native Windows PowerShell.' }
if (-not $Prefix) { $Prefix = Join-Path $env:LOCALAPPDATA 'Vision\app' }
$node = (Get-Command node -CommandType Application -ErrorAction Stop).Source
Write-Host ('Windows ' + [Environment]::OSVersion.VersionString + ' / ' + $env:PROCESSOR_ARCHITECTURE)
Write-Host ('PowerShell ' + $PSVersionTable.PSVersion)
& $node --version
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& $node (Join-Path $PSScriptRoot 'install.mjs') $Prefix $Profile
exit $LASTEXITCODE
