# Phase 3 — Prioritized Engineering Handoff Backlog (2D Asset Expansion)

**Target Codebase Files:** `src/lib/motion/assetRegistry.ts`, `src/lib/motion/motionCutoutLibrary.ts`, `src/lib/motion/motionCanvasEngine.ts`, `src/lib/motion/motionTypes.ts`, `src/lib/motion/motionAiTypes.ts`, `server/motionAiDirector.ts`  
**Phase Boundary Check:** Strictly scoped to Phase 3 procedural 2D assets and canonical taxonomy metadata. Zero overlap with Engineering Phases 4 (character rigs), 5 (Three.js 3D primitives), or 6 (curated GLB/GLTF pipeline).

---

## Completed Prerequisite — Verified Live on `main` (17 Dec 2026)

### `P3-001` (`COMPLETED IN SOURCE`): Dynamic AI Director Synchronization With Canonical Registries
- **Live Verification:** Confirmed implemented in `server/motionAiDirector.ts:129–145` (`VALID_ILLUSTRATIONS` and `VALID_3D_VISUALS` dynamically filtered from `MOTION_2D_ASSET_REGISTRY` and `MOTION_3D_ASSET_REGISTRY` where `aiSelectable && status === 'available'`), `server/motionAiDirector.ts:952` (dynamic prompt enum injection), and locked by regression test `AI director asset allowlists stay synchronized with the canonical registry` in `src/lib/motion/motionAiProduction.test.ts:52–75`.
- **Backward Compatibility Preserved (CRITICAL):** `VALID_3D_VISUALS` preserves `'globe-3d'` and `'none'` verbatim (`server/motionAiDirector.ts:143–144`), matching `MotionAiScenePlanSchema.use3DVisual` (`src/lib/motion/motionAiTypes.ts:258`) and `motionProductionCompiler.ts:420–425, 3506` (`wantsHeroGlobe` → `map-3d` layer). **Do NOT normalize `'globe-3d'` to `'globe'`.**
- **Impact:** All **52** existing procedural 2D presets (`jet-727` through `technology-server`) are now immediately available to Gemini storyboards.

---

## Priority 1 — Taxonomy Hygiene (Backward-Compatible)

### Handoff Item `P3-002`: Backward-Compatible `animals` Category Coverage Without Breaking Legacy `nature` Lookups
- **Problem Statement:** All 6 existing `animal-*` presets (`animal-bird`, `animal-elephant`, `animal-fish`, `animal-dog`, `animal-lion`, `animal-butterfly`) map to `category: 'nature'` in `ILLUSTRATION_CATEGORY_MAP` (`src/lib/motion/assetRegistry.ts:128–130, 147–149`), leaving canonical category `'animals'` with `0` entries.
- **Current Capability:** `MOTION_ASSET_TAXONOMY` (`src/lib/motion/assetRegistry.ts:77–97`) declares `'animals'` as a canonical category, and `MotionAssetDescriptor` (`assetRegistry.ts:57–71`) holds `category: MotionAssetCategory`, `tags`, and `genres`.
- **Exact Limitation:** Filtering the registry by `category === 'animals'` returns `[]` even though 6 wildlife presets already exist.
- **Proposed Improvement:** Add optional `secondaryCategories?: readonly MotionAssetCategory[]` on `MotionAssetDescriptor` (or register new Tier 2 wildlife assets directly under `category: 'animals'`) and tag the 6 existing `animal-*` presets with `secondaryCategories: ['animals']` so existing tests expecting `category === 'nature'` remain green while category-based discovery finds wildlife under `'animals'`.
- **Affected Files:** `src/lib/motion/assetRegistry.ts`, `src/lib/motion/assetResolver.ts`, `src/lib/motion/assetResolver.test.ts`.
- **Implementation Approach:** Strictly additive optional field on `MotionAssetDescriptor`; update `inspectMotionAssetRegistry` / category query helpers to match `category === target || secondaryCategories?.includes(target)`.
- **Dependencies:** None.
- **Backward Compatibility:** 100% additive; zero changes to existing `category` values on the 52 presets.
- **Performance Implications:** Negligible (static descriptor metadata).
- **Security / Licensing:** Pure first-party TypeScript metadata.
- **Regression Tests Required:** Unit test verifying `animal-lion` matches both `'nature'` (legacy primary) and `'animals'` (secondary) without triggering `unknown-category` in `inspectMotionAssetRegistry`.
- **Visual Acceptance Criteria:** Not applicable (metadata-only; no pixel change).
- **Priority:** **P1** | **Estimated Complexity:** **Small (S)**.

