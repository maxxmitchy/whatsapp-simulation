# Unverified Release Claims, Unmeasurable Metrics & Evidence Gaps

**Scope:** Audit of every release-readiness claim, performance estimate, automated threshold, CI attribution, and visual acceptance criterion across `docs/gemini-motion-studio/`.  
**Audit Date:** 17 December 2026  
**Honesty Standard:** Claims without live CI logs, `ffprobe` output, benchmark harnesses, or inspected PNG/video artifacts in the repository are explicitly marked **UNVERIFIED**, **PROPOSED THRESHOLD (NOT IMPLEMENTED)**, or **ESTIMATE (UNMEASURED)**.

---

## 1. Release-Readiness & CI Claims Lacking Full Evidence

| # | Document & Location | Statement in Doc | Verification Status | Exact Gap / Required Evidence |
| :-: | :--- | :--- | :--- | :--- |
| **URC-01** | `PHASE_00_BASELINE_AUDIT.md` (Sec. 2, 3.8); `PHASE_11_VISUAL_QA.md` (line 6); `PHASE_11_ACCEPTANCE_SCORECARD.md` (`AUTO-03`); `PHASE_12_RELEASE_READINESS.md` (Sec. 1) | *"All 6 fixtures passed preview/WebM/MP4 SSIM > 0.95 (worst frame > 0.90) on CI #50153327609 (`9bd4dc3`)."* | **PARTIALLY UNVERIFIED / OVERSTATED** | CI #2629 (`50153327609`) passed `e2e/motion-export-parity.spec.ts`, whose actual code assertions are `overallSsim >= 0.90`, `fifthPercentileFrameSsim >= 0.82`, and 4-timestamp preview SSIM `>= 0.90` (`e2e/motion-export-parity.spec.ts:222-223, 238-239`). Individual `> 0.95` numbers were only recorded in the roadmap for the 4 character fixtures (`0.9579–0.9672`), NOT individually published for the 2 headphone fixtures. |
| **URC-02** | `PHASE_11_ACCEPTANCE_SCORECARD.md` (`AUTO-08`) | *"WhatsApp Studio & all other studio routes pass E2E smoke tests — PASS"* | **UNVERIFIED ON CURRENT COMMIT** | CI #2629 (`50153327609`) passed on `9bd4dc3`, while the roadmap's final checkpoint notes commit `88c788a` (CI #2630) was still running and later manifest hardening was in progress. No fresh post-`9bd4dc3` CI pass is recorded. |
| **URC-03** | `PHASE_11_VISUAL_QA.md` (Sec. 2) & `PHASE_11_ACCEPTANCE_SCORECARD.md` (`AUTO-04`) | *"ffprobe confirms audio stream present, non-silent RMS > -40 dBFS, A/V drift <= 120 ms"* | **UNIMPLEMENTED / UNMEASURABLE TODAY** | `e2e/motion-export-parity.spec.ts:65-85` only inspects video stream metadata on 6 silent fixtures (`audioTracks: []`). Neither `ffprobe` audio RMS (`volumedetect`/`astats`) nor automated A/V caption-drift measurement (`<= 120 ms`) exists in the repo today. |
| **URC-04** | `PHASE_11_VISUAL_QA.md` (Sec. 2), `OPEN_VISUAL_DEFECTS.md` (`DEF-012`), `PHASE_11_ACCEPTANCE_SCORECARD.md` (`AUTO-05`) | *"max_frame_delta <= 1.5 / fps, keyframe interval <= 2.0 s across 9:16 & 16:9"* | **PROPOSED THRESHOLD (NO AUTOMATED PROBE YET)** | `motionVideoExporter.ts:471` sets `keyFrameInterval: 2` in Mediabunny, and `e2e/motion-export-parity.spec.ts:209-210` checks total duration (`>= durationSec - 0.2`), but **no automated test currently runs `ffprobe -show_packets` to measure `pkt_dts_delta` or keyframe spacing** on exported WebM/MP4 files. |
| **URC-05** | `PHASE_12_RELEASE_READINESS.md` (Sec. 1, 2) | *"Mediabunny WebCodecs landed"* (without noting MPL-2.0 license review requirement from `MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md:119`) | **MISSING LICENSE GOVERNANCE CHECK** | `docs/MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md:119` explicitly flagged: *"mediabunny (MPL-2.0; review license obligations before release)."* `PHASE_12_RELEASE_READINESS.md` omitted MPL-2.0 review from its pre-release checklist. |
| **URC-06** | `PHASE_00_BASELINE_AUDIT.md` (Sec. 3.10) & `PHASE_11_GOLDEN_STORIES.md` (`GS-02`–`GS-12`) | Implies baseline outputs for curated stories (`GS-02`–`GS-12`) have been reviewed against Phase 3/7 gaps | **UNVERIFIED (NO RENDERED VIDEO EVIDENCE FOR CURATED STORIES)** | Only 2 real rendered videos have documented forensic audits in the repo: the Biafran War WebM (`MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`) and the Kidney Bio-Filter WebM (`MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md`), plus the 6 short 7.2s parity fixtures (`motionGoldenVideoFixtures.ts`). None of `story-01` through `story-20` have recorded rendered-frame audits. |
| **URC-07** | `PHASE_12_RELEASE_READINESS.md` (Sec. 1) | *"Unified Asset Registry & Resolver (Phases 1–2): Implemented & Verified"* | **PARTIALLY OVERSTATED** | Unit tests exist (`assetResolver.test.ts`), and Phase 1–2 core architecture landed, **but** the controlling roadmap still explicitly notes open items (such as Phase 2 WebGL context-loss E2E skipping in headless runtimes without WebGL and 12/15 3D primitives lacking 2D fallback). |

