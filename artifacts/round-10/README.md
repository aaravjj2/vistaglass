# Round 10 evidence — pavilion integration

Captured on the local Windows machine with real Chrome on hardware ANGLE/D3D11
(`ANGLE (Intel, Intel(R) Graphics (0x00007D67) Direct3D11 vs_5_0 ps_5_0, D3D11)`).
The renderer string is written into the exhibit's diagnostics panel and printed by the
verification script; no mocked WebGL context was used.

## Files

| File | What it shows |
| --- | --- |
| `gpu-approach.png`, `gpu-roof.png`, `gpu-nave.png`, `gpu-altar.png` | The four guided viewpoints on the Round 09 GLB, Tier 1 |
| `gpu-daylight.png` | Daylight lighting mode |
| `gpu-dragged.png` | After a real pointer drag on the canvas |
| `gpu-tier2.png` | Tier 2 lightweight WebGL2 |
| `plates-approach.png`, `plates-nave.png`, `plates-daylight.png` | Tier 3 Blender plates, no canvas |
| `homepage-pavilion.png` | The exhibit integrated into the homepage under `#pavilion` |
| `mobile-3d.png`, `mobile-plates.png` | 390 × 844 layouts, zero horizontal overflow |
| `pavilion-tour.webm` | 41 s recorded tour: four viewpoints, daylight, turn, interior |
| `build.log` | Production build output (not committed; logs are gitignored) |

## Reproduce

```bash
npm run dev                     # API 4000 + web 5173
node artifacts/round-10/verify.mjs   # screenshots + tier/context checks
node artifacts/round-10/record.mjs   # the tour recording
npx playwright test                  # full regression suite
```

`verify.mjs` and `record.mjs` are verification scripts, not part of the application build.

## Measured scene

72 meshes, 275,596 triangles, 104 geometries and 33 textures after load; 20 textures in
Tier 2 (no reflection target, no bloom, no background compile). The model URL is
`/atelier-assets/vistaglass-pavilion-09.glb`, 1,247,940 bytes.

## Blender

No turntable sequence accompanies this evidence: Blender is not installed on this machine
and the Blender MCP addon reported no running application, while the editable Round 09
`.blend` masters are absent from the recovered snapshot. Tier 3 therefore uses the six
shipped Round 09 renders as fixed viewpoints. See `docs/ROUND-10-PAVILION.md`.
