# Phase 12 — Release Readiness, Governance & Rollout Plan

**Baseline Audited:** `main` workspace snapshot (17 December 2026)  
**Git / Live CI Disclosure:** `.git` metadata and live GitHub Actions API status (including CI run `#2643`) are not accessible from this workspace sandbox; live commit SHA and current CI check status MUST be verified directly by the engineering / release owner prior to any release decision.  
**Authoritative Roadmap:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`  
**Honesty Mandate:** Every capability below is classified strictly by live source-code observation and verified evidence — never conflating `Implemented in Source`, `CI Verified`, `Visually Accepted`, `Experimental`, `Proposed`, or `Unsupported`.

---

## 1. Honest Capability Status Matrix (As of 17 December 2026)

| Capability | Status | Exact Source / Evidence Qualification |
| :--- | :--- | :--- |
| **Unified Asset Registry & Fail-Closed Resolver (Phases 1–2)** | **Implemented in Source** | `src/lib/motion/assetRegistry.ts` & `src/lib/motion/assetResolver.ts` live. Resolver is strictly **fail-closed** (`resolved: false`, `reason: 'unknown-asset'` unless an explicit registered `fallbackId` is provided). Minor `'animals'` category tag reconciliation (`DEF-011`) pending. |
| **52 Procedural 2D Illustrations & Dynamic AI Registry Sync** | **Implemented in Source (Live CI Pending)** | All 52 presets draw in `src/lib/motion/motionCutoutLibrary.ts` and are registered in `assetRegistry.ts:99–152`. **`DEF-001` RESOLVED IN SOURCE:** `server/motionAiDirector.ts:129–145, 952` now dynamically derives `VALID_ILLUSTRATIONS` (all 52) and `VALID_3D_VISUALS` (7 AI-selectable 3D primitives + `'globe-3d'` legacy alias + `'none'`) from `assetRegistry.ts`, locked by `src/lib/motion/motionAiProduction.test.ts:52–75`. Live CI confirmation (e.g., run `#2643`) still required before marking CI Verified. |
| **48 New Multi-Genre 2D Assets (Phase 3 Design + 12 SVG Concepts)** | **Proposed (`PROPOSED / UNREGISTERED`)** | Full specifications in `PHASE_03_2D_ASSET_DESIGN.md` & `PHASE_03_ASSET_BACKLOG.md`; **12 validated standalone SVG source concepts** delivered in `docs/gemini-motion-studio/svg-concepts/` (`Source created — engineering integration pending`); 36 additional Tier 2/3 specs ready for engineering implementation. Zero files added to `motionCutoutLibrary.ts` or `assetRegistry.ts`. |
| **Character System (Phase 4 — 4 styles, 5 profiles, 17 poses, 11 expressions)** | **Implemented — Visual Acceptance OPEN** | Magnifier grip & parcel handoff palm layering fixed (historical CI `#50075751858`); portrait `2700ms` recovery (`DEF-014`) & DPR 1 / 1.5 / 2 human visual review remain open. |
| **15 Native Three.js 3D Primitives (Phase 5)** | **Implemented — Partial AI & Fallback** | 15 primitives registered (7 `aiSelectable: true`, plus `'globe-3d'` legacy alias). `product-headphones-over-ear` implemented (`aiSelectable: false` pending full 360° & 2D fallback visual review); 12/15 currently lack 2D WebGL fallback approximations (`browserWebglFallback: 'unavailable'`). |
| **11 Lighting Rigs, 4 Scene Compositions, 12-Asset 3D Starter Collection, Deterministic Turntable, Beat 3D Behaviors** | **Implemented in Source** | `motionSceneComposition.ts`, `motionThreeStarterCollection.ts`, `motionThreeTurntable.ts`, `motionThreeTextures.ts`, and `MotionAiVisualBeatSchema.threeAnimationBehaviors` (`orbit\|float\|rotate\|pulse\|path-follow\|entrance\|exit\|explode`, tested in `motionAiProduction.test.ts:77–96`) are live. Historical turntable fixture passed SSIM > 0.95 (CI `#50153327609`). |
| **Curated / Imported GLB/GLTF Pipeline (Phase 6)** | **Experimental (Infra Live, 0 Binaries)** | `motionGltfManifest.ts` schema validation (`reviewStatus: 'pending'\|'approved'\|'rejected'`, `memoryBudgetBytes` 1–256 MiB, `fallbackPrimitive: MotionThreePrimitive`, SPDX regex `^[A-Za-z0-9.+-]{2,80}$`) is live; **0 third-party binaries currently populated** in controlled storage. |
| **12 Existing Environment Presets** | **Implemented (Single-Pass Composite)** | `drawEnvironmentLayer` (`motionNativePrimitives.ts:1415–1760`) renders 12 procedural backdrops in a single composite pass; `depthPlane` and `atmosphereDensity` exist on `MotionEnvironmentLayer` (`motionTypes.ts:345, 347`) but are currently unused at render time. |
| **26 Staged 3-Plane Environments & 12 Set-Dressing Families (Phase 7)** | **Proposed (`PROPOSED / UNREGISTERED`)** | Specified in `PHASE_07_ENVIRONMENT_LIBRARY.md` & `PHASE_07_SET_DRESSING.md`. |
| **40 Motion & Camera Recipes + 6 Turntable Creative Presets (Phase 8)** | **Proposed (`PROPOSED / UNREGISTERED`)** | Specified in `PHASE_08_ANIMATION_AND_CAMERA.md` & `PHASE_08_MOTION_RECIPES.md`, mapped onto existing `motionThreeTurntable.ts` and beat-level `threeAnimationBehaviors`. |
| **Whole-Story Gemini Visual Director, 24 Genres & `dataProvenance` Gate (Phase 9)** | **Proposed (`PROPOSED / UNREGISTERED`)** | Extends existing `creativeVision` and `productionBible` (`motionAiTypes.ts:294–330`) with 24 genre modules and `dataProvenance`. Flags live mismatch: `server/motionAiDirector.ts:932` computes `sceneTarget` up to `24` while `MotionAiStoryboardSchema` (`motionAiTypes.ts:331`) still caps `.max(10)`. |
| **16-Dimension Visual Diversity Scorer & 13 Test Scenarios (Phase 10)** | **Proposed (`PROPOSED / UNREGISTERED`)** | Live compiler enforces `VISUAL_STAGNATION` (`severity: 'error'`) and warning-only `LOW_SCENE_VARIETY`; 16-dimension soft-penalty scorer (`PROPOSED THRESHOLDS`) and 13 regression test scenarios specified in `PHASE_10_*.md`. |
| **Browser Preview, Browser WebM (Mediabunny) & Server Chromium MP4** | **Implemented — Audio, Cadence & License Checks Open** | Live CI export parity gate enforces `overallSsim >= 0.90` / `fifthPercentileFrameSsim >= 0.82` across 6 silent fixtures (`0.9579–0.9672` logged on 4 character fixtures; historical CI `#50153327609`). Target audio specs: **48 kHz AAC** (MP4) and **48 kHz Opus** (WebM). `ffprobe` audio-stream assertion (`DEF-002`), VP9 cadence check (`DEF-012`), and **`mediabunny` MPL-2.0 license review** remain open. |
| **Browser WebM Embedded `<video>` Audio & WebGL-Unavailable 3D Export** | **Unsupported (Fail-Closed by Design)** | Browser WebM export intentionally **fails closed** (refuses to encode) for: (a) unmuted embedded `<video>` clips (`2b58d613`), and (b) visible 3D layers when native WebGL is unavailable (`docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md:1356, 1363`), routing users to **Server Chromium MP4**. |
| **WebGL Context-Loss Recovery E2E** | **Implemented (Runtime-Conditional)** | `e2e/motion-three-webgl-recovery.spec.ts` probes WebGL availability at runtime and skips only if `!result.webglAvailable` or `!extension` (`WEBGL_lose_context`). Tests imported GLTF context-loss recovery (not forced no-WebGL 2D fallback rendering). |

