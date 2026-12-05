"""Export the estate as a web-ready GLB for the interactive model room.

The cinematic .blend is authored for Cycles: procedural node trees, area lights,
mist cards and a maquette studio scene. None of that survives a glTF round trip,
so this script loads the .blend, keeps the Estate scene, replaces every
procedural material with a single Principled BSDF that carries the art-directed
base colour, decimates the vegetation, and writes one GLB.

Run:
  blender -b --factory-startup --offline-mode --python export_glb.py -- \
      --blend artifacts/cinematic/vistaglass-cinematic.blend \
      --out apps/web/public/models/vistaglass-pavilion.glb
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time

import bpy
from mathutils import Vector

# ---------------------------------------------------------------- material rules
# Matched against the Blender material name, first hit wins. Colours are only a
# fallback: where the original Principled BSDF exists its base colour is reused.
RULES: list[tuple[str, dict]] = [
    ("crystal", {"alpha": 0.30, "roughness": 0.03, "metallic": 0.0, "tint": 1.02}),
    ("glass", {"alpha": 0.17, "roughness": 0.06, "metallic": 0.0, "tint": 1.0}),
    ("water", {"color": (0.028, 0.052, 0.058), "roughness": 0.16, "metallic": 0.2}),
    ("bronze", {"color": (0.13, 0.098, 0.065), "roughness": 0.34, "metallic": 0.9}),
    ("brass", {"color": (0.55, 0.40, 0.16), "roughness": 0.28, "metallic": 0.95}),
    ("steel", {"color": (0.30, 0.30, 0.31), "roughness": 0.30, "metallic": 0.85}),
    ("travertine", {"color": (0.325, 0.292, 0.238), "roughness": 0.76}),
    ("cladding", {"color": (0.42, 0.38, 0.32), "roughness": 0.78}),
    ("paving", {"color": (0.255, 0.225, 0.175), "roughness": 0.86}),
    ("paver", {"color": (0.27, 0.245, 0.205), "roughness": 0.88}),
    ("floor", {"color": (0.225, 0.195, 0.155), "roughness": 0.66}),
    ("eavestrip", {"color": (1.0, 0.62, 0.30), "emission": 2.4, "roughness": 0.5}),
    ("soffit", {"color": (1.0, 0.68, 0.38), "emission": 1.6, "roughness": 0.5}),
    ("walnut", {"color": (0.135, 0.078, 0.045), "roughness": 0.42}),
    ("oak", {"color": (0.235, 0.175, 0.115), "roughness": 0.42}),
    ("linen", {"color": (0.52, 0.49, 0.44), "roughness": 0.9}),
    ("cushion", {"color": (0.085, 0.098, 0.078), "roughness": 0.92}),
    ("ceramic", {"color": (0.80, 0.775, 0.715), "roughness": 0.22}),
    ("bark", {"color": (0.085, 0.062, 0.048), "roughness": 0.86}),
    ("needle", {"color": (0.030, 0.055, 0.036), "roughness": 0.7}),
    ("hedge", {"color": (0.028, 0.052, 0.030), "roughness": 0.72}),
    ("leaf", {"color": (0.068, 0.105, 0.048), "roughness": 0.64}),
    ("grass", {"color": (0.09, 0.115, 0.048), "roughness": 0.76}),
    ("reed", {"color": (0.115, 0.125, 0.065), "roughness": 0.76}),
    ("petal", {"color": (0.90, 0.885, 0.845), "roughness": 0.45}),
    ("floral", {"color": (0.075, 0.115, 0.055), "roughness": 0.65}),
    ("candle", {"color": (1.0, 0.55, 0.20), "emission": 3.0}),
    ("lamp", {"color": (1.0, 0.60, 0.28), "emission": 2.0}),
    ("soil", {"color": (0.055, 0.045, 0.033), "roughness": 0.92}),
    ("meadow", {"color": (0.062, 0.072, 0.040), "roughness": 0.9}),
    ("rock", {"color": (0.145, 0.135, 0.12), "roughness": 0.82}),
]
FOLIAGE = ("Fol.3", "Foliage", "Timber", "Bark")


def _args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--blend", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--max-tris", type=int, default=180_000)
    parser.add_argument("--report", default="")
    parser.add_argument("--pavilion-only", action="store_true")
    return parser.parse_args(argv)


def _rule_for(name: str) -> dict:
    low = name.lower()
    for key, spec in RULES:
        if key in low:
            return spec
    return {"color": (0.45, 0.45, 0.45), "roughness": 0.6}


def _principled(mat):
    if not mat or not mat.use_nodes:
        return None
    for node in mat.node_tree.nodes:
        if node.type == "BSDF_PRINCIPLED":
            return node
    return None


def _base_colour(node):
    if not node:
        return None
    socket = node.inputs.get("Base Color")
    if not socket or socket.is_linked:
        return None
    return tuple(socket.default_value)[:3]


def simplify_materials() -> dict[str, bpy.types.Material]:
    cache: dict[str, bpy.types.Material] = {}
    for mat in list(bpy.data.materials):
        if mat.name in cache:
            continue
        rule = _rule_for(mat.name)
        src = _principled(mat)
        colour = _base_colour(src) or tuple(rule.get("color", (0.45, 0.45, 0.45)))
        tint = rule.get("tint", 1.0)
        colour = tuple(min(1.0, c * tint) for c in colour)

        new = bpy.data.materials.new(f"GLB.{mat.name}")
        new.use_nodes = True
        bsdf = new.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (*colour, 1.0)
        bsdf.inputs["Metallic"].default_value = float(
            rule.get("metallic", src.inputs["Metallic"].default_value if src else 0.0)
        )
        roughness = rule.get("roughness")
        if roughness is None:
            roughness = src.inputs["Roughness"].default_value if src else 0.6
        bsdf.inputs["Roughness"].default_value = float(roughness)
        if rule.get("emission"):
            bsdf.inputs["Emission Color"].default_value = (*colour, 1.0)
            bsdf.inputs["Emission Strength"].default_value = float(rule["emission"])
        alpha = float(rule.get("alpha", 1.0))
        if alpha < 1.0:
            bsdf.inputs["Alpha"].default_value = alpha
            new.blend_method = "BLEND"
            new.use_backface_culling = False
            new.show_transparent_back = False
        new.diffuse_color = (*colour, alpha)
        cache[mat.name] = new

    for obj in bpy.data.objects:
        if obj.type != "MESH":
            continue
        for slot in obj.material_slots:
            if slot.material and slot.material.name in cache:
                slot.material = cache[slot.material.name]
    return cache


HARD_SURFACES = ("travertine", "cladding", "paving", "paver", "floor", "glass",
                 "bronze", "brass", "steel", "crystal", "water", "linen", "ceramic")


def add_vertex_jitter(scene, amount: float = 0.075) -> None:
    """Break up flat procedural-free surfaces with a subtle per-vertex tone shift.

    Only organic geometry gets the treatment: a slab with four corner vertices
    would otherwise turn the jitter into large visible blotches.
    """
    import zlib

    for obj in scene.objects:
        if obj.type != "MESH":
            continue
        names = " ".join(s.material.name.lower() for s in obj.material_slots if s.material)
        if any(token in names for token in HARD_SURFACES):
            continue
        mesh = obj.data
        try:
            layer = mesh.color_attributes.get("Jitter") or mesh.color_attributes.new(
                name="Jitter", type="BYTE_COLOR", domain="CORNER"
            )
        except Exception:  # noqa: BLE001 - older builds expose colour data differently
            return
        mesh.color_attributes.active_color = layer
        mesh.color_attributes.render_color_index = mesh.color_attributes.find(layer.name)
        for poly in mesh.polygons:
            for loop_index in poly.loop_indices:
                vertex = mesh.vertices[mesh.loops[loop_index].vertex_index]
                key = f"{obj.name}:{vertex.co.x:.2f}:{vertex.co.y:.2f}:{vertex.co.z:.2f}"
                noise = (zlib.crc32(key.encode()) & 0xFFFF) / 65535.0
                value = 1.0 + (noise - 0.5) * 2.0 * amount
                layer.data[loop_index].color = (value, value, value, 1.0)


def prune(scene) -> None:
    """Drop lights, cameras, mist cards and the studio that belong to Cycles."""
    doomed = []
    for obj in list(scene.objects):
        name = obj.name.lower()
        if obj.type in {"LIGHT", "CAMERA", "SPEAKER"}:
            doomed.append(obj)
        elif obj.type == "MESH" and (
            "mist" in name or "cyclorama" in name or "plinth" in name or "template" in name
        ):
            # prototypes are authored at the origin: leaving them in puts a full
            # grown oak and a shrub in the middle of the nave
            doomed.append(obj)
    for obj in doomed:
        bpy.data.objects.remove(obj, do_unlink=True)


def tris_of(obj) -> int:
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def thin_faces(obj, keep: float, seed: int = 7) -> None:
    """Drop whole leaf cards instead of collapsing them into spikes."""
    import random

    import bmesh

    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    rng = random.Random(seed)
    doomed = [f for f in bm.faces if rng.random() > keep]
    if doomed:
        bmesh.ops.delete(bm, geom=doomed, context="FACES")
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()


def thin_forest(scene, keep: int = 14, radius: float = 70.0) -> int:
    """Keep the firs that frame the pavilion in the web model; drop the rest."""
    firs = [o for o in scene.objects if o.type == "MESH" and o.name.startswith("Fir")]
    templates = [o for o in firs if o.name.startswith("FirTemplate")]
    instances = [o for o in firs if not o.name.startswith("FirTemplate")]
    for obj in templates:
        bpy.data.objects.remove(obj, do_unlink=True)

    centre = Vector((0.0, 0.0))
    instances.sort(key=lambda o: (Vector((o.matrix_world.translation.x,
                                          o.matrix_world.translation.y)) - centre).length)
    kept = [o for o in instances[:keep]
            if (Vector((o.matrix_world.translation.x, o.matrix_world.translation.y)) - centre).length <= radius]
    dropped = [o for o in instances if o not in kept]
    for obj in dropped:
        bpy.data.objects.remove(obj, do_unlink=True)
    print(f"FOREST kept {len(kept)} dropped {len(dropped)} templates {len(templates)}")
    return len(kept)


def site_plate(scene, radius: float = 78.0) -> None:
    """Cut terrain and water to a circular site model and drop everything beyond it."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=radius, depth=420.0,
                                        location=(0.0, 0.0, -60.0))
    cutter = bpy.context.active_object
    cutter.name = "SiteCutter"

    def reach_of(obj) -> float:
        span = 0.0
        for corner in obj.bound_box:
            point = obj.matrix_world @ Vector(corner)
            span = max(span, abs(point.x), abs(point.y))
        return span

    def is_ground(obj) -> bool:
        names = " ".join(s.material.name.lower() for s in obj.material_slots if s.material)
        return obj.name in {"Terrain", "Lake"} or "water" in names or "meadow" in names

    for obj in list(scene.objects):
        if obj is cutter or obj.type != "MESH":
            continue
        if is_ground(obj):
            mod = obj.modifiers.new("SiteCut", "BOOLEAN")
            mod.operation = "INTERSECT"
            mod.solver = "EXACT"
            mod.object = cutter
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=mod.name)
            continue
        if reach_of(obj) > radius + 20.0:
            bpy.data.objects.remove(obj, do_unlink=True)

    bpy.data.objects.remove(cutter, do_unlink=True)
    print(f"SITE_PLATE radius {radius}")


