# Independent Source-Verification Report — `docs/gemini-motion-studio/`

**Audit Target:** All 19 documentation deliverables in `docs/gemini-motion-studio/`  
**Repository:** `maxxmitchy/whatsapp-simulation` (`main`)  
**Audit Date:** 17 December 2026  
**Scope & Boundaries:** Read-only verification against live repository source code, test suites, CI workflow (`.github/workflows/ci.yml`), and the controlling roadmap (`docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`). Zero production code, tests, CI workflows, or controlling roadmap files were modified. No production feature is claimed as implemented or visually accepted as a result of this audit.

---

## 1. Executive Summary

Independent line-by-line verification of the 19 documentation files in `docs/gemini-motion-studio/` against the current codebase found:
- **Verified Accurate Claims:** Core high-level counts (`52` 2D illustrations, `15` 3D primitives including `product-headphones-over-ear`, `7/15` AI-selectable 3D primitives, `12/15` 3D primitives with `browserWebglFallback: 'unavailable'`, `12` environment presets, `11` style profiles, `11` 3D lighting rigs, `4` scene compositions, `12` curated 3D starter assets, `24` Visual QA diagnostic codes, `20` curated stories, `6` golden parity fixtures, and `0` populated curated GLB binaries). **Correction:** The `22`-vs-`52` allowlist drift was already fixed in commit `6be5ee0` before this verification commit: `VALID_ILLUSTRATIONS` is now derived from `MOTION_2D_ASSET_REGISTRY`, `VALID_3D_VISUALS` is derived from `MOTION_3D_ASSET_REGISTRY` while retaining `'globe-3d'` and `'none'`, and the Gemini prompt enum is generated from those same sets.
- **16 Demonstrable Source-Code Inaccuracies & Dangerous Recommendations Found:** Including **8 nonexistent 2D asset IDs cited as existing/verified**, a **breaking `'globe-3d' -> 'globe'` normalization recommendation**, a **missed second hardcoded 22-illustration allowlist inside the Gemini prompt (`server/motionAiDirector.ts:948`)**, **wrong file paths (`motionAssets.ts` vs `motionCutoutLibrary.ts`)**, **invalid non-canonical `MotionAssetCategory` strings**, **false description of `motionThreeVisualQa.ts`**, **false claim that all 24 `motionVisualQa.ts` codes are warning-only**, **false claim that `assetResolver.ts` performs tag-similarity fallback (contradicting Phase 2 fail-closed rules)**, **misstated `MOTION_STYLE_COMPATIBILITY_ALIASES` mapping (`dark-noir-suspense -> atmospheric-documentary`, not `anime-noir-typography`)**, **misstated `motionGltfManifest.ts` field names and numeric limits**, and **a 4-scene example storyboard violating `MotionAiStoryboardSchema.scenes.min(5)`**.

---

## 2. Special Check: `VALID_ILLUSTRATIONS` & `VALID_3D_VISUALS` Against Registries, Schemas & Backward Compatibility

### 2.1 `VALID_ILLUSTRATIONS` — Drift Resolved Before This Audit Commit

- **Source Files & Symbols:**
  - `src/lib/motion/assetRegistry.ts`: `MOTION_2D_ASSET_REGISTRY` contains 52 available, AI-selectable illustration descriptors.
  - `server/motionAiDirector.ts`: `VALID_ILLUSTRATIONS` is dynamically derived by filtering `MOTION_2D_ASSET_REGISTRY` for `aiSelectable && status === 'available'`.
  - The Gemini prompt's `illustrationPreset` enum is generated from `[...VALID_ILLUSTRATIONS].join('|')`; it is not a second hardcoded list.
- **Audit Correction:** The static 22-ID allowlist was present in the earlier source revision, but it was corrected in commit `6be5ee0` before this verification report was committed. The report's previous claim that both allowlists remained hardcoded was stale and is withdrawn.
- **Required regression coverage:** Keep a test asserting all currently eligible registry IDs survive normalization and that prompt/schema allowlists remain synchronized when the registry changes.

