#!/bin/sh
# Queue full-frame Cycles renders in the background (detached jobs outlive a sandbox command).
# Usage: sh .vgtools/render-bg.sh <blend> <outdir> <w> <h> <spp> <seconds> view[:ENV=val,ENV=val] ...
# Progress: tail <outdir>/render.log. Each finished frame is <outdir>/<view-tag>.png.
if [ "$1" != "--run" ]; then
  mkdir -p "$2"
  nohup setsid sh "$0" --run "$@" > "$2/nohup.out" 2>&1 < /dev/null &
  echo "queued $(( $# - 6 ))"
  exit 0
fi
shift
BLEND=$1; OUT=$2; W=$3; H=$4; SPP=$5; SECS=$6; shift 6
HDRI=/opt/agentplace/agent/.vgsrc/assets/hdri/wasteland_clouds_puresky_2k.hdr
cd /opt/agentplace/agent || exit 1
for job in "$@"; do
  view=${job%%:*}
  envs=""
  tag=$view
  if [ "$job" != "$view" ]; then
    envs=$(echo "${job#*:}" | tr ',' ' ')
    tag=$view-$(echo "${job#*:}" | sed 's/PV_//g; s/[=,]/-/g' | tr 'A-Z' 'a-z')
  fi
  echo "START $tag $(date +%s)" >> "$OUT/render.log"
  env PV_TIME="$SECS" $envs sh .vgtools/bl.sh "$BLEND" --python .vgtools/pv_render.py -- "$view" "$OUT/$tag.png" "$W" "$H" "$SPP" "$HDRI" 2>&1 \
    | grep -E "RENDER_DONE|CUT|GLB_IMPORTED|Error|Traceback|line [0-9]" >> "$OUT/render.log"
  echo "END $tag $(date +%s)" >> "$OUT/render.log"
done
echo ALLDONE >> "$OUT/render.log"
