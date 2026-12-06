#!/bin/sh
# Headless Blender for this sandbox. Alpine's blender package (and deps) is unpacked once into a
# cache under node_modules (excluded from project tracking); falls back to an ephemeral /tmp unpack.
# Usage: sh .vgtools/bl.sh <blender args>
R=/opt/agentplace/agent/agent-dev-server/node_modules/.vgcache/r
if [ ! -x "$R/usr/bin/blender" ]; then
  R=/tmp/r
  mkdir -p /tmp/pk "$R"
  cd /tmp/pk || exit 1
  apk fetch -R blender py3-numpy mesa-gl mesa-dri-gallium >/dev/null 2>&1
  for f in ./*.apk; do tar xzf "$f" -C "$R" 2>/dev/null; rm "$f"; done
fi
export LD_LIBRARY_PATH="$R/usr/lib:$R/lib:$R/usr/lib/pulseaudio"
# Software OpenGL (llvmpipe) for the parts of Blender that ask for a GPU context.
export LIBGL_DRIVERS_PATH="$R/usr/lib/xorg/modules/dri"
export __EGL_VENDOR_LIBRARY_DIRS="$R/usr/share/glvnd/egl_vendor.d"
export GALLIUM_DRIVER=llvmpipe
export EGL_PLATFORM=surfaceless
export PYTHONHOME="$R/usr"
export BLENDER_SYSTEM_RESOURCES="$R/usr/share/blender/5.1"
export HOME=/opt/agentplace/agent/agent-dev-server/node_modules/.vgcache/home
mkdir -p "$HOME" 2>/dev/null || export HOME=/tmp
export PYTHONDONTWRITEBYTECODE=1
cd /opt/agentplace/agent || exit 1
exec "$R/usr/bin/blender" -b --factory-startup --offline-mode "$@"
