# Phase 0 — Creative & Visual Baseline Audit

**Repository:** `maxxmitchy/whatsapp-simulation` (working branch: `main`)  
**Controlling Roadmap:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`  
**Audit Date:** 17 December 2026  
**Scope:** Read-only audit of live `main` codebase, rendered benchmark audits, and alignment with concurrent engineering work on Phases 4, 5, and 6.  
**Write Boundary Confirmation:** Zero production code, test, schema, CI, or roadmap files were modified during this audit. All deliverables live exclusively under `docs/gemini-motion-studio/`.

---

## 1. Pre-Implementation Alignment Confirmation

Before producing specifications for Phases 0, 3, and 7–12, the current `main` codebase and controlling roadmap (`docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`) were inspected in full:

### 1.1 Existing Architecture Confirmed (Extended, Never Replaced)
Motion Studio operates a **hybrid multi-renderer production architecture**:
- **Procedural 2D / SVG / Canvas 2.5D Engine:** `src/lib/motion/motionCanvasEngine.ts` + `src/lib/motion/motionNativePrimitives.ts` + `src/lib/motion/motionAssets.ts` + `src/lib/motion/motionCutoutLibrary.ts`
- **Character Choreography & Identity System:** `src/lib/motion/motionCharacterProfiles.ts` + `src/lib/motion/motionCharacterChoreography.ts`
- **Native Three.js 3D Renderer & Deterministic Controls:** `src/lib/motion/motionThreeRenderer.ts`, `src/lib/motion/motionThreeBehaviors.ts`, `src/lib/motion/motionThreeTurntable.ts`, `src/lib/motion/motionThreeTextures.ts`, `src/lib/motion/motionThreeStarterCollection.ts`, `src/lib/motion/motionSceneComposition.ts`
- **Governed Curated / Imported GLB/GLTF Pipeline:** `src/lib/motion/motionGltfManifest.ts`, `src/lib/motion/motionGltfAssets.ts`, `src/components/motion/MotionGltfAssetInspector.tsx`
- **Unified Registry & Resolver:** `src/lib/motion/assetRegistry.ts`, `src/lib/motion/assetResolver.ts`
- **AI Visual Direction & Storyboard Compiler:** `server/motionAiDirector.ts`, `src/lib/motion/motionAiTypes.ts`, `src/lib/motion/motionProductionCompiler.ts`
- **Automated Visual QA & Golden Video Parity:** `src/lib/motion/motionVisualQa.ts`, `src/lib/motion/motionThreeVisualQa.ts`, `src/lib/motion/motionGoldenVideoFixtures.ts`
- **Three-Path Export Pipeline:** Browser Canvas preview, Browser WebM (`src/lib/motion/motionVideoExporter.ts`, recently migrated to Mediabunny WebCodecs muxing for VP9 cadence), and Server Chromium MP4 (`server/motionChromiumRenderer.ts`, `src/components/motion/MotionHeadlessRenderer.tsx`).

### 1.2 Deliverables Existing vs. Missing Before This Mission
| Roadmap Phase | Status on `main` (17 Dec 2026) | Existing Evidence | Remaining Creative/Design Gaps Addressed Here |
| :--- | :--- | :--- | :--- |
| **Phase 0** — Creative Baseline Audit | Partially documented via benchmark audits (`MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`, `MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md`) | Video audits & QA reports exist | Unified 14-area creative audit + prioritized defect register (`PHASE_00_BASELINE_AUDIT.md`, `OPEN_VISUAL_DEFECTS.md`) |
| **Phase 1–2** — Registry & Taxonomy | **Implemented** | `assetRegistry.ts`, `assetResolver.ts` | Keep canonical; no competing registry |
| **Phase 3** — 2D Asset Expansion | **Partially Implemented** (52 presets) | `MOTION_2D_ASSET_REGISTRY` (52 entries) | Balanced multi-genre 2D catalog & engineering backlog; critical `VALID_ILLUSTRATIONS` allowlist drift fix (`PHASE_03_*`) |
| **Phase 4** — Character Realism | **Engineering-Owned (OPEN)** | 4 styles, 5 profiles, 17 poses, 11 expressions, 6 wardrobes, 7 props; CI #50075751858 fixes | **Do not overlap engineering implementation.** Creative guidance consumes existing profiles/poses only. |
| **Phase 5** — Native 3D Primitives | **Engineering-Owned (ACTIVE)** | 15 primitives (incl. new `product-headphones-over-ear`), 11 lighting rigs, 4 scene compositions, 12-asset starter collection, deterministic turntable | **Do not overlap engineering implementation.** |
| **Phase 6** — Curated GLB/GLTF | **Engineering-Owned (INFRA HARDENED, 0 BINARIES)** | License/revision/fingerprint governance complete; 0 populated binaries | **Do not overlap engineering implementation.** Licensing/fallback acceptance rules referenced in Phase 12. |
| **Phase 7** — Environments & Worlds | **Baseline Only** (12 flat presets) | `MotionEnvironmentPreset` (12 values) | 24 full layered environment specs + set-dressing/grounding rules (`PHASE_07_*`) |
| **Phase 8** — Animation & Camera | **Partial** (8 3D behaviors, 8 camera actions, turntable) | `motionThreeBehaviors.ts`, `motionThreeTurntable.ts`, `MotionAiVisualBeatSchema` | Reusable motion philosophy + 36 concrete motion/camera recipes (`PHASE_08_*`) |
| **Phase 9** — Gemini Visual Director | **Baseline Implemented (Narrow Allowlists)** | `server/motionAiDirector.ts` (1621 lines), 8 archetypes | Whole-story direction architecture, backward-compatible schema proposal, 18 genre guides + 6 storyboards (`PHASE_09_*`) |
| **Phase 10** — Visual Diversity | **Missing** (basic warning-only `LOW_SCENE_VARIETY`) | `motionVisualQa.ts` checks only | 14-dimension visual fingerprint, soft-penalty scoring model, regression scenarios (`PHASE_10_*`) |
| **Phase 11** — Visual QA & Golden Stories | **Partial** (24 QA codes, 6 golden fixtures) | `motionVisualQa.ts`, `motionGoldenVideoFixtures.ts`, 20 curated stories in `motionStoryCatalog.ts` | 20-point creative QA protocol, 12-genre golden story suite, release acceptance scorecard (`PHASE_11_*`) |
| **Phase 12** — Release Readiness | **Missing** | Roadmap exit criteria only | Capability status matrix, release checklist, risk/rollback plan, 7-day plan (`PHASE_12_*`, `SEVEN_DAY_EXECUTION_PLAN.md`) |

### 1.3 Concurrent Engineering Boundary (Phases 4, 5, and 6)
The engineering agent is concurrently completing Phases 4, 5, and 6. To guarantee zero rework or conflict:
- All Phase 4 character rig improvements, DPR evidence, and portrait recovery fixes remain under engineering control.
- All Phase 5 native 3D mesh authoring, turntable controls, canvas texture helpers, and lighting rigs remain under engineering control (newly added `product-headphones-over-ear`, 11 lighting rigs, `motionSceneComposition.ts`, and `motionThreeStarterCollection.ts` are recognized as **Implemented**).
- All Phase 6 GLTF loader hardening and third-party CC0 binary ingestion remain under engineering control.

---

## 2. Exact Live Inventory Baseline (Verified from `main` Source)

| Capability Area | Verified Count | Exact Live Registry / Code Truth | Status |
| :--- | :---: | :--- | :--- |
| Procedural 2D illustrations | **52** | `MOTION_2D_ASSET_REGISTRY` in `src/lib/motion/assetRegistry.ts` (`all aiSelectable: true`) | **Implemented** — **CRITICAL DRIFT:** `server/motionAiDirector.ts` `VALID_ILLUSTRATIONS` still hardcodes only **22** presets! |
| Registered 3D primitives | **15** | `MOTION_3D_ASSET_REGISTRY` (14 original + newly implemented `product-headphones-over-ear`) | **Implemented** — only **7/15** `aiSelectable: true`; **12/15** have `browserWebglFallback: 'unavailable'` |
| Curated / imported GLB assets | **0 populated** | `motionGltfManifest.ts` governance hardened (pending/approved/rejected + SPDX + immutable revision) | **Infrastructure Implemented / 0 Binaries Populated** |
| Environment presets | **12** | `archival-desk`, `city-skyline`, `coastal-horizon`, `clinical-lab`, `chamber-hall`, `industrial-grid`, `mountain-valley`, `night-storm`, `studio-cyclorama`, `historical-town`, `microscopic-field`, `orbital-space` | **Implemented (Single-plane backdrop only)** |
| Scene composition presets | **4** | `studio-product`, `documentary-archive`, `scientific-clinical`, `cinematic-night` (`motionSceneComposition.ts`) | **Implemented** |
| 3D lighting rigs | **11** | 7 original + `soft-product`, `underwater-caustics`, `sunset-nature`, `industrial-hard` | **Implemented** |
| Curated 3D starter presets | **12** | `motionThreeStarterCollection.ts` | **Implemented** |
| Motion style profiles | **11** | `playful-2d-character`, `minimal-object-studio`, `archival-aerial-doc`, `cinematic-illustrated-realism`, `flat-storybook-geometric`, `technical-3d-cutaway`, `flat-vector-cross-section`, `anime-noir-typography`, `atmospheric-documentary`, `stylised-technical-process`, `paper-cutout-documentary` | **Implemented** (note legacy alias references in `motionStoryCatalog.ts`) |
| Scene archetypes | **8** | `hero-hook`, `character-explainer`, `cutaway-cross-section`, `comparison-split`, `process-flow`, `data-telemetry`, `map-corridor`, `cinematic-finale` | **Implemented** |
| Character system | **4 styles / 5 profiles / 17 poses / 11 expressions / 6 wardrobes / 7 props** | `motionCharacterProfiles.ts` + `motionCharacterChoreography.ts` | **Implemented (Visual acceptance OPEN)** |
| Transition types | **12** | `none`, `fade`, `wipe-left`, `slide-up`, `zoom-cut`, `page-turn`, `flash-flare`, `iris-wipe`, `whip-pan`, `grid-zoom`, `match-dissolve`, `crossfade` | **Implemented** |
| Particle styles | **13** | `rain`, `cash-bills`, `dust`, `data-nodes`, `parachutes`, `snow`, `dust-motes`, `bubbles`, `sparks`, `water-caustics`, `sonar-rings`, `smoke-plume`, `film-dust` | **Implemented** |
| Automated QA diagnostic codes | **24** | `src/lib/motion/motionVisualQa.ts` | **Implemented (Warning-only; non-blocking)** |
| Curated stories | **20** | `src/lib/motion/motionStoryCatalog.ts` (5 Careflux, 3 Quizare, 12 General) | **Implemented** |
| Golden parity fixtures | **6** | `src/lib/motion/motionGoldenVideoFixtures.ts` (3 pairs x 16:9 + 9:16; SSIM > 0.95 on CI #50153327609) | **Verified (Scoped to 3 choreography/turntable scenarios)** |

---

## 3. Fourteen-Area Deep Creative & Engineering Audit

### 3.1 Existing Visual Assets (2D & 3D)
- **Strengths:** The 52 procedural 2D presets already cover aviation/archival, basic people (`person-presenter`, `person-worker`, `person-student`, `person-doctor`, `person-farmer`, `person-journalist`, `person-nurse`, `person-child`), 6 animals, 3 vehicles, 3 architecture types, 5 nature items, 4 foods, 4 everyday items, 3 business items, and 2 science/tech items. The 3D registry now includes `product-headphones-over-ear` with a dedicated mesh and `approximation` fallback.
- **Critical Gaps:**
  1. **Silent AI Drop of 30 of 52 2D Assets:** `server/motionAiDirector.ts` lines 128–133 hardcode only the **original 22 documentary/archival presets** in `VALID_ILLUSTRATIONS`. Even though `assetRegistry.ts` and `MotionIllustrationPresetEnum` declare all 52 presets as `aiSelectable: true`, server-side normalization silently discards the 30 newer everyday, human, food, animal, business, and science presets! This directly forces AI-generated stories back onto the 22 documentary/conspiracy/archival icons (`briefcase`, `cash-stack`, `document-dossier`, `radar-beacon`, etc.).
  2. **Category Drift (`animals` = 0 direct entries):** All 6 animal presets (`animal-bird`, `animal-elephant`, `animal-fish`, `animal-dog`, `animal-lion`, `animal-butterfly`) are mapped to `category: 'nature'` while `'animals'` has zero entries. Engineering recommends backward-compatible category aliasing/dual-tagging rather than breaking existing IDs.
  3. **Severe Genre Under-Coverage in 2D:** Minimal or zero coverage for **human anatomy/clinical care**, **kitchen/cooking processes**, **school/classroom objects**, **rural farming & community tools**, **sports/fitness**, **cultural/historical non-Western artifacts**, **renewable energy & ecology systems**, and **consumer electronics/products**.
  4. **3D AI Availability Bottleneck:** Only 7 of 15 3D primitives are `aiSelectable: true`. `server/motionAiDirector.ts` `VALID_3D_VISUALS` still omits `product-headphones-over-ear` (currently `aiSelectable: false` pending visual acceptance), `terrain-map`, and `camera-lens`, and uses `'globe-3d'` instead of canonical `'globe'`.

### 3.2 Environment Presets
- All 12 existing presets render single-plane procedural backdrops (`MotionEnvironmentConfig` supports `horizonRatio`, `lightShafts`, `foregroundFraming`, `depthPlane`, `atmosphereDensity`, `timeOfDay`).
- **Limitation:** None provide structured **foreground occlusion frames, midground furniture/prop mount planes, character grounding baselines, or interior room geometry**. Characters and objects therefore float on atmospheric gradients rather than inhabiting believable rooms, streets, clinics, markets, farms, or natural habitats.
- **Missing World Categories:** No home living room, no kitchen/dining room, no classroom/lecture hall, no hospital ward/pharmacy counter, no bustling market street, no rural farm/village, no savanna/forest/rainforest/desert/ocean floor, no newsroom/podcast creator studio, no workshop/garage, no sports stadium/park, and no historical pre-colonial/mid-century civic plaza.

### 3.3 Character Capabilities
- **Current Baseline (Engineering Phase 4 OPEN):** 4 styles, 5 canonical profiles, 17 poses, 11 expressions, 6 wardrobes, 7 props. Recent fixes (CI #50075751858, commit `4d6944f2`) corrected magnifier grip alignment and paired parcel-handoff palm layering.
- **Observed Creative Limits:**
  - `three-person-collaboration` portrait at `2700ms` places the magnifier low beside the torso during recovery rather than returning smoothly to a natural carry/rest height.
  - Character diversity across age (child, elder), cultural dress beyond one generic `'traditional'` toggle, and seated/table-surface interaction remains limited.
  - Characters lack explicit **floor contact shadows** tied to environment `horizonRatio`, causing floating silhouettes on bright studio or outdoor environments.

### 3.4 Camera & Motion Capabilities
- **Current Baseline:** 8 beat camera actions (`push-in`, `pull-out`, `pan-left`, `pan-right`, `reframe-up`, `reframe-down`, `punch-in`, `settle`), 8 3D behaviors (`orbit`, `float`, `rotate`, `pulse`, `path-follow`, `entrance`, `exit`, `explode`), deterministic 3D turntable (`motionThreeTurntable.ts`), and 12 transitions.
- **Observed Creative Limits:**
  - Camera actions are generic per-beat labels without **focal-point lock, parallax depth multipliers, lens breathing, rack-focus softening, or match-cut anchor continuity** across consecutive scenes.
  - Most scenes default to gentle continuous zoom/pan drift rather than purposeful choreography tied to narration verbs (establishing wide → medium subject action → close-up detail → reaction/payoff).
  - Transitions often rely on `crossfade`/`fade` or arbitrary `wipe-left` instead of motivated cuts (`match-dissolve` on shared silhouettes, `whip-pan` across geographic distance, `zoom-cut` into a micro cutaway).

### 3.5 AI Visual Director (`server/motionAiDirector.ts`)
- **Current Baseline:** Generates structured JSON storyboards via Gemini with character sheets, beat lists, environment presets, illustrations, maps, and 3D primitives.
- **Observed Creative & Engineering Limits:**
  1. **Stale 22-Asset Illustration Allowlist** (P0/P1 defect documented in Section 3.1).
  2. **Scene-First Rather Than Story-First Direction:** Lacks an explicit whole-story creative treatment pass (genre tone, visual world bible, recurring hero motifs, arc pacing, shot-scale progression, entity continuity ledger) prior to per-scene planning.
  3. **No Visual Diversity Memory:** No session or cross-video visual fingerprint tracking; prompts on similar topics (e.g., geopolitics, health, tech) collapse into near-identical archetype sequences (`hero-hook → map-corridor → data-telemetry → cutaway-cross-section`).
  4. **Unconstrained Quantitative Graphics:** Can emit `data-telemetry` gauges, percentages, and depth-zone cutaways even when the prompt contains **zero numeric evidence** (directly observed in the Biafran War benchmark audit).
  5. **Legacy Style Alias Risk in Curated Catalog:** `motionStoryCatalog.ts` references `anime-cinematic-illustration`, `dark-noir-suspense`, and `archival-aerial-montage`, whereas canonical `motionStyles.ts` IDs are `anime-noir-typography` and `archival-aerial-doc`.

### 3.6 Storyboard & Compiler Architecture (`src/lib/motion/motionProductionCompiler.ts`)
- **Strengths:** Clean deterministic compilation from `MotionAiStoryboard` to `MotionProject` layers with safe-area math, timeline ribbons, cutaways, maps, characters, and 3D layers.
- **Observed Creative Limits:**
  - **Overlay Stacking Collisions:** Title banners, editorial callout cards, lower thirds, subtitles, stamps, and central hero focal layers can share the same vertical band in 9:16 portrait or 16:9 landscape without compiler-enforced mutual exclusion.
  - **Template Feel in Repeated Archetypes:** `data-telemetry`, `cutaway-cross-section`, and `comparison-split` reuse rigid layout geometry regardless of genre (e.g., historical tragedy rendered with the same neon telemetry panel geometry as a semiconductor explainer).

### 3.7 Visual QA & Scoring (`src/lib/motion/motionVisualQa.ts`, `motionThreeVisualQa.ts`)
- **Strengths:** 24 well-defined diagnostic codes covering stagnation, low variety, collisions, contrast, short text duration, unsupported quantitative graphics, human stories without people, character identity drift, and asset resolution failures.
- **Observed Limits:**
  - **Report-Only / Non-Blocking:** Severe defects like `UNSUPPORTED_QUANTITATIVE_GRAPHIC`, `TEXT_FOCAL_COLLISION`, `HUMAN_STORY_WITHOUT_PEOPLE`, and `REPETITIVE_VISUAL_GRAMMAR` emit warnings without triggering repair passes or blocking export readiness.
  - **Geometry-Only Collision Checks:** Uses conservative rotated bounding boxes without pixel/raster overlap verification or legibility inspection on rendered frames.
  - **No Creative Quality Rubric:** Automated checks cannot currently score genre fidelity, silhouette clarity, emotional resonance, lighting mood consistency, or visual storytelling accuracy.

### 3.8 Rendering & Export Pipeline Parity
- **Verified Strength:** All 6 fixtures in `motionGoldenVideoFixtures.ts` passed preview/WebM/MP4 SSIM > 0.95 (worst frame > 0.90) on CI #50153327609 (`9bd4dc3`).
- **Verified Gaps:**
  1. **Browser WebGL Fallback Coverage:** 12 of 15 3D primitives declare `browserWebglFallback: 'unavailable'`. When WebGL fails or loses context in browser preview/WebM, those scenes degrade abruptly instead of showing a deterministic 2D approximation.
  2. **WebGL Context-Loss Test Skipped:** `motionThreeRenderer` context-restoration test remains skipped in local Chromium runtime due to runtime limits.
  3. **Browser WebM Embedded-Video Audio:** Commit `2b58d613` appropriately enforces fail-closed behavior when unmuted embedded video clips cannot be captured in browser WebM, directing users to Server MP4.
  4. **VP9 Packet Cadence Regression (`The-Silent-Bio-Filter-How-Kidneys-Cleanse-Blood.webm`):** Documented in `MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md` — legacy `MediaRecorder` produced sparse VP9 keyframes/long frames; Mediabunny WebCodecs muxing was introduced to fix deterministic frame cadence, but real exported file `ffprobe` validation across all presets (16:9 1080p, 9:16 1080x1920, 30/60fps) must be verified before release sign-off.

### 3.9 Biafran War Reference Video Audit Synthesis
From `docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md` (artifact SHA-256 `aec6c10e...`, 1280×720, 1m40s, 30fps VP9, **0 audio streams**):
- **What Worked:** Consistent dark editorial palette, legible typography, clean map framing at `00:25–00:35` (Nigerian/Biafran corridor context), and stable 30fps export cadence.
- **What Failed (Root Causes of "Template / Generic Explainer" Feel):**
  1. **P0 — Missing Audio Stream:** Exported WebM had zero audio tracks; narration/SFX sync could not be verified.
  2. **P1 — Unexplained Quantitative Graphics (`00:55–01:05`, `01:15–01:25`):** A rising `31% → 94%` dial and an abstract `"Surface / Mid-Zone / Deep Zone / Peak"` cutaway appeared with no historical dataset or explanation, severely damaging documentary credibility.
  3. **P1 — Human Tragedy Without People:** A profoundly human historical conflict was told mostly with abstract radar pings, dossiers, dials, and silhouettes rather than grounded human characters, community scenes, and contextual environments.
  4. **P1 — Repetitive Visual Grammar:** Dark-atlas + archival-card + telemetry-bar loop repeated across consecutive acts, producing visual fatigue by `00:50`.
  5. **P2 — Hierarchy Competing Overlays:** Callout badges and top headers occasionally crowded the map and central focal diagrams.

### 3.10 Curated Story Catalog Alignment (`src/lib/motion/motionStoryCatalog.ts`)
Inspecting all 20 existing curated stories confirms broad latent domain diversity already present in the product:
- **Careflux Healthcare & Pharmacy (5 stories):** `story-01-same-medicine-different-prices`, `story-02-phone-tap-to-pharmacy-counter`, `story-03-medicine-has-a-history`, `story-04-work-behind-pharmacy-shelf`, `story-05-when-a-search-isnt-enough`.
- **Quizare Fairplay & Education (3 stories):** `story-06-one-challenge-two-independent-people`, `story-07-question-clock-decision`, `story-08-good-question-to-question-bank`.
- **General Science, Infrastructure, Civics & Everyday Life (12 stories):** `story-09-what-happens-when-you-press-send`, `story-10-how-phone-knows-where-you-are`, `story-11-traffic-without-accident`, `story-12-how-electricity-reaches-socket`, `story-13-what-is-inside-a-qr-code`, `story-14-how-brain-remembers-a-face`, `story-15-why-airplane-doesnt-fall`, `story-16-where-does-rain-go`, `story-17-fake-message-steals-password`, `story-18-what-happens-barcode-scanned`, `story-19-can-sunshine-power-city-after-dark`, `story-20-yesterdays-food-tomorrows-energy`.
- **Critical Observation:** These 20 existing scripts (which must **never** be modified or rewritten) already demand pharmacies, grocery checkout scanners, brain/face recognition, urban drainage, solar microgrids, food-to-biogas plants, traffic shockwaves, phishing scams, and aviation aerodynamics—yet the AI Director's hardcoded 22-asset illustration allowlist and 12 flat environments cannot visually represent over half of them!

### 3.11 Style Profiles & Genre Coverage
The 11 style profiles in `motionStyles.ts` lean heavily toward documentary, technical, editorial, and dark noir tones. Warm lifestyle, culinary/food, children's nature/wildlife, modern consumer product launch, bright educational classroom, and empathetic human-interest genres lack dedicated environment/lighting/prompt pairings—not because 11 styles are insufficient, but because the director and environment presets don't adapt color temperature, lighting rig, framing, and pacing per genre.

### 3.12 Mobile (9:16) vs. Desktop (16:9) Readability
- Portrait 9:16 (`1080×1920`) is a primary Reels/TikTok export target, where top 14% and bottom 20% are occupied by platform UI chrome.
- Current layouts compress wide horizontal multi-column schematics (timelines, split comparisons, 3-character groups) awkwardly into narrow 9:16 columns, causing small font sizes (`SMALL_FONT_SIZE`) or overlapping callouts (`TEXT_FOCAL_COLLISION`).

### 3.13 Continuity & Story-Level Coherence
- `MotionAiCharacterSheetSchema` defines character colors, wardrobe, hair, and `identitySeed`, which is a strong foundation.
- **Gap:** Continuity does not extend to **hero objects** (e.g., keeping the same medicine box or smartphone color across scenes), **locations** (maintaining time-of-day and weather across contiguous scenes in the same room/street), or **visual palette progression** across Acts 1–3.

### 3.14 Summary of Highest-Leverage Creative Wins (7-Day Window)
1. **Immediate Engineering Quick Win (Day 1–2):** Sync `server/motionAiDirector.ts` `VALID_ILLUSTRATIONS` and `VALID_3D_VISUALS` dynamically from `assetRegistry.ts` (`aiSelectable === true`) so all 52 existing 2D presets immediately unlock for AI generation with zero new drawing work.
2. **Whole-Story Direction + Provenance Rules (Day 2–4):** Upgrade Gemini Visual Director prompts/schema so every story gets an explicit genre-appropriate world bible, forbids fabricated telemetry/percentages, and requires human presence in human stories.
3. **Layered Environments + Purposeful Motion Recipes (Day 3–5):** Upgrade environments from flat backdrops to 3-plane staged worlds with floor grounding and reusable camera/motion recipes.
4. **Anti-Repetition Scoring + 12-Genre Golden Acceptance (Day 5–7):** Add soft-penalty diversity selection and enforce human visual review across 12 distinct genres before claiming production readiness.

---

## 4. Cross-Workstream Dependency Matrix

| Workstream / Deliverable | Depends On | Informs / Unblocks |
| :--- | :--- | :--- |
| **Phase 0** (`PHASE_00_BASELINE_AUDIT.md`, `OPEN_VISUAL_DEFECTS.md`) | Live `main` codebase + Biafran & Kidney video audits | All Phases 3, 7–12 prioritization |
| **Phase 3** (`PHASE_03_2D_ASSET_DESIGN.md`, `PHASE_03_ASSET_BACKLOG.md`) | Phase 0 audit + `assetRegistry.ts` (52 existing) | Phase 7 set dressing, Phase 9 visual director selection, Phase 10 diversity pool |
| **Phase 7** (`PHASE_07_ENVIRONMENT_LIBRARY.md`, `PHASE_07_SET_DRESSING.md`) | `motionSceneComposition.ts` + 11 lighting rigs (Eng Phase 5) | Phase 8 camera staging, Phase 9 world bible, Phase 11 golden visual review |
| **Phase 8** (`PHASE_08_ANIMATION_AND_CAMERA.md`, `PHASE_08_MOTION_RECIPES.md`) | Eng Phase 4 poses + Eng Phase 5 turntable/behaviors | Phase 9 beat choreography, Phase 10 motion diversity |
| **Phase 9** (`PHASE_09_VISUAL_DIRECTOR.md`, `PHASE_09_SCENE_PLAN_SCHEMA_PROPOSAL.md`, `PHASE_09_GENRE_PROMPTS.md`) | Phases 0, 3, 7, 8 + `server/motionAiDirector.ts` | Phase 10 scoring integration, Phase 11 golden story generation |
| **Phase 10** (`PHASE_10_VISUAL_DIVERSITY.md`, `PHASE_10_SCORING_PROPOSAL.md`, `PHASE_10_TEST_SCENARIOS.md`) | Phase 9 scene plan + Phases 3/7/8 pools | Phase 11 regression acceptance |
| **Phase 11** (`PHASE_11_VISUAL_QA.md`, `PHASE_11_GOLDEN_STORIES.md`, `PHASE_11_ACCEPTANCE_SCORECARD.md`) | `motionVisualQa.ts` + `motionStoryCatalog.ts` + Eng Phases 4–6 outputs | Phase 12 release gate sign-off |
| **Phase 12** (`PHASE_12_RELEASE_READINESS.md`, `SEVEN_DAY_EXECUTION_PLAN.md`) | All Workstreams A–G | Production milestone release decision |
