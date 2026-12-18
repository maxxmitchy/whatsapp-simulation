# Phase 9 — Gemini Visual Director Architecture & Whole-Story Direction

**Repository:** `maxxmitchy/whatsapp-simulation` (`main`)  
**Verified Live Source Inspected (17 Dec 2026):** `server/motionAiDirector.ts` (1,625 lines), `src/lib/motion/motionAiTypes.ts` (442 lines), `src/lib/motion/motionProductionCompiler.ts`, `src/lib/motion/assetRegistry.ts`, `src/lib/motion/assetResolver.ts`, `src/lib/motion/motionAiProduction.test.ts`.  
**Mission:** Evolve Motion Studio's existing Gemini director into a **story-first, genre-aware film-production intelligence**—extending existing `creativeVision` and `productionBible` contracts while strictly preserving user scripts, narration, timing, audio sync, fail-closed asset resolution, and `'globe-3d'` / `'none'` compatibility.

---

## 1. Verified Live Director State & Remaining Creative Gaps

### Already Verified Implemented on `main`
1. **Dynamic Canonical Asset Allowlists (`server/motionAiDirector.ts:129–145, 952` + `motionAiProduction.test.ts:52–75`):** `VALID_ILLUSTRATIONS` (all 52 available 2D presets) and `VALID_3D_VISUALS` (all 7 AI-selectable 3D primitives plus `'globe-3d'` and `'none'`) are now dynamically derived from `MOTION_2D_ASSET_REGISTRY` and `MOTION_3D_ASSET_REGISTRY`, and injected dynamically into the Gemini prompt at line `952`.
2. **Existing Story-Level Fields (`src/lib/motion/motionAiTypes.ts:294–330`):** `MotionAiStoryboardSchema` already includes `creativeVision` (`narrativeConcept`, `targetAudience`, `visualApproach`, `pacingProfile`, `retentionArc`, `typographyDirection`, `soundscapeDirection`) and `productionBible` (`palette`, `lighting`, `cameraMotif`, `soundDesign`, `characters[]`).
3. **Bounded Beat 3D Behaviors (`server/motionAiDirector.ts:956` + `motionAiProduction.test.ts:77–96`):** `MotionAiVisualBeatSchema.threeAnimationBehaviors` (`orbit`, `float`, `rotate`, `pulse`, `path-follow`, `entrance`, `exit`, `explode`, optional `startOffsetMs`) is already implemented and prompted.

### Remaining Production Gaps Addressed by Phase 9
1. **No Genre Grammar or Grounded-Data Ledger Inside `creativeVision` / `productionBible`:** While `creativeVision` and `productionBible` exist, they do not yet declare a canonical `genre` (24 genres), `requiresHumanCast`, `verifiedNumbers[]`, `heroObjects[]`, `recurringEnvironments[]`, or `antiClichéGuardrail`.
2. **Unchecked Quantitative Fabrication (`DEF-003`):** Without `verifiedNumbers[]` and per-scene `dataProvenance`, Gemini can still emit `data-telemetry` dials, invented percentages, or generic `"Surface / Mid-Zone / Deep Zone"` cutaways when narrating human/historical stories.
3. **Cross-Scene Template Collapsing (`DEF-008`):** Without Phase 10 diversity diagnostics, consecutive scenes and unrelated topics can fall back onto repetitive `hero-hook → map-corridor → data-telemetry → cutaway-cross-section → cinematic-finale` patterns.
4. **Live Scene-Count Schema Mismatch (Flagged for Engineering Alignment):** `server/motionAiDirector.ts:932` computes `sceneTarget = Math.max(5, Math.min(24, Math.round(brief.durationSec / 12)))` (e.g., `15` scenes for `180 s`), whereas `MotionAiStoryboardSchema` (`src/lib/motion/motionAiTypes.ts:331`) enforces `scenes.min(5).max(10)`. Engineering must align these bounds before supporting 120–180s long-form briefs.

---

## 2. Five-Stage Film-Team Direction Pipeline (Extending Existing Single Endpoint)

Rather than introducing a slow multi-agent server loop, Phase 9 enriches the existing structured JSON output in `server/motionAiDirector.ts` so Gemini emits extended `creativeVision` and `productionBible` fields **before** `scenes[]`, conditioning every downstream scene on the committed story world:

### Stage 1 — Screenwriter & Story Analyst (Extending `creativeVision`)
- Selects **1 primary genre** from the 24 canonical genres in `PHASE_09_GENRE_PROMPTS.md` (`genre`), plus `emotionalTone`.
- Sets **`requiresHumanCast: boolean`** (`true` whenever the narrative centers on patients, citizens, workers, shoppers, students, families, historical communities, or creators—preventing `HUMAN_STORY_WITHOUT_PEOPLE`).
- Builds **`verifiedNumbers[]`**: extracts *only* explicit numbers, dates, or percentages actually present in the user brief or `sourceAccuracyNote`. **If `verifiedNumbers` is empty, invented gauges, percentages, and quantitative bar charts are strictly prohibited.**
- Sets an explicit **`antiClichéGuardrail`** string naming the visual cliché to reject for this specific story.

