"""Vistaglass pavilion, round 09: architectural reconstruction (architecture).

Round 09 over 08E: oak glulam trusses (principal rafters, collar, king post, curved knee braces) with
bolted bronze connector plates, oak purlins under a larger glazed upper roof zone, a light champagne-
pewter standing-seam roof with layered fascia, a heavier projecting plinth coping, bronze stair
handrails, a bronze entrance portal with a stone threshold, and ceiling downlight cans.

Scene coordinates: x across, y up, z toward the lake (altar gable at +z, entrance porch at -z).
Grade is y = 0; the plinth cap is 0.54; the nave floor is 0.56.
"""
import math
from mathutils import Vector

W = 5.6            # glass line, half width
L = 9.0            # glass line, half length (gables)
CAP = 0.54         # plinth cap top
FL = 0.56          # finished floor
EAVE = 4.32        # top of the eave beam
RIDGE = 7.82       # top of the rafters at the ridge
BAY = 2.25
RISE = RIDGE - EAVE
RLEN = math.hypot(W, RISE)
S = Vector((-W / RLEN, RISE / RLEN, 0))      # up-slope (right side, x > 0)
N = Vector((RISE / RLEN, W / RLEN, 0))       # roof normal (right side)
RAFTER_D = 0.36
T_SKY = 0.5 * RLEN                           # solid roof below, glazed upper zone above
RAFTER_W = 0.20                              # glulam principal rafter width (along z)
COLLAR_Y = 6.3                               # centre line of the oak collar
TIE_Y = 5.25
TRANSOM = 3.30
HEAD = EAVE - 0.50                           # underside of the eave beam
SILL = FL + 0.12


def roof_pt(t, side=1, off=0.0):
    """Point on the rafter-top plane at slope distance t from the wall line, offset along the normal."""
    p = Vector((W, EAVE, 0)) + S * t + N * off
    return Vector((p.x * side, p.y, 0))


def nrm(side):
    return Vector((N.x * side, N.y, 0))


def rafter_bottom_y(x, depth=RAFTER_D):
    return EAVE + (W - abs(x)) * RISE / W - depth / (W / RLEN)


def at(p, z):
    return (p.x, p.y, z)


# --------------------------------------------------------------------------------- plinth
def plinth(g):
    def platform(x0, x1, z0, z1, faces):
        g.box("Stone.Basalt", ((x0 + x1) / 2, 0.18, (z0 + z1) / 2), (x1 - x0 - 0.1, 0.56, z1 - z0 - 0.1), uv=2.4)
        # A deep limestone coping that oversails the rusticated base, with a slim shadow course beneath it.
        g.box("Stone.Limestone", ((x0 + x1) / 2, 0.48, (z0 + z1) / 2), (x1 - x0 + 0.22, 0.12, z1 - z0 + 0.22), uv=2.4)
        g.box("Stone.Basalt", ((x0 + x1) / 2, 0.405, (z0 + z1) / 2), (x1 - x0 + 0.1, 0.03, z1 - z0 + 0.1), uv=2.4)
        # Two rusticated courses of honed basalt on the exposed faces; the upper course is offset half a block.
        for face in faces:
            along_x = face in ("z-", "z+")
            lo, hi = (x0, x1) if along_x else (z0, z1)
            n = max(1, round((hi - lo) / 0.9))
            step = (hi - lo) / n
            for row, (y0, y1) in enumerate(((-0.08, 0.17), (0.19, 0.44))):
                for i in range(n + row):
                    a = max(lo, lo + (i - 0.5 * row) * step)
                    b = min(hi, lo + (i + 1 - 0.5 * row) * step)
                    if b - a < 0.05:
                        continue
                    mid, size = (a + b) / 2, b - a - 0.018
                    if along_x:
                        zf = z0 - 0.02 if face == "z-" else z1 + 0.02
                        g.box("Stone.Basalt", (mid, (y0 + y1) / 2, zf), (size, y1 - y0, 0.1), uv=2.4)
                    else:
                        xf = x0 - 0.02 if face == "x-" else x1 + 0.02
                        g.box("Stone.Basalt", (xf, (y0 + y1) / 2, mid), (0.1, y1 - y0, size), uv=2.4)

    platform(-6.25, 6.25, -9.95, 9.95, ("x-", "x+", "z+"))
    platform(-4.0, 4.0, -14.2, -9.95, ("x-", "x+", "z-"))

    def steps(edge, direction, width):
        tread, rise = 0.38, 0.155
        for k, top in enumerate((CAP - rise, CAP - 2 * rise)):
            z0 = edge + direction * tread * k
            z1 = z0 + direction * tread
            zc = (z0 + z1) / 2
            g.box("Stone.Basalt", (0, (top - 0.05 - 0.1) / 2, zc), (width - k * 0.0, top - 0.05 + 0.1, tread), uv=2.4)
            g.box("Stone.Limestone", (0, top - 0.025, zc + direction * 0.02), (width + 0.04, 0.05, tread + 0.04), uv=2.4)
            g.box("Light.LED", (0, top - 0.062, z1 + direction * 0.02), (width - 0.12, 0.014, 0.02))
        g.box("Light.LED", (0, CAP - 0.092, edge + direction * 0.065), (width - 0.12, 0.014, 0.02))
        # Cheek blocks either side of the flight.
        for sx in (-1, 1):
            g.box("Stone.Limestone", (sx * (width / 2 + 0.3), (CAP + 0.06) / 2 - 0.02, edge + direction * tread), (0.56, CAP + 0.1, tread * 2 + 0.04), uv=2.4)
            g.box("Stone.Limestone", (sx * (width / 2 + 0.3), CAP + 0.1, edge + direction * tread), (0.62, 0.06, tread * 2 + 0.1), uv=2.4)
        # Bronze nosing strips on each tread edge.
        for k, top in enumerate((CAP, CAP - rise, CAP - 2 * rise)):
            z = edge + direction * (tread * k + 0.02)
            g.box("Bronze.Champagne", (0, top - 0.004 if k else top + 0.006, z), (width - 0.1, 0.012, 0.035))
        return tread, rise

    def handrail(g, edge, direction, width, tread, rise):
        """Bronze handrails inboard of the cheeks: posts on the plinth, mid flight and at grade."""
        h = 0.9
        d = direction
        for sx in (-1, 1):
            x = sx * (width / 2 - 0.16)
            # Rail follows the nosing line (one rise per tread) from a level run on the plinth to grade.
            pts = [(x, CAP + h, edge - d * 0.35), (x, CAP + h, edge), (x, CAP - 3 * rise + h, edge + d * 3 * tread)]
            for a, b in zip(pts[:-1], pts[1:]):
                g.prism("Bronze.Champagne", a, 0.022, b, 0.022, seg=12)
            for u, base in ((-0.35, CAP), (1.5 * tread, CAP - 2 * rise), (3 * tread, CAP - 3 * rise)):
                rail_y = CAP + h - max(0.0, u) / tread * rise
                z = edge + d * u
                g.prism("Bronze.Champagne", (x, base, z), 0.026, (x, rail_y, z), 0.022, seg=12)
                g.prism("Bronze.Champagne", (x, base, z), 0.05, (x, base + 0.02, z), 0.05, seg=16)

    for edge, direction, width in ((10.01, 1, 6.4), (-14.26, -1, 5.6)):
        tread, rise = steps(edge, direction, width)
        handrail(g, edge, direction, width, tread, rise)


