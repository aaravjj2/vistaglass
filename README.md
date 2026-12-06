# Vistaglass Lakeside Estates

An independent, locally runnable full-stack application for **Vistaglass Lakeside Estates** — the Agent Games: Main Street Edition wedding venue concept. The experience is built around **The Glasshouse Journal** identity: editorial lakeside luxury, actual estate imagery, and a live proposal studio backed by a deterministic TypeScript pricing core.

> Planning estimates are nonbinding. Rates and terms lock on the date a contract is written, not the tour date. Required $1,000,000 event insurance is purchased separately. Architectural imagery is a conceptual visualization of a fictional estate.

## Repository

```
C:\Vistaglass
```

Existing production assets remain untouched at `Production/Assets/`. The web app consumes optimized copies in `apps/web/public/estate/`, synced by `npm run sync:assets`.

## Quick start

Requirements: Node.js **22.12+**, npm **10+**, Git.

```bash
cd C:\Vistaglass
npm install
npm run dev
```

Open **http://127.0.0.1:5173**.

The API listens on **http://127.0.0.1:4000**. Vite proxies `/api` to it, so the browser only talks to one origin during development.

Production-style local run:

```bash
npm run build
npm start
```

Then open **http://127.0.0.1:4000** — the API serves the built web app and the same `/api` routes.

## What is implemented

- **The pavilion** on the homepage at `#pavilion` and in the model room at `/model`: the Round 09 pavilion GLB authored in Blender and drawn with three.js — four guided viewpoints (approach, roofline, ceremony aisle, from the altar), drag/zoom/reset, daylight and blue hour, annotated details and a slow turn. Three quality tiers: full GPU, lightweight WebGL2, and a Blender-plate fallback when WebGL2 is unavailable.
- **Cinematic arrival** at `/`: a 7.6-second Blender-rendered film of the pavilion (`glass-and-water.mp4`) that opens the page once per session on screens wider than 600 px, is skippable from the first frame, never blocks loading, and is skipped entirely under `prefers-reduced-motion`. Beneath it, the hero, film grain, scroll cue and dusk editorial chapter.
- **Guided concierge** on the arrival page: occasion → guests → service style → date, then a real server-fetched estimate and a handoff into the proposal.
- **Estate experience** at `/estate` with the estate narrative, atmosphere facts, a dependency-free **3D spatial rotunda** (drag, arrow keys, index and prev/next controls) and overnight accommodation.
- **Package explorer** at `/packages`: all six published packages, up to three selected side by side, a comparison table and proposal handoff.
- **Proposal studio** at `/proposal` with six published packages, date and guest revisions, conditional add-ons, incentives, lodging units, bar arrangements, an itemised ledger, dual-bound Missouri tax, payment schedule, day-rate comparison and disclosures.
- **Tour preparation** at `/tour`: visit format, date/window, party details and focus, then a private preparation brief with copy and `.txt` download controls. It intentionally sends nothing.
- **Deterministic pricing** in `packages/domain`, shared by the API and frontend types. The browser never calculates prices.
- **API boundary** with health, catalogue and quote endpoints.
- **Tests**: domain acceptance tests, API boundary tests, and Playwright browser tests across all routes.
- **Screenshots** in `artifacts/`.

## Architecture

```
React + TypeScript (apps/web)
        │  typed JSON over /api
        ▼
Express + TypeScript (apps/api)
        │  pure function calls
        ▼
Shared domain contracts + pricing (packages/domain)
```

| Layer | Path | Responsibility |
| --- | --- | --- |
| Web | `apps/web` | The Glasshouse Journal UI, proposal inputs, server-fetched quote rendering. |
| API | `apps/api` | HTTP boundary, validation errors, catalogue, quote calculation, production static host. |
| Domain | `packages/domain` | Package catalog, quote/payment/disclosure contracts, deterministic pricing engine. |
| Assets | `Production/Assets` → `apps/web/public/estate` | Original PNGs preserved; optimized AVIF/WebP used by the app. |
| Tests | `packages/domain/src/*.test.ts`, `apps/api/src/*.test.ts`, `tests/e2e` | Acceptance, boundary and browser smoke coverage. |

The API is the only place that calls `calculateQuote`. The frontend imports **types only** from `@vistaglass/domain`, keeping the financial boundary explicit.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/PRICING.md](docs/PRICING.md) and [docs/CINEMATIC.md](docs/CINEMATIC.md).

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Unified API + web development launch. |
| `npm run build` | Build the API bundle and production web assets. |
| `npm start` | Serve the built app and API from port 4000. |
| `npm run typecheck` | Strict TypeScript checks for all workspaces. |
| `npm test` | Domain acceptance suite and API boundary tests. |
| `npm run test:e2e` | Playwright smoke tests in real Chrome (desktop + 390px mobile). |
| `npm run test:all` | Unit/API tests followed by browser tests. |
| `npm run sync:assets` | Copy optimized estate assets from `Production/Assets`. |

## API

