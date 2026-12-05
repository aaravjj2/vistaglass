param([int]$Crf = 21)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$public = Join-Path $root 'apps/web/public/cinema'
$frames = Join-Path $PSScriptRoot 'frames'
$plate = Join-Path $root 'Production/Assets/estate-hero.webp'
$args = @(
  '-v', 'error', '-y',
  '-framerate', '12', '-i', (Join-Path $frames '01-structure/frame-%04d.png'),
  '-framerate', '12', '-i', (Join-Path $frames '02-pavilion/frame-%04d.png'),
  '-framerate', '12', '-i', (Join-Path $frames '03-aisle/frame-%04d.png'),
  '-loop', '1', '-framerate', '24', '-t', '2.3', '-i', $plate,
  '-filter_complex_threads', '2',
  '-filter_complex', '[0:v]fps=24,setsar=1[a];[1:v]fps=24,setsar=1[b];[2:v]fps=24,setsar=1[c];[a][b][c]concat=n=3:v=1:a=0,fps=24[r];[3:v]scale=768:432,setsar=1[s];[r][s]xfade=transition=fade:duration=0.65:offset=5.3,format=yuv420p[v]',
  '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', $Crf,
  '-movflags', '+faststart', (Join-Path $public 'glass-and-water.mp4')
)
& ffmpeg @args
if ($LASTEXITCODE -ne 0) { throw 'Film encoding failed' }
& ffmpeg -v error -y -i (Join-Path $PSScriptRoot 'stills/02-pavilion.png') -c:v libwebp -quality 88 (Join-Path $public 'journal-maquette.webp')
if ($LASTEXITCODE -ne 0) { throw 'Maquette still encoding failed' }
& ffmpeg -v error -y -i (Join-Path $PSScriptRoot 'stills/03-aisle.png') -c:v libwebp -quality 86 (Join-Path $public 'journal-aisle.webp')
if ($LASTEXITCODE -ne 0) { throw 'Aisle still encoding failed' }