### Stage 2 — Production Designer (Extending `productionBible`)
- Locks `palette`, `lighting`, `cameraMotif`, `soundDesign`, and `characters[]` (already present in `motionAiTypes.ts:324–330`), adding **`recurringEnvironments[]`** (`1–4` coherent worlds so a 60s video never jumps randomly across 8 unrelated backdrops) and **`heroObjects[]`** (persistent `objectId`, canonical `assetId`, fallback 2D ID, and consistent color across scenes).

### Stage 3 — Cinematographer & Animation Director (`scenes[]` + `beats[]`)
- Chooses the right **renderer modality** per beat (`character-2d`, `illustration-2d`, `cutaway-2d`, `native-3d`, `hybrid-2d-3d`, `map-corridor`, `curated-gltf`) based on subject truth—never forcing 3D `data-towers` or `silicon-wafer` into food, wildlife, or historical human stories.
- Enforces **Shot-Scale Rhythm** (`wide → medium → close-up/insert → split → wide pull-out`) and assigns deterministic Phase 8 recipes (`rec-*` / `tt-*`), optional `focalAnchor`, and explicit `holdJustification` on stillness beats.
- Preserves **`use3DVisual`** values strictly within `VALID_3D_VISUALS` (AI-selectable 3D primitives union `'globe-3d'` and `'none'`).

### Stage 4 — Script Supervisor & Diversity Gate (Deterministic TypeScript Validation in `server/motionAiDirector.ts`)
Executed synchronously after JSON parsing, **strictly respecting the Phase 2 fail-closed contract of `src/lib/motion/assetResolver.ts:22–58`** (runtime renderers never perform silent asset substitution):
1. **Canonical Allowlist Enforcement (Already Live):** Continue validating `illustrationPreset` against `VALID_ILLUSTRATIONS` and `use3DVisual` against `VALID_3D_VISUALS` (preserving `'globe-3d'` and `'none'` verbatim). If a future AI-director planning helper proposes an unregistered ID during generation, map it *explicitly at planning normalization time* with a logged diagnostic—never silently inside `assetResolver.ts`.
2. **Quantitative Provenance Audit (`PROPOSED`):** If a scene emits `archetype: 'data-telemetry'`, `metricTo`, or numeric `chartData` without a matching `dataProvenance.sourceQuote` grounded in `creativeVision.verifiedNumbers` (or user prompt digits) and is not explicitly marked `'qualitative-conceptual'`, demote the scene to `'character-explainer'`, `'process-flow'`, or illustration-led staging.
3. **Human Presence Audit (`PROPOSED`):** If `creativeVision.requiresHumanCast === true` and `< 25%` of scenes include characters or `person-*` assets, trigger a deterministic repair pass adding grounded human staging.
4. **Phase 10 Diversity Feedback (`PROPOSED`):** Score consecutive scenes across the 16 Phase 10 dimensions; if consecutive framing/modality repetition exceeds the proposed threshold, vary shot scale, camera action, or secondary modality without distorting narrative meaning.

### Stage 5 — Compiler Safety & Responsive Adaptation (`motionProductionCompiler.ts`)
- Enforces mutually exclusive `9:16` / `16:9` safe columns (`PHASE_07_SET_DRESSING.md`).
- Stacks `comparison-split` vertically and flips `timeline-ribbon` to `'vertical'` on `9:16` and `4:5`.
- Preserves user/catalog narration text, timing, and audio cues verbatim whenever `sourceStoryId` or user-supplied script lines are present.

---

## 3. Actionable Prompt Specification (Workstream D5 — Ready to Wire Into `buildStoryboardSystemInstruction`)

Append the following modular creative-director directives cleanly into `buildStoryboardSystemInstruction()` (`server/motionAiDirector.ts`) without removing any existing domain guardrails (Careflux/Wellivox/QUIZARE rules at lines `103–107` remain mandatory and unchanged):

```text
CREATIVE DIRECTION & GENRE INTELLIGENCE RULES:
11. Commit to Genre & Visual Bible First: Populate creativeVision (including genre, emotionalTone, requiresHumanCast, verifiedNumbers, antiClichéGuardrail) and productionBible (including recurringEnvironments and heroObjects) BEFORE designing scenes[]. Every scene must honor the committed cast identities, palette, lighting, and world continuity.
12. Zero Fabricated Numbers or Telemetry: Extract ONLY real figures/dates stated in the user brief or sourceAccuracyNote into creativeVision.verifiedNumbers. If verifiedNumbers is empty, DO NOT emit percentage gauges, numeric bar charts, telemetry dials, or generic "Surface / Mid-Zone / Deep Zone" cutaway labels.
13. Match Visual Modality to Story Truth: Use grounded human characters for human, medical, retail, classroom, civic, and historical stories; procedural 2D illustrations/cutaways for biological, mechanical, culinary, traffic, and hydrological explainers; native 3D primitives ONLY when a registered 3D object genuinely elevates the beat; map-corridor ONLY when geography/routes explain the narration.
14. Preserve Legacy & Fail-Closed Contracts: Select illustrationPreset ONLY from the provided live VALID_ILLUSTRATIONS list and use3DVisual ONLY from VALID_3D_VISUALS (preserving 'globe-3d' for hero 3D globes and 'none' when no 3D visual is needed). Never invent unregistered asset IDs.
15. Genre Anti-Cliché & Shot-Scale Rhythm: Never repeat the same (shotType, cameraAction) pair across >2 consecutive beats without an explicit holdJustification. Maintain deliberate stillness (settle) on emotional turns and closing takeaways. Keep 9:16 faces, titles, and captions strictly inside y:13%-79%, x:8%-86%.
16. Active Genre Module Injection: [Inject the single matched genre block (3-4 lines: Visual Language, Style/Lighting, Pacing/Camera, Anti-Cliché Rule) selected from PHASE_09_GENRE_PROMPTS.md based on prompt classification.]
```