### 2.2 `VALID_3D_VISUALS`, `'globe-3d'` Legacy Alias, and `'none'` — Critical Backward-Compatibility Risk in Docs
- **Source Files & Symbols:**
  - `src/lib/motion/assetRegistry.ts:289-297` (`AI_SUPPORTED_THREE_PRIMITIVES`): **7** primitives (`silicon-wafer`, `data-towers`, `product-phone`, `medical-molecule`, `orbital-satellite`, `architectural-monument`, `industrial-turbine`). Neither `globe`, `terrain-map`, nor `product-headphones-over-ear` is in this set (`aiSelectable: false`).
  - `src/lib/motion/motionAiTypes.ts:182-190` (`MotionThreePrimitiveEnum`): Contains ONLY those exact **7** primitives.
  - `src/lib/motion/motionAiTypes.ts:258` (`MotionAiScenePlanSchema.use3DVisual`):
    ```ts
    use3DVisual: z.union([MotionThreePrimitiveEnum, z.literal('globe-3d'), z.literal('none')]).optional(),
    ```
  - `server/motionAiDirector.ts:138-141` (`VALID_3D_VISUALS`) & `94`, `776`, `948`, `1044`: Contains the 7 `MotionThreePrimitiveEnum` values **plus `'globe-3d'` and `'none'`**.
  - `src/lib/motion/motionProductionCompiler.ts:420-425, 2321, 2357, 2632, 3246, 3506, 3572, 3599, 3608, 3983`: Explicitly branches on `plan.use3DVisual === 'globe-3d'` (emitting a **`map-3d` layer with `mapConfig.style = 'globe-3d'`** rather than an `object-3d` primitive layer) and returns `null` when `plan.use3DVisual === 'none'` (line `421`).
  - `src/lib/motion/motionStoryCatalog.ts:3397, 3407, 3488` and `src/lib/motion/motionAiProduction.test.ts:1453`: Active curated scenes and tests emit `use3DVisual: 'globe-3d'`.
  - `src/lib/motion/motionVisualQa.ts:645-666`: Validates `map-3d` with `mapConfig.style === 'globe-3d'` and resolves it against registry asset ID `'globe'` (line `661`).
- **Critical Correction Required:** `OPEN_VISUAL_DEFECTS.md` (`DEF-004`), `PHASE_03_ASSET_BACKLOG.md` (`P3-001`), and `PHASE_09_VISUAL_DIRECTOR.md` (Section 4) erroneously recommend converting `'globe-3d' -> 'globe'` during AI Director normalization. **Executing that change would break `MotionAiScenePlanSchema` Zod validation (which does not permit `'globe'`), break `wantsHeroGlobe` in `motionProductionCompiler.ts:3506`, and break `motionStoryCatalog.ts` / `motionAiProduction.test.ts`.** Furthermore, any future dynamic `VALID_3D_VISUALS` derived from `MOTION_3D_ASSET_REGISTRY` (`aiSelectable === true`) MUST explicitly union `'globe-3d'` AND `'none'` (and also update `MotionThreePrimitiveEnum` in `motionAiTypes.ts:182-190` whenever a new 3D primitive like `product-headphones-over-ear` is promoted to `aiSelectable: true`).

---

## 3. Verified Accurate Claims (Confirmed Against Live Code)

The following material claims in `docs/gemini-motion-studio/` were verified as **ACCURATE**:
1. **52 procedural 2D illustrations** in `MOTION_2D_ASSET_REGISTRY` (`src/lib/motion/assetRegistry.ts:99-152, 299-318`), all `aiSelectable: true`, `status: 'available'`.
2. **15 registered 3D primitives** in `MOTION_3D_ASSET_REGISTRY` (`src/lib/motion/assetRegistry.ts:264-287, 320-339`), including newly implemented `product-headphones-over-ear` (`aiSelectable: false`, `browserWebglFallback: 'approximation'`).
3. **7 of 15 3D primitives** are `aiSelectable: true` (`assetRegistry.ts:289-297`), and **12 of 15** declare `browserWebglFallback: 'unavailable'` (`assetRegistry.ts:329`; only `terrain-map`, `globe`, and `product-headphones-over-ear` declare `'approximation'`).
4. **Empty `'animals'` category:** All 6 `animal-*` presets map to `'nature'` in `ILLUSTRATION_CATEGORY_MAP` (`assetRegistry.ts:128-130, 147-149`), leaving `'animals'` with `0` entries.
5. **12 environment presets** (`motionTypes.ts:320-332`), **11 3D lighting rigs** (`motionTypes.ts:173-184`), **4 scene composition presets** (`motionSceneComposition.ts:3-7`), **12 starter 3D assets** (`motionThreeStarterCollection.ts:16-29`), **11 style profiles** (`motionStyles.ts:12-23`), **8 scene archetypes** (`motionAiTypes.ts:17-25`), **12 transitions** (`motionTypes.ts:64-76`), **13 particle styles** (`motionTypes.ts:204-217`), **20 curated stories** (`motionStoryCatalog.ts`), **6 golden parity fixtures** (`motionGoldenVideoFixtures.ts:16-23`), and **24 QA diagnostic code names** (`motionVisualQa.ts:9-33`).
6. **Zero populated curated GLB/GLTF binaries** in controlled storage; `motionGltfAssets.ts:168, 276` rejects non-approved assets (`reviewStatus !== 'approved'`).
7. **Browser WebM fail-closed embedded-video audio guard** is implemented in `src/lib/motion/motionVideoExporter.ts:146-164`, and **Mediabunny WebCodecs muxing** with 48 kHz offline Opus audio mixing and `keyFrameInterval: 2` is implemented in `motionVideoExporter.ts:205, 345-479`.
8. **Biafran War audit metadata** (`aec6c10e...`, 1280×720, 1m40s, 30fps VP9, 0 audio streams) matches `docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`.

