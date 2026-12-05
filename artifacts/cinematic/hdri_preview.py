import bpy, os
p = r"C:\Vistaglass\artifacts\cinematic\assets\hdri\qwantani_dusk_2_puresky_2k.hdr"
img = bpy.data.images.load(p)
print("SIZE", img.size[:])
out = r"C:\Vistaglass\artifacts\cinematic\assets\hdri\preview-equirect.png"
img.filepath_raw = out
img.file_format = "PNG"
img.save()
print("SAVED", out)
