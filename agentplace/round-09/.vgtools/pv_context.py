"""Render-only lakeside context for the pavilion (never exported): limestone terrace with a jointed
paver texture, lawn, rippled lake, far wooded ridges, properly scaled specimen trees and bronze path
bollards. Executed by pv_render.py inside its namespace (uses bl(), DAY and bpy).
"""
# ---------------------------------------------------------------- context: terrace, lawn, lake
ctx = bpy.data.collections.new("Context")
sc.collection.children.link(ctx)


def plane_mat(name, color, rough, metal=0.0):
    m = bpy.data.materials.new(name)
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


def slab(name, c, s, m):
    me = bpy.data.meshes.new(name)
    hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
    v = [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz), (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]
    me.from_pydata([tuple(bl((p[0] + c[0], p[1] + c[1], p[2] + c[2]))) for p in v], [],
                   [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)])
    me.materials.append(m)
    ob = bpy.data.objects.new(name, me)
    ctx.objects.link(ob)
    return ob


terrace = bpy.data.materials.new("ctx-terrace")
_n = terrace.node_tree.nodes
_b = _n.get("Principled BSDF")
_co = _n.new("ShaderNodeTexCoord")
_br = _n.new("ShaderNodeTexBrick")
_br.offset = 0.5
_br.inputs["Scale"].default_value = 1.0
_br.inputs["Brick Width"].default_value = 1.2
_br.inputs["Row Height"].default_value = 0.6
_br.inputs["Mortar Size"].default_value = 0.008
_br.inputs["Color1"].default_value = (0.62, 0.57, 0.49, 1)
_br.inputs["Color2"].default_value = (0.55, 0.50, 0.43, 1)
_br.inputs["Mortar"].default_value = (0.30, 0.27, 0.23, 1)
_bump = _n.new("ShaderNodeBump")
_bump.inputs["Strength"].default_value = 0.25
terrace.node_tree.links.new(_co.outputs["Object"], _br.inputs["Vector"])
terrace.node_tree.links.new(_br.outputs["Color"], _b.inputs["Base Color"])
terrace.node_tree.links.new(_br.outputs["Fac"], _bump.inputs["Height"])
terrace.node_tree.links.new(_bump.outputs["Normal"], _b.inputs["Normal"])
_b.inputs["Roughness"].default_value = 0.7