---

## 4. Detailed Itemized Source-Code Corrections (16 Verified Discrepancies)

### VER-01 — 8 Non-Existent 2D Illustration IDs Cited as "Existing" / `[VERIFIED]`
- **Repository File & Symbol:** `src/lib/motion/assetRegistry.ts:99-152` (`ILLUSTRATION_CATEGORY_MAP`), `src/lib/motion/motionAiTypes.ts:115-168` (`MotionIllustrationPresetEnum`), `src/lib/motion/motionCutoutLibrary.ts` (`ILLUSTRATION_CATALOG`).
- **Observed Source-Code Behavior:** The 52 registered 2D presets end at `'technology-server'` (`assetRegistry.ts:151`). None of the following 8 IDs exist anywhere in the registry, cutout library, or Zod enum: `everyday-mug`, `everyday-clock`, `food-bread`, `food-coffee`, `vehicle-bike`, `nature-sun`, `nature-flower`, `business-chart`.
- **Document Statements Needing Correction:**
  - `PHASE_00_BASELINE_AUDIT.md` Section 3.1: *"3 vehicles, 3 architecture types, 5 nature items, 4 foods, 4 everyday items, 3 business items, and 2 science/tech items"* (and `PHASE_03_2D_ASSET_DESIGN.md` Section 1 & `PHASE_03_ASSET_BACKLOG.md` P3-001: *"person-presenter through everyday-clock"*).
  - `PHASE_03_2D_ASSET_DESIGN.md` Domains 3, 4, 7, 10: Lists `everyday-mug`, `everyday-clock`, `business-chart`, `food-bread`, `food-coffee`, `vehicle-bike`, `nature-sun`, `nature-flower` under *Existing 2D*.
  - `PHASE_07_ENVIRONMENT_LIBRARY.md` (`ENV-02`): References `food-bread`, `food-coffee` without `[PROPOSED]` tags.
  - `PHASE_08_MOTION_RECIPES.md` (Recipe 27): References `food-coffee`.
  - `PHASE_09_GENRE_PROMPTS.md` (Genres 5, 6; Storyboards 3 & 6): Tags `everyday-mug [VERIFIED]`, `food-bread [VERIFIED]`, `food-coffee [VERIFIED]`, `nature-sun [VERIFIED]`.
  - `PHASE_11_GOLDEN_STORIES.md` (`GS-12`): Cites `food-bread` as immediately unblocked by `P3-001`.
- **Proposed Replacement:** Replace all references to the 30 newer presets with *"person-presenter through technology-server"* (`assetRegistry.ts:122-151`); correct the Domain counts to: 8 `person-*`, 6 `animal-*`, 2 `vehicle-*` (+ 4 legacy `'vehicles'`), 2 `architecture-*` (+ `control-tower`), 3 `nature-*`, 2 `food-*` (`food-apple`, `food-bowl`), 2 `everyday-*` (`everyday-book`, `everyday-lamp`), 2 `business-*` (`business-storefront`, `business-shopping-bag`), 1 `editorial-megaphone`, 1 `science-dna`, 1 `technology-server`. Mark `everyday-mug`, `everyday-clock`, `food-bread`, `food-coffee`, `vehicle-bike`, `nature-sun`, `nature-flower`, and `business-chart` as **`PROPOSED / UNREGISTERED`** (or substitute real verified IDs `food-bowl`, `food-apple`, `everyday-lamp`, `everyday-book`, `nature-tree`, `nature-wave`).

### VER-02 — Dangerous `'globe-3d' -> 'globe'` Normalization Proposal & Missed `server/motionAiDirector.ts:948`
- **Repository File & Symbol:** `src/lib/motion/motionAiTypes.ts:182-190, 258` (`MotionThreePrimitiveEnum`, `MotionAiScenePlanSchema.use3DVisual`), `server/motionAiDirector.ts:128-141, 771-778, 948`, `src/lib/motion/motionProductionCompiler.ts:420-425, 3506, 3599`.
- **Observed Source-Code Behavior:** `use3DVisual` accepts `MotionThreePrimitiveEnum` (7 primitives) `| 'globe-3d' | 'none'`. `'globe-3d'` instructs `motionProductionCompiler.ts` to emit a `map-3d` globe layer (`mapConfig.style = 'globe-3d'`), NOT an `object-3d` primitive. Meanwhile, `server/motionAiDirector.ts:948` hardcodes the 22 illustration IDs directly into the Gemini prompt text.
- **Document Statements Needing Correction:**
  - `OPEN_VISUAL_DEFECTS.md` (`DEF-004`), `PHASE_03_ASSET_BACKLOG.md` (`P3-001`), `PHASE_09_VISUAL_DIRECTOR.md` (Section 4): Recommend normalizing `'globe-3d' -> 'globe'` at the director boundary and omit updating `server/motionAiDirector.ts:948` and `MotionThreePrimitiveEnum`.
