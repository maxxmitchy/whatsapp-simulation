# Phase 10 — 16-Dimension Visual Quality & Diversity Scoring Proposal

**Target Integration Point:** New pure TypeScript module `src/lib/motion/motionDiversityScorer.ts` (`PROPOSED / UNREGISTERED`), consumed deterministically by `server/motionAiDirector.ts` (post-generation normalization/reranking) and `src/lib/motion/motionVisualQa.ts` (diagnostics reporting).  
**Status Disclosure:** All numerical thresholds, weights, and score floors below are explicitly **`PROPOSED THRESHOLDS`** (not yet automated in CI or empirically calibrated against production runs). Live CI currently enforces `motionVisualQa.ts` (`score >= 75` with `0` errors) and `e2e/motion-export-parity.spec.ts` (`overallSsim >= 0.90`, `fifthPercentileFrameSsim >= 0.82`).

---

## 1. Sixteen-Dimension Scoring Framework (Workstreams E1 & E2 Complete Methodology)

| # | Dimension (E1) | What It Measures | Evaluation Method | Range & Proposed Weight | Proposed Failure Condition (`PROPOSED THRESHOLD`) | Auto vs Human | Known Limitations & Evidence Required |
| :-: | :--- | :--- | :--- | :---: | :--- | :---: | :--- |
| 1 | **Story Accuracy & Factual Fidelity** | Narration preservation, domain rules (Careflux/Wellivox/QUIZARE), zero fabricated stats | `dataProvenance` audit + prompt-diff check + human review | `0–5` (`10%`) | Any fabricated percentage/gauge or domain rule breach (`score <= 2`) | Hybrid | Automated regex cannot judge subtle nuance; requires human script check |
| 2 | **Visual Relevance to Narration** | Semantic alignment between beat narration and chosen assets/worlds | Token/tag overlap against `assetRegistry.ts` + human judgment | `0–5` (`9%`) | Unrelated asset (`semanticRelevance < 0.55`) or `score <= 2` | Hybrid | Tag overlap misses visual metaphor; requires human verification |
| 3 | **Subject Clarity & Focal Hierarchy** | Single clear focal point per beat without clutter | Layer count & bounding-box dominance + human visual inspection | `0–5` (`8%`) | `> 2` competing hero cards/subjects simultaneously (`score <= 2`) | Hybrid | Automated bbox math cannot measure perceptual eye-flow; needs PNG review |
| 4 | **Composition Quality** | Rule-of-thirds / centered balance, clean negative space, zero crowding | Safe-column geometry + `TEXT_FOCAL_COLLISION` + human eye | `0–5` (`7%`) | Colliding hero/overlay boxes or lopsided crop (`score <= 2`) | Hybrid | Aesthetic balance requires human review of keyframe PNGs |
| 5 | **Character Visual Quality & Proportion** | Expressive anatomy, grip/handoff accuracy, distinct cast identities | `CHARACTER_GROUP_STAGING` + rendered frame inspection | `0–5` (`7%`) | Detached prop grip, palm clipping, cloned cast, or `HUMAN_STORY_WITHOUT_PEOPLE` | Hybrid | Visual defects like low magnifier recovery require human PNG review |
| 6 | **Object & Product Realism** | Silhouette recognition, accurate proportions, clean lighting/shading | Registry tier check + contact-sheet / frame inspection | `0–5` (`6%`) | Generic placeholder (`cube-cluster`) used for concrete object, or clipped stroke | Hybrid | Silhouette appeal is subjective; needs light/dark PNG contact sheets |
| 7 | **Environment Believability & Depth** | Coherent 3-plane parallax, `stageBaselineY` grounding, contact shadows | `environmentPreset` coverage + human grounding inspection | `0–5` (`6%`) | Floating characters/props or unrelated jarring background jump | Hybrid | Shadow grounding realism requires human visual inspection |
| 8 | **Animation Smoothness & Naturalness** | Organic easing, deterministic progression, zero jank/stagnation | `VISUAL_STAGNATION` (`error`) + `pkt_dts_delta` + human playback | `0–5` (`7%`) | Frozen `> 4.5s` beat without `holdJustification` or robotic linear slide | Hybrid | Smoothness must be judged on real exported 30fps video playback |
| 9 | **Camera Framing & Rhythm** | Shot-scale progression (`wide → medium → close-up`), motivated cuts | Beat `shotType` / `cameraAction` sequence check + human watch | `0–5` (`6%`) | `>= 3` consecutive identical `(shotScale, cameraAction)` without hold reason | Hybrid | Emotional timing needs human video watch |
| 10 | **Visual Continuity Across Scenes** | Persistent `characterId`/`identitySeed`, `heroObjects`, coherent world/time | Continuity ledger audit across `scenes[]` + human watch | `0–5` (`7%`) | Wardrobe/seed drift or abrupt unmotivated time-of-day flip | Hybrid | Narrative continuity across cuts requires full-clip human watch |
| 11 | **Genre Appropriateness** | Visual language, lighting, and tone match 1 of 24 genres | `creativeVision.genre` affinity check + blind human genre test | `0–5` (`6%`) | Dark-atlas/conspiracy visual leakage into bright/warm/clinical genre | Hybrid | Tone appropriateness requires human creative sign-off |
| 12 | **Visual Diversity (Anti-Repetition)** | Within-video variety & cross-video non-collapse | 14-dim fingerprint scorer (`overallDiversityScore >= 72` proposed) | `0–5` (`6%`) | `maxConsecutiveArchetypeRun > 2` or batch cosine similarity `>= 0.45` | Automated + Human | Must never penalize protected continuity |
| 13 | **Text & Overlay Legibility** | Contrast (`>= 7:1` captions), font size at `720p`, `SHORT_TEXT_DURATION` | `motionVisualQa.ts` checks + mobile-width visual review | `0–5` (`5%`) | Unreadable text at 360px phone preview or `< 1.2s` caption flash | Hybrid | Actual readability must be checked on scaled `720p` frames |
| 14 | **Aspect Ratio Adaptation (`16:9` & `9:16`)** | Native dual-aspect recomposition clearing Reels/TikTok chrome | Dual-aspect compile check (`motionAiProduction.test.ts`) + PNG review | `0–5` (`4%`) | Portrait hero/caption inside top `13%` or bottom `21%` chrome zones | Hybrid | Requires side-by-side `16:9` and `9:16` rendered PNGs |
| 15 | **Preview-to-Export Parity** | Visual fidelity across Preview, Browser WebM, Server Chromium MP4 | `e2e/motion-export-parity.spec.ts` SSIM (`>= 0.90` live; `> 0.95` proposed) | `0–5` (`3%`) | Parity SSIM below live CI gate (`< 0.90`) or blank 3D frames | Automated | SSIM alone can miss small clipped glyphs; pair with diff PNG review |
| 16 | **Audio-Visual Pacing & Sync** | Valid `48 kHz` audio stream, clean ducking, visual lead sync | `ffprobe` audio stream & duration delta check + human listen | `0–5` (`3%`) | Silent export on narrated project, `> 100 ms` A/V drift, harsh clipping | Hybrid | Perceived editorial pacing requires human audio-on playback |

