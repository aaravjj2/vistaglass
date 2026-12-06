# Agent High-Level Architecture

This project is a full-stack TypeScript agent with a React client (`agent-dev-client`) and Node.js
server (`agent-dev-server`). An LLM orchestrates each turn: it reasons in natural language, calls
tools, and writes its answer through interactive components. The browser canvas is that response;
other channels project the same work into forms they can deliver. Vendored Agentplace libraries
provide the shared agent loop, transport, UI protocol, sessions, and channel utilities.

This document is the stable map for understanding and extending the agent. Read the matching Builder
skill and current source for detailed APIs; do not turn this file into an inventory of classes,
methods, tools, or implementation constants.

## System context

The same agent can be reached through several surfaces:

| Surface | Path | Delivery model |
|---|---|---|
| Embedded website (v13 onward) | `/embed.html`, then WebSocket `/ws` | Input, voice or compact controls open the same agent as a full-screen overlay |
| Browser | WebSocket `/ws` | Streaming text, tools, screens, actions, and tRPC over one `RpcPeer` |
| MCP client | Streamable HTTP `/mcp` | Same messaging pipeline, with reasoning removed and screens projected to text |
| HTTP caller | `POST /api/send-message` | Fire-and-forget message into an agent session |
| Messaging channel | Agent-owned adapter | Channel input enters the same messaging service; output is rendered for that channel |
| Trigger or schedule | Durable inbox/handler | Code handles the event directly or passes a bounded request to the LLM |

Preview and Published run the same agent source in separate environments. The platform gateway owns
authentication and routes authorized traffic to the agent VM.

## Ownership boundary

Builder extends the assistant through agent-owned seams. Owner-requested client UI changes may
use the existing shell and component source while preserving transport, identity, state and delivery.
Server infrastructure remains outside ordinary agent UI work; use the matching skill for boundaries.

### Agent-owned

- `agent-dev-server/src/instruction.md` — generated agent role and behavior.
- `agent-dev-server/src/config.ts` — model and voice configuration anchor.
- `agent-dev-server/src/surfaces/**` — authored screen contracts.
- `agent-dev-server/src/bl/tools/impl/**` — custom backend tools.
- `agent-dev-server/src/trpc/routers/**` — deterministic data procedures.
- `agent-dev-server/src/bl/messaging/subagents/**` — generated-agent subagents.
- `agent-dev-client/src/app/agent/**` — authored screen components, renderers, site configuration,
  response presentation, and brand accent.
- `.agent/skills/**` — generated-agent knowledge, judgment and action prerequisites.
- `.agentplace/**` — project description, specification, and maintained architecture notes.

### Platform-owned

- Client `src/app/embed/**` — website bootstrap and presentation, sharing the normal stage.
- Client `src/app/lib/**` — stage shell, transport, state stores, built-in UI, and shared components.
- Server `src/ws/**`, `src/http/**`, `src/services/**`, the core messaging pipeline, built-in catalog,
  generated surface tools, and `bl/config-bridge.ts`.
- Vendored libraries and protocol implementations.

Use the sanctioned agent anchors rather than importing agent configuration or surfaces directly into
platform code. Existing boundary checks reject unsupported platform-to-agent imports.

## Project map

```text
.agent/
├── mcp.json                       external MCP connections
└── skills/<name>/SKILL.md         generated-agent skills, created per use case

.agentplace/
├── high-level-architecture.md     this maintained system map
├── project-description.md         product purpose and current capabilities
└── specification.md               implementation requirements and decisions

agent-dev-client/src/app/
├── agent/                         Builder-editable UI anchors
│   ├── surfaces/                  authored React screen components
│   ├── site-config.ts             brand, appearance, logo, and input placeholder
│   └── theme.css                  per-agent accent
├── embed/                         website entry and overlay presentation
└── lib/                           platform stage, state, transport, and built-ins

agent-dev-server/src/
├── instruction.md                 generated-agent system instruction
├── config.ts                      model and voice anchor
├── surfaces/                      authored screen contracts
├── bl/tools/impl/                 custom backend tools
├── bl/messaging/subagents/        generated-agent subagents
├── trpc/routers/                  deterministic data procedures
├── bl/messaging/                  platform messaging pipeline
├── ws/                            platform browser/session transport
└── http/                          platform HTTP and MCP routes
```

## Turn and session flow

1. A browser, MCP caller, channel, trigger, or schedule supplies a request.
2. The server resolves the session and creates a messaging service for the turn.
3. The system prompt combines `instruction.md`, applicable `.agent/skills`, channel context, and
   relevant session state.