---

## Tier 1 — High-Impact Core Story Batch (16 `PROPOSED / UNREGISTERED` 2D Assets)

Twelve of these 16 assets already have standalone validated SVG source concept files in `docs/gemini-motion-studio/svg-concepts/` (`Lifecycle Status: Source created — engineering integration pending`). The remaining 4 have full design specs in `PHASE_03_2D_ASSET_DESIGN.md` (`Lifecycle Status: Concept created — engineering integration pending`).

| Backlog ID | Asset ID (`PROPOSED / UNREGISTERED`) | Canonical Category (`MOTION_ASSET_TAXONOMY`) | SVG Concept Source | Unblocks Curated Stories / Genres | Priority | Complexity |
| :--- | :--- | :--- | :--- | :--- | :---: | :---: |
| `P3-101` | `person-pharmacist` | `people` | Spec only (`PHASE_03_2D_ASSET_DESIGN.md`) | Careflux `story-02`, `story-04`, `story-05` | P1 | S |
| `P3-102` | `health-blister-pack` | `medicine` | `svg-concepts/health-blister-pack.svg` | Careflux `story-01`, `story-03` | P1 | S |
| `P3-103` | `health-pharmacy-shelf` | `medicine` | Spec only (`PHASE_03_2D_ASSET_DESIGN.md`) | Careflux `story-03`, `story-04` | P1 | M |
| `P3-104` | `health-kidney-nephron` | `medicine` | `svg-concepts/health-kidney-nephron.svg` | Medical explainer (Kidney Bio-Filter) | P1 | M |
| `P3-105` | `health-brain-synapse` | `science` | `svg-concepts/health-brain-synapse.svg` | Brain science (`story-14`) | P1 | M |
| `P3-106` | `retail-barcode-scanner` | `products` | `svg-concepts/retail-barcode-scanner.svg` | Retail tech (`story-18`) + populates 2D `products` | P1 | S |
| `P3-107` | `tech-qr-matrix` | `technology` | `svg-concepts/tech-qr-matrix.svg` | Digital literacy (`story-13`) | P1 | S |
| `P3-108` | `edu-quiz-timer-ring` | `civic` | `svg-concepts/edu-quiz-timer-ring.svg` | Quizare (`story-07`) | P1 | S |
| `P3-109` | `aero-wing-airfoil` | `science` | `svg-concepts/aero-wing-airfoil.svg` | Aerospace (`story-15`) | P1 | M |
| `P3-110` | `traffic-car-convoy` | `vehicles` | `svg-concepts/traffic-car-convoy.svg` | Traffic science (`story-11`) | P1 | M |
| `P3-111` | `energy-solar-array` | `technology` | `svg-concepts/energy-solar-array.svg` | Clean energy (`story-19`) | P1 | S |
| `P3-112` | `energy-grid-battery` | `technology` | Spec only (`PHASE_03_2D_ASSET_DESIGN.md`) | Clean energy (`story-19`) | P1 | S |
| `P3-113` | `energy-power-pylon` | `architecture` | Spec only (`PHASE_03_2D_ASSET_DESIGN.md`) | Infrastructure (`story-12`) | P1 | S |
| `P3-114` | `urban-storm-drain` | `architecture` | `svg-concepts/urban-storm-drain.svg` | Water & cities (`story-16`) | P1 | M |
| `P3-115` | `cyber-phishing-hook` | `communications` | `svg-concepts/cyber-phishing-hook.svg` | Cybersecurity (`story-17`) | P1 | S |
| `P3-116` | `history-vintage-radio` | `historical` | `svg-concepts/history-vintage-radio.svg` | Historical documentary (Biafran benchmark) | P1 | S |

