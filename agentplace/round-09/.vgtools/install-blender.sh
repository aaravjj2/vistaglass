#!/bin/sh
# Resumable install of Alpine's Blender into the untracked cache (re-run until it prints "ready").
# Each run fetches/extracts what it can within ~40 s; finished packages are marked in $C/done.
C=/opt/agentplace/agent/agent-dev-server/node_modules/.vgcache
R=$C/r
mkdir -p "$C/apk" "$C/done" "$R"
cd "$C/apk" || exit 1
if [ ! -f "$C/fetched" ]; then
  timeout 40 apk fetch -R blender py3-numpy mesa-gl mesa-dri-gallium >/dev/null 2>&1; [ "$(ls | wc -l)" -gt 200 ] && touch "$C/fetched"
  echo "fetched: $(ls | wc -l) packages"; exit 0
fi
end=$(( $(date +%s) + 38 ))
for f in ./*.apk; do
  [ -f "$f" ] || continue
  n=$(basename "$f")
  [ -f "$C/done/$n" ] && { rm -f "$f"; continue; }
  [ "$(date +%s)" -ge "$end" ] && { echo "partial: $(ls *.apk 2>/dev/null | wc -l) left"; exit 0; }
  tar xzf "$f" -C "$R" 2>/dev/null; touch "$C/done/$n"; rm -f "$f"
done
[ -x "$R/usr/bin/blender" ] && echo ready || echo "no blender binary"
