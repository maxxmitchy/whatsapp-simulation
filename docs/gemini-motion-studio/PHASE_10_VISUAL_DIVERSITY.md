# Phase 10 — Visual Diversity & Anti-Repetition Intelligence

**Existing Baseline Inspected:** `src/lib/motion/motionVisualQa.ts` (`LOW_SCENE_VARIETY`, `REPETITIVE_VISUAL_GRAMMAR`, `VISUAL_STAGNATION` warning codes).  
**Core Principle:** Diversity must **never** sacrifice truth, clarity, or continuity. Randomly swapping characters' clothes or jumping environments every 4 seconds creates visual chaos—not cinematic variety. True film diversity varies **cinematography, modality, framing, pacing, and lighting rhythm** while keeping **story entities and worlds rock-solid**.

---

## 1. Intentional Continuity vs. Accidental Repetition

| Dimension | **Intentional Continuity (PROTECT — Zero Penalty)** | **Accidental Repetition (PENALIZE — Soft Decay)** |
| :--- | :--- | :--- |
| **Character Identity** | Same `characterId`, `identitySeed`, face, hair, wardrobe across the video | Cloned generic pose (`idle`) on 4 consecutive beats |
| **Hero Object** | Same medicine blister pack, phone color, or vintage radio across scenes | Repeating identical centered floating 2D cutout every scene |
| **Location / World** | Consecutive scenes inside the same pharmacy (`continuesLocationFromPrev: true`) | Unrelated scenes across different videos all defaulting to `dark-atlas` + `archival-desk` |
| **Color / Brand System** | Coherent `visualWorldPalette` across a 60s video | Identical dark-navy + red-badge template across cooking, wildlife, and healthcare stories |
| **Camera Shot Scale** | Sustained `settle` hold backed by `holdJustification` | 3+ consecutive `medium` centered `push-in` shots with zero shot-scale shift |
| **Archetype / Layout** | Deliberate bookend (`hero-hook` wide → `cinematic-finale` wide) | 3+ consecutive `data-telemetry` or `comparison-split` card decks |
| **Transition** | Clean `none` hard-cut dialogue rhythm | Stamping `wipe-left` or `crossfade` blindly on every single scene boundary |

---

## 2. The 14-Dimension Scene & Video Visual Fingerprint

Every compiled scene emits a lightweight deterministic fingerprint (`MotionSceneVisualFingerprint` — **`PROPOSED / UNREGISTERED`**) computed purely from scene metadata (`< 0.1 ms`):

| # | Dimension | Source Field | Scope |
| :-: | :--- | :--- | :--- |
| 1 | `styleId` | `project.styleId` | Video-level |
| 2 | `genre` | `storyTreatment.genre` | Video-level |
| 3 | `rendererModality` | `'character-2d' \| 'illustration-2d' \| 'cutaway-2d' \| 'native-3d' \| 'hybrid-2d-3d' \| 'map-corridor' \| 'curated-gltf'` | Scene-level |
| 4 | `archetype` | `scene.archetype` (8 values) | Scene-level |
| 5 | `environmentPreset` | `scene.environmentPreset` | Scene-level |
| 6 | `lightingMood` | `scene.lightingPreset` + `timeOfDay` | Scene-level |
| 7 | `paletteLuminanceBand` | `'bright-light' \| 'warm-mid' \| 'cool-dark' \| 'high-contrast-noir'` | Scene-level |
| 8 | `primaryAssetId` | `illustrationPreset` / `threeVisual` / `characterStyle` / `mapRegion` | Scene-level |
| 9 | `compositionLayout` | `'center-hero' \| 'thirds-left' \| 'thirds-right' \| 'two-shot-exchange' \| 'stacked-split' \| 'overhead-table' \| 'map-focus'` | Scene-level |
| 10 | `shotScale` | `beat.shotType` (`wide \| medium \| close-up \| insert \| overhead \| split`) | Beat-level |
| 11 | `cameraMotion` | `beat.cameraAction` / `cameraRecipeId` | Beat-level |
| 12 | `transitionType` | `scene.transition` (12 values) | Boundary-level |
| 13 | `textPlacement` | `titlePlacement` (`editorial-top`, `lower-third-accent`, `integrated-left`, `kinetic-center`, `minimal-whisper`) | Scene-level |
| 14 | `particleSignature` | `particleStyle` or `'none'` | Scene-level |

---

## 3. Within-Video Structural Variety Rules (Anti-Fatigue Rhythm)

For any video with `>= 4` scenes (`>= 30 s` duration):
1. **Modality Variety Floor:** At least **2 distinct renderer modalities** (e.g., `character-2d` + `cutaway-2d`, or `illustration-2d` + `native-3d`, or `character-2d` + `map-corridor`) unless the user explicitly requested a pure single-mode product turntable (`product-showcase-commercial`).
2. **Consecutive Shot-Scale Cap:** Never emit the identical `(shotScale, cameraMotion, compositionLayout)` triple on **3 consecutive beats** without an explicit `holdJustification`.
3. **Consecutive Archetype Cap:** Never emit the same `archetype` more than **2 times consecutively**; no single archetype may exceed `50%` of scenes in a `>= 5`-scene story.
4. **Transition Rhythm:** Never use the same non-cut transition (`wipe-left`, `flash-flare`, `page-turn`, `whip-pan`) on **3 consecutive boundaries**; `none` (hard cut) and `crossfade` are exempt when stylistically motivated.
5. **Visual Breathing Room:** Include at least **1 quiet/sparse beat** (`overlayPriority: 'hero-only'` or `'caption-only'`, `cameraAction: 'settle'`) in every 45–60s video so high-energy beats retain contrast.

---

## 4. Cross-Video Diversity Memory & Same-Subject Alternate Treatments

When a creator generates multiple videos in one session (or runs multiple takes on the same prompt):
- Store only the last `N = 5` **lightweight video-level fingerprints** in client session state (passed optionally as `recentVisualFingerprints?: MotionVideoFingerprintSummary[]` in `MotionAiBriefSchema` — zero PII, zero database schema mutation required).
- When `recentVisualFingerprints` matches the current request's genre/style, apply a **gentle tie-break preference** for alternate valid opening environments, color luminance bands, opening camera recipes, and transition pairs—**only among candidates that already score `>= 0.80` on semantic relevance and genre fit**.

### Proof: Same Subject, Two Distinct Authentic Visual Treatments
**Prompt:** *"How electricity reaches your wall socket"* (`story-12-how-electricity-reaches-socket`)
- **Treatment A (Architectural Daylight Technical Cutaway):** `technical-3d-cutaway [VERIFIED]`, bright `architectural-daylight [VERIFIED]`, opens with 3D `industrial-turbine [VERIFIED 3D]` orbit → `energy-power-pylon [PROPOSED]` lateral dolly → `home-wall-socket [PROPOSED]` zoom-cut cutaway.
- **Treatment B (Warm Human-First Everyday Story):** `cinematic-illustrated-realism [VERIFIED]`, `editorial-warm [VERIFIED]` dusk, opens in `env-home-living-room [PROPOSED]` (`person-child [VERIFIED]` flipping `everyday-lamp [VERIFIED]` switch) → reverse-traces power backward via `whip-pan` out the window to `env-residential-neighborhood [PROPOSED]` → substation → generator.
Both treatments are 100% factually faithful, zero gimmicks, completely distinct visual signatures.
