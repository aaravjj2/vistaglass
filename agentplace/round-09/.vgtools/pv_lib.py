"""Geometry, texture and material helpers for the 08E pavilion rebuild.

All geometry is authored in *scene* coordinates (x right, y up, z toward the lake) so the exported
glTF lands exactly in the app's frame. Blender stores it as (x, -z, y); the glTF exporter's +Y-up
conversion maps it back to (x, y, z).
"""
import math
import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector

TAU = math.tau


def to_bl(p):
    return (p[0], -p[2], p[1])


# ----------------------------------------------------------------------------- geometry
class Geo:
    """Collects polygons per material with world-scale box-projected UVs."""

    def __init__(self, name):
        self.name = name
        self.parts = {}

    def _buf(self, mat):
        return self.parts.setdefault(mat, {"v": [], "f": [], "uv": [], "smooth": []})

    def poly(self, mat, verts, faces, uv_scale=1.0, smooth=False, uvs=None):
        b = self._buf(mat)
        base = len(b["v"])
        b["v"].extend(verts)
        if uvs is not None:
            for face in faces:
                b["uv"].extend(uvs[i] for i in face)
                b["f"].append(tuple(base + i for i in face))
                b["smooth"].append(smooth)
            return
        for face in faces:
            pts = [Vector(verts[i]) for i in face]
            n = Vector((0, 0, 0))
            for i in range(len(pts)):
                a, c = pts[i], pts[(i + 1) % len(pts)]
                n.x += (a.y - c.y) * (a.z + c.z)
                n.y += (a.z - c.z) * (a.x + c.x)
                n.z += (a.x - c.x) * (a.y + c.y)
            ax = max(range(3), key=lambda k: abs(n[k]))
            for p in pts:
                if ax == 0:
                    u, v = p.z, p.y
                elif ax == 1:
                    u, v = p.x, p.z
                else:
                    u, v = p.x, p.y
                if uv_scale < 0:  # negative scale: swap axes so grain follows the long side
                    u, v = v, u
                b["uv"].append((u / abs(uv_scale), v / abs(uv_scale)))
            b["f"].append(tuple(base + i for i in face))
            b["smooth"].append(smooth)

    def box(self, mat, c, s, rot=None, uv=1.0):
        """Box centred at c with size s (scene axes); rot = (rx, ry, rz) radians about c."""
        hx, hy, hz = s[0] / 2, s[1] / 2, s[2] / 2
        local = [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz),
                 (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]
        m = Matrix.Identity(3)
        if rot:
            m = (Matrix.Rotation(rot[1], 3, "Y") @ Matrix.Rotation(rot[0], 3, "X")
                 @ Matrix.Rotation(rot[2], 3, "Z"))
        cv = Vector(c)
        verts = [tuple(cv + m @ Vector(p)) for p in local]
        faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)]
        self.poly(mat, verts, faces, uv)

    def span(self, mat, a, b, w, d, up=(0, 1, 0), uv=1.0):
        """A beam of width w and depth d from point a to point b; `up` orients the depth."""
        a, b = Vector(a), Vector(b)
        ax = (b - a)
        length = ax.length
        ax.normalize()
        upv = Vector(up)
        side = ax.cross(upv)
        if side.length < 1e-6:
            side = ax.cross(Vector((1, 0, 0)))
        side.normalize()
        dep = side.cross(ax).normalized()
        verts = []
        for t in (0, length):
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                verts.append(tuple(a + ax * t + side * (sx * w / 2) + dep * (sy * d / 2)))
        faces = [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        self.poly(mat, verts, faces, uv)

    def prism(self, mat, p0, r0, p1, r1, seg=12, caps=True, smooth=True, uv=1.0):
        a, b = Vector(p0), Vector(p1)
        ax = (b - a).normalized()
        ref = Vector((1, 0, 0)) if abs(ax.x) < 0.9 else Vector((0, 0, 1))
        u = ax.cross(ref).normalized()
        v = ax.cross(u).normalized()
        verts = []
        for c, r in ((a, r0), (b, r1)):
            for i in range(seg):
                t = TAU * i / seg
                verts.append(tuple(c + u * (math.cos(t) * r) + v * (math.sin(t) * r)))
        faces = [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)]
        self.poly(mat, verts, faces, uv, smooth=smooth)
        if caps:
            n = len(verts)
            self.poly(mat, verts, [tuple(reversed(range(seg))), tuple(range(seg, 2 * seg))], uv)

    def extrude(self, mat, profile, origin, U, V, W, depth, uv=1.0):
        """Extrude a 2D profile [(u, v)] laid out on origin + u*U + v*V along W by depth."""
        o, U, V, W = Vector(origin), Vector(U), Vector(V), Vector(W)
        n = len(profile)
        verts = [tuple(o + U * p[0] + V * p[1]) for p in profile]
        verts += [tuple(o + U * p[0] + V * p[1] + W * depth) for p in profile]
        faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
        faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        self.poly(mat, verts, faces, uv)

    def blob(self, mat, c, s, rot, base):
        """Instance a unit mesh (verts, faces) at c with scale s and rotation matrix."""
        verts = [tuple(Vector(c) + rot @ Vector((p[0] * s[0], p[1] * s[1], p[2] * s[2]))) for p in base[0]]
        self.poly(mat, verts, base[1], 0.3, smooth=True)

    def emit(self, coll, mats, bevel=0.0, smooth_angle=0.6):
        objs = []
        for mat, b in self.parts.items():
            if not b["f"]:
                continue
            me = bpy.data.meshes.new(f"{self.name}-{mat}")
            me.from_pydata([to_bl(p) for p in b["v"]], [], b["f"])
            uvl = me.uv_layers.new(name="UVMap")
            flat = [c for uvp in b["uv"] for c in uvp]
            uvl.data.foreach_set("uv", flat)
            me.polygons.foreach_set("use_smooth", b["smooth"])
            me.validate(clean_customdata=False)
            me.update()
            if not mat.startswith("Screen"):  # the two-sided screen keeps its authored winding
                bm = bmesh.new()
                bm.from_mesh(me)
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
                bm.to_mesh(me)
                bm.free()
            me.materials.append(mats[mat])
            ob = bpy.data.objects.new(me.name, me)
            coll.objects.link(ob)
            if bevel > 0 and not mat.startswith(("Glass", "Light", "Crystal", "Flora")):
                mod = ob.modifiers.new("Bevel", "BEVEL")
                mod.width = bevel
                mod.segments = 1
                mod.limit_method = "ANGLE"
                mod.angle_limit = math.radians(35)
                mod.use_clamp_overlap = True
                try:
                    mod.harden_normals = True
                except Exception:
                    pass
            objs.append(ob)
        return objs


