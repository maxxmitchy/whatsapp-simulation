# Phase 7 — Environment Library Specification (24 Coherent Visual Worlds)

**Baseline Verified on `main` (17 Dec 2026):**
- **12 Existing Flat Environment Presets (`MotionEnvironmentPreset`):** `archival-desk`, `city-skyline`, `coastal-horizon`, `clinical-lab`, `chamber-hall`, `industrial-grid`, `mountain-valley`, `night-storm`, `studio-cyclorama`, `historical-town`, `microscopic-field`, `orbital-space`.
- **4 Implemented Scene Composition Presets (`src/lib/motion/motionSceneComposition.ts`):** `studio-product`, `documentary-archive`, `scientific-clinical`, `cinematic-night`.
- **11 Implemented 3D Lighting Rigs (`MotionThreeLightingPreset`):** `studio`, `editorial-warm`, `night-radar`, `dramatic-noir`, `cool-tech`, `architectural-daylight`, `scientific-clinical`, `soft-product`, `underwater-caustics`, `sunset-nature`, `industrial-hard`.

**Status Policy:** All 24 environment IDs below prefixed with `env-` are **`PROPOSED / UNREGISTERED`** (except where explicitly noted as a layered upgrade to one of the 12 existing `MotionEnvironmentPreset` IDs, which remain backward-compatible).

---

## 1. Architectural Shift: From Flat Backdrops to Staged 3-Plane Worlds

Every environment in this library replaces flat color gradients with a **deterministic 3-plane parallax stage** already anticipated by `MotionEnvironmentConfig.depthPlane` (`far | mid | fore`) and `horizonRatio`:
1. **Far Plane (`parallax: 0.15×`):** Sky/backdrop gradient, architectural silhouette horizon, distant landscape, atmospheric haze, light shafts.
2. **Mid Plane (`parallax: 0.55×`):** Room walls, windows, counters, shelving, street facades, trees, midground terrain, plus **Floor Grounding Plane (`baselineY`)** where characters and hero objects stand with soft contact shadows.
3. **Fore Plane (`parallax: 1.15×`):** Subtle framing elements pushed to outer 10% edges (window mullion, counter lip, leaf canopy silhouette, bokeh lamp edge) that never cross the center hero safe zone (`x: 18%–82%`, `y: 16%–76%`).

---

## 2. Human Environments (6 Worlds)

### ENV-01: `env-home-living-room` (`PROPOSED / UNREGISTERED`)
- **World Class:** Human Interior — Domestic & Family
- **Planes:** *Far:* Sunlit window showing soft neighborhood trees. *Mid:* Matte warm plaster wall, framed artwork silhouettes, mid-century sofa (`home-sofa-reading`), rug floor plane (`horizonRatio: 0.72`). *Fore:* Soft out-of-focus houseplant leaf edge at bottom-left (`x < 12%`).
- **Lighting & Composition:** Pairs with `editorial-warm` (dusk) or `soft-product` (daylight); new composition candidate `warm-domestic`.
- **Materials & Palette:** Warm linen `#F3ECE2`, terracotta `#C96F4B`, walnut timber `#6B4A35`, sage `#7D9B84`.
- **Props & Ambient Activity:** Floor lamp glow, wall clock pendulum, dust motes drifting across diagonal window sunbeam (`particleStyle: 'dust-motes'`).
- **Time / Weather Variants:** `day` (bright morning light), `dusk` (amber table lamp), `night` (cozy tungsten + indigo window).
- **Camera Angles & Shots:** Eye-level wide establishing (`16:9`), cozy medium two-shot (`9:16` vertical frame centered on sofa/character), close-up insert over coffee table.
- **16:9 / 9:16 Framing:** In `9:16`, window centers behind subject while sofa arms crop symmetrically.
- **Perf Budget & Acceptance:** `<= 90` Canvas ops, `< 0.6 ms/frame`; zero floating characters, warm readable contrast (`>= 7:1` for title band).

