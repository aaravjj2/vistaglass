"""Vistaglass cinematic scene library.

Deterministic procedural geometry, physically-based materials, sky, terrain and
vegetation for the Round 04 cinematic production. Written for Blender 5.2 LTS
(Cycles / OptiX).

Everything here is generated from code so the .blend stays small and the build
is reproducible. No external textures are required.
"""

import math
import random

import bpy
from mathutils import Euler, Matrix, Vector

TAU = math.tau


# ---------------------------------------------------------------------------
# geometry accumulation
# ---------------------------------------------------------------------------

_CUBE_V = [
    (-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
    (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1),
]
_CUBE_F = [
    (0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4),
    (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7),
]


class Geo:
    """Accumulates geometry per material key, then emits one object each."""

    def __init__(self, name):
        self.name = name
        self.groups = {}
        self.slots = []

    def _group(self, mat_key):
        if mat_key not in self.groups:
            self.groups[mat_key] = {"verts": [], "faces": []}
            self.slots.append(mat_key)
        return self.groups[mat_key]

    def face(self, mat_key, verts, faces):
        g = self._group(mat_key)
        base = len(g["verts"])
        g["verts"].extend(verts)
        for f in faces:
            g["faces"].append(tuple(base + i for i in f))

    def box(self, mat_key, center, size, rot=(0.0, 0.0, 0.0)):
        """Axis box by default; rot is an XYZ euler applied about the centre."""
        cx, cy, cz = center
        hx, hy, hz = size[0] / 2.0, size[1] / 2.0, size[2] / 2.0
        rm = Euler(rot, "XYZ").to_matrix()
        verts = []
        for vx, vy, vz in _CUBE_V:
            v = rm @ Vector((vx * hx, vy * hy, vz * hz))
            verts.append((v.x + cx, v.y + cy, v.z + cz))
        self.face(mat_key, verts, _CUBE_F)

    def quad(self, mat_key, points):
        self.face(mat_key, points, [(0, 1, 2, 3)])

    def slab(self, mat_key, center, size, rot=(0.0, 0.0, 0.0)):
        self.box(mat_key, center, size, rot)

    def prism(self, mat_key, base, top, segments=10, rot_z=0.0):
        """Tapered cylinder defined by base point, top point, radii."""
        (bx, by, bz), br = base
        (tx, ty, tz), tr = top
        verts = []
        for i in range(segments):
            a = TAU * i / segments + rot_z
            ca, sa = math.cos(a), math.sin(a)
            verts.append((bx + ca * br, by + sa * br, bz))
        for i in range(segments):
            a = TAU * i / segments + rot_z
            ca, sa = math.cos(a), math.sin(a)
            verts.append((tx + ca * tr, ty + sa * tr, tz))
        faces = []
        for i in range(segments):
            j = (i + 1) % segments
            faces.append((i, j, segments + j, segments + i))
        faces.append(tuple(range(segments - 1, -1, -1)))
        faces.append(tuple(range(segments, segments * 2)))
        self.face(mat_key, verts, faces)

    def emit(self, collection, materials, bevel=0.0, bevel_segments=2):
        objs = []
        for mat_key in self.slots:
            g = self.groups[mat_key]
            if not g["faces"]:
                continue
            mesh = bpy.data.meshes.new(f"{self.name}-{mat_key}")
            mesh.from_pydata(g["verts"], [], g["faces"])
            mesh.validate(verbose=False)
            mesh.update()
            obj = bpy.data.objects.new(f"{self.name}-{mat_key}", mesh)
            collection.objects.link(obj)
            mesh.materials.append(materials[mat_key])
            if bevel:
                mod = obj.modifiers.new("EdgeSoftening", "BEVEL")
                mod.width = bevel
                mod.segments = bevel_segments
                mod.limit_method = "ANGLE"
                mod.angle_limit = math.radians(35)
                mod.harden_normals = False
            objs.append(obj)
        return objs

    def emit_single(self, name, collection, material, smooth=False):
        g = self.groups[self.slots[0]]
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(g["verts"], [], g["faces"])
        mesh.validate(verbose=False)
        if smooth:
            for poly in mesh.polygons:
                poly.use_smooth = True
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        collection.objects.link(obj)
        mesh.materials.append(material)
        return obj


def mesh_from(name, verts, faces, collection, material, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.validate(verbose=False)
    if smooth:
        for poly in mesh.polygons:
            poly.use_smooth = True
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    mesh.materials.append(material)
    return obj


# ---------------------------------------------------------------------------
# shader helpers
# ---------------------------------------------------------------------------

def _nodes(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (700, 0)
    return nt, out


def principled(name, base, metallic=0.0, roughness=0.5, ior=1.45,
               transmission=0.0, coat=0.0, coat_rough=0.05,
               emission=None, emission_strength=0.0, spec=0.5, subsurface=0.0):
    mat = bpy.data.materials.new(name)
    nt, out = _nodes(mat)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (300, 0)
    set_in(bsdf, "Base Color", (*base, 1.0))
    set_in(bsdf, "Metallic", metallic)
    set_in(bsdf, "Roughness", roughness)
    set_in(bsdf, "IOR", ior)
    set_in(bsdf, "Specular IOR Level", spec)
    set_in(bsdf, "Transmission Weight", transmission)
    set_in(bsdf, "Coat Weight", coat)
    set_in(bsdf, "Coat Roughness", coat_rough)
    set_in(bsdf, "Subsurface Weight", subsurface)
    if emission is not None:
        set_in(bsdf, "Emission Color", (*emission, 1.0))
        set_in(bsdf, "Emission Strength", emission_strength)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def set_in(node, name, value):
    if name in node.inputs:
        try:
            node.inputs[name].default_value = value
        except (TypeError, ValueError):
            pass


def emission(name, color, strength):
    mat = bpy.data.materials.new(name)
    nt, out = _nodes(mat)
    em = nt.nodes.new("ShaderNodeEmission")
    em.location = (300, 0)
    em.inputs["Color"].default_value = (*color, 1.0)
    em.inputs["Strength"].default_value = strength
    nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    return mat


def add_bump(mat, scale=40.0, detail=6.0, strength=0.2, distance=0.02,
             distortion=0.0, roughness=0.55):
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    coord.location = (-900, -300)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.location = (-680, -300)
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = detail
    noise.inputs["Roughness"].default_value = roughness
    noise.inputs["Distortion"].default_value = distortion
    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (-300, -300)
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def add_colour_variation(mat, scale=6.0, detail=6.0, dark=(0.3, 0.3, 0.3),
                         light=(0.7, 0.7, 0.7), roughness=0.6, bump_strength=0.0):
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    coord = nt.nodes.new("ShaderNodeTexCoord")
    coord.location = (-1200, 200)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.location = (-980, 200)
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = detail
    noise.inputs["Roughness"].default_value = roughness
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.location = (-720, 200)
    ramp.color_ramp.elements[0].color = (*dark, 1.0)
    ramp.color_ramp.elements[1].color = (*light, 1.0)
    nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    if bump_strength:
        bump = nt.nodes.new("ShaderNodeBump")
        bump.location = (-360, -240)
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.03
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def architectural_glass(name, tint=(0.93, 0.97, 0.95), roughness=0.015,
                        ior=1.5, edge_tint=1.0):
    """Glass that still transmits light to the interior.

    Camera / glossy rays see a full dielectric; shadow rays pass straight
    through so the pavilion interior is lit as in reality instead of sitting
    in a black box.
    """
    mat = bpy.data.materials.new(name)
    nt, out = _nodes(mat)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (300, 120)
    set_in(bsdf, "Base Color", (*tint, 1.0))
    set_in(bsdf, "Roughness", roughness)
    set_in(bsdf, "IOR", ior)
    set_in(bsdf, "Transmission Weight", 1.0)
    set_in(bsdf, "Specular IOR Level", 0.6)

    transparent = nt.nodes.new("ShaderNodeBsdfTransparent")
    transparent.location = (300, -200)
    transparent.inputs["Color"].default_value = (*tint, 1.0)

    path = nt.nodes.new("ShaderNodeLightPath")
    path.location = (-300, 320)
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.location = (520, 0)
    nt.links.new(path.outputs["Is Shadow Ray"], mix.inputs["Fac"])
    nt.links.new(bsdf.outputs["BSDF"], mix.inputs[1])
    nt.links.new(transparent.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    return mat


def translucent_leaf(name, base, translucency=0.28, roughness=0.62,
                     scale=26.0, variation=0.35):
    """Foliage: diffuse-ish leaf with light bleeding through it."""
    mat = bpy.data.materials.new(name)
    nt, out = _nodes(mat)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (300, 150)
    set_in(bsdf, "Base Color", (*base, 1.0))
    set_in(bsdf, "Roughness", roughness)
    set_in(bsdf, "Specular IOR Level", 0.32)

    trans = nt.nodes.new("ShaderNodeBsdfTranslucent")
    trans.location = (300, -180)
    trans.inputs["Color"].default_value = (
        min(1.0, base[0] * 1.9 + 0.03),
        min(1.0, base[1] * 1.9 + 0.03),
        min(1.0, base[2] * 1.5 + 0.02),
        1.0,
    )
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.location = (520, 0)
    mix.inputs["Fac"].default_value = translucency
    nt.links.new(bsdf.outputs["BSDF"], mix.inputs[1])
    nt.links.new(trans.outputs["BSDF"], mix.inputs[2])
    nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])

    # per-leaf tonal variation
    coord = nt.nodes.new("ShaderNodeTexCoord")
    coord.location = (-900, 300)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.location = (-680, 300)
    noise.inputs["Scale"].default_value = scale
    noise.inputs["Detail"].default_value = 4.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.location = (-440, 300)
    d = max(0.0, 1.0 - variation)
    ramp.color_ramp.elements[0].color = (*[c * d for c in base], 1.0)
    l = 1.0 + variation * 0.8
    ramp.color_ramp.elements[1].color = (*[min(1.0, c * l) for c in base], 1.0)
    nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def water_material(name):
    mat = bpy.data.materials.new(name)
    nt, out = _nodes(mat)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (400, 0)
    set_in(bsdf, "Base Color", (0.014, 0.031, 0.036, 1))
    set_in(bsdf, "Roughness", 0.035)
    set_in(bsdf, "IOR", 1.333)
    set_in(bsdf, "Transmission Weight", 1.0)
    set_in(bsdf, "Coat Weight", 0.35)
    set_in(bsdf, "Coat Roughness", 0.02)

    coord = nt.nodes.new("ShaderNodeTexCoord")
    coord.location = (-1100, -200)
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.location = (-900, -200)
    mapping.inputs["Scale"].default_value = (1.0, 2.6, 1.0)
    n1 = nt.nodes.new("ShaderNodeTexNoise")
    n1.location = (-680, -260)
    n1.inputs["Scale"].default_value = 0.55
    n1.inputs["Detail"].default_value = 8.0
    n1.inputs["Roughness"].default_value = 0.62
    n1.inputs["Distortion"].default_value = 0.4
    n2 = nt.nodes.new("ShaderNodeTexNoise")
    n2.location = (-680, -540)
    n2.inputs["Scale"].default_value = 6.5
    n2.inputs["Detail"].default_value = 6.0

    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.location = (-680, 40)
    wave.wave_type = "BANDS"
    wave.bands_direction = "Y"
    wave.inputs["Scale"].default_value = 0.35
    wave.inputs["Distortion"].default_value = 6.0
    wave.inputs["Detail"].default_value = 3.0

    mix = nt.nodes.new("ShaderNodeMixRGB")
    mix.location = (-440, -140)
    mix.blend_type = "ADD"
    mix.inputs["Fac"].default_value = 0.45
    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (-160, -220)
    bump.inputs["Strength"].default_value = 0.16
    bump.inputs["Distance"].default_value = 0.05

    nt.links.new(coord.outputs["Object"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], n1.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], n2.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], wave.inputs["Vector"])
    nt.links.new(n1.outputs["Fac"], mix.inputs["Color1"])
    nt.links.new(n2.outputs["Fac"], mix.inputs["Color2"])
    nt.links.new(wave.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(mix.outputs["Color"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


# ---------------------------------------------------------------------------
# sky
# ---------------------------------------------------------------------------

def build_sky(scene, sun_dir=(0.55, 0.72, 0.12), strength=1.0, clouds=0.55):
    """Dusk sky: warm horizon band, cool zenith, soft cloud deck, sun glow.

    sun_dir points *towards* the sun. All values tuned for AgX.
    """
    world = bpy.data.worlds.new("DuskSky")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    out.location = (900, 0)
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.location = (700, 0)
    coord = nt.nodes.new("ShaderNodeTexCoord")
    coord.location = (-1100, 0)

    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    sep.location = (-900, 120)
    nt.links.new(coord.outputs["Generated"], sep.inputs["Vector"])

    # vertical gradient: remap z from [-1,1] to [0,1]
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.location = (-720, 200)
    mr.inputs["From Min"].default_value = -1.0
    mr.inputs["From Max"].default_value = 1.0
    nt.links.new(sep.outputs["Z"], mr.inputs["Value"])

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.location = (-520, 200)
    ramp.color_ramp.interpolation = "EASE"
    stops = [
        (0.000, (0.012, 0.020, 0.030, 1)),
        (0.420, (0.020, 0.030, 0.038, 1)),
        (0.470, (0.115, 0.090, 0.085, 1)),
        (0.492, (0.420, 0.215, 0.115, 1)),
        (0.503, (0.900, 0.470, 0.190, 1)),
        (0.518, (0.720, 0.400, 0.220, 1)),
        (0.548, (0.400, 0.290, 0.270, 1)),
        (0.600, (0.185, 0.205, 0.290, 1)),
        (0.690, (0.070, 0.120, 0.220, 1)),
        (0.820, (0.030, 0.060, 0.130, 1)),
        (1.000, (0.012, 0.028, 0.070, 1)),
    ]
    e0 = ramp.color_ramp.elements[0]
    e0.position, e0.color = stops[0]
    e1 = ramp.color_ramp.elements[1]
    e1.position, e1.color = stops[-1]
    for pos, col in stops[1:-1]:
        el = ramp.color_ramp.elements.new(pos)
        el.color = col
    nt.links.new(mr.outputs["Result"], ramp.inputs["Fac"])

    # cloud deck: noise stretched horizontally, faded near the horizon
    cnoise = nt.nodes.new("ShaderNodeTexNoise")
    cnoise.location = (-900, -300)
    cnoise.inputs["Scale"].default_value = 2.1
    cnoise.inputs["Detail"].default_value = 9.0
    cnoise.inputs["Roughness"].default_value = 0.58
    cnoise.inputs["Distortion"].default_value = 0.22
    cmap = nt.nodes.new("ShaderNodeMapping")
    cmap.location = (-1080, -300)
    cmap.inputs["Scale"].default_value = (1.0, 3.2, 1.0)
    nt.links.new(coord.outputs["Generated"], cmap.inputs["Vector"])
    nt.links.new(cmap.outputs["Vector"], cnoise.inputs["Vector"])

    cramp = nt.nodes.new("ShaderNodeValToRGB")
    cramp.location = (-680, -300)
    cramp.color_ramp.interpolation = "EASE"
    cramp.color_ramp.elements[0].position = 0.44
    cramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    cramp.color_ramp.elements[1].position = 0.66
    cramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    nt.links.new(cnoise.outputs["Fac"], cramp.inputs["Fac"])

    # clouds only above the horizon, densest low in the sky
    horiz = nt.nodes.new("ShaderNodeMapRange")
    horiz.location = (-680, -560)
    horiz.inputs["From Min"].default_value = 0.44
    horiz.inputs["From Max"].default_value = 0.62
    horiz.inputs["To Min"].default_value = 1.0
    horiz.inputs["To Max"].default_value = 0.1
    horiz.clamp = True
    nt.links.new(mr.outputs["Result"], horiz.inputs["Value"])

    cmul = nt.nodes.new("ShaderNodeMath")
    cmul.location = (-460, -420)
    cmul.operation = "MULTIPLY"
    nt.links.new(cramp.outputs["Color"], cmul.inputs[0])
    nt.links.new(horiz.outputs["Result"], cmul.inputs[1])

    cstrength = nt.nodes.new("ShaderNodeMath")
    cstrength.location = (-280, -420)
    cstrength.operation = "MULTIPLY"
    cstrength.inputs[1].default_value = clouds
    nt.links.new(cmul.outputs["Value"], cstrength.inputs[0])

    # cloud colour: warm at the horizon, cool grey above
    ccolour = nt.nodes.new("ShaderNodeMixRGB")
    ccolour.location = (-280, -160)
    ccolour.blend_type = "MIX"
    ccolour.inputs["Color1"].default_value = (0.30, 0.33, 0.40, 1)
    ccolour.inputs["Color2"].default_value = (0.95, 0.55, 0.30, 1)
    nt.links.new(mr.outputs["Result"], ccolour.inputs["Fac"])

    # sun glow: dot(view, sun)
    sun_vec = Vector(sun_dir).normalized()
    dot = nt.nodes.new("ShaderNodeVectorMath")
    dot.location = (-900, 700)
    dot.operation = "DOT_PRODUCT"
    dot.inputs[1].default_value = sun_vec
    nt.links.new(coord.outputs["Generated"], dot.inputs[0])

    dotp = nt.nodes.new("ShaderNodeMath")
    dotp.location = (-700, 700)
    dotp.operation = "MAXIMUM"
    dotp.inputs[1].default_value = 0.0
    nt.links.new(dot.outputs["Value"], dotp.inputs[0])

    glow_pow = nt.nodes.new("ShaderNodeMath")
    glow_pow.location = (-520, 700)
    glow_pow.operation = "POWER"
    glow_pow.inputs[1].default_value = 220.0
    nt.links.new(dotp.outputs["Value"], glow_pow.inputs[0])

    glow_wide = nt.nodes.new("ShaderNodeMath")
    glow_wide.location = (-520, 520)
    glow_wide.operation = "POWER"
    glow_wide.inputs[1].default_value = 14.0
    nt.links.new(dotp.outputs["Value"], glow_wide.inputs[0])

    glow_mix = nt.nodes.new("ShaderNodeMath")
    glow_mix.location = (-320, 620)
    glow_mix.operation = "MULTIPLY_ADD"
    glow_mix.inputs[1].default_value = 9.0
    nt.links.new(glow_wide.outputs["Value"], glow_mix.inputs[0])
    glow_mix.inputs[2].default_value = 0.0
    glow_mix2 = nt.nodes.new("ShaderNodeMath")
    glow_mix2.location = (-120, 660)
    glow_mix2.operation = "MULTIPLY_ADD"
    glow_mix2.inputs[1].default_value = 26.0
    nt.links.new(glow_pow.outputs["Value"], glow_mix2.inputs[0])
    nt.links.new(glow_mix.outputs["Value"], glow_mix2.inputs[2])

    # sky + clouds
    mix_sky = nt.nodes.new("ShaderNodeMixRGB")
    mix_sky.location = (100, 0)
    mix_sky.blend_type = "MIX"
    nt.links.new(cstrength.outputs["Value"], mix_sky.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], mix_sky.inputs["Color1"])
    nt.links.new(ccolour.outputs["Color"], mix_sky.inputs["Color2"])

    # add sun glow with a warm tint
    glow_col = nt.nodes.new("ShaderNodeMixRGB")
    glow_col.location = (280, 400)
    glow_col.blend_type = "MULTIPLY"
    glow_col.inputs["Color1"].default_value = (1.0, 0.52, 0.22, 1)
    nt.links.new(glow_mix2.outputs["Value"], glow_col.inputs["Fac"])

    add = nt.nodes.new("ShaderNodeMixRGB")
    add.location = (480, 0)
    add.blend_type = "ADD"
    add.inputs["Fac"].default_value = 1.0
    nt.links.new(mix_sky.outputs["Color"], add.inputs["Color1"])
    nt.links.new(glow_col.outputs["Color"], add.inputs["Color2"])

    nt.links.new(add.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    # a large distance haze helps aerial perspective on the ridges
    haze = nt.nodes.new("ShaderNodeVolumePrincipled")
    haze.location = (700, -300)
    haze.inputs["Color"].default_value = (0.42, 0.46, 0.52, 1)
    haze.inputs["Density"].default_value = 0.00035
    haze.inputs["Anisotropy"].default_value = 0.4
    nt.links.new(haze.outputs["Volume"], out.inputs["Volume"])
    return world


# ---------------------------------------------------------------------------
# vegetation
# ---------------------------------------------------------------------------

def _leaf_quad(verts, faces, origin, direction, length, width, roll, curl=0.28):
    d = Vector(direction).normalized()
    up = Vector((0, 0, 1))
    if abs(d.dot(up)) > 0.97:
        up = Vector((0, 1, 0))
    side = d.cross(up).normalized()
    normal = side.cross(d).normalized()
    side = side * math.cos(roll) + normal * math.sin(roll)
    normal = side.cross(d).normalized()
    o = Vector(origin)
    tip = o + d * length + normal * length * curl * 0.5
    base = len(verts)
    verts.extend([
        tuple(o - side * width * 0.5),
        tuple(o + side * width * 0.5),
        tuple(tip + side * width * 0.18),
        tuple(tip - side * width * 0.18),
    ])
    faces.append((base, base + 1, base + 2, base + 3))


def conifer(name, collection, bark_mat, leaf_mat, height=9.0, seed=1,
            spread=1.0, leaf_density=1.0):
    """A fir built from a tapering trunk and recursive needle-bearing boughs."""
    rng = random.Random(seed)
    verts, faces = [], []
    leaf_v, leaf_f = [], []

    trunk_top = height * 0.94
    segments = 8
    # trunk as a tapered prism built from stacked rings
    rings = 10
    ring_verts = []
    for i in range(rings + 1):
        t = i / rings
        z = trunk_top * t
        r = (0.16 + 0.10 * (1 - t)) * (1 - t * 0.92) * (height / 9.0)
        r = max(r, 0.012)
        ring = []
        for s in range(segments):
            a = TAU * s / segments + rng.uniform(-0.1, 0.1)
            ring.append(len(verts))
            verts.append((math.cos(a) * r, math.sin(a) * r, z))
        ring_verts.append(ring)
    # root flare
    for s in range(segments):
        verts.append((math.cos(TAU * s / segments) * 0.34 * (height / 9.0),
                      math.sin(TAU * s / segments) * 0.34 * (height / 9.0), -0.12))
    root = list(range(len(verts) - segments, len(verts)))
    for i in range(rings):
        a, b = ring_verts[i], ring_verts[i + 1]
        for s in range(segments):
            t = (s + 1) % segments
            faces.append((a[s], a[t], b[t], b[s]))
    for s in range(segments):
        t = (s + 1) % segments
        faces.append((root[s], ring_verts[0][s], ring_verts[0][t], root[t]))

    # boughs: spiralling tiers, each with needle sprays
    n_boughs = int(46 * (height / 9.0) * leaf_density)
    for b in range(n_boughs):
        t = 0.10 + 0.86 * (b / n_boughs)
        t = 1 - (1 - t) ** 1.35          # denser low down
        z = height * 0.10 + t * height * 0.86
        angle = b * 2.39996 + rng.uniform(-0.4, 0.4)
        # branch reach shrinks toward the top, giving the classic cone
        reach = (1.0 - t) ** 0.68 * height * 0.335 * spread
        reach *= rng.uniform(0.82, 1.12)
        droop = -0.30 - 0.25 * (1 - t)
        steps = 5
        prev = Vector((0, 0, z - 0.05))
        for s in range(1, steps + 1):
            f = s / steps
            r = reach * f
            p = Vector((math.cos(angle) * r, math.sin(angle) * r,
                        z + droop * reach * f * f))
            mid = (prev + p) * 0.5
            seg_len = (p - prev).length
            rot_z = math.atan2(p.y - prev.y, p.x - prev.x)
            # branch as a thin box aligned to the segment
            dirv = (p - prev)
            if dirv.length < 1e-5:
                prev = p
                continue
            d = dirv.normalized()
            side = d.cross(Vector((0, 0, 1)))
            if side.length < 1e-5:
                side = Vector((1, 0, 0))
            side.normalize()
            up2 = side.cross(d).normalized()
            r0 = max(0.006, 0.032 * (1 - f) * (height / 9.0))
            quad_w = r0 * 1.6
            base = len(verts)
            corners = []
            for pnt, rad in ((prev, quad_w), (p, quad_w * 0.6)):
                for o in (side * rad, up2 * rad, -side * rad, -up2 * rad):
                    verts.append(tuple(pnt + o))
            faces.append((base, base + 1, base + 5, base + 4))
            faces.append((base + 1, base + 2, base + 6, base + 5))
            faces.append((base + 2, base + 3, base + 7, base + 6))
            faces.append((base + 3, base, base + 4, base + 7))

            # needle sprays along the outer half of each branch
            if f > 0.25:
                for _ in range(int(52 * leaf_density * (height / 9.0) ** 0.5)):
                    fpos = p + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1),
                                       rng.uniform(-1, 1))) * (reach * 0.16 + 0.06)
                    outv = Vector((fpos.x, fpos.y, 0))
                    if outv.length < 1e-4:
                        outv = Vector((1, 0, 0))
                    outv.normalize()
                    ldir = (outv * rng.uniform(0.5, 1.0)
                            + Vector((0, 0, rng.uniform(-0.5, 0.35)))
                            + Vector((rng.uniform(-0.3, 0.3), rng.uniform(-0.3, 0.3), 0)))
                    length = rng.uniform(0.17, 0.33) * (height / 9.0) ** 0.7
                    _leaf_quad(leaf_v, leaf_f, fpos, ldir, length,
                               length * rng.uniform(0.24, 0.36),
                               rng.uniform(0, TAU), curl=0.12)
            prev = p

    obj = _two_material_object(name, verts, faces, leaf_v, leaf_f,
                               collection, bark_mat, leaf_mat)
    return obj


