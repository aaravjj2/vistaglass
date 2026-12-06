"""Vistaglass pavilion, round 09: wedding interior.

140 guests: two symmetrical sections of ten seven-seat oak pews either side of a 2.0 m aisle, a raised
three-step marble dais with an oak altar table, a large floral arch framing the cross, lantern-lined
aisle, three crystal chandeliers. Flower heads are layered rose/peony meshes, not icospheres.
"""
import math
import random
from mathutils import Matrix, Vector
from pv_arch import FL, L, W, TIE_Y, lantern
from pv_lib import icosphere, TAU

PEW_ROWS = [-5.25 + i * 0.95 for i in range(10)]
SEATS = 7
PEW_X0, PEW_X1 = 1.0, 4.7          # pew extent from the aisle to the wall side, per section
AISLE_LANTERN_X = 0.84
DAIS = dict(front=5.35, back=8.98, tread=0.36, rise=0.15, width=7.2)
DAIS_TOP = FL + DAIS["rise"] * 3


def rose_mesh(n=8):
    """A layered open rose / garden-rose head: scalloped petal rings around a cupped centre, ~100 tris.
    Unit radius about 1, top facing +y."""
    rings = [  # (radius, height, scallop depth, phase)
        (0.16, 0.36, 0.0, 0.0),
        (0.40, 0.40, 0.18, 0.0),
        (0.66, 0.30, 0.16, 0.5),
        (0.92, 0.16, 0.12, 0.0),
        (0.80, -0.06, 0.08, 0.5),
        (0.42, -0.30, 0.0, 0.0),
    ]
    verts = [(0.0, 0.30, 0.0)]
    for r, y, sc, ph in rings:
        for i in range(n):
            a = TAU * (i + ph) / n
            k = 1 + sc * math.cos(5 * a + ph * 2)
            verts.append((math.cos(a) * r * k, y + sc * 0.25 * math.cos(5 * a), math.sin(a) * r * k))
    verts.append((0.0, -0.38, 0.0))
    faces = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
    for j in range(len(rings) - 1):
        a0, b0 = 1 + j * n, 1 + (j + 1) * n
        for i in range(n):
            i1 = (i + 1) % n
            faces.append((a0 + i, a0 + i1, b0 + i1, b0 + i))
    last, bottom = 1 + (len(rings) - 1) * n, len(verts) - 1
    faces += [(last + i, last + (i + 1) % n, bottom) for i in range(n)]
    return verts, faces


def leaf_mesh():
    """A pointed leaf with a raised midrib (4 tris), lying in the xz plane, base at the origin."""
    v = [(0, 0, 0), (0.45, 0.05, 0.3), (1.0, 0.0, 0.0), (0.45, 0.05, -0.3), (0.5, 0.11, 0.0)]
    return v, [(0, 4, 1), (1, 4, 2), (0, 3, 4), (4, 3, 2)]


BLOOM = rose_mesh()
BUD = icosphere(1)
LEAF = leaf_mesh()
BLOOMS = ("Flora.Ivory", "Flora.Ivory", "Flora.Cream", "Flora.Blush", "Flora.Ivory", "Flora.Blush")


def facing(direction, spin):
    """Rotation turning +y toward direction, spun about it."""
    d = Vector(direction)
    if d.length < 1e-6:
        d = Vector((0, 1, 0))
    d.normalize()
    return Vector((0, 1, 0)).rotation_difference(d).to_matrix() @ Matrix.Rotation(spin, 3, "Y")