### ENV-02: `env-home-kitchen` (`PROPOSED / UNREGISTERED`)
- **World Class:** Human Interior — Culinary & Everyday Routines
- **Planes:** *Far:* Ceramic backsplash tile grid + floating shelf with jars. *Mid:* Butcher-block countertop plane (`horizonRatio: 0.68`) acting as primary object stage for `food-cooking-pot`, `food-bowl`, `food-bread`, `food-coffee`. *Fore:* Subtle hanging pendant lamp rim at top edge (`y < 10%`).
- **Lighting & Composition:** `editorial-warm` / `soft-product`; gentle overhead pendant cone + side window fill.
- **Materials & Palette:** Warm cream tile `#FAF6F0`, oak counter `#B88655`, slate appliance trim `#334155`, herb green `#4D7C0F`.
- **Props & Ambient Activity:** Rising curling steam from simmering pot, soft sunlight shimmer on tile glaze.
- **Time / Weather Variants:** `day` (crisp morning breakfast), `dusk` (warm dinner prep).
- **Camera Angles & Shots:** Hero 3/4 counter shot, overhead flat-lay recipe insert (`shotType: 'overhead'`), medium presenter behind counter.
- **Perf Budget & Acceptance:** `<= 85` Canvas ops; countertop `baselineY` cleanly seats food items and utensils with soft underside occlusion.

### ENV-03: `env-classroom-hall` (`PROPOSED / UNREGISTERED`)
- **World Class:** Human Interior — Education & Quizare Learning
- **Planes:** *Far:* Large timber-framed chalkboard (`edu-chalkboard-diagram`) or projection wall + sunlit tall side windows. *Mid:* Desk row silhouettes + teacher lectern (`horizonRatio: 0.74`). *Fore:* Soft corner desk edge at bottom-right.
- **Lighting & Composition:** `architectural-daylight` / `soft-product`; bright, optimistic, zero dark-noir haze.
- **Materials & Palette:** Slate green `#1F4E46`, birch wood `#D6B287`, sunlit cream `#F6F2E9`, chalk white `#F8FAFC`.
- **Props & Ambient Activity:** Subtle floating chalk dust motes, gentle window blind shadows, progressive chalk diagram strokes.
- **Time / Weather Variants:** `day` (bright school morning), `dusk` (quiet after-school study).
- **Camera Angles & Shots:** Wide classroom establish, medium presenter-at-board, tight insert on chalkboard or `edu-question-card-stack`.
- **Perf Budget & Acceptance:** Supports `person-student`, `person-presenter`, and Quizare (`story-06`, `story-08`) with crisp text contrast on slate area.

### ENV-04: `env-pharmacy-dispensary` (`PROPOSED / UNREGISTERED`)
- **World Class:** Human Interior — Healthcare & Careflux Retail
- **Planes:** *Far:* Illuminated backlit white/teal dispensary shelving (`health-pharmacy-shelf`) with softly blurred color-coded medicine boxes. *Mid:* Clean matte dispensing counter (`horizonRatio: 0.66`) separating `person-pharmacist` (behind counter) and customer/patient (front-side). *Fore:* Subtle glass divider reflection line at outer edge.
- **Lighting & Composition:** `scientific-clinical` + `soft-product` warmth (`4800K` clean daylight, never sterile horror green).
- **Materials & Palette:** Clinical alabaster `#F8FAFC`, Careflux teal `#0D9488`, brushed aluminum `#94A3B8`, warm oak accent `#C89B6E`.
- **Props & Ambient Activity:** Soft monitor pulse, subtle glass reflection sweep, `health-blister-pack` and `retail-barcode-scanner` mounted cleanly on counter plane.
- **Time / Weather Variants:** `day` (busy pharmacy), `night` (24-hour emergency pharmacy glow).
- **Camera Angles & Shots:** Over-counter two-shot (`hand-over` choreography for Careflux `story-02`, `story-05`), close-up counter verification (`story-01`, `story-03`), wide dispensary workflow (`story-04`).
- **Perf Budget & Acceptance:** Zero collision between counter lip, handed-over parcel/blister pack, and bottom caption bar in `9:16`.

### ENV-05: `env-hospital-clinic` (`PROPOSED / UNREGISTERED` — Layered companion to `clinical-lab`)
- **World Class:** Human Interior — Clinical Care & Diagnostics
- **Planes:** *Far:* Acoustic hospital wall panels, frosted corridor glass, soft daylight skylight. *Mid:* Examination room floor (`horizonRatio: 0.76`), bedside vitals monitor (`health-vitals-monitor`), clean medical stool/table. *Fore:* Soft curtain fold framing left 8% margin.
- **Lighting & Composition:** `scientific-clinical`; balanced soft key, zero harsh shadows.
- **Materials & Palette:** Mist blue `#E6F0F5`, crisp white `#FFFFFF`, calm slate `#475569`, teal accent `#0F766E`.
- **Props & Ambient Activity:** Steady ECG waveform glow, gentle frosted-glass corridor silhouette movement (optional).
- **Time / Weather Variants:** `clinical` (standard bright), `night` (quiet dim ward glow).
- **Camera Angles & Shots:** Empathetic medium doctor-patient framing, close-up anatomical cutaway transition (`health-kidney-nephron` / `health-brain-synapse`).
- **Perf Budget & Acceptance:** Human-centered warmth; clearly distinct from sterile science lab.

