<#
.SYNOPSIS
Publish one DSH for VS Code VSIX to a Windows share and write its update feed, without Node and without the source tree.

.DESCRIPTION
Everything the feed needs is read from the VSIX itself: the extension manifest inside the
archive supplies the publisher, name, version and VS Code engine range, and the runtime record
inside the archive supplies the target platform. The script hashes the file, copies it into
the share under a versioned file name, writes release-feed.json beside it, checks the written
feed against the same rules the extension applies, and makes the feed live last.

Put this script and the VSIX in one folder on any Windows machine, then run it with -Share.

.PARAMETER Share
UNC release directory, for example \\server\share\DeepseekHarness_VSCode. Users need read
access; the publisher needs write access.

.PARAMETER Vsix
VSIX to publish. Defaults to dsh-vscode.vsix beside this script.

.PARAMETER EntryManifest
Optional per-entry manifest generated from this VSIX. The script otherwise looks beside the VSIX.

.PARAMETER Notes
Optional release notes, at most 4000 characters.

.PARAMETER Version
Expected version. When given it must equal the version inside the VSIX, so a stale file
cannot be published under another number.

.PARAMETER Platform
Target platform recorded in the feed. Defaults to the runtime record inside the VSIX, then
the VSIX target platform, then universal.

.PARAMETER LocalTest
Publishes into a local directory instead of a UNC path, for a dry run. The client still
refuses a local directory, so this is only for testing the script.

.EXAMPLE
.\publish-share.ps1 -Share '\\update-share\DeepseekHarness_VSCode'
#>
[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Share,
  [string]$Vsix,
  [string]$Notes,
  [string]$Version,
  [string]$Platform,
  [switch]$LocalTest,
  [string]$EntryManifest
)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)

function Fail([string]$message) {
  Write-Error $message -ErrorAction Stop
}

function Read-ZipEntry([System.IO.Compression.ZipArchive]$archive, [string]$name) {
  $entry = $archive.Entries | Where-Object { $_.FullName -eq $name } | Select-Object -First 1
  if ($null -eq $entry) { return $null }
  $reader = New-Object System.IO.StreamReader($entry.Open(), [System.Text.Encoding]::UTF8)
  try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
}

