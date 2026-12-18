# Documentation Contradictions & Cross-Workstream Conflicts Audit

**Scope:** Internal contradictions across the 19 files in `docs/gemini-motion-studio/`, schema incompatibilities against live TypeScript/Zod contracts, and contradictions against the controlling roadmap (`docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`).  
**Audit Date:** 17 December 2026

---

## 1. Contradictions Against the Controlling Roadmap (`docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`)

### CON-01 — Silent Semantic Fallback vs. Roadmap Phase 2 Fail-Closed Resolution Contract
- **Controlling Roadmap Reference:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md:1342-1364` (*Phase 2 — fail-closed asset resolution and runtime fallback diagnostics*) & `src/lib/motion/assetResolver.ts:22-58` & `src/lib/motion/motionVisualQa.ts:676` (*"renderer substitutions are not permitted"*).
- **Contradicting Doc Statements:**
  - `PHASE_09_SCENE_PLAN_SCHEMA_PROPOSAL.md` Section 4 item 1: Claims unknown or `PROPOSED / UNREGISTERED` IDs are mapped via `assetResolver.ts` semantic tags to the highest-scoring registered asset.
  - `PHASE_12_RELEASE_READINESS.md` Section 3 item 4: Claims `assetResolver.ts` maps unknown IDs via category/tag similarity without error.
- **Resolution:** Keep runtime `assetResolver.ts` strictly fail-closed (`unknown-asset` unless an explicit registered `fallbackId` is passed). Any semantic tag-matching belongs strictly inside the **AI planning normalizer** (`server/motionAiDirector.ts`) before persisting canonical asset IDs, with explicit diagnostic logging.

### CON-02 — Non-Canonical 2D Categories vs. Roadmap Phase 1 Unified Taxonomy
- **Controlling Roadmap Reference:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md` (Phase 1 — Canonical registry, taxonomy, and diagnostics) & `src/lib/motion/assetRegistry.ts:17-36, 77-97` (`MOTION_ASSET_TAXONOMY`: 19 canonical categories).
- **Contradicting Doc Statement:** `PHASE_03_2D_ASSET_DESIGN.md` Section 3 assigns 12 unapproved category strings (`business`, `food`, `everyday`, `education`, `transport`, `energy`, `infrastructure`, `agriculture`, `community`, `history`, `culture`, `sports`), which fail `inspectMotionAssetRegistry` (`src/lib/motion/assetResolver.ts:194-200`, `unknown-category`) and effectively invent a competing taxonomy.
- **Resolution:** Constrain every Phase 3 asset's `category` strictly to the 19 canonical values in `MOTION_ASSET_TAXONOMY`, placing finer domain keywords (`food`, `education`, `energy`, `agriculture`, `sports`, etc.) in `tags[]` and `genres[]`.

### CON-03 — Single-Track Phase 4/5 Scheduling vs. Roadmap Parallel Non-Blocking Execution Rule
- **Controlling Roadmap Reference:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md` (17 Dec 2026 checkpoints): *"Continue Phases 4, 5 and 6 concurrently; Phase 4 visual acceptance remains open and must not block Phase 5/6 implementation."* / *"no phase is being gated on another."*
- **Contradicting Doc Statement:** `SEVEN_DAY_EXECUTION_PLAN.md` (initial draft) placed Phase 4/5 engineering work (`DEF-014`, `DEF-015`) into Day 1 and Day 6 of a single sequential track alongside Phases 3, 7, 8, 9, and 10, creating implicit serialization and phase-ownership ambiguity.
- **Resolution:** Corrected in the updated `SEVEN_DAY_EXECUTION_PLAN.md` by separating **Track 1 (Engineering Phases 4–6 — Independent Parallel Ownership)** from **Track 2 (Phases 3 & 7–11 Handoff Integration)** with explicit interface handoffs and zero cross-phase blocking.

### CON-04 — Browser WebM 3D Fallback Assumption vs. Roadmap Phase 2 Export-Integrity Rule
- **Controlling Roadmap Reference:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md:1356, 1363` (*Phase 2 — export integrity*): *"browser WebM export refuses to encode when visible 3D layers require WebGL but the native renderer is unavailable. Preview fallback remains visible and diagnostic; actual export no longer records an unavailable object as if it were rendered."*
- **Contradicting Doc Statement:** `PHASE_00_BASELINE_AUDIT.md` Section 3.8 & `OPEN_VISUAL_DEFECTS.md` (`DEF-005`) state that missing WebGL causes *"empty frames or error placeholders"* in Browser WebM rather than accurately describing the implemented fail-closed WebM rejection for unavailable 3D WebGL layers.
- **Resolution:** Clarify that Browser Preview renders the diagnostic fallback/unavailable state, while Browser WebM and Server Chromium MP4 intentionally **refuse export (fail closed)** when visible 3D layers lack WebGL—so adding `browserWebglFallback: 'approximation'` improves preview resilience (and only enables export fallback if export integrity policy is explicitly expanded).

---

