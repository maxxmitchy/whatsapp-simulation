# Phase 3 — Balanced 2D Visual Asset Design Specification

**Baseline Inventory Verified on `main` (17 Dec 2026):** 52 procedural 2D presets in `MOTION_2D_ASSET_REGISTRY` (`src/lib/motion/assetRegistry.ts`), plus 15 registered 3D primitives (including newly implemented `product-headphones-over-ear`).  
**Status Tagging Policy:** Every new asset ID proposed in this document is explicitly marked **`PROPOSED / UNREGISTERED`**. Zero existing IDs are duplicated, renamed, or replaced.

---

## 1. Strategic Creative Objective

The current 52 procedural 2D presets skew heavily toward documentary/investigative tropes (22 original presets: `jet-727`, `briefcase`, `cash-stack`, `radar-beacon`, `document-dossier`, `newspaper-clip`, `parliament-dome`, etc.) while leaving everyday human life, clinical healthcare, pharmacy/retail, kitchen/food preparation, classroom/education, renewable energy, ecology, agriculture, and non-Western cultural storytelling severely underserved.

**Two-Step Phase 3 Unlock Strategy:**
1. **Step 3A — Immediate Zero-Art Unlock (P0 Engineering Fix):** Sync `server/motionAiDirector.ts` `VALID_ILLUSTRATIONS` dynamically with `MOTION_2D_ASSET_REGISTRY` so the **30 already-built Phase 3 presets** (`person-presenter` through `everyday-clock`) immediately become selectable by Gemini.
2. **Step 3B — Balanced Multi-Genre 2D Expansion (42 New Proposed Procedural Assets across 14 Domains):** Expand the procedural Canvas/SVG 2D catalog from **52 → 94 presets**, directly covering all 20 existing curated stories in `motionStoryCatalog.ts` and all 18 Phase 9 genres without duplicating any existing 2D or 3D primitive.

---

## 2. Shared Procedural 2D Visual Language & Engineering Standards

All proposed procedural 2D assets execute inside `src/lib/motion/motionCanvasEngine.ts` (and `motionAssets.ts`) and must adhere to one unified visual grammar so scenes composed of multiple assets feel designed by one studio:

- **Silhouette-First Design:** Recognizable at `120×120 px` thumbnail scale and legible at `720p` and `9:16` mobile portrait.
- **Line & Form Discipline:** Dual-tone base fill + 1 directional shadow facet (light from top-left `315°`, matching Three.js key light azimuth) + 1 crisp rim highlight + optional subtle `1.5–2.5 px` editorial contour scaled inversely to zoom so strokes never bloat on punch-in.
- **Style-Adaptive Tokens:** Never hardcode dark-only or neon-only fills; read active style palette (`primary`, `secondary`, `accent`, `ink`, `surface`) from `MotionStyleProfile` so the same asset renders crisply in `minimal-object-studio` (clean white), `flat-storybook-geometric` (warm matte), `cinematic-illustrated-realism` (rich depth), and `paper-cutout-documentary` (tactile border).
- **Floor Contact Anchor:** Every grounded asset defines a normalized `baselineY` (`0.88` default) so characters, furniture, vehicles, and props sit cleanly on environment ground planes with a soft contact ellipse.
- **Deterministic Secondary Motion Hook:** Every asset exposes a deterministic `progress` (`0..1`) and `timeMs` sub-motion (e.g., steam rising, wheel spin, heartbeat trace, leaf sway, scanner beam sweep) synced identically across Browser Preview, Browser WebM, and Server Chromium MP4.
- **Performance Budget:** `<= 65` Canvas path commands per draw call, `< 0.35 ms` CPU draw time per frame at `1920×1080`, zero external network fetches, zero per-frame offscreen canvas allocations.

---

## 3. Master Multi-Domain 2D Asset Catalog (42 `PROPOSED / UNREGISTERED` Assets)

Every proposed asset below has been verified against all 52 existing 2D IDs and all 15 existing 3D IDs to guarantee **zero duplicates**.

### Domain 1 — People, Community & Daily Roles (Complementing 8 existing `person-*` presets)
*Existing 2D:* `person-presenter`, `person-worker`, `person-student`, `person-doctor`, `person-farmer`, `person-journalist`, `person-nurse`, `person-child`.

| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`person-pharmacist`** | `people` / `healthcare, pharmacy, retail` | Waist-up or full-figure clinician in collared white dispensary coat holding blister pack & verification label; crisp badge silhouette; 1:6.5 head-to-body ratio. | Subtle head nod + hand-lift verification check (`progress 0..1`). | `verifying`, `counseling`, `dispensing`; skin/hair palette tokens from style/seed. | Healthcare, Careflux (`story-02`, `story-04`, `story-05`) |
| **`person-elder`** | `people` / `family, history, community` | Dignified older adult figure (glasses, shawl/traditional wrapper or cardigan, optional walking cane); warm grounded posture. | Gentle breathing sway + subtle gesture emphasis. | `seated-storyteller`, `standing-community`, `patient`. | Historical documentary, Human interest, Community |
| **`person-chef`** | `people` / `food, kitchen, hospitality` | Apron + neckerchief silhouette holding wooden spoon/pan; expressive upper-body action arc. | Stirring wrist orbit + rising aroma curl sync. | `cooking`, `plating`, `tasting`. | Culinary, Lifestyle, Circular economy (`story-20`) |

### Domain 2 — Healthcare, Pharmacy & Human Anatomy (Directly supporting Careflux & Medical Explainers)
*Existing 2D:* `medical-capsule`, `microscope`, `science-dna`. *Existing 3D:* `medical-molecule`.

| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`health-blister-pack`** | `science` / `pharmacy, medicine, price` | Rounded rectangular metallic foil pack with 2×4 translucent pill domes and printed batch strip (`3:2` aspect). | Highlight glint sweep across foil; individual pill pop emphasis. | `intact`, `price-tagged`, `verified-batch`. | Healthcare (`story-01`, `story-03`) |
| **`health-pharmacy-shelf`** | `science` / `pharmacy, inventory, operations` | 3-tier illuminated dispensary rack with color-coded medicine boxes, expiry index tabs, and counter ledge (`4:3`). | Scanning highlight band across stock rows. | `fully-stocked`, `low-stock-alert`, `audit-check`. | Operations (`story-03`, `story-04`) |
| **`health-kidney-nephron`** | `science` / `anatomy, biology, medical` | Clean scientific cross-section of renal cortex, medulla pyramids, renal artery (crimson), vein (cobalt), and ureter outflow; zero cartoon gore. | Pulsatile arterial flow dots + filtrate droplet cascade. | `macro-kidney`, `nephron-zoom`, `filtration-active`. | Science/Medicine (Kidney Bio-Filter explainer) |
| **`health-brain-synapse`** | `science` / `neuroscience, memory, face` | Translucent lateral brain profile with highlighted fusiform face-recognition pathway & luminous synaptic nodes. | Traveling neural impulse pulses along curved axons. | `encoding`, `recall-match`, `resting`. | Brain science (`story-14-how-brain-remembers-a-face`) |
| **`health-vitals-monitor`** | `science` / `clinic, diagnostics, heart` | Beveled bedside clinical monitor with clean single-lead ECG waveform and clear status LEDs (never invents fake numbers unless bound to `dataProvenance`). | Real-time deterministic ECG P-QRS-T sweep. | `steady-sinus`, `alert-amber`, `calm-blue`. | Medical documentary, Clinical explainer |

### Domain 3 — Everyday Products, Retail & Consumer Objects (Complementing 3D phone & headphones)
*Existing 2D:* `everyday-book`, `everyday-lamp`, `everyday-mug`, `everyday-clock`, `business-storefront`, `business-shopping-bag`, `business-chart`. *Existing 3D:* `product-phone`, `product-headphones-over-ear`, `product-box`, `camera-lens`.

| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`retail-barcode-scanner`** | `business` / `retail, checkout, laser` | Ergonomic angled handheld optical scanner emitting a crisp horizontal ruby scan line onto a vertical barcode label. | Sweeping scan beam + confirmation green LED pulse. | `scanning`, `matched`, `error-beep`. | Retail tech (`story-18-what-happens-barcode-scanned`) |
| **`tech-qr-matrix`** | `technology` / `qr, digital, security` | High-contrast 7×7 modular finder-pattern matrix with 3 iconic corner positioning squares and quiet-zone margin. | Module-by-module decoding highlight + alignment crosshair. | `raw-matrix`, `decoded-url`, `tampered-warning`. | Digital literacy (`story-13-what-is-inside-a-qr-code`) |
| **`retail-price-tag-pair`** | `business` / `consumer, price, comparison` | Two suspended die-cut price tags connected by a subtle comparison bar showing clear silhouette contrast without cluttered copy. | Pendulum micro-sway (`±3°`) + focus scale lift on active tag. | `equal`, `disparity-high`, `transparent-verified`. | Consumer finance (`story-01`) |
| **`product-smartwatch`** | `technology` / `wearable, fitness, everyday` | Rounded squircle anodized case with soft fluoroelastomer strap and clean activity ring face (`3:4`). | Ring progress sweep + wrist-raise specular glint. | `fitness-rings`, `notification-ping`, `sleep-mode`. | Product launch, Wellness, Lifestyle |