def broadleaf(name, collection, bark_mat, leaf_mat, height=8.0, seed=3,
              leaf_density=1.0, spread=1.0):
    """A mature deciduous tree: recursive limbs and clustered leaf cards."""
    rng = random.Random(seed)
    verts, faces = [], []
    leaf_v, leaf_f = [], []

    def limb(start, direction, length, radius, depth):
        end = start + direction * length
        d = (end - start)
        if d.length < 1e-5:
            return
        dn = d.normalized()
        side = dn.cross(Vector((0, 0, 1)))
        if side.length < 1e-5:
            side = Vector((1, 0, 0))
        side.normalize()
        up2 = side.cross(dn).normalized()
        base = len(verts)
        for pnt, rad in ((start, radius), (end, radius * 0.66)):
            for o in (side * rad, up2 * rad, -side * rad, -up2 * rad):
                verts.append(tuple(pnt + o))
        faces.append((base, base + 1, base + 5, base + 4))
        faces.append((base + 1, base + 2, base + 6, base + 5))
        faces.append((base + 2, base + 3, base + 7, base + 6))
        faces.append((base + 3, base, base + 4, base + 7))

        # leaf mass along the last two limb orders, so the canopy reads as
        # foliage rather than a fan of bare twigs
        leaf_n = {0: 230, 1: 110, 2: 40}.get(depth, 0)
        if leaf_n:
            for _ in range(int(leaf_n * leaf_density)):
                t = rng.uniform(0.35, 1.0)
                anchor = start.lerp(end, t)
                p = anchor + Vector((rng.gauss(0, 0.66), rng.gauss(0, 0.66),
                                     rng.gauss(0, 0.46))) * (height / 8.0)
                ldir = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1),
                               rng.uniform(-0.9, 0.35)))
                if ldir.length < 1e-4:
                    continue
                size = rng.uniform(0.115, 0.205) * (height / 8.0) ** 0.6
                _leaf_quad(leaf_v, leaf_f, p, ldir, size, size * 0.72,
                           rng.uniform(0, TAU), curl=0.3)

        if depth <= 0:
            return

        children = 2 if depth > 2 else 3
        for c in range(children):
            axis = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.2, 0.9)))
            axis.normalize()
            new_dir = (dn * 0.55 + axis * 0.75).normalized()
            new_dir.z += 0.12
            new_dir.normalize()
            limb(end, new_dir, length * rng.uniform(0.58, 0.78),
                 radius * 0.62, depth - 1)

    # trunk with slight lean
    trunk_dir = Vector((rng.uniform(-0.07, 0.07), rng.uniform(-0.07, 0.07), 1)).normalized()
    limb(Vector((0, 0, -0.2)), trunk_dir, height * 0.28, height * 0.042, 4)

    return _two_material_object(name, verts, faces, leaf_v, leaf_f,
                               collection, bark_mat, leaf_mat)