---

## 2. Licensing, Provenance & Asset Governance Rules

### 2.1 First-Party Procedural 2D, SVG Concepts & Native Three.js Code
- 100% original project code and geometry; zero external license obligations.
- Never include trademarked brand logos, copyrighted characters, or restricted emblems (use neutral humanitarian, clinical, transit, and retail iconography).
- All standalone SVG source concepts under `docs/gemini-motion-studio/svg-concepts/` are validated static XML with explicit `viewBox`, zero `<script>`, zero `<foreignObject>`, zero inline event handlers, and zero external URLs.

### 2.2 Third-Party Dependency License Compliance (Pre-Release Mandatory)
- **`mediabunny` (MPL-2.0):** As documented in `MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md:119`, `mediabunny` is licensed under **MPL-2.0**. Before production release, legal/engineering review MUST confirm MPL-2.0 file-level compliance obligations (notice attribution, unmodified distribution or source disclosure if any MPL-covered files are modified).

### 2.3 Curated / Imported GLB/GLTF Assets (Phase 6) — Implemented Code vs. Proposed Curation Policy
Distinguish strictly between what `src/lib/motion/motionGltfManifest.ts` currently enforces in code and what editorial curation policy requires before flipping `reviewStatus: 'approved'`:

| Governance Requirement | Enforcement Layer | Exact Rule |
| :--- | :--- | :--- |
| Manifest approval gate | **Implemented in Code** (`motionGltfManifest.ts`) | Entry must have `reviewStatus === 'approved'` (`'pending' \| 'approved' \| 'rejected'`). |
| Memory budget bounds | **Implemented in Code** (`motionGltfManifest.ts`) | `memoryBudgetBytes` validated within `1 MiB – 256 MiB`. |
| Fallback primitive typing | **Implemented in Code** (`motionGltfManifest.ts`) | `fallbackPrimitive` must be a valid `MotionThreePrimitive`. |
| SPDX license format | **Implemented in Code** (`motionGltfManifest.ts`) | SPDX string matches `^[A-Za-z0-9.+-]{2,80}$`. |
| Approved license allowlist | **Proposed Curation Policy** (not yet enforced in code) | Permit only `CC0-1.0`, `MIT`, or `Apache-2.0` with verified `licenseUrl`, `sourceUrl`, immutable commit hex `revision`, `author`, `retrievedAt`, and named human `reviewer`. Exclude trademark-risk samples (e.g., `CesiumMan`). |
| Geometry & download caps | **Proposed Curation Policy** (not yet enforced in code) | Cap at `<= 30,000` triangles and `<= 2 MB` compressed binary size; pair with a deterministic 2D fallback preset ID when promoted to `aiSelectable: true`. |

