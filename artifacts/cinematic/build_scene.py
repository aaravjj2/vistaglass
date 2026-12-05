"""Vistaglass — cinematic estate scene builder (Round 04).

Builds the refined Glass Pavilion estate, the architectural maquette studio and
the 288-frame camera choreography, then saves `vistaglass-cinematic.blend`.

Usage:
    blender -b --factory-startup --offline-mode --python build_scene.py -- [--preview]

The scene is fully procedural apart from one CC0 sky HDRI (Poly Haven,
`qwantani_dusk_2_puresky`), recorded in assets/hdri/LICENSES.md.
"""

import math
import os
import random
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import vg_lib as L  # noqa: E402
from vg_lib import (Geo, add_bump, add_colour_variation, architectural_glass,  # noqa: E402
                    broadleaf, build_terrain, conifer, emission, flower_cluster,
                    grass_clump, mesh_from, principled, reed_clump, rock,
                    set_in, shrub, translucent_leaf, water_material)

TAU = math.tau
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
PREVIEW = "--preview" in ARGS

OUT_BLEND = os.path.join(HERE, "vistaglass-cinematic.blend")
HDRI = os.path.join(HERE, "assets", "hdri", "wasteland_clouds_puresky_2k.hdr")

# ---------------------------------------------------------------- dimensions
EW = 5.6                 # half width of the nave
NAVE_HALF = 9.0          # distance from centre to each gable
EAVE = 4.9
RIDGE = 8.4
TERRACE_Z = 1.00
FLOOR_Z = 1.14
ROOF_SLOPE = math.atan2(RIDGE - EAVE, EW)
ROOF_LEN = math.hypot(EW, RIDGE - EAVE)
BAY = 2.24

random.seed(20261205)


