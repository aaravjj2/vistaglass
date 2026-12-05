#!/usr/bin/env bash
# Encode the rendered frame sequence into the web delivery formats.
#
#   bash artifacts/cinematic/encode.sh [frames-dir]
#
# Produces, in apps/web/public/cinema/:
#   vistaglass-estate-revealed.webm  VP9, 1280x720, 24 fps, silent
#   vistaglass-estate-revealed.mp4   H.264 High, 1280x720, 24 fps, silent
#   vistaglass-estate-revealed-poster.webp / .jpg
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
frames="${1:-$here/final/frames}"
out="$here/../../apps/web/public/cinema"
mkdir -p "$out"

if [ ! -f "$frames/f0001.png" ]; then
  echo "missing frames in $frames" >&2
  exit 1
fi

echo "encoding webm..."
ffmpeg -y -loglevel error -framerate 24 -i "$frames/f%04d.png" \
  -c:v libvpx-vp9 -b:v 0 -crf 33 -row-mt 1 -tile-columns 2 \
  -g 48 -pix_fmt yuv420p -an -metadata title="The Estate Revealed" \
  "$out/vistaglass-estate-revealed.webm"

echo "encoding mp4..."
ffmpeg -y -loglevel error -framerate 24 -i "$frames/f%04d.png" \
  -c:v libx264 -preset slow -crf 21 -profile:v high -level 4.0 \
  -g 48 -pix_fmt yuv420p -movflags +faststart -an \
  -metadata title="The Estate Revealed" \
  "$out/vistaglass-estate-revealed.mp4"

echo "poster..."
ffmpeg -y -loglevel error -i "$frames/f0262.png" \
  -vf "scale=1600:900:flags=lanczos" -frames:v 1 "$out/poster-source.png"
ffmpeg -y -loglevel error -i "$out/poster-source.png" \
  -c:v libwebp -quality 82 -compression_level 6 \
  "$out/vistaglass-estate-revealed-poster.webp"
ffmpeg -y -loglevel error -i "$out/poster-source.png" \
  -q:v 3 "$out/vistaglass-estate-revealed-poster.jpg"
rm -f "$out/poster-source.png"

echo "done"
ls -la "$out"