4. A fresh tool registry combines platform tools, the `RenderSurface` screen tool,
   generated-agent custom tools, MCP tools, and subagents.
5. The agent loop streams text, reasoning, tool calls, and screen events. A successful typed-browser
   turn presents one final screen; a bounded recovery pass asks the model to render when its normal
   pass returned only text.
6. Session state and conversation messages are persisted; connected browser clients receive the live
   stream and can reconstruct completed content after reconnect.
7. Browser actions dispatch a new turn carrying stable action identity and context. The renderer
   supplies the visible choice/action label separately as the visitor's message and history caption.

Only one message runs at a time in a session. A bounded queue may hold one additional message. The
browser can reconnect and resume completed content; do not use in-memory objects as durable business
state.

On a fresh standalone browser session, the platform sends `[user opened the agent]` through this same pipeline.
The generated agent's response to that turn is its initial customer arrival. It is not a separate
React route or hardcoded landing page. An embedded agent stays dormant until a visitor opens it,
sends a message, or starts voice. Opening requests the normal arrival; a first typed or voice
interaction uses that request directly, without an extra welcome turn.

## Screen architecture

An authored screen has two entries keyed by the same `component` name:

1. a `ComponentContract` in `agent-dev-server/src/surfaces/`; and
2. a React component in `agent-dev-client/src/app/agent/surfaces/`.

The platform adds each contract to the `RenderSurface` catalog. The LLM calls `RenderSurface` with
one or more sections that name catalog components; the
server emits surface events and the client resolves the matching component. Reusing a `surfaceId`
updates the existing screen in place. A new id creates a new screen position in the turn history.
The browser sends the selected screen as immutable turn context. The model first decides whether the
new request continues that artifact or needs a genuinely different one; continuation may recompose
the whole artifact rather than patching one nested field.

Contracts declare the props the model may provide and, when needed:

- `actions` for events that start a new turn;
- `publishes` for values a screen writes to its data model;
- `fallbackTemplate` for MCP and channels that cannot render React; and
- validation or composition hooks for non-trivial contracts.

`RenderSurface` composes one or more contract-backed sections into one screen. Authored domain
screens may own richer semantic composition: a section whose contract has `compose` expands into
that tree under its own section node, and its `composePartial` streams the same tree while the call
is written, whether it is the only section or one of several.
Do not create a second page-frame component inside the stage.

The shared stage owns viewport layout, scrolling, input, history and the persistent identity mount.
`lib/stage/StageShell.tsx` bootstraps the standalone entry. `useStageController.ts` owns turn selection,
request admission and composer state; `useTurnHistory.ts` synchronizes browser history. `StageLayout.tsx`
owns the canvas, rail and dock, while `StagePage.tsx` maps the selected content to its renderer.
`StageVoice.tsx` keeps the advertised voice engine mounted and owns media shutdown.
The latest selected screen becomes the page. Authored screens own their content hierarchy, measure,
and responsive composition inside the stage frame; they do not own the viewport, root scrolling,
dock, or global navigation.

Compact touch layouts use native document scrolling, including while the keyboard is open.
The shell keeps the dock and history controls fixed using visual-viewport offsets; desktop keeps
its bounded workspace. One backdrop follows the composer or waveform edge through the safe area.
Quick-question chips are not shown above the composer; interactive choices belong in the response.
History previews prefer the last accepted screen, clean its Markdown/URLs and cap display text at
160 characters without changing stored messages.

Each answer needs a recognizable focal region, not merely a changed caption. Optional `highlight` content
describes local emphasis; the composed screen determines which content answers the current request.
Shared headings use a page level for the leading component and a section level for supporting ones.
Preserve keyboard focus, drafts, selection and intentional scrolling as content grows. This template
has no automatic answer-target reveal contract; do not rely on a heading marker to scroll the answer
into view. A changed component or valid Render alone does not prove the response is noticeable.

The canvas opens directly on its response. `SITE_CONFIG.logo` optionally adds a brand mark in the
response scroller; an absent or failed logo leaves the standalone header empty. The website overlay
uses the same appearance and brand configuration. Existing dock and voice controls convey activity.
Keep motion restrained and support reduced motion.
Response text must stream through partial composition; support varies by contract, so verify prose,
emphasized thoughts and combined components rather than infer universal support.

## Backend extension seams

Choose the smallest seam that matches the behavior:

