# Phase 10 — Multi-Objective Candidate Scoring & Soft-Penalty Proposal

**Target Integration Point:** New pure TypeScript module `src/lib/motion/motionDiversityScorer.ts` (`PROPOSED / UNREGISTERED`), invoked deterministically by `server/motionAiDirector.ts` (post-generation normalization/reranking) and `src/lib/motion/motionVisualQa.ts` (diagnostics reporting).

---

## 1. Strict Priority Hierarchy (Relevance Always Beats Novelty)

A diversity engine that picks an irrelevant asset just because it hasn't been used recently is **worse** than repetition. Therefore, candidate selection follows a strict **gated multi-objective score** `S(c)` over candidate visual choices `c` (asset, environment, layout, camera recipe, transition):

### Hard Eligibility Gate (Pre-Filter)
A candidate `c` is **disqualified (`S = -∞`)** before scoring if ANY of the following fail:
1. `c.status !== 'available'` or `c.aiSelectable !== true` in `assetRegistry.ts`.
2. `c.semanticRelevance < 0.55` (never force an unrelated prop/world for novelty).
3. `c.violatesDataProvenance === true` (e.g., numeric gauge without verified numbers).
4. `c.violatesContinuityLock === true` (e.g., changing a recurring character's wardrobe/identitySeed mid-scene without script motivation).

### Weighted Multi-Objective Formula (Normalized `0.00 – 1.00`)

```
S(c) = 0.34 * Relevance(c)
     + 0.22 * StorytellingClarity(c)
     + 0.14 * ContinuityAlignment(c)
     + 0.12 * GenreSuitability(c)
     + 0.08 * AssetQualityTier(c)
     + 0.06 * DiversityBonus(c)
     + 0.04 * PerformanceSafety(c)
     - SoftRepetitionPenalty(c)
```

| Factor | Weight | How It Is Computed Deterministically |
| :--- | :---: | :--- |
| **`Relevance(c)`** | `0.34` | Token + semantic tag overlap between scene narration/nouns and `assetRegistry` `tags[]`, `category`, and `secondaryCategories[]` |
| **`StorytellingClarity(c)`** | `0.22` | Silhouette readability at target `aspectRatio` (`9:16` penalizes dense horizontal multi-column schematics; rewards vertical-safe compositions) |
| **`ContinuityAlignment(c)`** | `0.14` | `+1.0` when preserving locked `characterId`/`heroObjectId`/contiguous location (`continuesLocationFromPrev`), neutral `0.5` on intentional scene cut |
| **`GenreSuitability(c)`** | `0.12` | Affinity table matching `storyTreatment.genre` (18 genres) against style/environment/lighting/transition appropriateness |
| **`AssetQualityTier(c)`** | `0.08` | `1.0` for verified dedicated 3D (with 2D fallback) or Tier-1 procedural 2D; `0.65` for 3D without WebGL fallback (`browserWebglFallback === 'unavailable'`); `0.40` for generic 3D placeholders (`cube-cluster`, `prism`) |
| **`DiversityBonus(c)`** | `0.06` | Mild tie-break reward (`0.0–1.0`) when `c` introduces an underused valid modality, shot scale, or camera recipe |
| **`PerformanceSafety(c)`** | `0.04` | `1.0` when frame draw budget `<= 1.5 ms` and zero WebGL fallback risk; `0.5` when stacking `> 2` heavy 3D/particle layers |

---

## 2. Soft Exponential Repetition Penalty (`SoftRepetitionPenalty(c)`)

Penalties are **soft and bounded (`max 0.22`)** so they break ties and prevent robotic loops, yet can **never** override a strongly relevant candidate (`+0.34` relevance advantage) or break protected continuity:

```ts
// Exponential decay over scene distance d (d = 1 is immediately previous scene)
// Protected continuity dimensions (same character, locked hero object, contiguous room) have decayMultiplier = 0!
function computeSoftPenalty(candidate, historyWindow, sessionWindow): number {
  let penalty = 0;

  // 1. Immediate consecutive scene/beat repetition (d = 1..3)
  for (const prev of historyWindow) { // last 3 scenes
    const decay = Math.pow(0.55, prev.distance); // 0.55, 0.30, 0.17
    if (!candidate.isContinuityProtected) {
      if (candidate.primaryAssetId === prev.primaryAssetId) penalty += 0.14 * decay;
      if (candidate.archetype === prev.archetype) penalty += 0.10 * decay;
      if (candidate.compositionLayout === prev.compositionLayout) penalty += 0.08 * decay;
    }
    // Always evaluate cinematography variety unless holdJustification is set
    if (!candidate.holdJustification) {
      if (candidate.shotScale === prev.shotScale && candidate.cameraMotion === prev.cameraMotion) {
        penalty += 0.12 * decay;
      }
      if (candidate.transitionType !== 'none' && candidate.transitionType === prev.transitionType) {
        penalty += 0.07 * decay;
      }
    }
  }

  // 2. Cross-video session tie-break penalty (last 5 videos in session, gentle cap <= 0.06)
  for (const pastVideo of sessionWindow) {
    if (candidate.openingEnvironment === pastVideo.openingEnvironment) penalty += 0.03;
    if (candidate.openingArchetype === pastVideo.openingArchetype) penalty += 0.02;
  }

  return Math.min(0.22, penalty);
}
```

---

## 3. Seeded Determinism & Diagnostics Payload

- **Deterministic Tie-Breaking:** If two candidates score within `0.015` of each other, break ties deterministically using `hash32(projectSeed + sceneIndex + candidate.id)`—never `Math.random()`. Re-running the same prompt with the same seed reproduces identical visual decisions; clicking **"Generate Alternate Visual Take"** increments `visualVariationSeed` (`0 → 1 → 2`) to explore fresh valid treatments cleanly.
- **Diagnostics Output (Attached to QA Report, Hidden from Final Video UI):**
  ```ts
  export interface MotionDiversityDiagnostics {
    overallDiversityScore: number; // 0..100 (target >= 72 for >= 4-scene videos)
    uniqueModalitiesCount: number;
    uniqueShotScalesCount: number;
    maxConsecutiveArchetypeRun: number;
    maxConsecutiveCameraRun: number;
    protectedContinuityLinksCount: number;
    topPenaltiesApplied: Array<{ sceneId: string; dimension: string; penalty: number; actionTaken: string }>;
  }
  ```

---

## 4. Engineering Handoff Specification (Phase 10)

- **Problem:** `server/motionAiDirector.ts` has no programmatic variety scoring or deterministic alternate-take mechanism; `motionVisualQa.ts` only emits passive `LOW_SCENE_VARIETY` warnings after the fact.
- **Relevant Files:** New `src/lib/motion/motionDiversityScorer.ts` (`PROPOSED`), `server/motionAiDirector.ts`, `src/lib/motion/motionVisualQa.ts`, `src/lib/motion/motionAiTypes.ts` (optional `visualVariationSeed` and `recentVisualFingerprints` on `MotionAiBriefSchema`).
- **Implementation Approach:** Pure TypeScript stateless scorer with zero external dependencies; invoked during `normalizeStoryboard` to repair consecutive camera/shot/transition monotony (`maxConsecutiveCameraRun <= 2`) and surfaced in `motionVisualQa.ts` as a structured `diversityScore`.
- **Backward Compatibility:** 100% additive; default `visualVariationSeed = 0` preserves deterministic CI test fixtures.
- **Performance Implications:** `< 1 ms` total per storyboard (6–15 scenes).
- **Regression Tests Required:** Implement all 6 test scenarios defined in `PHASE_10_TEST_SCENARIOS.md` in `src/lib/motion/motionDiversityScorer.test.ts`.
- **Priority:** **P1** | **Estimated Complexity:** **Medium (M)**.