def florals(g, rng, clusters, leaf_mat="Flora.Leaf"):
    """Domed arrangements: rose heads facing outward from the dome, buds between, leaves tucked under."""
    for c in clusters:
        x, y, z, r, count = c[:5]
        spread = c[5] if len(c) > 5 else 1.0
        for _ in range(int(count * 1.25)):
            a = rng.random() * TAU
            v = math.sqrt(rng.random())
            rr = r * (0.6 + 0.4 * rng.random())
            off = Vector((math.cos(a) * v * rr * spread, math.sqrt(max(0.0, 1 - v * v)) * rr * 0.8, math.sin(a) * v * rr))
            p = (x + off.x, y + off.y, z + off.z)
            out = Vector((off.x, off.y + r * 0.35, off.z))
            s = r * (0.14 + rng.random() * 0.10)
            g.blob(rng.choice(BLOOMS), p, (s, s * 0.9, s), facing(out, rng.random() * TAU), BLOOM)
            if rng.random() < 0.3:
                bs = s * 0.3
                q = (p[0] + (rng.random() - 0.5) * s * 2.4, p[1] + s * 0.2, p[2] + (rng.random() - 0.5) * s * 2.4)
                g.blob("Flora.Blush" if rng.random() < 0.5 else "Flora.Cream", q, (bs, bs * 1.25, bs), Matrix.Identity(3), BUD)
            if rng.random() < 0.7:
                q = (p[0] + (rng.random() - 0.5) * r * 0.4, p[1] - r * (0.12 + rng.random() * 0.25), p[2] + (rng.random() - 0.5) * r * 0.4)
                ls = s * (1.3 + rng.random() * 0.7)
                yaw = math.atan2(off.z, off.x) + (rng.random() - 0.5) * 0.8
                rot = Matrix.Rotation(-yaw, 3, "Y") @ Matrix.Rotation(-0.35 - rng.random() * 0.4, 3, "Z")
                g.blob(leaf_mat, q, (ls, ls, ls * 0.8), rot, LEAF)


def pews(g, frame):
    """Seven-seat oak pews: shaped end panels, a seat rail, individual cream seat and back cushions,
    a sloped back with a rounded top rail, a book ledge and a kneeler stretcher."""
    end_profile = [(-0.30, 0.0), (0.24, 0.0), (0.24, 0.06), (0.20, 0.09), (0.20, 0.43), (0.25, 0.50), (0.24, 0.60),
                   (0.12, 0.65), (-0.06, 0.63), (-0.17, 0.70), (-0.23, 0.97), (-0.31, 0.99)]
    length = PEW_X1 - PEW_X0
    inner = length - 0.14
    seat = inner / SEATS
    for row, z in enumerate(PEW_ROWS):
        for side in (-1, 1):
            xc = side * (PEW_X0 + PEW_X1) / 2
            g.box("Timber.Oak", (xc, FL + 0.425, z + 0.01), (inner, 0.05, 0.42), uv=-1.2)
            g.box("Timber.Oak", (xc, FL + 0.715, z - 0.222), (inner, 0.46, 0.035), rot=(-0.12, 0, 0), uv=-1.2)
            g.prism("Timber.Oak", (xc - inner / 2, FL + 0.955, z - 0.262), 0.03, (xc + inner / 2, FL + 0.955, z - 0.262), 0.03, seg=10, uv=1.2)
            g.box("Timber.Oak", (xc, FL + 0.37, z + 0.2), (inner, 0.09, 0.03), uv=-1.2)
            g.box("Timber.Oak", (xc, FL + 0.09, z - 0.12), (inner, 0.06, 0.05), uv=-1.2)
            # book ledge on the back of the pew (faces the row behind)
            g.box("Timber.Oak", (xc, FL + 0.80, z - 0.32), (inner, 0.025, 0.11), uv=-1.2)
            g.box("Timber.Oak", (xc, FL + 0.825, z - 0.37), (inner, 0.05, 0.015), uv=-1.2)
            for k in range(SEATS):
                sx = xc - inner / 2 + seat * (k + 0.5)
                g.box("Fabric.Cushion", (sx, FL + 0.475, z + 0.02), (seat - 0.03, 0.055, 0.37), uv=0.3)
                g.box("Fabric.Cushion", (sx, FL + 0.70, z - 0.19), (seat - 0.05, 0.30, 0.035), rot=(-0.12, 0, 0), uv=0.3)
            for dx in (-length / 2, length / 2 - 0.07):
                g.extrude("Timber.Oak", end_profile, (xc + dx, FL, z), (0, 0, 1), (0, 1, 0), (1, 0, 0), 0.07, uv=1.2)
            for k in (2, 5):
                g.box("Timber.Oak", (xc - inner / 2 + seat * k, FL + 0.21, z), (0.05, 0.42, 0.34), uv=1.2)
            # small bronze row plate on the aisle end
            ax = side * (PEW_X0 - 0.004)
            frame.box("Bronze.Champagne", (ax, FL + 0.80, z - 0.25), (0.006, 0.06, 0.07))