---

## 4. Complete Engineering Handoff Contract (Phase 9)

- **Problem Statement:** Although `VALID_ILLUSTRATIONS` and `VALID_3D_VISUALS` are now dynamically synchronized (`server/motionAiDirector.ts:129–145, 952`), the director still lacks structured genre grammar injection, a verified-number provenance gate against hallucinated gauges (`DEF-003`), cross-scene object/environment continuity fields, and alignment between `sceneTarget` (`max 24`, line `932`) and `MotionAiStoryboardSchema.scenes` (`max 10`, `motionAiTypes.ts:331`).
- **Current Capability:** Live dynamic registry allowlists (`VALID_ILLUSTRATIONS`, `VALID_3D_VISUALS`), existing `creativeVision` and `productionBible` schemas, bounded beat `threeAnimationBehaviors`, and fail-closed `assetResolver.ts`.
- **Exact Limitation:** No `genre` / `verifiedNumbers` / `dataProvenance` / `heroObjects` / `recurringEnvironments` fields; no deterministic post-parse quantitative-fabrication guard; `sceneTarget` vs `scenes.max(10)` mismatch for briefs `> 120s`.
- **Proposed Improvement:**
  1. Add strictly optional additive fields to existing `MotionAiCreativeVisionSchema`, `productionBible`, `MotionAiScenePlanSchema`, and `MotionAiVisualBeatSchema` per `PHASE_09_SCENE_PLAN_SCHEMA_PROPOSAL.md` (keeping `'globe-3d'` and `'none'` untouched!).
  2. Inject the active matched genre module (1 of 24 from `PHASE_09_GENRE_PROMPTS.md`) plus Rules `11–16` into `buildStoryboardSystemInstruction()`.
  3. Add deterministic post-parse `dataProvenance` audit and `requiresHumanCast` audit inside `normalizeStoryboardPayload()`.
  4. Align `MotionAiStoryboardSchema.scenes.max(...)` with `sceneTarget` in `server/motionAiDirector.ts:932` (either raising schema max to `24` or clamping `sceneTarget` to `10` consistently).
- **Affected Files:** `server/motionAiDirector.ts`, `src/lib/motion/motionAiTypes.ts`, `src/lib/motion/motionProductionCompiler.ts`, `src/lib/motion/motionAiProduction.test.ts`, `server/motionFidelity.test.ts`.
- **Dependencies:** Independent of Engineering Phases 4–6; leverages existing dynamic registry sync (`P3-001` already landed) and optionally integrates Phase 10 diversity scoring.
- **Backward Compatibility:** 100% additive; legacy storyboards without new optional fields compile identically; `'globe-3d'` and `'none'` remain untouched.
- **Performance Implications (Unmeasured Estimate):** Adding ~250–450 prompt tokens for the active genre module and extended bible instructions (estimated `< 150 ms` LLM latency delta, unmeasured); deterministic TypeScript post-parse validation `< 2 ms` target estimate.
- **Security / Licensing:** Sanitize all prompt inputs; keep API keys strictly server-side; retain `sanitizeSvgMarkup` (`motionAiProduction.test.ts:208–226`); reject arbitrary external asset URLs.
- **Regression Tests Required:**
  1. Keep `AI director asset allowlists stay synchronized with the canonical registry` (`motionAiProduction.test.ts:52–75`) green.
  2. Verify ungrounded numeric gauge/percentage in a historical narrative fixture is stripped/converted when `verifiedNumbers` is empty.
  3. Verify `requiresHumanCast: true` stories contain grounded human presence.
  4. Verify `'globe-3d'` and `'none'` round-trip cleanly through `normalizeStoryboardPayload` and `compileStoryboardToMotionProject`.
  5. Verify scene-count ceiling alignment for `180 s` briefs.
- **Visual Acceptance Criteria:** Blind review across 6 distinct genres confirms zero generic dark-atlas template collapsing, zero fabricated numbers, consistent cast/prop identity across scenes, and respectful genre-authentic lighting.
- **Priority:** **P1** | **Estimated Complexity:** **Medium (M)**.
