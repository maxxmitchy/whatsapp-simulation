# Open Visual, Creative & Pipeline Defects Register

**Baseline:** `main` (17 December 2026)  
**Sources:** Live codebase inspection (`server/motionAiDirector.ts`, `src/lib/motion/assetRegistry.ts`, `src/lib/motion/motionVisualQa.ts`, `src/lib/motion/motionStoryCatalog.ts`, `src/lib/motion/motionThreeRenderer.ts`), `docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`, `docs/MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md`, and `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`.

Severity scale:
- **P0 (Release Blocker):** Breaks core export integrity, silently drops half the asset library, or produces broken/unwatchable output.
- **P1 (Major Quality Defect):** Degrades realism, credibility, genre diversity, or readability across multiple genres.
- **P2 (Polish / Scoped Visual Defect):** Localized layout, framing, or asset-fidelity polish item.

---

## Defect Summary Table

| ID | Severity | Title | Area | Owner | Status |
| :--- | :---: | :--- | :--- | :--- | :--- |
| **DEF-001** | **P0** | AI Director `VALID_ILLUSTRATIONS` hardcodes 22/52 presets, silently dropping 30 Phase 3 assets | AI Director / Registry | Engineering | **Open (Verified in code)** |
| **DEF-002** | **P0** | Biafran War benchmark WebM has 0 audio tracks; browser embedded-video audio unsupported in WebM | Export / Audio | Engineering | **Partially Mitigated (`2b58d613` fails closed)** |
| **DEF-003** | **P1** | Fabricated / unexplained quantitative graphics (`31% → 94%`, generic depth zones) allowed in non-numeric stories | AI Director / Compiler / QA | Joint (Design + Eng) | **Open (Warning-only QA)** |
| **DEF-004** | **P1** | `VALID_3D_VISUALS` drift (`globe-3d` vs `globe`) & 8/15 3D primitives unavailable to AI Director | AI Director / 3D Registry | Engineering | **Open (Verified in code)** |
| **DEF-005** | **P1** | Deterministic 2D WebGL fallback coverage for AI-selectable procedural 3D assets | 3D Renderer / Fallback | Engineering (Phase 5) | **Implementation present; CI/render verification pending** |
| **DEF-006** | **P1** | Text, overlay badges, and central focal layers collide in 9:16 portrait & dense 16:9 scenes | Compiler / Layout / QA | Joint (Design + Eng) | **Open (Warning-only QA)** |
| **DEF-007** | **P1** | Human-centered & historical stories rendered with abstract icons instead of grounded people | AI Director / Casting | Joint (Design + Eng) | **Open** |
| **DEF-008** | **P1** | Repetitive visual grammar & zero cross-scene / cross-video diversity memory | AI Director / Diversity | Joint (Design + Eng) | **Open** |
| **DEF-009** | **P1** | 12 existing environments are flat single-plane backdrops with no prop planes or floor grounding | Environments / Canvas | Joint (Design + Eng) | **Open** |
| **DEF-010** | **P1** | Curated GLB/GLTF starter inventory and integrity verification | Curated 3D (Phase 6) | Engineering (Phase 6) | **Two model packages present; integrity/visual review pending** |
| **DEF-011** | **P1** | `animals` registry category has 0 direct entries (all 6 animals mapped under `nature`) | Registry Taxonomy | Engineering | **Resolved via backward-compatible secondary categories; regression tests present** |
| **DEF-012** | **P1** | Mediabunny WebCodecs VP9 cadence fix requires fresh `ffprobe` validation across all export presets | Browser WebM Export | Engineering | **Verification Pending** |
| **DEF-013** | **P2** | `motionStoryCatalog.ts` uses 3 legacy `recommendedStyleId` strings not matching canonical `motionStyles.ts` IDs | Story Catalog / Styles | Engineering | **Open (Verified in code)** |
| **DEF-014** | **P2** | `three-person-collaboration` portrait `2700ms` recovery places magnifier low beside body | Character Choreography (Phase 4) | Engineering (Phase 4) | **Open** |
| **DEF-015** | **P2** | Headphone (`product-headphones-over-ear`) full rotation & 2D fallback visual sign-off incomplete | 3D Primitives (Phase 5) | Engineering (Phase 5) | **Open (`aiSelectable: false`)** |
| **DEF-016** | **P2** | `motionThreeRenderer` WebGL context-restoration automated test skipped in local Chromium | 3D Resilience Testing | Engineering | **Open** |
| **DEF-017** | **P2** | Narrow 9:16 portrait text overflow and small captions on multi-column timelines/comparisons | Responsive Layout | Joint (Design + Eng) | **Open** |
| **DEF-018** | **P2** | Lack of floor contact shadows under characters and grounded props | Canvas / Character Renderer | Engineering (Phase 4/7) | **Open** |

