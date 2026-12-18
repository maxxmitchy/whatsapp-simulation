# Phase 10 — Visual Diversity & Anti-Repetition Intelligence

**Repository:** `maxxmitchy/whatsapp-simulation` (`main`)  
**Verified Live Baseline (17 Dec 2026):** `src/lib/motion/motionVisualQa.ts` currently enforces `VISUAL_STAGNATION` as `severity: 'error'` (`line 909`) and emits `LOW_SCENE_VARIETY` and `REPETITIVE_VISUAL_GRAMMAR` as `severity: 'warning'`.  
**Core Principle:** Diversity must **never** sacrifice factual truth, narrative clarity, or visual continuity. Randomly swapping character clothing or jumping environments every 4 seconds creates chaos—not film variety. True cinematic diversity varies **cinematography, modality, framing, pacing, and lighting rhythm** while keeping **named characters, hero objects, and continuous locations rock-solid**.

---

## 1. Intentional Continuity vs. Accidental Repetition

| Dimension | **Intentional Continuity (PROTECT — `0.00` Penalty)** | **Accidental Repetition (PENALIZE — Soft Bounded Decay)** |
| :--- | :--- | :--- |
| **Character Identity** | Same `characterId`, `identitySeed`, face, hair, wardrobe across the video | Cloned static `idle` pose across 4 consecutive beats |
| **Hero Object** | Same blister pack, phone color, or vintage radio from `productionBible.heroObjects` | Repeating identical centered floating 2D cutout every scene |
| **Location / World** | Consecutive scenes in the same room (`continuesLocationFromPrev: true`) | Unrelated genres all collapsing onto `archival-desk` + dark-atlas |
| **Color / Brand System** | Coherent `productionBible.palette` across one video | Identical dark-navy + red-badge template across lifestyle, wildlife, and healthcare |
| **Camera Shot Scale** | Deliberate `settle` hold backed by `holdJustification` | 3+ consecutive `medium` centered `push-in` shots without shot-scale change |
| **Archetype / Layout** | Intentional bookend (`hero-hook` wide → `cinematic-finale` wide) | 3+ consecutive `data-telemetry` or `comparison-split` decks |
| **Transition** | Crisp `none` hard-cut dialogue rhythm | Applying `wipe-left` or `crossfade` blindly on every scene cut |

---

## 2. The 14-Dimension Deterministic Scene & Video Fingerprint (`PROPOSED / UNREGISTERED`)

Computed purely from storyboard/project metadata (target estimate `< 0.1 ms`, unmeasured):

| # | Fingerprint Dimension | Live / Extended Source Field | Scope |
| :-: | :--- | :--- | :--- |
| 1 | `styleId` | `storyboard.primaryStyleId` (live) | Video-level |
| 2 | `genre` | `creativeVision.genre` (`PROPOSED`) | Video-level |
| 3 | `rendererModality` | `scene.rendererModality` (`PROPOSED`) | Scene-level |
| 4 | `archetype` | `scene.archetype` (live, 8 values) | Scene-level |
| 5 | `environmentPreset` | `scene.environmentPreset` (live) | Scene-level |
| 6 | `lightingMood` | `scene.lightingPreset` (`PROPOSED`) + `timeOfDay` (live) | Scene-level |
| 7 | `paletteLuminanceBand` | Derived from `productionBible.palette[0]` (`bright-light \| warm-mid \| cool-dark \| high-contrast-noir`) | Scene-level |
| 8 | `primaryAssetId` | `illustrationPreset` / `use3DVisual` / `characterId` / `mapRegion` (live) | Scene-level |
| 9 | `compositionLayout` | `scene.compositionLayout` (`PROPOSED`) | Scene-level |
| 10 | `shotScale` | `beat.shotType` (live, 6 values) | Beat-level |
| 11 | `cameraMotion` | `beat.cameraAction` (live) / `cameraRecipeId` (`PROPOSED`) | Beat-level |
| 12 | `transitionType` | `scene.transition` (live, 12 values) | Boundary-level |
| 13 | `textPlacement` | `scene.titlePlacement` (live, 5 values) | Scene-level |
| 14 | `particleSignature` | `particlesConfig.style` (live, 13 values) or `'none'` | Scene-level |