# --------------------------------------------------------------------------------- floor
def floor(g):
    g.box("Stone.Marble", (0, FL - 0.012, 0), (2 * W - 0.1, 0.024, 2 * L - 0.1), uv=4.8)
    # A honed basalt border under the glazing line, and a bronze threshold at the entrance.
    for sx in (-1, 1):
        g.box("Stone.Basalt", (sx * (W - 0.05), FL - 0.011, 0), (0.22, 0.024, 2 * L + 0.1), uv=2.4)
    for sz in (-1, 1):
        g.box("Stone.Basalt", (0, FL - 0.011, sz * (L - 0.05)), (2 * W + 0.1, 0.024, 0.22), uv=2.4)
    g.box("Bronze.Champagne", (0, FL + 0.006, -L), (2.3, 0.014, 0.42))
    for z in (-L - 0.18, -L + 0.18):
        g.box("Bronze.Champagne", (0, FL + 0.01, z), (2.3, 0.01, 0.025))


# --------------------------------------------------------------------------------- piers
def corner_piers(g):
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * 5.72, sz * 9.12
            g.box("Stone.Limestone", (x, CAP + 0.18, z), (0.76, 0.36, 0.92), uv=2.4)
            g.box("Stone.Limestone", (x, CAP + 0.39, z), (0.70, 0.06, 0.86), uv=2.4)
            y, h = CAP + 0.42, (HEAD - 0.16) - (CAP + 0.42)
            courses = 6
            for i in range(courses):
                y0 = y + i * h / courses
                g.box("Stone.Limestone", (x, y0 + h / courses / 2, z), (0.62, h / courses - 0.014, 0.78), uv=2.4)
            g.box("Stone.Limestone", (x, HEAD - 0.12, z), (0.70, 0.08, 0.86), uv=2.4)
            g.box("Stone.Limestone", (x, HEAD - 0.04, z), (0.74, 0.08, 0.90), uv=2.4)
            # In-ground uplight on the plinth ledge facing the pier.
            g.prism("Bronze.Dark", (sx * 6.16, CAP - 0.01, sz * 9.12), 0.09, (sx * 6.16, CAP + 0.02, sz * 9.12), 0.09, seg=16)
            g.prism("Light.Lamp", (sx * 6.16, CAP + 0.02, sz * 9.12), 0.06, (sx * 6.16, CAP + 0.026, sz * 9.12), 0.06, seg=16)