### 2.4 Governed Generated Media (When Used)
- Never inject unverified external hotlink URLs into storyboards or exported renders.
- Any generated static texture/image asset must pass aspect-ratio framing, legibility contrast, and local storage persistence checks before entering Preview, WebM, or MP4 pipelines.

---

## 3. Graceful Fallback & Resilience Requirements

Motion Studio MUST degrade predictably without blank frames, uncaught exceptions, or silent visual corruption:

1. **No WebGL / Lost WebGL Context (Preview vs. Browser WebM):**
   - **Interactive Preview:** Shows diagnostic/fallback rendering cleanly without crashing. Every newly promoted `aiSelectable: true` 3D primitive should provide a deterministic stylized 2D Canvas approximation (`browserWebglFallback: 'approximation'`) or pair with `scene.visualFallbackIntent.fallbackIllustrationPreset`.
   - **Browser WebM Export:** Intentionally **fails closed** when visible 3D layers require WebGL and native WebGL is unavailable (`docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md:1356, 1363`), guiding the user to **Server Chromium MP4**.
2. **No Gemini API Key / Rate Limit / Manual Mode:**
   - Manual Motion Studio authoring, all 20 curated stories, all procedural 2D/3D assets, sound/FX presets, and export pipelines must remain 100% functional offline without any AI key.
3. **Unmuted Embedded `<video>` Audio in Browser WebM:**
   - Maintain fail-closed guard (`2b58d613`) with clear user guidance to export via **Server Chromium MP4**.