---

## 3. Within-Video Structural Variety Rules (`PROPOSED THRESHOLDS`)

For any storyboard with `>= 5` scenes (matching `MotionAiStoryboardSchema.scenes.min(5)`):
1. **Modality Variety Floor (`PROPOSED THRESHOLD`):** At least **2 distinct renderer modalities** (e.g., `character-2d` + `cutaway-2d`, or `illustration-2d` + `native-3d`, or `character-2d` + `map-corridor`) unless the user explicitly requested a single-mode product turntable (`product-marketing`).
2. **Consecutive Shot-Scale Cap (`PROPOSED THRESHOLD`):** Never emit the identical `(shotScale, cameraMotion, compositionLayout)` triple on **3 consecutive beats** without an explicit `holdJustification`.
3. **Consecutive Archetype Cap (`PROPOSED THRESHOLD`):** Never emit the same `archetype` more than **2 times consecutively**; no single archetype may exceed `50%` of scenes.
4. **Transition Rhythm (`PROPOSED THRESHOLD`):** Never emit the same stylized transition (`wipe-left`, `flash-flare`, `page-turn`, `whip-pan`) on **3 consecutive boundaries** (`none` and `crossfade` exempt when stylistically motivated).
5. **Visual Breathing Room (`PROPOSED THRESHOLD`):** Include at least **1 quiet/sparse beat** (`overlayPriority: 'hero-only'` or `'caption-only'`, `cameraAction: 'settle'`) in every 45–60s video.

---

## 4. Cross-Video Diversity Testing & Alternate Visual Treatments (Workstream E4)

When a user generates multiple videos in one session (or iterates on the same prompt):
- Pass optional `recentVisualFingerprints?: MotionVideoFingerprintSummary[]` (last `N = 5` session videos, zero PII, zero database schema mutation) and optional `visualVariationSeed?: number` (`default: 0`) inside `MotionAiBriefSchema`.
- Apply a bounded cross-video tie-break preference (`max <= 0.06`) ONLY among candidates already passing `semanticRelevance >= 0.80` (`PROPOSED THRESHOLD`) and matching the active genre grammar.
- **Cross-Video Batch Evaluation Criteria (`PROPOSED THRESHOLDS`):**
  1. **Multi-Genre Distinctiveness:** Across a 5-genre sequential batch (History, Wildlife, Product, Medical, Suspense), pairwise video-level fingerprint cosine similarity `< 0.45` (`PROPOSED THRESHOLD`) with zero dark-atlas leakage into bright/natural/product genres.
  2. **Same-Prompt Alternate Takes:** Running *"How electricity reaches your wall socket"* (`story-12`) with `visualVariationSeed = 0` vs `1` produces two genuinely distinct, factually faithful treatments:
     - *Take 0 (Technical Daylight Cutaway):* `technical-3d-cutaway [VERIFIED]`, `architectural-daylight [VERIFIED]`, opens with 3D `industrial-turbine [VERIFIED 3D]` orbit → `energy-power-pylon [PROPOSED]` dolly → `home-wall-socket [PROPOSED]` zoom cutaway.
     - *Take 1 (Warm Human-First Reverse Trace):* `cinematic-illustrated-realism [VERIFIED]`, `editorial-warm [VERIFIED]` dusk, opens in `env-home-living-room [PROPOSED]` (`person-child [VERIFIED]` + `everyday-lamp [VERIFIED]`) → reverse-traces power out to `env-residential-neighborhood [PROPOSED]` → substation → generator.
     - Target `fingerprintOverlap <= 0.55` (`PROPOSED THRESHOLD`) while retaining `semanticRelevance >= 0.80` on every scene.