def shrub(name, collection, leaf_mat, radius=0.9, seed=5, height=0.8):
    rng = random.Random(seed)
    leaf_v, leaf_f = [], []
    count = int(radius * radius * 900)
    for _ in range(count):
        # point in an ellipsoid shell
        while True:
            p = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1)))
            if 0.25 < p.length <= 1.0:
                break
        p = Vector((p.x * radius, p.y * radius, p.z * height))
        ldir = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.6, 0.8)))
        if ldir.length < 1e-4:
            continue
        size = rng.uniform(0.055, 0.10)
        _leaf_quad(leaf_v, leaf_f, p, ldir, size, size * 0.75,
                   rng.uniform(0, TAU), curl=0.35)
    verts = [(0, 0, 0)]
    obj = mesh_from(name, verts, [], collection, leaf_mat)
    # keep empty base vertex harmless, add leaf faces
    mesh = obj.data
    base = len(mesh.vertices)
    all_v = [tuple(v.co) for v in mesh.vertices] + leaf_v
    faces = [(base + i, base + j, base + k, base + l) for (i, j, k, l) in leaf_f]
    mesh.clear_geometry()
    mesh.from_pydata(all_v, [], faces)
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = False
    return obj


def grass_clump(name, collection, mat, blades=14, height=0.42, seed=7, width=0.012):
    rng = random.Random(seed)
    verts, faces = [], []
    for _ in range(blades):
        a = rng.uniform(0, TAU)
        r = rng.uniform(0, 0.06)
        base = Vector((math.cos(a) * r, math.sin(a) * r, 0))
        h = height * rng.uniform(0.55, 1.25)
        lean = Vector((math.cos(a), math.sin(a), 0)) * rng.uniform(0.04, 0.16)
        mid = base + lean * 0.5 + Vector((0, 0, h * 0.55))
        tip = base + lean + Vector((0, 0, h))
        side = Vector((-math.sin(a), math.cos(a), 0)) * width
        i0 = len(verts)
        verts.extend([
            tuple(base - side), tuple(base + side),
            tuple(mid + side * 0.7), tuple(mid - side * 0.7),
            tuple(tip), tuple(tip),
        ])
        faces.append((i0, i0 + 1, i0 + 2, i0 + 3))
        faces.append((i0 + 3, i0 + 2, i0 + 4, i0 + 5))
    return mesh_from(name, verts, faces, collection, mat)


