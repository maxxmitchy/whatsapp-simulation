# Phase 7 — Environment Library Specification (26 Coherent Visual Worlds Across All 16 Families)

**Repository:** `maxxmitchy/whatsapp-simulation` (`main`)  
**Verified Live Baseline (17 Dec 2026):**
- **12 Existing Procedural Environment Presets (`MotionEnvironmentPreset` in `src/lib/motion/motionTypes.ts:320–332`, rendered by `drawEnvironmentLayer` in `src/lib/motion/motionNativePrimitives.ts:1415–1760`):** `archival-desk`, `city-skyline`, `coastal-horizon`, `clinical-lab`, `chamber-hall`, `industrial-grid`, `mountain-valley`, `night-storm`, `studio-cyclorama`, `historical-town`, `microscopic-field`, `orbital-space`.
  - *Observed Source-Code Behavior:* `drawEnvironmentLayer` already renders stylized multi-element procedural backdrops with internal silhouette bands, `lightShafts`, and `foregroundFraming`, **but** draws everything in a single composite pass—currently ignoring `MotionEnvironmentConfig.depthPlane` (`motionTypes.ts:345`) and `MotionEnvironmentConfig.atmosphereDensity` (`motionTypes.ts:347`), and lacking camera-coupled parallax separation, `stageBaselineY` floor/counter anchors, and structured interior/outdoor prop planes.
- **4 Implemented Scene Composition Presets (`src/lib/motion/motionSceneComposition.ts:3–7`):** `studio-product`, `documentary-archive`, `scientific-clinical`, `cinematic-night`.
- **11 Implemented 3D Lighting Rigs (`MotionThreeLightingPreset` in `src/lib/motion/motionTypes.ts:173–184`):** `studio`, `editorial-warm`, `night-radar`, `dramatic-noir`, `cool-tech`, `architectural-daylight`, `scientific-clinical`, `soft-product`, `underwater-caustics`, `sunset-nature`, `industrial-hard`.

**Status & Honesty Policy:**
- Every new `env-*` ID below is explicitly **`PROPOSED / UNREGISTERED`** (`Lifecycle Status: Concept created — engineering integration pending`).
- All 12 existing `MotionEnvironmentPreset` IDs remain 100% backward-compatible.
- All draw-operation and millisecond budgets are explicitly **`Target design budgets (unmeasured estimates)`** pending runtime profiling after implementation.
- Every referenced 2D/3D prop is explicitly tagged **`[VERIFIED]`** (present in `assetRegistry.ts`) or **`[PROPOSED / UNREGISTERED]`** (Phase 3 backlog).

---

## 1. Architectural Upgrade: Wiring 3-Plane Depth Parallax & Floor Grounding

Instead of inventing a new environment layer type, Phase 7 activates the existing `MotionEnvironmentConfig` fields (`depthPlane: 'far' | 'mid' | 'fore'`, `horizonRatio`, `atmosphereDensity`, `lightShafts`, `foregroundFraming`, `timeOfDay`) inside `src/lib/motion/motionNativePrimitives.ts:1415–1760` (`drawEnvironmentLayer`) and adds an optional `stageBaselineY` metadata contract:
1. **Far Plane (`depthPlane: 'far'`, parallax `0.15×` pan / `0.25×` zoom):** Sky/backdrop gradient, distant skyline or mountain ridges, window exterior, atmospheric haze modulated by `atmosphereDensity`, directional light shafts.
2. **Mid Plane (`depthPlane: 'mid'`, parallax `0.55×` pan / `0.70×` zoom):** Room walls, architectural facades, shelves, counters, roads, and the **Floor / Counter Grounding Plane (`stageBaselineY`)** where characters and hero objects rest with deterministic contact shadows.
3. **Fore Plane (`depthPlane: 'fore'`, parallax `1.18×` pan / `1.15×` zoom):** Outer `10%` edge framing elements only (window mullion, counter lip, foliage edge, softly blurred rail) that NEVER cross the hero safe zone (`x: 18%–82%`, `y: 16%–76%`).

---

