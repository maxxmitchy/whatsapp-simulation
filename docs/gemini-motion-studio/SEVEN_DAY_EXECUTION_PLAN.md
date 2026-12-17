# Motion Studio — Seven-Day Production Readiness Execution Plan

**Mission Window:** Day 1 – Day 7  
**Working Branch:** `main` (`maxxmitchy/whatsapp-simulation`)  
**Controlling Roadmap:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`  
**Collaboration Model:** Two strictly non-overlapping tracks:
- **Creative Intelligence & QA Track (Gemini):** Specifications, asset design, world/camera choreography, prompt/schema design, diversity rules, golden story visual audits (all 19 specification docs delivered under `docs/gemini-motion-studio/`).
- **Engineering Implementation Track:** Concurrent completion of Phases 4, 5, and 6 PLUS sequential absorption of the prioritized P0/P1 handoffs from Phases 3, 7, 8, 9, 10, and 11.

---

## 1. Strict Phase Boundary Map (Zero Overlap / Zero Rework)

| Roadmap Phases | Owner | Scope During 7-Day Window |
| :--- | :--- | :--- |
| **Phases 4, 5, 6** | **Engineering Agent (Exclusive)** | Close portrait `2700ms` magnifier polish (`DEF-014`), DPR 1/1.5/2 visual evidence, `product-headphones-over-ear` 360° & 2D fallback review (`DEF-015`), 2D approximations for `aiSelectable` 3D primitives (`DEF-005`), and optional CC0 GLB ingestion (`DEF-010`). |
| **Phases 0, 3, 7, 8, 9, 10, 11, 12 (Design & Specs)** | **Gemini Creative Intelligence (Complete)** | All 19 production specifications delivered cleanly in `docs/gemini-motion-studio/`. |
| **Phases 3, 7, 8, 9, 10, 11 (Code Integration)** | **Engineering Agent (Executing Handoffs Below)** | Implements prioritized P0/P1 engineering backlog in exact dependency order Days 1–7, verified against the 12 Golden Stories (`PHASE_11_GOLDEN_STORIES.md`). |

---

## 2. Day-by-Day Coordinated Execution Schedule

### Day 1 — Immediate Unlocks & Pipeline Integrity (P0 Foundation)
- **Creative Track:** Completed full Phase 0 audit, defect register (`DEF-001`–`DEF-018`), and all 19 workstream specifications under `docs/gemini-motion-studio/`.
- **Engineering Track (P0 Quick Wins):**
  1. **`P3-001` (`DEF-001` & `DEF-004`):** Replace hardcoded `VALID_ILLUSTRATIONS` (22) and `VALID_3D_VISUALS` (8) in `server/motionAiDirector.ts` with dynamic exports from `assetRegistry.ts` (`aiSelectable === true`). **Immediately unlocks 30 already-built Phase 3 2D assets!**
  2. **`P3-002` (`DEF-011`):** Add backward-compatible `secondaryCategories: ['animals']` tagging for the 6 existing `animal-*` presets.
  3. **`DEF-013`:** Verify deterministic legacy alias resolution for the 3 `motionStoryCatalog.ts` style IDs (`anime-cinematic-illustration`, `dark-noir-suspense`, `archival-aerial-montage`) with zero `STYLE_METADATA_UNRESOLVED` warnings.
  4. **Concurrent Phase 4/5:** Fix portrait `2700ms` magnifier recovery (`DEF-014`) and capture full `product-headphones-over-ear` 360° + 2D fallback PNG frames (`DEF-015`).
- **Day 1 Exit Gate:** Unit tests verify 52/52 2D assets survive AI Director normalization; zero regressions in WhatsApp Studio or existing CI suites.

### Day 2 — Phase 9 Visual Director Upgrade & Anti-Hallucination Gate
- **Engineering Track:**
  1. Extend `src/lib/motion/motionAiTypes.ts` with backward-compatible optional fields (`storyTreatment`, `dataProvenance`, `visualFallbackIntent`, `focalAnchor`, `recipeId`) from `PHASE_09_SCENE_PLAN_SCHEMA_PROPOSAL.md`.
  2. Upgrade `server/motionAiDirector.ts` system prompt with whole-story `storyTreatment` world bible, dynamic categorized asset injection, and the 18 genre modules (`PHASE_09_GENRE_PROMPTS.md`).
  3. Implement hard `dataProvenance` normalization guard (`DEF-003`) stripping unverified numeric gauges/depth-zones, and human-cast enforcement (`DEF-007`).
- **Day 2 Exit Gate:** Re-running Biafran War prompt (`GS-01`) produces `0` fabricated percentages, `0` generic `"Surface / Peak"` strata, and grounded human scenes.

### Day 3 — Tier 1 High-Impact 2D Assets + Responsive `9:16` Layout Safety
- **Engineering Track:**
  1. Implement first half of **Tier 1 2D Asset Batch** (`P3-101`–`P3-108`: `person-pharmacist`, `health-blister-pack`, `health-pharmacy-shelf`, `health-kidney-nephron`, `health-brain-synapse`, `retail-barcode-scanner`, `tech-qr-matrix`, `edu-quiz-timer-ring`) with style-adaptive tokens and deterministic sub-motion.
  2. Implement `9:16` Reels/TikTok mutual-exclusion safe-column clamping (`y: 13%–79%`, `x: 8%–86%`), automatic vertical stacking for `comparison-split`, and vertical `timeline-ribbon` in `motionProductionCompiler.ts` (`DEF-006`, `DEF-017`).
  3. Add subtle floor contact shadow ellipse beneath grounded characters (`DEF-018`).
- **Day 3 Exit Gate:** Contact-sheet PNG check on 8 new 2D assets (light & dark themes) + `GS-02` (`story-01`) and `GS-06` (`story-07`) show `0` `TEXT_FOCAL_COLLISION` warnings in `9:16`.

### Day 4 — Tier 1 2D Assets (Part 2) + Wave 1 Layered Environments (Phase 7)
- **Engineering Track:**
  1. Implement remaining **Tier 1 2D Assets** (`P3-109`–`P3-116`: `aero-wing-airfoil`, `traffic-car-convoy`, `energy-solar-array`, `energy-grid-battery`, `energy-power-pylon`, `urban-storm-drain`, `cyber-phishing-hook`, `history-vintage-radio`).
  2. Upgrade `motionCanvasEngine.ts` to support 3-plane parallax (`far: 0.15×`, `mid: 0.55×`, `fore: 1.18×`) + `stageBaselineY` grounding, and ship **Wave 1 (8 Environments)** from `PHASE_07_ENVIRONMENT_LIBRARY.md`: `env-pharmacy-dispensary`, `env-home-kitchen`, `env-classroom-hall`, `env-market-street`, `env-city-avenue`, `env-clean-energy-yard`, `env-african-savanna`, `env-civic-plaza` + 4 new `motionSceneComposition.ts` presets (`warm-domestic`, `sunlit-nature`, `marine-depth`, `bright-education`).
- **Day 4 Exit Gate:** All 20 existing curated stories in `motionStoryCatalog.ts` have authentic, domain-matched 2D assets and staged environments; `< 0.7 ms/frame` environment draw budget confirmed.

### Day 5 — Phase 8 Motion Recipes + Phase 10 Diversity Scorer
- **Engineering Track:**
  1. Implement `src/lib/motion/motionRecipes.ts` wiring the top 15 core recipes from `PHASE_08_MOTION_RECIPES.md` (including `focalAnchor` push-in/punch-in, `rec-human-parcel-handoff`, `rec-obj-turntable-hero-pause`, `rec-obj-streamline-flow`, `rec-env-day-to-dusk-grid-shift`, `rec-cam-solemn-pull-out-finale`) onto existing engine primitives.
  2. Implement `src/lib/motion/motionDiversityScorer.ts` (`PHASE_10_SCORING_PROPOSAL.md`) with 14-dimension visual fingerprint, continuity protection, soft decay penalty (`<= 0.22`), and deterministic `visualVariationSeed`.
  3. Land all 6 unit tests from `PHASE_10_TEST_SCENARIOS.md`.
- **Day 5 Exit Gate:** 5-genre cross-video batch test passes pairwise similarity `< 0.45`; continuity protection Scenario 2 passes with `0` character identity drift.

### Day 6 — Full 12-Genre Golden Suite Rendering, `ffprobe` & Human Visual QA
- **Engineering + Creative QA Joint Run:**
  1. Generate and export Browser Preview PNG strips (`DPR 1 / 1.5 / 2`), Browser WebM (`Mediabunny`), and Server Chromium MP4 for all **12 Golden Stories (`GS-01`–`GS-12`)** in both `9:16` and `16:9`.
  2. Run `ffprobe` validation across exports confirming `streams.audio >= 1` (`DEF-002`) and smooth VP9/H.264 cadence (`DEF-012`), plus SSIM `> 0.95` parity.
  3. Complete Phase 5 promotion decision for `product-headphones-over-ear` (`aiSelectable: true` if full 360° + 2D fallback pass) and record Phase 4/6 closure statuses.
  4. Score all 12 Golden Stories against the 20-Point Protocol (`PHASE_11_VISUAL_QA.md`) and log every visual defect using the standardized YAML defect template.
- **Day 6 Exit Gate:** Complete populated `PHASE_11_ACCEPTANCE_SCORECARD.md` ledger with real artifact evidence; triage any remaining P0/P1 defects.

### Day 7 — Defect Closure, Regression Lock & Release Sign-Off
- **Engineering Track:**
  1. Fix all P0 and release-blocking P1 defects surfaced during Day 6 visual review.
  2. Re-render affected golden stories and re-verify rendered frames visually (never assume a code edit fixed a visual defect without inspecting the new PNG/MP4!).
  3. Run full CI verification: `npm run lint`, `npm test`, `npm run build`, Playwright E2E across **Motion Studio AND WhatsApp Studio / all other studios** (zero regressions).
- **Joint Release Decision:**
  - Verify every item on the `PHASE_12_RELEASE_READINESS.md` Go/No-Go checklist.
  - Publish honest release notes clearly documenting Verified capabilities vs. Experimental/Deferred Wave 2 items (remaining 26 Tier 2/3 2D assets, 16 Wave 2 environments, additional Phase 6 GLBs).

---

## 3. Master Prioritized Engineering Handoff Summary

| Order | Item | Target Phase | Priority | Effort | Unblocks |
| :-: | :--- | :---: | :---: | :---: | :--- |
| **1** | Dynamic `VALID_ILLUSTRATIONS` & `VALID_3D_VISUALS` sync (`P3-001`, `DEF-001`, `DEF-004`) | Phase 3 / 9 | **P0** | S | Immediately unlocks 30 existing 2D assets + future assets |
| **2** | Audio stream & Mediabunny VP9 cadence `ffprobe` gate (`DEF-002`, `DEF-012`) | Phase 11 | **P0** | M | Guarantees playable, audio-synced 9:16 Reels/TikTok exports |
| **3** | Whole-story `storyTreatment`, `dataProvenance` gate & 18-genre prompts (`DEF-003`, `DEF-007`) | Phase 9 | **P1** | M | Eliminates fake gauges & human-less historical stories |
| **4** | `9:16` safe-column slot clamping & vertical stacked splits (`DEF-006`, `DEF-017`) | Phase 7 / 11 | **P1** | M | Eliminates Reels/TikTok chrome overlap & text/focal collisions |
| **5** | Tier 1 2D Asset Batch (`P3-101`–`P3-116`, 16 assets) + `animals` tag (`P3-002`) | Phase 3 | **P1** | L | Covers all 20 existing curated stories + Biafran/Kidney benchmarks |
| **6** | Wave 1 3-Plane Environments (8 worlds) + 4 compositions + contact shadows (`DEF-009`, `DEF-018`) | Phase 7 | **P1** | M | Eliminates floating characters & flat backdrop look |
| **7** | `motionRecipes.ts` (top 15 recipes) + `focalAnchor` parallax | Phase 8 | **P1** | M | Replaces generic zoom drift with intentional cinematography |
| **8** | `motionDiversityScorer.ts` + 6 regression tests (`DEF-008`) | Phase 10 | **P1** | M | Eliminates visual fatigue while protecting continuity |
| **9** | Legacy curated style alias test (`DEF-013`) & WebGL context-loss CI (`DEF-016`) | Phase 11 | **P2** | S–M | Hardens resilience & eliminates false QA warnings |
| **10** | Post-7-Day Wave 2: Tier 2/3 2D assets (26), Wave 2 Environments (16), Additional Phase 6 GLBs | Post-Sprint | **P2/P3** | L | Deepens long-tail breadth across all 18 genres |