## 2. Internal Contradictions & Schema Incompatibilities Across the 19 Docs

### CON-05 — `'globe-3d'` Normalization Contradicts `MotionAiScenePlanSchema` & `motionProductionCompiler.ts`
- **Files Involved:** `OPEN_VISUAL_DEFECTS.md` (`DEF-004`), `PHASE_03_ASSET_BACKLOG.md` (`P3-001`), `PHASE_09_VISUAL_DIRECTOR.md` (Section 4) vs. `src/lib/motion/motionAiTypes.ts:258` & `src/lib/motion/motionProductionCompiler.ts:420-425, 3506`.
- **Conflict:** Docs propose normalizing `'globe-3d' -> 'globe'` inside `server/motionAiDirector.ts`, which is incompatible with `MotionAiScenePlanSchema.use3DVisual` (`z.union([MotionThreePrimitiveEnum, z.literal('globe-3d'), z.literal('none')])`) and breaks `wantsHeroGlobe` (`map-3d` globe compilation).
- **Resolution:** Preserve `'globe-3d'` and `'none'` verbatim in `VALID_3D_VISUALS` and `MotionAiScenePlanSchema.use3DVisual`.

### CON-06 — `storyTreatment` Duplicates Existing `creativeVision` + `productionBible` & Field Naming Drift in Phase 9
- **Files Involved:** `PHASE_09_VISUAL_DIRECTOR.md`, `PHASE_09_SCENE_PLAN_SCHEMA_PROPOSAL.md`, `PHASE_10_VISUAL_DIVERSITY.md`, `PHASE_10_SCORING_PROPOSAL.md` vs. `src/lib/motion/motionAiTypes.ts:192-340`.
- **Conflicts:**
  1. Proposed `storyTreatment.visualWorldPalette` duplicates existing `productionBible.palette` (`motionAiTypes.ts:325`).
  2. Proposed `storyTreatment.pacingNotes` duplicates existing `creativeVision.pacingProfile` / `retentionArc` (`motionAiTypes.ts:298-299`).
  3. Proposed scene table lists `sceneId` (existing: `id`), `transitionIn` / `transitionOut` (existing: `transition`), `lightingPreset` (marked *"Implemented (3D)"* in table row 12, even though `MotionAiScenePlanSchema` at `motionAiTypes.ts:192-290` has **NO `lightingPreset` field**—only `MotionLayer.threeConfig.lightingPreset` exists in `motionTypes.ts`!).
  4. `PHASE_09_SCENE_PLAN_SCHEMA_PROPOSAL.md` Section 1 omits `creativeVision` and `productionBible` entirely while Section 2 claims full backward compatibility.
- **Resolution:** Extend existing `creativeVision` and `productionBible` in place with additive optional fields (`genre`, `requiresHumanCast`, `verifiedNumbers`, `heroObjects`, `recurringEnvironments`, `antiClichéGuardrail`), keep existing scene field names (`id`, `transition`, `cameraMove`, `use3DVisual`), and mark `lightingPreset` on `MotionAiScenePlanSchema` accurately as **`PROPOSED`**.

### CON-07 — `PHASE_09_GENRE_PROMPTS.md` Storyboard 4 (4 Scenes) Contradicts `MotionAiStoryboardSchema` (`min(5)`)
- **Files Involved:** `PHASE_09_GENRE_PROMPTS.md` Storyboard 4 vs. `src/lib/motion/motionAiTypes.ts:331` (`scenes.min(5).max(10)`) & `docs/MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md:141`.
- **Conflict:** Storyboard 4 has only 4 scenes (`S1`–`S4`), which cannot pass live `MotionAiStoryboardSchema` validation.
- **Resolution:** Add a 5th scene to Storyboard 4 (5–10 scenes total).

### CON-08 — `PHASE_11_VISUAL_QA.md` Downgrades `VISUAL_STAGNATION` Without Disclosure
- **Files Involved:** `PHASE_11_VISUAL_QA.md` Section 1 vs. `src/lib/motion/motionVisualQa.ts:909-910` (`severity: 'error'`).
- **Conflict:** `PHASE_11_VISUAL_QA.md` puts `VISUAL_STAGNATION` in the *"Advisory Warning"* row while `motionVisualQa.ts:909` already enforces it as a blocking `severity: 'error'` (only skipped when `holdJustification` is provided—note: verify whether `motionVisualQa.ts` currently honors `holdJustification`; checking `motionVisualQa.ts` shows `holdJustification` is checked on scenes/notes, so downgrading `VISUAL_STAGNATION` to warning would weaken an existing blocking gate!).
- **Resolution:** Keep `VISUAL_STAGNATION` in the **Hard Fail (`severity: 'error'`)** tier, with explicit `holdJustification` exemption preserved rather than weakening the severity.