def aisle(g, frame, glass, lights, rng):
    zf, zb = -8.6, DAIS["front"] - 0.05
    g.box("Fabric.Runner", (0, FL + 0.006, (zf + zb) / 2), (1.2, 0.012, zb - zf), uv=0.6)
    for x in (-0.6, 0.6):
        g.box("Brass.Polished", (x, FL + 0.007, (zf + zb) / 2), (0.018, 0.012, zb - zf))
    for _ in range(300):
        x = (rng.random() * 2 - 1) * 0.56
        z = zf + 0.2 + rng.random() * (zb - zf - 0.4)
        if abs(x) < 0.32 and rng.random() < 0.8:
            continue
        a = rng.random() * TAU
        g.box("Flora.Blush" if rng.random() < 0.5 else "Flora.Ivory", (x, FL + 0.014, z), (0.032, 0.003, 0.026), rot=(0, a, 0))
    clusters = []
    for i, z in enumerate(PEW_ROWS):
        for side in (-1, 1):
            lantern(frame, glass, lights, side * AISLE_LANTERN_X, FL, z, 1.0 if i % 2 == 0 else 0.86)
            if i % 2 == 0:
                ux, uz = side * 0.88, z + 0.435
                g.prism("Ceramic.Urn", (ux, FL, uz), 0.08, (ux, FL + 0.40, uz), 0.12, seg=20)
                g.prism("Ceramic.Urn", (ux, FL + 0.40, uz), 0.13, (ux, FL + 0.43, uz), 0.13, seg=20)
                clusters.append((ux, FL + 0.44, uz, 0.26, 26))
            else:
                # a posy and ribbon tails on the aisle end of the pew
                clusters.append((side * 0.97, FL + 0.86, z - 0.22, 0.11, 8))
                for dz in (-0.03, 0.03):
                    g.box("Fabric.Linen", (side * 0.985, FL + 0.62, z - 0.22 + dz), (0.012, 0.36, 0.035), rot=(0.05, 0, 0))
    florals(g, rng, clusters)


def floral_arch(g, frame, rng):
    """A ceremony arch behind the altar: a slim bronze hoop dressed in roses, fuller at the feet and
    tapering over the crown so the cross stays framed inside it."""
    z, R, top = 8.5, 2.3, DAIS_TOP + 2.0
    path = [(-R, DAIS_TOP + 0.02 + (top - DAIS_TOP) * k / 6) for k in range(6)]
    path += [(-R * math.cos(math.pi * k / 24), top + R * math.sin(math.pi * k / 24)) for k in range(25)]
    path += [(R, top - (top - DAIS_TOP) * k / 6) for k in range(1, 7)]
    for (x0, y0), (x1, y1) in zip(path[:-1], path[1:]):
        frame.prism("Bronze.Champagne", (x0, y0, z), 0.022, (x1, y1, z), 0.022, seg=8)
    for sx in (-1, 1):
        frame.box("Bronze.Champagne", (sx * R, DAIS_TOP + 0.03, z), (0.36, 0.06, 0.36))
    clusters = []
    seg = [math.dist(a, b) for a, b in zip(path[:-1], path[1:])]
    length = sum(seg)
    s = 0.0
    while s < length:
        acc, idx = 0.0, 0
        while idx < len(seg) - 1 and acc + seg[idx] < s:
            acc += seg[idx]
            idx += 1
        f = (s - acc) / seg[idx]
        (x0, y0), (x1, y1) = path[idx], path[idx + 1]
        x, y = x0 + (x1 - x0) * f, y0 + (y1 - y0) * f
        h = (y - DAIS_TOP) / (top + R - DAIS_TOP)
        # fuller low on the left and up the right shoulder; light over the crown
        lean = 1.0 + 0.25 * (1 if x > 0 else -1) * min(1.0, h * 1.6)
        r = (0.48 - 0.30 * h) * lean
        clusters.append((x, y - r * 0.35, z + (rng.random() - 0.5) * 0.08, r, int(7 + 17 * (1 - h) * lean), 1.0))
        s += 0.38 if h < 0.75 else 0.5
    # spill of roses and greenery at the feet
    for sx in (-1, 1):
        clusters.append((sx * (R + 0.15), DAIS_TOP + 0.05, z - 0.25, 0.55, 30, 1.2))
        clusters.append((sx * (R - 0.35), DAIS_TOP + 0.02, z - 0.45, 0.32, 18))
    florals(g, rng, clusters)