def reed_clump(name, collection, mat, blades=18, height=1.1, seed=9):
    rng = random.Random(seed)
    verts, faces = [], []
    for _ in range(blades):
        a = rng.uniform(0, TAU)
        r = rng.uniform(0, 0.12)
        base = Vector((math.cos(a) * r, math.sin(a) * r, 0))
        h = height * rng.uniform(0.6, 1.3)
        bend = rng.uniform(0.05, 0.3)
        tip = base + Vector((math.cos(a) * bend, math.sin(a) * bend, h))
        side = Vector((-math.sin(a), math.cos(a), 0)) * rng.uniform(0.008, 0.016)
        i0 = len(verts)
        verts.extend([tuple(base - side), tuple(base + side),
                      tuple(tip + side * 0.3), tuple(tip - side * 0.3)])
        faces.append((i0, i0 + 1, i0 + 2, i0 + 3))
    return mesh_from(name, verts, faces, collection, mat)


def flower_cluster(name, collection, petal_mat, centre_mat, clusters=7, radius=0.22, seed=11):
    """Hydrangea-like white bloom: clusters of small petal florets."""
    rng = random.Random(seed)
    pv, pf = [], []
    cv, cf = [], []
    for c in range(clusters):
        cc = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.6, 0.6))) * radius
        n = int(rng.uniform(14, 24))
        for _ in range(n):
            off = Vector((rng.gauss(0, 0.05), rng.gauss(0, 0.05), rng.gauss(0, 0.05)))
            p = cc + off
            ldir = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.4, 1)))
            if ldir.length < 1e-4:
                continue
            _leaf_quad(pv, pf, p, ldir, rng.uniform(0.035, 0.055),
                       rng.uniform(0.035, 0.05), rng.uniform(0, TAU), curl=0.15)
        i0 = len(cv)
        cv.extend([tuple(cc + Vector((0.012, 0, 0))), tuple(cc + Vector((0, 0.012, 0))),
                   tuple(cc + Vector((-0.012, 0, 0))), tuple(cc + Vector((0, -0.012, 0)))])
        cf.append((i0, i0 + 1, i0 + 2, i0 + 3))

    obj = mesh_from(name, pv, pf, collection, petal_mat)
    mesh = obj.data
    offset = len(mesh.vertices)
    verts = [tuple(v.co) for v in mesh.vertices] + cv
    faces = [tuple(p.vertices) for p in mesh.polygons] + [
        tuple(offset + i for i in f) for f in cf]
    mesh.clear_geometry()
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    mesh.materials.append(centre_mat)
    return obj


