# Phase 12 — Release Readiness, Governance & Rollout Plan

**Baseline Audited:** `main` (17 December 2026)  
**Authoritative Roadmap:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`  
**Honesty Mandate:** Every capability below is classified strictly by live codebase and real verification evidence—never conflating `Implemented`, `Verified`, `Experimental`, `Proposed`, or `Unsupported`.

---

## 1. Honest Capability Status Matrix (As of 17 December 2026)

| Capability | Status | Exact Evidence / Qualification |
| :--- | :--- | :--- |
| **Unified Asset Registry & Resolver (Phases 1–2)** | **Implemented & Verified** | `assetRegistry.ts` & `assetResolver.ts` live; minor `'animals'` category tag fix (`DEF-011`) pending |
| **52 Procedural 2D Illustrations** | **Implemented (Partially Unlocked)** | All 52 draw in Canvas; **ONLY 22/52 currently reach AI Director** due to `DEF-001` hardcoded `VALID_ILLUSTRATIONS` |
| **42 New Multi-Genre 2D Assets (Phase 3 Design)** | **Proposed (`PROPOSED / UNREGISTERED`)** | Specified in `PHASE_03_2D_ASSET_DESIGN.md` & `PHASE_03_ASSET_BACKLOG.md`; not yet implemented in code |
| **Character System (Phase 4 — 4 styles, 5 profiles, 17 poses, 11 expressions)** | **Implemented — Visual Acceptance OPEN** | Magnifier grip & parcel handoff palm layering fixed (CI #50075751858); portrait `2700ms` recovery (`DEF-014`) & DPR 1/1.5/2 visual review open |
| **15 Native Three.js 3D Primitives (Phase 5)** | **Implemented — Partial AI & Fallback** | 7/15 `aiSelectable: true`; `product-headphones-over-ear` implemented (`aiSelectable: false` pending full rotation & 2D fallback review); 12/15 lack 2D WebGL fallback |
| **11 Lighting Rigs, 4 Scene Compositions, 12-Asset 3D Starter Collection, Deterministic Turntable** | **Implemented** | `motionSceneComposition.ts`, `motionThreeStarterCollection.ts`, `motionThreeTurntable.ts`, `motionThreeTextures.ts` landed; turntable fixture passed SSIM > 0.95 (CI #50153327609) |
| **Curated / Imported GLB/GLTF Pipeline (Phase 6)** | **Experimental (Infra Hardened, 0 Binaries)** | Governance/SPDX/immutable revision/fingerprinting complete; **0 third-party binaries currently populated** in controlled storage |
| **12 Flat Environment Presets** | **Implemented** | Single-plane Canvas backdrops live |
| **24 Staged 3-Plane Environments & Set-Dressing Clusters (Phase 7)** | **Proposed (`PROPOSED / UNREGISTERED`)** | Specified in `PHASE_07_ENVIRONMENT_LIBRARY.md` & `PHASE_07_SET_DRESSING.md` |
| **36 Motion & Camera Recipes + Focal Anchor Parallax (Phase 8)** | **Proposed (`PROPOSED / UNREGISTERED`)** | Specified in `PHASE_08_ANIMATION_AND_CAMERA.md` & `PHASE_08_MOTION_RECIPES.md` (extends live behaviors/turntable) |
| **Whole-Story Gemini Visual Director + `dataProvenance` Gate (Phase 9)** | **Proposed (`PROPOSED / UNREGISTERED`)** | Baseline Gemini director implemented; `storyTreatment`, `dataProvenance`, 18-genre modules, and dynamic registry sync specified for engineering |
| **14-Dimension Visual Diversity Scorer (Phase 10)** | **Proposed (`PROPOSED / UNREGISTERED`)** | Warning-only `LOW_SCENE_VARIETY` implemented; soft-penalty diversity scorer & session memory specified |
| **Browser Preview, Browser WebM (Mediabunny) & Server Chromium MP4** | **Implemented — Cadence & Audio Re-Check Pending** | 6 golden fixtures passed SSIM > 0.95 (CI #50153327609); Mediabunny WebCodecs landed, full `ffprobe` VP9 cadence (`DEF-012`) & audio-stream assertion (`DEF-002`) pending |
| **Browser WebM Embedded `<video>` Audio Capture** | **Unsupported (Fail-Closed by Design)** | Commit `2b58d613` fails closed on unmuted embedded `<video>` clips in Browser WebM and routes users to Server Chromium MP4 |
| **WebGL Context-Loss Recovery E2E in CI** | **Experimental (Skipped Locally)** | `e2e/motion-three-webgl-recovery.spec.ts` exists but currently skipped in local Chromium runtime (`DEF-016`) |

---

## 2. Licensing, Provenance & Asset Governance Rules

1. **First-Party Procedural 2D & Native Three.js Code:** 100% original project code; zero external license risk. Avoid trademarked logos, copyrighted characters, or restricted emblems (use neutral humanitarian/clinical/retail iconography).
2. **Curated / Imported GLB/GLTF Assets (Phase 6):**
   - Only `CC0-1.0`, `MIT`, or `Apache-2.0` assets with verified `licenseUrl`, `sourceUrl`, immutable commit hex `revision`, `author`, `retrievedAt`, and recorded human `reviewer` approval in `motionGltfManifest.ts` may ship (`status: 'approved'`).
   - Assets with unresolved trademark concerns (e.g., `CesiumMan`) remain strictly **excluded**.
   - Every approved GLTF must stay within `<= 30,000` triangles, `<= 2 MB` compressed binary size, and declare a deterministic 2D fallback asset ID.
3. **Governed Generated Media (When Used):**
   - Never inject unverified external hotlink URLs into storyboards or exported renders.
   - Any generated static texture/image asset must pass aspect-ratio framing, legibility contrast, and local storage persistence checks before entering Preview/WebM/MP4 pipelines.

---

## 3. Graceful Fallback & Resilience Requirements

Motion Studio MUST degrade gracefully without blank frames, uncaught exceptions, or silent corruption:
1. **No WebGL / Lost WebGL Context:** Every `aiSelectable: true` 3D primitive must render a deterministic stylized 2D Canvas approximation (`browserWebglFallback: 'approximation'`) or fall back cleanly via `scene.visualFallbackIntent.fallbackIllustrationPreset`.
2. **No Gemini API Key / Rate Limit / Manual Mode:** Manual Motion Studio authoring, all 20 curated stories, all procedural 2D/3D assets, sound/FX presets, and export pipelines must remain 100% functional offline/without AI keys.
3. **Unmuted Embedded Video Audio in Browser WebM:** Maintain fail-closed guard (`2b58d613`) with clear user guidance to export via **Server Chromium MP4**.
4. **Unknown / Future Asset IDs in Saved Projects:** `assetResolver.ts` maps unknown IDs deterministically via category/tag similarity with a logged diagnostic—never throwing runtime render errors.

---

## 4. Pre-Release Go / No-Go Checklist

Release to production ONLY when **every mandatory item** below is checked with recorded evidence:

- [ ] **P0-1 (`DEF-001`):** `server/motionAiDirector.ts` dynamically syncs `VALID_ILLUSTRATIONS` (all 52+) and `VALID_3D_VISUALS` directly from `assetRegistry.ts`; unit test proves zero drift.
- [ ] **P0-2 (`DEF-002` & `DEF-012`):** `ffprobe` confirms `streams.audio >= 1` (non-silent) and smooth frame cadence (`max_frame_delta <= 1.5 / fps`) across Browser WebM and Server Chromium MP4 in both `9:16` (`1080×1920`) and `16:9` (`1920×1080`).
- [ ] **P1-1 (`DEF-003`):** `dataProvenance` guard strips/converts ungrounded numeric gauges; Biafran War benchmark (`GS-01`) verified with `0` unexplained percentages and `0` generic depth zones.
- [ ] **P1-2 (`DEF-006` & `DEF-017`):** Compiler enforces `9:16` Reels/TikTok safe zones (`y: 13%–79%`, `x: 8%–86%`) and vertical stacked comparisons; `0` blocking `TEXT_FOCAL_COLLISION` defects across Golden Suite.
- [ ] **P1-3 (Phase 4 & 5 Engineering Sign-Off):** Portrait `2700ms` magnifier recovery (`DEF-014`) fixed; `product-headphones-over-ear` 360° & 2D fallback visually approved (`DEF-015`) before flipping `aiSelectable: true`.
- [ ] **P1-4 (Phase 10 Diversity):** `motionDiversityScorer` active; 5-genre cross-video batch similarity `< 0.45`; continuity guard passes (`Scenario 2`).
- [ ] **P1-5 (Phase 11 Human Visual Sign-Off):** Minimum `10/12` (target `12/12`) Golden Stories pass `>= 80/100` (mean `>= 85/100`) on rendered PNG strips + real MP4/WebM playback, with **0 P0 defects**.
- [ ] **P0-3 (Zero Cross-Studio Regressions):** WhatsApp Studio and all other studios pass full E2E regression tests untouched.

---

## 5. Known Limitations, Risks & Rollout / Rollback Strategy

### Key Delivery Risks & Mitigations
| Risk | Likelihood | Impact | Mitigation |
| :--- | :---: | :---: | :--- |
| Trying to build all 42 Phase 3 2D assets + all 24 Phase 7 environments inside 7 days causes half-finished art | High | High | **Strict Wave Gating:** Ship `P3-001` (unlocks 30 existing assets on Day 1) + Tier 1 batch (16 2D assets) + Wave 1 (8 layered environments) in 7-day window; defer Tier 2/3 & Wave 2 cleanly post-milestone. |
| 3D primitives without 2D WebGL fallbacks break on low-end mobile/headless browsers | Medium | High | Keep any 3D primitive with `browserWebglFallback: 'unavailable'` guarded by `visualFallbackIntent` or prioritized for 2D approximation before promoting new 3D IDs to `aiSelectable: true`. |
| Aggressive diversity penalties hurt narrative accuracy or flip character appearance | Medium | High | Hard `semanticRelevance >= 0.55` pre-filter + `0.00` penalty on `isContinuityProtected` entities + capped `<= 0.22` soft penalty (`PHASE_10_SCORING_PROPOSAL.md`). |
| Phase 6 GLTF third-party binaries fail license/visual QA late in week | Medium | Low | Keep Phase 6 binaries behind `status === 'approved' && aiSelectable === true` flag; release succeeds cleanly on procedural 2D + native Three.js without blocking on external GLBs. |

### Safe Staged Rollout & Instant Rollback Plan
1. **Staged Feature Flags (Server & Registry):**
   - `MOTION_AI_DYNAMIC_REGISTRY_SYNC=true` (safe Day 1 immediate rollout).
   - `MOTION_AI_WHOLE_STORY_DIRECTOR=true` (governs `storyTreatment`, `dataProvenance`, 18-genre prompts, Phase 10 diversity repair).
   - Per-asset `aiSelectable: boolean` flags in `assetRegistry.ts` allow instant per-asset disable without reverting an entire release.
2. **Instant Rollback Procedure:**
   - If a specific new asset or environment shows visual defects post-release, flip its `aiSelectable` flag to `false` (zero breakage for already-saved projects because `status` stays `'available'`).
   - If the upgraded Phase 9/10 director causes unexpected prompt regressions, toggle `MOTION_AI_WHOLE_STORY_DIRECTOR=false` to fall back cleanly to the baseline normalizer while keeping `P3-001` dynamic registry sync intact.
3. **Zero Saved-Project Migration Risk:** All schema extensions (`storyTreatment`, `dataProvenance`, `focalAnchor`, `recipeId`, `visualFallbackIntent`) are strictly optional; rollback leaves all existing saved projects and curated stories 100% playable.