def dais_and_altar(g, frame, glass, lights, rng):
    for k in range(3):
        front = DAIS["front"] + k * DAIS["tread"]
        h = DAIS["rise"] * (k + 1)
        w = DAIS["width"] - k * 0.3
        g.box("Stone.Marble", (0, FL + h / 2, (front + DAIS["back"]) / 2), (w, h, DAIS["back"] - front), uv=4.8)
        # bronze nosing on each step and a lit reveal under it
        frame.box("Bronze.Champagne", (0, FL + h - 0.006, front + 0.012), (w + 0.01, 0.014, 0.026))
        lights.box("Light.LED", (0, FL + h - 0.03, front - 0.006), (w - 0.08, 0.012, 0.015))
    # oak altar table: thick top with a chamfered edge, shaped trestle ends, stretcher, linen runner
    tz = 7.55
    g.box("Timber.Oak", (0, DAIS_TOP + 0.905, tz), (1.9, 0.07, 0.7), uv=-1.2)
    g.box("Timber.Oak", (0, DAIS_TOP + 0.86, tz), (1.8, 0.03, 0.62), uv=-1.2)
    for sx in (-1, 1):
        g.extrude("Timber.Oak", [(-0.28, 0.0), (0.28, 0.0), (0.28, 0.06), (0.06, 0.12), (0.05, 0.74), (0.24, 0.84),
                                 (0.24, 0.87), (-0.24, 0.87), (-0.24, 0.84), (-0.05, 0.74), (-0.06, 0.12), (-0.28, 0.06)],
                  (sx * 0.82 - 0.04, DAIS_TOP, tz), (0, 0, 1), (0, 1, 0), (1, 0, 0), 0.08, uv=1.2)
    g.box("Timber.Oak", (0, DAIS_TOP + 0.2, tz), (1.6, 0.07, 0.06), uv=-1.2)
    frame.box("Bronze.Champagne", (0, DAIS_TOP + 0.2, tz - 0.032), (0.24, 0.05, 0.006))
    g.box("Fabric.Linen", (0, DAIS_TOP + 0.945, tz), (0.62, 0.008, 0.74), uv=0.6)
    g.box("Fabric.Linen", (0, DAIS_TOP + 0.78, tz - 0.374), (0.62, 0.34, 0.008), uv=0.6)
    for sx in (-1, 1):
        g.prism("Glass.Lantern", (sx * 0.62, DAIS_TOP + 0.94, tz + 0.12), 0.07, (sx * 0.62, DAIS_TOP + 1.3, tz + 0.12), 0.075, seg=18)
        lights.prism("Light.Candle", (sx * 0.62, DAIS_TOP + 0.94, tz + 0.12), 0.045, (sx * 0.62, DAIS_TOP + 1.18, tz + 0.12), 0.045, seg=14)
        lights.prism("Light.Flame", (sx * 0.62, DAIS_TOP + 1.19, tz + 0.12), 0.011, (sx * 0.62, DAIS_TOP + 1.24, tz + 0.12), 0.002, seg=6)
    clusters = []
    for sx in (-1, 1):
        x = sx * 1.75
        g.box("Plaster.White", (x, DAIS_TOP + 0.05, tz - 0.2), (0.5, 0.10, 0.5))
        g.prism("Plaster.White", (x, DAIS_TOP + 0.1, tz - 0.2), 0.16, (x, DAIS_TOP + 0.98, tz - 0.2), 0.12, seg=24)
        g.prism("Plaster.White", (x, DAIS_TOP + 0.98, tz - 0.2), 0.24, (x, DAIS_TOP + 1.04, tz - 0.2), 0.24, seg=24)
        clusters.append((x, DAIS_TOP + 1.06, tz - 0.2, 0.46, 46, 1.1))
        clusters.append((sx * 3.25, FL + 0.05, DAIS["front"] - 0.25, 0.3, 22))
    for i in range(5):
        clusters.append((-0.72 + i * 0.36, DAIS_TOP + 0.96, tz, 0.18 + (0.05 if i == 2 else 0), 12))
    florals(g, rng, clusters)
    floral_arch(g, frame, rng)
    for x, z, s in ((-1.5, 6.5, 1.05), (-1.2, 6.35, 0.82), (1.5, 6.5, 1.05), (1.2, 6.35, 0.82)):
        lantern(frame, glass, lights, x, DAIS_TOP, z, s)
    for x in (-3.1, 3.1):
        lantern(frame, glass, lights, x, FL, DAIS["front"] - 0.35, 1.2)


