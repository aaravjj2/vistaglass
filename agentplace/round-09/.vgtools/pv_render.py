"""Render a named view of the 08E pavilion with a simple dusk context (not exported).
blender -b pavilion.blend --python pv_render.py -- view out.png w h samples [hdri]"""
import math
import os
import sys
import time

import bpy
from mathutils import Vector

t0 = time.time()
A = sys.argv[sys.argv.index("--") + 1:]
VIEW, OUT, RW, RH, SPP = A[0], A[1], int(A[2]), int(A[3]), int(A[4])
HDRI = A[5] if len(A) > 5 else ""


def bl(p):
    return Vector((p[0], -p[2], p[1]))


VIEWS = {  # scene coords (x, y up, z lake), vertical fov degrees, exposure
    "front": ((0.0, 3.2, 36.0), (0.0, 3.6, 0.0), 30, 0.0),
    "three_quarter": ((21.0, 4.2, 27.5), (0.0, 3.3, -1.5), 36, 0.0),
    "roof": ((-18.5, 17.5, -21.0), (0.0, 3.8, -1.0), 36, 0.0),
    "entrance": ((7.5, 2.0, -25.0), (0.0, 3.0, -10.0), 36, 0.1),
    "roofline": ((12.5, 9.6, -16.5), (3.0, 6.3, -6.0), 34, 0.0),
    "interior_entrance": ((0.35, 2.32, -8.25), (0.0, 2.14, -1.6), 52, 0.5),
    "interior_ceremony": ((0.0, 2.05, -4.4), (0.0, 2.55, 8.6), 50, 0.45),
    "interior_altar": ((0.0, 2.75, 6.7), (0.0, 3.4, -8.0), 60, 0.45),
    "interior_roof": ((-3.6, 1.8, -3.0), (1.5, 6.4, 2.5), 60, 0.5),
    "cutaway": ((19.0, 10.5, -10.5), (0.0, 2.6, 0.6), 38, 0.3),
}
LIGHT = os.environ.get("PV_LIGHT", "dusk")
DAY = LIGHT == "day"
pos, tgt, fov, exposure = VIEWS[VIEW]
sc = bpy.context.scene

if os.environ.get("PV_GLB"):
    # Fidelity check: swap the authored pavilion meshes for the exported GLB (round trip through
    # glTF materials and UVs), keeping the same lights, context and camera.
    root = bpy.data.collections["Pavilion"]
    for ob in list(root.all_objects):
        if ob.type == "MESH":
            bpy.data.objects.remove(ob, do_unlink=True)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.environ["PV_GLB"])
    for ob in set(bpy.data.objects) - before:
        for c in list(ob.users_collection):
            c.objects.unlink(ob)
        root.objects.link(ob)
    print("GLB_IMPORTED", len(set(bpy.data.objects) - before), flush=True)

if os.environ.get("PV_HIDE"):
    # Diagnostics: drop whole groups (comma list of <Group> prefixes).
    hide = tuple(os.environ["PV_HIDE"].split(","))
    for ob in list(bpy.data.objects):
        if ob.type == "MESH" and ob.name.split("-")[0] in hide:
            bpy.data.objects.remove(ob, do_unlink=True)

if VIEW == "cutaway" or os.environ.get("PV_CUT"):
    # Architectural cutaway: remove the building envelope on the +x side of a longitudinal section
    # (wall, roof slope, ceiling, porch) so the structure and the ceremony read in one view.
    import bmesh
    CUT_X = float(os.environ.get("PV_CUT", "0.35"))
    envelope = ("Glazing", "Structure", "Roof", "Ceiling", "Sconces", "Doors", "Porch", "Lights", "Plinth", "Floor")
    for ob in list(bpy.data.collections["Pavilion"].all_objects):
        if ob.type != "MESH" or not ob.name.split("-")[0] in envelope:
            continue
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        mw = ob.matrix_world
        # Blender x == scene x. Keep the floor, plinth and steps whole below the floor line.
        keep_low = ob.name.split("-")[0] in ("Plinth", "Floor")
        doomed = [f for f in bm.faces if (mw @ f.calc_center_median()).x > CUT_X
                  and not (keep_low and (mw @ f.calc_center_median()).z < 0.62)]
        bmesh.ops.delete(bm, geom=doomed, context="FACES")
        bm.to_mesh(ob.data)
        bm.free()
    print("CUT", CUT_X, flush=True)

