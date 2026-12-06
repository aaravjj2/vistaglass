---
name: Vistaglass Lakeside Estates — Architectural Atelier
colors:
  surface: "hsl(168 16% 6%)"
  on-surface: "hsl(38 30% 90%)"
  surface-raised: "hsl(166 14% 9%)"
  primary: "hsl(30 42% 60%)"
  on-primary: "hsl(168 16% 6%)"
  error: "hsl(6 68% 62%)"
  voice-listening: "hsl(32 58% 68%)"
  voice-speaking: "hsl(180 30% 64%)"
typography:
  display: { fontFamily: "Georgia, serif", fontWeight: 500 }
  body: { fontFamily: "system-ui, sans-serif", fontSize: 16px }
rounded:
  container: 6px
---
## Composition
The Glass Pavilion anchors the arrival: a large architectural frame, a restrained exhibition masthead and a four-stop guided visit. The shoreline supports the architecture as context, never as a substitute subject. Let the gable, warm nave and bronze frame dominate. Keep the native composer present. Supplied art is concept visualization, not venue photography.

## Spatial study
Attempt the authored GLB immediately. Visitors can orbit or move between approach, roofline, ceremony aisle and the view from the altar. A cinematic edition with full-resolution plates and a playable estate film carries those choices when WebGL2 is unavailable. The current film shows the arrival court and reception hall, so its caption names it as the estate film rather than the pavilion. Distinguish the editions and allow retry. Cut transitions and avoid automatic film playback under reduced motion.

The live 3D edition stages the Blender-authored pavilion GLB as the lakeside chapel in the approved imagery. The building reads as solid, framed architecture rather than a thin glass box: every element has real thickness, and the roof is opaque apart from its skylight band. `glass-chapel-evening` sets the exterior and lighting; `glass-chapel` sets the interior. Keep that derivation when refining.
- Light: blue hour by default. A starry deep-blue sky with a pink-orange afterglow on the horizon to the left of the Approach view, calm, near-mirror water, and the pavilion's own warm glow as the main light. A dock toggle switches to Daylight: clear blue sky, a warm afternoon sun from the lake side, light haze, and lamps, uplights and emitters reduced to a faint glow with minimal bloom. The Blender references use matching Daylight and Blue-hour wedding setups.
- Setting: the reflective lake with a rock-and-reed shoreline and a far-shore treeline against blue ridges. Three specimen trees, about 7–8 m tall so the 8 m pavilion stays the dominant form, are uplit from the ground. Tree crowns are soft, smooth-shaded masses. A timber jetty with lanterns leaves the terrace.
- Architecture: the hall stands on a dark basalt plinth over a shadow course, with a 0.12 m pale limestone coping that oversails it. Three LED-lit steps with bronze nosings, cheek-block caps and bronze handrails rise to the glazed gable at the lake end and to the porch. The entrance has a bronze portal with pilasters, a stepped head with an LED reveal and a limestone threshold. Stone corner piers close each corner up to the eave and are washed by uplights. Full-height glazing sits in champagne-bronze mullions on 1.12 m centres with a transom, and both gables are glazed. The roof is warm-grey standing-seam metal (never a flat black mass) with a broad glazed upper zone in bronze glazing bars and caps, a bronze ridge cap, layered fascia and gutter with a bronze drip band, verge trims and downpipes. Inside, an oak-board ceiling with downlights rests on exposed glulam oak trusses: rafters with curved knee braces, a collar and king post, bolted champagne-bronze plates at knee, collar and apex, steel tie rods with bronze bosses, a ridge beam and LED-lit oak purlins in the glazed zone. The gabled porch repeats the roof on four bronze columns with stone bases. The glass double doors stand folded back against the entrance gable. The limestone slab terrace reaches the water as a quay edge, with rocks along it, lanterns flanking the steps and uplit ornamental grasses in gravel beds.
- Terrace and grounds: clipped boxwood edges, white hydrangea drifts, a lantern walk, and festoon lights that leave from the porch beam along the inland approach.
- Ceremony: 140 seats in two symmetrical banks of ten pale-oak pews, seven seats each, with individual cream seat and back cushions, book ledges and bronze row plates, on a polished pale-marble floor with a soft reflection, and a 1.2 m ivory linen runner down the central aisle. A square glass lantern with pillar candles stands at every pew end, and white rose posies hang on the pew ends, with hydrangea-and-rose urns on the floor at alternate rows. Blooms are modelled roses with leaves, never spheres. The focal point is a raised pale-marble dais with LED-lit steps, a shaped-trestle oak altar table with a low garland under a bronze floral arch of white, cream and blush roses and ivy, round plaster pedestals with large arrangements, and lanterns. Behind it sits an end-wall screen of iridescent stained-glass ribbons with a slim bronze cross in a soft halo, as in the reference. The cross can be removed for non-religious ceremonies. Olive trees in stone planters flank the dais and slim consoles stand along the walls. A warm LED line runs along the eave beam, and three crystal chandeliers hang on the ridge line.
- Restraint over props: no additions beyond these without an owner request.
- Materials: PBR materials and textures are authored in Blender and kept by the viewer. Only reflection strength and emitter intensity are tuned for real time. Interior lamps make the glass glow, and bloom stays restrained, reserved for lamps, candles, LED lines and the stained glass. Champagne bronze, dark standing-seam metal, clear low-iron glass, pale oak, basalt and limestone, ivory linen and polished marble carry the materials.
- Interaction:
  - Damped orbit gives momentum, with scroll or pinch zoom and a grab cursor. Outside, zoom stops short of the glass. Inside the nave, the visitor can look around gently within the hall, staying above the pew backs and clear of the entrance jambs. From the altar, the visitor looks back over the seating and up into the trusses, staying below the chandeliers and in front of the gable truss.
  - A "Drag to rotate" hint fades after first interaction.
  - The rotation dock holds 45° turns, a heading dial with the pavilion footprint, Reset view, the Daylight/Evening toggle and Turn/Pause.
  - The slow turn eases in and out. It resumes after nine idle seconds unless the visitor paused it, stops at once when grabbed, and stays off inside the hall and under reduced motion.
  - Moves between exterior views arc around the pavilion. Moves to or from the nave travel the lantern walk and porch while the altar stays in view. Moves to the altar continue up the aisle; leaving the altar the camera faces the doors.
  - Annotation tags are anchored to the architecture and hide when it occludes them.

## Planning surfaces
Show estimates in tabular figures with a separate insurance amount; identify partial subtotals. Keep adjustments subordinate and change the heading when the visitor changes the scenario. Tour preparation opens on the evening plate; review presents the actual draft and questions, not a booking confirmation. The native composer and voice stay available.
