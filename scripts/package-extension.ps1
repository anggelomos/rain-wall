$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root "dist"
$archive = Join-Path $dist "rain-wall-v2.zip"
$packageEntries = @(
  "manifest.json"
  "README.md"
  "background"
  "content"
  "popup"
  "shared"
)

New-Item -ItemType Directory -Force -Path $dist | Out-Null

Push-Location $root
try {
  Compress-Archive `
    -Path $packageEntries `
    -DestinationPath $archive `
    -CompressionLevel Optimal `
    -Force
} finally {
  Pop-Location
}

Write-Output $archive