---

## Detailed Defect Specifications (Engineering Handoff Format)

### DEF-001 (P0) — AI Director Silently Drops 30 of 52 Registered 2D Illustrations
- **Existing Capability:** `src/lib/motion/assetRegistry.ts` registers 52 procedural 2D illustrations with `aiSelectable: true`, and `src/lib/motion/motionAiTypes.ts` (`MotionIllustrationPresetEnum`) lists all 52 values.
- **Observed Limitation:** `server/motionAiDirector.ts` (lines 128–133, 429, 772) hardcodes `VALID_ILLUSTRATIONS` with only the original 22 archival/documentary presets (`jet-727` through `neural-network`). Every time Gemini selects any of the 30 newer presets (`person-doctor`, `person-nurse`, `person-child`, `animal-lion`, `food-apple`, `vehicle-car`, `business-storefront`, `science-dna`, etc.), server normalization silently strips or replaces it.
- **Evidence:** Direct code inspection of `server/motionAiDirector.ts:128-133` vs. `src/lib/motion/assetRegistry.ts`.
- **Visual Impact:** Stories about healthcare, food, wildlife, classrooms, retail, and everyday life collapse into generic dossiers, radar beacons, briefcases, and chips—creating the illusion that Phase 3 2D assets do not exist.
- **Recommended Fix:** Derive `VALID_ILLUSTRATIONS` dynamically from `MOTION_2D_ASSET_REGISTRY.filter(a => a.aiSelectable && a.status === 'available').map(a => a.id)` and inject categorized asset IDs into the Gemini director prompt from the same single source of truth.
- **Relevant Files:** `server/motionAiDirector.ts`, `src/lib/motion/assetRegistry.ts`, `server/motionFidelity.test.ts`.
- **Backward Compatibility:** Strictly additive; all 22 existing IDs remain valid.
- **Regression Test:** Unit test asserting `VALID_ILLUSTRATIONS` matches 100% of `aiSelectable` 2D registry IDs and that AI normalization preserves `person-doctor`, `animal-elephant`, `food-bowl`, and `science-dna`.
- **Visual Acceptance:** Generating a story on `story-01-same-medicine-different-prices` or `story-20-yesterdays-food-tomorrows-energy` visibly renders non-archival Phase 3 illustrations without fallback to `document-dossier`.
- **Estimated Complexity:** Small (S).

### DEF-002 (P0) — Audio Stream Absence in Benchmark Export & Embedded-Video Audio Parity
- **Existing Capability:** Browser WebM (`motionVideoExporter.ts`) synthesizes/muxes timeline audio and now fails closed on unmuted embedded `<video>` clips (`2b58d613`); Server MP4 (`server/motionChromiumRenderer.ts`) mixes full audio via Chromium + FFmpeg.
- **Observed Limitation:** The Biafran War benchmark WebM (`aec6c10e...`) contained 0 audio tracks, preventing end-to-end A/V sync validation. Source project JSON of that export has not been located.
- **Evidence:** `docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md` (`ffprobe` stream inspection).
- **Recommended Fix:** Add post-export audio-stream assertion in automated E2E export verification whenever project `audioTracks.length > 0` or narration TTS is attached; ensure UI clearly routes embedded-video audio projects to Server MP4.
- **Relevant Files:** `src/lib/motion/motionVideoExporter.ts`, `server/motionChromiumRenderer.ts`, `e2e/studio.spec.ts`.
- **Visual/Audio Acceptance:** Exported WebM and MP4 from any narrated golden story report `streams.audio >= 1` in `ffprobe`, non-silent RMS > -40 dBFS, and caption-to-audio drift <= 120 ms.
- **Estimated Complexity:** Medium (M).

