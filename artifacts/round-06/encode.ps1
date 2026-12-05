$ErrorActionPreference = 'Stop'
$output = Join-Path $PSScriptRoot '../../apps/web/public/through-the-glass'
$quality = @{ shore = 90; aisle = 89 }
foreach ($plate in $quality.Keys) {
  $plateSource = Join-Path $PSScriptRoot "source/$plate.png"
  ffmpeg -v error -y -i $plateSource -c:v libwebp -quality $quality[$plate] (Join-Path $output "$plate.webp")
  if ($LASTEXITCODE -ne 0) { throw "Failed to encode $plate" }
}
