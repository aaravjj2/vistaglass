"""Forensic inventory of the cinematic .blend that the web GLB is exported from."""
import bpy, json
from collections import defaultdict
from mathutils import Vector

bpy.ops.wm.open_mainfile(filepath="/opt/agentplace/agent/.vgsrc/cinematic.blend")
out = {"scenes": {}}
for sc in bpy.data.scenes:
    info = {"objects": len(sc.objects), "camera": sc.camera.name if sc.camera else None,
            "engine": sc.render.engine, "collections": []}
    def walk(layer_coll, depth=0):
        c = layer_coll.collection
        info["collections"].append({"name": c.name, "depth": depth, "exclude": layer_coll.exclude,
                                    "hide_viewport": layer_coll.hide_viewport, "hide_render": c.hide_render,
                                    "objects": len(c.objects)})
        for ch in layer_coll.children:
            walk(ch, depth + 1)
    walk(sc.view_layers[0].layer_collection)
    groups = defaultdict(lambda: {"count": 0, "tris": 0, "types": set(), "mods": set(), "hidden": 0})
    for o in sc.objects:
        key = o.name.split(".")[0].rstrip("0123456789-")[:24]
        g = groups[key]
        g["count"] += 1
        g["types"].add(o.type)
        if o.hide_render or o.hide_get():
            g["hidden"] += 1
        for m in o.modifiers:
            g["mods"].add(m.type)
        if o.type == "MESH":
            g["tris"] += sum(len(p.vertices) - 2 for p in o.data.polygons)
    info["groups"] = {k: {**v, "types": sorted(v["types"]), "mods": sorted(v["mods"])} for k, v in sorted(groups.items(), key=lambda kv: -kv[1]["tris"])}
    out["scenes"][sc.name] = info

est = bpy.data.scenes.get("Estate")
arch = {}
for o in est.objects:
    if o.type == "MESH" and o.name.startswith(("Pavilion", "Furnishing", "AltarFlorals")):
        lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
        for c in o.bound_box:
            p = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, p)); hi = Vector(map(max, hi, p))
        arch[o.name] = {"verts": len(o.data.vertices), "polys": len(o.data.polygons),
                        "mats": [s.material.name for s in o.material_slots if s.material],
                        "mods": [(m.type, getattr(m, "width", None)) for m in o.modifiers],
                        "uv": len(o.data.uv_layers), "min": [round(v, 2) for v in lo], "max": [round(v, 2) for v in hi]}
out["architecture"] = arch
mats = {}
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    kinds = sorted({n.type for n in m.node_tree.nodes})
    mats[m.name] = kinds
out["materials"] = mats
out["lights"] = sum(1 for o in est.objects if o.type == "LIGHT")
out["images"] = [i.name for i in bpy.data.images]
with open("/opt/agentplace/agent/.vgsrc/inventory.json", "w") as f:
    json.dump(out, f, indent=1)
print("INVENTORY_OK", len(arch))