# --------------------------------------------------------------------------------- walls
def glazing_bays(frame, glass, spans, plane, fixed, door=None):
    """Two-tier glazing for a run of bays. spans: [(a, b)] along the wall; plane: 'x' or 'z'."""

    def put(mat, along, y, size_along, size_y, depth, offset=0.0):
        if plane == "x":  # long wall at x = fixed, runs along z
            frame_c = (fixed + offset, y, along)
            size = (depth, size_y, size_along)
        else:             # gable at z = fixed, runs along x
            frame_c = (along, y, fixed + offset)
            size = (size_along, size_y, depth)
        (glass if mat.startswith("Glass") else frame).box(mat, frame_c, size)

    out = 1 if fixed > 0 else -1
    for a, b in spans:
        is_door = door is not None and abs((a + b) / 2 - door) < 0.01
        mid = (a + b) / 2
        # slim mullion at mid-bay with an exterior pressure cap
        if not is_door:
            put("Bronze.Champagne", mid, (SILL + HEAD) / 2, 0.07, HEAD - SILL, 0.16)
            put("Bronze.Champagne", mid, (SILL + HEAD) / 2, 0.05, HEAD - SILL, 0.03, out * 0.095)
        put("Bronze.Champagne", mid, TRANSOM, b - a, 0.08, 0.15)
        put("Bronze.Champagne", mid, TRANSOM, b - a, 0.05, 0.03, out * 0.09)
        halves = [(a, b)] if is_door else [(a, mid - 0.035), (mid + 0.035, b)]
        for p, q in halves:
            if not is_door:
                put("Glass.Clear", (p + q) / 2, (SILL + TRANSOM - 0.04) / 2, q - p, TRANSOM - 0.04 - SILL, 0.024)
            put("Glass.Clear", (p + q) / 2, (TRANSOM + 0.04 + HEAD) / 2, q - p, HEAD - TRANSOM - 0.04, 0.024)
        if not is_door:
            put("Bronze.Champagne", mid, FL + 0.06, b - a, 0.12, 0.24)


def long_walls(frame, glass, sconces):
    zs = [-L + i * BAY for i in range(9)]
    for sx in (-1, 1):
        x = sx * W
        for i, z in enumerate(zs[1:-1], start=1):
            # box-section column, 180 x 320
            frame.box("Bronze.Champagne", (x, (SILL + HEAD) / 2, z), (0.32, HEAD - SILL, 0.18))
            frame.box("Bronze.Champagne", (x, FL + 0.06, z), (0.36, 0.12, 0.24))
            # bracket sconce on the inner face
            xi = x - sx * 0.18
            sconces.box("Bronze.Champagne", (xi - sx * 0.01, 3.0, z), (0.02, 0.34, 0.12))
            sconces.span("Bronze.Champagne", (xi, 2.98, z), (xi - sx * 0.16, 2.98, z), 0.025, 0.025)
            sconces.prism("Glass.Lantern", (xi - sx * 0.18, 2.86, z), 0.065, (xi - sx * 0.18, 3.14, z), 0.075, seg=16)
            sconces.prism("Light.Lamp", (xi - sx * 0.18, 2.90, z), 0.035, (xi - sx * 0.18, 3.08, z), 0.035, seg=10)
        spans = [(max(zs[i], -8.73) + (0.09 if i > 0 else 0), min(zs[i + 1], 8.73) - (0.09 if i < 7 else 0)) for i in range(8)]
        glazing_bays(frame, glass, spans, "x", x)
        # eave beam
        frame.box("Bronze.Champagne", (x, EAVE - 0.25, 0), (0.26, 0.50, 2 * L + 0.9))
        frame.box("Light.LED", (x - sx * 0.14, EAVE - 0.03, 0), (0.025, 0.02, 2 * L - 0.4))