- **Proposed Replacement:** *"Derive `VALID_ILLUSTRATIONS` (line 128) and the prompt's `illustrationPreset` list (line 948) dynamically from `MOTION_2D_ASSET_REGISTRY` (`aiSelectable && status === 'available'`). Derive `VALID_3D_VISUALS` (line 138) and the prompt's `use3DVisual` list (line 948) from `MOTION_3D_ASSET_REGISTRY` (`aiSelectable && status === 'available'`) **union `['globe-3d', 'none']`**, preserving `'globe-3d'` unchanged for `MotionAiScenePlanSchema` and `motionProductionCompiler.ts:3506` (`wantsHeroGlobe`) and synchronizing `MotionThreePrimitiveEnum` (`motionAiTypes.ts:182-190`) whenever new 3D primitives become `aiSelectable: true`."*

### VER-03 — Wrong Implementation File for Procedural 2D Illustrations (`motionAssets.ts` vs `motionCutoutLibrary.ts`)
- **Repository File & Symbol:** `src/lib/motion/motionAssets.ts:1-35` (`isEphemeralMediaUrl`, `collectMotionObjectKeys`) vs `src/lib/motion/motionCutoutLibrary.ts` (`ILLUSTRATION_CATALOG`) imported by `src/lib/motion/assetRegistry.ts:2`.
- **Observed Source-Code Behavior:** `motionAssets.ts` manages R2/blob media URL hygiene and Firestore serialization—it contains zero procedural 2D drawing functions. All 52 procedural 2D presets are defined and drawn in `src/lib/motion/motionCutoutLibrary.ts`.
- **Document Statements Needing Correction:**
  - `PHASE_03_2D_ASSET_DESIGN.md` Section 2 & Section 4: *"inside `src/lib/motion/motionCanvasEngine.ts` (and `motionAssets.ts`)"* / *"engineering implementation in `motionAssets.ts`"*.
  - `PHASE_03_ASSET_BACKLOG.md` header & Tier 1 contract: Lists `src/lib/motion/motionAssets.ts` as the target file for new procedural 2D draw routines.
- **Proposed Replacement:** Replace `src/lib/motion/motionAssets.ts` with **`src/lib/motion/motionCutoutLibrary.ts`** (and `src/lib/motion/motionCanvasEngine.ts` where cutouts are invoked).

### VER-04 — Non-Canonical `MotionAssetCategory` Values & Wrong Interface Name (`MotionAssetRegistryEntry`)
- **Repository File & Symbol:** `src/lib/motion/assetRegistry.ts:17-36` (`MotionAssetCategory`), `57-71` (`MotionAssetDescriptor`), `77-97` (`MOTION_ASSET_TAXONOMY`), and `src/lib/motion/assetResolver.ts:194-200` (`inspectMotionAssetRegistry` `unknown-category` check).
- **Observed Source-Code Behavior:** `MOTION_ASSET_TAXONOMY` has 19 canonical values (`people`, `characters`, `animals`, `vehicles`, `architecture`, `nature`, `science`, `medicine`, `technology`, `everyday-objects`, `historical`, `products`, `geography`, `civic`, `editorial`, `business-finance`, `weather`, `communications`, `abstract`). Any other category string triggers an `unknown-category` diagnostic in `inspectMotionAssetRegistry`. The descriptor interface is named `MotionAssetDescriptor`, not `MotionAssetRegistryEntry`.
- **Document Statements Needing Correction:**
  - `PHASE_03_2D_ASSET_DESIGN.md` Section 3 tables: Assigns invalid categories `'business'`, `'food'`, `'everyday'`, `'education'`, `'transport'`, `'energy'`, `'infrastructure'`, `'agriculture'`, `'community'`, `'history'`, `'culture'`, `'sports'`.
  - `PHASE_03_ASSET_BACKLOG.md` (`P3-002`): Refers to `MotionAssetRegistryEntry`.
- **Proposed Replacement:** Map every proposed Phase 3 asset strictly to one of the 19 canonical `MotionAssetCategory` values (e.g., `business -> business-finance`, `food`/`everyday` -> `everyday-objects`, `transport -> vehicles`, `history -> historical`, `energy`/`infrastructure` -> `technology` or `architecture`, `education`/`community`/`culture` -> `civic` or `people`, `agriculture` -> `nature` or `vehicles`, `sports` -> `people`), keeping domain keywords in `tags[]`. Rename `MotionAssetRegistryEntry` to **`MotionAssetDescriptor`**.

