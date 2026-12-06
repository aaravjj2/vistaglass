# Vistaglass Round 05 review

Open the [local application](http://127.0.0.1:5173), or run `npm run build && npm start` to serve the production build and API together from port 4000. The reference checkout was private GitHub main at `bba796750511650f86f6dc2082c6578143188625`.

## Visual evidence

| Route | Desktop before | Desktop after | Mobile before | Mobile after |
| --- | --- | --- | --- | --- |
| Home | [Viewport](before/desktop-home.jpg) · [Full page](before/desktop-home-full.jpg) | [Viewport](after/desktop-home.jpg) · [Full page](after/desktop-home-full.jpg) | [Viewport](before/mobile-home.jpg) · [Full page](before/mobile-home-full.jpg) | [Viewport](after/mobile-home.jpg) · [Full page](after/mobile-home-full.jpg) |
| Estate | [Viewport](before/desktop-estate.jpg) | [Viewport](after/desktop-estate.jpg) | [Viewport](before/mobile-estate.jpg) | [Viewport](after/mobile-estate.jpg) |
| Packages | [Viewport](before/desktop-packages.jpg) | [Viewport](after/desktop-packages.jpg) | [Viewport](before/mobile-packages.jpg) | [Viewport](after/mobile-packages.jpg) |
| Proposal | [Viewport](before/desktop-proposal.jpg) | [Viewport](after/desktop-proposal.jpg) | [Viewport](before/mobile-proposal.jpg) | [Viewport](after/mobile-proposal.jpg) |
| Tour | [Viewport](before/desktop-tour.jpg) | [Viewport](after/desktop-tour.jpg) | [Viewport](before/mobile-tour.jpg) | [Viewport](after/mobile-tour.jpg) |
| Model | [Viewport](before/desktop-model.jpg) | [Viewport](after/desktop-model.jpg) | [Viewport](before/mobile-model.jpg) | [Viewport](after/mobile-model.jpg) |

[Desktop comparison](after/desktop-comparison.jpg) · [Mobile comparison](after/mobile-comparison.jpg) · [Opening before](before/desktop-opening.jpg) · [Opening after](after/desktop-opening.jpg) · [Mobile playback](after/mobile-opening.jpg)

[Full recorded customer journey](after/customer-journey.webm) · [Mobile concierge recording](after/mobile-concierge.webm) · [Estate spatial sequence](after/estate-spatial.jpg) · [Concierge estimate](after/concierge.jpg) · [Package comparison](after/package-comparison.jpg) · [Itemized proposal](after/proposal-full.jpg) · [Tour preparation draft](after/tour-draft.jpg)

## Creative review

- **Teardown.** The opening hid the navigation and proposal behind a full-screen film. Home, estate and packages used the same photo-overlay composition. Concept illustrations had a warmer visual language than the film and the model's dim terrain stage. The interactive pavilion was undersized, and technical controls competed with the building. [Browser teardown](before/teardown.jpg) · [Previous film frames](before/film-frames.jpg) · [Seven conceptual assets](before/architectural-art.jpg)
- **Studies.** The folio pairs warm paper with large, quiet type and a separate architectural plate. The nocturne uses a full-bleed twilight photograph. The exhibition print makes a monochrome image the dominant element against red oxide. The folio gave the building a legible crop and carried most naturally into the catalogue and investment ledger. [Three browser-rendered directions](studies/directions.jpg)
- **References.** Aman Kyoto informed the sequencing of rooms through their landscape. The Modern House informed the relationship between image and caption. The Neue Nationalgalerie restoration informed the emphasis on a clear structural silhouette and the contrast between metal and glass. [Aman Kyoto pavilions](https://www.aman.com/resorts/aman-kyoto/accommodation/rooms-pavilions) · [The Modern House Journal](https://themodernhouse.com/journal) · [Neue Nationalgalerie refurbishment](https://www.smb.museum/en/museums-institutions/neue-nationalgalerie/about-us/refurbishment/)
- **Pass one.** Rebuilt the cover as a folio with images, captions and actions in the normal document flow. Split the estate and catalogue covers in opposite directions and introduced serif display type with a separate sans-serif treatment for prices and controls. [Desktop cover study](studies/pass-one/desktop-home.jpg) · [Mobile cover study](studies/pass-one/mobile-home.jpg)
- **Pass two.** Relit the bronze-and-glass maquette, then cut from a roof detail to the whole pavilion, into the aisle and back to the arrival plate. The timing sheet caught the camera crossing the entrance frame. Moved the dolly inside the aisle and rendered the shot again. The model gained three guided positions with a caption at each stop. [Model study](studies/pass-two/desktop-model.jpg) · [Film timing sheet](studies/film-contact.jpg)
- **Pass three.** Removed the floating foliage from the interactive model, tightened the mobile proposal and tour, and corrected the estate gallery text contrast after inspecting the in-browser captures. Reserved space for package and price loading after the tablet audit flagged a layout shift. [Earlier mobile proposal](studies/pass-two/mobile-proposal.jpg) · [Final mobile proposal](after/mobile-proposal.jpg)

## Film and model production

[Final film](../../apps/web/public/cinema/glass-and-water.mp4) · [Editable Blender scene](journal-pavilion.blend) · [Roof detail](stills/01-structure.png) · [Pavilion maquette](stills/02-pavilion.png) · [Ceremony aisle](stills/03-aisle.png) · [Pavilion GLB](../../apps/web/public/models/vistaglass-pavilion.glb) · [GLB export record](model-export.json)

The scene contains separate cameras for the roof detail, maquette reveal and aisle. The roof and maquette are in the Maquette scene and the aisle is in Estate. The final exterior is the estate illustration used on the folio, which lets the film finish on the same composition as the still. The homepage exposes its estate and proposal actions while the film plays. On narrow screens the still loads first and the film is opt-in. Reduced-motion settings suppress playback.

From the repository root, run Blender with `-b --python artifacts/round-05/production.py -- stills` for the review frames, `-- film` for the animation frames or `-- scene` to write the editable scene. Run `artifacts/round-05/encode.ps1` in PowerShell to produce the MP4 and WebP stills. Render frames and local tools' logs are ignored. The film reuses the original pavilion geometry and licensed HDRI. Both locally served fonts include their SIL Open Font Licenses. [Production script](production.py) · [Encoding script](encode.ps1) · [HDRI license](../cinematic/assets/hdri/LICENSES.md) · [Fonts](../../apps/web/public/fonts)

## Verification

- TypeScript and production build passed. The domain suite passed 14 tests, the API suite passed seven and the Chrome suite passed 18. The browser checks include quote edits, package comparison, tour draft preparation, model navigation and context recovery, film skip and media failure.
- At 140 guests, peak Saturday Momentum remains **$34,365.20–$34,532.64**. Friday is **$33,277.20–$33,444.64**, a **$1,088** reduction. Off-peak Saturday is **$32,617.20–$32,784.64**, a **$1,748** reduction. The browser exercised all three server-priced scenarios.
- Desktop and mobile route captures showed no document overflow, uncaught page errors or broken images. Additional production checks covered browser keyboard navigation, reduced motion with the explicit intro URL, and layout widths of 320px and 768px. [Desktop and mobile capture checks](after/browser.json) · [Keyboard and width checks](after/keyboard-and-widths.json)
- The GLB dropped from 3,311,344 to 464,736 bytes. The 7.58-second film is about 1.24 MB. Local desktop/mobile home LCP measured 1,184/188 ms. These are cold-context localhost measurements with Chrome, SwiftShader and mobile emulation. [Production measurements](after/performance.json)

## Remaining limits

- Several inherited estate illustrations include lettering embedded in their pixels. Some narrow crops show fragments of those marks. The film's final illustration is a separate architectural concept from the Blender pavilion.
- Automated checks still flag portions of the 3D rotunda where projected panel bounds overlap, and the audit counts collapsed mobile navigation links as unreachable. The six-route production scan reported zero critical findings and still failed its automated accessibility and layout checks. Its findings include projected rotunda panels, collapsed navigation, smaller secondary touch targets and contrast on photo overlays. The final touch-area pass increased the size of navigation and secondary controls. [Automated audit summary](after/qa-summary.json) Mobile evidence uses viewport and touch emulation. Physical phones and Safari were outside verification.
- The production build reports a chunk-size warning for the lazy-loaded Three.js route and its decoder. The main journey renders without loading that route's module.