4. **Unknown / Future Asset IDs in Saved Projects (Fail-Closed Resolver):**
   - Preserve `src/lib/motion/assetResolver.ts` **fail-closed behavior**: unknown asset IDs resolve deterministically to `{ resolved: false, reason: 'unknown-asset' }` unless the caller explicitly provides a registered `fallbackId` (or the AI Director normalizer supplies an explicit `visualFallbackIntent.fallbackIllustrationPreset` validated against `assetRegistry.ts`).
   - **Never** add silent tag-similarity substitution inside `assetResolver.ts` or the renderer; renderers must handle unresolved IDs safely via explicit fallback or visible diagnostic placeholder without throwing runtime errors.

---

## 4. Dual Acceptance Gates — Technical Production vs. Creative Acceptance

Release requires **both** independent sign-off tracks to pass. Passing technical CI alone does NOT grant Creative Acceptance, and creative approval of specs does NOT substitute for CI verification.

### Track A — Technical Production Acceptance (Engineering / Release Owner)
- [ ] **TECH-01 (Live Git & CI Verification):** Confirm latest `main` commit SHA and verify current GitHub Actions status (including run `#2643` and all subsequent runs) are green with zero failing/pending required checks.
- [ ] **TECH-02 (Standard Build & Quality Suite):** Confirm clean passes for `npm audit`, `npm run typecheck`, `npm run build`, `npm run check:bundle`, `npm test`, `npm run test:motion-export-parity`, and `npm run test:e2e`.
- [ ] **TECH-03 (`DEF-001` Registry Sync CI Verification):** Confirm `src/lib/motion/motionAiProduction.test.ts:52–75` (dynamic `VALID_ILLUSTRATIONS` = 52 and `VALID_3D_VISUALS` = 7 + `'globe-3d'` + `'none'`) passes in live CI.
- [ ] **TECH-04 (`DEF-002` & `DEF-012` Audio + Cadence `ffprobe`):** Verify via `ffprobe` on rendered `9:16` (`1080×1920`) and `16:9` (`1920×1080`) exports:
  - Server Chromium MP4 contains valid non-silent **48 kHz AAC** audio stream (`streams.audio >= 1`).
  - Browser WebM contains valid non-silent **48 kHz Opus** audio stream (`streams.audio >= 1`).
  - Frame cadence meets `max_frame_delta <= 1.5 / fps` with zero stalled segments.
- [ ] **TECH-05 (Export Parity SSIM):** Maintain live CI gate (`overallSsim >= 0.90`, `fifthPercentileFrameSsim >= 0.82`) across all parity fixtures; track proposed tightening (`> 0.95` / `> 0.90`) once audio-bearing and layered-environment fixtures are added.
- [ ] **TECH-06 (`mediabunny` MPL-2.0 License Check):** Complete and record MPL-2.0 license compliance review before public deployment.
- [ ] **TECH-07 (Scene Count Contract Alignment):** Resolve the live mismatch between `server/motionAiDirector.ts:932` (`sceneTarget` up to `24`) and `MotionAiStoryboardSchema` (`motionAiTypes.ts:331`, `.max(10)`).
- [ ] **TECH-08 (Zero Cross-Studio Regressions):** WhatsApp Studio and all other studios pass full E2E regression tests untouched.

### Track B — Creative & Visual QA Acceptance (Creative Lead + Human Review)
- [ ] **CREA-01 (`DEF-003` `dataProvenance` Gate):** `dataProvenance` guard strips/converts ungrounded numeric gauges; Biafran War benchmark (`GS-01`) verified with `0` unexplained percentages and `0` generic depth zones.
- [ ] **CREA-02 (`DEF-006` & `DEF-017` `9:16` Safe Zones & Vertical Stacks):** Compiler enforces `9:16` Reels/TikTok safe zones (`y: 13%–79%`, `x: 8%–86%`) and vertical stacked comparisons; `0` blocking `TEXT_FOCAL_COLLISION` defects across Golden Suite.
- [ ] **CREA-03 (Phase 4 & 5 Visual Sign-Off):** Portrait `2700ms` magnifier recovery (`DEF-014`) fixed; DPR `1 / 1.5 / 2` character checks passed; `product-headphones-over-ear` 360° & 2D fallback visually approved (`DEF-015`) before flipping `aiSelectable: true`.
- [ ] **CREA-04 (Phase 10 Diversity & Continuity):** 16-dimension `motionDiversityScorer` active; 5-genre cross-video batch similarity `< 0.45` (`PROPOSED THRESHOLD`); continuity guard passes (`Scenario 2`); `VISUAL_STAGNATION` remains `severity: 'error'`.
- [ ] **CREA-05 (Phase 11 Human Visual Sign-Off on 12 Golden Stories):** Minimum `10/12` (target `12/12`) Golden Stories pass `>= 80/100` (mean `>= 85/100`, `PROPOSED THRESHOLD`) on real rendered PNG frame strips + full MP4/WebM playback, with **0 P0 defects** across all 11 defect categories. *(All 12 golden stories are currently `HOLD`.)*