### ENV-06: `env-creator-newsroom` (`PROPOSED / UNREGISTERED`)
- **World Class:** Human Interior — Modern Office, Podcast & News Desk
- **Planes:** *Far:* Acoustic wood slat wall + soft bokeh city window or subtle editorial monitor array. *Mid:* Desk surface (`horizonRatio: 0.70`) with broadcast mic boom, laptop, and clean presenter framing. *Fore:* Soft foreground camera/monitor bezel corner.
- **Lighting & Composition:** `editorial-warm` key + `cool-tech` subtle rim light.
- **Materials & Palette:** Smoked walnut `#3B2F2F`, charcoal acoustic felt `#1E293B`, warm tungsten `#F59E0B`, crisp cyan rim `#38BDF8`.
- **Props & Ambient Activity:** Subtle audio VU meter bar, soft bokeh city lights drifting outside window.
- **Time / Weather Variants:** `day` (bright modern office), `night` (late-night studio broadcast).
- **Camera Angles & Shots:** Medium-close host framing, angled over-shoulder screen explain, clean split-screen debate.
- **Perf Budget & Acceptance:** Zero background text noise competing with hero headlines.

---

## 3. Urban & Rural Environments (5 Worlds)

### ENV-07: `env-market-street` (`PROPOSED / UNREGISTERED`)
- **World Class:** Urban / Community — Bustling Local Commerce
- **Planes:** *Far:* Warm sunlit stucco & brick commercial buildings with distant skyline palms/trees. *Mid:* Row of vibrant striped market stalls (`community-market-stall`), pedestrian walkway (`horizonRatio: 0.75`), warm hanging string bulbs. *Fore:* Framed awning corner at top-left/right.
- **Lighting & Composition:** `sunset-nature` (golden hour) or `architectural-daylight` (midday).
- **Materials & Palette:** Sunbaked ochre `#D97706`, indigo fabric `#3730A3`, terracotta `#B45309`, warm stone `#E7DFD3`.
- **Props & Ambient Activity:** Gentle awning cloth wave, slow distant shopper silhouettes, warm sunlit dust shimmer.
- **Time / Weather Variants:** `day` (bright morning trade), `dusk` (lantern-lit evening market).
- **Camera Angles & Shots:** Wide establishing pan across stalls, medium vendor-buyer interaction (`hand-over`), close-up produce/price comparison.
- **Perf Budget & Acceptance:** Authentic non-generic community warmth; legible character contrast against warm midground.

### ENV-08: `env-city-avenue` (`PROPOSED / UNREGISTERED` — Layered upgrade to `city-skyline`)
- **World Class:** Urban — Modern Metropolis, Traffic & Hydrology
- **Planes:** *Far:* Layered glass-and-concrete skyline with atmospheric depth fade. *Mid:* Multi-lane urban avenue, crosswalk markings, streetlamps, curb edge (`horizonRatio: 0.72`) supporting `traffic-car-convoy`, `transport-bus-transit`, and `urban-storm-drain` cutaway transition. *Fore:* Passing blurred tree trunk or streetlight post at outer margin.
- **Lighting & Composition:** `architectural-daylight` (day), `cinematic-night` / `dramatic-noir` (rainy night).
- **Materials & Palette:** Asphalt slate `#334155`, concrete `#94A3B8`, reflective glass `#38BDF8`, amber streetlamp `#F59E0B`.
- **Props & Ambient Activity:** Moving distant headlight trails, rain streaks (`particleStyle: 'rain'`) on wet asphalt reflection, traffic signal cycle.
- **Time / Weather Variants:** `day`, `dusk`, `night` (with optional rain/storm toggle).
- **Camera Angles & Shots:** Elevated 3/4 traffic overview (`story-11`), street-level curb cutaway (`story-16`), wide skyline dusk-to-night lighting transition (`story-19`).
- **Perf Budget & Acceptance:** Clean separation between road surface and foreground subtitle band.

