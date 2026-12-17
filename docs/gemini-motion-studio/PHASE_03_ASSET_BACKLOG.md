# Phase 3 — Prioritized Engineering Handoff Backlog (2D Asset Expansion)

**Target Codebase Files:** `src/lib/motion/assetRegistry.ts`, `src/lib/motion/motionAssets.ts`, `src/lib/motion/motionCanvasEngine.ts`, `src/lib/motion/motionAiTypes.ts`, `server/motionAiDirector.ts`  
**Overlap Check:** Strictly scoped to Phase 3 procedural 2D assets and AI registry sync. Zero overlap with Engineering Phases 4 (character rigs), 5 (Three.js 3D), or 6 (GLB/GLTF).

---

## Priority 0 — Immediate Unlock of 30 Already-Implemented Phase 3 Assets (Day 1)

### Hand-Off Item `P3-001`: Sync `server/motionAiDirector.ts` Allowlists Dynamically from `assetRegistry.ts`
- **Problem:** 30 of the 52 existing procedural 2D illustrations (`person-presenter` through `everyday-clock`) are registered as `aiSelectable: true` in `assetRegistry.ts`, yet silently dropped by `VALID_ILLUSTRATIONS` (22 hardcoded IDs) in `server/motionAiDirector.ts:128-133`.
- **Existing Capability:** `MOTION_2D_ASSET_REGISTRY` already serves as canonical metadata source in `src/lib/motion/assetRegistry.ts`.
- **Exact Limitation:** Duplicate hardcoded `Set` in `server/motionAiDirector.ts` drifted out of sync and also omits newly added/promoted 3D primitives in `VALID_3D_VISUALS`.
- **Proposed Improvement:** Export helper `getAiSelectableIllustrationIds()` and `getAiSelectableThreePrimitiveIds()` from `src/lib/motion/assetRegistry.ts`; consume them in `server/motionAiDirector.ts` for both Gemini prompt injection (grouped by category) and output normalization.
- **Relevant Files:** `src/lib/motion/assetRegistry.ts`, `server/motionAiDirector.ts`, `server/motionFidelity.test.ts`.
- **Implementation Approach:** Import directly (shared TS module), preserve `'globe-3d' -> 'globe'` backward-compatible alias at normalization boundary, add unit test verifying zero allowlist drift.
- **Dependencies:** None.
- **Backward Compatibility:** 100% additive; all 22 legacy IDs remain valid.
- **Performance Implications:** Negligible (static `Set` built once at module load).
- **Security / Licensing:** Pure first-party TypeScript code; no external assets.
- **Regression Tests Required:** Add test in `server/motionFidelity.test.ts` validating that every `aiSelectable: true` entry in `MOTION_2D_ASSET_REGISTRY` survives `normalizeStoryboard`.
- **Visual Acceptance Criteria:** Running Careflux `story-01` and Circular Economy `story-20` prompts produces scenes using `person-doctor`, `food-bowl`, `business-storefront`, etc., rather than falling back to `document-dossier`.
- **Priority:** **P0** | **Estimated Complexity:** **Small (S)**.

### Hand-Off Item `P3-002`: Backward-Compatible `animals` Category Tagging
- **Problem:** `assetRegistry.ts` maps all 6 existing `animal-*` presets to `category: 'nature'`, leaving `'animals'` empty (`0` entries).
- **Proposed Improvement:** Add optional `secondaryCategories?: MotionAssetCategory[]` (or resolver category alias) on `MotionAssetRegistryEntry`, tagging all 6 `animal-*` presets with `secondaryCategories: ['animals']` without breaking existing `category === 'nature'` tests.
- **Relevant Files:** `src/lib/motion/assetRegistry.ts`, `src/lib/motion/assetResolver.ts`, `src/lib/motion/assetResolver.test.ts`.
- **Priority:** **P1** | **Estimated Complexity:** **Small (S)**.

---

## Tier 1 — High-Impact 7-Day Milestone Batch (16 Proposed 2D Assets — Unlocks All 20 Curated Stories + Biafran Benchmark)

All IDs below are **`PROPOSED / UNREGISTERED`** until engineering implements their procedural Canvas draw routines and registers them in `MOTION_2D_ASSET_REGISTRY`.

| Backlog ID | Asset ID (`PROPOSED / UNREGISTERED`) | Unblocks Curated Stories / Genres | Priority | Complexity |
| :--- | :--- | :--- | :---: | :---: |
| `P3-101` | `person-pharmacist` | Careflux `story-02`, `story-04`, `story-05` | P1 | S |
| `P3-102` | `health-blister-pack` | Careflux `story-01`, `story-03` | P1 | S |
| `P3-103` | `health-pharmacy-shelf` | Careflux `story-03`, `story-04` | P1 | M |
| `P3-104` | `health-kidney-nephron` | Medical explainer (Kidney Bio-Filter benchmark) | P1 | M |
| `P3-105` | `health-brain-synapse` | Brain science (`story-14`) | P1 | M |
| `P3-106` | `retail-barcode-scanner` | Retail tech (`story-18`) | P1 | S |
| `P3-107` | `tech-qr-matrix` | Digital literacy (`story-13`) | P1 | S |
| `P3-108` | `edu-quiz-timer-ring` | Quizare (`story-07`) | P1 | S |
| `P3-109` | `aero-wing-airfoil` | Aerospace (`story-15`) | P1 | M |
| `P3-110` | `traffic-car-convoy` | Traffic science (`story-11`) | P1 | M |
| `P3-111` | `energy-solar-array` | Clean energy (`story-19`) | P1 | S |
| `P3-112` | `energy-grid-battery` | Clean energy (`story-19`) | P1 | S |
| `P3-113` | `energy-power-pylon` | Infrastructure (`story-12`) | P1 | S |
| `P3-114` | `urban-storm-drain` | Water & cities (`story-16`) | P1 | M |
| `P3-115` | `cyber-phishing-hook` | Cybersecurity (`story-17`) | P1 | S |
| `P3-116` | `history-vintage-radio` | Historical documentary (Biafran War benchmark) | P1 | S |