# ---------------------------------------------------------------- context: terrace, lawn, lake
if bpy.data.collections.get("Context"):
    ctx = bpy.data.collections["Context"]          # baked render scene (PV_BAKE)
else:
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "pv_context.py")).read())
if DAY and bpy.data.materials.get("ctx-bollard-light"):
    bpy.data.materials["ctx-bollard-light"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.0

if os.environ.get("PV_BAKE"):
    # Save a render-ready scene: context built once and every modifier applied, so a render command
    # spends its time sampling rather than rebuilding trees and re-evaluating bevels.
    dg = bpy.context.evaluated_depsgraph_get()
    for ob in list(bpy.data.objects):
        if ob.type == "MESH" and ob.modifiers:
            me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), depsgraph=dg)
            ob.modifiers.clear()
            ob.data = me
    bpy.ops.wm.save_as_mainfile(filepath=os.environ["PV_BAKE"], compress=False)
    print("BAKED", os.environ["PV_BAKE"], round(time.time() - t0, 1), flush=True)
    os._exit(0)

# ---------------------------------------------------------------- world: blue hour
world = bpy.data.worlds.new("Dusk")
sc.world = world
nt = world.node_tree
bg = nt.nodes.get("Background")
if HDRI and os.path.exists(HDRI):
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(HDRI)
    mix = nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    # Blue hour tints the clear-sky HDRI deep blue and dims it; daylight uses it as captured.
    mix.inputs["B"].default_value = (1.0, 1.0, 1.0, 1) if DAY else (0.30, 0.37, 0.74, 1)
    nt.links.new(env.outputs["Color"], mix.inputs["A"])
    nt.links.new(mix.outputs["Result"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1.0 if DAY else 0.24
else:
    bg.inputs["Color"].default_value = (0.05, 0.07, 0.14, 1)
    bg.inputs["Strength"].default_value = 1.0

# ---------------------------------------------------------------- lights
lights = bpy.data.collections.new("Lights")
sc.collection.children.link(lights)


def light(kind, name, p, power, color=(1.0, 0.72, 0.46), radius=0.1, aim=None, spot=None):
    ld = bpy.data.lights.new(name, kind)
    ld.energy = power
    ld.color = color
    if kind in ("POINT", "SPOT"):
        ld.shadow_soft_size = radius
    if kind == "SPOT" and spot:
        ld.spot_size, ld.spot_blend = spot
    if kind == "AREA":
        ld.size = radius
    ob = bpy.data.objects.new(name, ld)
    ob.location = bl(p)
    if aim is not None:
        d = bl(aim) - bl(p)
        ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    lights.objects.link(ob)
    return ob


if DAY:
    # Mid-afternoon sun from the lake-side west, raking the long glazed wall and the gable seen in the hero views.
    sun = light("SUN", "sun", (34, 40, 30), 4.2, (1.0, 0.95, 0.88))
    sun.rotation_euler = (bl((0, 0, 0)) - bl((34, 40, 30))).to_track_quat("-Z", "Y").to_euler()
    sun.data.angle = math.radians(1.2)
else:
    sun = light("SUN", "afterglow", (-60, 3, -14), 0.9, (1.0, 0.62, 0.55))
    sun.rotation_euler = (bl((0, 0, 0)) - bl((-60, 5, -14))).to_track_quat("-Z", "Y").to_euler()
    sun.data.angle = math.radians(6)
for z in (-4.5, 0.0, 4.5):
    light("POINT", f"chandelier{z}", (0, 4.5, z), 260, radius=0.5)
for sx in (-1, 1):
    for z in (-6.75, -4.5, -2.25, 0.0, 2.25, 4.5, 6.75):
        light("POINT", f"sconce{sx}{z}", (sx * 5.2, 3.0, z), 18, radius=0.08)
    for sz in (-1, 1):
        light("SPOT", f"pier{sx}{sz}", (sx * 6.16, 0.6, sz * 9.12), 70, (1.0, 0.76, 0.5), 0.05,
              aim=(sx * 5.9, 4.0, sz * 9.12), spot=(math.radians(40), 0.6))
    for z in [-9 + (i + 0.5) * 2.25 for i in range(8)]:
        light("SPOT", f"soffit{sx}{z}", (sx * 5.95, 4.05, z), 22, (1.0, 0.78, 0.55), 0.04,
              aim=(sx * 5.95, 0.5, z), spot=(math.radians(70), 0.8))
light("SPOT", "dais", (0, 6.2, 3.4), 420, (1.0, 0.84, 0.66), 0.3, aim=(0, 2.0, 7.6), spot=(math.radians(55), 0.7))
light("AREA", "screen-glow", (0, 3.6, 9.3), 50, (1.0, 0.92, 0.82), 1.6, aim=(0, 3.6, 0))
light("POINT", "porch-lantern", (0, 3.6, -11.5), 45, radius=0.15)
for x, z in ((-1.6, -10.2), (1.6, -10.2), (-1.6, -12.8), (1.6, -12.8)):
    light("SPOT", f"porch{x}{z}", (x, 4.5, z), 30, (1.0, 0.8, 0.56), 0.04, aim=(x, 0.5, z), spot=(math.radians(70), 0.8))
for z in (-3.0, 1.5):
    light("POINT", f"aisle{z}", (0, 0.9, z), 14, radius=0.2)
for sx in (-1, 1):
    light("AREA", f"cove{sx}", (sx * 5.3, 4.36, 0), 140, (1.0, 0.78, 0.52), 0.3, aim=(sx * 2.5, 7.5, 0))
    lights.objects[-1].data.shape = "RECTANGLE"
    lights.objects[-1].data.size_y = 17.5

for z in range(-17, -46, -4):
    for sx in (-1, 1):
        if not DAY:
            light("POINT", f"bollard{sx}{z}", (sx * 1.75, 0.55, z), 6, radius=0.05)
if DAY:
    # By day the interior lamps are a soft accent, not the key: scale artificial lights and emitters down.
    for ob in lights.objects:
        if ob.data.type != "SUN":
            ob.data.energy *= 0.22
    for m in bpy.data.materials:
        if m.name.startswith(("Light.", "ctx-bollard")) and m.node_tree:
            b = m.node_tree.nodes.get("Principled BSDF")
            if b:
                b.inputs["Emission Strength"].default_value *= 0.3
print("LIGHT", LIGHT, flush=True)

# ---------------------------------------------------------------- camera and render
cam_data = bpy.data.cameras.new("cam")
cam_data.sensor_fit = "VERTICAL"
cam_data.angle_y = math.radians(fov)
cam_data.clip_start = 0.05
cam_data.clip_end = 800
cam = bpy.data.objects.new("cam", cam_data)
sc.collection.objects.link(cam)
cam.location = bl(pos)
cam.rotation_euler = (bl(tgt) - bl(pos)).to_track_quat("-Z", "Y").to_euler()
sc.camera = cam
sc.timeline_markers.clear()

r = sc.render
r.engine = "CYCLES"
r.resolution_x, r.resolution_y, r.resolution_percentage = RW, RH, 100
r.filepath = OUT
r.image_settings.file_format = "PNG"
if os.environ.get("PV_BORDER"):
    # Render one horizontal band (y0,y1 as fractions from the bottom) so a frame can span several runs.
    y0, y1 = (float(v) for v in os.environ["PV_BORDER"].split(","))
    r.use_border, r.use_crop_to_border = True, True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = 0.0, 1.0, y0, y1
cy = sc.cycles
cy.device = "CPU"
cy.samples = SPP
cy.use_adaptive_sampling = True
cy.use_denoising = os.environ.get("PV_DENOISE", "1") == "1"
cy.denoising_prefilter = "FAST"
try:
    cy.denoising_quality = "FAST"
except Exception:
    pass
cy.max_bounces, cy.diffuse_bounces, cy.glossy_bounces = 8, 3, 4
cy.transmission_bounces, cy.transparent_max_bounces = 8, 8
cy.caustics_reflective = cy.caustics_refractive = False
cy.sample_clamp_indirect = 4
cy.use_light_tree = True
cy.time_limit = float(os.environ.get("PV_TIME", "18"))
sc.view_settings.view_transform = "AgX"
try:
    sc.view_settings.look = "AgX - Medium High Contrast"
except Exception:
    pass
sc.view_settings.exposure = exposure + float(os.environ.get("PV_EXP", "-0.6" if DAY else "0"))
print("SETUP", round(time.time() - t0, 1), flush=True)
if os.environ.get("PV_STATS"):
    _last = [""]

    def _stats(stats):
        key = stats.split("|")[-1].strip()[:28]
        if key != _last[0]:
            _last[0] = key
            print("STAT %.1f %s" % (time.time() - t0, stats.split("|")[-1].strip()[:90]), flush=True)
    bpy.app.handlers.render_stats.append(_stats)
bpy.ops.render.render(write_still=True)
print("RENDER_DONE", VIEW, round(time.time() - t0, 1), flush=True)
os._exit(0)