### ENV-09: `env-residential-neighborhood` (`PROPOSED / UNREGISTERED`)
- **World Class:** Urban/Suburban — Everyday Street & Homes
- **Planes:** *Far:* Soft treeline and gentle evening clouds. *Mid:* Stylized row of human-scale homes (`architecture-house`), warm glowing windows, utility pole/rooftop solar panels (`energy-solar-array`), paved sidewalk (`horizonRatio: 0.76`). *Fore:* Garden hedge silhouette at bottom corners.
- **Lighting & Composition:** `architectural-daylight` / `sunset-nature`.
- **Materials & Palette:** Warm cream plaster `#F1EDE4`, roof terracotta `#9A3412`, lawn olive `#4D7C0F`, evening sky `#475569`.
- **Props & Ambient Activity:** Gentle leaf sway, twilight window lights switching on sequentially (ideal for `story-12` & `story-19`).
- **Time / Weather Variants:** `day`, `dusk`, `night`.
- **Camera Angles & Shots:** Slow horizontal dolly along houses, wide-to-window push-in leading into `env-home-living-room`.
- **Perf Budget & Acceptance:** Supports seamless exterior-to-interior visual continuity.

### ENV-10: `env-rural-farmland` (`PROPOSED / UNREGISTERED` — Companion to `mountain-valley`)
- **World Class:** Rural — Agriculture, Food Origins & Community
- **Planes:** *Far:* Rolling hills, distant farmhouse silo, warm golden sky. *Mid:* Contour-plowed crop rows leading in clean perspective toward horizon (`horizonRatio: 0.62`), wooden fence line, `agri-tractor-field` or `person-farmer`. *Fore:* Tall golden wheat/grass blades swaying gently at bottom edge (`y > 88%`).
- **Lighting & Composition:** `sunset-nature` (warm golden morning/evening) or `architectural-daylight`.
- **Materials & Palette:** Rich loam `#5C4033`, crop emerald `#3F6212`, harvest gold `#D97706`, sunlit sky `#BAE6FD`.
- **Props & Ambient Activity:** Wind wave across grass silhouettes, distant soaring birds (`animal-bird`), subtle golden dust motes.
- **Time / Weather Variants:** `day`, `dusk`.
- **Camera Angles & Shots:** Wide sweeping panorama, medium farmer inspecting crops (`inspect`), ground-level sprout cutaway (`nature-seedling-sprout`).
- **Perf Budget & Acceptance:** Crisp perspective crop rows without moiré shimmer at 720p/1080p.

### ENV-11: `env-clean-energy-yard` (`PROPOSED / UNREGISTERED` — Modern upgrade to `industrial-grid`)
- **World Class:** Industrial / Infrastructure — Grid, Solar & Circular Economy
- **Planes:** *Far:* Distant city skyline + wind turbine silhouettes (`industrial-turbine`). *Mid:* Gravel substation yard (`horizonRatio: 0.70`) hosting `energy-solar-array`, `energy-grid-battery`, `energy-power-pylon`, or `food-compost-digester`. *Fore:* Subtle chain-link or steel gantry edge on far left.
- **Lighting & Composition:** `industrial-hard` (crisp daylight) / `cool-tech` (nighttime battery discharge).
- **Materials & Palette:** Galvanized steel `#64748B`, photovoltaic navy `#1E3A8A`, clean energy emerald `#10B981`, safety amber `#F59E0B`.
- **Props & Ambient Activity:** Slow turbine rotation, luminous power pulses along overhead cables, subtle heat-shimmer lines.
- **Time / Weather Variants:** `day` (solar harvest), `dusk`, `night` (grid battery active).
- **Camera Angles & Shots:** Hero low-angle monument shot of power pylon, wide solar-to-city dolly, cutaway transition into battery cells.
- **Perf Budget & Acceptance:** Direct visual backbone for `story-12`, `story-19`, and `story-20`.

---

## 4. Natural Environments (6 Worlds)

