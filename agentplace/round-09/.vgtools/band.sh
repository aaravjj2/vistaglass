#!/bin/sh
# Render a view in horizontal bands (one Blender run per band) and stitch them.
# Usage: sh .vgtools/band.sh <view> <out.png> <w> <h> <samples> <bands> [band-index]
# With a band index only that band is rendered (so each band fits one sandbox command);
# with "stitch" as the index the bands are joined into out.png.
V=$1; OUT=$2; W=$3; H=$4; SPP=$5; N=$6; I=$7
BLEND=/opt/agentplace/agent/agent-dev-server/node_modules/.vgcache/work/pavilion-09-render.blend
HDRI=/opt/agentplace/agent/.vgsrc/assets/hdri/wasteland_clouds_puresky_2k.hdr
cd /opt/agentplace/agent || exit 1
if [ "$I" = "stitch" ]; then
  node .vgtools/stitch.cjs "$OUT" "$N"
  exit $?
fi
Y0=$(awk "BEGIN{print 1 - ($I + 1) / $N}")
Y1=$(awk "BEGIN{print 1 - $I / $N}")
PV_BORDER="$Y0,$Y1" PV_TIME=${PV_TIME:-14} timeout 44 sh .vgtools/bl.sh "$BLEND" --python .vgtools/pv_render.py -- "$V" "$OUT.band$I.png" "$W" "$H" "$SPP" "$HDRI" 2>&1 | grep -E "RENDER_DONE|Error|Traceback"