def icosphere(subdiv):
    """Unit icosphere (verts, faces) without bpy.ops."""
    t = (1 + 5 ** 0.5) / 2
    v = [(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t),
         (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)]
    v = [tuple(c / math.sqrt(sum(x * x for x in p)) for c in p) for p in v]
    f = [(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2),
         (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5),
         (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]
    for _ in range(subdiv):
        cache = {}
        nf = []

        def mid(a, b):
            key = (min(a, b), max(a, b))
            if key not in cache:
                p = [(v[a][k] + v[b][k]) / 2 for k in range(3)]
                ln = math.sqrt(sum(x * x for x in p))
                v.append(tuple(x / ln for x in p))
                cache[key] = len(v) - 1
            return cache[key]
        for a, b, c in f:
            ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
            nf += [(a, ab, ca), (b, bc, ab), (c, ca, bc), (ab, bc, ca)]
        f = nf
    return v, f


# ----------------------------------------------------------------------------- textures
def _noise(h, w, cy, cx, rng):
    g = rng.random((cy, cx)).astype(np.float32)
    ty = np.arange(h) / h * cy
    tx = np.arange(w) / w * cx
    y0 = np.floor(ty).astype(int)
    x0 = np.floor(tx).astype(int)
    fy = (ty - y0)[:, None]
    fx = (tx - x0)[None, :]
    fy = fy * fy * (3 - 2 * fy)
    fx = fx * fx * (3 - 2 * fx)
    y1, x1 = (y0 + 1) % cy, (x0 + 1) % cx
    a = g[y0][:, x0]
    b = g[y0][:, x1]
    c = g[y1][:, x0]
    d = g[y1][:, x1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(h, w, cy, cx, octaves, seed, gain=0.5):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        out += _noise(h, w, cy * 2 ** o, cx * 2 ** o, rng) * amp
        tot += amp
        amp *= gain
    return out / tot


def _image(name, rgb, non_color=False):
    h, w = rgb.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=False)
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = np.clip(rgb, 0, 1)
    img.pixels.foreach_set(px.ravel())
    if non_color:
        img.colorspace_settings.name = "Non-Color"
    img.pack()
    return img


def _normal_from_height(hgt, strength):
    gy, gx = np.gradient(hgt)
    n = np.dstack((-gx * strength, gy * strength, np.ones_like(hgt)))
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def _srgb_to_lin(c):
    c = np.asarray(c, np.float32)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def tex_marble(res=1024):
    """4.8 m tile: 1.2 m x 0.6 m slabs (joints offset half a slab so they match the app's reflection)."""
    n = fbm(res, res, 4, 4, 5, 11)
    n2 = fbm(res, res, 8, 8, 4, 12)
    x = np.arange(res)[None, :] / res
    y = np.arange(res)[:, None] / res
    vein = np.abs(np.sin((x * 2.0 + y * 1.0 + n * 3.2) * math.pi * 2))
    vein = (1 - vein) ** 14
    fine = (1 - np.abs(np.sin((x * 5 - y * 3 + n2 * 4) * math.pi * 2))) ** 30
    base = np.array([0.86, 0.83, 0.77], np.float32)
    grey = np.array([0.62, 0.60, 0.57], np.float32)
    col = base[None, None] * (0.96 + 0.06 * n2[..., None])
    col = col * (1 - vein[..., None] * 0.35) + grey * vein[..., None] * 0.35
    col = col * (1 - fine[..., None] * 0.18)
    # per-slab tone
    rng = np.random.default_rng(5)
    sx = ((np.arange(res) - res * 0.125) // (res / 4)).astype(int) % 4
    sy = ((np.arange(res) - res * 0.0625) // (res / 8)).astype(int) % 8
    tone = rng.uniform(-0.025, 0.025, (8, 4)).astype(np.float32)
    col = col + tone[sy][:, sx][..., None]
    jx = (np.abs(((np.arange(res) - res * 0.125) % (res / 4))) < 1.6)
    jy = (np.abs(((np.arange(res) - res * 0.0625) % (res / 8))) < 1.6)
    joint = (jx[None, :] | jy[:, None])
    col[joint] *= 0.72
    return _image("T.Marble", col)


def _srgb_to_lin_keep(col):
    # Blender stores byte images as sRGB; pixels are written as linear floats then encoded.
    return _srgb_to_lin(col)


def tex_limestone(res=512):
    n = fbm(res, res, 6, 6, 5, 21)
    pits = (fbm(res, res, 32, 32, 2, 22) > 0.78).astype(np.float32)
    band = 0.5 + 0.5 * np.sin((np.arange(res)[:, None] / res * 9 + n * 1.5) * math.pi * 2)
    base = np.array([0.84, 0.79, 0.69], np.float32)
    col = base * (0.93 + 0.08 * n[..., None] + 0.03 * band[..., None]) * (1 - pits[..., None] * 0.18)
    hgt = n * 0.4 - pits * 0.6
    return _image("T.Limestone", col), _image("N.Limestone", _normal_from_height(hgt, 6), True)


def tex_basalt(res=512):
    n = fbm(res, res, 8, 8, 5, 31)
    sp = fbm(res, res, 64, 64, 2, 32)
    base = np.array([0.30, 0.29, 0.27], np.float32)
    col = base * (0.85 + 0.25 * n[..., None]) + (sp[..., None] > 0.72) * 0.05
    return _image("T.Basalt", col), _image("N.Basalt", _normal_from_height(n * 0.6 + sp * 0.4, 4), True)


def tex_oak(res=512):
    """Grain runs along u. Tile covers 1.2 m."""
    warp = fbm(res, res, 3, 2, 4, 41)
    y = np.arange(res)[:, None] / res
    rings = np.sin((y * 46 + warp * 6) * math.pi * 2) * 0.5 + 0.5
    rings = rings ** 3
    fibre = fbm(res, res, 128, 6, 2, 42)
    base = np.array([0.87, 0.75, 0.58], np.float32)
    dark = np.array([0.72, 0.58, 0.41], np.float32)
    t = (rings * 0.55 + fibre * 0.45)[..., None]
    col = base * (1 - t) + dark * t
    col = col * (0.95 + 0.08 * warp[..., None])
    col = np.transpose(col, (1, 0, 2)).copy()  # grain along u
    hgt = np.transpose(rings * 0.5 + fibre * 0.5)
    return _image("T.Oak", col), _image("N.Oak", _normal_from_height(hgt, 2.5), True)


def tex_linen(res=256):
    x = np.arange(res)[None, :]
    y = np.arange(res)[:, None]
    weave = 0.5 + 0.25 * np.sin(x * math.pi / 2) + 0.25 * np.sin(y * math.pi / 2)
    n = fbm(res, res, 16, 16, 3, 51)
    base = np.array([0.93, 0.90, 0.84], np.float32)
    col = base * (0.92 + 0.06 * weave[..., None] + 0.05 * n[..., None])
    return _image("T.Linen", col), _image("N.Linen", _normal_from_height(weave * 0.6 + n * 0.4, 1.5), True)


def tex_ribbons(w=256, h=768, flip=1):
    """Stained-glass ribbons with leading (one panel)."""
    yy = np.arange(h)[:, None] / h
    xx = np.arange(w)[None, :] / w
    field = np.array([0.90, 0.92, 0.95], np.float32)
    col = np.broadcast_to(field, (h, w, 3)).copy()
    hues = [(0.79, 0.72, 0.92), (0.66, 0.85, 0.90), (0.95, 0.78, 0.84), (0.91, 0.86, 0.70),
            (0.72, 0.88, 0.81), (0.85, 0.77, 0.94)]
    lead = np.zeros((h, w), bool)
    for band in range(6):
        phase = band * 0.9
        cx = 0.5 + 0.38 * np.sin(yy * 5.2 * flip + phase) * np.cos(yy * 1.7 + band)
        half = 0.07 + 0.02 * np.sin(yy * 9 + band)
        d = np.abs(xx - cx)
        inside = d < half
        c0 = np.array(hues[band % 6], np.float32)
        c1 = np.array(hues[(band + 2) % 6], np.float32)
        grad = c0 * (1 - yy[..., None]) + c1 * yy[..., None]
        col = np.where(inside[..., None], grad * 0.85 + col * 0.15, col)
        lead |= np.abs(d - half) < 0.008
    col[lead] = (0.24, 0.21, 0.19)
    edge = (xx < 0.02) | (xx > 0.98) | (yy < 0.006) | (yy > 0.994)
    col[np.broadcast_to(edge, (h, w))] = (0.24, 0.21, 0.19)
    return _image(f"T.Ribbons{'A' if flip > 0 else 'B'}", col)


# ----------------------------------------------------------------------------- materials
def _bsdf(mat):
    nt = mat.node_tree
    b = nt.nodes.get("Principled BSDF")
    if b is None:
        b = nt.nodes.new("ShaderNodeBsdfPrincipled")
        out = nt.nodes.get("Material Output") or nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(b.outputs[0], out.inputs[0])
    return b


def material(name, color, rough=0.5, metal=0.0, tex=None, normal=None, nstrength=0.6,
             emission=None, estrength=0.0, transmission=0.0, alpha=1.0, ior=1.45, coat=0.0,
             emission_tex=False):
    mat = bpy.data.materials.new(name)
    try:
        mat.use_nodes = True
    except Exception:
        pass
    b = _bsdf(mat)
    nt = mat.node_tree
    b.inputs["Base Color"].default_value = (*_srgb_to_lin(color[:3]).tolist(), 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["IOR"].default_value = ior
    if tex is not None:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = tex
        nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
        if emission_tex:
            nt.links.new(t.outputs["Color"], b.inputs["Emission Color"])
            b.inputs["Emission Strength"].default_value = estrength
    if normal is not None:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = normal
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nm.inputs["Strength"].default_value = nstrength
        nt.links.new(t.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], b.inputs["Normal"])
    if emission is not None:
        b.inputs["Emission Color"].default_value = (*_srgb_to_lin(emission).tolist(), 1)
        b.inputs["Emission Strength"].default_value = estrength
    if transmission > 0:
        b.inputs["Transmission Weight"].default_value = transmission
    if coat > 0:
        b.inputs["Coat Weight"].default_value = coat
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    mat.diffuse_color = (*_srgb_to_lin(color[:3]).tolist(), 1)
    return mat
