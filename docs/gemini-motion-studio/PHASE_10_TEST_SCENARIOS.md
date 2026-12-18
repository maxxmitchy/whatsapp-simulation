# Phase 10 — Visual Scoring, Diversity & Continuity Test Scenarios (13 Coverage Scenarios)

**Scope:** Thirteen deterministic test scenarios covering every Workstream E3 condition (**character-heavy, scientific, medical, product, business/finance, historical, wildlife, travel, complex environments, mixed 2D/3D, portrait & landscape, long & short scenes, multi-subject scenes**) plus Workstream E4 cross-video diversity verification.  
**Threshold Status:** All numerical targets (`overallDiversityScore >= 72`, cosine similarity `< 0.45`, `fingerprintOverlap <= 0.55`) are **`PROPOSED THRESHOLDS`** pending Phase 10 implementation and calibration.

---

### Scenario 1 — Character-Heavy Continuity Protection (Careflux Pharmacy `story-02`)
- **Condition Covered:** Character-heavy story + continuity lock.
- **Input:** 5-scene storyboard (`story-02`) where Scenes 3, 4, and 5 remain inside the same pharmacy (`continuesLocationFromPrev: true`) with persistent pharmacist (`characterId: 'pharm-1'`, `identitySeed: 4021`, `wardrobe: 'lab-coat'`) and hero pack (`heroObjectId: 'med-1'`).
- **Expected Assertions:** `SoftRepetitionPenalty` assigns `0.00` to keeping `pharm-1`, `med-1`, and the pharmacy world; variety comes from cinematography (`wide → insert → medium` two-shot `hand-over`, `uniqueShotScalesCount >= 3`); `characterId` and `identitySeed` stay 100% invariant.

### Scenario 2 — Scientific Explainer Mechanism Clarity (`story-15` Aerospace Airfoil)
- **Condition Covered:** Scientific story.
- **Input:** 5-scene explainer on aircraft wing lift (`creativeVision.genre: 'science'`).
- **Expected Assertions:** Selects locked `rec-cam-diagram-framing` / `cutaway-2d` modality for lift mechanism; rejects decorative generic `cube-cluster` or dark espionage clichés; `GenreSuitability >= 0.85` (`PROPOSED THRESHOLD`).

### Scenario 3 — Medical & Clinical Accuracy Guard (Careflux `story-05` Human Pharmacist)
- **Condition Covered:** Medical story + domain guardrails.
- **Input:** 5-scene clinical consultation story (`creativeVision.genre: 'medical-healthcare'`, `requiresHumanCast: true`).
- **Expected Assertions:** Casts human pharmacist/clinician (`HUMAN_STORY_WITHOUT_PEOPLE` absent); enforces `0%` cartoon overshoot; preserves Careflux/Wellivox clinical accuracy guardrails (qualified human pharmacist, zero autonomous AI diagnosis).

### Scenario 4 — Product Showcase Single-Mode Exemption (Over-Ear Headphones)
- **Condition Covered:** Product story.
- **Input:** 5-scene product showcase (`creativeVision.genre: 'product-marketing'`, `requiresHumanCast: false`) centered on `product-headphones-over-ear` in `minimal-object-studio`.
- **Expected Assertions:** Does NOT falsely penalize staying in `studio-product` lighting or keeping `requiresHumanCast: false`; achieves variety across camera framing (`wide → turntable pause → cutaway → OTS → pedestal finale`).

### Scenario 5 — Business & Finance Grounded-Number Audit (`story-01` & Financial Ledger)
- **Condition Covered:** Business / Finance story + anti-hallucination gate (`DEF-003`).
- **Input:** (A) Brief with zero supplied numbers; (B) Brief quoting `"2.4x price gap"` in `creativeVision.verifiedNumbers`.
- **Expected Assertions:** Case A disqualifies/demotes invented numeric gauges/percentages (`violatesDataProvenance === true`); Case B permits clean grounded comparison bound to `sourceQuote: "2.4x price gap"`.

### Scenario 6 — Historical Documentary Anti-Repetition & Anti-Telemetry (Biafran War Benchmark)
- **Condition Covered:** Historical story.
- **Input:** 6-scene Biafran War storyboard where defective draft repeats `data-telemetry` + `archival-desk` + `medium` + `push-in` across Scenes 2–5.
- **Expected Assertions:** Raw draft scores `overallDiversityScore < 45` (`PROPOSED THRESHOLD`); ungrounded telemetry demoted; post-repair achieves `overallDiversityScore >= 78`, `maxConsecutiveArchetypeRun <= 2`, `maxConsecutiveCameraRun <= 2`, zero `REPETITIVE_VISUAL_GRAMMAR` warnings.