### ENV-12: `env-tropical-forest` (`PROPOSED / UNREGISTERED`)
- **World Class:** Nature — Woodland & Rainforest Ecology
- **Planes:** *Far:* Misty layered canopy silhouettes fading into soft atmospheric teal/emerald. *Mid:* Mossy tree trunks, diagonal cathedral light shafts (`lightShafts: true`), fern-lined forest floor (`horizonRatio: 0.78`). *Fore:* Broad dark-green tropical frond silhouettes framing upper-left and lower-right corners.
- **Lighting & Composition:** `sunset-nature` / dappled canopy shafts.
- **Materials & Palette:** Deep canopy `#064E3B`, mossy mid `#15803D`, sunlit mist `#A7F3D0`, bark umber `#451A03`.
- **Props & Ambient Activity:** Drifting pollen/light motes (`dust-motes`), gentle frond sway, fluttering `animal-butterfly` or perched `animal-bird`.
- **Time / Weather Variants:** `day` (emerald shafts), `dusk` (warm firefly twilight), `rain` (monsoon mist).
- **Camera Angles & Shots:** Slow horizontal glide through trunks, low-angle canopy reveal, close-up macro pollinator shot.
- **Perf Budget & Acceptance:** High depth perception via 3 distinct atmospheric haze tiers; subject contrast preserved in sunlit clearing center.

### ENV-13: `env-african-savanna` (`PROPOSED / UNREGISTERED`)
- **World Class:** Nature — Grassland & Iconic Wildlife
- **Planes:** *Far:* Vast warm horizon with distant flat-topped kopje ridge and luminous low sun. *Mid:* Iconic flat-top umbrella acacia silhouettes, undulating golden grassland (`horizonRatio: 0.66`) grounding `animal-elephant` and `animal-lion`. *Fore:* Tall dry savanna grass blades softly swaying across lower outer edges.
- **Lighting & Composition:** `sunset-nature` (golden amber) or `architectural-daylight` (crisp dry season).
- **Materials & Palette:** Ochre grass `#CA8A04`, burnt sienna `#9A3412`, acacia silhouette `#292524`, twilight coral `#FB923C`.
- **Props & Ambient Activity:** Warm rising thermal shimmer, distant bird flock glide, slow grass breeze wave.
- **Time / Weather Variants:** `day`, `dusk` (classic sunset silhouette), `night` (starlit camp).
- **Camera Angles & Shots:** Telephoto wide wildlife pan, majestic low-angle animal profile, intimate family herd framing.
- **Perf Budget & Acceptance:** Zero cliché cartoon ClipArt look; authentic natural proportions and warm atmospheric perspective.

### ENV-14: `env-arid-desert` (`PROPOSED / UNREGISTERED`)
- **World Class:** Nature — Dunes, Climate & Solar/Historical Journeys
- **Planes:** *Far:* Sweeping S-curve sand dune crests under deep azure or burnt-gold sky. *Mid:* Crisp sunlit vs. shadowed dune ridge lines (`horizonRatio: 0.64`) with clear wind-ripple contour lines. *Fore:* Subtle drifting sand wisps across lower corner.
- **Lighting & Composition:** `sunset-nature` / `industrial-hard` (crisp directional dune shadows).
- **Materials & Palette:** Sunlit sand `#FDE68A`, ochre mid `#D97706`, deep dune shadow `#78350F`, cobalt sky `#0284C7`.
- **Props & Ambient Activity:** Slow wind-blown sand particles (`particleStyle: 'dust'`), subtle heat haze shimmer.
- **Time / Weather Variants:** `day` (high-contrast crisp light), `dusk` (crimson/violet shadows), `night` (deep starfield).
- **Camera Angles & Shots:** Sweeping aerial push-in over dune crest, lone silhouette medium-wide journey shot.
- **Perf Budget & Acceptance:** Clean minimalist negative space ideal for dramatic typography and high-contrast focal subjects.

### ENV-15: `env-riverbank-wetlands` (`PROPOSED / UNREGISTERED`)
- **World Class:** Nature — Freshwater, Watersheds & Ecology
- **Planes:** *Far:* Misty forested bank and gentle distant hills. *Mid:* Winding reflective river surface (`horizonRatio: 0.60`), reed clusters, smooth riverbank stones. *Fore:* Dark cattail reeds framing far-left/right 10%.
- **Lighting & Composition:** `architectural-daylight` / `sunset-nature` with water specular reflections.
- **Materials & Palette:** River slate-teal `#0E7490`, wet pebble `#475569`, reed olive `#3F6212`, sky reflection `#E0F2FE`.
- **Props & Ambient Activity:** Horizontal animated water shimmer bands, gentle concentric ripple rings, reed sway.
- **Time / Weather Variants:** `day`, `dusk`, `rain` (raindrop rings across water).
- **Camera Angles & Shots:** Wide watershed overview, low water-level skim, cross-section transition into hydrological flow (`story-16`).
- **Perf Budget & Acceptance:** Smooth shimmer without visual flicker under 30fps VP9 compression.

