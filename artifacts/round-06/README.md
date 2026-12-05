# Vistaglass Round 06 · Through the Glass

[Open the local production preview](http://127.0.0.1:4187/) · [Desktop recording](through-the-glass-desktop.webm) · [Mobile recording](through-the-glass-mobile.webm) · [Recording contact sheet](recording-contact.jpg)

## Three interactive prototypes

| Study | Running prototype | 1440 × 900 | 390 × 844 | Interaction |
| --- | --- | --- | --- | --- |
| A · Architectural immersion | [Open A](http://127.0.0.1:4187/round-06-studies/index.html?view=a) | [Desktop](captures/prototype-a-desktop.jpg) | [Mobile](captures/prototype-a-mobile.jpg) | [Exterior into the aisle](captures/prototype-a-desktop-interaction.jpg) |
| B · Architectural glass | [Open B](http://127.0.0.1:4187/round-06-studies/index.html?view=b) | [Desktop](captures/prototype-b-desktop.jpg) | [Mobile](captures/prototype-b-mobile.jpg) | [Opened glass frame](captures/prototype-b-desktop-interaction.jpg) |
| C · Estate exhibition | [Open C](http://127.0.0.1:4187/round-06-studies/index.html?view=c) | [Desktop](captures/prototype-c-desktop.jpg) | [Mobile](captures/prototype-c-mobile.jpg) | [Bungalow selection](captures/prototype-c-desktop-interaction.jpg) |

[Desktop prototype sheet](prototypes-desktop.jpg) · [Mobile prototype sheet](prototypes-mobile.jpg)

A produced the strongest single full-bleed image. Its headline covered some of the roof and chandelier on mobile. C gave the clearest three-stop index. The desktop side panel put the architecture and the reader in separate compositions. B preserved the gable and water in the same sightline, and the frame could become the mechanism that opened the aisle. The browser transition uses matching bronze lines, dusk light and the chandelier to carry the visitor into the next view.

## How the selected experience changed

1. **Subject and composition.** Removed the split cover and plinth from the homepage. Made the illuminated pavilion the main visual subject and grouped the title, waypoint, planning and replay controls around it. The first desktop framing cut off most of the reflection. On mobile, the entrance control sat over the water. [Desktop pass](captures/pass-one-desktop.jpg) · [Mobile pass](captures/pass-one-mobile.jpg)
2. **Architecture and motion.** Narrowed the central aperture, restored the roof and reflected light, and moved the entrance action onto the lower rail. The new sequence approaches the pavilion, opens the aperture between two mullions, and settles into the matching aisle. The side panels were still visually flat at this stage. [Desktop pass](captures/pass-two-desktop.jpg) · [Desktop aisle](captures/pass-two-desktop-inside.jpg) · [Mobile pass](captures/pass-two-mobile.jpg)
3. **Material, planning and controls.** Added restrained reflections from the current plate on the angled side panes. The concierge gained a ruled list, progress indicators driven by the existing conversation, and focus transfer to the next controls. The compact menu supports keyboard opening and Escape. [Desktop final](captures/final-desktop.jpg) · [Mobile final](captures/final-mobile.jpg) · [Concierge](captures/final-desktop-concierge.jpg) · [Live server-priced estimate](captures/concierge-live-estimate.jpg)

[Desktop before and after](comparison-desktop.jpg) · [Mobile before and after](comparison-mobile.jpg) · [Approach](captures/opening-approach.jpg) · [Threshold](captures/opening-threshold.jpg) · [Aisle](captures/opening-aisle.jpg)

## Artwork and editable production

The built-in image generation tool produced both plates. The exterior used the supplied dusk chapel and existing interior as references. The aisle used the new exterior and the existing aisle. Both 1536 × 1024 conceptual plates are retained as full-resolution masters. The browser uses WebP derivatives and falls back to the supplied estate imagery if a derivative fails.

[Exterior master](source/shore.png) · [Aisle master](source/aisle.png) · [Generation prompts](source/prompts.md) · [WebP encoder](encode.ps1) · [Cinematic component](../../apps/web/src/components/CinematicArrival.tsx) · [Motion and layout CSS](../../apps/web/src/through-the-glass.css)

Run `npm ci` and `npm run build` from the isolated worktree. To review the built frontend on Windows in the linked worktree, run `npm exec -w @vistaglass/web -- vite preview --port 4187` with the existing API running on port 4000. Vite proxies requests to that API. The Express static host in this linked worktree returns a 500 for the document inside the dot-prefixed worktree directory. The Vite preview served the built assets and passed the pricing journey.

## Verified homepage findings

The Round 05 report scored **36/100 across six routes**, including **196 layout** and **18 accessibility** findings. Comparable homepage-only production scans moved from **83/100** to **95/100**. The Round 06 scan passed with **zero critical or major findings** and **13 minor findings**. Both comparison scores describe the homepage-only scans.

- The prior compact menu kept six hidden links and their icons in the DOM. Chrome reached the links after the menu opened. The audit had measured the closed state. Round 06 mounts the compact links when the menu opens. Keyboard verification covered opening, focus on the first link, Escape, and return to the trigger.
- Verified widths of 320, 390, 768, 800, 1024 and 1440px. At each tested width the document fit the viewport and the proposal action was visible on the first screen. The measured primary controls were at least 44 CSS pixels tall and reached a minimum 10.64:1 foreground-to-background contrast in the measured states.
- Verified the complete priced concierge flow, reversible exterior and aisle selection, reduced motion on the forced-opening URL, media fallback, and continued availability of the proposal action during the opening. The browser verified the $34,365.20–$34,532.64 Momentum estimate and the existing Friday and off-peak revisions.
- Minor findings remain for intentionally tucked-away accessible text, the empty-question Ask control, and social or canonical metadata. The mobile replay control is icon-only with an accessible name. This review used Chrome with viewport emulation. Physical phones and Safari were outside verification.

[Browser readings and checks](homepage-qa.json) · [Round 05 homepage scan](ghost-before.json) · [Round 06 homepage scan](ghost-after.json)

## Regression checks

TypeScript and the production build passed. The domain suite passed 14 tests, the API suite passed seven and the browser suite passed 20. The changes are limited to the homepage, its visual studies and the review harness. The GitHub branch is a child of the Round 05 creative commit.