## 2. Residential, Healthcare, Educational, Commercial & Corporate Interiors (9 Worlds)
*Covers Families: residential interiors, commercial interiors, corporate offices, medical facilities, laboratories, schools/universities, financial/business.*

### ENV-01: `env-home-living-room` (`PROPOSED / UNREGISTERED`)
- **Family:** Residential Interiors (Domestic & Family)
- **Planes:** *Far:* Sunlit window framing soft neighborhood trees. *Mid:* Matte warm plaster wall, framed art silhouettes, rug floor (`stageBaselineY: 0.72`) staging `home-sofa-reading` `[PROPOSED]` and `everyday-lamp` `[VERIFIED]`. *Fore:* Soft houseplant frond at bottom-left (`x < 12%`).
- **Lighting & Palette:** `editorial-warm` (dusk) / `soft-product` (day); linen `#F3ECE2`, terracotta `#C96F4B`, walnut `#6B4A35`, sage `#7D9B84`.
- **Time / Weather:** `day`, `dusk`, `night` (cozy tungsten lamp + indigo window).
- **Camera & Framing:** Eye-level wide (`16:9`), centered sofa two-shot (`9:16`), tabletop insert.
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops, `< 0.60 ms/frame`; zero floating characters; `>= 7:1` title band contrast.

### ENV-02: `env-home-kitchen` (`PROPOSED / UNREGISTERED`)
- **Family:** Residential Interiors (Kitchen & Food Routines)
- **Planes:** *Far:* Ceramic backsplash tile grid + floating timber shelf with jars. *Mid:* Butcher-block countertop plane (`stageBaselineY: 0.68`) staging `food-bowl` `[VERIFIED]`, `food-apple` `[VERIFIED]`, `food-cooking-pot` `[PROPOSED]`, `food-warm-mug` `[PROPOSED]`, `product-electric-kettle` `[PROPOSED]`. *Fore:* Hanging pendant rim at top edge (`y < 10%`).
- **Lighting & Palette:** `editorial-warm` / `soft-product`; cream tile `#FAF6F0`, oak `#B88655`, slate trim `#334155`, herb green `#4D7C0F`.
- **Time / Weather:** `day` (morning breakfast), `dusk` (warm dinner prep).
- **Camera & Framing:** 3/4 counter hero, overhead flat-lay recipe insert (`shotType: 'overhead'`), medium presenter behind counter.
- **Target Budget (Unmeasured Estimate):** `<= 85` Canvas ops; countertop baseline cleanly seats cookware with soft underside occlusion.

### ENV-03: `env-classroom-hall` (`PROPOSED / UNREGISTERED`)
- **Family:** Schools & Universities (Education & Quizare)
- **Planes:** *Far:* Timber-framed chalkboard (`edu-chalkboard-diagram` `[PROPOSED]`) + tall sunlit side windows. *Mid:* Desk rows + lectern (`stageBaselineY: 0.74`) staging `person-student` `[VERIFIED]`, `person-presenter` `[VERIFIED]`, `everyday-book` `[VERIFIED]`. *Fore:* Corner desk edge at bottom-right.
- **Lighting & Palette:** `architectural-daylight` / `soft-product`; slate green `#1F4E46`, birch `#D6B287`, sunlit cream `#F6F2E9`, chalk `#F8FAFC`.
- **Time / Weather:** `day` (bright school morning), `dusk` (quiet study session).
- **Camera & Framing:** Wide classroom establish, medium presenter-at-board, tight insert on `edu-question-card-stack` `[PROPOSED]`.
- **Target Budget (Unmeasured Estimate):** `<= 85` Canvas ops; high chalk-area text contrast across `16:9` and `9:16`.

