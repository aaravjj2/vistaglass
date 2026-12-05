"""Re-light the pavilion and render the Journal's detail, reveal and aisle shots."""
import argparse
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("mode", choices=["stills", "film", "scene"])
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
bpy.ops.wm.open_mainfile(filepath=str(ROOT / "cinematic/vistaglass-cinematic.blend"))

studio = bpy.data.scenes["Maquette"]
estate = bpy.data.scenes["Estate"]
studio.frame_set(70)
estate.frame_set(234)
estate.timeline_markers.clear()
camera = bpy.data.objects["ModelCam"]
camera.animation_data_clear()
camera.data.dof.use_dof = False
for obj in studio.objects:
    if obj.type == "LIGHT":
        obj.data.animation_data_clear()
        obj.animation_data_clear()
        if hasattr(obj.data, "specular_factor"):
            obj.data.specular_factor = 0.25
for name in ("ModelLake", "StudioShell.studio_backdrop"):
    if obj := studio.objects.get(name):
        obj.hide_render = True
for obj in studio.objects:
    if obj.name.startswith(("ModelFir", "ModelOak")):
        obj.hide_render = True

key = bpy.data.objects["MaquetteKey"]
key.data.energy = 2400
key.data.color = (1.0, 0.94, 0.84)
key.location = (-2.4, -1.6, 3.5)
key.rotation_euler = (Vector((0, 0, 1.1)) - key.location).to_track_quat("-Z", "Y").to_euler()
rim = bpy.data.lights["MaquetteRim"]
rim.energy = 240
rim.color = (0.76, 0.87, 0.79)
studio.view_settings.exposure = 0.38

aisle = bpy.data.objects["CamC"]
aisle.animation_data_clear()
aisle.data.dof.use_dof = False
for scene in (studio, estate):
    scene.render.resolution_x = 768
    scene.render.resolution_y = 432
    scene.render.resolution_percentage = 100
    scene.render.use_persistent_data = True
    scene.render.fps = 12
    scene.cycles.samples = 18
    scene.cycles.use_denoising = True

try:
    cycles = bpy.context.preferences.addons["cycles"].preferences
    cycles.compute_device_type = "OPTIX"
    cycles.refresh_devices()
    for device in cycles.devices:
        device.use = device.type == "OPTIX"
    if not any(device.use for device in cycles.devices):
        raise RuntimeError("OptiX device unavailable")
except (RuntimeError, KeyError):
    for scene in (studio, estate):
        scene.cycles.device = "CPU"

shots = [
    ("01-structure", studio, camera, 54, (-0.57,-0.77,1.50), (-0.43,-0.67,1.46), (-0.03,-0.01,1.29)),
    ("02-pavilion", studio, camera, 42, (-1.53,-2.18,1.96), (-1.31,-1.94,1.81), (0,0,1.18)),
    ("03-aisle", estate, aisle, 29, (0,-6.10,2.65), (0,-4.7,2.56), (0,8.0,3.15)),
]

here = Path(__file__).resolve().parent
if args.mode == "stills":
    (here / "stills").mkdir(exist_ok=True)

exhibit_camera = None
for name, scene, source, lens, start, stop, target in shots:
    cam = bpy.data.objects.new(name, source.data.copy())
    scene.collection.objects.link(cam)
    cam.rotation_mode = "QUATERNION"
    cam.data.lens = lens
    for frame, point in ((1, start), (24, stop)):
        cam.location = point
        cam.rotation_quaternion = (Vector(target) - cam.location).to_track_quat("-Z", "Y")
        cam.keyframe_insert("location", frame=frame)
        cam.keyframe_insert("rotation_quaternion", frame=frame)
    scene.camera = cam
    scene.frame_start = 1
    scene.frame_end = 24
    scene.frame_set(12)
    if name == "02-pavilion":
        exhibit_camera = cam

    if args.mode == "stills":
        scene.render.filepath = str(here / "stills" / (name + ".png"))
        bpy.ops.render.render(write_still=True, scene=scene.name)
    elif args.mode == "film":
        scene.render.filepath = str(here / "frames" / name / "frame-")
        bpy.ops.render.render(animation=True, scene=scene.name)

if args.mode in {"scene", "film"}:
    studio.camera = exhibit_camera
    for scene in (studio, estate):
        scene.frame_set(12)
        scene.render.filepath = "//frames/"
    bpy.context.window.scene = studio
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(here / "journal-pavilion.blend"), compress=True)