---

## 2. Deterministic Candidate Scoring Formula (For AI Director Reranking)

### Hard Eligibility Gate (Pre-Filter — Disqualifies Candidate `S = -∞`)
1. `c.status !== 'available'` or `c.aiSelectable !== true` in `src/lib/motion/assetRegistry.ts`.
2. `c.semanticRelevance < 0.55` (`PROPOSED THRESHOLD` — never force irrelevant novelty).
3. `c.violatesDataProvenance === true` (ungrounded numeric gauge/chart).
4. `c.violatesContinuityLock === true` (unmotivated mutation of locked character/hero object).

### Weighted Multi-Objective Score (`0.00 – 1.00`, `PROPOSED WEIGHTS`)
```
S(c) = 0.34 * Relevance(c)
     + 0.22 * StorytellingClarity(c)
     + 0.14 * ContinuityAlignment(c)
     + 0.12 * GenreSuitability(c)        // Matched against creativeVision.genre (24 genres)
     + 0.08 * AssetQualityTier(c)
     + 0.06 * DiversityBonus(c)
     + 0.04 * PerformanceSafety(c)
     - SoftRepetitionPenalty(c)          // Bounded <= 0.22; 0.00 on continuity-protected items
```
- **Soft Exponential Repetition Decay (`PROPOSED`):** Decays by `0.55^distance` across the prior 3 scenes (`max 0.22`), with **`0.00` penalty** on protected continuity (`characterId`, `heroObjectId`, `continuesLocationFromPrev`, and `holdJustification` beats) and gentle `<= 0.06` cross-video session tie-break cap across the prior 5 session videos.
- **Deterministic Tie-Breaking:** Candidates within `0.015` break ties via pure `hash32(visualVariationSeed + sceneIndex + candidate.id)` — zero `Math.random()`.

---

## 3. Complete Engineering Handoff Contract (Phase 10)

- **Problem Statement:** `server/motionAiDirector.ts` has no deterministic diversity scorer or seeded alternate-take reranker; `motionVisualQa.ts` emits passive `LOW_SCENE_VARIETY` warnings only after compilation.
- **Current Capability:** `motionVisualQa.ts` computes 24 diagnostic codes (`3` errors + `21` warnings) and numeric `score`; `assetRegistry.ts` provides `category`, `tags`, and `genres` on every `MotionAssetDescriptor`.
- **Exact Limitation:** No 14-dimension scene fingerprint, no continuity-aware soft repetition penalty, no cross-video `recentVisualFingerprints` tie-breaker, and no `visualVariationSeed` alternate-take control.
- **Proposed Improvement:** Implement stateless `src/lib/motion/motionDiversityScorer.ts`, invoke it inside `normalizeStoryboardPayload` (`server/motionAiDirector.ts`) to break accidental consecutive camera/transition monotony while protecting continuity, and attach `MotionDiversityDiagnostics` to `MotionProjectVisualQaReport` (`motionVisualQa.ts`).
- **Affected Files:** New `src/lib/motion/motionDiversityScorer.ts` (`PROPOSED`), `server/motionAiDirector.ts`, `src/lib/motion/motionVisualQa.ts`, `src/lib/motion/motionAiTypes.ts` (optional `visualVariationSeed`, `recentVisualFingerprints` on `MotionAiBriefSchema`), new `src/lib/motion/motionDiversityScorer.test.ts`.
- **Dependencies:** Works immediately on live 52 2D + 7 AI-selectable 3D assets; gains richer genre scoring once Phase 9 `creativeVision.genre` lands.
- **Backward Compatibility:** 100% additive; `visualVariationSeed = 0` default preserves deterministic CI output.
- **Performance Implications (Target Design Estimate — Unmeasured):** Target `< 1.0 ms` per 5–10 scene storyboard; zero external packages, zero network calls.
- **Security / Licensing:** First-party pure TypeScript; session fingerprints contain only enum IDs (zero user prompt text or PII).
- **Regression Tests Required:** Automate all 13 scenarios in `PHASE_10_TEST_SCENARIOS.md` inside `src/lib/motion/motionDiversityScorer.test.ts`.
- **Visual Acceptance Criteria:** Blind side-by-side review of 5 distinct genres confirms zero template collapsing and unbroken character/prop continuity across multi-scene sequences.
- **Priority:** **P1** | **Estimated Complexity:** **Medium (M)**.
