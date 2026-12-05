# Cinematic production — The Estate Revealed

Round 04 replaced the acceptance-test render with a finished piece of
architectural filmmaking, and put it at the front door of the product.

## 1. The scene

`artifacts/cinematic/build_scene.py` builds two Blender scenes from an empty
file, deterministically:

- **Estate** — the Glass Pavilion on its lakeside terrace: glazed nave, bronze
  structural grid, exposed rafters and purlins, entrance canopy, altar, pews,
  chandelier, aisle candles, planting, shoreline, woodland, lake and ridge line.
- **Maquette** — the same architecture at 1:20 on a stone plinth in a dark
  studio, lit by a single key that rises out of black, with a cool rim and a
  pool light on the plinth.

Everything except one CC0 sky HDRI is generated in code (`vg_lib.py`): materials,
foliage, terrain, water, sky rotation, lighting rig and cameras. The `.blend` is
therefore small, reviewable and rebuildable.

### What changed from the acceptance scene

| Area | Acceptance render | Round 04 |
| --- | --- | --- |
| Roof | flat panes, low ridge, no structure | glazed gable roof with rafters, purlins, ridge cap, fascia and gutters |
| Mullions | 5 × 5 posts | structural bays at 2.25 m, separate infill mullions, transoms, sill channel |
| Glass | opaque-looking dielectric | architectural glass that transmits shadow rays, so the interior is genuinely lit |
| Trees | stacked cones | needle-bearing conifer boughs and branched deciduous canopies, ~40k leaf cards |
| Ground | one plane | displaced height field, lake basin, coursed terrace, stone stair, shingle shelf, reeds and meadow |
| Interiors | boxes | pews with panelled backs and cushions, altar with cross, candlesticks and florals, crystal chandelier |
| Light | one sun + a few lamps | dusk HDRI, low warm sun, practicals, eave/gable uplights, bollards, mist bank |
| Frame | 8 s smoke test | 288-frame 24 fps choreography across three cameras and a maquette |

## 2. Review process

Eleven review passes were rendered before animation. Each pass changed the
scene in response to what the frame actually showed. The most consequential
fixes were:

1. **Roof slope inverted.** The gable was a butterfly/valley roof; rotating the
   slope the correct way produced the intended pitched glasshouse.
2. **Cycles area lights rendered to camera.** Large white discs floated in the
   nave until camera, glossy and transmission visibility were disabled on every
   lamp.
3. **Terrain above the floor.** The height field sat 0.4 m above the pavilion
   slab and grew grass inside the ceremony space.
4. **Zebra-striped walnut.** Object-space wave distortion turned every pew into
   tiger stripes; replaced with fine, low-contrast grain plus a noise overlay.
5. **Sky direction.** Four sun rotations were rendered to choose the one that
   puts the sunset glow behind the pavilion (280°).
6. **Maquette presentation.** The model was a black blob with two-metre bokeh;
   the fix was a wider plinth, a real plate, a deeper stop and a lit interior.

The four reviewed stills are in `artifacts/cinematic/stills/`:

- `vistaglass-a-approach.png` — 3/4 lake approach, mullion grid and interior.
- `vistaglass-b-estate.png` — crane-up establishing shot across the lake.
- `vistaglass-c-ceremony.png` — nave toward the altar and the water.
- `vistaglass-d-maquette.png` — the studio model that opens the film.

## 3. The film

12 seconds, 24 fps, 288 frames, rendered with Cycles on an RTX 5090 (OptiX,
OpenImageDenoise).

| Frames | Beat | Camera |
| --- | --- | --- |
| 1–72 | the maquette emerges from darkness | `ModelCam` — 3.1 m → 1.5 m push |
| 73–144 | advance on the pavilion | `CamA` — long dolly across the lake |
| 145–216 | the estate opens into its surroundings | `CamB` — crane up and back |
| 217–288 | resolve into the ceremony space | `CamC` — push down the nave |

A low-resolution preview (`artifacts/cinematic/preview/vistaglass-preview.mp4`,
480 × 270, 16 samples) was rendered and reviewed before the production run, and
it changed the opening: the maquette framing was pulled tight so the model reads
as an object, not a distant speck.