### Domain 4 — Kitchen, Cooking & Food Systems (Complementing `food-apple`, `food-bowl`, `food-bread`, `food-coffee`)
*Existing 2D:* `food-apple`, `food-bowl`, `food-bread`, `food-coffee`.

| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`food-cooking-pot`** | `food` / `kitchen, meal, home` | Heavy enameled cast-iron Dutch oven / simmering pot with dual handles, slightly ajar lid, and layered translucent steam ribbons. | Rhythmic lid micro-rattle + upward curling steam paths. | `simmering`, `open-serve`, `ingredients-added`. | Culinary, Everyday life, Cultural food |
| **`food-produce-basket`** | `food` / `market, harvest, nutrition` | Woven market basket overflowing with recognizable leaf greens, tomatoes, root tubers, and citrus halves (`4:3`). | Subtle freshness glint + gentle bob on carry. | `fresh-harvest`, `market-display`, `organic-compost`. | Food systems, Agriculture, Circular economy (`story-20`) |
| **`food-compost-digester`** | `food` / `energy, sustainability, circular` | Sealed cylindrical anaerobic bio-digester tank with organic feedstock chute on left and clean biogas pipeline on right. | Organic breakdown bubbles + rising golden gas arrow flow. | `intake`, `fermenting`, `biogas-output`. | Circular economy (`story-20-yesterdays-food-tomorrows-energy`) |

### Domain 5 — Home, Furniture & Personal Routines
| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`home-wall-socket`** | `everyday` / `electricity, home, energy` | Clean architectural wall outlet faceplate with plugged-in molded cord and subtle glowing current indicator. | Traveling power-flow pulse along cord into home appliance. | `powered`, `unplugged`, `surge-protected`. | Infrastructure (`story-12-how-electricity-reaches-socket`) |
| **`home-study-desk`** | `everyday` / `education, work, interior` | Mid-century wooden desk silhouette with open laptop, stacked notebooks, and warm task lamp (`16:9` horizontal anchor). | Soft screen glow pulse + turning page accent. | `daytime-study`, `late-night-focus`, `tidy-creator`. | Education, Lifestyle, Creator workflow |
| **`home-sofa-reading`** | `everyday` / `living-room, family, calm` | Warm upholstered two-seat sofa with throw cushion and side floor lamp silhouette. | Gentle warm lamp halo breathing. | `warm-evening`, `bright-morning`. | Human interest, Family, Lifestyle |

### Domain 6 — Education, Classrooms & Civic Knowledge (Supporting Quizare & Explainers)
| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`edu-chalkboard-diagram`** | `education` / `classroom, teaching, math` | Timber-framed slate chalkboard with subtle chalk-dust tray and clean geometric chalk strokes. | Chalk stroke progressive reveal (`stroke-dashoffset` style). | `geometry`, `science-notes`, `blank-canvas`. | Educational explainer, Quizare (`story-06`, `story-08`) |
| **`edu-quiz-timer-ring`** | `education` / `quiz, fairplay, countdown` | Crisp circular broadcast countdown dial with segmented arc and decisive tick notches (bound to real scene clock). | Smooth clockwise sweep + final 3-second amber pulse. | `calm-open`, `final-countdown`, `locked-answer`. | Quizare (`story-07-question-clock-decision`) |
| **`edu-question-card-stack`** | `education` / `review, curation, bank` | Layered index cards with clean verification checkmarks fanning cleanly from a curated bank box. | Top card lift-and-slot filing animation. | `drafting`, `peer-reviewed`, `bank-approved`. | Quizare (`story-06`, `story-08`) |

