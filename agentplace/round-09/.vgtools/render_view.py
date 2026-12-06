"""Render one forensic inspection view of a .blend in Cycles (CPU). Args after --: blend view out [w h samples]."""
import bpy, sys, time
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:]
blend, view, out = argv[0], argv[1], argv[2]
w, h, samples = (int(argv[3]), int(argv[4]), int(argv[5])) if len(argv) > 5 else (960, 540, 10)
scene_name = argv[6] if len(argv) > 6 else "Estate"

# Blender frame: Z up, lake/altar gable at -Y, entrance porch at +Y, hall floor at z 1.14.
VIEWS = {
    "front": ((0.0, -33.0, 4.6), (0.0, 0.0, 4.2), 40),
    "three_quarter": ((23.0, -25.0, 9.5), (0.0, 0.5, 3.6), 32),
    "interior_entrance": ((0.0, 8.35, 2.85), (0.0, -8.0, 2.7), 18),
    "interior_ceremony": ((0.9, -2.6, 2.55), (0.0, -8.6, 2.45), 22),
}

t0 = time.time()
bpy.ops.wm.open_mainfile(filepath=blend)
sc = bpy.data.scenes.get(scene_name) or bpy.context.scene
bpy.context.window.scene = sc
pos, target, lens = VIEWS[view]
cam_data = bpy.data.cameras.new("InspectCam")
cam_data.lens = lens
cam_data.sensor_width = 36
cam_data.clip_start = 0.05
cam = bpy.data.objects.new("InspectCam", cam_data)
sc.collection.objects.link(cam)
cam.location = pos
cam.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
sc.camera = cam
# The film binds cameras to timeline markers; unbind them so this camera is used.
sc.timeline_markers.clear()
r = sc.render
r.engine = "CYCLES"
r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, 100
r.film_transparent = False
cy = sc.cycles
cy.device = "CPU"
cy.samples = samples
cy.use_adaptive_sampling = True
cy.adaptive_threshold = 0.05
cy.use_denoising = True
try:
    cy.denoiser = "OPENIMAGEDENOISE"
except Exception:
    pass
cy.max_bounces = 6
cy.transmission_bounces = 6
cy.volume_bounces = 0
r.use_motion_blur = False
r.image_settings.file_format = "PNG"
r.filepath = out
# Fixed frame so the authored camera keys do not move anything else.
sc.frame_set(sc.frame_current)
sc.camera = cam
print("CAM_CHECK", bpy.context.scene.name, sc.name, sc.camera.name, tuple(round(v, 2) for v in sc.camera.matrix_world.translation), len(sc.timeline_markers), [o.name for o in sc.objects if o.type == "CAMERA"], cam.animation_data, cam.constraints[:] )
t1 = time.time()
bpy.ops.render.render(write_still=True)
print("RENDER_DONE", view, "load", round(t1 - t0, 1), "render", round(time.time() - t1, 1))
