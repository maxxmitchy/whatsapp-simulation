# Motion Studio — Corrected Seven-Day Production Readiness Execution Plan

**Revision:** v2 (Corrected following Independent Source-Verification Audit on 17 December 2026 — see `INDEPENDENT_VERIFICATION_REPORT.md`, `DOCUMENTATION_CONTRADICTIONS.md`, and `UNVERIFIED_RELEASE_CLAIMS.md`)  
**Working Branch:** `main` (`maxxmitchy/whatsapp-simulation`)  
**Controlling Roadmap:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`

### Key Corrections Applied From v1 Plan
1. **Separated Concurrent Track 1 (Engineering Phases 4–6) from Track 2 (Phases 3 & 7–11 Handoffs):** Aligns with the roadmap's explicit non-blocking parallel rule (*"Phase 4 visual acceptance remains open and must not block Phase 5/6 implementation"*).
2. **Corrected Day 1 `P3-001` Allowlist Scope:** Explicitly syncs BOTH `server/motionAiDirector.ts:128-133` (`VALID_ILLUSTRATIONS`) AND `server/motionAiDirector.ts:948` (prompt string), **preserves `'globe-3d'` and `'none'` verbatim** (removing the breaking `'globe-3d' -> 'globe'` conversion), and syncs `MotionThreePrimitiveEnum` (`motionAiTypes.ts:182-190`) when new 3D primitives become `aiSelectable`.
3. **Corrected File Targets & Taxonomy:** Targets **`src/lib/motion/motionCutoutLibrary.ts`** (not `motionAssets.ts`) for procedural 2D drawing and restricts all new 2D assets strictly to the 19 canonical `MOTION_ASSET_TAXONOMY` categories in `src/lib/motion/assetRegistry.ts:77-97`.
4. **Corrected Schema Extension Path:** Extends existing `creativeVision` and `productionBible` in `src/lib/motion/motionAiTypes.ts:294-330` instead of adding a competing `storyTreatment` object, and includes resolving the live `scenes.max(10)` (`motionAiTypes.ts:331`) vs `sceneTarget` up to `24` (`server/motionAiDirector.ts:928`) mismatch.
5. **Scoped Realistic 7-Day Asset Volume & Added Missing CI/License Gates:** Scopes the 7-day 2D/environment sprint to an achievable core batch (8–10 highest-leverage Tier 1 2D assets + wiring `depthPlane`/`atmosphereDensity` + 4 Wave 1 environments), adds MPL-2.0 Mediabunny license review, and lists the actual CI gates (`npm run typecheck`, `npm run build`, `npm run check:bundle`, `npm test`, `npm run test:motion-export-parity`, `npm run test:e2e`).

---

## 1. Strict Dual-Track Ownership Boundary (Zero Overlap)

| Track | Roadmap Phases | Owner | Non-Blocking Rule |
| :--- | :--- | :--- | :--- |
| **Track 1 (Ongoing Independent Engineering)** | **Phases 4, 5, 6** | Engineering Agent (Exclusive) | Continues concurrently: portrait `2700ms` magnifier recovery (`DEF-014`), DPR 1/1.5/2 evidence, `product-headphones-over-ear` 360° + 2D fallback review (`DEF-015`), 2D approximations for `aiSelectable` 3D primitives (`DEF-005`), and optional CC0 GLB curation (`DEF-010`). Never blocked on Track 2. |
| **Track 2 (Handoff Implementation)** | **Phases 3, 7, 8, 9, 10, 11** | Engineering Agent (Executing Verified Specs) | Absorbs prioritized P0/P1 handoffs below without duplicating Phase 4–6 code, without modifying existing story scripts/narration, and without weakening fail-closed Phase 2 rules. |
| **Track 3 (Creative QA & Verification)** | **Phases 0, 3, 7–12 Docs & Visual Review** | Gemini Creative Intelligence | Specifications & verification audits complete in `docs/gemini-motion-studio/`. Human visual sign-off occurs ONLY against real exported PNGs/WebM/MP4 on Days 6–7. |

---

## 2. Corrected Day-by-Day Execution Plan (Days 1–7)

### Day 1 — P0 AI Allowlist Unlock & Schema Integrity (Zero New Art Required)
- **Track 2 Engineering Tasks:**
  1. **`P3-001` (Fixed Scope):** Export `getAiSelectableIllustrationIds()` and `getAiSelectableThreePrimitiveIds()` from `src/lib/motion/assetRegistry.ts`. Update **`server/motionAiDirector.ts:128-133`** (`VALID_ILLUSTRATIONS`), **`server/motionAiDirector.ts:138-141`** (`VALID_3D_VISUALS` = registry 3D AI-selectable **union `['globe-3d', 'none']`**), and **`server/motionAiDirector.ts:948`** (Gemini prompt enum lists). Keep `'globe-3d'` and `'none'` untouched for `MotionAiScenePlanSchema` (`motionAiTypes.ts:258`) and `motionProductionCompiler.ts:3506`. **Immediately unlocks all 30 already-built Phase 3 2D presets (`person-presenter` through `technology-server`)!**
  2. **`P3-002` (`DEF-011`):** Add backward-compatible `secondaryCategories?: MotionAssetCategory[]` on **`MotionAssetDescriptor`** (`assetRegistry.ts:57`) tagging all 6 `animal-*` presets with `'animals'` without breaking `category: 'nature'` or `inspectMotionAssetRegistry`.
  3. **Schema Bounds & Legacy Style Audit:**
     - Align `server/motionAiDirector.ts:928` (`sceneTarget` up to `24`) with `MotionAiStoryboardSchema.scenes` (`motionAiTypes.ts:331`, currently `.min(5).max(10)`).
     - Confirm curated catalog compilation persists canonical resolved IDs (`resolveMotionStyleId` via `MOTION_STYLE_COMPATIBILITY_ALIASES` in `motionStyles.ts:557-562`, noting `dark-noir-suspense -> atmospheric-documentary`) into `project.aiMeta` so `motionVisualQa.ts:594` does not emit spurious `STYLE_METADATA_UNRESOLVED` warnings.
- **Day 1 Verification Gate:** `npm run typecheck && npm test` pass, including a new `server/motionFidelity.test.ts` test proving 52/52 2D presets survive normalization AND `'globe-3d'` / `'none'` remain valid.

### Day 2 — Phase 9 Whole-Story Director & Anti-Hallucination Gate
- **Track 2 Engineering Tasks:**
  1. Extend existing **`MotionAiCreativeVisionSchema`** and **`productionBible`** (`src/lib/motion/motionAiTypes.ts:294-330`) additively with optional `genre`, `requiresHumanCast`, `verifiedNumbers`, `heroObjects`, `recurringEnvironments`, and `antiClichéGuardrail` (no duplicate `storyTreatment` object). Add optional `dataProvenance`, `visualFallbackIntent`, `lightingPreset`, `focalAnchor`, and `recipeId` to `MotionAiScenePlanSchema` / `MotionAiVisualBeatSchema`.
  2. Integrate genre-specific prompt guidance (`PHASE_09_GENRE_PROMPTS.md`) into `server/motionAiDirector.ts`.
  3. Implement deterministic `dataProvenance` guard (`DEF-003`) stripping/demoting ungrounded numeric gauges (`31% -> 94%`) and generic depth-zone cutaways, plus `requiresHumanCast` presence enforcement (`DEF-007`). Keep `assetResolver.ts` strictly fail-closed at render time (semantic matching runs ONLY inside `server/motionAiDirector.ts` normalization with explicit diagnostics).
- **Day 2 Verification Gate:** Unit tests verify Biafran War fixture produces `0` ungrounded numeric gauges and `>= 1` grounded human character scene; legacy storyboards compile unchanged.

### Day 3 — Core 2D Asset Batch (8–10 Assets) & `9:16` Layout Safety
- **Track 2 Engineering Tasks:**
  1. Implement the highest-leverage **8–10 Tier 1 procedural 2D illustrations** inside **`src/lib/motion/motionCutoutLibrary.ts`** (NOT `motionAssets.ts`) and register them in `src/lib/motion/assetRegistry.ts` using **only canonical `MOTION_ASSET_TAXONOMY` categories** (`person-pharmacist`, `health-blister-pack`, `health-kidney-nephron`, `health-brain-synapse`, `retail-barcode-scanner`, `tech-qr-matrix`, `aero-wing-airfoil`, `energy-solar-array`, `urban-storm-drain`, `history-vintage-radio`).
  2. Implement `9:16` Reels/TikTok safe-column slot clamping (`y: 13%–79%`, `x: 8%–86%`), automatic vertical stacking for `comparison-split`, and vertical `timeline-ribbon` inside `src/lib/motion/motionProductionCompiler.ts` (`DEF-006`, `DEF-017`).
  3. Add subtle floor contact shadow ellipse for grounded characters in `src/lib/motion/motionNativePrimitives.ts` (`DEF-018`).
- **Day 3 Verification Gate:** `inspectMotionAssetRegistry()` reports `0` diagnostics (`0` `unknown-category`); contact-sheet PNGs reviewed on light and dark backgrounds; `story-01` (`GS-02`) compiles in `9:16` with `0` `TEXT_FOCAL_COLLISION`.

### Day 4 — Phase 7 Environment Depth Wiring (Wave 1: 4 Worlds) & Phase 8 Core Recipes
- **Track 2 Engineering Tasks:**
  1. Wire the existing unused `MotionEnvironmentConfig.depthPlane` (`motionTypes.ts:345`) and `atmosphereDensity` (`motionTypes.ts:347`) inside `drawEnvironmentLayer` (`src/lib/motion/motionNativePrimitives.ts:1421-1760`) to support camera-coupled 3-plane parallax (`far` / `mid` / `fore`) and `stageBaselineY` grounding.
  2. Ship **Wave 1 (4 high-leverage worlds)**: `env-pharmacy-dispensary`, `env-home-kitchen`, `env-clean-energy-yard`, `env-civic-plaza`, plus 2–4 additive `motionSceneComposition.ts` presets (`warm-domestic`, `sunlit-nature`, `bright-education`, `marine-depth`). (Defer remaining 20 environments cleanly to Post-7-Day Wave 2).
  3. Implement `src/lib/motion/motionRecipes.ts` wiring the core deterministic recipes (`focalAnchor` push/punch-in, turntable pause, streamline flow, day-to-dusk shift, solemn pull-out) onto existing engine primitives.
- **Day 4 Verification Gate:** Deterministic frame parity verified on new environments and recipes; no visual regression in the 12 legacy environment presets.

### Day 5 — Phase 10 Visual Diversity Scorer & Audio/Cadence `ffprobe` Harness
- **Track 2 Engineering Tasks:**
  1. Implement `src/lib/motion/motionDiversityScorer.ts` (`PHASE_10_SCORING_PROPOSAL.md`) with 14-dimension visual fingerprint, continuity protection (`0.00` penalty on locked entities/contiguous locations), soft repetition decay (`<= 0.22`), and deterministic `visualVariationSeed`. Add all 6 regression tests from `PHASE_10_TEST_SCENARIOS.md`.
  2. Extend `e2e/motion-export-parity.spec.ts` (or add a dedicated export-integrity spec) with:
     - **1 narrated/audio-bearing golden fixture** probing `streams.audio >= 1` and non-silent audio level (`DEF-002`, verifying both Mediabunny 48 kHz Opus WebM and Server 48 kHz AAC MP4).
     - **`ffprobe -show_packets` cadence check** asserting monotonic timestamps and bounded packet deltas (`DEF-012`) on real exported WebM and MP4 files.
  3. Complete **MPL-2.0 license obligations review** for `mediabunny` (`docs/MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md:119`).
- **Day 5 Verification Gate:** All 6 diversity unit tests pass; `ffprobe` audio & VP9/H.264 cadence assertions pass on real exported files in CI.

### Day 6 — Full 12-Genre Golden Suite Rendering & Human Visual QA
- **Track 1 + Track 2 + Track 3 Joint Run:**
  1. Generate and export Browser Preview PNG strips, Browser WebM, and Server Chromium MP4 for the **12 Golden Stories (`GS-01`–`GS-12`)** in `9:16` and `16:9` (fixing `GS-09` style expectation to `atmospheric-documentary` per `motionStyles.ts:560`, and using 5 scenes for `GS-05` headphones).
  2. Record actual Track 1 (Phases 4, 5, 6) status: promote `product-headphones-over-ear` to `aiSelectable: true` ONLY if full 360° + 2D fallback PNG inspection passes AND `MotionThreePrimitiveEnum` (`motionAiTypes.ts:182-190`) is updated in lockstep.
  3. Execute human visual review against the 20-Point Protocol (`PHASE_11_VISUAL_QA.md`), logging every defect with the YAML defect template and populating `PHASE_11_ACCEPTANCE_SCORECARD.md` strictly with real artifact evidence and commit SHAs.
- **Day 6 Verification Gate:** Complete human scorecard ledger; all P0/P1 visual defects triaged.

### Day 7 — Defect Closure, Full CI Lock & Honest Release Sign-Off
- **Engineering & Release Gate:**
  1. Close all P0 and release-blocking P1 defects; **visually re-inspect freshly rendered PNGs/MP4s** for every fix (never sign off from code inspection alone).
  2. Run the complete verified CI matrix (`.github/workflows/ci.yml`):
     - `npm audit`
     - `npm run typecheck`
     - `npm run build`
     - `npm run check:bundle`
     - `npm test`
     - `npm run test:motion-export-parity` (with Firebase emulators)
     - `npm run test:e2e` (confirming **zero regressions in WhatsApp Studio** and all other studios)
  3. Sign off `PHASE_12_RELEASE_READINESS.md` Go/No-Go checklist, explicitly classifying every shipped capability as **Implemented / Tested / Visually Accepted** and cleanly documenting **Deferred** items (remaining Tier 1/2/3 2D assets, Wave 2 environments, additional Phase 6 curated GLBs, and unimplemented `<= 30k` triangle / `<= 2 MB` GLTF validators).

---

## 3. Master Prioritized Engineering Handoff Backlog (Verified & Corrected)

| Order | Item | Target Files (Verified) | Priority | Effort | Notes |
| :-: | :--- | :--- | :---: | :---: | :--- |
| **1** | Dynamic `VALID_ILLUSTRATIONS` (line `128` + prompt line `948`) & `VALID_3D_VISUALS` (preserving `'globe-3d'` & `'none'`) | `src/lib/motion/assetRegistry.ts`, `server/motionAiDirector.ts`, `src/lib/motion/motionAiTypes.ts`, `server/motionFidelity.test.ts` | **P0** | S | Immediately unlocks 30 existing 2D assets |
| **2** | Audio-bearing fixture + `ffprobe` audio & VP9 packet-cadence CI check + Mediabunny MPL-2.0 review | `e2e/motion-export-parity.spec.ts` (or new spec), `src/lib/motion/motionVideoExporter.ts` | **P0** | M | Closes `DEF-002` & `DEF-012` with real `ffprobe` evidence |
| **3** | Extend `creativeVision`/`productionBible` + `dataProvenance` guard + 18-genre prompts + `scenes.max(10)` vs `24` fix | `src/lib/motion/motionAiTypes.ts`, `server/motionAiDirector.ts`, `src/lib/motion/motionProductionCompiler.ts` | **P1** | M | Eliminates fake gauges (`DEF-003`) & human-less docs (`DEF-007`) |
| **4** | `9:16` safe-column clamping + vertical stacked splits + contact shadows | `src/lib/motion/motionProductionCompiler.ts`, `src/lib/motion/motionNativePrimitives.ts` | **P1** | M | Closes `DEF-006`, `DEF-017`, `DEF-018` |
| **5** | Core 8–10 Tier 1 procedural 2D assets (canonical taxonomy) + `animals` secondary tag (`P3-002`) | `src/lib/motion/motionCutoutLibrary.ts`, `src/lib/motion/assetRegistry.ts`, `src/lib/motion/motionAiTypes.ts` | **P1** | M–L | Zero `unknown-category` diagnostics |
| **6** | Wire `depthPlane`/`atmosphereDensity` + Wave 1 (4 environments) + 4 compositions | `src/lib/motion/motionNativePrimitives.ts`, `src/lib/motion/motionSceneComposition.ts`, `src/lib/motion/motionTypes.ts` | **P1** | M | Builds on existing `drawEnvironmentLayer` |
| **7** | `motionRecipes.ts` + `focalAnchor` parallax | New `src/lib/motion/motionRecipes.ts`, `src/lib/motion/motionCanvasEngine.ts` | **P1** | M | Extends existing behaviors & turntable |
| **8** | `motionDiversityScorer.ts` + 6 regression tests | New `src/lib/motion/motionDiversityScorer.ts`, `server/motionAiDirector.ts`, `src/lib/motion/motionVisualQa.ts` | **P1** | M | Preserves continuity while curbing monotony |
| **9** | Post-7-Day Wave 2: remaining 32+ 2D assets, 20 environments, raster collision/contrast checks, Phase 6 GLBs | Same modular registries & renderers | **P2/P3** | L | Explicitly deferred; feature-gated via `aiSelectable` |