### Domain 7 — Transport, Aviation & Traffic Science (Complementing `jet-727`, `vehicle-car`, `vehicle-train`, `vehicle-bike`, `cargo-ship`)
| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`aero-wing-airfoil`** | `transport` / `aviation, physics, lift` | Cross-section cambered aircraft wing airfoil with upper fast-flow cyan streamlines and lower high-pressure amber streamlines + lift vector. | Continuous laminar streamline particles curving over wing camber. | `cruise-lift`, `high-angle-attack`, `flaps-extended`. | Aerospace (`story-15-why-airplane-doesnt-fall`) |
| **`traffic-car-convoy`** | `transport` / `traffic, city, wave` | Top-down or 3/4 ribbon of 6 stylized cars showing red brake-light compression wave propagating backward without any crash. | Deterministic phantom-jam accordion wave traveling rearwards. | `free-flow`, `brake-ripple`, `phantom-jam`. | Traffic science (`story-11-traffic-without-accident`) |
| **`transport-bus-transit`** | `transport` / `commute, city, public` | Modern low-floor city transit bus in crisp side/3/4 elevation with illuminated route header and tinted passenger windows. | Rotating wheel hubs + subtle road-line parallax. | `day-commute`, `electric-green`, `night-lit`. | Urban documentary, Everyday life |

### Domain 8 — Energy, Infrastructure & Urban Hydrology (Supporting Stories 12, 16, 19)
*Existing 2D:* `architecture-factory`. *Existing 3D:* `industrial-turbine`.

| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`energy-solar-array`** | `energy` / `solar, clean-energy, grid` | Tilted photovoltaic panel row with fine metallic busbars, sun-angle light rays, and inverter box (`16:10`). | Warm light shimmer sliding across solar cells + DC energy pulse. | `peak-noon`, `dusk-handoff`, `rooftop-cluster`. | Clean energy (`story-19-can-sunshine-power-city-after-dark`) |
| **`energy-grid-battery`** | `energy` / `storage, battery, night-power` | Utility-scale modular lithium-iron-phosphate battery containers with clean charge-level illumination bars. | Smooth charge fill during day / steady discharge pulse at night. | `charging`, `discharging-night`, `grid-balanced`. | Clean energy (`story-19`) |
| **`energy-power-pylon`** | `energy` / `electricity, grid, transmission` | High-voltage steel lattice transmission tower with ceramic insulator strings and catenary power cables. | Subtle luminous current beads gliding along high-voltage lines. | `daylight`, `dusk-silhouette`, `substation-link`. | Infrastructure (`story-12-how-electricity-reaches-socket`) |
| **`urban-storm-drain`** | `infrastructure` / `water, rain, city` | Architectural street-curb cutaway showing iron storm grate, catch basin, underground concrete culvert, and clean water outflow. | Animated rainfall entering grate and flowing through subsurface pipe. | `light-rain`, `heavy-runoff`, `retention-basin`. | Water & cities (`story-16-where-does-rain-go`) |

### Domain 9 — Digital Networks, Cybersecurity & Communications (Supporting Stories 9, 10, 17)
*Existing 2D:* `wafer-chip`, `radio-tower`, `satellite-orbit`, `neural-network`, `technology-server`. *Existing 3D:* `silicon-wafer`, `data-towers`, `orbital-satellite`.

| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`cyber-phishing-hook`** | `technology` / `security, scam, message` | Stylized chat bubble disguised as an official alert with a subtle translucent metallic lure/hook emerging behind a fake login link. | Gentle ominous bob + red domain-mismatch highlight reveal. | `disguised-lure`, `exposed-fake`, `blocked-shield`. | Cybersecurity (`story-17-fake-message-steals-password`) |
| **`cyber-encryption-shield`** | `technology` / `privacy, lock, packet` | Faceted translucent security padlock wrapping a glowing data packet envelope in clean geometric armor. | Shackle click-lock + protective pulse ring. | `locked-safe`, `verifying`, `breach-alert`. | Cybersecurity (`story-09`, `story-17`) |
| **`net-packet-envelope`** | `technology` / `internet, messaging, routing` | Crisp geometric data packet with header band, payload blocks, and directional fiber-optic light trail. | Rapid smooth travel along routing splines + hop flash. | `sending`, `in-transit`, `delivered-check`. | Tech explainer (`story-09-what-happens-when-you-press-send`) |
| **`gps-triangulation-arc`** | `technology` / `gps, location, signal` | Three converging translucent timing arcs intersecting cleanly over a ground phone beacon pin. | Expanding time-of-flight concentric ripples locking onto center point. | `acquiring`, `3-sat-lock`, `precision-pin`. | GPS science (`story-10-how-phone-knows-where-you-are`) |