### ENV-04: `env-pharmacy-dispensary` (`PROPOSED / UNREGISTERED`)
- **Family:** Commercial & Medical Interiors (Careflux Retail Pharmacy)
- **Planes:** *Far:* Backlit teal/white dispensary shelving (`health-pharmacy-shelf` `[PROPOSED]`). *Mid:* Clean matte dispensing counter (`stageBaselineY: 0.66`) separating `person-pharmacist` `[PROPOSED]` behind counter and customer in front, mounting `health-blister-pack` `[PROPOSED]`, `medical-capsule` `[VERIFIED]`, `retail-barcode-scanner` `[PROPOSED]`. *Fore:* Subtle glass divider edge at outer 8%.
- **Lighting & Palette:** `scientific-clinical` + warm oak accent (`4800K` clean daylight); alabaster `#F8FAFC`, Careflux teal `#0D9488`, aluminum `#94A3B8`, oak `#C89B6E`.
- **Time / Weather:** `day` (active dispensary), `night` (24-hour pharmacy glow).
- **Camera & Framing:** Over-counter `hand-over` two-shot (`story-02`, `story-05`), counter price/batch close-up (`story-01`, `story-03`), wide inventory workflow (`story-04`).
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops; zero collision between counter lip, blister pack, and lower caption safe zone.

### ENV-05: `env-hospital-clinic` (`PROPOSED / UNREGISTERED` — Companion to `clinical-lab`)
- **Family:** Medical Facilities (Clinical Care & Diagnostics)
- **Planes:** *Far:* Acoustic hospital wall panels, frosted corridor glass, daylight skylight. *Mid:* Exam room floor (`stageBaselineY: 0.76`), `health-vitals-monitor` `[PROPOSED]`, exam stool, staging `person-doctor` `[VERIFIED]` / `person-nurse` `[VERIFIED]`. *Fore:* Soft privacy curtain fold at left `8%` margin.
- **Lighting & Palette:** `scientific-clinical`; mist blue `#E6F0F5`, crisp white `#FFFFFF`, calm slate `#475569`, teal `#0F766E`.
- **Time / Weather:** `clinical` (bright daylight), `night` (calm ward glow).
- **Camera & Framing:** Empathetic medium consultation shot, smooth macro transition to `health-kidney-nephron` `[PROPOSED]`.
- **Target Budget (Unmeasured Estimate):** `<= 85` Canvas ops; warm human clinical tone distinct from sterile research lab.

### ENV-06: `env-creator-newsroom` (`PROPOSED / UNREGISTERED`)
- **Family:** Commercial & Editorial Interiors (Modern Office, Podcast & Broadcast Desk)
- **Planes:** *Far:* Acoustic wood-slat wall + soft bokeh city window or clean monitor bank. *Mid:* Desk plane (`stageBaselineY: 0.70`) staging `person-journalist` `[VERIFIED]`, `person-presenter` `[VERIFIED]`, `editorial-media-clapper` `[PROPOSED]`, `home-study-desk` `[PROPOSED]`. *Fore:* Soft foreground monitor bezel corner.
- **Lighting & Palette:** `editorial-warm` key + `cool-tech` subtle rim; walnut `#3B2F2F`, charcoal `#1E293B`, amber `#F59E0B`, cyan rim `#38BDF8`.
- **Time / Weather:** `day` (modern editorial office), `night` (late broadcast studio).
- **Camera & Framing:** Medium-close host, over-shoulder graphic staging, clean split debate.
- **Target Budget (Unmeasured Estimate):** `<= 85` Canvas ops; zero noisy background text competing with headlines.

### ENV-07: `env-corporate-boardroom` (`PROPOSED / UNREGISTERED`)
- **Family:** Corporate Offices & Financial / Business Environments
- **Planes:** *Far:* Floor-to-ceiling glass curtain wall framing soft daytime or dusk skyline + clean glass partition mullions. *Mid:* Polished conference table plane (`stageBaselineY: 0.69`) anchoring `briefcase` `[VERIFIED]`, `business-ledger-sheet` `[PROPOSED]`, `data-towers` `[VERIFIED 3D]`, or `person-presenter` `[VERIFIED]`. *Fore:* Soft chair-back silhouette at outer lower corner (`x < 10%`).
- **Lighting & Palette:** `architectural-daylight` (day) / `cool-tech` (evening strategy); slate glass `#1E293B`, architectural stone `#E2E8F0`, warm oak `#92400E`, finance emerald `#059669`.
- **Time / Weather:** `day`, `dusk`, `night`.
- **Camera & Framing:** Executive rule-of-thirds medium shot, angled table over-the-shoulder framing, clean 2/3-data split.
- **Target Budget (Unmeasured Estimate):** `<= 85` Canvas ops; crisp contrast for financial charts and corporate typography.

