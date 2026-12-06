# Round 09: Architectural Reconstruction and Blender Production Receipt

Concept visualization only, not venue photography. Checkpoint before work: `.agentplace-checkpoints/before-09-1796521752.tgz`.

## Diagnosis (08E inspection renders)
The 08E interior was populated, but the exterior read as a hollow greenhouse for four reasons:
- a near-black roof mass with bronze rafters, which read as a dark polygon;
- a thin plinth;
- dark mirror glass;
- a flat, empty context.

Seating was 108 seats in 9 rows, and the florals were icosphere blobs.

## Rebuild (scripted, `.vgtools/`)
- **Plinth and stairs (`pv_arch.py`):**
  - basalt shadow course and a 0.12 m limestone coping that oversails by 0.11 m;
  - cheek-block caps, bronze step nosings, and bronze handrails on both flights.
- **Entrance (`pv_arch.py`):** bronze portal with pilasters, a stepped head with an LED reveal, and a limestone threshold.
- **Roof (`pv_arch.py`):**
  - glulam oak rafters with curved knee braces, a collar, a king post and a ridge beam;
  - bolted bronze plates at knee, collar and apex, and steel tie rods with bronze bosses;
  - warm-grey standing-seam deck (seams every 0.45 m), layered fascia and gutter with a drip band, and verge trims;
  - LED-lit oak purlins;
  - glazed upper zone: 24 mm glass in bronze bars and caps, with a ridge cap;
  - ceiling downlights.
- **Interior (`pv_interior.py`):**
  - 140 seats: 2 × 10 pews × 7 seats, with individual cream cushions, book ledges and row plates;
  - a 1.2 m aisle;
  - modelled roses (about 96 triangles each) and leaves;
  - a bronze floral arch over a shaped-trestle oak altar, round pedestals and bronze dais nosings.
- **Materials (`pv_build.py`):** `Metal.Roof` and `Timber.Glulam` added. The stained-screen emission was reduced (0.9 → 0.4) to stop blowout.
- **Context (`pv_context.py`, render only):**
  - jointed limestone terrace, lawn and rippled water;
  - eight 7–10 m trees positioned off the sightlines;
  - bronze path bollards.
- **Lighting (`pv_render.py`):** `PV_LIGHT=day` (HDRI plus afternoon sun, artificial light ×0.22) or `dusk` (blue-hour tinted sky, bollards lit).

## Outputs
- **Editable source:** `agent-dev-server/node_modules/.vgcache/work/pavilion-09.blend` (6.2 MB, 72 objects). It is kept out of the app because large tracked files fail capture.
- **Render-ready bake:** `pavilion-09-render.blend` (20.7 MB).
- **Web GLB:** `agent-dev-client/static/atelier-assets/vistaglass-pavilion-09.glb`
  - Draco, 1,247,940 bytes, 277,180 triangles;
  - 72 meshes, 32 materials, 9 textures;
  - bounds [−6.605, −0.1, −15.45] to [6.605, 8.081, 11.2].
  - The only inventory warnings are untextured meshes with no UVs (by design).
- **Renders:** `agent-dev-client/static/atelier-assets/09-*.jpg`, Cycles, 1280×720, rendered in 4 bands:
  - exterior day, exterior blue hour, interior ceremony, roof structure and cutaway;
  - plus a 960×540 round trip of the shipped GLB (`09-glb-roundtrip-three-quarter.jpg`).

## Viewer integration
- GLB_SRC now points to the 09 GLB.
- **New "From the altar" view:**
  - camera on the dais, orbit limits polar 1.42–1.75, distance 2.2–6.1, azimuth ±0.62;
  - aisle walk transitions to and from the nave and the exterior.
- **Daylight/Evening dock toggle:**
  - the site changes sky palette, stars, sun direction, water sun and colour, and festoon/lantern glow;
  - the viewer changes sun, hemisphere, lamps, uplights, dais key, emitters, fog, exposure, environment strength and bloom, and regenerates PMREM and the shadow map.
- Tree changes: specimen trees scaled down about 25–35%, with welded smooth crowns and 12-segment conifers.
- The deck has a fourth stop, and the tags were updated.
- The existing behaviour is unchanged: orbit, zoom, auto-turn, Reset, Approach, Roofline and Ceremony aisle.

## Verification
- **Camera clearance (`clearance.mjs` against the shipped GLB):**
  - every guided walk, including exterior → altar: ≥ 0.70 m;
  - nave orbit shell: ≥ 0.26 m;
  - altar orbit shell: ≥ 0.38 m;
  - nave ↔ altar walk: ≥ 0.89 m.
- **GLB round trip:** the decoded shipped GLB was imported into Blender and rendered under the same rig. Its geometry matches the authored render.
- **Build:** 0 errors, 0 warnings.
- **Regression suite:** 40/40 passed (pricing, quotes, proposal, tour, port, citations, surfaces, presentation contract).
- **Browser:** the Preview at 1568 px desktop and 390 px mobile shows the 4-stop deck, the composer and Speak.
- **Not verifiable here:**
  - The hosted browser has no WebGL2, so it shows the cinematic edition. The live 3D views, the Daylight toggle and a browser-vs-Blender comparison need a GPU browser.
  - No GPU/OptiX: Cycles ran on throttled CPU, so the renders have low sample counts and are denoised.
  - Git push is unavailable because the connection is read-only.
- **No changes to:** pricing, quotes, API contracts, proposals, packages or tour.
