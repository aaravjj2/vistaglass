"""Export the round 09 pavilion to GLB: blender -b pavilion.blend --python pv_export.py -- out.glb"""
import os
import sys
import time

import bpy

t0 = time.time()
OUT = sys.argv[sys.argv.index("--") + 1:][0]
# Only the pavilion collection: no render context, lights or cameras.
for ob in list(bpy.data.objects):
    if ob.type != "MESH" or not any(c.name == "Pavilion" for c in ob.users_collection):
        bpy.data.objects.remove(ob, do_unlink=True)
bpy.ops.export_scene.gltf(
    filepath=OUT,
    export_format="GLB",
    use_selection=False,
    export_apply=True,
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_tangents=False,
    export_materials="EXPORT",
    export_image_format="JPEG",
    export_image_quality=86,
    export_cameras=False,
    export_lights=False,
    export_extras=False,
    export_animations=False,
    export_skins=False,
    export_morph=False,
    export_draco_mesh_compression_enable=False,
)
print("EXPORTED", OUT, os.path.getsize(OUT), round(time.time() - t0, 1), flush=True)
os._exit(0)