### ENV-08: `env-research-laboratory` (`PROPOSED / UNREGISTERED` — Layered upgrade to `clinical-lab`)
- **Family:** Laboratories (Chemistry, Biotech & Diagnostics)
- **Planes:** *Far:* Glass-walled cleanroom bay with backlit specimen shelving. *Mid:* Dark epoxy lab bench (`stageBaselineY: 0.68`) anchoring `microscope` `[VERIFIED]`, `science-dna` `[VERIFIED]`, `medical-molecule` `[VERIFIED 3D]`, `science-lab-flask-set` `[PROPOSED]`. *Fore:* Soft out-of-focus beaker rim at far left (`x < 10%`).
- **Lighting & Palette:** `scientific-clinical` (`motionSceneComposition: 'scientific-clinical'`); cleanroom ice `#F1F5F9`, bench charcoal `#1E293B`, glass cyan `#06B6D4`, indigo `#4F46E5`.
- **Time / Weather:** `clinical`, `night` (focused spotlight bench).
- **Camera & Framing:** Eye-level bench hero, push-in toward microscope transitioning to `env-microscopic-biofield`.
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops; clean specular bench reflection under 2D/3D apparatus.

### ENV-09: `env-editorial-cyclorama` (`PROPOSED / UNREGISTERED` — Layered upgrade to `studio-cyclorama`)
- **Family:** Editorial, Cinematic & Studio Product Environments
- **Planes:** *Far:* Seamless curved infinity cove with subtle radial studio key falloff and controlled backdrop tint. *Mid:* Matte reflective studio plinth/floor (`stageBaselineY: 0.74`) grounding 3D turntables (`product-phone` `[VERIFIED]`, `product-headphones-over-ear` `[VERIFIED]`, `camera-lens` `[VERIFIED]`) or minimal 2D product diagrams (`product-smartwatch` `[PROPOSED]`). *Fore:* Optional soft studio flag vignette at extreme corners only.
- **Lighting & Palette:** `soft-product` / `studio` (`motionSceneComposition: 'studio-product'`); seamless alabaster `#F8FAFC` (light) or obsidian slate `#0F172A` (dark) with style-driven accent rim.
- **Time / Weather:** `day` (high-key white studio), `night` (low-key dramatic product stage), `archival` (warm editorial cream).
- **Camera & Framing:** Centered hero turntable, 3/4 rule-of-thirds with clean callout column, macro feature close-up.
- **Target Budget (Unmeasured Estimate):** `<= 60` Canvas ops; zero 8-bit gradient banding on seamless cove.

---

## 3. Urban, Industrial, Logistics & Rural Environments (7 Worlds)
*Covers Families: modern urban, rural, factories, warehouses, commercial streets.*

### ENV-10: `env-market-street` (`PROPOSED / UNREGISTERED`)
- **Family:** Modern Urban / Commercial Street (Community Trade)
- **Planes:** *Far:* Warm sunlit stucco & brick storefronts (`business-storefront` `[VERIFIED]`) with distant trees. *Mid:* Striped stalls (`community-market-stall` `[PROPOSED]`), walkway (`stageBaselineY: 0.75`), warm hanging bulbs. *Fore:* Framed awning edge at top corner.
- **Lighting & Palette:** `sunset-nature` / `architectural-daylight`; ochre `#D97706`, indigo `#3730A3`, terracotta `#B45309`, warm stone `#E7DFD3`.
- **Time / Weather:** `day`, `dusk` (lantern-lit market).
- **Camera & Framing:** Wide establishing pan, medium vendor-customer `hand-over`, close-up `retail-price-tag-pair` `[PROPOSED]`.
- **Target Budget (Unmeasured Estimate):** `<= 95` Canvas ops; authentic warmth with strong foreground character separation.