def gables(frame, glass, screen):
    posts = [-5.41, -4.48, -3.36, -2.24, -1.12, 0.0, 1.12, 2.24, 3.36, 4.48, 5.41]
    for sz in (-1, 1):
        z = sz * L
        entrance = sz < 0
        # primary posts at the door jambs and quarter points; mullions are drawn by glazing_bays
        for x in (-3.36, -1.12, 1.12, 3.36):
            frame.box("Bronze.Champagne", (x, (SILL + HEAD) / 2, z), (0.18, HEAD - SILL, 0.32))
        for x in (-4.48, -2.24, 2.24, 4.48) + ((0.0,) if not entrance else ()):
            frame.box("Bronze.Champagne", (x, (SILL + HEAD) / 2, z), (0.08, HEAD - SILL, 0.18))
        spans = []
        for a, b in zip(posts[:-1], posts[1:]):
            spans.append((a + 0.06, b - 0.06))
        # glazing between every post (no mid mullion: posts are already at 1.12 m centres)
        for a, b in spans:
            door = entrance and abs((a + b) / 2) < 1.2
            if door:
                glass.box("Glass.Clear", ((a + b) / 2, (TRANSOM + 0.04 + HEAD) / 2, z), (b - a, HEAD - TRANSOM - 0.04, 0.024))
                frame.box("Bronze.Champagne", ((a + b) / 2, TRANSOM, z), (b - a, 0.12, 0.2))
                continue
            glass.box("Glass.Clear", ((a + b) / 2, (SILL + TRANSOM - 0.04) / 2, z), (b - a, TRANSOM - 0.04 - SILL, 0.024))
            glass.box("Glass.Clear", ((a + b) / 2, (TRANSOM + 0.04 + HEAD) / 2, z), (b - a, HEAD - TRANSOM - 0.04, 0.024))
            frame.box("Bronze.Champagne", ((a + b) / 2, TRANSOM, z), (b - a, 0.08, 0.15))
            frame.box("Bronze.Champagne", ((a + b) / 2, FL + 0.06, z), (b - a, 0.12, 0.24))
        # gable tie beam continuing the eave beam
        frame.box("Bronze.Champagne", (0, EAVE - 0.25, z), (2 * W + 0.26, 0.50, 0.26))
        # triangular gable: king post, mullions at 1.12 m, a horizontal glazing bar
        for x in posts[1:-1]:
            top = rafter_bottom_y(x, 0.40)
            if top <= EAVE + 0.05:
                continue
            wdt = 0.16 if x == 0 else 0.07
            frame.box("Bronze.Champagne", (x, (EAVE + top) / 2, z), (wdt, top - EAVE, 0.16 if x else 0.22))
        bar_y = 5.9
        xb = W - (bar_y - EAVE + 0.4 / (W / RLEN)) * W / RISE
        frame.box("Bronze.Champagne", (0, bar_y, z), (2 * xb, 0.07, 0.14))
        edges = [-W] + posts[1:-1] + [W]
        for a, b in zip(edges[:-1], edges[1:]):
            a2, b2 = a + 0.04, b - 0.04
            ya, yb = rafter_bottom_y(a2, 0.40), rafter_bottom_y(b2, 0.40)
            if max(ya, yb) <= EAVE + 0.02:
                continue
            x_eave = W - (0.40 / (W / RLEN)) * W / RISE   # where the gable rafter soffit meets the tie
            if ya < EAVE:
                a2, ya = math.copysign(x_eave, a2), EAVE
            if yb < EAVE:
                b2, yb = math.copysign(x_eave, b2), EAVE
            prof = [(a2, EAVE), (b2, EAVE), (b2, yb - 0.02), (a2, ya - 0.02)]
            glass.extrude("Glass.Clear", prof, (0, 0, z - 0.012), (1, 0, 0), (0, 1, 0), (0, 0, 1), 0.024)


def doors(g):
    """Bronze-framed glass double doors, folded right back against the entrance gable under the porch
    so the aisle, the guided camera walk and the nave look-around stay clear."""
    b = math.radians(175)
    for side in (-1, 1):
        # hinged on the outer corner of each jamb, swinging out onto the porch
        hinge = Vector((side * 1.22, 0, -L - 0.24))
        phi = (math.pi - b) if side > 0 else b
        d = Vector((-side * math.cos(b), 0, -math.sin(b)))
        leaf, h = 1.0, TRANSOM - 0.06 - FL

        def part(mat, u, y, su, sy, sz):
            c = hinge + d * u
            g.box(mat, (c.x, y, c.z), (su, sy, sz), rot=(0, phi, 0))
        part("Bronze.Champagne", 0.04, FL + h / 2, 0.08, h, 0.05)
        part("Bronze.Champagne", leaf - 0.04, FL + h / 2, 0.08, h, 0.05)
        part("Bronze.Champagne", leaf / 2, FL + h - 0.05, leaf, 0.10, 0.05)
        part("Bronze.Champagne", leaf / 2, FL + 0.11, leaf, 0.20, 0.05)
        part("Bronze.Champagne", leaf / 2, FL + 1.05, leaf, 0.04, 0.05)
        part("Glass.Clear", leaf / 2, FL + (0.21 + h - 0.1) / 2, leaf - 0.16, h - 0.31, 0.02)
        # long pull handle on both faces
        c = hinge + d * (leaf - 0.14)
        n = Vector((-d.z, 0, d.x))
        for s in (-1, 1):
            p = c + n * (0.07 * s)
            g.prism("Brass.Polished", (p.x, FL + 0.75, p.z), 0.016, (p.x, FL + 2.05, p.z), 0.016, seg=10)
            for y in (FL + 0.85, FL + 1.95):
                q = c + n * (0.035 * s)
                g.span("Brass.Polished", (q.x, y, q.z), (p.x, y, p.z), 0.02, 0.02)
    # door frame: heavier jambs and head
    for x in (-1.12, 1.12):
        g.box("Bronze.Champagne", (x, (FL + TRANSOM) / 2, -L), (0.2, TRANSOM - FL, 0.34))
    # Exterior portal: projecting bronze pilasters that frame the opening and the folded-back leaves, a
    # stepped head over the leaves with a slim lit reveal, and a honed limestone threshold slab.
    zp = -L - 0.22
    for sx in (-1, 1):
        g.box("Bronze.Champagne", (sx * 2.37, (CAP + TRANSOM + 0.18) / 2, zp), (0.14, TRANSOM + 0.18 - CAP, 0.12))
        g.box("Bronze.Champagne", (sx * 2.47, (CAP + TRANSOM + 0.28) / 2, zp + 0.02), (0.06, TRANSOM + 0.28 - CAP, 0.16))
        g.box("Stone.Limestone", (sx * 2.40, CAP + 0.06, zp), (0.3, 0.12, 0.24), uv=2.4)
    g.box("Bronze.Champagne", (0, TRANSOM + 0.10, zp), (4.88, 0.16, 0.12))
    g.box("Bronze.Champagne", (0, TRANSOM + 0.24, zp + 0.02), (5.0, 0.06, 0.16))
    g.box("Light.LED", (0, TRANSOM + 0.015, zp - 0.02), (4.5, 0.012, 0.02))
    g.box("Stone.Limestone", (0, CAP + 0.012, -L - 0.5), (2.9, 0.024, 0.56), uv=2.4)