### VER-05 — False Claim That `assetResolver.ts` Performs Semantic Tag-Similarity Fallback
- **Repository File & Symbol:** `src/lib/motion/assetResolver.ts:22-58` (`resolveMotionAsset`), `src/lib/motion/motionVisualQa.ts:668-678` (`ASSET_RESOLUTION_FAILURE`), `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md:1342-1364` (Phase 2 fail-closed contract).
- **Observed Source-Code Behavior:** `resolveMotionAsset(requestedId, fallbackId?)` performs exact ID lookup ONLY. If `requestedId` is unknown and no explicit `fallbackId` is supplied, it returns `{ requestedId, fallbackUsed: false, reason: 'unknown-asset' }`. It never performs tag/category similarity guessing. `motionVisualQa.ts:676` enforces `"renderer substitutions are not permitted"`.
- **Document Statements Needing Correction:**
  - `PHASE_09_SCENE_PLAN_SCHEMA_PROPOSAL.md` Section 4 item 1: *"Any unknown or `PROPOSED / UNREGISTERED` ID is deterministically mapped via `assetResolver.ts` semantic tags to the highest-scoring registered available asset."*
  - `PHASE_12_RELEASE_READINESS.md` Section 3 item 4: *"`assetResolver.ts` maps unknown IDs deterministically via category/tag similarity with a logged diagnostic—never throwing runtime render errors."*
- **Proposed Replacement:** *"Currently `resolveMotionAsset` (`src/lib/motion/assetResolver.ts:27-58`) fails closed (`reason: 'unknown-asset'`) unless an explicit registered `fallbackId` is passed (`reason: 'fallback-applied'`). Any semantic tag-matching resolver for AI director normalization is a **PROPOSED** Phase 9 enhancement that must run strictly at AI-director planning time with explicit diagnostics—never as silent renderer substitution."*

### VER-06 — False Claim That All 24 `motionVisualQa.ts` Codes Are Warning-Only
- **Repository File & Symbol:** `src/lib/motion/motionVisualQa.ts:8, 55-64, 652-653, 671-672, 909-910, 923-924, 1291-1295`.
- **Observed Source-Code Behavior:** `motionVisualQa.ts` ALREADY separates `severity: 'error'` from `severity: 'warning'` and computes `score` (`100 - errorCount * 22 - warningCount * 6`) and `passed = errorCount === 0 && score >= 75`. Three codes are ALREADY `severity: 'error'`: `ASSET_RESOLUTION_FAILURE` (lines `652, 671`), `VISUAL_STAGNATION` (line `909`), and `MISSING_BEAT_PROGRESSION` (line `923`). The remaining 21 codes are `severity: 'warning'`.
- **Document Statements Needing Correction:**
  - `PHASE_00_BASELINE_AUDIT.md` Section 2 table & Section 3.7: *"Implemented (Warning-only; non-blocking)"*.
  - `PHASE_11_VISUAL_QA.md` Section 1 table: Classifies `VISUAL_STAGNATION` as *"Advisory Warning"* (contradicting its current `severity: 'error'` at `motionVisualQa.ts:909`) without explicitly noting that it would be a downgrade from error to warning.
- **Proposed Replacement:** State accurately: *"3 of 24 diagnostic codes (`ASSET_RESOLUTION_FAILURE`, `VISUAL_STAGNATION`, `MISSING_BEAT_PROGRESSION`) are already `severity: 'error'` and fail `MotionProjectVisualQaReport.passed`; the other 21 codes (including `UNSUPPORTED_QUANTITATIVE_GRAPHIC`, collision checks, `HUMAN_STORY_WITHOUT_PEOPLE`, and `REPETITIVE_VISUAL_GRAMMAR`) are currently `severity: 'warning'` (deducting 6 points each from `score`)."*

### VER-07 — False Description of `src/lib/motion/motionThreeVisualQa.ts`
- **Repository File & Symbol:** `src/lib/motion/motionThreeVisualQa.ts:1-77` (`compareMotionThreeFramePixels`).
- **Observed Source-Code Behavior:** `motionThreeVisualQa.ts` ONLY compares two RGBA pixel buffers (`changedPixels`, `changedPixelRatio`, `meanAbsoluteError`, `maxChannelError`, `passed`). It contains zero 3D bounding-box, camera-framing, or turntable checks.
- **Document Statement Needing Correction:** `PHASE_11_VISUAL_QA.md` line 5: *"`src/lib/motion/motionThreeVisualQa.ts` — 3D bounding, camera framing, and turntable checks."*
- **Proposed Replacement:** *"`src/lib/motion/motionThreeVisualQa.ts` — deterministic RGBA pixel-buffer diffing (`compareMotionThreeFramePixels`) for Three.js rendered-frame regression testing."*