# A release directory is a UNC path; a drive letter is refused by the client too.
$sharePath = $Share.TrimEnd('\')
if ($LocalTest) {
  if (-not (Test-Path -LiteralPath $sharePath -PathType Container)) { Fail "missing local directory: $sharePath" }
} elseif ($sharePath -notmatch '^\\\\[a-zA-Z0-9][a-zA-Z0-9.-]*\\[a-zA-Z0-9_.\-$]+(\\[^\\/:*?"<>|\x00-\x1f]+)*$') {
  Fail "the share must be a UNC directory such as \\server\share\folder, not: $Share"
}

if (-not $Vsix) {
  if ($PSScriptRoot) { $Vsix = Join-Path $PSScriptRoot 'dsh-vscode.vsix' } else { $Vsix = '.\dsh-vscode.vsix' }
}
if (-not (Test-Path -LiteralPath $Vsix -PathType Leaf)) { Fail "missing VSIX: $Vsix" }
$vsixPath = (Resolve-Path -LiteralPath $Vsix).Path

# Read the facts the feed states from the archive the client will install.
$archive = [System.IO.Compression.ZipFile]::OpenRead($vsixPath)
try {
  $manifestText = Read-ZipEntry $archive 'extension/package.json'
  $runtimeText = Read-ZipEntry $archive 'extension/runtime/standalone-runtime.json'
  $vsixManifestText = Read-ZipEntry $archive 'extension.vsixmanifest'
} finally {
  $archive.Dispose()
}
if (-not $manifestText) { Fail "the VSIX has no extension/package.json: $vsixPath" }
$manifest = $manifestText | ConvertFrom-Json
$publisher = [string]$manifest.publisher
$name = ([string]$manifest.name) -replace '^@[^/]+/', ''
$vsixVersion = [string]$manifest.version
$engines = [string]$manifest.engines.vscode
if (-not $publisher -or -not $name) { Fail 'the VSIX manifest declares no publisher or name' }
if ($vsixVersion -notmatch '^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$') {
  Fail "the VSIX manifest version is not semver: $vsixVersion"
}
if (-not $engines) { Fail 'the VSIX manifest declares no engines.vscode range' }
if ($Version -and $Version -ne $vsixVersion) {
  Fail "the VSIX contains version $vsixVersion, but $Version was requested; rebuild or drop -Version"
}
$Version = $vsixVersion
$extensionId = "$publisher.$name"

if (-not $Platform) {
  if ($runtimeText) {
    $runtime = $runtimeText | ConvertFrom-Json
    if ($runtime.platform -and $runtime.arch) { $Platform = "$($runtime.platform)-$($runtime.arch)" }
  }
  if (-not $Platform -and $vsixManifestText) {
    $target = [regex]::Match($vsixManifestText, '<Identity[^>]*TargetPlatform="([^"]+)"')
    if ($target.Success) { $Platform = $target.Groups[1].Value }
  }
  if (-not $Platform) { $Platform = 'universal' }
}
if ($Platform -notmatch '^(universal|[a-z0-9]+-[a-z0-9]+)$') { Fail "the platform is not universal or <platform>-<arch>: $Platform" }
if ($Notes -and $Notes.Length -gt 4000) { Fail 'the release notes are longer than 4000 characters' }

$hash = (Get-FileHash -LiteralPath $vsixPath -Algorithm SHA256).Hash.ToLowerInvariant()
$size = (Get-Item -LiteralPath $vsixPath).Length

$fileName = "dsh-vscode-$Version.vsix"
$target = Join-Path $sharePath $fileName
if (-not $EntryManifest -and (Test-Path -LiteralPath ($vsixPath + '.manifest.json') -PathType Leaf)) {
  $EntryManifest = $vsixPath + '.manifest.json'
}
$manifestName = $null
if ($EntryManifest) {
  $manifestSource = (Resolve-Path -LiteralPath $EntryManifest).Path
  $delta = Get-Content -LiteralPath $manifestSource -Raw -Encoding UTF8 | ConvertFrom-Json
  if ($delta.schemaVersion -ne 'dsh-vscode-release-manifest/v1' -or $delta.extension.version -ne $Version -or
      $delta.extension.sha256 -ne $hash -or [int64]$delta.extension.size -ne $size) {
    Fail 'the per-entry manifest does not match the selected VSIX'
  }
  $manifestName = $fileName + '.manifest.json'
  $manifestTarget = Join-Path $sharePath $manifestName
}
if ($vsixPath -ne (Join-Path $sharePath $fileName)) {
  Copy-Item -LiteralPath $vsixPath -Destination ($target + '.tmp') -Force
  $copiedHash = (Get-FileHash -LiteralPath ($target + '.tmp') -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($copiedHash -ne $hash) { Fail 'the copied VSIX does not match its source digest; check the share connection and retry' }
  Move-Item -LiteralPath ($target + '.tmp') -Destination $target -Force
}
$publishedSize = (Get-Item -LiteralPath $target).Length
if ($publishedSize -ne $size) { Fail "the shared VSIX has $publishedSize bytes, the source has $size" }

if ($manifestName -and $manifestSource -ne $manifestTarget) {
  $manifestTemp = $manifestTarget + '.tmp'
  Copy-Item -LiteralPath $manifestSource -Destination $manifestTemp -Force
  if ((Get-FileHash -LiteralPath $manifestTemp).Hash -ne (Get-FileHash -LiteralPath $manifestSource).Hash) {
    Fail 'the copied per-entry manifest does not match its source'
  }
  Move-Item -LiteralPath $manifestTemp -Destination $manifestTarget -Force
}

$publishedAt = [DateTime]::UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", [System.Globalization.CultureInfo]::InvariantCulture)
$feed = [ordered]@{
  schemaVersion  = 'dsh-vscode-update/v1'
  extensionId    = $extensionId
  version        = $Version
  engines        = @{ vscode = $engines }
  targetPlatform = $Platform
  url            = $fileName
  sha256         = $hash
  size           = $size
  publishedAt    = $publishedAt
}
if ($manifestName) { $feed['manifestUrl'] = $manifestName }
if ($Notes) { $feed['releaseNotes'] = $Notes }
$json = $feed | ConvertTo-Json -Depth 5

$feedTemp = Join-Path $sharePath 'release-feed.json.tmp'
$feedPath = Join-Path $sharePath 'release-feed.json'
[System.IO.File]::WriteAllText($feedTemp, $json + "`n", $utf8)
Move-Item -LiteralPath $feedTemp -Destination $feedPath -Force

# Re-read the feed the client will read and check the facts that decide an install.
$written = [System.IO.File]::ReadAllText($feedPath, $utf8) | ConvertFrom-Json
if ($written.schemaVersion -ne 'dsh-vscode-update/v1') { Fail 'the written feed lost its schema version' }
if ($written.extensionId -ne $extensionId) { Fail 'the written feed names another extension' }
if ($written.version -ne $Version) { Fail 'the written feed reports another version' }
if ($written.sha256 -ne $hash) { Fail 'the written feed reports another digest' }
if ($manifestName -and $written.manifestUrl -ne $manifestName) { Fail 'the written feed names another per-entry manifest' }
if ($written.url -ne $fileName) { Fail 'the written feed names another file' }
if ([int64]$written.size -ne $size) { Fail 'the written feed reports another size' }
if ($written.targetPlatform -ne $Platform) { Fail 'the written feed reports another platform' }

Write-Host "published $extensionId $Version"
Write-Host "  vsix      $target"
Write-Host "  sha256    $hash"
Write-Host "  size      $size bytes"
Write-Host "  platform  $Platform"
Write-Host "  feed      $feedPath"
Write-Host ''
Write-Host 'Next: run DSH: Check for Updates on one pilot machine, then tell users.'