### DEF-003 (P1) — Fabricated / Unexplained Quantitative Graphics in Non-Numeric Stories
- **Existing Capability:** `motionVisualQa.ts` emits `UNSUPPORTED_QUANTITATIVE_GRAPHIC` when a gauge/chart/cutaway lacks numeric support in the story prompt.
- **Observed Limitation:** The check is warning-only; `server/motionAiDirector.ts` still emits `data-telemetry` dials (`31% → 94%`) and `cutaway-cross-section` strata (`Surface / Mid-Zone / Deep Zone / Peak`) with invented numbers/labels.
- **Evidence:** `docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md` (`00:55–01:05` and `01:15–01:25`).
- **Recommended Fix:** Add optional `dataProvenance` field to `MotionAiScenePlanSchema` (see `PHASE_09_SCENE_PLAN_SCHEMA_PROPOSAL.md`); forbid numeric gauges/charts in the compiler unless `dataProvenance.sourceQuote` matches user prompt/narration or `metricType === 'illustrative-scale'` with non-numeric qualitative labels. Convert `UNSUPPORTED_QUANTITATIVE_GRAPHIC` into an auto-repair rule substituting a visual scene (character, environment, or process illustration).
- **Relevant Files:** `server/motionAiDirector.ts`, `src/lib/motion/motionAiTypes.ts`, `src/lib/motion/motionProductionCompiler.ts`, `src/lib/motion/motionVisualQa.ts`.
- **Visual Acceptance:** Re-running the Biafran War prompt produces 0 unexplained percentages and 0 generic depth-zone strata.
- **Estimated Complexity:** Medium (M).

### DEF-004 (P1) — `VALID_3D_VISUALS` Drift & Narrow 3D Selection Pool
- **Existing Capability:** `MOTION_3D_ASSET_REGISTRY` registers 15 primitives (including `product-headphones-over-ear`).
- **Observed Limitation:** `server/motionAiDirector.ts` line 138 hardcodes 8 values using `'globe-3d'` instead of canonical `'globe'`, and excludes `terrain-map`, `camera-lens`, and `product-headphones-over-ear` (still `aiSelectable: false` pending Phase 5 visual sign-off).
- **Evidence:** `server/motionAiDirector.ts:138-141` vs. `src/lib/motion/assetRegistry.ts`.
- **Recommended Fix:** Derive `VALID_3D_VISUALS` dynamically from `MOTION_3D_ASSET_REGISTRY` (`aiSelectable && status === 'available'`), maintain `'globe-3d' -> 'globe'` alias at normalization boundary only, and promote `product-headphones-over-ear` to `aiSelectable: true` immediately upon Phase 5 visual acceptance.
- **Relevant Files:** `server/motionAiDirector.ts`, `src/lib/motion/assetRegistry.ts`, `src/lib/motion/assetResolver.ts`.
- **Estimated Complexity:** Small (S).

### DEF-005 (P1) — Missing Deterministic 2D WebGL Fallbacks for 12 of 15 3D Primitives
- **Existing Capability:** `terrain-map`, `globe`, and `product-headphones-over-ear` implement `browserWebglFallback: 'approximation'`.
- **Observed Limitation:** The remaining 12 primitives declare `browserWebglFallback: 'unavailable'`, causing empty frames or error placeholders if WebGL fails in browser preview/WebM.
- **Evidence:** `src/lib/motion/assetRegistry.ts`.
- **Recommended Fix:** Engineering Phase 5 should implement stylized 2D Canvas approximation renderers for at least the 7 currently `aiSelectable` 3D primitives (`silicon-wafer`, `data-towers`, `product-phone`, `medical-molecule`, `orbital-satellite`, `architectural-monument`, `industrial-turbine`) before GA.
- **Relevant Files:** `src/lib/motion/motionThreeRenderer.ts`, `src/lib/motion/motionCanvasEngine.ts`, `src/lib/motion/assetRegistry.ts`.
- **Estimated Complexity:** Large (L) — Owned by Engineering Phase 5.