### VER-08 — Misstated Legacy Style Alias Mapping & Existing Implementation (`DEF-013`)
- **Repository File & Symbol:** `src/lib/motion/motionStyles.ts:557-574` (`MOTION_STYLE_COMPATIBILITY_ALIASES`, `resolveMotionStyleId`), `src/lib/motion/motionVisualQa.ts:590-601` (`STYLE_METADATA_UNRESOLVED`), `src/lib/motion/motionStoryCatalog.ts:715, 1061, 1534, 2631`.
- **Observed Source-Code Behavior:**
  - `MOTION_STYLE_COMPATIBILITY_ALIASES` ALREADY exists and maps:
    - `'anime-cinematic-illustration' -> 'anime-noir-typography'`
    - **`'dark-noir-suspense' -> 'atmospheric-documentary'`** (NOT `'anime-noir-typography'`)
    - `'archival-aerial-montage' -> 'archival-aerial-doc'`
  - However, `motionVisualQa.ts:594` checks `!MOTION_STYLE_LIBRARY.some(style => style.id === styleId)` directly without consulting `MOTION_STYLE_COMPATIBILITY_ALIASES`, so an un-normalized legacy ID persisted in `project.aiMeta.primaryStyleId` still triggers `STYLE_METADATA_UNRESOLVED`.
- **Document Statements Needing Correction:**
  - `PHASE_00_BASELINE_AUDIT.md` Section 3.5 & `OPEN_VISUAL_DEFECTS.md` (`DEF-013`): Claim `dark-noir-suspense` maps to `anime-noir-typography` and imply alias mapping in `resolveMotionStyleId` is missing/unverified.
  - `PHASE_11_GOLDEN_STORIES.md` (`GS-09`, `story-17-fake-message-steals-password`): Claims `story-17` renders in `anime-noir-typography`, whereas `story-17`'s `recommendedStyleId: 'dark-noir-suspense'` resolves to **`atmospheric-documentary`**.
- **Proposed Replacement:** Document `MOTION_STYLE_COMPATIBILITY_ALIASES` accurately (`dark-noir-suspense -> atmospheric-documentary`), update `GS-09` to reflect `atmospheric-documentary` (unless the user explicitly overrides style), and narrow `DEF-013` strictly to whether `motionVisualQa.ts:594` should keep warning on unmigrated legacy IDs (intentional per comment at lines `588-589`!) vs. verify catalog compilation stores canonical resolved IDs in `project.aiMeta`.

### VER-09 — Overstated "Flat Single-Plane Backdrop" Claim for Existing 12 Environments
- **Repository File & Symbol:** `src/lib/motion/motionNativePrimitives.ts:1415-1760` (`drawEnvironmentLayer`), `src/lib/motion/motionTypes.ts:334-348` (`MotionEnvironmentConfig`).
- **Observed Source-Code Behavior:** `drawEnvironmentLayer` ALREADY renders procedural multi-element scenery (far clouds, distant skyline, midground lit buildings, street ground plane, 3 layered mountain ridges, ocean shimmer, lab benches, columns, starfields, Earth limb, `lightShafts`, and `foregroundFraming`). However, `cfg.depthPlane` (`motionTypes.ts:345`) and `cfg.atmosphereDensity` (`motionTypes.ts:347`) are **never read inside `drawEnvironmentLayer`**, and there is no camera-coupled parallax split or `stageBaselineY` prop-mount contract.
- **Document Statements Needing Correction:** `PHASE_00_BASELINE_AUDIT.md` (Sections 2 & 3.2), `OPEN_VISUAL_DEFECTS.md` (`DEF-009`), `PHASE_07_ENVIRONMENT_LIBRARY.md`, `PHASE_07_SET_DRESSING.md`, `PHASE_12_RELEASE_READINESS.md`: Describe all 12 existing presets as "flat single-plane gradients/backdrops."
- **Proposed Replacement:** *"The 12 existing presets in `drawEnvironmentLayer` (`src/lib/motion/motionNativePrimitives.ts:1421-1760`) render stylized procedural backdrops with internal silhouette bands, `lightShafts`, and `foregroundFraming` vignette, but render into a single composite pass—ignoring `MotionEnvironmentConfig.depthPlane` and `atmosphereDensity` (`motionTypes.ts:345-347`) and lacking camera-coupled parallax separation, floor `stageBaselineY` anchors, and structured interior/outdoor prop planes."*

### VER-10 — Misstated GLTF Manifest Schema & Numeric Limits
- **Repository File & Symbol:** `src/lib/motion/motionGltfManifest.ts:5-46, 136-188` (`MotionGltfManifestEntry`, `validateMotionGltfManifestEntry`).
- **Observed Source-Code Behavior:**
  - Review field is **`reviewStatus: 'pending' | 'approved' | 'rejected'`** (line `37`), NOT `status`.
  - Memory budget validator enforces `1 MiB <= memoryBudgetBytes <= 256 MiB` (lines `45-46, 184-188`), NOT `<= 2 MB`.
  - No triangle-count (`<= 30,000`) check exists in `validateMotionGltfManifestEntry`.
  - Fallback field is **`fallbackPrimitive: MotionThreePrimitive`** (line `34`), NOT a 2D fallback asset ID.
  - SPDX validation checks format regex `^[A-Za-z0-9.+-]{2,80}$` (line `136`), not a `CC0-1.0 / MIT / Apache-2.0` allowlist.