def _two_material_object(name, verts, faces, leaf_v, leaf_f, collection,
                         bark_mat, leaf_mat):
    all_v = verts + leaf_v
    all_f = faces + [tuple(len(verts) + i for i in f) for f in leaf_f]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(all_v, [], all_f)
    mesh.validate(verbose=False)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    mesh.materials.append(bark_mat)
    mesh.materials.append(leaf_mat)
    idx = len(faces)
    for poly in mesh.polygons:
        poly.material_index = 0 if poly.index < idx else 1
    return obj


# ---------------------------------------------------------------------------
# terrain
# ---------------------------------------------------------------------------

def _hash_noise(x, y, seed=0):
    n = math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
    return n - math.floor(n)


def _value_noise(x, y, seed=0):
    xi, yi = math.floor(x), math.floor(y)
    xf, yf = x - xi, y - yi
    u = xf * xf * (3 - 2 * xf)
    v = yf * yf * (3 - 2 * yf)
    a = _hash_noise(xi, yi, seed)
    b = _hash_noise(xi + 1, yi, seed)
    c = _hash_noise(xi, yi + 1, seed)
    d = _hash_noise(xi + 1, yi + 1, seed)
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v


def fbm(x, y, seed=0, octaves=5, lac=2.0, gain=0.5):
    total, amp, freq, norm = 0.0, 1.0, 1.0, 0.0
    for o in range(octaves):
        total += _value_noise(x * freq, y * freq, seed + o) * amp
        norm += amp
        amp *= gain
        freq *= lac
    return total / norm