def noisy_mat(name, c1, c2, rough, scale, bump=0.0):
    m = bpy.data.materials.new(name)
    n, ln = m.node_tree.nodes, m.node_tree.links
    b = n.get("Principled BSDF")
    co = n.new("ShaderNodeTexCoord")
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nz.inputs["Detail"].default_value = 6
    ramp = n.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*c1, 1)
    ramp.color_ramp.elements[1].color = (*c2, 1)
    ln.new(co.outputs["Object"], nz.inputs["Vector"])
    ln.new(nz.outputs["Fac"], ramp.inputs["Fac"])
    ln.new(ramp.outputs["Color"], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = rough
    if bump:
        bp = n.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        ln.new(nz.outputs["Fac"], bp.inputs["Height"])
        ln.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def water_mat():
    m = bpy.data.materials.new("ctx-water")
    n, ln = m.node_tree.nodes, m.node_tree.links
    b = n.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (0.004, 0.010, 0.013, 1)
    b.inputs["Roughness"].default_value = 0.025
    b.inputs["IOR"].default_value = 1.33
    co = n.new("ShaderNodeTexCoord")
    mp = n.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (0.35, 1.6, 1.0)   # ripples stretched across the view
    nz = n.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 1.4
    nz.inputs["Detail"].default_value = 4
    bp = n.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.06
    ln.new(co.outputs["Object"], mp.inputs["Vector"])
    ln.new(mp.outputs["Vector"], nz.inputs["Vector"])
    ln.new(nz.outputs["Fac"], bp.inputs["Height"])
    ln.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


slab("ctx-terrace", (0, -0.32, -1.46), (15.2, 0.8, 28.12), terrace)
for sx in (-1, 1):
    slab(f"ctx-coping{sx}", (sx * 7.6, 0.1, -1.46), (0.32, 0.09, 28.12), bpy.data.materials.get("Stone.Limestone"))
slab("ctx-coping-lake", (0, 0.1, 12.6), (15.5, 0.09, 0.32), bpy.data.materials.get("Stone.Limestone"))
slab("ctx-path", (0, -0.0, -32), (2.6, 0.08, 33), terrace)
lawn = noisy_mat("ctx-lawn", (0.030, 0.050, 0.022), (0.055, 0.075, 0.030), 0.92, 0.35, bump=0.2)
slab("ctx-lawn", (0, -0.06, -40), (140, 0.1, 105.2), lawn)
slab("ctx-lake", (0, -0.34, 112), (400, 0.02, 199), water_mat())
shore = noisy_mat("ctx-shore", (0.012, 0.022, 0.012), (0.03, 0.045, 0.024), 1.0, 0.05)
slab("ctx-farshore", (0, 1.5, 210), (400, 4, 4), shore)

# Built with bmesh rather than operators: each operator would re-evaluate the whole bevelled pavilion.
import bmesh as _bm
import random as _r
from mathutils import Matrix as _M


def mesh_obj(name, build, mat, smooth=False):
    bm = _bm.new()
    build(bm)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    ctx.objects.link(ob)
    return ob


# Far ridges: low wooded hills across the lake and behind the site.
for i, (x, z, rx, ry) in enumerate(((-120, 230, 140, 26), (40, 260, 170, 34), (170, 215, 110, 22),
                                    (-200, -120, 150, 30), (150, -160, 160, 36))):
    m = _M.Translation(bl((x, -2, z))) @ _M.Diagonal((rx, 60, ry, 1))
    mesh_obj(f"ctx-hill{i}", lambda bm, m=m: _bm.ops.create_uvsphere(bm, u_segments=48, v_segments=16, radius=1.0, matrix=m), shore, True)

# Properly scaled specimen trees (7–10 m: under the ridge plus plinth), kept off the key sightlines.
bark = noisy_mat("ctx-bark", (0.10, 0.08, 0.06), (0.17, 0.14, 0.11), 0.9, 8.0, bump=0.3)
leaf = noisy_mat("ctx-foliage", (0.035, 0.065, 0.025), (0.09, 0.13, 0.045), 0.75, 2.2, bump=0.4)
TREES = ((-15.5, 7.0, 1.0), (-19.0, -6.5, 1.1), (19.5, -17.0, 1.05), (11.5, -31.0, 0.95), (-9.5, -33.0, 1.0),
         (-27.0, 16.0, 1.15), (29.0, -4.0, 1.1), (-24.0, -20.0, 0.9))
_rng = _r.Random(909)


def lumpy(bm, centre, r, seed):
    res = _bm.ops.create_icosphere(bm, subdivisions=3, radius=r, matrix=_M.Translation(centre))
    for v in res["verts"]:
        d = v.co - centre
        n = math.sin(d.x * 2.3 + seed) * math.cos(d.y * 2.9 - seed) + 0.6 * math.sin(d.z * 3.7 + seed * 2)
        v.co = centre + d * (1 + 0.16 * n)
        v.co.z = centre.z + (v.co.z - centre.z) * 0.82


for i, (x, z, s) in enumerate(TREES):
    th = 3.4 * s
    base = bl((x, th / 2, z))
    mesh_obj(f"ctx-trunk{i}", lambda bm, base=base, s=s, th=th: _bm.ops.create_cone(
        bm, cap_ends=True, segments=10, radius1=0.24 * s, radius2=0.13 * s, depth=th, matrix=_M.Translation(base)), bark, True)
    blobs = []
    for k in range(7):
        a = _rng.random() * math.tau
        rr = (0.4 + _rng.random() * 1.2) * s
        cy = th + (0.8 + _rng.random() * 2.6) * s
        r = (1.3 + _rng.random() * 0.9) * s
        blobs.append((bl((x + math.cos(a) * rr, cy, z + math.sin(a) * rr)), r, _rng.random() * 6))
    mesh_obj(f"ctx-crown{i}", lambda bm, blobs=blobs: [lumpy(bm, c, r, sd) for c, r, sd in blobs], leaf, True)

# Low bronze path bollards along the lantern walk (lit only at blue hour).
bollard_top = bpy.data.materials.new("ctx-bollard-light")
_bb = bollard_top.node_tree.nodes.get("Principled BSDF")
_bb.inputs["Emission Color"].default_value = (1.0, 0.72, 0.44, 1)
_bb.inputs["Emission Strength"].default_value = 6.0
BOLLARDS = [(sx * 1.75, z) for z in range(-17, -46, -4) for sx in (-1, 1)]
for i, (x, z) in enumerate(BOLLARDS):
    slab(f"ctx-bollard{i}", (x, 0.35, z), (0.12, 0.7, 0.12), bpy.data.materials.get("Bronze.Champagne"))
    slab(f"ctx-bollard-lamp{i}", (x, 0.62, z), (0.125, 0.06, 0.125), bollard_top)