def reduce_scene(max_tris: int) -> list[str]:
    """Cut vegetation and terrain to a browser budget, preserving architecture."""
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for obj in meshes:
        if obj.data.users > 1:
            obj.data = obj.data.copy()

    touched: list[str] = []
    total = 0
    for obj in meshes:
        count = tris_of(obj)
        total += count
        mats = " ".join(s.material.name.lower() for s in obj.material_slots if s.material)
        if "foliage" in mats:
            thin_faces(obj, keep=0.34, seed=len(obj.name) + count)
            after = tris_of(obj)
            total -= count - after
            touched.append(f"{obj.name}:{count}->{after}")
            continue
        if "bark" in mats:
            ratio = 1.0
        elif any(k in mats for k in ("meadow", "soil", "rock", "grass", "reed")):
            ratio = 0.22
        elif "water" in mats:
            ratio = 1.0
        else:
            ratio = 1.0
        if ratio >= 1.0 or count < 300:
            continue
        mod = obj.modifiers.new("WebDecimate", "DECIMATE")
        mod.decimate_type = "COLLAPSE"
        mod.ratio = ratio
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        after = tris_of(obj)
        total -= count - after
        touched.append(f"{obj.name}:{count}->{after}")
    print(f"TRIS_BEFORE {total + sum(0 for _ in touched)} after class pass {total}")

    # second pass: only if the class reduction was not enough
    if total > max_tris:
        rows = sorted(((tris_of(o), o) for o in meshes if tris_of(o) > 600),
                      key=lambda item: item[0], reverse=True)
        for count, obj in rows:
            if total <= max_tris:
                break
            ratio = max(0.35, min(0.85, 1.0 - (total - max_tris) / max(total, 1)))
            mod = obj.modifiers.new("WebDecimate", "DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.ratio = ratio
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=mod.name)
            after = tris_of(obj)
            total -= count - after
            touched.append(f"{obj.name}:{count}->{after}")

    print(f"TRIS_AFTER {total} ({len(touched)} meshes reduced)")
    return touched