def build_terrain(name, collection, material, water_level=0.0):
    """Shore, lawn terrace and rising wooded slopes behind the pavilion."""
    nx, ny = 150, 150
    span_x, span_y = 220.0, 200.0
    x0, y0 = -span_x / 2, -110.0
    verts, faces = [], []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x = x0 + span_x * i / nx
            y = y0 + span_y * j / ny
            # distance from the pavilion forecourt; the lake is toward -y
            shore = 0.78
            if y < 10:
                t = max(0.0, min(1.0, (10 - y) / 28.0))
                shore = 0.78 - 3.0 * (t ** 1.5)
            ridge = 0.0
            if y > 12:
                ridge = (y - 12) ** 1.2 * 0.012
            hills = fbm(x * 0.012, y * 0.012, seed=3) * 3.4
            detail = fbm(x * 0.09, y * 0.09, seed=8) * 0.22
            # keep the terrace flat and level around the pavilion
            taper = max(0.0, min(1.0, (abs(x) - 12.0) / 22.0))
            taper *= max(0.0, min(1.0, (abs(y) - 10.0) / 18.0))
            z = shore + (hills + ridge + detail) * taper
            verts.append((x, y, z))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            b = a + 1
            c = a + nx + 1
            d = c + 1
            faces.append((a, b, d, c))
    obj = mesh_from(name, verts, faces, collection, material, smooth=True)
    return obj