### Scenario 7 — Wildlife Relevance-Over-Novelty Guard (Coral Reef / Savanna)
- **Condition Covered:** Wildlife story + strict relevance gate.
- **Input:** Wildlife storyboard where `animal-fish` appeared in Scene 1; Scene 2 candidates include `animal-sea-turtle` (`relevance: 0.94`), `animal-fish` (`relevance: 0.86`, penalized `-0.08`), and unused `orbital-satellite` (`relevance: 0.05`, diversity bonus `+0.06`).
- **Expected Assertions:** `orbital-satellite` is hard-disqualified (`semanticRelevance < 0.55` → `S = -∞`); relevant wildlife asset wins cleanly with zero genre break.

### Scenario 8 — Travel & Geography Map-Ratio Discipline
- **Condition Covered:** Travel story.
- **Input:** 6-scene coastal journey storyboard (`creativeVision.genre: 'travel'`).
- **Expected Assertions:** `map-corridor` scenes remain `<= 30%` of total duration (at most 1–2 scenes); remaining scenes transition into coastal/street/human worlds (`coastal-horizon`, `env-market-street`) with `MAP_LEGIBILITY_RISK` zero (`<= 4` pins/labels visible at once).

### Scenario 9 — Complex Multi-Plane Environment & Temporal Continuity (`story-16` & `story-19`)
- **Condition Covered:** Complex environment story (rain hydrology / day-to-night clean energy).
- **Input:** 5-scene clean energy story transitioning `day → dusk → night` (`story-19`).
- **Expected Assertions:** Lighting and `timeOfDay` progress monotonically (`day → dusk → night`) without arbitrary back-and-forth flicker; 3-plane parallax (`far / mid / fore`) stays within frame contrast ceilings (`far <= 35%`, `mid <= 65%`).

### Scenario 10 — Mixed 2D/3D Hybrid Lighting & Fail-Closed WebGL Parity
- **Condition Covered:** Mixed 2D/3D story.
- **Input:** 5-scene explainer combining 2D `person-doctor` + `microscope` with 3D `medical-molecule` (`scientific-clinical` lighting).
- **Expected Assertions:** 2D shadow direction matches 3D top-left `315°` key light; `visualFallbackIntent` is populated for preview resilience while `assetResolver.ts` remains strictly fail-closed on unknown IDs and Browser WebM export honors fail-closed WebGL integrity.

### Scenario 11 — Portrait (`9:16`) & Landscape (`16:9`) Dual-Aspect Adaptation
- **Condition Covered:** Portrait & landscape adaptation.
- **Input:** Same 5-scene storyboard compiled via `recompileStoryboardForAspectRatio` for `16:9` (`1280×720`) and `9:16` (`720×1280`).
- **Expected Assertions:** `comparison-split` uses left/right in `16:9` and stacked top/bottom in `9:16`; `timeline-ribbon` flips to `'vertical'` in `9:16`; all vital `9:16` faces, headers, and captions stay within `y: 13%–79%`, `x: 8%–86%` with zero `TEXT_FOCAL_COLLISION` or `SAFE_AREA_VIOLATION`.

### Scenario 12 — Long (`12–15s`) vs Short (`4–5s`) Scene Pacing & Emotional Hold Exemption
- **Condition Covered:** Long & short scenes + `holdJustification`.
- **Input:** Storyboard containing a brisk `4,500 ms` opening hook beat (`>= 2` beats, caption `>= 1,200 ms` clearing `SHORT_TEXT_DURATION`) AND a `14,000 ms` reflective biographical scene holding `close-up` + `settle` with explicit `holdJustification`.
- **Expected Assertions:** Short hook never flashes unreadable `< 1.2s` captions; long reflective scene incurs `0.00` camera repetition penalty and does NOT fail `VISUAL_STAGNATION` falsely when justified, while an *unjustified* 12s frozen slide STILL fails `VISUAL_STAGNATION` (`severity: 'error'`, verified in `motionAiProduction.test.ts:1142–1165`).

### Scenario 13 — Multi-Subject Scene Staging + Cross-Video Diversity Batch (Workstream E4)
- **Condition Covered:** Multi-subject scene (`>= 3` characters) + cross-video diversity testing.
- **Input:**
  - *Part A (Multi-Subject):* 3-person pharmacy/Quizare review scene (`rec-human-group-collaborate`, staggered `identitySeed`, tiered depth scale).
  - *Part B (Cross-Video Same Prompt):* `story-12` run twice with `visualVariationSeed = 0` (must be byte-identical), then with `visualVariationSeed = 1` + `recentVisualFingerprints` (must produce `fingerprintOverlap <= 0.55`, `semanticRelevance >= 0.80`).
  - *Part C (Cross-Video 5-Genre Batch):* Sequential generation of History, Wildlife, Product, Medical, and Suspense prompts in one session.
- **Expected Assertions:** Part A passes `CHARACTER_GROUP_STAGING` with zero face/shoulder occlusion; Part B guarantees deterministic replay on `seed = 0` and fresh valid treatment on `seed = 1`; Part C achieves pairwise video-level fingerprint cosine similarity `< 0.45` (`PROPOSED THRESHOLD`) with zero dark-atlas leakage across unrelated genres.