### Domain 10 — Wildlife, Ecology & Natural Ecosystems (Expanding beyond 6 existing animals)
*Existing 2D:* `animal-bird`, `animal-elephant`, `animal-fish`, `animal-dog`, `animal-lion`, `animal-butterfly`, `nature-tree`, `nature-mountain`, `nature-wave`, `nature-sun`, `nature-flower`.

| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`animal-sea-turtle`** | `animals` / `ocean, marine, wildlife` | Graceful overhead/3/4 marine turtle with patterned hexagonal carapace and sweeping hydrofoil flippers. | Slow fluid flipper glide cycle (`2.8s` period) + bubble trail. | `gliding`, `ascending`, `reef-hover`. | Wildlife, Ocean ecology, Children's educational |
| **`animal-honeybee`** | `animals` / `pollinator, nature, agriculture` | Distinct banded thorax/abdomen, translucent veined wings, and pollen-dusted hind legs; clean vector precision. | High-frequency translucent wing blur + figure-eight hover path. | `pollinating`, `in-flight`, `hive-return`. | Ecology, Food systems, Children's science |
| **`nature-coral-reef`** | `nature` / `ocean, ecosystem, climate` | Layered branching staghorn & brain-coral cluster with gentle sea fans on sandy seabed contour. | Slow underwater current sway + subtle caustic light flecks. | `vibrant-healthy`, `bleached-warning`, `recovering`. | Environmental documentary, Wildlife |
| **`nature-seedling-sprout`** | `nature` / `growth, farming, climate` | Dark soil cross-section with branching root filaments below and twin sunlit emerald leaves unfurling above. | Organic upward stem unfurl (`progress 0..1`). | `germinating`, `young-sprout`, `rooted-sapling`. | Agriculture, Growth, Sustainability |

### Domain 11 — Agriculture, Rural Life & Community Enterprise
| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`agri-tractor-field`** | `agriculture` / `farming, rural, food` | Iconic large-rear-wheel farm tractor in clean 3/4 profile with subtle furrow lines beneath tires. | Rotating lug wheels + light exhaust puff. | `plowing`, `harvest-haul`, `parked-dawn`. | Agriculture, Economic documentary |
| **`community-market-stall`** | `community` / `commerce, africa, retail` | Striped fabric awning over timber counter displaying woven baskets, produce crates, and warm hanging lantern. | Gentle awning breeze ripple + lantern warmth flicker. | `morning-bustle`, `golden-hour`, `closed-dusk`. | Human interest, Cultural/African stories, Local commerce |

### Domain 12 — Historical, Cultural & Civic Artifacts (Replacing Generic Conspiracy Tropes)
*Existing 2D:* `parliament-dome`, `gavel-scales`, `archive-photo`, `newspaper-clip`, `document-dossier`.

| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`history-vintage-radio`** | `history` / `broadcast, 1960s, news` | Mid-century wooden tabletop transistor/tube radio with woven speaker grille and warm amber illuminated tuning dial. | Dial needle subtle tune + gentle concentric acoustic waves. | `broadcasting`, `static-search`, `quiet`. | Historical documentary (e.g., Biafran War radio broadcasts) |
| **`history-relief-crate`** | `history` / `humanitarian, aid, logistics` | Stenciled timber humanitarian aid crate with reinforced corner straps and clean cross-aid stencil (no copyrighted red-cross trademark misuse; use neutral humanitarian emblem). | Gentle lift/settle or parachute-drop landing dust puff. | `airdrop`, `stacked-depot`, `opened-distribution`. | Historical documentary, Humanitarian stories |
| **`culture-talking-drum`** | `culture` / `music, heritage, west-africa` | Hourglass tension drum with laced leather cords and curved striker mallet; respectful, accurate silhouette. | Subtle acoustic ripple rings radiating from drumhead. | `ceremonial`, `story-accent`. | Cultural storytelling, Historical heritage |

### Domain 13 — Sports, Movement & Wellness
| Proposed ID (`PROPOSED / UNREGISTERED`) | Category / Tags | Visual Silhouette & Proportions | Interactive / Secondary Motion | States & Variants | Best Genres / Curated Stories |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`sport-runner-stride`** | `sports` / `fitness, athletics, energy` | Dynamic mid-stride sprinter/distance runner silhouette with clean forward lean and kinetic ground-impulse arcs. | Smooth 2-beat stride cadence + motion speed lines. | `sprint`, `marathon-pace`, `finish-tape`. | Sports, Health/Wellness, Motivational |
| **`sport-football-pitch`** | `sports` / `soccer, stadium, teamwork` | Clean 2.5D angled tactical half-pitch with crisp chalk markings, goal net silhouette, and tactical pass arc. | Animated curved pass trajectory + ball spin. | `tactical-chalk`, `night-floodlit`, `clean-editorial`. | Sports analysis, Youth & community stories |