### ENV-16: `env-ocean-horizon` (`PROPOSED / UNREGISTERED` — Layered upgrade to `coastal-horizon`)
- **World Class:** Nature — Maritime, Trade Routes & Weather
- **Planes:** *Far:* Expansive sky dome with layered cumulus/storm cloud deck and crisp sea horizon (`horizonRatio: 0.56`). *Mid:* Multi-band undulating ocean swell planes grounding `cargo-ship` or `vessel-silhouette`. *Fore:* Subtle foamy wave crest passing near bottom edge.
- **Lighting & Composition:** `architectural-daylight` (clear maritime) or `dramatic-noir` (stormy sea).
- **Materials & Palette:** Deep Atlantic `#0C4A6E`, swell teal `#0369A1`, seafoam `#F0F9FF`, storm slate `#1E293B`.
- **Props & Ambient Activity:** Parallax multi-speed wave undulation, distant seabirds, optional rain/spray (`rain`).
- **Time / Weather Variants:** `day`, `dusk`, `night` (lighthouse/radar sweep).
- **Camera Angles & Shots:** Wide maritime horizon, dramatic low wave-level angle looking up at cargo vessel, smooth tilt-down into `env-underwater-reef`.
- **Perf Budget & Acceptance:** Seamless vertical tilt transition into underwater world.

### ENV-17: `env-underwater-reef` (`PROPOSED / UNREGISTERED`)
- **World Class:** Nature — Marine Biology & Ocean Science
- **Planes:** *Far:* Luminous turquoise water column descending from rippling ocean surface above with volumetric god-rays (`lightShafts: true`). *Mid:* Sandy seabed slope (`horizonRatio: 0.78`) populated with `nature-coral-reef`, gliding `animal-sea-turtle`, and schooling `animal-fish`. *Fore:* Soft dark sea-fan silhouette at bottom corners.
- **Lighting & Composition:** **`underwater-caustics`** (already implemented in `MotionThreeLightingPreset`!) + `particleStyle: 'bubbles'` + `'water-caustics'`.
- **Materials & Palette:** Surface aqua `#22D3EE`, mid-depth cerulean `#0284C7`, abyssal navy `#082F49`, coral rose `#FB7185`.
- **Props & Ambient Activity:** Drifting caustic light ribbons across seabed, rising bubble columns, gentle kelp/coral sway.
- **Time / Weather Variants:** `day` (bright shallow reef), `night` (bioluminescent deep reef).
- **Camera Angles & Shots:** Smooth tracking shot beside sea turtle, vertical descent from surface to deep zone (when genuinely discussing ocean depth!).
- **Perf Budget & Acceptance:** Distinct aquatic palette; crisp readability of white captions over darkened lower seabed band.

---

## 5. Scientific & Futuristic Environments (4 Worlds)

### ENV-18: `env-research-laboratory` (`PROPOSED / UNREGISTERED` — Layered upgrade to `clinical-lab`)
- **World Class:** Science — Chemistry, Biotech & Diagnostics
- **Planes:** *Far:* Glass-walled cleanroom bay with subtle backlit shelving and faint analytical equipment silhouettes. *Mid:* Dark epoxy lab workbench (`horizonRatio: 0.68`) anchoring `microscope`, `medical-molecule` (3D), `science-dna`, and glassware. *Fore:* Soft foreground beaker edge out of focus on left.
- **Lighting & Composition:** `scientific-clinical` + `motionSceneComposition: 'scientific-clinical'`.
- **Materials & Palette:** Cleanroom ice `#F1F5F9`, bench charcoal `#1E293B`, glass cyan `#06B6D4`, accent indigo `#4F46E5`.
- **Props & Ambient Activity:** Subtle fume-hood indicator glow, gentle specimen highlight glint, floating micro-data motes (only when scientifically grounded).
- **Time / Weather Variants:** `clinical` (daylight cleanroom), `night` (focused spotlight over bench).
- **Camera Angles & Shots:** Eye-level bench hero shot, slow push-in toward microscope lens transitioning cleanly into `env-microscopic-biofield`.
- **Perf Budget & Acceptance:** Grounds 3D `medical-molecule` and 2D `microscope` with crisp specular bench reflections.