def rock(name, collection, material, location, scale=(1, 1, 1), seed=0, subdiv=2):
    rng = random.Random(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=1.0,
                                          location=location)
    obj = bpy.context.object
    obj.name = name
    mesh = obj.data
    for v in mesh.vertices:
        n = 0.72 + 0.5 * fbm(v.co.x * 1.7 + seed, v.co.y * 1.7 + v.co.z, seed=seed)
        v.co *= n * rng.uniform(0.94, 1.06)
        v.co.z *= 0.62
    mesh.update()
    obj.scale = scale
    obj.rotation_euler = (rng.uniform(-0.2, 0.2), rng.uniform(-0.2, 0.2),
                          rng.uniform(0, TAU))
    mesh.materials.append(material)
    for poly in mesh.polygons:
        poly.use_smooth = True
    return obj


# ---------------------------------------------------------------------------
# camera / light utilities
# ---------------------------------------------------------------------------

def aim(obj, target, up="UP_Y"):
    empty = bpy.data.objects.new(f"{obj.name}-target", None)
    bpy.context.scene.collection.objects.link(empty)
    empty.location = target
    c = obj.constraints.new("TRACK_TO")
    c.target = empty
    c.track_axis = "TRACK_NEGATIVE_Z"
    c.up_axis = up
    return empty