### ENV-11: `env-city-avenue` (`PROPOSED / UNREGISTERED` — Layered upgrade to `city-skyline`)
- **Family:** Modern Urban (Metropolis, Traffic & Hydrology)
- **Planes:** *Far:* Layered glass-and-concrete skyline with atmospheric haze. *Mid:* Multi-lane avenue, crosswalk, streetlamps, curb (`stageBaselineY: 0.72`) staging `traffic-car-convoy` `[PROPOSED]`, `transport-bus-transit` `[PROPOSED]`, `vehicle-car` `[VERIFIED]`, `urban-storm-drain` `[PROPOSED]`. *Fore:* Subtle streetlamp post at outer edge.
- **Lighting & Palette:** `architectural-daylight` (day), `cinematic-night` / `dramatic-noir` (rainy night); asphalt `#334155`, concrete `#94A3B8`, glass `#38BDF8`, amber `#F59E0B`.
- **Time / Weather:** `day`, `dusk`, `night` (+ rain particle toggle).
- **Camera & Framing:** Elevated 3/4 traffic overview (`story-11`), street-curb cutaway (`story-16`), dusk-to-night lighting transition (`story-19`).
- **Target Budget (Unmeasured Estimate):** `<= 95` Canvas ops; clean road contrast under lower subtitle band.

### ENV-12: `env-residential-neighborhood` (`PROPOSED / UNREGISTERED`)
- **Family:** Modern Urban / Suburban (Neighborhood & Everyday Street)
- **Planes:** *Far:* Soft treeline and evening clouds. *Mid:* Human-scale homes (`architecture-house` `[VERIFIED]`), glowing windows, rooftop `energy-solar-array` `[PROPOSED]`, sidewalk (`stageBaselineY: 0.76`). *Fore:* Garden hedge silhouette at bottom corners.
- **Lighting & Palette:** `architectural-daylight` / `sunset-nature`; plaster `#F1EDE4`, terracotta `#9A3412`, olive `#4D7C0F`, slate sky `#475569`.
- **Time / Weather:** `day`, `dusk`, `night` (sequential window lights for `story-12` & `story-19`).
- **Camera & Framing:** Horizontal dolly along homes, wide-to-window push-in bridging cleanly into `env-home-living-room`.
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops.

### ENV-13: `env-rural-farmland` (`PROPOSED / UNREGISTERED` — Companion to `mountain-valley`)
- **Family:** Rural Environments (Agriculture & Food Origins)
- **Planes:** *Far:* Rolling hills, distant silo, warm sky. *Mid:* Perspective crop rows (`stageBaselineY: 0.66`), wooden fence, staging `person-farmer` `[VERIFIED]`, `agri-tractor-field` `[PROPOSED]`, `nature-seedling-sprout` `[PROPOSED]`. *Fore:* Swaying wheat blades at bottom edge (`y > 88%`).
- **Lighting & Palette:** `sunset-nature` / `architectural-daylight`; loam `#5C4033`, crop emerald `#3F6212`, harvest gold `#D97706`, sky `#BAE6FD`.
- **Time / Weather:** `day`, `dusk`.
- **Camera & Framing:** Wide panorama, medium farmer `inspect`, ground-level cutaway into root zone.
- **Target Budget (Unmeasured Estimate):** `<= 85` Canvas ops; smooth crop perspective with zero moiré shimmer at 720p.

### ENV-14: `env-manufacturing-factory` (`PROPOSED / UNREGISTERED` — Interior companion to `industrial-grid`)
- **Family:** Factories (Manufacturing, Assembly & Industrial Processes)
- **Planes:** *Far:* Steel truss roofline with clerestory skylights and angled daylight beams. *Mid:* Concrete shop floor (`stageBaselineY: 0.74`) with clean modular conveyor line and gantry rail staging `person-worker` `[VERIFIED]`, `industrial-turbine` `[VERIFIED 3D]`, `architecture-factory` `[VERIFIED]`. *Fore:* Subtle yellow/slate safety handrail corner at outer `8%`.
- **Lighting & Palette:** `industrial-hard`; concrete `#475569`, steel `#64748B`, safety amber `#F59E0B`, crisp skylight `#E0F2FE`.
- **Time / Weather:** `day` (skylight shift), `night` (overhead sodium/LED shift lamps).
- **Camera & Framing:** Wide assembly-line pan, process-flow side elevation, close-up precision hardware inspection.
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops.