### ENV-19: `env-datacenter-vault` (`PROPOSED / UNREGISTERED`)
- **World Class:** Technology — Cloud, Networks, Semiconductors & Cybersecurity
- **Planes:** *Far:* Symmetrical vanishing-point server aisle with receding vertical light strips. *Mid:* Matte server rack monoliths (`technology-server`), reflective dark floor (`horizonRatio: 0.72`) staging `silicon-wafer`, `data-towers`, `net-packet-envelope`, or `cyber-encryption-shield`. *Fore:* Subtle vertical rack frame on outer edges.
- **Lighting & Composition:** `cool-tech` (normal ops) or `night-radar` (cybersecurity threat like `story-17`).
- **Materials & Palette:** Rack obsidian `#0F172A`, brushed steel `#334155`, fiber cyan `#0EA5E9`, breach crimson `#EF4444`.
- **Props & Ambient Activity:** Deterministic staggered rack LED blink matrix, luminous fiber-optic packet streaks along floor conduits (`data-nodes`).
- **Time / Weather Variants:** `night` (standard cool vault), `alert` (amber/crimson phishing breach mode).
- **Camera Angles & Shots:** Dramatic central one-point perspective push-in, low-angle monolith hero, close-up chip/packet insert.
- **Perf Budget & Acceptance:** Zero chaotic blinking noise; deterministic blink cadence <= 2 Hz to stay visually calm and accessible.

### ENV-20: `env-microscopic-biofield` (`PROPOSED / UNREGISTERED` — Layered upgrade to `microscopic-field`)
- **World Class:** Science — Cellular Biology, Bloodstream & Neurology
- **Planes:** *Far:* Deep translucent cellular/vascular gradient with soft out-of-focus bokeh cells (`depthPlane: 'far'`). *Mid:* Clean focal focal-plane stage for `health-kidney-nephron`, `health-brain-synapse`, `science-dna`, or `medical-molecule`. *Fore:* Large soft-blur translucent foreground cell passing slowly across outer corner.
- **Lighting & Composition:** `scientific-clinical` (cool brightfield) or warm translucent arterial glow.
- **Materials & Palette:** Plasma rose `#BE123C` (vascular) OR sterile microscopy teal `#0F766E` (cellular) + luminous bioluminescent cyan `#38BDF8`.
- **Props & Ambient Activity:** Smooth laminar current drift (`bubbles` / translucent corpuscles), gentle pulse synced to biological rhythm.
- **Time / Weather Variants:** `clinical` (brightfield), `vascular` (warm bloodstream), `neural` (deep indigo synapse).
- **Camera Angles & Shots:** Floating slow drift (`orbit` / `float`), dramatic macro zoom-in from human organ into cellular filtration.
- **Perf Budget & Acceptance:** High figure-ground contrast so biological mechanisms read instantly on small mobile screens.

### ENV-21: `env-orbital-space` (`PROPOSED / UNREGISTERED` — Layered upgrade to `orbital-space`)
- **World Class:** Space & Aerospace — GPS, Satellites & Earth Observation
- **Planes:** *Far:* Subtle high-precision starfield (low density, zero snowstorm noise) + deep space void. *Mid:* Curved Earth atmospheric limb glowing with thin cobalt-cyan Fresnel horizon arc (`horizonRatio: 0.78`) supporting `orbital-satellite` (3D), `globe` (3D), and `gps-triangulation-arc`. *Fore:* None (pure scale clarity).
- **Lighting & Composition:** `cool-tech` / crisp directional solar key + deep dark terminator shadow.
- **Materials & Palette:** Space void `#020617`, atmosphere cyan `#38BDF8`, cloud white `#F8FAFC`, solar gold `#FBBF24`.
- **Props & Ambient Activity:** Ultra-slow Earth horizon rotation, crisp signal beam pulse from satellite to Earth surface (`story-10`).
- **Time / Weather Variants:** `day` (sunlit Earth limb), `night` (city lights along dark Earth horizon).
- **Camera Angles & Shots:** Slow orbital arc (`camera-orbit`), high-altitude zoom-down seamlessly matching into `map-corridor` or `env-city-avenue`.
- **Perf Budget & Acceptance:** Clean atmospheric limb glow with zero banding artifacts under 8-bit MP4/VP9 encoding.