### DEF-006 (P1) — Overlay, Title & Focal Layer Collisions
- **Existing Capability:** `motionVisualQa.ts` checks `FOCAL_COLLISION`, `TEXT_COLLISION`, `TEXT_FOCAL_COLLISION`, and `OVERLAY_PRIORITY_CONFLICT`.
- **Observed Limitation:** Compiler does not enforce mutually exclusive vertical layout slots per aspect ratio (`16:9` vs `9:16`). Callouts, lower-thirds, and stamps frequently overlap hero objects or titles.
- **Evidence:** `src/lib/motion/motionVisualQa.ts`, `docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`, `docs/MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md`.
- **Recommended Fix:** Implement explicit compiler slot reservations (see `PHASE_07_SET_DRESSING.md` Section 3): Top Header Band (safe inset), Hero Stage Band, Lower-Third/Subtitle Band, max 2 callouts per beat, and auto-repositioning pass when QA detects `TEXT_FOCAL_COLLISION`.
- **Relevant Files:** `src/lib/motion/motionProductionCompiler.ts`, `src/lib/motion/motionVisualQa.ts`.
- **Estimated Complexity:** Medium (M).

### DEF-007 (P1) — Human Stories Rendered Without People
- **Existing Capability:** 4 character styles, 5 canonical profiles, 17 poses, 11 expressions, plus 8 `person-*` 2D illustrations; `HUMAN_STORY_WITHOUT_PEOPLE` QA diagnostic exists.
- **Observed Limitation:** Historical, consumer, and medical prompts often default to maps, dossiers, and icons with zero human figures on screen.
- **Evidence:** Biafran War benchmark audit (`docs/MOTION_STUDIO_BIAFRA_VIDEO_AUDIT.md`); `motionVisualQa.ts`.
- **Recommended Fix:** Enforce whole-story casting in Phase 9 Visual Director (minimum 1 recurring named character or human group whenever story entities include people, patients, citizens, workers, or families) and unlock `person-*` 2D assets via DEF-001.
- **Relevant Files:** `server/motionAiDirector.ts`, `src/lib/motion/motionProductionCompiler.ts`.
- **Estimated Complexity:** Medium (M).

### DEF-008 (P1) — Repetitive Visual Grammar & Lack of Diversity Memory
- **Existing Capability:** `LOW_SCENE_VARIETY` and `REPETITIVE_VISUAL_GRAMMAR` warnings exist in `motionVisualQa.ts`.
- **Observed Limitation:** Consecutive scenes repeat the same dark backdrop, centered focal layout, push-in zoom, and card/diagram archetype; generating two videos on related topics yields near-identical visual templates.
- **Evidence:** Biafran War benchmark (`00:15–01:30` repetitive archival-card loop); `server/motionAiDirector.ts` has no diversity scoring or session fingerprint history.
- **Recommended Fix:** Implement the Phase 10 14-dimension visual fingerprint and soft-penalty diversity scorer (`PHASE_10_VISUAL_DIVERSITY.md`, `PHASE_10_SCORING_PROPOSAL.md`).
- **Relevant Files:** `server/motionAiDirector.ts`, `src/lib/motion/motionVisualQa.ts`, new `src/lib/motion/motionDiversityScorer.ts` (proposed).
- **Estimated Complexity:** Medium (M).

### DEF-009 (P1) — Single-Plane Flat Environments Without Set Dressing or Grounding
- **Existing Capability:** 12 `MotionEnvironmentPreset` backdrops with basic sky/mid/ground colors and `horizonRatio`.
- **Observed Limitation:** No interior walls, tables, counters, foliage framing, street planes, or floor contact planes; objects and characters float visually.
- **Evidence:** `src/lib/motion/motionTypes.ts:320-348`, `src/lib/motion/motionCanvasEngine.ts`.
- **Recommended Fix:** Adopt the 3-depth-plane environment architecture (`far / mid / fore`), floor grounding anchors, and reusable prop clusters specified in `PHASE_07_ENVIRONMENT_LIBRARY.md` and `PHASE_07_SET_DRESSING.md`.
- **Relevant Files:** `src/lib/motion/motionCanvasEngine.ts`, `src/lib/motion/motionSceneComposition.ts`, `src/lib/motion/motionTypes.ts`.
- **Estimated Complexity:** Large (L).