def glb_triangles(path: str) -> int:
    """Count what the file actually draws, modifiers and all."""
    with open(path, "rb") as handle:
        data = handle.read()
    json_length = int.from_bytes(data[12:16], "little")
    doc = json.loads(data[20 : 20 + json_length].decode("utf-8"))
    accessors = doc.get("accessors", [])
    total = 0
    for mesh in doc.get("meshes", []):
        for primitive in mesh.get("primitives", []):
            indices = primitive.get("indices")
            if indices is not None:
                total += accessors[indices]["count"] // 3
            else:
                total += accessors[primitive["attributes"]["POSITION"]]["count"] // 3
    return total


def export(out: str, scene) -> None:
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    kwargs = {
        "filepath": out,
        "export_format": "GLB",
        "use_selection": False,
        "use_active_scene": True,
        "export_apply": True,
        "export_yup": True,
        "export_animations": False,
        "export_cameras": False,
        "export_lights": False,
        "export_texcoords": False,
        "export_normals": True,
        "export_tangents": False,
        "export_materials": "EXPORT",
        "export_extras": False,
        "export_skins": False,
        "export_morph": False,
        "export_draco_mesh_compression_enable": True,
        "export_draco_mesh_compression_level": 6,
        "export_draco_position_quantization": 14,
        "export_draco_normal_quantization": 10,
        "export_draco_texcoord_quantization": 12,
        "export_vertex_color": "ACTIVE",
        "export_all_vertex_colors": False,
    }
    kwargs = {k: v for k, v in kwargs.items() if k in props}
    bpy.ops.export_scene.gltf(**kwargs)