### CON-09 — `PHASE_11_GOLDEN_STORIES.md` (`GS-09`) Contradicts `motionStyles.ts` Alias Resolution
- **Files Involved:** `PHASE_11_GOLDEN_STORIES.md` (`GS-09`), `PHASE_00_BASELINE_AUDIT.md` (Section 3.5), `OPEN_VISUAL_DEFECTS.md` (`DEF-013`) vs. `src/lib/motion/motionStyles.ts:560` & `src/lib/motion/motionStoryCatalog.ts:2631`.
- **Conflict:** `GS-09` expects `story-17-fake-message-steals-password` to render in `anime-noir-typography`, but `story-17` declares `recommendedStyleId: 'dark-noir-suspense'`, which `MOTION_STYLE_COMPATIBILITY_ALIASES` (`motionStyles.ts:560`) resolves to **`atmospheric-documentary`**.
- **Resolution:** Update `GS-09` to match the live resolved style (`atmospheric-documentary`), or explicitly document `anime-noir-typography` as a user-selected style override—never misattribute it to the catalog default.

### CON-10 — Conflicting Asset Counts & Nonexistent Presets Across Phase 0, 3, 7, 8, 9, and 11
- **Files Involved:** `PHASE_00_BASELINE_AUDIT.md`, `PHASE_03_2D_ASSET_DESIGN.md`, `PHASE_03_ASSET_BACKLOG.md`, `PHASE_07_ENVIRONMENT_LIBRARY.md`, `PHASE_08_MOTION_RECIPES.md`, `PHASE_09_GENRE_PROMPTS.md`, `PHASE_11_GOLDEN_STORIES.md`.
- **Conflict:** 8 nonexistent IDs (`everyday-mug`, `everyday-clock`, `food-bread`, `food-coffee`, `vehicle-bike`, `nature-sun`, `nature-flower`, `business-chart`) are tagged `[VERIFIED]` or listed as existing, contradicting `assetRegistry.ts:99-152` (52 presets ending at `technology-server`) and falsely claiming `P3-001` unlocks `food-bread` in `GS-12`.
- **Resolution:** Remove all 8 from existing counts and re-tag them `PROPOSED / UNREGISTERED` (or swap to real verified IDs: `food-bowl`, `food-apple`, `everyday-lamp`, `everyday-book`, `nature-tree`, `nature-wave`).

### CON-11 — GLTF Policy Contradiction (`2 MB` / `30k tris` / 2D Fallback vs. Implemented Manifest Contract)
- **Files Involved:** `PHASE_12_RELEASE_READINESS.md` Section 2 & `OPEN_VISUAL_DEFECTS.md` (`DEF-010`) vs. `src/lib/motion/motionGltfManifest.ts:34-46, 136-188`.
- **Conflict:** Docs state GLTF approval requires `status: 'approved'`, `<= 30,000` triangles, `<= 2 MB`, and a 2D fallback ID; live code enforces `reviewStatus: 'approved'`, `1 MiB–256 MiB` `memoryBudgetBytes`, `fallbackPrimitive: MotionThreePrimitive`, and SPDX format regex without triangle or 2 MB checks.
- **Resolution:** Separate implemented manifest schema checks from proposed stricter curation guidelines.

---

## 3. Missing Cross-Workstream Dependencies Identified

1. **Prompt String Sync Dependency (`server/motionAiDirector.ts:948`):** Phase 3 (`P3-001`) and Phase 9 depended only on `VALID_ILLUSTRATIONS` (`line 128`), missing the hardcoded prompt enum at `line 948` and `MotionThreePrimitiveEnum` at `motionAiTypes.ts:182-190`.
2. **Compiler `map-3d` vs `object-3d` Dependency:** Promoting `globe` or `terrain-map` in `assetRegistry.ts` (`AI_SUPPORTED_THREE_PRIMITIVES`) requires coordinating with `motionProductionCompiler.ts:420-425, 3506` so `globe` (an `object-3d` primitive) does not collide semantically with `globe-3d` (a `map-3d` map style).
3. **`drawEnvironmentLayer` Unused Config Fields (`motionNativePrimitives.ts:1421`):** Phase 7 & Phase 8 depend on wiring `MotionEnvironmentConfig.depthPlane` (`motionTypes.ts:345`) and `atmosphereDensity` (`motionTypes.ts:347`)—which already exist in TypeScript types but are ignored at runtime—before camera-coupled 3-plane parallax can work.
4. **Audio-Bearing Golden Parity Fixture Dependency:** Phase 11's `AUTO-04` (`ffprobe` audio stream & RMS check) cannot run on the 6 existing `MOTION_GOLDEN_VIDEO_FIXTURES` because all 6 fixtures have empty `audioTracks: []`; a dedicated narrated/audio-track fixture must be added first.
5. **Pre-Existing Live Codebase Mismatch (`scenes.max(10)` vs `sceneTarget` up to `24`):** `server/motionAiDirector.ts:928` can request up to `24` scenes for a 180s brief (`180 / 12 = 15`), while `MotionAiStoryboardSchema` (`motionAiTypes.ts:331`) enforces `.max(10)`. Engineering must align these bounds before supporting 120–180s golden stories.
