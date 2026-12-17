# Phase 10 — Visual Diversity & Continuity Regression Test Scenarios

These 6 deterministic test scenarios validate that the Phase 10 diversity scorer eliminates template monotony **without** introducing irrelevant assets, visual chaos, or broken character/world continuity.

---

### Scenario 1 — Biafran War Anti-Repetition & Anti-Telemetry Regression
- **Input:** 60-second historical documentary storyboard on the Biafran War containing 6 scenes, with an intentionally defective draft where Scenes 2, 3, 4, and 5 all use `archetype: 'data-telemetry'`, `environmentPreset: 'archival-desk'`, `shotType: 'medium'`, `cameraAction: 'push-in'`, and `illustrationPreset: 'document-dossier'`.
- **Expected Scorer & Repair Output:**
  - Raw draft `overallDiversityScore < 45` (fails threshold `>= 72`).
  - Quantitative guard flags and demotes ungrounded telemetry scenes (`DEF-003`).
  - Diversity repair varies `shotType` (`wide → medium → close-up → map → medium → wide`), `cameraAction` (`push-in → settle → pan-right → punch-in → pull-out`), and modality (`character-2d`, `illustration-2d`, `map-corridor`).
  - Post-repair `overallDiversityScore >= 78`, `maxConsecutiveArchetypeRun <= 2`, `maxConsecutiveCameraRun <= 2`, zero `REPETITIVE_VISUAL_GRAMMAR` warnings.

### Scenario 2 — Continuity Protection Guard (Do Not Break Named Characters or Same Room)
- **Input:** Careflux `story-02-phone-tap-to-pharmacy-counter` where Scenes 3, 4, and 5 all occur inside the same pharmacy (`continuesLocationFromPrev: true`) with the same pharmacist (`characterId: 'pharm-1'`, `identitySeed: 4021`, `wardrobe: 'lab-coat'`) and same hero medicine pack (`heroObjectId: 'med-1'`).
- **Expected Behavior:**
  - `SoftRepetitionPenalty` assigns **`0.00` penalty** to retaining `pharm-1`, `med-1`, and the pharmacy environment across Scenes 3–5.
  - Variety is achieved purely through **cinematography** (Scene 3 wide counter establish → Scene 4 close-up barcode/batch inspection → Scene 5 medium two-shot `hand-over`).
  - Assertion: `characterId`, `identitySeed`, `wardrobe`, and `heroObjectId` remain 100% invariant while `uniqueShotScalesCount >= 3`.

### Scenario 3 — Relevance-Over-Novelty Guard (No Forced Weirdness)
- **Input:** Culinary story about simmering soup in a home kitchen (`genre: 'food-culinary'`) where `food-bowl` was already used in Scene 1. Candidate pool includes `food-cooking-pot` (`relevance: 0.94`), `food-bowl` (`relevance: 0.88`, penalized `-0.08`), and unused `orbital-satellite` (`relevance: 0.05`, diversity bonus `+0.06`).
- **Expected Behavior:**
  - `orbital-satellite` is **hard-disqualified** at the `semanticRelevance < 0.55` gate (`S = -∞`).
  - `food-cooking-pot` wins cleanly over repeated `food-bowl`, keeping 100% genre authenticity while improving variety.

### Scenario 4 — Same-Prompt Alternate Visual Take (`visualVariationSeed` Determinism)
- **Input:** Identical prompt (`story-12-how-electricity-reaches-socket`) run twice with `visualVariationSeed = 0`, then once with `visualVariationSeed = 1` and `recentVisualFingerprints` containing Take 0's fingerprint.
- **Expected Behavior:**
  - Both `seed = 0` runs produce **byte-identical** normalized storyboards (deterministic CI stability).
  - `seed = 1` run produces a meaningfully distinct opening environment / camera recipe / shot cadence (`fingerprintOverlap <= 0.55`) while remaining 100% faithful to electricity infrastructure (`semanticRelevance >= 0.80` on every scene).

### Scenario 5 — Cross-Video Five-Genre Batch Non-Collapse
- **Input:** Sequential batch of 5 distinct prompts generated in one session: (1) Historical Documentary, (2) Wildlife Ocean Reef, (3) Consumer Product Headphones, (4) Healthcare Pharmacy, (5) Cybersecurity Phishing.
- **Expected Behavior:**
  - All 5 outputs select distinct primary `(styleId, lightingPreset, openingEnvironment, paletteLuminanceBand)` signatures.
  - Zero dark-atlas/dossier leakage into Wildlife, Product, or Pharmacy videos.
  - Pairwise video-level fingerprint cosine similarity `< 0.45` across all 10 genre pairs.

### Scenario 6 — Deliberate Emotional Hold Exemption (`holdJustification`)
- **Input:** Human-interest biography where Scene 4 holds a calm `close-up` + `cameraAction: 'settle'` across two consecutive 2.5-second beats with explicit `holdJustification: "Uninterrupted emotional realization during key testimony"`.
- **Expected Behavior:**
  - Diversity scorer respects `holdJustification` and applies **`0.00` camera repetition penalty**; `VISUAL_STAGNATION` is NOT triggered falsely on justified emotional holds.