---

## 6. Historical & Cultural Environments (3 Worlds)

### ENV-22: `env-archival-broadcast-room` (`PROPOSED / UNREGISTERED` — Layered upgrade to `archival-desk`)
- **World Class:** Historical — 1960s–1980s Journalism, Broadcast & Primary Sources
- **Planes:** *Far:* Warm timber-paneled press room wall with subtle pinned map silhouette and venetian-blind light bars. *Mid:* Heavy mahogany/oak broadcast desk (`horizonRatio: 0.68`) holding `history-vintage-radio`, `archive-photo`, `newspaper-clip`, or `document-dossier`. *Fore:* Warm brass desk lamp edge at top-right corner.
- **Lighting & Composition:** `editorial-warm` + `motionSceneComposition: 'documentary-archive'`.
- **Materials & Palette:** Warm sepia parchment `#E7DEC8`, aged walnut `#4A3525`, brass `#B45309`, archival ink `#1C1917`.
- **Props & Ambient Activity:** Subtle `film-dust` motes in tungsten beam, warm radio dial glow, crisp paper-edge shadow.
- **Time / Weather Variants:** `archival` (warm tungsten), `night` (late-night breaking broadcast).
- **Camera Angles & Shots:** Overhead archival table reveal (`overhead`), medium desk shot, close-up primary-source document inspection.
- **Perf Budget & Acceptance:** Replaces generic dark-atlas telemetry overuse in historical stories with tactile, grounded documentary warmth.

### ENV-23: `env-civic-plaza` (`PROPOSED / UNREGISTERED` — Layered upgrade to `historical-town` & `chamber-hall`)
- **World Class:** Historical / Civic — Public Assemblies, Governance & Community History
- **Planes:** *Far:* Dignified civic monument / domed hall silhouette (`parliament-dome` or `architectural-monument`) under expansive sky. *Mid:* Broad stone steps and public square (`horizonRatio: 0.74`) capable of staging grounded human groups (`person-elder`, `person-journalist`, `community-member`, multi-character assemblies). *Fore:* Stone balustrade or archway column edge on outer 10%.
- **Lighting & Composition:** `architectural-daylight` (civic clarity) or `sunset-nature` (solemn historical dusk).
- **Materials & Palette:** Limestone `#D6D3D1`, slate sky `#475569`, terracotta roof `#9A3412`, bronze accent `#92400E`.
- **Props & Ambient Activity:** Gentle flag/banner breeze, warm afternoon shadows lengthening subtly across steps.
- **Time / Weather Variants:** `day`, `dusk`, `archival` (muted desaturated historical tone).
- **Camera Angles & Shots:** Grand wide civic establish, empathetic eye-level crowd medium shot, solemn slow pull-out finale.
- **Perf Budget & Acceptance:** Directly solves Biafran War benchmark's lack of grounded civic/human staging.

### ENV-24: `env-relief-airfield` (`PROPOSED / UNREGISTERED`)
- **World Class:** Historical / Aviation — Transport, Humanitarian Logistics & Crisis History
- **Planes:** *Far:* Flat horizon treeline, distant control tower silhouette (`control-tower`), dramatic overcast or dusk sky. *Mid:* Weathered tarmac/dirt airstrip (`horizonRatio: 0.66`) with runway markers staging `jet-727`, `history-relief-crate`, and grounded field workers (`field-worker` profile). *Fore:* Stacked timber crate corner at lower-left (`x < 14%`).
- **Lighting & Composition:** `dramatic-noir` (night airlift) or `editorial-warm` (dusk humanitarian landing).
- **Materials & Palette:** Tarmac charcoal `#27272A`, overcast slate `#52525B`, runway amber `#F59E0B`, canvas khaki `#A8A29E`.
- **Props & Ambient Activity:** Pulsing runway beacon lights, distant landing light cone (`light-cone`), drifting evening mist.
- **Time / Weather Variants:** `day` (overcast), `dusk`, `night` (beacon-lit airlift).
- **Camera Angles & Shots:** Low-angle dramatic tarmac wide, medium humanitarian unloading choreography (`carry` / `hand-over`), overhead runway corridor map cut.
- **Perf Budget & Acceptance:** Authentic, sober historical staging for aviation/humanitarian documentaries without sensationalist telemetry clutter.