# --------------------------------------------------------------------------------- roof
def plate(g, cx, cy, z, sx, sy, bolts, faces=(-1, 1), w=RAFTER_W):
    """Bolted bronze flitch plates on both faces of a glulam member at (cx, cy, z)."""
    for f in faces:
        zf = z + f * (w / 2 + 0.006)
        g.box("Bronze.Champagne", (cx, cy, zf), (sx, sy, 0.012))
        for bx, by in bolts:
            g.prism("Bronze.Champagne", (cx + bx, cy + by, zf), 0.022, (cx + bx, cy + by, zf + f * 0.022), 0.02, seg=8)


def knee_plate_profile(side):
    pts = [(W - 0.12, HEAD - 0.42), (W - 0.12, EAVE + 0.02),
           (W - 0.78, rafter_bottom_y(W - 0.78) + 0.18), (W - 0.86, rafter_bottom_y(W - 0.86) - 0.02),
           (W - 0.40, HEAD - 0.30)]
    pts = [(p[0] * side, p[1]) for p in pts]
    return pts if side > 0 else list(reversed(pts))


def roof(structure, ceiling, cover, glass, lights):
    """Oak glulam trusses at every 2.25 m bay under a champagne standing-seam roof and a glazed upper zone."""
    zs = [-L + i * BAY for i in range(9)]
    t_end = RLEN - 0.13 / (W / RLEN)
    up = (0, 1, 0)
    x_collar = W - (COLLAR_Y + 0.14 - EAVE + RAFTER_D / (W / RLEN)) * W / RISE   # collar top meets rafter soffit
    for side in (-1, 1):
        n = nrm(side)
        for i, z in enumerate(zs):
            end = i in (0, 8)
            w, d = (0.24, 0.40) if end else (RAFTER_W, RAFTER_D)
            # principal rafter in laminated oak, eave to ridge
            a = roof_pt(-0.1, side, -d / 2)
            b = roof_pt(t_end, side, -d / 2)
            structure.span("Timber.Glulam", at(a, z), at(b, z), w, d, up=tuple(n), uv=-1.0)
            if end:
                continue
            # curved glulam knee brace from the column head into the rafter
            A = (W - 0.15, HEAD - 0.62)
            C = (W - 1.3, rafter_bottom_y(W - 1.3) + 0.01)
            Q = (W - 0.62, HEAD + 0.06)
            pts = []
            for k in range(11):
                t = k / 10
                pts.append(((1 - t) ** 2 * A[0] + 2 * (1 - t) * t * Q[0] + t * t * C[0],
                            (1 - t) ** 2 * A[1] + 2 * (1 - t) * t * Q[1] + t * t * C[1]))
            prof = [(W - 0.15, rafter_bottom_y(W - 0.15) + 0.02)] + pts
            prof = [(p[0] * side, p[1]) for p in prof]
            if side < 0:
                prof = list(reversed(prof))
            structure.extrude("Timber.Glulam", prof, (0, 0, z - 0.075), (1, 0, 0), (0, 1, 0), (0, 0, 1), 0.15, uv=1.0)
            # knee connector: shaped bronze plates over the column head, brace and rafter foot, bolted through
            for f in (-1, 1):
                z0 = z - RAFTER_W / 2 - 0.018 if f < 0 else z + RAFTER_W / 2 + 0.006
                structure.extrude("Bronze.Champagne", knee_plate_profile(side), (0, 0, z0), (1, 0, 0), (0, 1, 0), (0, 0, 1), 0.012)
                for bx, by in ((0.25, HEAD - 0.25), (0.25, EAVE - 0.12), (0.5, EAVE - 0.02), (0.62, rafter_bottom_y(W - 0.62) + 0.08)):
                    zf = z + f * (RAFTER_W / 2 + 0.018)
                    structure.prism("Bronze.Champagne", (side * (W - bx), by, zf), 0.024, (side * (W - bx), by, zf + f * 0.02), 0.02, seg=8)
            # collar joint plates on the rafter faces
            plate(structure, side * (x_collar - 0.05), COLLAR_Y + 0.02, z, 0.42, 0.40,
                  ((-0.12, -0.1), (0.12, -0.1), (-0.12, 0.1), (0.12, 0.1)))
        # ridge: laminated oak ridge beam
        if side > 0:
            structure.box("Timber.Glulam", (0, RIDGE - 0.24, 0), (0.26, 0.48, 2 * L + 0.5), uv=-1.0)
        # oak ceiling boards on the rafters below the glazed zone, continuing out as the eave soffit
        t = -0.78
        while t < T_SKY - 0.05:
            p = roof_pt(t + 0.045, side, 0.0125)
            ceiling.span("Timber.Oak", at(p, -L - 0.42), at(p, L + 0.42), 0.09, 0.025, up=tuple(n), uv=-1.2)
            t += 0.11
        # insulated deck: its underside shows in the board gaps, its top carries the standing-seam roof
        cover.extrude("Metal.Roof",
                      [tuple(roof_pt(-0.80, side, 0.03))[:2], tuple(roof_pt(T_SKY, side, 0.03))[:2],
                       tuple(roof_pt(T_SKY, side, 0.25))[:2], tuple(roof_pt(-0.80, side, 0.25))[:2]],
                      (0, 0, -L - 0.45), (1, 0, 0), (0, 1, 0), (0, 0, 1), 2 * L + 0.9)
        zz = -L - 0.3
        while zz <= L + 0.3:
            a = roof_pt(-0.80, side, 0.27)
            b = roof_pt(T_SKY - 0.06, side, 0.27)
            cover.span("Metal.Roof", at(a, zz), at(b, zz), 0.028, 0.05, up=tuple(n))
            zz += 0.45
        # layered eave: deck edge, champagne fascia, bronze drip band and a box gutter with a bronze lip
        f = roof_pt(-0.80, side, 0.14)
        cover.box("Metal.Roof", (f.x + side * 0.02, f.y - 0.02, 0), (0.05, 0.34, 2 * L + 0.95))
        cover.box("Bronze.Champagne", (f.x + side * 0.05, f.y - 0.21, 0), (0.05, 0.07, 2 * L + 0.97))
        cover.box("Metal.Roof", (f.x + side * 0.15, f.y - 0.12, 0), (0.18, 0.16, 2 * L + 0.95))
        cover.box("Bronze.Champagne", (f.x + side * 0.245, f.y - 0.045, 0), (0.015, 0.03, 2 * L + 0.97))
        for sz in (-1, 1):
            cover.prism("Bronze.Champagne", (side * 6.2, CAP, sz * 9.75), 0.05, (side * 6.2, f.y - 0.18, sz * 9.75), 0.05, seg=12)
            cover.span("Bronze.Champagne", (side * 6.2, f.y - 0.18, sz * 9.75), (f.x + side * 0.13, f.y - 0.16, sz * 9.6), 0.08, 0.08)
        for zc in [-L + (i + 0.5) * BAY for i in range(8)]:
            # soffit downlights between the columns
            p = roof_pt(-0.42, side, -0.004)
            lights.prism("Light.Lamp", (p.x, p.y - 0.005, zc), 0.045, (p.x, p.y + 0.005, zc), 0.045, seg=12)
            # ceiling downlight cans on the boards between the trusses
            for tc in (1.15, 2.45):
                q0 = roof_pt(tc, side, 0.0)
                q1 = roof_pt(tc, side, -0.09)
                structure.prism("Bronze.Champagne", at(q0, zc), 0.075, at(q1, zc), 0.07, seg=16)
                q2 = roof_pt(tc, side, -0.094)
                lights.prism("Light.Lamp", at(q1, zc), 0.05, at(q2, zc), 0.05, seg=12)
        # glazed upper zone: champagne kerb, oak purlins, bronze glazing bars and caps, laminated glass
        k = roof_pt(T_SKY, side, 0.16)
        cover.span("Metal.Roof", (k.x, k.y, -L - 0.45), (k.x, k.y, L + 0.45), 0.14, 0.30, up=tuple(n))
        kt = roof_pt(T_SKY + 0.06, side, 0.32)
        cover.span("Bronze.Champagne", at(kt, -L - 0.45), at(kt, L + 0.45), 0.05, 0.03, up=tuple(n))
        for tp in (T_SKY + 1.05, T_SKY + 2.15):
            pp = roof_pt(tp, side, -0.11)
            structure.span("Timber.Glulam", (pp.x, pp.y, -L), (pp.x, pp.y, L), 0.12, 0.22, up=tuple(n), uv=-1.0)
            pl = roof_pt(tp, side, -0.222)
            lights.span("Light.LED", at(pl, -L + 0.3), at(pl, L - 0.3), 0.02, 0.004, up=tuple(n))
        ga = roof_pt(T_SKY + 0.04, side, 0.10)
        gb = roof_pt(RLEN - 0.02, side, 0.10)
        glass.extrude("Glass.Roof", [tuple(ga)[:2], tuple(gb)[:2], tuple(gb + Vector((N.x * side, N.y, 0)) * 0.024)[:2],
                                     tuple(ga + Vector((N.x * side, N.y, 0)) * 0.024)[:2]],
                      (0, 0, -L - 0.3), (1, 0, 0), (0, 1, 0), (0, 0, 1), 2 * L + 0.6)
        for i in range(17):
            zc = -L + i * BAY / 2
            a = roof_pt(T_SKY, side, 0.04)
            b = roof_pt(t_end, side, 0.04)
            structure.span("Bronze.Champagne", at(a, zc), at(b, zc), 0.06, 0.09, up=tuple(n))
            a2 = roof_pt(T_SKY, side, 0.14)
            b2 = roof_pt(RLEN, side, 0.14)
            cover.span("Bronze.Champagne", at(a2, zc), at(b2, zc), 0.065, 0.035, up=tuple(n))
        # transverse glazing bar halfway up the glazed zone
        pm = roof_pt((T_SKY + RLEN) / 2, side, 0.04)
        structure.span("Bronze.Champagne", (pm.x, pm.y, -L), (pm.x, pm.y, L), 0.06, 0.09, up=tuple(n))
        # verge: deck edge and a champagne trim over the gable ends
        for sz in (-1, 1):
            a = roof_pt(-0.80, side, 0.14)
            b = roof_pt(RLEN, side, 0.14)
            cover.span("Metal.Roof", at(a, sz * (L + 0.44)), at(b, sz * (L + 0.44)), 0.05, 0.34, up=tuple(n))
            a = roof_pt(-0.80, side, -0.06)
            b = roof_pt(RLEN, side, -0.06)
            cover.span("Bronze.Champagne", at(a, sz * (L + 0.455)), at(b, sz * (L + 0.455)), 0.07, 0.06, up=tuple(n))
    # ridge cap
    cover.box("Bronze.Champagne", (0, RIDGE + 0.2, 0), (0.46, 0.08, 2 * L + 0.95))
    cover.box("Metal.Roof", (0, RIDGE + 0.14, 0), (0.30, 0.06, 2 * L + 0.93))
    # truss webs: an oak collar and king post with bronze plates, a bronze-bossed tension tie and hanger rod
    for z in zs[1:-1]:
        structure.span("Timber.Glulam", (-x_collar - 0.12, COLLAR_Y, z), (x_collar + 0.12, COLLAR_Y, z), 0.14, 0.28, up=up, uv=-1.0)
        structure.box("Timber.Glulam", (0, (COLLAR_Y + 0.14 + RIDGE - 0.48) / 2, z), (0.18, RIDGE - 0.48 - COLLAR_Y - 0.14, 0.16), uv=1.0)
        plate(structure, 0, COLLAR_Y + 0.02, z, 0.40, 0.44, ((-0.12, -0.1), (0.12, -0.1), (0, 0.14)), w=0.16)
        plate(structure, 0, RIDGE - 0.62, z, 0.62, 0.40, ((-0.2, 0.0), (0.2, 0.0), (0, -0.12), (0, 0.12)))
        xr = W - (TIE_Y - EAVE + RAFTER_D / (W / RLEN)) * W / RISE
        structure.prism("Steel.Rod", (-xr, TIE_Y, z), 0.02, (xr, TIE_Y, z), 0.02, seg=10)
        structure.prism("Bronze.Champagne", (0, TIE_Y - 0.07, z), 0.075, (0, TIE_Y + 0.07, z), 0.075, seg=16)
        structure.prism("Steel.Rod", (0, TIE_Y + 0.07, z), 0.016, (0, COLLAR_Y - 0.14, z), 0.016, seg=8)
        for sx in (-1, 1):
            structure.box("Bronze.Champagne", (sx * xr, TIE_Y, z), (0.08, 0.12, RAFTER_W + 0.05))