- **Document Statements Needing Correction:** `OPEN_VISUAL_DEFECTS.md` (`DEF-010`) and `PHASE_12_RELEASE_READINESS.md` Section 2 item 2 & Section 5.
- **Proposed Replacement:** Distinguish **implemented manifest validation** (`reviewStatus === 'approved'`, `memoryBudgetBytes` 1–256 MiB, `fallbackPrimitive: MotionThreePrimitive`, SPDX regex + provenance fields) from **proposed editorial intake policy** (target `<= 30,000` triangles, `<= 2 MB` compressed download size, CC0/MIT/Apache allowlist, and optional 2D fallback pairing).

### VER-11 — Misstated Audio Output Specs & Missing `ffprobe` Coverage Details
- **Repository File & Symbol:** `server/motionChromiumRenderer.ts:468-472`, `src/lib/motion/motionVideoExporter.ts:126-164, 205, 452-479`, `e2e/motion-export-parity.spec.ts:65-85`.
- **Observed Source-Code Behavior:**
  - Server MP4 encodes AAC strictly at **`48000` Hz** (`-c:a aac -ar 48000`, `-movflags +faststart`), not `44.1/48 kHz`.
  - Browser WebM ALREADY has a fail-closed contract preventing silent exports when `project.audioTracks` has active tracks (`motionVideoExporter.ts:126-131, 476-477`) and mixes stereo 48 kHz Opus at 160 kbps.
  - `e2e/motion-export-parity.spec.ts:65-85` ALREADY invokes `ffprobe` on both WebM and Server MP4, checking `video` codec/width/height/pix_fmt/duration—but does **not** probe audio streams (all 6 fixtures are silent) or `pkt_dts_delta` packet cadence.
- **Document Statements Needing Correction:** `PHASE_11_VISUAL_QA.md` Section 2 (*"44.1/48 kHz"*) and `OPEN_VISUAL_DEFECTS.md` (`DEF-002` omits existing `motionVideoExporter.ts:126-131` active-audio fail-closed guard).
- **Proposed Replacement:** Record exact implemented codecs (`48 kHz` AAC for Server MP4; `48 kHz` 160 kbps Opus with fail-closed active-track check for Browser WebM) and specify extending `probeVideo` in `e2e/motion-export-parity.spec.ts:65-85` with a narrated golden fixture + packet-delta probe.

### VER-12 — Inaccurate SSIM Threshold & CI Evidence Attribution
- **Repository File & Symbol:** `e2e/motion-export-parity.spec.ts:221-240` and `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md` (17 Dec 2026 checkpoints).
- **Observed Source-Code Behavior:**
  - `e2e/motion-export-parity.spec.ts:222-223, 238-239` asserts: `overallSsim >= 0.9`, `fifthPercentileFrameSsim >= 0.82`, and preview-vs-WebM/MP4 sampled-frame SSIM `>= 0.9` (at 4 timestamps: `0, 900, 2700, 5100 ms`).
  - The roadmap checkpoint for CI `50075751858` reported `0.957882`/`0.967156` (paired) and `0.958005`/`0.966453` (three-person) with no frames below `0.90`; CI #2629 (`50153327609` on `9bd4dc3`) confirmed the workflow passed, without printing individual `> 0.95` headphone SSIM values in the checkpoint text.
- **Document Statements Needing Correction:** `PHASE_00_BASELINE_AUDIT.md` (Sections 2 & 3.8), `PHASE_11_VISUAL_QA.md`, `PHASE_11_ACCEPTANCE_SCORECARD.md` (`AUTO-03`), `PHASE_12_RELEASE_READINESS.md`: Claim *"All 6 fixtures passed preview/WebM/MP4 SSIM > 0.95 (worst frame > 0.90) on CI #50153327609"*.
- **Proposed Replacement:** *"CI #2629 (`50153327609` on `9bd4dc3`) passed `e2e/motion-export-parity.spec.ts` across all 6 fixtures (`overallSsim >= 0.90`, `fifthPercentileFrameSsim >= 0.82`, sampled preview parity `>= 0.90`). Previously recorded artifact numbers (`0.9579–0.9672`, no frames `< 0.90`) are specifically documented for the 4 character fixtures; raising the automated CI gate to `mean > 0.95` / `worst > 0.90` is a **proposed** tightening."*

