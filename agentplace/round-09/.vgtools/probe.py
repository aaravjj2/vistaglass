import bpy, sys, time
print("BLV", bpy.app.version_string)
import addon_utils
print("GLTF", [m.__name__ for m in addon_utils.modules() if "gltf" in m.__name__])
prefs = bpy.context.preferences.addons["cycles"].preferences
print("CYCLES devices", [(d.name, d.type) for d in prefs.devices])
try:
    import io_scene_gltf2.io.com.draco as dr  # noqa
    print("DRACO module ok")
except Exception as e:
    print("DRACO import", e)
import os
for root in ("/tmp/r/usr/share/blender", "/tmp/r/usr/lib/blender"):
    if os.path.isdir(root):
        for dp, dn, fn in os.walk(root):
            for f in fn:
                if "draco" in f.lower():
                    print("DRACOLIB", os.path.join(dp, f))
# quick render timing
s = bpy.context.scene
bpy.ops.mesh.primitive_monkey_add()
cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); s.collection.objects.link(cam); cam.location = (0, -4, 0); cam.rotation_euler = (1.5708, 0, 0); s.camera = cam
s.render.engine = "CYCLES"; s.cycles.samples = 16; s.render.resolution_x = 640; s.render.resolution_y = 360
s.render.filepath = "/tmp/t.png"
t = time.time(); bpy.ops.render.render(write_still=True); print("RENDER", round(time.time() - t, 2))