### DEF-010 (P1) — Zero Populated Curated GLB/GLTF Binaries
- **Existing Capability:** `motionGltfManifest.ts` enforces SPDX license, immutable revision hash, provenance URL, author, and reviewer sign-off.
- **Observed Limitation:** Zero verified CC0/Apache binaries are currently bundled in controlled storage (`Khronos ToyCar`, `AnimatedMorphCube`, `Cube` shortlisted; `CesiumMan` excluded pending trademark review).
- **Evidence:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md` (17 Dec 2026 checkpoint).
- **Recommended Fix:** Owned by Engineering Phase 6; prioritize 3–5 high-value CC0 product/vehicle/medical binaries with verified license headers, polygon budgets <= 30k triangles, and deterministic 2D fallback thumbnails.
- **Estimated Complexity:** Medium (M) — Owned by Engineering Phase 6.

### DEF-011 (P1) — Empty `animals` Category in Asset Registry
- **Existing Capability:** 6 animal presets (`animal-bird`, `animal-elephant`, `animal-fish`, `animal-dog`, `animal-lion`, `animal-butterfly`) exist in `MOTION_2D_ASSET_REGISTRY`.
- **Observed Limitation:** All 6 are categorized under `'nature'`, leaving `'animals'` with 0 direct entries and hurting category-filtered search/diversity balancing.
- **Evidence:** `src/lib/motion/assetRegistry.ts`.
- **Recommended Fix:** Add backward-compatible secondary category tags (`secondaryCategories: ['animals']`) or alias `'animals'` queries without mutating existing primary `category` values that saved projects/tests expect.
- **Relevant Files:** `src/lib/motion/assetRegistry.ts`, `src/lib/motion/assetResolver.ts`.
- **Estimated Complexity:** Small (S).

### DEF-012 (P1) — Mediabunny WebCodecs VP9 Cadence Post-Fix Export Verification Pending
- **Existing Capability:** Mediabunny WebCodecs muxing replaced legacy `MediaRecorder` in `motionVideoExporter.ts` to solve sparse VP9 keyframes seen in `The-Silent-Bio-Filter-How-Kidneys-Cleanse-Blood.webm`.
- **Observed Limitation:** Full `ffprobe` packet-cadence verification across all target resolutions (`1080×1920` 9:16, `1920×1080` 16:9, `1280×720`) and frame rates (24/30fps) is not yet recorded in release evidence.
- **Evidence:** `docs/MOTION_STUDIO_PRODUCTION_QUALITY_RESET.md`.
- **Recommended Fix:** Run automated `ffprobe` frame-delta check (`max_frame_delta <= 1.5 / fps`, `min_keyframe_interval <= 2s`) on exported WebM and Server MP4 for at least 3 golden stories before release.
- **Estimated Complexity:** Small (S).

### DEF-013 (P2) — Legacy `recommendedStyleId` Mismatch in `motionStoryCatalog.ts`
- **Existing Capability:** `motionStyles.ts` defines 11 canonical style IDs.
- **Observed Limitation:** `motionStoryCatalog.ts` references `anime-cinematic-illustration` (`story-05`), `dark-noir-suspense` (`story-07`, `story-17`), and `archival-aerial-montage` (`story-10`), which do not match canonical IDs (`anime-noir-typography`, `archival-aerial-doc`) and rely on fallback/alias handling.
- **Evidence:** Direct grep of `src/lib/motion/motionStoryCatalog.ts` vs. `src/lib/motion/motionStyles.ts`.
- **Recommended Fix:** Preserve existing story scripts verbatim; ensure `resolveMotionStyle` maps these 3 legacy aliases deterministically without triggering `STYLE_METADATA_UNRESOLVED` QA warnings, and verify via unit test.
- **Estimated Complexity:** Small (S).

### DEF-014 (P2) — `three-person-collaboration` Portrait `2700ms` Magnifier Recovery Position
- **Existing Capability:** Paired and 3-person choreography (`motionCharacterChoreography.ts`) passed CI #50075751858 for magnifier grip and parcel handoff palm layering.
- **Observed Limitation:** At `2700ms` in portrait mode, the magnifier rests slightly low beside the character's torso during recovery.
- **Evidence:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md` (17 Dec 2026 Phase 4 review note).
- **Recommended Fix:** Engineering Phase 4 to raise recovery wrist arc target by ~6–8% of torso height and re-verify portrait `2700ms` PNG frame.
- **Estimated Complexity:** Small (S) — Owned by Engineering Phase 4.

### DEF-015 (P2) — `product-headphones-over-ear` Visual Acceptance & AI Promotion Pending
- **Existing Capability:** Dedicated Three.js mesh, `approximation` 2D fallback, and turntable golden fixture implemented.
- **Observed Limitation:** Remains `aiSelectable: false` pending full 360-degree rotation frame review, 2D fallback inspection, and DPR 1 / 1.5 / 2 checks.
- **Evidence:** `src/lib/motion/assetRegistry.ts`, `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`.
- **Recommended Fix:** Complete Phase 5 frame inspection across `0°, 45°, 90°, 180°, 270°` in 16:9 and 9:16, then flip `aiSelectable: true`.
- **Estimated Complexity:** Small (S) — Owned by Engineering Phase 5.