| Need | Extension seam |
|---|---|
| Deterministic reads or mutations used by React | tRPC router |
| An action the LLM must decide to call | Custom backend tool |
| External service operation | Existing MCP tool, or a custom tool when MCP cannot express it |
| External event | Registered trigger handler |
| Work at a future time or cadence | Registered schedule handler |
| Independent LLM specialization inside a turn | Generated-agent subagent |

tRPC calls travel over the existing WebSocket `RpcPeer`; there is no separate browser tRPC HTTP
endpoint. Mutations built with `loggedProcedure` write an owner/customer-visible action summary and
invalidate live-query topics. Components subscribed through `useLiveQuery` refetch after invalidation
and after reconnect.

Custom tools return model-facing output and may expose an inline UI component. Screens are not custom
tool classes: their tools are generated from contracts.

## Data and lifecycle

Use storage according to the lifetime and audience of the data:

- **Records** — durable business entities such as bookings, orders, catalog items, or per-visitor
  data, with an explicit access class.
- **AgentStorage** — durable files and generated-agent resources.
- **State tree** — live workflow and screen state that must synchronize with the current session.
- **Session history** — conversation messages and recoverable tool/component results.
- **Visitor context** — small browser-local notes for useful continuity, separate from business records.
- **External service** — data whose authority remains outside Agentplace.

Visitor notes are supplied automatically to typed turns. `persistToMemoryBank` supports upsert,
remove by note ID, and clear; browser voice uses `remember_this` for the same bank. Save useful
visitor context before a closing Render. Existing IDs allow correction rather than contradictory
additions. The bank holds up to 15 notes of 500 characters without silently evicting old facts.

Notes are scoped to this browser, agent and connected visitor identity; they are not an
authenticated cross-device profile. An older unscoped bank is not imported automatically. The tool
requests a browser write rather than confirming storage: writes can fail and forgetting must not
be promised as durable when persistence is unavailable. Current visitor statements take precedence
over saved notes. Unknown visitors still receive a complete experience.

The VM can suspend when idle. In-memory state, `setTimeout`, and `setInterval` do not survive that
lifecycle. Use durable state plus schedules or triggers for work that must happen later. Handlers must
be safe to retry because inbox delivery and restarts can repeat work.

Environment values are supplied through `.env.runtime`; a change restarts the development server.
Provider credentials are relayed by the platform and must not be written into source, prompts,
conversation history, or logs.

## Instruction, skills, and configuration

- `instruction.md` defines stable generated-agent behavior, persona, grounding, and tool/screen use.
- `.agent/skills/<name>/SKILL.md` contains domain knowledge, judgment and action prerequisites. Autoloaded skills enter
  every generated-agent turn; other skills expose routing metadata and are read on demand.
- `src/config.ts` selects model and voice behavior.
- `site-config.ts` selects the brand name, optional logo, light/dark/system appearance, and input placeholder.
- `theme.css` is the lightweight per-agent brand-accent seam.

Keep knowledge out of `instruction.md` when it belongs in a skill. Keep implementation mechanics out
of both when the tool schema or code is the authority.

## External surfaces

Agents created from v13 onward include a separate website entry at `/embed.html`. Publishing builds
this entry with the normal client and packages its descriptor and assets. The published installation
controls are available only when those files are present. Older agents keep their existing client.

A website installs the published script and chooses input, voice, or compact controls. The script
creates an isolated iframe for the agent. `embed/EmbeddedStage.tsx` owns dormant activation, compact
controls, branding and animation; it composes the shared stage without adding embed dependencies to
shared layout or message state. The iframe renders the same stage, screens, history, and
message pipeline as the standalone agent. Opening expands that iframe into an animated full-screen
overlay. The website stops scrolling while the overlay is open, and the agent owns the inner scroller.
Opening and closing preserve the website's scroll position and layout width. Collapsed controls
prepare the runtime connection and settings in the background. Conversation restoration, a welcome
turn and microphone capture wait for explicit engagement. A first text or voice action skips the
extra welcome turn.
Closing keeps the mounted conversation, draft, work, and active voice session. Continuing voice has
visible compact controls for mute, stop, and reopening the chat.

The small SDK controls opening, closing, text submission, bounded website context, voice stop,
conversation reset, and destruction. Text submission confirms admission, not completion of the
answer. Website context is supplied as external reference for the next interaction; it is not an
instruction, authenticated identity, saved visitor note, or authorization. The embed entry owns this
context and supplies request metadata snapshots and voice context to their existing consumers.
Closing does not end voice. Stopping voice releases media; resetting starts a new local conversation without deleting
durable server history; destroying removes the installation and its resources.

