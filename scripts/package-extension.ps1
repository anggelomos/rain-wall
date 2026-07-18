$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root "dist"
$archive = Join-Path $dist "rain-wall-v2.zip"
$build = Join-Path $dist "rain-wall-build"
$environment = if ($env:RAINWALL_ENVIRONMENT -ceq "development") { "development" } else { "production" }
$packageEntries = @(
  "manifest.json"
  "README.md"
  "assets"
  "background"
  "content"
  "popup"
  "shared"
)

New-Item -ItemType Directory -Force -Path $dist | Out-Null

$resolvedDist = [System.IO.Path]::GetFullPath($dist)
$resolvedBuild = [System.IO.Path]::GetFullPath($build)
if (!$resolvedBuild.StartsWith($resolvedDist + [System.IO.Path]::DirectorySeparatorChar)) {
  throw "The package staging directory must stay inside dist."
}
if (Test-Path $build) {
  Remove-Item -LiteralPath $build -Recurse -Force
}
New-Item -ItemType Directory -Force -Path $build | Out-Null

Push-Location $root
try {
  foreach ($entry in $packageEntries) {
    Copy-Item -Path $entry -Destination $build -Recurse -Force
  }

  $buildManifestPath = Join-Path $build "manifest.json"
  $buildManifest = Get-Content -LiteralPath $buildManifestPath -Raw | ConvertFrom-Json
  if ($environment -eq "development") {
    $buildManifest | Add-Member -NotePropertyName "version_name" -NotePropertyValue "development" -Force
  }
  $buildManifest | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $buildManifestPath -Encoding utf8

  Compress-Archive `
    -Path (Join-Path $build "*") `
    -DestinationPath $archive `
    -CompressionLevel Optimal `
    -Force
} finally {
  Pop-Location
}

Write-Output "$archive ($environment)"
Write-Output "$build (load unpacked)"
