"""Per-object triangle and evaluated (post-bevel) counts: blender -b x.blend --python tri_report.py"""
import sys
import time

sys.dont_write_bytecode = True
import bpy  # noqa: E402

t0 = time.time()
dg = bpy.context.evaluated_depsgraph_get()
rows = []
for ob in bpy.data.objects:
    if ob.type != "MESH":
        continue
    raw = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    t = time.time()
    ev = ob.evaluated_get(dg)
    me = ev.to_mesh()
    evt = sum(len(p.vertices) - 2 for p in me.polygons)
    ev.to_mesh_clear()
    rows.append((evt, raw, round(time.time() - t, 2), ob.name))
rows.sort(reverse=True)
for r in rows[:22]:
    print("TRI %8d %8d %5.2fs %s" % r)
print("TOTAL raw", sum(r[1] for r in rows), "evaluated", sum(r[0] for r in rows), round(time.time() - t0, 1))