def screen_and_cross(g, lights):
    bottom, top = DAIS_TOP + 0.05, FL + 5.55
    for sx, mat in ((-1, "Screen.RibbonsA"), (1, "Screen.RibbonsB")):
        x0, x1 = sx * 0.36, sx * 1.66
        xc = (x0 + x1) / 2
        lo, hi = min(x0, x1), max(x0, x1)
        vs = [(lo, bottom, 8.94), (hi, bottom, 8.94), (hi, top, 8.94), (lo, top, 8.94)]
        uvs = [(0, 0), (1, 0), (1, 1), (0, 1)]
        # one face toward the nave (-z) and one toward the lake (+z)
        g.poly(mat, vs + vs, [(3, 2, 1, 0), (4, 5, 6, 7)], uvs=uvs + uvs)
        for x in (x0, x1):
            g.box("Bronze.Champagne", (x, (bottom + top) / 2, 8.93), (0.04, top - bottom + 0.04, 0.03))
        for y in (bottom, top):
            g.box("Bronze.Champagne", (xc, y, 8.93), (abs(x1 - x0) + 0.04, 0.04, 0.03))
    c0, c1 = DAIS_TOP + 1.25, top - 0.45
    arm = c1 - (c1 - c0) * 0.28
    g.box("Bronze.Champagne", (0, (c0 + c1) / 2, 8.86), (0.07, c1 - c0, 0.05))
    g.box("Bronze.Champagne", (0, arm, 8.86), (1.25, 0.07, 0.05))
    lights.box("Light.Halo", (0, (c0 + c1) / 2, 8.9), (0.12, c1 - c0 + 0.05, 0.012))
    lights.box("Light.Halo", (0, arm, 8.9), (1.30, 0.12, 0.012))


def ring(g, mat, c, r, tube, seg=48, tseg=6):
    cx, cy, cz = c
    verts, faces = [], []
    for i in range(seg):
        a = TAU * i / seg
        for j in range(tseg):
            b = TAU * j / tseg
            rr = r + math.cos(b) * tube
            verts.append((cx + math.cos(a) * rr, cy + math.sin(b) * tube, cz + math.sin(a) * rr))
    for i in range(seg):
        for j in range(tseg):
            a0, a1 = i * tseg, ((i + 1) % seg) * tseg
            faces.append((a0 + j, a0 + (j + 1) % tseg, a1 + (j + 1) % tseg, a1 + j))
    g.poly(mat, verts, faces, 0.3, smooth=True)


def chandeliers(frame, crystal, lights):
    for z in (-4.5, 0.0, 4.5):
        y0 = 4.62
        frame.prism("Steel.Rod", (0, y0 + 0.55, z), 0.012, (0, TIE_Y - 0.07, z), 0.012, seg=8)
        frame.prism("Brass.Polished", (0, y0 + 0.42, z), 0.03, (0, y0 + 0.58, z), 0.05, seg=14)
        ring(frame, "Brass.Polished", (0, y0 + 0.36, z), 0.42, 0.022)
        ring(frame, "Brass.Polished", (0, y0, z), 0.82, 0.028)
        frame.prism("Brass.Polished", (0, y0 - 0.12, z), 0.03, (0, y0 + 0.42, z), 0.022, seg=12)
        frame.prism("Brass.Polished", (0, y0 - 0.22, z), 0.01, (0, y0 - 0.12, z), 0.07, seg=14)
        for i in range(8):
            a = TAU * i / 8
            frame.span("Brass.Polished", (math.cos(a) * 0.05, y0 + 0.1, z + math.sin(a) * 0.05),
                       (math.cos(a) * 0.80, y0, z + math.sin(a) * 0.80), 0.016, 0.016)
            frame.span("Brass.Polished", (math.cos(a) * 0.05, y0 + 0.4, z + math.sin(a) * 0.05),
                       (math.cos(a) * 0.42, y0 + 0.36, z + math.sin(a) * 0.42), 0.012, 0.012)
        for radius, count, yt, drop, thick in ((0.82, 32, y0 - 0.03, 0.34, 0.026), (0.82, 32, y0 - 0.03, 0.20, 0.02),
                                               (0.42, 20, y0 + 0.33, 0.26, 0.022)):
            for i in range(count):
                a = TAU * (i + (0.5 if drop < 0.25 else 0)) / count
                x, zz = math.cos(a) * radius, z + math.sin(a) * radius
                crystal.prism("Crystal.Drop", (x, yt, zz), thick, (x, yt - drop, zz), 0.002, seg=6, caps=False, smooth=False)
        for i in range(10):
            a = TAU * (i + 0.25) / 10
            x, zz = math.cos(a) * 0.82, z + math.sin(a) * 0.82
            frame.prism("Brass.Polished", (x, y0 + 0.02, zz), 0.04, (x, y0 + 0.06, zz), 0.045, seg=12)
            lights.prism("Light.Candle", (x, y0 + 0.06, zz), 0.022, (x, y0 + 0.21, zz), 0.022, seg=10)
            lights.prism("Light.Flame", (x, y0 + 0.215, zz), 0.009, (x, y0 + 0.255, zz), 0.002, seg=6)


