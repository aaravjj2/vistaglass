# Vistaglass — cinematic production

The estate film and the architectural stills are rendered from one reproducible
Blender scene. Everything except the sky HDRI is generated from code.

```
artifacts/cinematic/
├── vg_lib.py              geometry, materials, vegetation, terrain, sky helpers
├── build_scene.py         estate + maquette + 288-frame choreography → .blend
├── render.py              stills / animation frame driver
├── export_glb.py          web model: site plate, material bake, Draco → GLB
├── encode.sh              VP9 + H.264 + poster into apps/web/public/cinema
├── vistaglass-cinematic.blend
├── stills/                reviewed architectural stills (1600×900)
├── preview/vistaglass-preview.mp4  480×270 / 16-sample animation preview
├── preview/contact-sheet.png        the 288-frame preview as a contact sheet
├── final/frames/          1280×720 / 40-sample production frames (git-ignored)
└── assets/hdri/           CC0 sky HDRI + licence record
```

## Build

```bash
export APPDATA="C:/Vistaglass/artifacts/cinematic/appdata"   # portable scratch
"C:/Users/tld/DevOS/environment/DevOS-Next/tools/portable/blender/blender.exe" \
  --background --factory-startup --offline-mode \
  --python artifacts/cinematic/build_scene.py
```

## Review stills

```bash
blender -b --factory-startup --offline-mode --python artifacts/cinematic/render.py -- \
  --stills --res 1600x900 --samples 80 --out artifacts/cinematic/stills --tag vistaglass
```

Three compositions (plus the maquette) at frames 131, 206, 234 and 70.

## Animation

```bash
# preview: fast, for choreography review
blender ... --python artifacts/cinematic/render.py -- \
  --frames --start 1 --end 288 --res 480x270 --samples 16 \
  --out artifacts/cinematic/preview

# production
blender ... --python artifacts/cinematic/render.py -- \
  --frames --start 1 --end 288 --res 1280x720 --samples 40 \
  --out artifacts/cinematic/final

bash artifacts/cinematic/encode.sh artifacts/cinematic/final/frames
```

`render.py` renders frames 1–72 from the `Maquette` scene and 73–288 from the
`Estate` scene, matching the camera markers inside the .blend.

## Web model

```bash
blender -b --factory-startup --offline-mode --python artifacts/cinematic/export_glb.py -- \
  --blend artifacts/cinematic/vistaglass-cinematic.blend \
  --out apps/web/public/models/vistaglass-pavilion.glb \
  --report artifacts/cinematic/glb-report.json
```

Loads the Estate scene, cuts the site to a 78 m disc, keeps the 14 firs nearest
the pavilion, thins leaf cards, replaces every procedural material with a
Principled BSDF, adds tonal variation to organic geometry only, and writes a
Draco-compressed GLB (≈180k triangles, ≈3.3 MB). The app renders it at `/model`.

## Timeline (24 fps, 288 frames)

| Frames | Seconds | Beat | Camera |
| --- | --- | --- | --- |
| 1–72 | 0–3 | The architectural model emerges from darkness in the studio | `ModelCam` |
| 73–144 | 3–6 | Advance on the pavilion: mullions, glass, terrace, planting | `CamA` |
| 145–216 | 6–9 | Crane up and back; the lake, woods and warm interior open out | `CamB` |
| 217–288 | 9–12 | Push into the ceremony space and settle on the altar and lake | `CamC` |

## Scene notes

- Nave 11.2 × 18 m, eaves 4.9 m, ridge 8.4 m; bronze structural grid at 2.25 m
  bays, glazed gables, exposed rafters and purlins.
- Cycle-appropriate design glass: shadow rays pass through the glazing so the
  interior is lit as in reality rather than trapped in a black box.
- Vegetation is real geometry: needle-bearing conifer boughs, branched deciduous
  trees, hydrangea clusters, reeds, meadow tufts. No billboard cards.
- Terrain is a displaced height field with a lake basin; the terrace is coursed
  travertine with a stone stair to the water.
- Light rig: CC0 dusk HDRI (0.52 strength, rotated 280° so the sun glow sits
  behind the pavilion), a low warm sun, interior practicals, chandelier, eave
  and gable uplights, path bollards, and a shallow mist bank over the lake.
- Compositor: AgX Medium High Contrast, restrained fog glow (threshold 1.9,
  strength 0.22) — no bloom wash.