### Complete Engineering Handoff Contract for Tier 1 (`P3-101`–`P3-116`)
- **Problem Statement:** Curated stories `01–08` and `11–19` plus the Biafran historical benchmark currently lack domain-authentic 2D focal subjects, forcing reuse of unrelated legacy icons (`document-dossier`, `wafer-chip`, `medical-capsule`).
- **Current Capability:** `src/lib/motion/motionCutoutLibrary.ts` draws 52 procedural Canvas 2D illustrations with `applyStickerOutline` and deterministic `options.timeMs`; `server/motionAiDirector.ts` dynamically ingests every `aiSelectable && status === 'available'` entry from `MOTION_2D_ASSET_REGISTRY`.
- **Exact Limitation:** None of `P3-101`–`P3-116` exist yet in `IllustrationPresetId`, `ILLUSTRATION_CATALOG`, `drawIllustrationPreset`, `MotionIllustrationPreset`, `MotionIllustrationPresetEnum`, or `assetRegistry.ts`.
- **Proposed Improvement:** Port the 12 SVG concept geometries (plus the 4 spec-defined silhouettes) into deterministic Canvas 2D draw cases inside `drawIllustrationPreset` (`src/lib/motion/motionCutoutLibrary.ts`), register their `MotionAssetDescriptor` entries with strictly canonical `MotionAssetCategory` values in `src/lib/motion/assetRegistry.ts`, and extend `MotionIllustrationPreset` (`motionTypes.ts`) and `MotionIllustrationPresetEnum` (`motionAiTypes.ts`).
- **Affected Files:** `src/lib/motion/motionCutoutLibrary.ts`, `src/lib/motion/assetRegistry.ts`, `src/lib/motion/motionTypes.ts`, `src/lib/motion/motionAiTypes.ts`, `src/lib/motion/motionAiProduction.test.ts` (allowlist sync test auto-verifies synchronization).
- **Implementation Approach:** Add one `case` per preset inside `drawIllustrationPreset` (`motionCutoutLibrary.ts`), using `options.accentColor`, `options.secondaryColor`, `options.cutoutBorder`, and deterministic `options.timeMs` animations; keep `baselineY = 0.88–0.92` for grounded objects.
- **Dependencies:** `P3-001` (already completed in live code).
- **Backward Compatibility:** 100% additive union extension; zero mutation of the 52 existing draw cases.
- **Performance Budget (Target Design Estimate — Unmeasured):** Target `<= 65` Canvas path commands and `< 0.35 ms` draw time per preset at `1920×1080`; zero `Math.random()`; zero external network fetches.
- **Security / Licensing:** 100% original first-party procedural Canvas geometry derived from our first-party SVG concept files (`docs/gemini-motion-studio/svg-concepts/`); zero third-party copyright or trademarked medical emblem misuse.
- **Regression Tests Required:**
  1. Existing `AI director asset allowlists stay synchronized with the canonical registry` test (`motionAiProduction.test.ts:52–75`) must remain green with the expanded count (`52 + N`).
  2. Non-blank deterministic pixel render test per new preset across `timeMs = 0` and `timeMs = 1200` confirming animation progression and zero thrown errors.
  3. `inspectMotionAssetRegistry()` must report zero `unknown-category` or `missing-renderer` diagnostics.
- **Visual Acceptance Criteria:** Render contact-sheet PNGs at `1280×720` (`16:9`) and `1080×1920` (`9:16`) over both `minimal-object-studio` (light) and `cinematic-illustrated-realism` (dark) backgrounds; human review confirms silhouette recognition at `120×120` thumbnail scale, readable proportions, non-clipped borders, and clean contrast.

---

## Tier 2 — Broad Multi-Genre Expansion Batch (16 `PROPOSED / UNREGISTERED` 2D Assets)

| Backlog ID | Asset ID (`PROPOSED / UNREGISTERED`) | Canonical Category | Domain / Value Unlocked | Priority | Complexity |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `P3-201` | `person-elder` | `people` | Historical, family & community stories | P2 | S |
| `P3-202` | `person-chef` | `people` | Culinary & food stories (`story-20`) | P2 | S |
| `P3-203` | `health-vitals-monitor` | `medicine` | Clinical & hospital stories | P2 | S |
| `P3-204` | `retail-price-tag-pair` | `business-finance` | Consumer pricing (`story-01`) | P2 | S |
| `P3-205` | `food-cooking-pot` | `everyday-objects` | Kitchen & everyday cooking | P2 | S |
| `P3-206` | `food-produce-basket` | `everyday-objects` | Market, nutrition & harvest (`story-20`) | P2 | S |
| `P3-207` | `food-compost-digester` | `everyday-objects` | Circular economy (`story-20`) | P2 | M |
| `P3-208` | `home-wall-socket` | `everyday-objects` | Home electricity (`story-12`) | P2 | S |
| `P3-209` | `edu-chalkboard-diagram` | `civic` | Classroom & Quizare (`story-06`, `story-08`) | P2 | S |
| `P3-210` | `edu-question-card-stack` | `civic` | Quizare (`story-06`, `story-08`) | P2 | S |
| `P3-211` | `cyber-encryption-shield` | `communications` | Cybersecurity (`story-09`, `story-17`) | P2 | S |
| `P3-212` | `net-packet-envelope` | `communications` | Messaging networks (`story-09`) | P2 | S |
| `P3-213` | `gps-triangulation-arc` | `communications` | GPS science (`story-10`) | P2 | S |
| `P3-214` | `history-relief-crate` | `historical` | Humanitarian & historical stories | P2 | S |
| `P3-215` | `community-market-stall` | `architecture` | Everyday African & global street commerce | P2 | M |
| `P3-216` | `animal-sea-turtle` | `animals` | Marine wildlife + populates canonical `animals` | P2 | M |