def make_camera(name, collection, lens=35.0, fstop=4.0, location=(0, -20, 3),
                target=(0, 0, 3)):
    data = bpy.data.cameras.new(name)
    data.lens = lens
    data.sensor_width = 36.0
    data.dof.use_dof = True
    data.dof.aperture_fstop = fstop
    cam = bpy.data.objects.new(name, data)
    collection.objects.link(cam)
    cam.location = location
    tgt = aim(cam, target)
    data.dof.focus_object = tgt
    return cam, tgt


def area_light(name, collection, location, target, size=3.0, energy=100.0,
               color=(1.0, 0.78, 0.55), shape="DISK", spread=math.pi):
    data = bpy.data.lights.new(name, "AREA")
    data.shape = shape
    data.size = size
    data.energy = energy
    data.color = color
    if hasattr(data, "spread"):
        data.spread = spread
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    obj.location = location
    if target is not None:
        aim(obj, target)
    return obj


def spot_light(name, collection, location, target, energy=200.0, angle=0.7,
               blend=0.45, size=0.2, color=(1.0, 0.72, 0.42)):
    data = bpy.data.lights.new(name, "SPOT")
    data.energy = energy
    data.spot_size = angle
    data.spot_blend = blend
    data.shadow_soft_size = size
    data.color = color
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    obj.location = location
    if target is not None:
        aim(obj, target)
    return obj


def point_light(name, collection, location, energy=20.0, color=(1.0, 0.7, 0.4),
                radius=0.15):
    data = bpy.data.lights.new(name, "POINT")
    data.energy = energy
    data.color = color
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    obj.location = location
    return obj


def key_camera(cam, keys):
    """keys: [(frame, camera_location, look_at_point), ...].

    Orientation is baked per key as a quaternion (camera looks down -Z with +Y
    up) so a cut between cameras never inherits a constraint evaluation order.
    """
    cam.rotation_mode = "QUATERNION"
    prev = None
    for frame, loc, tgt in keys:
        cam.location = Vector(loc)
        q = (Vector(tgt) - Vector(loc)).to_track_quat("-Z", "Y")
        if prev is not None and q.dot(prev) < 0.0:
            q.negate()
        prev = q
        cam.rotation_quaternion = q
        cam.keyframe_insert("location", frame=frame)
        cam.keyframe_insert("rotation_quaternion", frame=frame)
    _smooth_action(cam.animation_data)


def _smooth_action(anim_data):
    """Set smooth handles on every fcurve, across Blender action API versions."""
    if not anim_data or not anim_data.action:
        return
    action = anim_data.action
    curves = []
    if hasattr(action, "fcurves"):
        curves = list(action.fcurves)
    else:  # Blender 4.4+ layered actions
        try:
            for layer in action.layers:
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        curves.extend(bag.fcurves)
        except Exception:
            curves = []
    for fc in curves:
        for kp in fc.keyframe_points:
            kp.interpolation = "BEZIER"
            kp.handle_left_type = "AUTO_CLAMPED"
            kp.handle_right_type = "AUTO_CLAMPED"
