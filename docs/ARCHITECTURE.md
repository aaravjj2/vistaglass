# Architecture

## Shape

This repository is a small npm-workspaces monorepo with one deployable application and one shared domain package.

```
apps/web        React 19 + Vite + React Router — The Glasshouse Journal UI
apps/api        Express 5 + TypeScript — HTTP boundary and static host
packages/domain Shared contracts + deterministic pricing engine
tests/e2e       Playwright browser smoke tests
scripts         Asset synchronisation
```

```
Browser ──typed JSON──▶ Express API ──pure functions──▶ @vistaglass/domain
   ▲                                                          │
   └────────────── rendered quote result ◀────────────────────┘
```

The web app imports **types only** from `@vistaglass/domain`. It does not import `calculateQuote`. Pricing happens exactly once, inside the API process.

## Why this boundary

- A single source of truth for money. UI revisions cannot drift from server totals.
- The quote contract (`QuoteRequest` → `QuoteResult`) is already the shape an Agentplace tool can expose later.
- The domain engine has no HTTP, React, environment or clock dependencies beyond `calculatedAt`, so it is directly unit-testable.
- The API can serve the built frontend in local production mode, giving one origin and one launch command.

## Domain model

`packages/domain/src/types.ts` owns:

- Package identifiers, season and day bands.
- `QuoteRequest`, `QuoteResult`, `QuoteLine`, `PaymentPlan`, `QuoteDisclosure`.
- Published constants: 225-guest cap, 50-guest Micro cap, 20% service charge, 7.475% Missouri F&B tax, pricing version.

`packages/domain/src/catalog.ts` owns the six published package definitions, including human-facing summaries, inclusions, boundaries and capability flags. Capability flags prevent the UI and engine from applying options that a package does not publish.

`packages/domain/src/pricing.ts` is the deterministic engine. It validates input, classifies the date, looks up published rates, computes each package total in integer cents, builds the payment plan, and attaches disclosures. It never invents a missing rate: unsupported combinations raise `QuoteValidationError`.

## HTTP API

| Method | Route | Behaviour |
| --- | --- | --- |
| `GET` | `/api/health` | Status and active pricing version. |
| `GET` | `/api/catalog` | Six package definitions, capacity and tax constants. |
| `POST` | `/api/quote` | Validates a `QuoteRequest`, returns `{ quote }`, or a structured `400`. `/api/quotes` is an alias. |
| `*` | `/api/*` | JSON `404`. |
| `GET` | non-API routes | Serves `apps/web/dist` when it exists, with SPA fallback. |

Validation errors have the shape:

```json
{
  "error": {
    "code": "MICRO_WEDDING_CAPACITY",
    "message": "Micro-Weddings are capped at 50 guests. ...",
    "field": "guestCount"
  }
}
```

The server listens on `127.0.0.1:4000`. Vite proxies `/api` from `127.0.0.1:5173` during development, so the browser uses one origin.

## Frontend

- `/` is the cinematic arrival and concierge: a 7.6-second Blender-rendered film that opens once per session on wide screens and can be skipped from its first frame, the hero, film grain, scroll cue, dusk editorial chapter, a guided concierge that calls the API for a real estimate, editorial estate narrative, six actual spaces, proposal invitation, practical terms and closing image.
- `/estate` is the estate experience: identity narrative, atmosphere facts, the 3D spatial rotunda and overnight accommodation.
- `/model` is a real three-dimensional model of the pavilion: the cinematic Blender scene exported to a Draco-compressed GLB and drawn with three.js. The route is lazy-loaded so three.js never enters the landing bundle. See [CINEMATIC.md](CINEMATIC.md).
- `/packages` is the package explorer: six published packages, up to three selected for a side-by-side comparison, and proposal handoff.
- `/proposal` is the proposal studio: package, date, guest count, conditional add-ons and incentives on the left; server-fetched itemised quote, dual-bound tax, day-rate comparison, payment schedule and a tour handoff on the right.
- `/tour` is tour preparation: format, date, window, party and focus, then a locally generated preparation brief with copy and `.txt` download. Nothing is transmitted.
- The proposal form and concierge debounce requests and abort stale ones. A failed revision preserves inputs and surfaces the API message.
- Responsive layouts cover desktop, tablet and 390 px mobile. Mobile keeps a fixed estimate summary that scrolls to the ledger.
- Accessibility: skip link, semantic landmarks, labelled controls, visible focus, `aria-live` quote updates, keyboard-operable 3D rotunda and reduced-motion support.

### 3D spatial exploration

`apps/web/src/components/SpatialRotunda.tsx` is a dependency-free CSS 3D carousel. Seven panels are positioned on a cylinder with `perspective`, `preserve-3d`, `rotateY` and `translateZ`; the active panel faces the camera while neighbours recede. It supports pointer drag with snapping, `ArrowLeft`/`ArrowRight`/`Home`/`End`, previous/next buttons and an index. `prefers-reduced-motion` disables transitions globally. No WebGL or new package is required.

The rotunda uses the seven approved estate renders and is independent of the arrival film. The film itself is generated by the reproducible Blender pipeline in `artifacts/cinematic` and integrated by `apps/web/src/components/CinematicArrival.tsx`; see [CINEMATIC.md](CINEMATIC.md).

## Assets

Original production assets live under `Production/Assets` and are never modified. `scripts/sync-assets.mjs` copies the optimized AVIF/WebP variants into `apps/web/public/estate`, where the app addresses them directly. All seven estate image sets are used, with the hero loaded eagerly and the rest lazily.

Cinematic delivery assets live in `apps/web/public/cinema/`: VP9 WebM, H.264 MP4 and a WebP/JPEG poster, produced by `artifacts/cinematic/encode.sh` from the rendered frame sequence. The raw frames are never committed.

The interactive model is the Round 09 pavilion at `apps/web/public/atelier-assets/vistaglass-pavilion-09.glb` (1,247,940 bytes, Draco, 72 meshes / 275,596 triangles), drawn by `apps/web/src/atelier/AtelierModel.tsx`. Its decoder lives in `apps/web/public/atelier-assets/draco/` so the page needs no CDN, with the three.js Draco licence beside it. The earlier Round 05 GLB described by `artifacts/cinematic/export_glb.py` was retired from the app in Round 10; see [ROUND-10-PAVILION.md](ROUND-10-PAVILION.md).

## Testing layers

| Layer | Tool | Coverage |
| --- | --- | --- |
| Domain | Vitest | PRD TC-01–TC-08 plus capacity, date-window, weekday-rate, lodging-unit and nonbinding-estimate guardrails. |
| API | Vitest | Health, catalogue, flagship quote, validation failures, 404 JSON, boundary contract. |
| Browser | Playwright (installed Chrome) | Hero and navigation, live recalc, Friday pivot, API boundary, 3D rotunda controls, package comparison, tour brief, mobile overflow on every route. |
| Visual evidence | Playwright | Desktop, full-page and mobile screenshots of every surface in `artifacts/`. |

## Deliberate exclusions

Live availability, booking consent, CRM, email, voice, payments and authentication are not part of this foundation build. The studio stops at a copyable planning estimate and a handoff area, so those workflows can be added without rewriting pricing.