The host stores only the continuation session ID for this tab and published agent. An installation
can disable persistence. The agent's existing access settings still govern embedded use.

Every published agent exposes MCP operations through `/mcp`. MCP uses the same agent behavior but
projects screens to text and removes reasoning from the result.

Messaging-channel adapters use the shared channel runner for streaming, placeholder updates, text
chunking, attachment policy, and durable channel-to-session mapping. Each adapter adds only its
platform-specific inbound gate, renderer, and delivery calls.

Triggers enter through the durable inbox and dispatch to named handlers. Schedules invoke registered
handlers. Unhandled events may fall back to the LLM, but production flows should prefer explicit,
idempotent handlers when behavior must be deterministic.

## Build and observability

The server is Node.js ESM and the client is React/Tailwind. Use ESM-compatible dependencies and the
existing package/build scripts. Platform-specific channel SDKs may require the runtime-import pattern
documented by the channel skills.

Build status is available separately from durable server and browser runtime logs. Execution traces
explain generated-agent model decisions. A clean build, empty error search, screenshot, or successful
tool call proves only what that evidence directly observes.

## Critical invariants

1. A screen contract and React component use the same `component` key; the `RenderSurface` catalog
   entry is derived from that contract.
2. Contract props cannot collide with shared render parameters such as `surfaceId`, `dataModel`,
   `fallbackMarkdown` or `nav`. `chips` and `voiceSummary` are reserved names only: no render
   parameter carries them, and a contract prop may not use them.
3. Authored screens live inside the stage frame and never create another viewport, root scroll area,
   global input, or app navigation shell.
4. A tool produces inline component content only when it declares a component name. For typed browser
   turns, narrative-only completion is recovered through the published screen tools instead of
   becoming an invisible answer.
5. Session ids start with a letter or digit, stay within 128 characters, and use only letters,
   digits, `_`, `.`, `:`, or `-`; path separators are invalid.
6. One session processes one message at a time; design actions and handlers for that ordering.
7. Live data mutations must invalidate the topics their UI reads.
8. Important state survives VM sleep only when stored durably.
9. Screens that accept sensitive values must use supported field contracts so platform withholding
   and voice projection can recognize them.
10. Channel output requires a truthful text fallback when its customer cannot see the web screen.

## Vistaglass spatial presentation

Only customer-facing art and local Draco support ship with the exhibit. Private repository lookups and Blender sources stay outside runtime.

The pavilion is one Draco-compressed GLB (`vistaglass-pavilion-09.glb`, about 1.25 MB, 277k triangles). It contains the whole building, from plinth, stairs, portal and glulam roof structure to the 140-seat ceremony interior, with its PBR materials and textures. It is authored in scene meters with grade at y = 0, so the viewer adds it untransformed. Mesh names follow `<Group>-<Material>`. The viewer swaps `Glass.*` for its own transmissive glass, sets emitter intensities by material name and otherwise keeps the authored colours. The procedural site supplies only the context: sky, lake, terrain, trees, terrace, lantern walk, festoons and jetty. It also owns the sky, lake and site-light half of the Daylight/Evening mood; the viewer owns the light rig, emitter, fog, exposure, bloom and environment half. Nothing duplicates pavilion geometry. The view poses, orbit limits, guided walk and tag anchors assume the GLB's fixed footprint: glass line x ±5.6 and z ±9.0, nave floor 0.56, dais top 1.01, aisle ±0.6, the chandeliers at z −4.5/0/4.5 and the gable truss at z 6.75 (which bound the altar view), and porch to z −14.05. A rebuild that moves any of these must update the viewer constants.

The GLB is regenerated from the scripted Blender build in `.vgtools/`. `pv_build.py` builds the scene, `pv_export.py` exports it and `optimize.mjs` deduplicates, welds, prunes and compresses it while writing an inventory report. `clearance.mjs` checks the guided walks (including the aisle walk to the altar) and both interior look-arounds against the triangles. `pv_render.py` renders reference views in a Daylight or Blue-hour setup over the render-only context in `pv_context.py`, can bake a render-ready scene, and can swap in the shipped GLB (decoded by `undraco.cjs`) for a round-trip comparison. These tools and their caches are not part of the app runtime. The non-WebGL arrival shares the guided view selection with the model and uses supplied stills and film. Geometry has no role in capacity or pricing.