Delivery: VP9 WebM + H.264 MP4 (1280 × 720, silent, ~12 s) and a 1600 × 900
WebP/JPEG poster, all in `apps/web/public/cinema/`.

## 4. Integration

The landing page owns the state machine: `shouldPlayIntro()` in
`apps/web/src/components/IntroFilm.tsx` decides once per mount, `IntroFilm`
mounts `CinematicArrival` (the film overlay), and the hero carries a **Replay
intro** control that mounts it again on demand.

- **Skippable** — the skip control is focused on open; Escape, Enter, Space, a
  click anywhere or the button all dismiss it.
- **No mandatory delay** — the hero is painted underneath immediately. The film
  is asked to `play()` explicitly, so a refused autoplay dismisses the overlay
  instead of leaving the poster on screen; if the media has not started within
  4 s, or errors, it dismisses itself. A hard 16 s ceiling guarantees it never
  lingers.
- **Reduced motion** — `prefers-reduced-motion: reduce` (and `navigator.webdriver`)
  skip the film entirely; the hero still is the fallback. `?intro=1` forces it on
  for the end-to-end tests, `?nointro` turns it off.
- **No replay** — a session-storage flag (`ARRIVAL_SEEN_KEY`) is written when the
  film starts and read by `shouldPlayIntro`, so moving between `/`, `/estate`,
  `/packages`, `/proposal`, `/tour` and `/model` never replays it. The explicit
  replay control is the only way to see it twice.
- **Seamless hand-off** — the overlay fades over 700 ms onto the already-rendered
  hero, whose primary action is the concierge.
- Scroll is locked only while the overlay is visible, and restored on unmount.

The CSS spatial rotunda on `/estate` is untouched and remains the separate
estate-exploration feature.

## 5. The model room (`/model`)

The same Blender scene also ships as an interactive model, so the architecture is
not only filmed but inspectable.

`artifacts/cinematic/export_glb.py` loads the cinematic `.blend` and writes
`apps/web/public/models/vistaglass-pavilion.glb`:

- **Scope** — the Estate scene only; lights, cameras, mist cards and the maquette
  studio are removed.
- **Site plate** — terrain and water are boolean-cut to a 78 m radius disc and
  everything outside it is deleted, so the model reads as an architectural site
  model rather than an 800 m plain.
- **Vegetation** — the 96 firs are thinned to the 14 that frame the pavilion, and
  leaf cards are thinned face-by-face rather than decimated, which would collapse
  them into spikes.
- **Materials** — every procedural Cycles node tree is replaced with a single
  Principled BSDF carrying the art-directed base colour, roughness and metalness;
  glass becomes alpha-blended, practicals stay emissive, and only organic
  geometry gets per-vertex tonal variation.
- **Compression** — Draco, quantised positions, no UVs or tangents: 251,719
  triangles drawn in 3.2 MB. The count is read back out of the written GLB, so
  it includes the bevels applied at export.

The viewer (`apps/web/src/components/ModelStage.tsx`) is a lazy-loaded three.js
route. It adds orbit/zoom with damping, a starting architectural three-quarter
view, auto-rotate that stops on first interaction, a dusk/daylight swap with a
matching environment map, a wireframe view, reset, arrow-key orbiting for
keyboard users, a progress bar, and a graceful error state. Rendering pauses when
the stage scrolls off screen or the tab is hidden, and auto-rotate is off under
`prefers-reduced-motion`.

## 6. Evidence

| Item | Path |
| --- | --- |
| Refined scene | `artifacts/cinematic/vistaglass-cinematic.blend` |
| Scene source | `artifacts/cinematic/build_scene.py`, `vg_lib.py` |
| Reviewed stills | `artifacts/cinematic/stills/` |
| Animation preview | `artifacts/cinematic/preview/vistaglass-preview.mp4` |
| Final film | `apps/web/public/cinema/` |
| Screenshots | `artifacts/vistaglass-*.png` |
| Customer journey | `artifacts/vistaglass-journey.webm` |
| Interactive model | `apps/web/public/models/vistaglass-pavilion.glb` |
| Model screenshots | `artifacts/model-room-{desktop,daylight,wireframe,orbit,mobile}.png` |