def main() -> None:
    args = _args()
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(args.blend))

    estate = bpy.data.scenes.get("Estate") or bpy.context.scene
    for scene in bpy.data.scenes:
        scene.world = estate.world
    bpy.context.window.scene = estate
    if estate.camera is None:
        for obj in estate.objects:
            if obj.type == "CAMERA":
                estate.camera = obj
                break

    prune(estate)
    if args.pavilion_only:
        for obj in list(estate.objects):
            if obj.type == "MESH" and not obj.name.startswith(("Pavilion", "Furnishing", "AltarFlorals")):
                bpy.data.objects.remove(obj, do_unlink=True)
    cache = simplify_materials()
    if not args.pavilion_only:
        thin_forest(estate, keep=14)
        site_plate(estate)
    touched = reduce_scene(args.max_tris)
    add_vertex_jitter(estate)

    out = os.path.abspath(args.out)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    started = time.time()
    export(out, estate)
    size = os.path.getsize(out)

    meshes = [o for o in estate.objects if o.type == "MESH"]
    # the exported file is the source of truth: bevels and other modifiers are
    # applied during export, so the authored mesh count under-reports it
    tris = glb_triangles(out)

    report = {
        "objects": len(meshes),
        "triangles": tris,
        "materials": len(cache),
        "bytes": size,
        "megabytes": round(size / 1_048_576, 2),
        "decimated": touched[:12],
        "seconds": round(time.time() - started, 1),
        "bounds": {},
    }
    if meshes:
        lo = Vector((1e9, 1e9, 1e9))
        hi = Vector((-1e9, -1e9, -1e9))
        for obj in meshes:
            for corner in obj.bound_box:
                point = obj.matrix_world @ Vector(corner)
                lo = Vector((min(lo.x, point.x), min(lo.y, point.y), min(lo.z, point.z)))
                hi = Vector((max(hi.x, point.x), max(hi.y, point.y), max(hi.z, point.z)))
        report["bounds"] = {
            "min": [round(v, 2) for v in lo],
            "max": [round(v, 2) for v in hi],
        }

    print("GLB_REPORT " + json.dumps(report))
    if args.report:
        with open(args.report, "w", encoding="utf-8") as handle:
            json.dump(report, handle, indent=2)
    print(f"GLB_WROTE {out} {size}")


main()