---

## 5. Known Limitations, Risks & Safe Rollout / Rollback Strategy

### Key Delivery Risks & Mitigations
| Risk | Likelihood | Impact | Mitigation |
| :--- | :---: | :---: | :--- |
| Trying to build all 48 Phase 3 2D assets + 26 Phase 7 environments + 40 Phase 8 recipes at once stalls release | High | High | **Strict Wave Gating:** Ship `P3-001` (already live in source — unlocks 30 existing 2D assets immediately) + Tier 1 batch (16 2D assets, starting with the 12 SVG source concepts in `svg-concepts/`) + Wave 1 (8 layered environments) first; roll Tier 2/3 & Wave 2–3 iteratively. |
| 3D primitives without 2D WebGL fallbacks fail in WebGL-less Preview or force WebM fail-closed | Medium | High | Keep any 3D primitive with `browserWebglFallback: 'unavailable'` paired with an explicit `visualFallbackIntent.fallbackIllustrationPreset` in AI plans, and prioritize 2D approximations before promoting new 3D IDs to `aiSelectable: true`. |
| Aggressive diversity penalties hurt narrative accuracy or break character identity | Medium | High | Enforce hard `semanticRelevance >= 0.55` pre-filter (`PROPOSED THRESHOLD`) + `0.00` penalty on `isContinuityProtected` entities + capped `<= 0.22` soft penalty (`PHASE_10_SCORING_PROPOSAL.md`). |
| Phase 6 GLTF third-party binaries fail license/visual QA late in cycle | Medium | Low | Keep Phase 6 binaries strictly behind `reviewStatus === 'approved' && aiSelectable === true`; release succeeds cleanly on procedural 2D + native Three.js without blocking on external GLBs. |
| `sceneTarget` (up to `24`) vs `scenes.max(10)` mismatch causes runtime schema rejections on long-duration briefs | High | Medium | Resolve `TECH-07` before enabling expanded long-form AI generation. |

### Safe Staged Rollout & Instant Rollback Plan
1. **Staged Feature Flags (Server & Registry):**
   - `MOTION_AI_DYNAMIC_REGISTRY_SYNC=true` (live in source; keep enabled once CI passes).
   - `MOTION_AI_WHOLE_STORY_DIRECTOR=true` (governs extended `creativeVision` & `productionBible` fields, `dataProvenance`, 24-genre prompts, and Phase 10 16-dimension diversity repair).
   - Per-asset `aiSelectable: boolean` flags in `assetRegistry.ts` allow instant per-asset disable without reverting an entire release.
2. **Instant Rollback Procedure:**
   - If a newly integrated 2D asset, environment world, or 3D primitive exhibits visual defects post-release, flip its `aiSelectable` flag to `false` (zero breakage for saved projects because `status` remains `'available'`).
   - If the upgraded Phase 9/10 director causes prompt or diversity regressions, toggle `MOTION_AI_WHOLE_STORY_DIRECTOR=false` to fall back cleanly to the baseline normalizer while keeping dynamic registry sync intact.
3. **Zero Saved-Project Migration Risk:**
   - All proposed schema additions (extensions to `creativeVision` & `productionBible`, `dataProvenance`, `focalAnchor`, `recipeId`, `lightingPreset`, `visualFallbackIntent`) are strictly optional; legacy `'globe-3d'` and `'none'` remain accepted, leaving all existing saved projects and curated stories 100% playable across rollout or rollback.