# --------------------------------------------------------------------------------- porch
def porch(structure, ceiling, cover, stone, lights, glass):
    zf, zb = -13.6, -9.3
    beam_y = 3.62
    for x in (-3.2, 3.2):
        for z in (zf, zb):
            stone.box("Stone.Limestone", (x, CAP + 0.2, z), (0.48, 0.4, 0.48), uv=2.4)
            stone.box("Stone.Limestone", (x, CAP + 0.43, z), (0.40, 0.06, 0.40), uv=2.4)
            structure.box("Bronze.Champagne", (x, (CAP + 0.46 + beam_y - 0.12) / 2, z), (0.22, beam_y - 0.12 - CAP - 0.46, 0.22))
            structure.box("Bronze.Champagne", (x, beam_y - 0.06, z), (0.32, 0.12, 0.32))
    structure.box("Bronze.Champagne", (0, beam_y + 0.2, zf), (7.1, 0.40, 0.22))
    for x in (-3.2, 3.2):
        structure.box("Bronze.Champagne", (x, beam_y + 0.2, (zf - 0.3 + -L) / 2), (0.22, 0.40, -L - zf + 0.3))
    # gabled canopy matching the main roof's language
    pw, py0, py1 = 3.75, beam_y + 0.40, 5.72
    plen = math.hypot(pw, py1 - py0)
    ps = Vector((-pw / plen, (py1 - py0) / plen, 0))
    pn = Vector(((py1 - py0) / plen, pw / plen, 0))

    def pp(t, side, off=0.0):
        p = Vector((pw, py0, 0)) + ps * t + pn * off
        return Vector((p.x * side, p.y, 0))
    z0, z1 = -14.05, -L - 0.02
    for side in (-1, 1):
        n = Vector((pn.x * side, pn.y, 0))
        for z in (-9.25, -10.35, -11.45, -12.55, -13.65):
            structure.span("Timber.Glulam", at(pp(-0.1, side, -0.12), z), at(pp(plen - 0.06, side, -0.12), z), 0.14, 0.24, up=tuple(n), uv=-1.0)
        t = -0.3
        while t < plen - 0.06:
            p = pp(t + 0.045, side, 0.0125)
            ceiling.span("Timber.Oak", at(p, z0), at(p, z1), 0.09, 0.025, up=tuple(n), uv=-1.2)
            t += 0.11
        cover.extrude("Metal.Roof", [tuple(pp(-0.32, side, 0.03))[:2], tuple(pp(plen, side, 0.03))[:2],
                                      tuple(pp(plen, side, 0.2))[:2], tuple(pp(-0.32, side, 0.2))[:2]],
                      (0, 0, z0 - 0.1), (1, 0, 0), (0, 1, 0), (0, 0, 1), z1 - z0 + 0.1)
        zz = z0
        while zz <= z1:
            cover.span("Metal.Roof", at(pp(-0.32, side, 0.22), zz), at(pp(plen, side, 0.22), zz), 0.025, 0.04, up=tuple(n))
            zz += 0.5
        f = pp(-0.32, side, 0.11)
        cover.box("Metal.Roof", (f.x + side * 0.02, f.y - 0.02, (z0 + z1) / 2 - 0.05), (0.05, 0.26, z1 - z0 + 0.12))
        cover.span("Metal.Roof", at(pp(-0.32, side, 0.11), z0 - 0.12), at(pp(plen, side, 0.11), z0 - 0.12), 0.05, 0.28, up=tuple(n))
    cover.box("Metal.Roof", (0, py1 + 0.17, (z0 + z1) / 2), (0.36, 0.08, z1 - z0 + 0.12))
    structure.box("Bronze.Champagne", (0, py1 - 0.16, (z0 + z1) / 2), (0.18, 0.32, z1 - z0))
    # open king-post truss in the porch gable
    structure.box("Bronze.Champagne", (0, (beam_y + 0.4 + py1 - 0.3) / 2, zf), (0.12, py1 - 0.3 - beam_y - 0.4, 0.14))
    for sx in (-1, 1):
        structure.span("Bronze.Champagne", (0, beam_y + 0.5, zf), (sx * 1.9, pp(1.95 * plen / pw, 1).y - 0.2, zf), 0.08, 0.10)
    # pendant lantern under the ridge
    lz = -11.5
    structure.prism("Steel.Rod", (0, 4.05, lz), 0.012, (0, py1 - 0.3, lz), 0.012, seg=8)
    lantern(structure, glass, lights, 0, 3.45, lz, 1.5)
    for z in (-10.2, -12.8):
        for x in (-1.6, 1.6):
            p = pp((pw - abs(x)) / (pw / plen), 1)
            lights.prism("Light.Lamp", (x, p.y - 0.01, z), 0.04, (x, p.y + 0.004, z), 0.04, seg=12)