### VER-13 — Storyboard 4 Violates `MotionAiStoryboardSchema.scenes.min(5)`
- **Repository File & Symbol:** `src/lib/motion/motionAiTypes.ts:331` (`scenes: z.array(MotionAiScenePlanSchema).min(5).max(10)`) and `docs/MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md:141`.
- **Observed Source-Code Behavior:** `MotionAiStoryboardSchema` strictly requires `>= 5` scenes.
- **Document Statement Needing Correction:** `PHASE_09_GENRE_PROMPTS.md` Storyboard 4 (*Acoustic Clarity — Over-Ear Studio Headphones*): Only defines **4 scenes** (`S1`–`S4`).
- **Proposed Replacement:** Expand Storyboard 4 to **5 scenes** (e.g., splitting S3 into Acoustic Driver Engineering + Comfort/Fit Context) to honor the live 5-scene schema contract.

### VER-14 — Unacknowledged Overlap With Existing `creativeVision` & `productionBible` + Existing `max(10)` vs `24` Codebase Conflict
- **Repository File & Symbol:** `src/lib/motion/motionAiTypes.ts:294-331` (`MotionAiCreativeVisionSchema`, `productionBible`, `scenes.min(5).max(10)`) and `server/motionAiDirector.ts:928, 943-944` (`sceneTarget = Math.max(5, Math.min(24, ...))`).
- **Observed Source-Code Behavior:** `MotionAiStoryboardSchema` ALREADY contains `creativeVision` and `productionBible` emitted before `scenes[]` (`server/motionAiDirector.ts:943-944`). Additionally, `server/motionAiDirector.ts:928` targets up to `24` scenes while `MotionAiStoryboardSchema` at `motionAiTypes.ts:331` caps `scenes` at `max(10)`.
- **Document Statements Needing Correction:** `PHASE_09_VISUAL_DIRECTOR.md` Section 1.2 (*"jumps straight to emitting scenes without first committing to a story-level visual bible"*) and `PHASE_09_SCENE_PLAN_SCHEMA_PROPOSAL.md` Section 1 (proposes a parallel `storyTreatment` duplicating `palette`, `pacingNotes`, and `creativeVision` fields).
- **Proposed Replacement:** Acknowledge existing `creativeVision` and `productionBible` in `motionAiTypes.ts:294-330`; propose extending them additively (`genre`, `requiresHumanCast`, `verifiedNumbers`, `heroObjects`, `recurringEnvironments`, `antiClichéGuardrail`) instead of introducing a competing top-level bible object, and flag the pre-existing `max(10)` vs `24` scene-count mismatch for engineering alignment.

### VER-15 — Misstated `e2e/motion-three-webgl-recovery.spec.ts` Skip Scope
- **Repository File & Symbol:** `e2e/motion-three-webgl-recovery.spec.ts:1-145` (specifically `test.skip(!result.webglAvailable, ...)` at the tail).
- **Observed Source-Code Behavior:** The spec is NOT unconditionally skipped (`test.skip()` at top); it runs dynamically in Chromium and only skips at runtime if `!result.webglAvailable` or `!extension` (`WEBGL_lose_context`). Note also that its second test tests headless GLTF deterministic rendering, while the first tests GLTF restoration after `WEBGL_lose_context`.
- **Document Statements Needing Correction:** `OPEN_VISUAL_DEFECTS.md` (`DEF-016`) and `PHASE_12_RELEASE_READINESS.md` Section 1 describe it generically as "skipped in local Chromium" without noting its conditional runtime WebGL probe or that it specifically tests **imported GLTF** context-loss recovery rather than 2D Canvas fallback degradation.
- **Proposed Replacement:** Clarify that `e2e/motion-three-webgl-recovery.spec.ts` dynamically skips only when Chromium lacks WebGL/`WEBGL_lose_context` and currently covers GLTF context restoration, whereas testing forced no-WebGL 2D fallback rendering is an additional proposed test case.

### VER-16 — Wrong `npm run lint` Assumption & Missing CI Gates in Day 7 Plan
- **Repository File & Symbol:** `package.json:11-23` and `.github/workflows/ci.yml:52-190`.
- **Observed Source-Code Behavior:** `"lint": "tsc --noEmit"` (`package.json:11` — there is no ESLint script). Blocking CI gates in `.github/workflows/ci.yml` include `npm audit`, `npm run typecheck`, `npm run build`, `npm run check:bundle`, browser bundle credential scan, `npm test`, Docker container builds, Firebase emulator tests, **`npm run test:motion-export-parity`**, and `npm run test:e2e`.
- **Document Statement Needing Correction:** `SEVEN_DAY_EXECUTION_PLAN.md` Day 7 omits `npm run check:bundle` and `npm run test:motion-export-parity` and treats `npm run lint` as separate from `typecheck`.
- **Proposed Replacement:** List the exact verified CI gates (`npm run typecheck`, `npm run build`, `npm run check:bundle`, `npm test`, `npm run test:motion-export-parity`, `npm run test:e2e`).