### ENV-15: `env-logistics-warehouse` (`PROPOSED / UNREGISTERED`)
- **Family:** Warehouses (Supply Chain, Pharmacy Distribution & E-Commerce)
- **Planes:** *Far:* High-bay steel pallet racking receding in clean two-point or one-point aisle perspective + loading-bay roller doors. *Mid:* Polished concrete aisle floor (`stageBaselineY: 0.75`) staging `business-parcel-pallet` `[PROPOSED]`, `retail-barcode-scanner` `[PROPOSED]`, `person-worker` `[VERIFIED]`, `product-box` `[VERIFIED 3D]`. *Fore:* Subtle racking upright frame at outer `8%`.
- **Lighting & Palette:** `industrial-hard` / `architectural-daylight`; concrete `#64748B`, racking navy `#1E3A8A`, kraft carton `#B45309`, safety lime `#84CC16`.
- **Time / Weather:** `day` (open loading bay glow), `night` (high-bay LED warehouse).
- **Camera & Framing:** Clean aisle push-in, medium stock-verification shot (`story-04` Careflux inventory), overhead flow map cut.
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops.

### ENV-16: `env-clean-energy-yard` (`PROPOSED / UNREGISTERED` — Modern upgrade to `industrial-grid`)
- **Family:** Industrial / Technology Infrastructure (Power Grid, Solar & Circular Economy)
- **Planes:** *Far:* Distant city skyline + wind turbine silhouettes (`industrial-turbine` `[VERIFIED 3D]`). *Mid:* Substation yard (`stageBaselineY: 0.70`) hosting `energy-solar-array` `[PROPOSED]`, `energy-grid-battery` `[PROPOSED]`, `energy-power-pylon` `[PROPOSED]`, or `food-compost-digester` `[PROPOSED]`. *Fore:* Steel gantry edge on far left.
- **Lighting & Palette:** `industrial-hard` (day) / `cool-tech` (night discharge); steel `#64748B`, photovoltaic navy `#1E3A8A`, emerald `#10B981`, amber `#F59E0B`.
- **Time / Weather:** `day` (solar peak), `dusk`, `night` (battery discharge).
- **Camera & Framing:** Low-angle pylon hero, solar-to-city dolly (`story-12`, `story-19`, `story-20`).
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops.

---

## 4. Natural Ecosystems (5 Worlds)
*Covers Family: natural environments (forest, savanna, desert, wetlands, ocean/marine).*

### ENV-17: `env-tropical-forest` (`PROPOSED / UNREGISTERED`)
- **Planes:** *Far:* Misty layered canopy silhouettes. *Mid:* Mossy trunks, cathedral light shafts (`lightShafts: true`), fern floor (`stageBaselineY: 0.78`) staging `nature-tree` `[VERIFIED]`, `animal-bird` `[VERIFIED]`, `animal-butterfly` `[VERIFIED]`. *Fore:* Broad dark-green frond silhouettes at outer corners.
- **Lighting & Palette:** `sunset-nature`; deep canopy `#064E3B`, moss `#15803D`, sunlit mist `#A7F3D0`, umber `#451A03`.
- **Time / Weather:** `day`, `dusk`, `rain`.
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops; 3 distinct atmospheric haze tiers.