def lantern(frame, glass, lights, x, y, z, s=1.0):
    """Square champagne lantern with clear panes and a pillar candle; base at y."""
    w, h = 0.13 * s, 0.46 * s
    for sx in (-1, 1):
        for sz in (-1, 1):
            frame.box("Bronze.Champagne", (x + sx * w, y + h / 2 + 0.03 * s, z + sz * w), (0.018 * s, h, 0.018 * s))
    frame.box("Bronze.Champagne", (x, y + 0.015 * s, z), (2 * w + 0.05 * s, 0.03 * s, 2 * w + 0.05 * s))
    frame.box("Bronze.Champagne", (x, y + h + 0.04 * s, z), (2 * w + 0.04 * s, 0.025 * s, 2 * w + 0.04 * s))
    frame.prism("Bronze.Champagne", (x, y + h + 0.05 * s, z), w * 0.92, (x, y + h + 0.11 * s, z), 0.02 * s, seg=4, smooth=False)
    glass.box("Glass.Lantern", (x, y + h / 2 + 0.035 * s, z), (2 * w - 0.01, h - 0.02 * s, 2 * w - 0.01))
    lights.prism("Light.Candle", (x, y + 0.03 * s, z), 0.045 * s, (x, y + 0.26 * s, z), 0.045 * s, seg=14)
    lights.prism("Light.Flame", (x, y + 0.27 * s, z), 0.012 * s, (x, y + 0.32 * s, z), 0.002, seg=6)


def build(G):
    plinth(G["Plinth"])
    floor(G["Floor"])
    corner_piers(G["Plinth"])
    long_walls(G["Structure"], G["Glazing"], G["Sconces"])
    gables(G["Structure"], G["Glazing"], G["Screen"])
    doors(G["Doors"])
    roof(G["Structure"], G["Ceiling"], G["Roof"], G["Glazing"], G["Lights"])
    porch(G["Porch"], G["Ceiling"], G["Roof"], G["Plinth"], G["Lights"], G["Glazing"])