### Shared Engineering Handoff Contract for Tier 1 (`P3-101`–`P3-116`)
- **Relevant Files:** `src/lib/motion/motionTypes.ts` (`MotionIllustrationPreset`), `src/lib/motion/motionAiTypes.ts` (`MotionIllustrationPresetEnum`), `src/lib/motion/assetRegistry.ts`, `src/lib/motion/motionAssets.ts`, `src/lib/motion/motionVisualAssetExpansion.test.ts`.
- **Implementation Approach:** Add procedural draw functions using style-adaptive color tokens, deterministic `(timeMs, durationMs)` sub-motion, and normalized `baselineY` floor anchor.
- **Dependencies:** `P3-001` (dynamic AI Director sync so newly registered IDs immediately flow to Gemini).
- **Backward Compatibility:** Strictly additive union extension; zero mutation of existing 52 draw functions.
- **Performance Budget:** `< 0.35 ms` draw time per asset at 1080p; zero `Math.random()` calls; zero external network assets.
- **Security / Licensing:** 100% original procedural Canvas geometry (first-party IP, zero third-party license risk; neutral humanitarian emblems only).
- **Regression Tests Required:** Add deterministic snapshot/non-blank pixel rendering assertion per new preset in `motionVisualAssetExpansion.test.ts` + registry completeness test.
- **Visual Acceptance Criteria:** Render contact sheet PNG at `16:9` (1280×720) and `9:16` (1080×1920) against both light (`minimal-object-studio`) and dark (`cinematic-illustrated-realism`) backgrounds; human review confirms silhouette legibility, clean proportions, and zero clipped strokes.

---

## Tier 2 — Broad Multi-Genre Expansion Batch (16 Proposed 2D Assets — Days 4–6 or Immediate Post-Sprint)

| Backlog ID | Asset ID (`PROPOSED / UNREGISTERED`) | Domain / Value Unlocked | Priority | Complexity |
| :--- | :--- | :--- | :---: | :---: |
| `P3-201` | `person-elder` | Historical, family & community stories | P2 | S |
| `P3-202` | `person-chef` | Culinary & food stories | P2 | S |
| `P3-203` | `health-vitals-monitor` | Clinical & hospital stories | P2 | S |
| `P3-204` | `retail-price-tag-pair` | Consumer pricing (`story-01`) | P2 | S |
| `P3-205` | `food-cooking-pot` | Kitchen & everyday cooking | P2 | S |
| `P3-206` | `food-produce-basket` | Market, nutrition & harvest | P2 | S |
| `P3-207` | `food-compost-digester` | Circular economy (`story-20`) | P2 | M |
| `P3-208` | `home-wall-socket` | Home electricity (`story-12`) | P2 | S |
| `P3-209` | `edu-chalkboard-diagram` | Classroom & Quizare (`story-06`, `story-08`) | P2 | S |
| `P3-210` | `edu-question-card-stack` | Quizare (`story-06`, `story-08`) | P2 | S |
| `P3-211` | `cyber-encryption-shield` | Cybersecurity (`story-09`, `story-17`) | P2 | S |
| `P3-212` | `net-packet-envelope` | Messaging networks (`story-09`) | P2 | S |
| `P3-213` | `gps-triangulation-arc` | GPS science (`story-10`) | P2 | S |
| `P3-214` | `history-relief-crate` | Humanitarian & historical stories | P2 | S |
| `P3-215` | `community-market-stall` | Everyday African/global street commerce | P2 | M |
| `P3-216` | `animal-sea-turtle` | Marine wildlife & conservation | P2 | M |

---

## Tier 3 — Extended Ecosystem & Lifestyle Polish (10 Proposed 2D Assets — Post-7-Day Backlog)

| Backlog ID | Asset ID (`PROPOSED / UNREGISTERED`) | Domain | Priority | Complexity |
| :--- | :--- | :--- | :---: | :---: |
| `P3-301` | `product-smartwatch` | Consumer tech / wellness | P3 | S |
| `P3-302` | `home-study-desk` | Education / creator life | P3 | M |
| `P3-303` | `home-sofa-reading` | Home & family | P3 | S |
| `P3-304` | `transport-bus-transit` | Urban mobility | P3 | M |
| `P3-305` | `animal-honeybee` | Ecology / agriculture | P3 | S |
| `P3-306` | `nature-coral-reef` | Ocean ecology / climate | P3 | M |
| `P3-307` | `nature-seedling-sprout` | Sustainability / growth | P3 | S |
| `P3-308` | `agri-tractor-field` | Rural agriculture | P3 | M |
| `P3-309` | `culture-talking-drum` | Heritage & music | P3 | S |
| `P3-310` | `sport-runner-stride` | Sports & fitness | P3 | S |
| `P3-311` | `sport-football-pitch` | Sports analysis | P3 | M |

---

## Verification Gate Before Promoting Any New 2D Asset to `aiSelectable: true`
1. Registered in `MOTION_2D_ASSET_REGISTRY` with accurate `category`, `tags`, `aspectRatio`, and `status: 'available'`.
2. Renders cleanly with zero errors across Browser Canvas Preview, WebM export, and Server Chromium MP4.
3. Passes light-background and dark-background visual contrast check (no invisible dark ink on dark scenes).
4. Zero `Math.random()` nondeterminism; deterministic frame parity confirmed.