### DEF-016 (P2) — WebGL Context-Loss Recovery Test Skipped in Local Chromium
- **Existing Capability:** `e2e/motion-three-webgl-recovery.spec.ts` exists.
- **Observed Limitation:** Test is currently skipped in local headless Chromium runtime; real context-loss recovery into 2D fallback is not continuously verified on every PR.
- **Evidence:** `docs/MOTION_STUDIO_VISUAL_ASSET_EXPANSION.md`.
- **Recommended Fix:** Run under SwiftShader/ANGLE WebGL context-loss simulation in CI (`WEBGL_lose_context` extension) and assert fallback canvas draws non-blank pixels without crash.
- **Estimated Complexity:** Medium (M).

### DEF-017 (P2) — 9:16 Portrait Legibility on Multi-Column Layouts
- **Existing Capability:** Compiler scales layers to target aspect ratio and `motionVisualQa.ts` checks `SMALL_FONT_SIZE` and `TEXT_OVERFLOW_ESTIMATE`.
- **Observed Limitation:** `comparison-split` (left/right) and horizontal `timeline-ribbon` squeeze text below comfortable mobile readability (`< 34px` on `1080×1920`) when exported for Instagram Reels / TikTok.
- **Evidence:** `src/lib/motion/motionProductionCompiler.ts`, `src/lib/motion/motionVisualQa.ts`.
- **Recommended Fix:** Automatically flip `comparison-split` to **top/bottom stacked split** and `timeline-ribbon` to **vertical orientation** whenever `aspectRatio === '9:16'` or `'4:5'`, keeping subtitles inside `y: 68%–80%` above platform chrome.
- **Estimated Complexity:** Medium (M).

### DEF-018 (P2) — Missing Floor Contact Shadows for Grounded Characters & Props
- **Existing Capability:** Characters render crisp silhouettes and optional `cutoutBorder`.
- **Observed Limitation:** Characters placed over bright environments (`studio-cyclorama`, `clinical-lab`, `historical-town`) lack soft elliptical contact shadows anchored to the floor plane, making them appear pasted on top.
- **Evidence:** Visual review of `motionCanvasEngine.ts` character drawing routine.
- **Recommended Fix:** Render a subtle radial-gradient contact ellipse (`rgba(0,0,0,0.18)` blurred, width = `0.62 * characterWidth`) beneath feet whenever `pose !== 'idle-bust'` and environment defines a floor plane.
- **Estimated Complexity:** Small (S).


## Reconciliation — 19 December 2026

The detailed entries above originated from an earlier baseline and must be read alongside this current-tree verification:

- **DEF-005:** The seven AI-selectable procedural 3D assets (silicon wafer, data towers, product phone, medical molecule, orbital satellite, architectural monument, industrial turbine) each declare `browserWebglFallback: 'approximation'`. `drawMotionThreePrimitiveFallback` implements all seven and `motionThreeRenderer.test.ts` asserts each draws. This resolves the earlier “12 of 15” implementation gap for the AI-selectable set. It does not claim pixel-level equivalence to native 3D or visual sign-off for headphones.
- **DEF-010:** The repository tree contains populated `Camera_01` and `industrial_microscope` packages, including GLTF, BIN and texture files plus ingestion manifests. The NIH3D glomerulus directory currently contains its manifest but no model binary. External packages remain pending human review; presence in source control is not production approval. Binary hash/integrity verification and visual/resource review remain acceptance work.
- **DEF-011:** Six animal illustrations have `secondaryCategories: ['animals']` while preserving `nature` as their stable primary category. The category lookup and tests are present; the old “zero animals” statement is stale.
- **Headphones:** A deterministic Canvas fallback function exists and the registry declares approximation support, but the asset remains `aiSelectable: false`. Full rotation and native-versus-fallback visual review across 16:9 and 9:16 is still required before promotion.

This reconciliation is based on the current `main` source tree at commit `6f40a5a`; automated CI for that commit is still running. Do not infer human asset approval or visual acceptance from code presence alone.