# ---------------------------------------------------------------- materials
def build_materials():
    M = {}

    M["glass"] = architectural_glass("Glass.Nave", tint=(0.94, 0.985, 0.965),
                                     roughness=0.012, ior=1.52)
    M["glass_roof"] = architectural_glass("Glass.Roof", tint=(0.93, 0.97, 0.95),
                                          roughness=0.03, ior=1.52)

    bronze = principled("Bronze.Dark", (0.105, 0.078, 0.052), metallic=1.0,
                        roughness=0.28)
    add_bump(bronze, scale=90.0, detail=4.0, strength=0.10, distance=0.008)
    M["bronze"] = bronze

    brass = principled("Brass.Polished", (0.72, 0.51, 0.26), metallic=1.0,
                       roughness=0.17)
    add_colour_variation(brass, scale=24.0, dark=(0.42, 0.28, 0.12),
                         light=(0.90, 0.68, 0.38), bump_strength=0.04)
    M["brass"] = brass

    steel = principled("Steel.Blackened", (0.028, 0.028, 0.030), metallic=1.0,
                       roughness=0.42)
    M["steel"] = steel

    # travertine: warm stone, pitted, softly veined
    trav = principled("Travertine", (0.44, 0.39, 0.32), roughness=0.58)
    add_colour_variation(trav, scale=3.2, detail=8.0, dark=(0.30, 0.26, 0.20),
                         light=(0.56, 0.50, 0.41), roughness=0.62,
                         bump_strength=0.35)
    M["travertine"] = trav

    # terrace stone cladding: coursed blocks, visible joints
    clad = principled("Stone.Cladding", (0.30, 0.27, 0.225), roughness=0.66)
    nt = clad.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = 3.0
    brick.inputs["Mortar Size"].default_value = 0.012
    brick.inputs["Brick Width"].default_value = 0.55
    brick.inputs["Row Height"].default_value = 0.19
    brick.inputs["Color1"].default_value = (0.315, 0.285, 0.235, 1)
    brick.inputs["Color2"].default_value = (0.245, 0.222, 0.182, 1)
    brick.inputs["Mortar"].default_value = (0.145, 0.135, 0.115, 1)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 40.0
    noise.inputs["Detail"].default_value = 6.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.4
    bump.inputs["Distance"].default_value = 0.01
    nt.links.new(coord.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(brick.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    M["cladding"] = clad

    # paving: large sawn flags with fine joints
    paver = principled("Stone.Paving", (0.46, 0.44, 0.40), roughness=0.52)
    nt = paver.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    brick = nt.nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = 1.0
    brick.inputs["Mortar Size"].default_value = 0.006
    brick.inputs["Brick Width"].default_value = 1.2
    brick.inputs["Row Height"].default_value = 0.8
    brick.inputs["Color1"].default_value = (0.50, 0.475, 0.435, 1)
    brick.inputs["Color2"].default_value = (0.40, 0.385, 0.35, 1)
    brick.inputs["Mortar"].default_value = (0.26, 0.255, 0.24, 1)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 55.0
    noise.inputs["Detail"].default_value = 7.0
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.22
    bump.inputs["Distance"].default_value = 0.008
    nt.links.new(coord.outputs["Object"], brick.inputs["Vector"])
    nt.links.new(brick.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    M["paver"] = paver

    # interior polished floor: honed limestone, mildly reflective
    floor = principled("Stone.PolishedFloor", (0.215, 0.198, 0.172), roughness=0.26,
                       coat=0.16, coat_rough=0.08)
    add_colour_variation(floor, scale=5.0, detail=9.0, dark=(0.125, 0.115, 0.100),
                         light=(0.33, 0.305, 0.265), roughness=0.6,
                         bump_strength=0.04)
    M["floor"] = floor

    walnut = principled("Timber.Walnut", (0.115, 0.070, 0.042), roughness=0.34)
    nt = walnut.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    # fine, low-contrast grain: a tight band plus a little irregularity
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "X"
    wave.inputs["Scale"].default_value = 22.0
    wave.inputs["Distortion"].default_value = 6.0
    wave.inputs["Detail"].default_value = 3.0
    wave.inputs["Detail Scale"].default_value = 1.4
    grain = nt.nodes.new("ShaderNodeTexNoise")
    grain.inputs["Scale"].default_value = 60.0
    grain.inputs["Detail"].default_value = 6.0
    mixg = nt.nodes.new("ShaderNodeMixRGB")
    mixg.blend_type = "OVERLAY"
    mixg.inputs["Fac"].default_value = 0.25
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.082, 0.050, 0.031, 1)
    ramp.color_ramp.elements[1].color = (0.142, 0.089, 0.055, 1)
    bump = nt.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.06
    bump.inputs["Distance"].default_value = 0.004
    nt.links.new(coord.outputs["Object"], wave.inputs["Vector"])
    nt.links.new(coord.outputs["Object"], grain.inputs["Vector"])
    nt.links.new(wave.outputs["Color"], mixg.inputs["Color1"])
    nt.links.new(grain.outputs["Fac"], mixg.inputs["Color2"])
    nt.links.new(mixg.outputs["Color"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    M["walnut"] = walnut

    oak = principled("Timber.Oak", (0.235, 0.175, 0.115), roughness=0.42)
    add_colour_variation(oak, scale=18.0, detail=8.0, dark=(0.15, 0.112, 0.072),
                         light=(0.34, 0.255, 0.170), bump_strength=0.12)
    M["oak"] = oak

    linen = principled("Linen", (0.52, 0.49, 0.44), roughness=0.90)
    add_bump(linen, scale=220.0, detail=4.0, strength=0.15, distance=0.004)
    M["linen"] = linen

    cushion = principled("Cushion.Sage", (0.085, 0.098, 0.078), roughness=0.92)
    add_bump(cushion, scale=180.0, detail=4.0, strength=0.2, distance=0.004)
    M["cushion"] = cushion

    ceramic = principled("Ceramic", (0.80, 0.775, 0.715), roughness=0.22, coat=0.3)
    M["ceramic"] = ceramic

    bark = principled("Bark.Pine", (0.085, 0.062, 0.048), roughness=0.86)
    add_bump(bark, scale=60.0, detail=8.0, strength=0.6, distance=0.03)
    M["bark"] = bark

    bark2 = principled("Bark.Deciduous", (0.135, 0.118, 0.098), roughness=0.82)
    add_bump(bark2, scale=45.0, detail=8.0, strength=0.55, distance=0.025)
    M["bark2"] = bark2

    M["needle"] = translucent_leaf("Foliage.Needle", (0.030, 0.055, 0.036),
                                   translucency=0.22, roughness=0.68, scale=18.0)
    M["leaf"] = translucent_leaf("Foliage.Leaf", (0.068, 0.105, 0.048),
                                 translucency=0.30, roughness=0.62, scale=14.0)
    M["leaf_light"] = translucent_leaf("Foliage.LeafLight", (0.105, 0.145, 0.062),
                                       translucency=0.32, roughness=0.62, scale=12.0)
    M["hedge"] = translucent_leaf("Foliage.Hedge", (0.028, 0.052, 0.030),
                                  translucency=0.18, roughness=0.7, scale=22.0)
    M["grass"] = translucent_leaf("Foliage.Grass", (0.09, 0.115, 0.048),
                                  translucency=0.3, roughness=0.75, scale=40.0)
    M["reed"] = translucent_leaf("Foliage.Reed", (0.115, 0.125, 0.065),
                                 translucency=0.3, roughness=0.75, scale=40.0)

    soil = principled("Soil", (0.055, 0.045, 0.033), roughness=0.92)
    add_colour_variation(soil, scale=12.0, detail=8.0, dark=(0.035, 0.030, 0.022),
                         light=(0.10, 0.085, 0.060), bump_strength=0.5)
    M["soil"] = soil

    meadow = principled("Meadow", (0.062, 0.072, 0.040), roughness=0.90)
    add_colour_variation(meadow, scale=9.0, detail=9.0, dark=(0.030, 0.038, 0.022),
                         light=(0.135, 0.140, 0.078), roughness=0.72,
                         bump_strength=0.55)
    M["meadow"] = meadow

    rockmat = principled("Rock.Limestone", (0.30, 0.285, 0.255), roughness=0.78)
    add_colour_variation(rockmat, scale=4.0, detail=8.0, dark=(0.17, 0.165, 0.15),
                         light=(0.42, 0.40, 0.36), bump_strength=0.7)
    M["rock"] = rockmat

    M["water"] = water_material("Lake.Water")

    M["petal"] = principled("Floral.Petal", (0.90, 0.885, 0.845), roughness=0.42,
                            subsurface=0.12)
    M["floral_green"] = translucent_leaf("Floral.Green", (0.075, 0.115, 0.055),
                                         translucency=0.3, scale=20.0)

    M["candle"] = emission("Light.Candle", (1.0, 0.52, 0.18), 6.0)
    M["lamp"] = emission("Light.EaveStrip", (1.0, 0.60, 0.28), 2.2)
    M["lamp_soft"] = emission("Light.Soffit", (1.0, 0.66, 0.36), 1.4)
    M["crystal"] = architectural_glass("Crystal", tint=(0.97, 0.98, 0.99),
                                       roughness=0.02, ior=1.7)

    # maquette studio surfaces
    M["studio_floor"] = principled("Studio.Floor", (0.012, 0.012, 0.013),
                                   roughness=0.18, coat=0.4)
    M["studio_plinth"] = principled("Studio.Plinth", (0.035, 0.033, 0.030),
                                    roughness=0.42)
    M["studio_backdrop"] = principled("Studio.Backdrop", (0.022, 0.024, 0.028),
                                      roughness=0.55)
    return M


# ---------------------------------------------------------------- helpers
def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def glass_triangle(geo, mat, y, sign):
    """Solid triangular gable panel, slightly offset in y."""
    t = 0.018 * sign
    p = [(-EW, y, EAVE), (EW, y, EAVE), (0.0, y, RIDGE)]
    q = [(x, y + t, z) for (x, y2, z) in p]
    verts = p + q
    faces = [(0, 1, 2), (5, 4, 3), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)]
    geo.face(mat, verts, faces)


def tri_beam(geo, mat, y, sign, offset=0.0):
    """Raking beam following a roof slope on the gable face."""
    for side in (-1, 1):
        geo.box(mat, (side * EW / 2, y, (EAVE + RIDGE) / 2 + offset),
                (ROOF_LEN, 0.10, 0.16), rot=(0, side * ROOF_SLOPE, 0))


def build_pavilion(M, coll):
    """Architecture: terrace, glazed nave, roof, interior, fixtures."""
    arch = Geo("Pavilion")
    detail = Geo("PavilionDetail")
    interior = Geo("Furnishing")

    # ---- terrace and plinth -------------------------------------------
    arch.box("travertine", (0, 1.0, TERRACE_Z / 2), (22.0, 20.0, TERRACE_Z))
    # grand stair down to the lake on the altar elevation
    for i, (z, depth) in enumerate(((0.78, 0.55), (0.52, 0.55), (0.26, 0.55))):
        arch.box("travertine", (0, -9.0 - depth / 2 - i * depth, z / 2),
                 (7.2 - i * 0.0, depth, z))
    # coursed stone face around the terrace
    faces = [
        ("y-", -9.0, 22.0), ("y+", 11.0, 22.0),
        ("x-", -11.0, 20.0), ("x+", 11.0, 20.0),
    ]
    for label, coord, length in faces:
        n = int(length / 0.92)
        for row in range(5):
            z = -0.26 + row * 0.30
            for i in range(n):
                t = -length / 2 + (i + 0.5) * (length / n)
                if label in ("y-", "y+"):
                    arch.box("cladding", (t, coord + (0.02 if label == "y-" else -0.02), z),
                             (length / n - 0.045, 0.05, 0.27))
                else:
                    arch.box("cladding", (coord + (0.02 if label == "x-" else -0.02), 1.0 + t, z),
                             (0.05, length / n - 0.045, 0.27))

    # interior floor slab
    arch.box("floor", (0, 0, FLOOR_Z - 0.07), (2 * EW + 0.1, 2 * NAVE_HALF + 0.1, 0.14))

    # ---- structural bronze grid ---------------------------------------
    posts_x = [-EW, -EW + 2.8, -EW + 5.6, 0.0, EW - 5.6, EW - 2.8, EW]
    # corner + intermediate posts on the long walls (8 equal bays)
    bays = 8
    ys = [-NAVE_HALF + i * (2 * NAVE_HALF / bays) for i in range(bays + 1)]
    for y in ys:
        for x in (-EW, EW):
            arch.box("bronze", (x, y, FLOOR_Z + (EAVE - FLOOR_Z) / 2),
                     (0.20, 0.16, EAVE - FLOOR_Z))
    for x in posts_x:
        if x in (-EW, EW):
            continue
        for y in (-NAVE_HALF, NAVE_HALF):
            arch.box("bronze", (x, y, FLOOR_Z + (EAVE - FLOOR_Z) / 2),
                     (0.13, 0.13, EAVE - FLOOR_Z))

    # glazing bays: long walls
    for x, sign in ((-EW, -1), (EW, 1)):
        for i in range(len(ys) - 1):
            yc = (ys[i] + ys[i + 1]) / 2
            w = (ys[i + 1] - ys[i]) - 0.10
            arch.box("glass", (x, yc, FLOOR_Z + (EAVE - FLOOR_Z) / 2),
                     (0.024, w, EAVE - FLOOR_Z - 0.12))
            # slim inner mullion
            detail.box("bronze", (x, ys[i] + (ys[i + 1] - ys[i]) / 2,
                                  FLOOR_Z + (EAVE - FLOOR_Z) / 2),
                       (0.052, 0.045, EAVE - FLOOR_Z - 0.12))
        # transom
        detail.box("bronze", (x, 0, FLOOR_Z + 2.35), (0.065, 2 * NAVE_HALF, 0.065))

    # gable glazing (front = -Y altar side, back = +Y entrance)
    for y, sign in ((-NAVE_HALF, -1), (NAVE_HALF, 1)):
        for i in range(len(posts_x) - 1):
            xc = (posts_x[i] + posts_x[i + 1]) / 2
            w = (posts_x[i + 1] - posts_x[i]) - 0.12
            arch.box("glass", (xc, y, FLOOR_Z + (EAVE - FLOOR_Z) / 2),
                     (w, 0.024, EAVE - FLOOR_Z - 0.12))
        glass_triangle(arch, "glass", y, sign)
        # raking beams and king post
        tri_beam(detail, "bronze", y, sign)
        detail.box("bronze", (0, y, (EAVE + RIDGE) / 2), (0.09, 0.09, RIDGE - EAVE))
        detail.box("bronze", (0, y, EAVE), (2 * EW, 0.12, 0.12))
        # transom across the gable
        detail.box("bronze", (0, y, FLOOR_Z + 2.35), (2 * EW, 0.065, 0.065))

    # sill / base channel
    for y in (-NAVE_HALF, NAVE_HALF):
        arch.box("bronze", (0, y, FLOOR_Z + 0.06), (2 * EW + 0.1, 0.14, 0.12))
    for x in (-EW, EW):
        arch.box("bronze", (x, 0, FLOOR_Z + 0.06), (0.14, 2 * NAVE_HALF + 0.1, 0.12))

    # ---- roof ---------------------------------------------------------
    for side in (-1, 1):
        arch.box("glass_roof", (side * EW / 2, 0, (EAVE + RIDGE) / 2 - 0.02),
                 (ROOF_LEN, 2 * NAVE_HALF + 0.7, 0.028),
                 rot=(0, side * ROOF_SLOPE, 0))
        # rafters
        n = 9
        for i in range(n):
            y = -NAVE_HALF + i * (2 * NAVE_HALF) / (n - 1)
            detail.box("bronze", (side * EW / 2, y, (EAVE + RIDGE) / 2 - 0.07),
                       (ROOF_LEN, 0.075, 0.15), rot=(0, side * ROOF_SLOPE, 0))
        # purlins
        for f in (0.30, 0.66):
            px = side * EW * (1 - f)
            pz = EAVE + (RIDGE - EAVE) * f - 0.05
            detail.box("bronze", (px, 0, pz), (0.06, 2 * NAVE_HALF + 0.6, 0.07))
        # eave fascia + gutter
        arch.box("bronze", (side * (EW + 0.12), 0, EAVE - 0.04),
                 (0.10, 2 * NAVE_HALF + 0.9, 0.30))
        arch.box("steel", (side * (EW + 0.26), 0, EAVE - 0.22),
                 (0.14, 2 * NAVE_HALF + 0.9, 0.12))
    detail.box("bronze", (0, 0, RIDGE + 0.03), (0.30, 2 * NAVE_HALF + 0.9, 0.16))
    detail.box("bronze", (0, 0, RIDGE - 0.10), (0.16, 2 * NAVE_HALF + 0.9, 0.14))

    # ---- entrance porch (land side, +Y) --------------------------------
    porch_y = NAVE_HALF + 2.4
    arch.box("walnut", (0, porch_y, 3.42), (7.4, 5.0, 0.14))
    detail.box("bronze", (0, porch_y - 2.45, 3.36), (7.5, 0.12, 0.22))
    for x in (-3.45, 3.45):
        detail.box("bronze", (x, porch_y - 2.3, FLOOR_Z + 1.1), (0.12, 0.12, 2.3))
    # soffit warm light strip
    detail.box("lamp_soft", (0, porch_y, 3.33), (6.6, 3.6, 0.02))
    # entrance doors: brass framed
    for x in (-1.0, 1.0):
        detail.box("brass", (x * 1.05, NAVE_HALF - 0.06, FLOOR_Z + 1.2),
                   (0.055, 0.09, 2.4))
    detail.box("brass", (0, NAVE_HALF - 0.06, FLOOR_Z + 2.4), (2.1, 0.09, 0.055))
    for x in (-0.16, 0.16):
        detail.prism("brass", ((x, NAVE_HALF - 0.14, FLOOR_Z + 1.15), 0.03),
                     ((x, NAVE_HALF - 0.14, FLOOR_Z + 1.75), 0.03), segments=12)

    # ---- interior: pews ------------------------------------------------
    row_y = [6.2 - i * 1.03 for i in range(9)]
    for y in row_y:
        for side in (-1, 1):
            xc = side * 3.6
            # seat frame, slightly raked back
            interior.box("walnut", (xc, y, FLOOR_Z + 0.46), (3.5, 0.44, 0.055))
            interior.box("cushion", (xc, y - 0.03, FLOOR_Z + 0.495), (3.10, 0.30, 0.032))
            # backrest: a panelled back with two shadow grooves
            interior.box("walnut", (xc, y + 0.245, FLOOR_Z + 0.72), (3.5, 0.045, 0.46))
            for k in (0.63, 0.83):
                interior.box("walnut", (xc, y + 0.218, FLOOR_Z + k), (3.5, 0.010, 0.018))
            for lx in (-1.66, 1.66):
                interior.box("walnut", (xc + lx, y + 0.12, FLOOR_Z + 0.66),
                             (0.05, 0.05, 0.36))
            # top rail
            interior.box("walnut", (xc, y + 0.245, FLOOR_Z + 0.955), (3.56, 0.07, 0.035))
            for lx in (-1.66, 1.66):
                interior.box("bronze", (xc + lx, y, FLOOR_Z + 0.23), (0.05, 0.38, 0.46))
            interior.box("walnut", (xc, y - 0.33, FLOOR_Z + 0.13), (3.1, 0.12, 0.08))

    # ---- interior: altar ----------------------------------------------
    interior.box("travertine", (0, -7.3, FLOOR_Z + 0.09), (4.0, 1.6, 0.18))
    interior.box("travertine", (0, -7.3, FLOOR_Z + 0.28), (3.3, 1.2, 0.18))
    interior.box("walnut", (0, -7.3, FLOOR_Z + 0.88), (3.0, 0.9, 0.12))
    for lx in (-1.3, 1.3):
        for ly in (-0.32, 0.32):
            interior.box("bronze", (lx, -7.3 + ly, FLOOR_Z + 0.55), (0.09, 0.09, 0.56))
    interior.box("linen", (0, -7.3, FLOOR_Z + 0.95), (1.1, 0.55, 0.02))
    # altar cross and candlesticks
    interior.box("brass", (0, -7.3, FLOOR_Z + 1.35), (0.035, 0.035, 0.62))
    interior.box("brass", (0, -7.3, FLOOR_Z + 1.48), (0.30, 0.035, 0.035))
    for lx in (-0.95, 0.95):
        interior.prism("brass", ((lx, -7.35, FLOOR_Z + 0.94), 0.075),
                       ((lx, -7.35, FLOOR_Z + 0.99), 0.045), segments=14)
        interior.prism("brass", ((lx, -7.35, FLOOR_Z + 0.99), 0.022),
                       ((lx, -7.35, FLOOR_Z + 1.30), 0.014), segments=10)
        interior.prism("candle", ((lx, -7.35, FLOOR_Z + 1.30), 0.028),
                       ((lx, -7.35, FLOOR_Z + 1.62), 0.026), segments=10)

    # altar florals on bronze pedestals
    for lx in (-1.85, 1.85):
        interior.prism("bronze", ((lx, -7.62, FLOOR_Z), 0.18),
                       ((lx, -7.62, FLOOR_Z + 0.95), 0.11), segments=18)
        interior.box("travertine", (lx, -7.62, FLOOR_Z + 0.99), (0.42, 0.42, 0.10))

    # bronze cross suspended in the lake gable
    interior.box("brass", (0, -8.72, 4.30), (0.075, 0.06, 1.45))
    interior.box("brass", (0, -8.72, 4.62), (0.75, 0.06, 0.075))

    # aisle candles in glass hurricanes
    for i in range(14):
        y = 7.4 - i * 0.95
        for side in (-1, 1):
            x = side * 1.9
            interior.prism("crystal", ((x, y, FLOOR_Z), 0.075),
                           ((x, y, FLOOR_Z + 0.30), 0.078), segments=14)
            interior.box("brass", (x, y, FLOOR_Z + 0.31), (0.17, 0.17, 0.012))
            interior.prism("candle", ((x, y, FLOOR_Z + 0.02), 0.035),
                           ((x, y, FLOOR_Z + 0.20), 0.033), segments=10)

    # ---- chandelier: a brass double ring of crystal prisms ------------
    ch_z = 4.72
    ch_y = 1.5
    # suspension
    interior.prism("brass", ((0, ch_y, ch_z), 0.035),
                   ((0, ch_y, RIDGE - 0.18), 0.022), segments=10)
    for a in (0.0, TAU / 3, 2 * TAU / 3):
        x = math.cos(a) * 0.78
        y = ch_y + math.sin(a) * 0.78
        interior.prism("brass", ((x, y, ch_z + 0.42), 0.012),
                       ((0.0, ch_y, RIDGE - 0.25), 0.012), segments=6)
    # canopy at the ridge
    interior.prism("brass", ((0, ch_y, RIDGE - 0.36), 0.13),
                   ((0, ch_y, RIDGE - 0.18), 0.07), segments=18)

    def ring_band(radius, z, height, width):
        seg = 56
        for i in range(seg):
            a0 = TAU * i / seg
            a1 = TAU * (i + 1) / seg
            for rr_off, zz_off in ((-width / 2, 0.0), (width / 2, 0.0)):
                pass
            p0 = (math.cos(a0) * radius, ch_y + math.sin(a0) * radius)
            p1 = (math.cos(a1) * radius, ch_y + math.sin(a1) * radius)
            for rr in (radius - width / 2, radius + width / 2):
                q0 = (math.cos(a0) * rr, ch_y + math.sin(a0) * rr)
                q1 = (math.cos(a1) * rr, ch_y + math.sin(a1) * rr)
                interior.face("brass", [
                    (q0[0], q0[1], z - height / 2), (q1[0], q1[1], z - height / 2),
                    (q1[0], q1[1], z + height / 2), (q0[0], q0[1], z + height / 2)],
                    [(0, 1, 2, 3)])
            # outer skin so the band has a lit edge
            interior.face("brass", [
                (p0[0] * (radius + width / 2) / radius,
                 ch_y + (p0[1] - ch_y) * (radius + width / 2) / radius, z + height / 2),
                (p1[0] * (radius + width / 2) / radius,
                 ch_y + (p1[1] - ch_y) * (radius + width / 2) / radius, z + height / 2),
                (p1[0] * (radius + width / 2) / radius,
                 ch_y + (p1[1] - ch_y) * (radius + width / 2) / radius, z - height / 2),
                (p0[0] * (radius + width / 2) / radius,
                 ch_y + (p0[1] - ch_y) * (radius + width / 2) / radius, z - height / 2)],
                [(0, 1, 2, 3)])

    ring_band(0.98, ch_z, 0.10, 0.065)
    ring_band(0.58, ch_z + 0.28, 0.075, 0.055)

    # crystal prisms, hanging in two tiers
    for tier, (radius, count, drop, thick) in enumerate(
            ((0.98, 26, 0.44, 0.042), (0.98, 26, 0.26, 0.030), (0.58, 16, 0.32, 0.038))):
        for i in range(count):
            a = TAU * i / count + (TAU / count) * 0.5 * tier
            x = math.cos(a) * radius
            y = ch_y + math.sin(a) * radius
            ztop = ch_z + (0.30 if radius < 1.0 else 0.0)
            interior.prism("crystal", ((x, y, ztop - 0.02), thick),
                           ((x, y, ztop - drop), 0.004), segments=6)
    # warm candles sitting on the ring
    for i in range(12):
        a = TAU * i / 12
        x = math.cos(a) * 0.98
        y = ch_y + math.sin(a) * 0.98
        interior.prism("brass", ((x, y, ch_z + 0.06), 0.045),
                       ((x, y, ch_z + 0.10), 0.045), segments=10)
        interior.prism("candle", ((x, y, ch_z + 0.10), 0.030),
                       ((x, y, ch_z + 0.26), 0.028), segments=8)

    # ---- sconces on the long walls ------------------------------------
    for x, sign in ((-EW + 0.14, 1), (EW - 0.14, -1)):
        for i in range(4):
            y = -5.4 + i * 3.6
            interior.box("brass", (x, y, 3.05), (0.10, 0.10, 0.34))
            interior.box("lamp", (x + 0.06 * sign, y, 3.12), (0.02, 0.06, 0.28))

    pav = arch.emit(coll, M, bevel=0.008, bevel_segments=2)
    det = detail.emit(coll, M, bevel=0.004, bevel_segments=1)
    furn = interior.emit(coll, M, bevel=0.004, bevel_segments=1)

    # floral arrangements are organic: build as separate meshes
    florals = []
    for i, (lx, ly) in enumerate(((-1.85, -7.62), (1.85, -7.62), (0, -7.15))):
        f = flower_cluster(f"AltarFlorals{i}", coll, M["petal"], M["floral_green"],
                           clusters=14, radius=0.34, seed=30 + i)
        f.location = (lx, ly, FLOOR_Z + 1.34)
        f.scale = (1.0, 1.0, 1.35)
        florals.append(f)

    # entrance planters with small trees
    for lx in (-4.6, 4.6):
        arch.box("travertine", (lx, 11.2, FLOOR_Z + 0.30), (1.15, 1.15, 0.60))
        shrub(f"PlanterShrub{lx}", coll, M["leaf"], radius=0.55, height=0.5,
              seed=int(lx * 7) + 100).location = (lx, 11.2, FLOOR_Z + 0.62)

    return pav + det + furn + florals


def build_landscape(M, coll):
    """Terrain, lake, shore, planting and distant ridges."""
    objects = []

    land = build_terrain("Terrain", coll, M["meadow"])
    objects.append(land)

    # lake
    mesh = bpy.data.meshes.new("Lake")
    mesh.from_pydata([(-400, -400, 0.0), (400, -400, 0.0), (400, 320, 0.0),
                      (-400, 320, 0.0)], [], [(0, 1, 2, 3)])
    mesh.update()
    lake = bpy.data.objects.new("Lake", mesh)
    coll.objects.link(lake)
    mesh.materials.append(M["water"])
    lake.visible_shadow = False
    objects.append(lake)

    # shore rocks around the promontory
    shores = []
    for i in range(34):
        a = -math.pi * 0.42 + i * (math.pi * 0.84) / 33
        r = 16.2 + random.uniform(-0.8, 1.4)
        x = math.cos(a) * r
        y = 1.0 + math.sin(a) * r * 0.92
        shores.append(rock(f"ShoreRock{i}", coll, M["rock"],
                           (x, y, random.uniform(-0.25, 0.15)),
                           scale=(random.uniform(0.8, 1.9), random.uniform(0.7, 1.5),
                                  random.uniform(0.3, 0.75)), seed=i))
    # rock shelf and shingle at the water line, in front of the terrace
    for i in range(22):
        x = random.uniform(-19.0, 19.0)
        y = random.uniform(-19.0, -12.4)
        shores.append(rock(f"ShelfRock{i}", coll, M["rock"],
                           (x, y, random.uniform(-0.3, 0.05)),
                           scale=(random.uniform(0.4, 1.1), random.uniform(0.4, 1.0),
                                  random.uniform(0.15, 0.4)), seed=500 + i))
    objects += shores

    # reeds and grasses at the water's edge
    reed_meshes = [reed_clump(f"Reed{i}", coll, M["reed"], blades=22,
                              height=1.15, seed=i) for i in range(3)]
    grass_meshes = [grass_clump(f"Grass{i}", coll, M["grass"], blades=16,
                                height=0.46, seed=i) for i in range(3)]
    for obj in reed_meshes + grass_meshes:
        obj.hide_render = True
        obj.hide_viewport = True

    def scatter(mesh_objs, count, ring_r, jitter, name, z=0.0, scale=(0.7, 1.4)):
        for i in range(count):
            a = random.uniform(0, TAU)
            r = ring_r + random.uniform(-jitter, jitter)
            x = math.cos(a) * r
            y = 1.0 + math.sin(a) * r
            if y > 12.5:
                continue
            src = mesh_objs[i % len(mesh_objs)]
            inst = src.copy()
            inst.name = f"{name}{i}"
            inst.hide_render = False
            inst.hide_viewport = False
            coll.objects.link(inst)
            inst.location = (x, y, z + random.uniform(-0.15, 0.06))
            inst.rotation_euler = (0, 0, random.uniform(0, TAU))
            s = random.uniform(*scale)
            inst.scale = (s, s, s * random.uniform(0.9, 1.25))
            objects.append(inst)

    scatter(reed_meshes, 260, 13.6, 1.6, "Reed")
    scatter(grass_meshes, 200, 14.6, 2.6, "Grass")

    # meadow tufts across the lawn, so the ground is not a bare plane
    for i in range(160):
        x = random.uniform(-26.0, 26.0)
        y = random.uniform(-7.0, 26.0)
        if abs(x) < 11.5 and -9.5 < y < 11.5:
            continue
        src = grass_meshes[i % len(grass_meshes)]
        inst = src.copy()
        inst.name = f"Meadow{i}"
        inst.hide_render = False
        inst.hide_viewport = False
        coll.objects.link(inst)
        inst.location = (x, y, 0.92 + random.uniform(-0.1, 0.12))
        inst.rotation_euler = (0, 0, random.uniform(0, TAU))
        s = random.uniform(1.0, 2.2)
        inst.scale = (s, s, s)
        objects.append(inst)

    # conifers on the wooded slope behind the estate
    conifer_meshes = []
    for i in range(3):
        c = conifer(f"FirTemplate{i}", coll, M["bark"], M["needle"],
                    height=9.0, seed=40 + i, spread=1.0, leaf_density=1.0)
        c.hide_render = True
        c.hide_viewport = True
        conifer_meshes.append(c)

    deciduous = []
    for i in range(2):
        d = broadleaf(f"OakTemplate{i}", coll, M["bark2"], M["leaf"],
                      height=8.0, seed=60 + i, leaf_density=1.0)
        d.hide_render = True
        d.hide_viewport = True
        deciduous.append(d)

    tree_slots = []
    # woodland behind the pavilion
    for i in range(70):
        tree_slots.append((random.uniform(-78.0, 78.0), random.uniform(14.0, 76.0)))
    # flanking stands on the lake edges, left and right
    for i in range(26):
        side = -1 if i % 2 else 1
        tree_slots.append((side * random.uniform(22.0, 58.0),
                           random.uniform(-16.0, 26.0)))
    trees = 0
    for i, (x, y) in enumerate(tree_slots):
        src = conifer_meshes[i % 3]
        inst = src.copy()
        inst.name = f"Fir{i}"
        inst.hide_render = False
        inst.hide_viewport = False
        coll.objects.link(inst)
        inst.location = (x, y, 0.9 + random.uniform(-0.4, 0.6))
        inst.rotation_euler = (0, 0, random.uniform(0, TAU))
        s = random.uniform(0.85, 1.5)
        inst.scale = (s, s, s * random.uniform(0.9, 1.2))
        objects.append(inst)
        trees += 1

    # a pair of mature deciduous trees framing the terrace
    for i, (x, y, s) in enumerate(((-15.4, 6.5, 1.35), (16.2, 5.2, 1.25),
                                   (-17.8, -5.0, 1.15), (18.4, -4.0, 1.2))):
        inst = deciduous[i % 2].copy()
        inst.name = f"TerraceTree{i}"
        inst.hide_render = False
        inst.hide_viewport = False
        coll.objects.link(inst)
        inst.location = (x, y, 0.85)
        inst.rotation_euler = (0, 0, random.uniform(0, TAU))
        inst.scale = (s, s, s)
        objects.append(inst)

    # shrub drift along the terrace edge and in beds
    shrub_mesh = shrub("ShrubTemplate", coll, M["hedge"], radius=0.85, height=0.62,
                       seed=71)
    shrub_mesh.hide_render = True
    shrub_mesh.hide_viewport = True
    for i in range(30):
        ang = random.uniform(0, TAU)
        r = 13.0 + random.uniform(-0.5, 1.2)
        x = math.cos(ang) * r
        y = 1.0 + math.sin(ang) * r
        if y > 12.0:
            continue
        inst = shrub_mesh.copy()
        inst.name = f"Hedge{i}"
        inst.hide_render = False
        inst.hide_viewport = False
        coll.objects.link(inst)
        inst.location = (x, y, 0.95)
        inst.rotation_euler = (0, 0, random.uniform(0, TAU))
        s = random.uniform(0.75, 1.25)
        inst.scale = (s, s, s * 0.9)
        objects.append(inst)

    # flower beds near the approach
    bed = 0
    for i in range(16):
        ang = random.uniform(-0.55, 0.55)
        x = math.sin(ang) * random.uniform(4.2, 7.5)
        y = 12.5 + random.uniform(0, 8.0)
        f = flower_cluster(f"Hydrangea{bed}", coll, M["petal"], M["floral_green"],
                           clusters=6, radius=0.24, seed=200 + i)
        f.location = (x, y, 1.05)
        f.scale = (1.0, 1.0, 1.1)
        objects.append(f)
        bed += 1

    # path from the drive to the entrance
    path = Geo("Path")
    for i in range(15):
        y = 13.5 + i * 1.24
        for x in (-1.9, -0.64, 0.64, 1.9):
            path.box("paver", (x, y, 1.0 + 0.02), (1.2, 1.18, 0.10))
    objects += path.emit(coll, M, bevel=0.01, bevel_segments=1)

    # bollards along the path
    boll = Geo("Bollards")
    for i in range(6):
        y = 14.0 + i * 2.4
        for x in (-3.1, 3.1):
            boll.prism("bronze", ((x, y, 1.0), 0.075), ((x, y, 1.72), 0.065), segments=14)
            boll.box("lamp", (x, y, 1.74), (0.10, 0.10, 0.02))
    objects += boll.emit(coll, M, bevel=0.006, bevel_segments=1)

    # distant ridge line across the lake, softened by haze
    ridge = Geo("Ridges")
    for i in range(11):
        x = -240 + i * 46 + random.uniform(-14, 14)
        y = -235 + random.uniform(-30, 25)
        h = random.uniform(12, 26)
        w = random.uniform(60, 105)
        pts = [(-w, 0.0), (-w * 0.45, h * 0.62), (0.0, h), (w * 0.42, h * 0.55), (w, 0.0)]
        verts = [(x + px, y, -1.0) for px, _ in pts]
        verts += [(x + px, y, pz - 1.0) for px, pz in pts]
        faces = [(0, 1, 2, 3, 4)]
        ridge.face("ridge", verts, [(0, 4, 3, 2, 1)])
    objects += ridge.emit(coll, M, bevel=0.0)

    return objects


def build_lights(M, coll, scene):
    lights = {}

    # warm sun, low and slightly behind the pavilion's lake elevation
    sun_data = bpy.data.lights.new("Sun.Dusk", "SUN")
    sun_data.energy = 6.4
    sun_data.color = (1.0, 0.48, 0.20)
    sun_data.angle = math.radians(1.0)
    sun = bpy.data.objects.new("Sun.Dusk", sun_data)
    coll.objects.link(sun)
    sun.location = (-12, 66, 7.5)
    look_at(sun, (0, 0, 3.2))
    lights["sun"] = sun

    # interior practicals
    interiors = []
    for name, loc, tgt, size, energy, colour in (
        ("InteriorKey", (0, 2.0, 5.9), (0, -1.4, 1.4), 3.8, 235, (1.0, 0.70, 0.42)),
        ("InteriorAltar", (0, -4.6, 4.6), (0, -7.6, 1.3), 3.0, 210, (1.0, 0.64, 0.34)),
        ("InteriorNave", (0, 7.4, 4.1), (0, 2.0, 1.3), 3.2, 150, (1.0, 0.68, 0.40)),
    ):
        data = bpy.data.lights.new(name, "AREA")
        data.shape = "DISK"
        data.size = size
        data.energy = energy
        data.color = colour
        obj = bpy.data.objects.new(name, data)
        coll.objects.link(obj)
        obj.location = loc
        look_at(obj, tgt)
        interiors.append(obj)
        lights[name] = obj

    # warm chandelier core
    ch = bpy.data.lights.new("ChandelierGlow", "POINT")
    ch.energy = 260
    ch.color = (1.0, 0.66, 0.34)
    ch.shadow_soft_size = 0.6
    chob = bpy.data.objects.new("ChandelierGlow", ch)
    coll.objects.link(chob)
    chob.location = (0, 2.2, 6.1)
    interiors.append(chob)
    lights["chandelier"] = chob

    # exterior architectural uplights washing the glass
    uplights = []
    for i, (x, y) in enumerate(((-4.6, -9.6), (-1.6, -9.6), (1.6, -9.6), (4.6, -9.6))):
        data = bpy.data.lights.new(f"Uplight{i}", "SPOT")
        data.energy = 260
        data.spot_size = math.radians(48)
        data.spot_blend = 0.6
        data.shadow_soft_size = 0.16
        data.color = (1.0, 0.66, 0.36)
        obj = bpy.data.objects.new(f"Uplight{i}", data)
        coll.objects.link(obj)
        obj.location = (x, y, 1.06)
        look_at(obj, (x * 0.6, -8.8, 6.2))
        uplights.append(obj)

    for i, (x, y) in enumerate(((-2.4, 11.4), (2.4, 11.4))):
        data = bpy.data.lights.new(f"EntryUplight{i}", "SPOT")
        data.energy = 120
        data.spot_size = math.radians(55)
        data.spot_blend = 0.65
        data.color = (1.0, 0.70, 0.42)
        obj = bpy.data.objects.new(f"EntryUplight{i}", data)
        coll.objects.link(obj)
        obj.location = (x, y, 1.08)
        look_at(obj, (x * 0.5, 10.4, 3.4))
        uplights.append(obj)

    # path bollards
    for i in range(6):
        y = 14.0 + i * 2.4
        for x in (-3.1, 3.1):
            data = bpy.data.lights.new("Bollard", "POINT")
            data.energy = 12
            data.color = (1.0, 0.70, 0.40)
            data.shadow_soft_size = 0.06
            obj = bpy.data.objects.new("Bollard", data)
            coll.objects.link(obj)
            obj.location = (x, y, 1.79)
            uplights.append(obj)

    # cool sky fill from the lake so the facade shadows stay readable
    fill = bpy.data.lights.new("LakeFill", "AREA")
    fill.shape = "DISK"
    fill.size = 26
    fill.energy = 220
    fill.color = (0.42, 0.52, 0.78)
    fob = bpy.data.objects.new("LakeFill", fill)
    coll.objects.link(fob)
    fob.location = (2, -34, 12)
    look_at(fob, (0, -2, 4))

    # cycles renders lamps into the camera and into mirrors by default; the film
    # and the glass should only receive their illumination
    for obj in (sun, fob, chob, *interiors, *uplights):
        obj.visible_camera = False
        obj.visible_glossy = False
        obj.visible_transmission = False

    lights["interiors"] = interiors
    lights["uplights"] = uplights
    lights["lakefill"] = fob
    return lights


def build_mist(M, coll):
    """A shallow, distant mist layer: atmospheric depth, never a grey veil."""
    mat = bpy.data.materials.new("LakeMist")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    vol = nt.nodes.new("ShaderNodeVolumePrincipled")
    vol.inputs["Color"].default_value = (0.55, 0.62, 0.74, 1)
    vol.inputs["Density"].default_value = 0.00022
    vol.inputs["Anisotropy"].default_value = 0.62
    nt.links.new(vol.outputs["Volume"], out.inputs["Volume"])

    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -78, 1.1))
    obj = bpy.context.object
    obj.name = "MistBank"
    obj.scale = (180, 92, 2.2)
    # move into the target collection
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    obj.data.materials.append(mat)
    obj.visible_shadow = False
    return obj


def build_world(scene, rotation_deg):
    world = bpy.data.worlds.new("DuskSkyHDRI")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    out.location = (600, 0)
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.location = (400, 0)
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    env.location = (0, 0)
    env.image = bpy.data.images.load(HDRI, check_existing=True)
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.location = (-220, 0)
    mapping.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(rotation_deg))
    tex = nt.nodes.new("ShaderNodeTexCoord")
    tex.location = (-420, 0)
    nt.links.new(tex.outputs["Generated"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], env.inputs["Vector"])
    # a cool, low-key dusk grade on the sky plate
    grade = nt.nodes.new("ShaderNodeMixRGB")
    grade.location = (220, -140)
    grade.blend_type = "MULTIPLY"
    grade.inputs["Fac"].default_value = 0.55
    grade.inputs["Color2"].default_value = (0.62, 0.72, 1.0, 1)
    nt.links.new(env.outputs["Color"], grade.inputs["Color1"])
    nt.links.new(grade.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 0.52
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    return world


def build_compositor(scene, suffix=""):
    try:
        group = bpy.data.node_groups.new(f"VistaglassCompositor{suffix}",
                                         "CompositorNodeTree")
        group.interface.new_socket(name="Image", in_out="OUTPUT",
                                   socket_type="NodeSocketColor")
        scene.compositing_node_group = group
        rl = group.nodes.new("CompositorNodeRLayers")
        rl.scene = scene
        glare = group.nodes.new("CompositorNodeGlare")
        try:
            glare.inputs["Type"].default_value = "Fog Glow"
        except Exception:
            pass
        try:
            glare.inputs["Quality"].default_value = "High"
        except Exception:
            pass
        glare.inputs["Threshold"].default_value = 1.9
        glare.inputs["Size"].default_value = 0.32
        glare.inputs["Strength"].default_value = 0.22
        out = group.nodes.new("NodeGroupOutput")
        group.links.new(rl.outputs["Image"], glare.inputs["Image"])
        group.links.new(glare.outputs["Image"], out.inputs[0])
        print("COMPOSITOR_OK")
    except Exception as exc:  # pragma: no cover - defensive
        print("COMPOSITOR_SKIPPED", repr(exc))


# ---------------------------------------------------------------- maquette
def build_maquette_scene(M, pavilion_objects, scene):
    """A dark studio with a 1:52 architectural model of the pavilion."""
    coll = bpy.data.collections.new("Maquette")
    scene.collection.children.link(coll)

    scale = 0.05
    base_z = 1.02

    plinth = Geo("MaquetteBase")
    plinth.prism("studio_plinth", ((0, 0, 0.0), 0.68), ((0, 0, 0.05), 0.66), segments=64)
    plinth.box("studio_plinth", (0, 0, 0.52), (0.64, 0.64, 0.94))
    plinth.prism("studio_plinth", ((0, 0, 0.99), 0.64), ((0, 0, 1.02), 0.61), segments=64)
    # brass label plate
    plinth.box("brass", (0, -0.322, 0.78), (0.20, 0.006, 0.045))
    plinth.emit(coll, M, bevel=0.004, bevel_segments=2)

    # scale copies of the architecture
    for obj in pavilion_objects:
        if obj.type != "MESH":
            continue
        dup = obj.copy()
        dup.data = obj.data
        coll.objects.link(dup)
        dup.location = (obj.location.x * scale, obj.location.y * scale,
                        base_z + (obj.location.z - TERRACE_Z) * scale)
        dup.scale = (scale, scale, scale)
        # merge the transform into the geometry so bevels scale correctly
    # ground plate of the model
    plate = Geo("MaquettePlate")
    plate.box("studio_plinth", (0, 0.02, base_z - 0.012),
              (24.4 * scale, 22.4 * scale, 0.024))
    plate.emit(coll, M, bevel=0.006, bevel_segments=2)

    # miniature planting to set the model in landscape
    for i, (x, y) in enumerate(((-0.055, 0.05), (0.05, 0.12),
                                (-0.045, 0.42), (0.055, 0.45))):
        c = conifer(f"ModelFir{i}", coll, M["bark"], M["needle"], height=0.20,
                    seed=300 + i, spread=0.8, leaf_density=0.55)
        c.location = (x, base_z * 0 + 0.0 + y * 0.05 + 0.0, base_z)
        c.location = (x, y, base_z)
        c.scale = (0.9, 0.9, 0.9)
    for i, (x, y) in enumerate(((-0.03, -0.16), (0.03, -0.18))):
        d = broadleaf(f"ModelOak{i}", coll, M["bark2"], M["leaf"], height=0.16,
                      seed=310 + i, leaf_density=0.5)
        d.location = (x, y, base_z)
        d.scale = (0.9, 0.9, 0.9)

    # a still water disc for the model lake
    wm = bpy.data.meshes.new("ModelLake")
    r = 0.62
    verts = [(math.cos(TAU * i / 64) * r, math.sin(TAU * i / 64) * r - 0.18, base_z + 0.002)
             for i in range(64)]
    wm.from_pydata(verts, [], [tuple(range(64))])
    wm.update()
    wl = bpy.data.objects.new("ModelLake", wm)
    coll.objects.link(wl)
    wm.materials.append(M["water"])

    # studio floor and a soft cyclorama behind the plinth
    shell = Geo("StudioShell")
    shell.box("studio_floor", (0, 0, -0.02), (40, 40, 0.04))
    shell.box("studio_backdrop", (0, 3.4, 1.6), (14, 0.05, 3.2))
    shell.emit(coll, M)

    # a broad, dim overhead wash gives the plinth a pool of light
    pool = bpy.data.lights.new("StudioPool", "AREA")
    pool.shape = "DISK"
    pool.size = 5.0
    pool.energy = 420
    pool.color = (0.72, 0.74, 0.80)
    pob = bpy.data.objects.new("StudioPool", pool)
    coll.objects.link(pob)
    pob.location = (0.0, 0.6, 4.2)
    look_at(pob, (0, 0.2, 1.0))
    for ob in (pob,):
        ob.visible_camera = False
        ob.visible_glossy = False

    # tiny warm practicals inside the model, so the miniature reads as lit
    for i, (x, y, z) in enumerate(((0.0, 0.10, 0.30), (0.0, -0.28, 0.24))):
        data = bpy.data.lights.new(f"ModelGlow{i}", "POINT")
        data.energy = 4.0
        data.color = (1.0, 0.66, 0.34)
        data.shadow_soft_size = 0.02
        ob = bpy.data.objects.new(f"ModelGlow{i}", data)
        coll.objects.link(ob)
        ob.location = (x, y, base_z + z)

    # lighting: one elegant pool of light plus a cool rim
    key = bpy.data.lights.new("MaquetteKey", "SPOT")
    key.energy = 1900
    key.spot_size = math.radians(58)
    key.spot_blend = 0.75
    key.shadow_soft_size = 0.14
    key.color = (1.0, 0.90, 0.78)
    kob = bpy.data.objects.new("MaquetteKey", key)
    coll.objects.link(kob)
    kob.location = (-1.15, -1.55, 3.4)
    look_at(kob, (0, 0.05, 1.35))
    kob.visible_camera = False
    kob.visible_glossy = False
    # the model emerges from darkness: the key light is animated in main()

    rim = bpy.data.lights.new("MaquetteRim", "AREA")
    rim.shape = "DISK"
    rim.size = 2.2
    rim.energy = 150
    rim.color = (0.45, 0.60, 0.95)
    rob = bpy.data.objects.new("MaquetteRim", rim)
    coll.objects.link(rob)
    rob.location = (1.8, 1.9, 2.2)
    look_at(rob, (0, 0, 1.4))
    rob.visible_camera = False
    rob.visible_glossy = False

    fill = bpy.data.lights.new("MaquetteFill", "AREA")
    fill.shape = "DISK"
    fill.size = 3.0
    fill.energy = 90
    fill.color = (0.55, 0.50, 0.48)
    fob = bpy.data.objects.new("MaquetteFill", fill)
    coll.objects.link(fob)
    fob.location = (0.4, -2.8, 2.0)
    look_at(fob, (0, 0, 1.4))
    fob.visible_camera = False
    fob.visible_glossy = False

    # world: near black
    world = bpy.data.worlds.new("StudioDark")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Color"].default_value = (0.006, 0.007, 0.009, 1)
    bg.inputs["Strength"].default_value = 1.0
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # camera: slow push from darkness into the model
    cam_data = bpy.data.cameras.new("ModelCam")
    cam_data.lens = 50
    cam_data.dof.use_dof = True
    cam_data.dof.aperture_fstop = 6.3
    cam = bpy.data.objects.new("ModelCam", cam_data)
    coll.objects.link(cam)
    cam.rotation_mode = "QUATERNION"
    scene.camera = cam

    keys = [
        (1, (-2.05, -3.15, 2.52), (-0.09, 0.02, 1.24)),
        (24, (-1.55, -2.36, 2.10), (-0.09, 0.02, 1.24)),
        (48, (-1.18, -1.78, 1.82), (-0.08, 0.02, 1.23)),
        (72, (-0.98, -1.48, 1.68), (-0.08, 0.02, 1.22)),
    ]
    L.key_camera(cam, keys)
    cam_data.dof.focus_distance = 1.45

    # studio backdrop plane behind the plinth (soft gradient in world instead)
    return coll, {"key": kob, "rim": rob, "fill": fob, "cam": cam}


# ---------------------------------------------------------------- main
def configure_scene(scene, name):
    scene.name = name
    scene.render.engine = "CYCLES"
    scene.cycles.device = "GPU"
    scene.cycles.samples = 32
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 10
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 6
    scene.cycles.transmission_bounces = 14
    scene.cycles.transparent_max_bounces = 24
    scene.cycles.volume_bounces = 2
    scene.cycles.caustics_reflective = False
    scene.cycles.caustics_refractive = False
    scene.cycles.blur_glossy = 0.6
    scene.cycles.sample_clamp_direct = 0.0
    scene.cycles.sample_clamp_indirect = 8.0
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 288
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.15


def boot():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    configure_scene(scene, "Estate")

    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for d in prefs.devices:
        d.use = d.type == "OPTIX"

    M = build_materials()
    M["ridge"] = principled("DistantRidge", (0.045, 0.062, 0.078), roughness=1.0)

    estate = bpy.data.collections.new("Estate")
    scene.collection.children.link(estate)

    pavilion = build_pavilion(M, estate)
    landscape = build_landscape(M, estate)
    lights = build_lights(M, estate, scene)
    build_mist(M, estate)
    build_world(scene, rotation_deg=280.0)
    build_compositor(scene)

    # camera A: lake approach, three-quarter, warm interior beyond glass
    camA_data = bpy.data.cameras.new("CamA")
    camA_data.lens = 42
    camA_data.dof.use_dof = True
    camA_data.dof.aperture_fstop = 7.0
    camA = bpy.data.objects.new("CamA", camA_data)
    estate.objects.link(camA)
    camA.rotation_mode = "QUATERNION"
    camA_data.dof.focus_distance = 26.0

    # camera B: lakeside establishing, crane up and back
    camB_data = bpy.data.cameras.new("CamB")
    camB_data.lens = 32
    camB_data.dof.use_dof = True
    camB_data.dof.aperture_fstop = 8.0
    camB = bpy.data.objects.new("CamB", camB_data)
    estate.objects.link(camB)
    camB.rotation_mode = "QUATERNION"
    camB_data.dof.focus_distance = 40.0

    # camera C: interior nave toward the altar and the lake
    camC_data = bpy.data.cameras.new("CamC")
    camC_data.lens = 22
    camC_data.dof.use_dof = True
    camC_data.dof.aperture_fstop = 3.5
    camC = bpy.data.objects.new("CamC", camC_data)
    estate.objects.link(camC)
    camC.rotation_mode = "QUATERNION"
    camC_data.dof.focus_distance = 12.0

    scene.camera = camA

    # marker-driven camera cuts give each beat its own composition
    for frame, cam in ((73, camA), (145, camB), (217, camC)):
        m = scene.timeline_markers.new(cam.name, frame=frame)
        m.camera = cam

    # ---- choreography ------------------------------------------------
    L.key_camera(camA, [
        (73, (-42.0, -58.0, 9.4), (0.0, -3.0, 4.8)),
        (100, (-32.0, -44.0, 7.2), (0.0, -2.5, 4.5)),
        (128, (-24.0, -33.0, 5.4), (0.0, -2.0, 4.2)),
        (144, (-19.0, -26.0, 4.4), (0.0, -1.5, 4.0)),
    ])
    L.key_camera(camB, [
        (145, (-17.0, -27.0, 4.0), (0.0, -1.0, 3.8)),
        (176, (-25.0, -38.0, 7.6), (0.0, 0.0, 3.4)),
        (204, (-30.0, -46.0, 12.6), (0.0, 1.0, 3.0)),
        (216, (-28.0, -47.0, 14.2), (0.0, 1.0, 3.0)),
    ])
    L.key_camera(camC, [
        (217, (0.0, 8.55, 2.58), (0.0, -6.8, 3.42)),
        (250, (0.0, 5.0, 2.40), (0.0, -7.0, 3.22)),
        (288, (0.0, 1.6, 2.26), (0.0, -7.2, 3.05)),
    ])

    # ---- light animation: estate warms as the camera advances --------
    def key_energy(obj, base, frames_values):
        for f, mult in frames_values:
            obj.data.energy = base * mult
            obj.data.keyframe_insert("energy", frame=f)

    key_energy(lights["sun"], 6.4, [(73, 0.22), (110, 0.62), (150, 1.0), (288, 1.0)])
    for name, mult in (("InteriorKey", 1.0), ("InteriorAltar", 1.0), ("InteriorNave", 1.0)):
        obj = lights[name]
        base = obj.data.energy
        key_energy(obj, base, [(73, 0.35), (118, 0.60), (165, 1.0), (215, 1.05), (288, 1.1)])
    key_energy(lights["chandelier"], 260, [(73, 0.2), (140, 0.7), (200, 1.0), (288, 1.05)])
    for obj in lights["uplights"]:
        base = obj.data.energy
        key_energy(obj, base, [(73, 0.0), (120, 0.35), (170, 1.0), (288, 1.0)])
    key_energy(lights["lakefill"], 220, [(73, 0.5), (160, 1.0), (288, 1.0)])

    # ---- maquette scene ----------------------------------------------
    model_scene = bpy.data.scenes.new("Maquette")
    configure_scene(model_scene, "Maquette")
    configure_scene(scene, "Estate")
    scene.timeline_markers.clear()
    for frame, cam in ((73, camA), (145, camB), (217, camC)):
        m = scene.timeline_markers.new(cam.name, frame=frame)
        m.camera = cam
    scene.camera = camA

    pavilion_arch_only = [o for o in pavilion if o.type == "MESH"]
    coll_m, mq = build_maquette_scene(M, pavilion_arch_only, model_scene)
    build_compositor(model_scene)
    model_scene.frame_start = 1
    model_scene.frame_end = 72

    # maquette light builds out of darkness
    for f, e in ((1, 0.0), (16, 90), (34, 760), (52, 1500), (66, 1850), (72, 1950)):
        mq["key"].data.energy = e
        mq["key"].data.keyframe_insert("energy", frame=f)
    for f, e in ((1, 0.0), (24, 40), (52, 110), (72, 150)):
        mq["rim"].data.energy = e
        mq["rim"].data.keyframe_insert("energy", frame=f)
    for f, e in ((1, 0.0), (30, 20), (56, 62), (72, 90)):
        mq["fill"].data.energy = e
        mq["fill"].data.keyframe_insert("energy", frame=f)

    return scene, model_scene


def main():
    scene, model_scene = boot()

    # active scene must be the estate for saving
    if bpy.context.window:
        bpy.context.window.scene = scene
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
    print("SCENE_SAVED", OUT_BLEND)
    print("SCENE_STATS", len(bpy.data.objects), "objects",
          len(bpy.data.materials), "materials")
    tris = 0
    for m in bpy.data.meshes:
        tris += len(m.polygons)
    print("POLYGONS", tris)


main()
