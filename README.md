# Vistaglass Lakeside Estates

A locally runnable, full-stack web application for **Vistaglass Lakeside Estates** — built around **The Glasshouse Journal** visual identity: an interactive 3D Glass Pavilion, editorial photography, a guided planning concierge, and a live proposal studio backed by a deterministic TypeScript pricing engine.

> Planning estimates are nonbinding. Rates and terms lock on the date a contract is written, rather than the tour date. Required $1,000,000 event insurance is purchased separately. Architectural imagery and 3D scenes are conceptual visualizations of a fictional lakeside estate.

---

## Quick Start

**Requirements:** Node.js **22.12+**, npm **10+**, Git.

```bash
npm install
npm run dev
```

Open **http://127.0.0.1:5173** in your browser.

Vite serves the React frontend on port `5173` and proxies `/api/*` requests to the Express API listening on **http://127.0.0.1:4000**.

### Production-Style Local Run

```bash
npm run build
npm start
```

Open **http://127.0.0.1:4000** — the Node API serves both the built single-page web bundle (`apps/web/dist`) and `/api/*` routes from one origin.

---

## Experience & Routes

| Route | Purpose |
| --- | --- |
| `/` | **Homepage & 3D Pavilion Intro:** Opens directly on the interactive 3D Glass Pavilion hero (`#pavilion`) with guided viewpoints, followed by the arrival film/plate showcase, estate story, concierge estimator, and proposal handoff. |
| `/model` | **Full Model Room:** Dedicated architectural inspection room for the Round 09 Glass Pavilion with full-width canvas framing and tier/GPU diagnostics. |
| `/estate` | **Estate & Accommodation:** Lakeside estate narrative, atmosphere details, overnight residences, and the CSS 3D spatial rotunda (`SpatialRotunda`). |
| `/packages` | **Package Explorer:** All six wedding collections with side-by-side comparison for up to three selected packages and direct proposal handoff. |
| `/proposal` | **Proposal Studio:** Interactive collection, date, guest count, conditional add-ons, incentives, lodging, and bar configuration with a server-calculated itemized ledger, Missouri tax bounds, and payment schedule. |
| `/tour` | **Private Tour Preparation:** Visit format, preferred window, party details, and focus areas generating a printable/downloadable `.txt` brief (no backend submission). |

---

## 3D Pavilion & Adaptive Rendering

The interactive pavilion at `#pavilion` and `/model` loads the Blender-authored Round 09 model (`apps/web/public/atelier-assets/vistaglass-pavilion-09.glb` — **1,247,940 bytes**, 72 meshes, 275,596 triangles) using Three.js and a local Draco decoder (`apps/web/public/atelier-assets/draco/`), lazy-loaded so Three.js never blocks non-3D routes.

### Controls & Camera Rig
- **Four guided viewpoints:** `01 Approach`, `02 Roofline`, `03 Ceremony aisle`, and `04 From the altar` with collision-clear spline paths when moving between exterior and interior spaces.
- **Exterior auto-rotation & orbit:** Smooth idle turntable rotation on arrival that pauses immediately on drag, dial scrub, or `Pause`, plus scroll/pinch zoom, daylight/blue-hour lighting toggle, optional architectural labels, and camera reset.

### Quality Tiers & Hardware Adaptation
| Tier | Behavior |
| --- | --- |
| **Tier 1 (Hardware WebGL2)** | Full architectural scene with cached planar water/marble reflections, dusk & daylight PMREM environments, and soft lighting. Automatically switches integrated GPUs (`isIntegratedGpu`) to `pixelRatio: 1`, native MSAA (`antialias: true`), and single-pass rendering without bloom overhead, while pacing passive auto-rotation at ~30 FPS and boosting to uncapped refresh rates on interaction. |
| **Tier 2 (Lightweight WebGL2)** | Triggered automatically on software rasterisers / low-memory GPUs (or via `?tier=2`), halving light counts and disabling floor mirror reflections and post-processing. |
| **Tier 3 (Non-WebGL Fallback)** | Triggered automatically when WebGL2 is unavailable (or via `?tier=3`), presenting Round 09 Blender renders across all four viewpoints and an interactive 36-angle Cycles turntable (`apps/web/public/atelier-assets/turntable/frame-00.webp`..`frame-35.webp`) on the Approach view. |