---

## Tier 3 — Extended Multi-Domain & Everyday Polish Batch (16 `PROPOSED / UNREGISTERED` 2D Assets)

| Backlog ID | Asset ID (`PROPOSED / UNREGISTERED`) | Canonical Category | Domain / Value Unlocked | Priority | Complexity |
| :--- | :--- | :--- | :--- | :---: | :---: |
| `P3-301` | `product-smartwatch` | `products` | Consumer tech / wellness | P3 | S |
| `P3-302` | `product-electric-kettle` | `products` | Home appliances / everyday energy | P3 | S |
| `P3-303` | `science-lab-flask-set` | `science` | Experimental chemistry / education | P3 | S |
| `P3-304` | `business-ledger-sheet` | `business-finance` | Corporate finance / audit explainers | P3 | S |
| `P3-305` | `business-parcel-pallet` | `business-finance` | Supply chain / warehouse stories | P3 | S |
| `P3-306` | `food-warm-mug` | `everyday-objects` | Daily routines / tabletop life | P3 | S |
| `P3-307` | `home-study-desk` | `everyday-objects` | Education / creator workspace | P3 | M |
| `P3-308` | `home-sofa-reading` | `everyday-objects` | Home & family interiors | P3 | S |
| `P3-309` | `home-wall-clock` | `everyday-objects` | Time-passage & routines | P3 | S |
| `P3-310` | `transport-bus-transit` | `vehicles` | Urban public mobility | P3 | M |
| `P3-311` | `vehicle-commuter-bike` | `vehicles` | Urban micromobility / sustainability | P3 | S |
| `P3-312` | `agri-tractor-field` | `vehicles` | Rural agriculture & food supply | P3 | M |
| `P3-313` | `animal-honeybee` | `animals` | Pollinator ecology / agriculture | P3 | S |
| `P3-314` | `nature-coral-reef` | `nature` | Ocean ecology / climate | P3 | M |
| `P3-315` | `nature-seedling-sprout` | `nature` | Sustainability & growth | P3 | S |
| `P3-316` | `weather-sun-radiance` | `weather` | Weather & solar energy (`story-19`) | P3 | S |
| `P3-317` | `culture-talking-drum` | `historical` | West African cultural heritage | P3 | S |
| `P3-318` | `sport-runner-stride` | `people` | Sports & fitness | P3 | S |
| `P3-319` | `sport-football-pitch` | `architecture` | Sports tactical analysis | P3 | M |
| `P3-320` | `editorial-media-clapper` | `editorial` | Creative media & production | P3 | S |
| `P3-321` | `geo-compass-rose` | `geography` | Cartography & travel (`geography` 2D) | P3 | S |
| `P3-322` | `abstract-cycle-loop` | `abstract` | Systems & circular-economy (`abstract` 2D) | P3 | S |

---

## Verification Gate Before Promoting Any New 2D Asset to `aiSelectable: true`
1. Registered in `MOTION_2D_ASSET_REGISTRY` (`src/lib/motion/assetRegistry.ts`) with one of the 19 canonical `MotionAssetCategory` values, descriptive `tags`, `genres`, and `status: 'available'`.
2. Synchronized in `MotionIllustrationPreset` (`motionTypes.ts`), `MotionIllustrationPresetEnum` (`motionAiTypes.ts`), and `ILLUSTRATION_CATALOG` / `drawIllustrationPreset` (`motionCutoutLibrary.ts`).
3. Passes `motionAiProduction.test.ts` allowlist sync assertion and `inspectMotionAssetRegistry` zero-diagnostic check.
4. Renders deterministically (zero `Math.random()`, zero external URLs) across Browser Canvas Preview, Browser WebM export, and Server Chromium MP4 export.
5. Passes human visual inspection on light (`minimal-object-studio`) and dark (`cinematic-illustrated-realism`) contact-sheet PNGs at both `16:9` and `9:16`.