---

## 2. Unmeasured Performance Estimates Presented Without Benchmark Harnesses

The repository (`package.json`, `src/`, `server/`, `e2e/`) currently contains **zero frame-timing microbenchmarks or Canvas operation counters**. Every numeric performance figure below must be explicitly labeled **`TARGET BUDGET (UNMEASURED ESTIMATE)`** rather than measured fact:

| Document & Location | Unmeasured Claim | Current Measurability |
| :--- | :--- | :--- |
| `PHASE_03_2D_ASSET_DESIGN.md` (Sec. 2) & `PHASE_03_ASSET_BACKLOG.md` | `<= 65` Canvas path commands per draw call, `< 0.35 ms` CPU draw time at 1080p | **Unmeasured estimate** — no Canvas draw-call profiler or benchmark script exists |
| `PHASE_07_ENVIRONMENT_LIBRARY.md` (`ENV-01`, `ENV-02`, etc.) | `<= 85–90` Canvas ops, `< 0.6 ms/frame` | **Unmeasured estimate** |
| `PHASE_07_SET_DRESSING.md` (Sec. 4 & 6) | Prop clusters `< 0.35–0.50 ms`; total environment `<= 0.7 ms/frame` | **Unmeasured estimate** |
| `PHASE_08_ANIMATION_AND_CAMERA.md` (Sec. 5) | Recipe interpolation `< 0.05 ms/frame` | **Unmeasured estimate** |
| `PHASE_09_VISUAL_DIRECTOR.md` (Sec. 4) | `+400–700` prompt tokens (`< 150 ms` latency delta); TS guard `< 2 ms` | **Unmeasured estimate** (Gemini API latency varies with thinking level `ThinkingLevel.MEDIUM` at `server/motionAiDirector.ts:971`) |
| `PHASE_10_VISUAL_DIVERSITY.md` (Sec. 2) & `PHASE_10_SCORING_PROPOSAL.md` (Sec. 4) | Fingerprint `< 0.1 ms`; scorer `< 1 ms` per storyboard | **Unmeasured estimate** |

---

## 3. Proposed Thresholds & Acceptance Criteria Not Yet Measurable or Enforced in Code

The following criteria across Phases 7–11 are **proposed design targets** and cannot currently be measured automatically until engineering builds the corresponding instrumentation:

1. **WCAG Contrast Ratios (`>= 7:1` captions, `>= 4.5:1` labels across transitions in `PHASE_07_SET_DRESSING.md`, `PHASE_08_MOTION_RECIPES.md` Recipe 22, `PHASE_11_VISUAL_QA.md` #14):**
   - *Live Reality:* `motionVisualQa.ts:1146` (`LOW_CONTRAST_TEXT`) checks text color against static scene background color—it does **not** sample rendered pixels over animated gradients, images, video layers, or mid-transition sky luminance shifts.
2. **Raster / Pixel-Level Text-to-Focal Collision Checks (`PHASE_11_VISUAL_QA.md` #12):**
   - *Live Reality:* `motionVisualQa.ts:977-1021` evaluates conservative rotated bounding boxes only (`ratio >= 0.34`), not rasterized glyph/subject pixels.
3. **Platform Chrome Safe-Zone Verification (`y: 13%–79%`, `x: 8%–86%` for 9:16 Reels/TikTok in `PHASE_07_SET_DRESSING.md` & `PHASE_11_VISUAL_QA.md` #13):**
   - *Live Reality:* `motionVisualQa.ts:1210` (`SAFE_AREA_VIOLATION`) uses generic edge margins, not Instagram Reels / TikTok asymmetric right-rail (`x > 86%`) and bottom-drawer (`y > 79%`) chrome polygons.
4. **Diversity Score (`>= 72/100` / `>= 75/100`) & 5-Genre Pairwise Cosine Similarity (`< 0.45`) (`PHASE_10_SCORING_PROPOSAL.md`, `PHASE_11_ACCEPTANCE_SCORECARD.md` `AUTO-07`):**
   - *Live Reality:* `motionDiversityScorer.ts` does not exist yet (`PROPOSED / UNREGISTERED`).
5. **Phase 6 GLTF Triangle Count (`<= 30,000`) & Binary Size (`<= 2 MB`) (`PHASE_12_RELEASE_READINESS.md` Sec. 2):**
   - *Live Reality:* `motionGltfManifest.ts:45-46, 184-188` validates `memoryBudgetBytes` (`1 MiB–256 MiB`) only; neither compressed file-size limits nor decoded mesh triangle-count enforcement exists in `motionGltfManifest.ts` or `motionGltfAssets.ts`.
6. **DPR 1 / 1.5 / 2 Visual Evidence Across All 12 Golden Stories (`PHASE_11_VISUAL_QA.md` Sec. 2):**
   - *Live Reality:* `e2e/motion-three-dpr.spec.ts` exists for scoped Three.js DPR checks, while `e2e/motion-export-parity.spec.ts` runs at default `DPR = 1` across the 6 fixtures. Full multi-DPR capture across 12 golden stories is not yet wired.
7. **20-Point Human Creative Scorecard (`>= 80/100`, mean `>= 85/100` in `PHASE_11_ACCEPTANCE_SCORECARD.md`):**
   - *Live Reality:* **Zero** of the 12 golden stories currently have completed human rendered-frame scorecards (`0/12` signed off). All 12 rows must remain strictly `HOLD` until real rendered PNG strips and playable WebM/MP4 exports are inspected and logged with actual commit SHAs.

---

## 4. Capability Classification Summary (Strict 5-State Taxonomy)

| State | Meaning | Verified Examples on `main` (17 Dec 2026) |
| :--- | :--- | :--- |
| **Implemented** | Code exists on `main`, not yet fully tested or visually accepted | `product-headphones-over-ear` (`aiSelectable: false`), 11 lighting rigs, 4 scene compositions, Mediabunny WebCodecs exporter, GLTF provenance validator, 30 newer 2D presets in `assetRegistry.ts` (blocked from AI by `DEF-001`) |
| **Tested (Automated)** | Automated unit/integration/E2E assertions pass in CI (NOT visual quality proof) | 6 golden parity fixtures (`overallSsim >= 0.90`, CI #2629 `50153327609` on `9bd4dc3`), `motionGltfAssets.test.ts`, `motionVisualQa.test.ts`, `assetResolver.test.ts` |
| **Visually Accepted** | Human reviewer inspected actual rendered PNGs/MP4s across orientations/timestamps | Focused paired parcel-handoff grip/layering pass (`900/2700/5100 ms`, CI `50075751858`) — **NOT full Phase 4 acceptance and NOT 12-genre release acceptance** |
| **Proposed** | Designed in `docs/gemini-motion-studio/` only; zero production code | 42 new 2D assets (+ 8 erroneously listed existing IDs), 24 `env-*` worlds, 36 `rec-*` recipes, Phase 9 schema extensions & `dataProvenance` gate, Phase 10 `motionDiversityScorer.ts`, audio/cadence `ffprobe` CI assertions |
| **Deferred / Unsupported** | Explicitly out of scope for 7-day release or fail-closed by design | Browser WebM unmuted embedded `<video>` audio (fail-closed -> Server MP4); Wave 2 environments & Tier 2/3 2D assets; `CesiumMan` GLTF (trademark excluded); populated third-party GLBs (0 currently approved) |