- **Arrival Film:** Rendered from the Round 09 pavilion (`apps/web/public/cinema/glass-and-water.mp4`), playable on demand from the exhibit or `?intro=1` (subject to `prefers-reduced-motion`).

---

## Architecture & Workspace Layout

```text
React + TypeScript (apps/web)
        │  typed JSON over /api
        ▼
Express + TypeScript (apps/api)
        │  pure function calls
        ▼
Shared contracts + deterministic pricing (packages/domain)
```

| Path | Responsibility |
| --- | --- |
| `apps/web` | React 19 + Vite frontend, Three.js pavilion viewer, Glasshouse Journal styles, and server-fetched quote UI. |
| `apps/api` | Express 5 HTTP boundary, request validation, `/api/health`, `/api/catalog`, `/api/quote`, and production static hosting. |
| `packages/domain` | Package catalog, pricing constants, validation types, and pure `calculateQuote` engine (the frontend imports types only). |
| `Production/Assets` | Optimized `.avif`, `.webp`, and `manifest.json` estate assets synced to `apps/web/public/estate/` by `npm run sync:assets`. |
| `scripts/sync-assets.mjs` | Pre-dev and pre-build asset copy script. |
| `tests/e2e` | Playwright end-to-end suite covering desktop & mobile viewports, 3D tiers, fallbacks, pricing boundaries, and screenshots. |
| `docs/` | Architecture, pricing specification, PRD, and Round 10/11 engineering notes. |

---

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start API (`4000`) and Vite web dev server (`5173`) concurrently. |
| `npm run build` | Sync estate assets and build `@vistaglass/api` and `@vistaglass/web`. |
| `npm start` | Serve the built production app and API on port `4000`. |
| `npm run typecheck` | Run `tsc --noEmit` across `packages/domain`, `apps/api`, and `apps/web`. |
| `npm test` | Run Vitest suites for `@vistaglass/domain` and `@vistaglass/api`. |
| `npm run test:e2e` | Run the full Playwright Chromium suite across desktop and mobile. |
| `npm run test:all` | Run unit/API tests followed by Playwright E2E tests. |
| `npm run sync:assets` | Sync optimized `.avif`/`.webp` assets and `manifest.json` from `Production/Assets`. |

---

## API Boundary

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status and active `pricingVersion`. |
| `GET` | `/api/catalog` | Six published wedding collections, capacity limits, and tax constants. |
| `POST` | `/api/quote` | Calculates a deterministic `QuoteResult` from `QuoteRequest` (`/api/quotes` supported as an alias). Returns structured `400` validation errors on invalid inputs. |

Example quote request (PowerShell / Windows or bash):

```bash
curl -X POST http://127.0.0.1:4000/api/quote \
  -H "content-type: application/json" \
  -d '{"packageId":"momentum","eventDate":"2027-10-16","guestCount":140}'
```

Flagship reference calculation: **$34,365.20 – $34,532.64** for a 140-guest Peak Saturday *Momentum* wedding (Friday ceremony savings `$1,088`, off-peak savings `$1,748`). All arithmetic lives strictly inside `packages/domain`.

---

## Verification

Latest full-suite verification on `main`:

- **TypeScript (`npm run typecheck`):** passing across `@vistaglass/domain`, `@vistaglass/api`, and `@vistaglass/web`.
- **Unit & API tests (`npm test`):** `14/14` passing in `packages/domain/src/pricing.test.ts` and `7/7` passing in `apps/api/src/app.test.ts`.
- **End-to-end (`npm run test:e2e`):** `25/25` passing in Chromium covering all routes, desktop (`1440×900` / `1280×720`) & mobile (`390×844`) responsive composition, 3D viewpoint transitions, drag-to-pause behavior, context-loss recovery, WebGL2 fallbacks (Tier 2 & Tier 3 turntable), concierge flow, package comparison, proposal calculations, and tour brief preparation. *(Playwright review screenshots/videos write into `artifacts/`, which is gitignored.)*

---

## Documentation & Scope Notes

- See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/PRICING.md](docs/PRICING.md), [docs/PRD.md](docs/PRD.md), [docs/ROUND-10-PAVILION.md](docs/ROUND-10-PAVILION.md), [docs/ROUND-11-PAVILION.md](docs/ROUND-11-PAVILION.md), and [docs/CINEMATIC.md](docs/CINEMATIC.md).
- Intentionally omitted in this standalone foundation build: live calendar availability, CRM/email/voice integrations, payment processing, and persistent server-side accounts.