---

## 4. Inline SVG Concept Wireframes (Key Silhouette Standards)

These wireframes illustrate exact silhouette clarity, layered shading hierarchy, and floor grounding standards for engineering implementation in `motionAssets.ts`:

### Concept A — `health-blister-pack` (Healthcare / Careflux)
```svg
<svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Medicine blister pack concept">
  <rect x="16" y="16" width="148" height="88" rx="14" fill="#E2E8F0" stroke="#334155" stroke-width="3"/>
  <rect x="24" y="24" width="132" height="72" rx="8" fill="#F8FAFC"/>
  <g fill="#0EA5E9" stroke="#0369A1" stroke-width="2">
    <rect x="36" y="34" width="22" height="14" rx="7"/>
    <rect x="78" y="34" width="22" height="14" rx="7"/>
    <rect x="120" y="34" width="22" height="14" rx="7"/>
    <rect x="36" y="68" width="22" height="14" rx="7"/>
    <rect x="78" y="68" width="22" height="14" rx="7"/>
    <rect x="120" y="68" width="22" height="14" rx="7"/>
  </g>
  <line x1="30" y1="58" x2="150" y2="58" stroke="#CBD5E1" stroke-width="2" stroke-dasharray="4 4"/>
</svg>
```

### Concept B — `aero-wing-airfoil` (Aerospace / Science)
```svg
<svg viewBox="0 0 220 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Aircraft wing airfoil lift concept">
  <path d="M24 68 C55 24, 145 28, 198 62 C152 72, 68 82, 24 68 Z" fill="#CBD5E1" stroke="#1E293B" stroke-width="3"/>
  <path d="M12 48 C65 10, 145 14, 208 46" fill="none" stroke="#38BDF8" stroke-width="3" stroke-linecap="round"/>
  <path d="M12 84 C75 94, 145 88, 208 78" fill="none" stroke="#F59E0B" stroke-width="3" stroke-linecap="round"/>
  <line x1="104" y1="48" x2="104" y2="14" stroke="#10B981" stroke-width="4" stroke-linecap="round"/>
  <polygon points="104,8 96,20 112,20" fill="#10B981"/>
</svg>
```

### Concept C — `history-vintage-radio` (Historical Documentary)
```svg
<svg viewBox="0 0 180 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Mid-century vintage radio concept">
  <ellipse cx="90" cy="108" rx="68" ry="6" fill="rgba(15,23,42,0.18)"/>
  <rect x="24" y="28" width="132" height="76" rx="10" fill="#78350F" stroke="#451A03" stroke-width="3"/>
  <rect x="36" y="40" width="66" height="52" rx="4" fill="#D97706"/>
  <rect x="110" y="40" width="34" height="24" rx="3" fill="#FEF3C7" stroke="#92400E" stroke-width="2"/>
  <line x1="126" y1="42" x2="126" y2="62" stroke="#DC2626" stroke-width="2"/>
  <circle cx="118" cy="80" r="7" fill="#451A03"/>
  <circle cx="138" cy="80" r="7" fill="#451A03"/>
</svg>
```

---

## 5. Responsive 16:9 & 9:16 Framing & QA Rules for All 2D Assets

1. **Aspect-Safe Bounding Box:** Assets must declare intrinsic aspect ratio (`1:1`, `4:3`, `16:10`, or `3:4`) and never distort non-uniformly across `16:9` and `9:16`.
2. **Minimum Legible Scale:** In `1080×1920` (9:16), hero 2D illustrations must occupy `34%–62%` of canvas width; supporting props `14%–26%`.
3. **No Embedded Unreadable Micro-Text:** Procedural 2D illustrations must never paint text smaller than `14 px` equivalent at `1080p`; use clean symbolic bars/ticks instead of illegible fake paragraphs.
4. **Cross-Renderer Determinism:** All procedural motion must derive purely from `(timeMs, durationMs, identitySeed)`—zero `Math.random()` inside draw loops—guaranteeing SSIM parity across Preview, WebM, and Server Chromium MP4.
