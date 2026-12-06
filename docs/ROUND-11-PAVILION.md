# Round 11 — Visual Reconstruction, GPU Performance & Final Integration

Round 11 takes over from `round-10/pavilion-port` (`4e7032e`), resolves the UI/composition issues and 17–27 FPS GPU bottleneck on the integrated Round 09 pavilion, reconstructs the editable Round 09 `.blend` source via Blender 5.2.5 LTS + RTX 5090 OptiX, and ships a 36-angle Blender turntable for non-WebGL browsers.

## Measured GPU performance (Intel(R) Graphics, ANGLE D3D11)

| Scenario | Round 10 Baseline | Round 11 Final | Speedup |
| --- | --- | --- | --- |
| Tier 1 Idle Approach | 25.5 FPS (39.14 ms, 614 draws, 3.72M tris) | **158.0 FPS** (6.33 ms, 180 draws, 575k tris) | **6.2×** |
| Tier 1 Drag Rotation | 27.2 FPS (36.75 ms, 613 draws, 3.72M tris) | **170.7 FPS** (5.86 ms, 179 draws, 576k tris) | **6.3×** |
| Tier 1 Idle Nave (floor mirror) | 16.9 FPS (59.19 ms, 710 draws, 4.79M tris) | **100.0 FPS** (10.00 ms, 117 draws, 387k tris) | **5.9×** |
| Tier 1 Idle Altar | 19.9 FPS (50.34 ms, 691 draws, 4.53M tris) | **124.5 FPS** (8.03 ms, 116 draws, 386k tris) | **6.3×** |
| Tier 2 Idle Approach | 40.9 FPS (24.46 ms, 598 draws, 3.72M tris) | **240.1 FPS** (4.17 ms, 111 draws, 387k tris) | **5.9×** |

Note: Round 11 measurements ran at a substantially larger canvas (`1342×576` CSS px vs Round 10's `887×486`).

### Root causes resolved

1. **Hidden full-scene transmission render pass**: `MeshPhysicalMaterial({ transmission: 1 })` on glazing/crystal forced Three.js to execute a second full-scene opaque render pass + GPU mipmap generation every frame. Replaced with physical clearcoat/env-reflective glass (`depthWrite: false`, crisp interior transparency) — zero extra render pass.
2. **Uncached double planar reflections**: Both `Water` (`1024×1024`) and interior `floorMirror` (`768×512`) re-rendered the entire scene on every frame even when stationary. Cached planar reflections when camera pose is stationary, throttled motion updates to every 2nd frame, excluded distant/outdoor clutter from `floorMirror`, reduced `Water` to `512×512` (`256×256` static-cached per viewpoint on Tier 2), and reduced `floorMirror` to `512×340`.
3. **Oversized terrain & point-light loop pressure**: Reduced terrain grid from `230×230` (105,800 tris) to `96×96` (18,432 tris), consolidated 24 lights to 13 well-placed lights on Tier 1 (6 on Tier 2), cached dusk/day PMREM targets so Daylight toggles instantaneously, and added adaptive DPR scaling if active frame time exceeds 24 ms.

## Visual & layout reconstruction

- **Full-width `/model` composition**: Replaced the cramped side-by-side split screen with a refined editorial header band above an uninterrupted full-width pavilion stage (`1342×576` at 1440px).
- **Unified Glasshouse Journal vitrine**: Removed the duplicate masthead, floating sky `"Drag to rotate"` pill, and default floating CAD-style callouts (annotations are now opt-in via the pin button).
- **Fixed broken button styling**: Scoped button resets inside `.pv` so `Estate film`, `Weekend plate`, `Daylight`, and `Retry 3D` render as crisp dark-bronze editorial controls instead of OS-default gray boxes.
- **Refined landscape & lighting**: Replaced beaded ball-caterpillar hedges and round white corner spheres with continuous linear hedging and low olive-sage foliage drifts; toned down festoon bloom and corner pier uplight hotspots; synced Daylight captions across live 3D and plates.
- **Mobile & tablet parity**: Docked mobile controls cleanly in a horizontal bottom strip that leaves 100% of the pavilion unobstructed (`0` px horizontal overflow).

## Blender reconstruction & Tier 3 turntable

- Reconstructed the editable 72-object Round 09 Blender source (`artifacts/round-11/pavilion-09.blend`, 6,173,255 bytes) directly from `agentplace/round-09/.vgtools/pv_build.py` using Blender 5.2.5 LTS.
- Rendered a 36-angle blue-hour exterior turntable (`apps/web/public/atelier-assets/turntable/frame-00.webp`..`frame-35.webp`, `720,746` bytes total) via Cycles OptiX on the local NVIDIA GeForce RTX 5090 Laptop GPU.
- Tier 3 (`?tier=3` or non-WebGL2 browsers) displays the Round 09 Blender plates on load and lets visitors drag or step through the 36-angle turntable on the Approach view, explicitly labeled `"36-angle turntable · Drag to turn"`.

## Evidence (`artifacts/round-11/`)

- `gpu-approach.png`, `gpu-roof.png`, `gpu-nave.png`, `gpu-altar.png`, `gpu-daylight.png`
- `homepage-pavilion.png`, `mobile-pavilion.png`, `tier3-turntable.png`
- `pavilion-tour.webm` (concise interaction recording)
- `pavilion-09.blend` (reconstructed editable Round 09 source)