| Method | Route | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status and active pricing version. |
| `GET` | `/api/catalog` | Six package definitions and capacity/tax constants. |
| `POST` | `/api/quote` | Deterministic quote from `QuoteRequest`; structured `400` on invalid input. `/api/quotes` remains an alias. |

Example:

```bash
curl -X POST http://127.0.0.1:4000/api/quote ^
  -H "content-type: application/json" ^
  -d "{\"packageId\":\"momentum\",\"eventDate\":\"2027-10-16\",\"guestCount\":140}"
```

Authoritative flagship result: **$34,365.20 – $34,532.64** for a 140-guest peak Saturday Momentum wedding.

## Tests and evidence

Latest verified run (2026-12-06, `round-10/pavilion-port`):

- Domain pricing suite: **14 passing**.
- API suite: **7 passing**.
- Browser suite: **24 passing** — 8 smoke tests, 9 pavilion tests (four viewpoints, mobile, context-loss recovery, loading plate, desktop composition at 1440/1280/1024, Blender-plate fallback, missing WebGL2 with an explanation instead of a dead retry, decoder failure, lightweight tier), 3 round-05 tests, 2 journey recordings and 2 screenshot captures (Chrome, desktop 1440×960 and mobile 390×844), covering every route, the concierge, the 3D rotunda, package comparison, tour brief preparation, mobile overflow, the pavilion viewer and the opening film.
- TypeScript typecheck: **passing**.
- Production build: **passing**.

Screenshots:

- Round 05 review, every route on desktop and mobile: `artifacts/round-05/after/`
- Round 05 comparisons, studies and recordings: [artifacts/round-05/README.md](artifacts/round-05/README.md)
- The root `artifacts/vistaglass-*.png` set is earlier evidence, kept as history.

## 3D and Blender status

The pavilion is a real 3D model: the Round 09 GLB at `apps/web/public/atelier-assets/vistaglass-pavilion-09.glb`, **1,247,940 bytes**, 72 meshes, 275,596 triangles and 16 materials, with its Draco decoder served locally from `apps/web/public/atelier-assets/draco/`. `/model` and the homepage draw it with three.js under a four-viewpoint camera rig, with drag, zoom, reset, daylight/evening and a slow turn; the route stays lazy-loaded so three.js never enters the landing bundle.

Rendering adapts to the device: Tier 1 is the full scene, Tier 2 halves the lamps and drops reflections/bloom at a capped pixel ratio, and Tier 3 replaces the canvas with the Round 09 Blender renders when WebGL2 is unavailable. The exhibit distinguishes missing WebGL2, renderer creation failure, model/decoder failure, shader failure, load timeout and context loss, and offers to retry 3D after a failure. Full detail, including why no Blender turntable was generated, is in [docs/ROUND-10-PAVILION.md](docs/ROUND-10-PAVILION.md).

The arrival film is rendered from the same Blender work by `artifacts/round-05/production.py` and encoded to `apps/web/public/cinema/glass-and-water.mp4` (7.58 s, 1.24 MB). Render and encode commands are in [artifacts/round-05/README.md](artifacts/round-05/README.md); `docs/CINEMATIC.md` remains the record of the earlier 12-second estate film, which is still in `apps/web/public/cinema/` for review but is no longer loaded by the app.

The **CSS 3D rotunda** (`apps/web/src/components/SpatialRotunda.tsx`) is a separate, dependency-free feature: on `/estate` it arranges seven estate renders on a cylinder with perspective, drag-to-turn physics, pointer and keyboard controls, an accessible index and a responsive flat fallback.

## Pricing provenance and blockers

The authoritative PRD is preserved at [docs/PRD.md](docs/PRD.md), copied from the supplied Vistaglass PRD. The pricing engine was re-derived strictly from that PRD and verified against acceptance tests TC-01 through TC-08.

The previously described hosted implementation (`shared/vistaglass-pricing.ts` and its wrapper inside the Agentplace project) was **not present in the local workspace** and no local snapshot or credentials were available. Before hosted production deployment, that implementation must be compared with `packages/domain/src/pricing.ts` for parity or replaced by this engine; do not maintain two independent price sources.

Not connected in this foundation build (intentional):

- Live availability, tour booking, CRM, email, voice, and payment collection.
- Persistent quote revisions or user accounts.
- Agentplace deployment. The domain engine and `POST /api/quotes` contract are shaped for later Agentplace tool integration; no deployment was performed.

## Constraints respected

- Work confined to `C:\Vistaglass`.
- No Verdict or mortgage files modified.
- No Codex.
- No purchases, public deployment or new infrastructure.
- Existing production assets preserved.

## Brand and compatibility

**The Glasshouse Journal** is the selected creative direction: warm ivory, deep Ozark slate, restrained champagne, editorial serif headlines, architectural imagery, and plain-language financial transparency.

For eventual Agentplace integration, keep `QuoteRequest`, `QuoteResult`, `pricingVersion` and the deterministic `calculateQuote` boundary stable. Agentplace's `CalculateVistaglassQuote` tool can delegate to the same engine rather than duplicating arithmetic in prompts or model-authored UI.
