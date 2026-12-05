"""Render stills and animation frames from vistaglass-cinematic.blend.

Modes
-----
--stills                 three reviewed architectural compositions
--frames --start N --end M
--res WxH --samples S --percent P
--out DIR                output directory (default artifacts/cinematic/output)
--tag NAME               filename prefix for stills

Frames 1-72 come from the "Maquette" scene; 73-288 from "Estate", matching the
timeline markers inside the blend.
"""

import math
import os
import sys
import time

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None, cast=str):
    if name in ARGS:
        return cast(ARGS[ARGS.index(name) + 1])
    return default


BLEND = os.path.join(HERE, "vistaglass-cinematic.blend")
OUT = os.path.abspath(arg("--out", os.path.join(HERE, "output")))
RES = arg("--res", "1280x720")
SAMPLES = arg("--samples", 64, int)
PERCENT = arg("--percent", 100, int)
TAG = arg("--tag", "still")

bpy.ops.wm.open_mainfile(filepath=BLEND)

estate = bpy.data.scenes["Estate"]
model = bpy.data.scenes["Maquette"]


def setup(scene, samples=None):
    w, h = (int(v) for v in RES.split("x"))
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.resolution_percentage = PERCENT
    scene.cycles.samples = samples if samples is not None else SAMPLES
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"


def render(scene, path):
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True, scene=scene.name)
    if not os.path.exists(path):
        # Blender may resolve relative paths against the .blend directory
        alt = os.path.join(os.path.dirname(BLEND), path)
        if os.path.exists(alt):
            os.replace(alt, path)
    print("WROTE", path, os.path.exists(path), flush=True)


os.makedirs(OUT, exist_ok=True)

if "--skyprobe" in ARGS:
    # sample the sky rotation so the horizon glow can be placed deliberately
    setup(estate, 12)
    estate.camera = bpy.data.objects["CamB"]
    estate.frame_set(206)
    world = estate.world
    mapping = next(n for n in world.node_tree.nodes if n.type == "MAPPING")
    for rot in (0, 90, 180, 270):
        mapping.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(rot))
        estate.render.filepath = os.path.join(OUT, f"sky-{rot:03d}.png")
        bpy.ops.render.render(write_still=True, scene=estate.name)
        print("SKY_OK", rot, flush=True)
    sys.exit(0)

if "--stills" in ARGS:
    # Three distinct compositions across the three beats.
    for label, scene, cam, frame, samples in (
        ("a-approach", estate, "CamA", 131, int(SAMPLES * 1.6)),
        ("b-estate", estate, "CamB", 206, int(SAMPLES * 1.6)),
        ("c-ceremony", estate, "CamC", 234, int(SAMPLES * 1.6)),
        ("d-maquette", model, "ModelCam", 70, int(SAMPLES * 1.6)),
    ):
        setup(scene, samples)
        scene.camera = bpy.data.objects[cam]
        scene.frame_set(frame)
        path = os.path.join(OUT, f"{TAG}-{label}.png")
        start = time.perf_counter()
        render(scene, path)
        print("STILL_OK", path, round(time.perf_counter() - start, 2), "s")
    sys.exit(0)

if "--frames" in ARGS:
    start_frame = arg("--start", 1, int)
    end_frame = arg("--end", 288, int)
    setup(estate)
    setup(model)
    frames_dir = os.path.join(OUT, "frames")
    os.makedirs(frames_dir, exist_ok=True)
    t0 = time.perf_counter()
    for f in range(start_frame, end_frame + 1):
        path = os.path.join(frames_dir, f"f{f:04d}.png")
        if os.path.exists(path) and "--overwrite" not in ARGS:
            print("SKIP", f, flush=True)
            continue
        scene = model if f <= 72 else estate
        scene.frame_set(f)
        t = time.perf_counter()
        render(scene, path)
        print(f"FRAME {f} {round(time.perf_counter() - t, 2)}s "
              f"total {round(time.perf_counter() - t0, 1)}s", flush=True)
    print("FRAMES_DONE", start_frame, end_frame)
    sys.exit(0)

print("NO_MODE")
sys.exit(1)