### ENV-18: `env-african-savanna` (`PROPOSED / UNREGISTERED`)
- **Planes:** *Far:* Expansive warm horizon, distant kopje ridge, low sun. *Mid:* Flat-top umbrella acacias, golden grassland (`stageBaselineY: 0.66`) grounding `animal-elephant` `[VERIFIED]` and `animal-lion` `[VERIFIED]`. *Fore:* Swaying savanna grass blades at outer bottom corners.
- **Lighting & Palette:** `sunset-nature` / `architectural-daylight`; ochre `#CA8A04`, sienna `#9A3412`, acacia silhouette `#292524`, coral `#FB923C`.
- **Time / Weather:** `day`, `dusk`, `night`.
- **Target Budget (Unmeasured Estimate):** `<= 85` Canvas ops.

### ENV-19: `env-arid-desert` (`PROPOSED / UNREGISTERED`)
- **Planes:** *Far:* Sweeping S-curve sand dune crests. *Mid:* Sunlit vs. shadowed dune ridge lines (`stageBaselineY: 0.64`) with clean wind ripples. *Fore:* Drifting sand wisps at lower corner.
- **Lighting & Palette:** `sunset-nature` / `industrial-hard`; sand `#FDE68A`, ochre `#D97706`, shadow `#78350F`, azure `#0284C7`.
- **Time / Weather:** `day`, `dusk`, `night`.
- **Target Budget (Unmeasured Estimate):** `<= 75` Canvas ops.

### ENV-20: `env-riverbank-wetlands` (`PROPOSED / UNREGISTERED`)
- **Planes:** *Far:* Misty forested bank and gentle hills. *Mid:* Reflective river surface (`stageBaselineY: 0.60`), reed clusters, smooth stones. *Fore:* Dark cattails framing outer `10%`.
- **Lighting & Palette:** `architectural-daylight` / `sunset-nature`; river teal `#0E7490`, pebble `#475569`, olive `#3F6212`, reflection `#E0F2FE`.
- **Time / Weather:** `day`, `dusk`, `rain`.
- **Target Budget (Unmeasured Estimate):** `<= 85` Canvas ops; smooth shimmer with zero 30fps VP9 flicker.

### ENV-21: `env-underwater-reef` (`PROPOSED / UNREGISTERED` — Companion to `coastal-horizon`)
- **Planes:** *Far:* Turquoise water column with volumetric surface light shafts (`lightShafts: true`). *Mid:* Sandy seabed (`stageBaselineY: 0.78`) staging `nature-coral-reef` `[PROPOSED]`, `animal-sea-turtle` `[PROPOSED]`, `animal-fish` `[VERIFIED]`. *Fore:* Soft dark sea-fan at bottom corners.
- **Lighting & Palette:** `underwater-caustics` (verified in `MotionThreeLightingPreset`) + `bubbles` / `water-caustics` particles; aqua `#22D3EE`, cerulean `#0284C7`, abyssal `#082F49`, coral `#FB7185`.
- **Time / Weather:** `day` (shallow sunlit reef), `night` (deep bioluminescent).
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops.

---

## 5. Technology, Scientific & Abstract Environments (2 Worlds)
*Covers Families: technology environments, scientific & abstract environments (alongside `env-research-laboratory` & `env-editorial-cyclorama`).*

### ENV-22: `env-datacenter-vault` (`PROPOSED / UNREGISTERED`)
- **Family:** Technology Environments (Cloud, Networks, Cybersecurity)
- **Planes:** *Far:* Vanishing-point server aisle with clean vertical light strips. *Mid:* Matte server racks (`technology-server` `[VERIFIED]`), reflective dark floor (`stageBaselineY: 0.72`) staging `silicon-wafer` `[VERIFIED 3D]`, `data-towers` `[VERIFIED 3D]`, `net-packet-envelope` `[PROPOSED]`, `cyber-phishing-hook` `[PROPOSED]`. *Fore:* Vertical rack bezel on outer edges.
- **Lighting & Palette:** `cool-tech` (ops) / `night-radar` (breach alert for `story-17`); obsidian `#0F172A`, steel `#334155`, cyan `#0EA5E9`, crimson `#EF4444`.
- **Time / Weather:** `night`, `alert` (breach).
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops; deterministic rack LED cadence `<= 2 Hz` for accessibility.

