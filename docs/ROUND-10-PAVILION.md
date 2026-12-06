# Round 10 — the Round 09 pavilion inside the standalone app

Round 10 ports the recovered Agentplace Round 09 pavilion into `apps/web` and makes
the default `npm run dev` show it. The standalone API, domain package and pricing
engine are untouched: the 140-guest peak Saturday Momentum estimate stays
$34,365.20–$34,532.64, Friday saves $1,088 and the off-peak Saturday saves $1,748.

## Where it lives

| Path | Role |
| --- | --- |
| `apps/web/src/atelier/PavilionExhibit.tsx` | The exhibit: guided stops, film, plate fallback, diagnostics, failure states |
| `apps/web/src/atelier/AtelierModel.tsx` | The Three.js stage, adapted from `agentplace/round-09/.../AtelierModel.tsx` |
| `apps/web/src/atelier/atelier-site.ts` | The procedural lakeside setting and sky, ported verbatim |
| `apps/web/src/atelier/webgl.ts` | Capability probe, tier choice, failure taxonomy |
| `apps/web/src/atelier/icons.tsx` | Local replacements for the lucide icons the surface used |
| `apps/web/src/atelier/pavilion.css` | The Round 09 pavilion styles plus local status/diagnostics rules |
| `apps/web/public/atelier-assets/` | Round 09 GLB, Draco decoder, Blender renders, plates |

The homepage mounts the exhibit under `#pavilion`, directly after the cover; `/model`
renders the same exhibit as the model room. The old procedural `ModelStage` and the
older `/models/vistaglass-pavilion.glb` were removed so no route can load a pre-Round 09
pavilion.

### Platform adapters

The Agentplace surface imported platform-only modules. In the standalone app they are
replaced rather than copied:

- `@/app/lib/components/ErrorBoundary` → a local class boundary in `PavilionExhibit.tsx`.
- `lucide-react` → the small stroke icon set in `atelier/icons.tsx`.
- The vendored `draco-loader.js` → the stock `three/examples/jsm/loaders/DRACOLoader.js`
  with an explicit `/atelier-assets/draco/` decoder path (the vendored file existed only
  to avoid `import.meta.url` defaults).
- A2UI/`A2uiNodeViewProps`, trpc surface registration and the agent runtime are not part
  of the standalone app; the exhibit takes plain props and local state.

## Assets

- `vistaglass-pavilion-09.glb` — **1,247,940 bytes**, MD5 `f57407aa2dcbca70d1adeb3579c87ea1`,
  72 meshes / 275,596 triangles, 16 materials, no embedded images.
- Six Round 09 Blender renders converted to WebP (blue hour, daylight, roof structure,
  ceremony interior, cutaway, GLB round-trip).
- Draco `draco_decoder.wasm`, `draco_wasm_wrapper.js`, `draco_decoder.js` and the
  three.js Draco licence.

The renders and plates are conceptual architectural visualisations, not venue photography.

## Quality tiers

Tiers are chosen from a throwaway WebGL2 probe; `?tier=1|2|3` overrides the choice for QA.

1. **Tier 1** — the authored scene: hardware WebGL2, shadows at 2048, all lamps and
   uplights, marble reflection, bloom, background shader compile.
2. **Tier 2** — lightweight WebGL2: pixel ratio capped at 1, 512 shadows, half the point
   lights, no floor reflection, no bloom, no background compile. Same geometry, cameras,
   drag/zoom/reset, stops and annotations.
3. **Tier 3** — no WebGL2 (or an explicit override): the same four viewpoints drawn from
   the Round 09 Blender renders, plus a daylight/evening plate switch. No canvas is
   created, and the UI says "Architectural plates", never "Interactive 3D".

## Failures the stage distinguishes

`unsupported-webgl2`, `renderer-unavailable`, `model-load`, `decoder-error`,
`shader-error`, `context-lost`, `timeout`, `render-error`. Each has its own message; none
is reported as "WebGL2 unsupported" unless WebGL2 is genuinely absent, and a missing
WebGL2 hides the retry button rather than offering a control that cannot work. The Draco
decoder is preloaded before the GLB, so a failed decoder is reported as `decoder-error`
rather than a generic download error. The diagnostics panel records the renderer string,
limits, scene counts, the selection reason (or the failure that forced the plates) and
the last failure code.

- Loader watchdog: 24 s for the GLB and Draco decoder.
- Background shader compile ceiling: 8 s, then the first frame is drawn directly.
- Page-level ceiling: 45 s for a stage that never signals ready at all (for example a
  failed lazy chunk); the stage's own 24 s watchdog handles model and decoder stalls.
- Context loss: the event is intercepted, the stage pauses, a banner offers retry, and a
  restored context (event or polling the context state) resumes the same scene.
- Composer allocation is optional: if the bloom framebuffer cannot be created the scene
  is drawn directly and the reason is logged, so post-processing loss never shows the
  plates or claims a WebGL2 failure.

## Verification

Real Chrome on this machine, hardware ANGLE/D3D11 (`ANGLE (Intel, Intel(R) Graphics …)`),
not SwiftShader:

- `artifacts/round-10/gpu-approach|gpu-roof|gpu-nave|gpu-altar.png` — the four viewpoints.
- `artifacts/round-10/gpu-daylight.png`, `gpu-dragged.png`, `gpu-tier2.png`.
- `artifacts/round-10/plates-approach|plates-nave|plates-daylight.png` — Tier 3.
- `artifacts/round-10/homepage-pavilion.png`, `mobile-3d.png`, `mobile-plates.png`.
- `artifacts/round-10/pavilion-tour.webm` — a short recorded tour.
- `npx playwright test` — 24 passing, including the pavilion suite: four viewpoints,
  mobile, context-loss recovery, loading plate, desktop composition at 1440/1280/1024,
  plate fallback, missing WebGL2, decoder failure and the lightweight tier.
- `npm run typecheck`, `npm run build` — pass.

## Phase 5 limit: no regenerated Blender turntable

The recovered `.vgtools/` scripts and both GLBs are preserved, but the editable Round 09
`.blend` masters were already missing when the snapshot was recovered
(`agentplace/round-09/README.md`). Regeneration was attempted and blocked on this machine:

- no Blender executable on `PATH` or under Program Files, WinGet, DevOS, Downloads or the
  workspace;
- the Blender MCP server is registered but reported "Could not connect to Blender. Make
  sure the Blender addon is running."

No 36/72-frame Blender turntable was produced, and Tier 3 does **not** claim unrestricted
rotation: it presents four fixed Blender viewpoints with drag-free navigation. A future
run with Blender installed can import `vistaglass-pavilion-09.glb` and produce the
sequence; that would be a turntable of the shipped GLB, not of the missing master, and
would carry that fidelity difference explicitly.