def furnishings(g, frame, glass, lights, rng):
    clusters = []
    for sx in (-1, 1):
        x, z = sx * 3.4, -8.52
        g.box("Timber.Oak", (x, FL + 0.765, z), (1.5, 0.05, 0.44), uv=1.2)
        for dx in (-0.68, 0.68):
            for dz in (-0.17, 0.17):
                g.box("Timber.Oak", (x + dx, FL + 0.37, z + dz), (0.05, 0.74, 0.05), uv=1.2)
        g.box("Timber.Oak", (x, FL + 0.66, z), (1.36, 0.08, 0.36), uv=1.2)
        g.box("Fabric.Linen", (x, FL + 0.794, z), (1.3, 0.008, 0.46), uv=0.6)
        lantern(frame, glass, lights, x + sx * 0.45, FL + 0.79, z, 0.9)
        clusters.append((x - sx * 0.2, FL + 0.82, z, 0.26, 26))
        # potted olive trees at the dais corners
        ox, oz = sx * 4.55, 7.9
        g.box("Stone.Limestone", (ox, FL + 0.3, oz), (0.66, 0.6, 0.66), uv=2.4)
        g.box("Stone.Limestone", (ox, FL + 0.62, oz), (0.72, 0.05, 0.72), uv=2.4)
        pts = [(ox, FL + 0.62, oz), (ox + 0.08, FL + 1.3, oz - 0.05), (ox - 0.04, FL + 1.9, oz + 0.04), (ox + 0.05, FL + 2.3, oz)]
        for (a, b) in zip(pts[:-1], pts[1:]):
            g.prism("Timber.Bark", a, 0.07, b, 0.05, seg=10)
        for bx, by, bz, r in ((0, 2.55, 0, 0.55), (0.35, 2.35, 0.2, 0.4), (-0.3, 2.4, -0.25, 0.42), (0.05, 2.95, 0.05, 0.38)):
            for _ in range(70):
                a = rng.random() * TAU
                v = rng.random() * 2 - 1
                rr = r * (0.6 + 0.4 * rng.random())
                p = (ox + bx + math.cos(a) * math.sqrt(1 - v * v) * rr, FL + by + v * rr * 0.7, oz + bz + math.sin(a) * math.sqrt(1 - v * v) * rr)
                rot = Matrix.Rotation(rng.random() * 6, 3, "X") @ Matrix.Rotation(rng.random() * 6, 3, "Y")
                s = 0.06 + rng.random() * 0.04
                g.blob("Flora.Olive", p, (s * 1.8, s * 0.35, s * 0.8), rot, LEAF)
    florals(g, rng, clusters)


def build(G):
    rng = random.Random(8085)
    pews(G["Pews"], G["Pews"])
    aisle(G["Aisle"], G["Lanterns"], G["Lanterns"], G["Lights"], rng)
    dais_and_altar(G["Altar"], G["Lanterns"], G["Lanterns"], G["Lights"], rng)
    screen_and_cross(G["Screen"], G["Lights"])
    chandeliers(G["Chandeliers"], G["Chandeliers"], G["Lights"])
    furnishings(G["Furnishings"], G["Lanterns"], G["Lanterns"], G["Lights"], rng)