### ENV-23: `env-microscopic-biofield` (`PROPOSED / UNREGISTERED` — Layered upgrade to `microscopic-field`)
- **Family:** Scientific & Abstract Environments (Cellular, Vascular, Neural)
- **Planes:** *Far:* Deep translucent gradient + soft out-of-focus bokeh cells. *Mid:* Focal plane staging `health-kidney-nephron` `[PROPOSED]`, `health-brain-synapse` `[PROPOSED]`, `science-dna` `[VERIFIED]`, or `medical-molecule` `[VERIFIED 3D]`. *Fore:* Translucent passing cell at outer corner.
- **Lighting & Palette:** `scientific-clinical` (brightfield) or warm arterial glow; plasma rose `#BE123C` / microscopy teal `#0F766E` / cyan `#38BDF8`.
- **Time / Weather:** `clinical` (brightfield), `vascular`, `neural`.
- **Target Budget (Unmeasured Estimate):** `<= 80` Canvas ops.

*(Note: Orbital/aerospace scenes continue upgrading existing verified `orbital-space` in `motionNativePrimitives.ts` with 3-plane parallax separation for `orbital-satellite` `[VERIFIED 3D]` and `gps-triangulation-arc` `[PROPOSED]`.)*

---

## 6. Historical & Cultural Environments (3 Worlds)
*Covers Family: historical environments.*

### ENV-24: `env-archival-broadcast-room` (`PROPOSED / UNREGISTERED` — Layered upgrade to `archival-desk`)
- **Planes:** *Far:* Warm timber-paneled press wall with pinned map silhouette and venetian-blind light bars. *Mid:* Mahogany desk (`stageBaselineY: 0.68`) holding `history-vintage-radio` `[PROPOSED]`, `archive-photo` `[VERIFIED]`, `newspaper-clip` `[VERIFIED]`, `document-dossier` `[VERIFIED]`. *Fore:* Warm brass desk-lamp rim at top-right corner.
- **Lighting & Palette:** `editorial-warm` (`motionSceneComposition: 'documentary-archive'`); parchment `#E7DEC8`, walnut `#4A3525`, brass `#B45309`, ink `#1C1917`.
- **Time / Weather:** `archival`, `night` (late broadcast).
- **Target Budget (Unmeasured Estimate):** `<= 85` Canvas ops.

### ENV-25: `env-civic-plaza` (`PROPOSED / UNREGISTERED` — Layered upgrade to `historical-town` & `chamber-hall`)
- **Planes:** *Far:* Dignified civic dome (`parliament-dome` `[VERIFIED]` / `architectural-monument` `[VERIFIED 3D]`) under expansive sky. *Mid:* Broad stone steps and public square (`stageBaselineY: 0.74`) grounding multi-character assemblies (`person-elder` `[PROPOSED]`, `person-journalist` `[VERIFIED]`). *Fore:* Stone balustrade edge on outer `10%`.
- **Lighting & Palette:** `architectural-daylight` / `sunset-nature`; limestone `#D6D3D1`, slate `#475569`, terracotta `#9A3412`, bronze `#92400E`.
- **Time / Weather:** `day`, `dusk`, `archival`.
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops.

### ENV-26: `env-relief-airfield` (`PROPOSED / UNREGISTERED`)
- **Planes:** *Far:* Flat horizon treeline, distant `control-tower` `[VERIFIED]`, overcast/dusk sky. *Mid:* Weathered tarmac airstrip (`stageBaselineY: 0.66`) staging `jet-727` `[VERIFIED]`, `history-relief-crate` `[PROPOSED]`, and grounded field workers. *Fore:* Timber crate edge at lower-left (`x < 14%`).
- **Lighting & Palette:** `dramatic-noir` (night airlift) / `editorial-warm` (dusk); tarmac `#27272A`, overcast `#52525B`, amber beacon `#F59E0B`, khaki `#A8A29E`.
- **Time / Weather:** `day`, `dusk`, `night`.
- **Target Budget (Unmeasured Estimate):** `<= 90` Canvas ops.
