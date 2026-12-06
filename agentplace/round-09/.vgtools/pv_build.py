"""Build the round 09 pavilion .blend headless: blender -b --python pv_build.py -- out.blend"""
import os
import sys
sys.dont_write_bytecode = True
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
import pv_lib as lib  # noqa: E402
import pv_arch  # noqa: E402
import pv_interior  # noqa: E402

t0 = time.time()
ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = ARGS[0]

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.name = "Pavilion"
scene.unit_settings.system = "METRIC"

# ------------------------------------------------------------------ textures and materials
marble = lib.tex_marble(1024)
lime, lime_n = lib.tex_limestone(512)
basalt, basalt_n = lib.tex_basalt(512)
oak, oak_n = lib.tex_oak(512)
linen, linen_n = lib.tex_linen(256)
rib_a = lib.tex_ribbons(256, 768, 1)
rib_b = lib.tex_ribbons(256, 768, -1)
print("TEX", round(time.time() - t0, 1))

M = {}


def mat(name, *a, **k):
    M[name] = lib.material(name, *a, **k)


mat("Bronze.Champagne", (0.63, 0.55, 0.44), rough=0.32, metal=0.88)
mat("Bronze.Dark", (0.24, 0.21, 0.18), rough=0.45, metal=0.7)
# Round 09: a light champagne-pewter standing-seam roof (replacing the near-black cladding) and laminated oak.
mat("Metal.Roof", (0.64, 0.60, 0.53), rough=0.4, metal=0.82)
mat("Steel.Rod", (0.32, 0.29, 0.25), rough=0.35, metal=0.85)
mat("Brass.Polished", (0.78, 0.66, 0.45), rough=0.2, metal=0.95)
mat("Stone.Limestone", (1, 1, 1), rough=0.62, tex=lime, normal=lime_n, nstrength=0.5)
mat("Stone.Basalt", (1, 1, 1), rough=0.7, tex=basalt, normal=basalt_n, nstrength=0.5)
mat("Stone.Marble", (1, 1, 1), rough=0.16, tex=marble, coat=0.3)
mat("Timber.Oak", (1, 1, 1), rough=0.5, tex=oak, normal=oak_n, nstrength=0.35)
mat("Timber.Glulam", (1, 1, 1), rough=0.46, tex=oak, normal=oak_n, nstrength=0.3)
mat("Timber.Bark", (0.36, 0.30, 0.25), rough=0.9)
mat("Fabric.Cushion", (0.91, 0.87, 0.81), rough=0.9, tex=linen, normal=linen_n, nstrength=0.4)
mat("Fabric.Linen", (1, 1, 1), rough=0.85, tex=linen, normal=linen_n, nstrength=0.4)
mat("Fabric.Runner", (0.95, 0.93, 0.89), rough=0.88)
mat("Plaster.White", (0.95, 0.93, 0.89), rough=0.45)
mat("Ceramic.Urn", (0.91, 0.89, 0.83), rough=0.3)
mat("Glass.Clear", (0.95, 0.97, 0.96), rough=0.02, transmission=1.0, ior=1.52)
mat("Glass.Roof", (0.93, 0.96, 0.95), rough=0.04, transmission=1.0, ior=1.52)
mat("Glass.Lantern", (0.97, 0.96, 0.93), rough=0.03, transmission=1.0, ior=1.5)
mat("Crystal.Drop", (1, 1, 1), rough=0.0, transmission=1.0, ior=1.6)
mat("Light.Candle", (0.96, 0.92, 0.85), rough=0.55, emission=(1.0, 0.70, 0.44), estrength=1.6)
mat("Light.Flame", (1, 0.8, 0.5), emission=(1.0, 0.72, 0.38), estrength=14)
mat("Light.LED", (1, 0.9, 0.75), emission=(1.0, 0.80, 0.56), estrength=7)
mat("Light.Lamp", (1, 0.92, 0.8), emission=(1.0, 0.84, 0.64), estrength=9)
mat("Light.Halo", (1, 0.9, 0.8), emission=(1.0, 0.86, 0.68), estrength=3)
mat("Screen.RibbonsA", (1, 1, 1), rough=0.15, tex=rib_a, emission_tex=True, estrength=0.4)
mat("Screen.RibbonsB", (1, 1, 1), rough=0.15, tex=rib_b, emission_tex=True, estrength=0.4)
mat("Flora.Ivory", (0.96, 0.95, 0.92), rough=0.68)
mat("Flora.Cream", (0.94, 0.90, 0.85), rough=0.68)
mat("Flora.Blush", (0.96, 0.89, 0.86), rough=0.68)
mat("Flora.Leaf", (0.30, 0.38, 0.25), rough=0.8)
mat("Flora.Olive", (0.42, 0.47, 0.36), rough=0.8)

# ------------------------------------------------------------------ geometry
groups = ["Plinth", "Floor", "Structure", "Glazing", "Doors", "Roof", "Ceiling", "Porch", "Sconces",
          "Lights", "Screen", "Pews", "Aisle", "Altar", "Lanterns", "Chandeliers", "Furnishings"]
G = {name: lib.Geo(name) for name in groups}
pv_arch.build(G)
pv_interior.build(G)
print("GEO", round(time.time() - t0, 1))

root = bpy.data.collections.new("Pavilion")
scene.collection.children.link(root)
bevels = {"Plinth": 0.012, "Structure": 0.006, "Porch": 0.006, "Doors": 0.004, "Roof": 0.004,
          "Pews": 0.006, "Altar": 0.006, "Furnishings": 0.005, "Floor": 0.0}
count = 0
for name, geo in G.items():
    objs = geo.emit(root, M, bevel=bevels.get(name, 0.0))
    count += len(objs)
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in root.objects)
print("EMIT", count, "objects", tris, "tris (pre-bevel)", round(time.time() - t0, 1))
bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
print("SAVED", OUT, os.path.getsize(OUT), round(time.time() - t0, 1))
