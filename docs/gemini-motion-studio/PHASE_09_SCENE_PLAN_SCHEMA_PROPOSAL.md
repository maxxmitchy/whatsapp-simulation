# Phase 9 — Scene Plan & Storyboard Schema Extension Proposal

**Target Existing File (Read-Only Reference):** `src/lib/motion/motionAiTypes.ts` (verified lines `182–342`)  
**Status:** **`PROPOSED / UNREGISTERED`** strictly additive, backward-compatible extensions to existing `MotionAiCreativeVisionSchema`, `productionBible`, `MotionAiScenePlanSchema`, and `MotionAiVisualBeatSchema`.  
**Compatibility Contract:**
1. Every proposed field is `.optional()` (or `.default(...)`) so all existing saved projects, cached storyboards, and tests continue validating identically.
2. **No Competing Top-Level Bible:** Extends existing `creativeVision` (`motionAiTypes.ts:294–302`) and `productionBible` (`motionAiTypes.ts:324–330`) in place instead of duplicating `palette` or `pacingProfile` in a separate `storyTreatment` object.
3. **Preserves `'globe-3d'` and `'none'`:** `use3DVisual` remains `z.union([MotionThreePrimitiveEnum, z.literal('globe-3d'), z.literal('none')]).optional()` (`motionAiTypes.ts:258`), preserving `wantsHeroGlobe` in `motionProductionCompiler.ts:3506`.
4. **Live Scene-Count Alignment Note:** `MotionAiStoryboardSchema.scenes` currently enforces `.min(5).max(10)` (`motionAiTypes.ts:331`), whereas `server/motionAiDirector.ts:932` computes `sceneTarget` up to `24` for longer durations. All example storyboards in this documentation strictly use `5–10` scenes; engineering should reconcile `max(10)` vs `24` explicitly.

---

## 1. Additive Extensions to Existing `creativeVision` & `productionBible` (`motionAiTypes.ts:294–330`)

Emitted **first** in Gemini's structured JSON response so downstream scenes inherit consistent creative rules:

```ts
// PROPOSED — 24 canonical genres aligned with Workstream D1 & PHASE_09_GENRE_PROMPTS.md
export const MotionGenreIdSchema = z.enum([
  'documentary',
  'educational-explainer',
  'medical-healthcare',
  'science',
  'technology',
  'business',
  'finance',
  'news-current-affairs',
  'history',
  'biography',
  'wildlife',
  'nature',
  'travel',
  'product-marketing',
  'corporate-presentation',
  'social-commentary',
  'mystery',
  'suspense',
  'crime-documentary',
  'lifestyle',
  'entertainment',
  'sports',
  'instructional-content',
  'abstract-storytelling',
]);

export const MotionVerifiedNumberSchema = z.object({
  rawText: z.string().min(1).max(60),           // Exact figure/date quoted from user brief/source
  numericValue: z.number().optional(),
  unit: z.string().max(24).optional(),
  meaning: z.string().min(2).max(120),
});

export const MotionHeroObjectSheetSchema = z.object({
  objectId: z.string().min(1).max(40),
  label: z.string().min(1).max(80),
  preferredModality: z.enum(['2d-illustration', '3d-primitive', 'cutaway', 'imported-gltf']),
  assetId: z.string().min(1).max(80),            // Must exist in canonical assetRegistry.ts
  fallbackIllustrationId: z.string().max(80).optional(),
  primaryColor: z.string().max(32),
  accentColor: z.string().max(32).optional(),
});

// Additive optional fields on EXISTING MotionAiCreativeVisionSchema (motionAiTypes.ts:294-302):
export const MotionAiCreativeVisionExtensions = {
  genre: MotionGenreIdSchema.optional(),
  subGenre: z.string().max(80).optional(),
  emotionalTone: z.enum([
    'empathetic', 'authoritative', 'curious', 'urgent', 'playful',
    'solemn', 'inspiring', 'sleek-modern', 'warm-everyday', 'suspenseful',
  ]).optional(),
  requiresHumanCast: z.boolean().optional(),
  verifiedNumbers: z.array(MotionVerifiedNumberSchema).max(20).optional(),
  antiClichéGuardrail: z.string().max(220).optional(),
};

// Additive optional fields on EXISTING productionBible (motionAiTypes.ts:324-330):
export const MotionAiProductionBibleExtensions = {
  recurringEnvironments: z.array(z.string().max(60)).min(1).max(4).optional(),
  heroObjects: z.array(MotionHeroObjectSheetSchema).max(6).optional(),
};
```

---

## 2. Complete 23-Field Scene Plan Map (`MotionAiScenePlanSchema` — Exact Live Names + Proposed Extensions)

Every row accurately distinguishes **Implemented** live fields (`src/lib/motion/motionAiTypes.ts:192–290`) from **`PROPOSED`** additive fields:

| # | Field Name (Exact Live / Proposed) | Status | Type / Constraints | Creative & Compiler Responsibility |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `id` | **Implemented** (`line 193`) | `string (1..40)` | Unique stable scene identifier |
| 2 | `actRole` | **`PROPOSED`** | `'hook' \| 'establish' \| 'develop' \| 'mechanism' \| 'turn' \| 'climax' \| 'resolution' \| 'finale'` | Drives pacing curve & music/SFX intensity |
| 3 | `narrativePurpose` | **`PROPOSED`** | `string (max 220)` | Screenwriter goal: what the audience must understand or feel |
| 4 | `narration` | **Implemented** (`line 207`) | `string (4..1200)` | Preserved verbatim when supplied by user/catalog |
| 5 | `durationMs` | **Implemented** (`line 196`) | `int (3000..35000)` | Synced to audio/narration timing |
| 6 | `archetype` | **Implemented** (`lines 197–206`) | 8 existing `MotionSceneArchetype` values | Compiler baseline layout structure |
| 7 | `rendererModality` | **`PROPOSED`** | `'character-2d' \| 'illustration-2d' \| 'cutaway-2d' \| 'native-3d' \| 'hybrid-2d-3d' \| 'map-corridor' \| 'curated-gltf'` | Explicit renderer selection; prevents inappropriate 3D/telemetry forcing |
| 8 | `environmentPreset` | **Implemented** (`line 255`) | `MotionEnvironmentPresetEnum` (future `env-*`) | Staged 3-plane world backdrop |
| 9 | `sceneCompositionPreset` | **`PROPOSED`** | `motionSceneComposition.ts` ID (`studio-product`, `documentary-archive`, `scientific-clinical`, `cinematic-night`, plus Phase 7 proposed) | Unified lighting + color grade + ambient particle match |
| 10 | `timeOfDay` | **Implemented** (`line 256`) | `'day' \| 'dusk' \| 'night' \| 'archival' \| 'clinical'` | Enforces temporal continuity across contiguous scenes |
| 11 | `weatherAndAtmosphere` | **`PROPOSED`** | `{ weather: 'clear' \| 'overcast' \| 'rain' \| 'mist' \| 'indoor-warm' \| 'underwater' \| 'space'; density: number (0..1) }` | Eliminates arbitrary particle spam |
| 12 | `lightingPreset` | **`PROPOSED`** *(on ScenePlan; already implemented on 3D layer `threeConfig` in `motionTypes.ts:173–184`)* | 11 verified `MotionThreeLightingPreset` values | Syncs 3D lighting rig & 2D directional shadow tint at scene level |
| 13 | `setDressingClusterId` | **`PROPOSED`** | Optional cluster ID (`PHASE_07_SET_DRESSING.md`) | Grounds props cleanly without clutter |
| 14 | `castIds` | **`PROPOSED`** | `string[]` referencing `productionBible.characters[].id` | Locks character identity & `identitySeed` across scenes |
| 15 | `heroObjectIds` | **`PROPOSED`** | `string[]` referencing `productionBible.heroObjects[].objectId` | Locks recurring object design/color across scenes |
| 16 | `primaryFocalAsset` | **`PROPOSED`** | `{ domain: '2d' \| '3d' \| 'character' \| 'cutaway' \| 'map' \| 'gltf'; assetId: string; scaleHint: 'small' \| 'medium' \| 'hero' }` | Single unambiguous visual focal point per scene |
| 17 | `compositionLayout` | **`PROPOSED`** | `'center-hero' \| 'thirds-left' \| 'thirds-right' \| 'two-shot-exchange' \| 'stacked-split' \| 'overhead-table' \| 'map-focus'` | Explicit framing geometry avoiding `TEXT_FOCAL_COLLISION` |
| 18 | `cameraRecipeId` | **`PROPOSED`** | `rec-cam-*` (`PHASE_08_MOTION_RECIPES.md`) | Deterministic camera choreography (complements live `cameraMove`, line `211`) |
| 19 | `actionRecipeIds` | **`PROPOSED`** | `string[]` (max 2: primary `rec-human-*`/`rec-obj-*`/`tt-*` + optional `rec-env-*`) | Enforces "Rule of One Primary Mover" |
| 20 | `dataProvenance` | **`PROPOSED`** | `{ hasQuantitativeGraphic: boolean; metricType?: 'prompt-grounded' \| 'qualitative-conceptual'; sourceQuote?: string; unit?: string }` | **Hard anti-hallucination gate (`DEF-003`)** |
| 21 | `continuityLinks` | **`PROPOSED`** | `{ continuesLocationFromPrev: boolean; continuesTimeFromPrev: boolean; matchCutAnchor?: string }` | Script-supervisor continuity tracking |
| 22 | `visualFallbackIntent` | **`PROPOSED`** | `{ fallbackIllustrationPreset?: MotionIllustrationPreset; fallbackStrategy: '2d-approximation' \| '2d-illustration' \| 'character-focus' }` | Explicit fallback guidance for preview resilience & planning (never bypasses fail-closed `assetResolver.ts`!) |
| 23 | `transition` (`+ transitionMotivation?`) | **Implemented** (`lines 212–215`) + **`PROPOSED` motivation** | 12 verified `MotionTransitionType` values + optional `transitionMotivation: string` | Ensures motivated editorial cuts |

*(Existing live fields `illustrationPreset` at line `257`, `use3DVisual` at line `258`, `cameraMove` at line `211`, `beats` at line `254`, `mapRegion`/`mapHighlights`/`mapPins`/`mapRoutes`, `cutawayStrata`, `evidenceCards`, `comparisonCards`, `chartData`, `timelineEvents`, and `titlePlacement` remain unchanged.)*

---

## 3. Beat-Level Additions (`MotionAiVisualBeatSchema` Extensions)

`MotionAiVisualBeatSchema` (`src/lib/motion/motionAiTypes.ts`) already supports `threeAnimationBehaviors` (`motionAiProduction.test.ts:77–96`). Propose 3 minimal optional fields:

```ts
focalAnchor: z.object({
  x: z.number().min(0.15).max(0.85),
  y: z.number().min(0.18).max(0.76),
}).optional(), // Target coordinates for push-in / punch-in zoom lock
motionRecipeId: z.string().max(48).optional(),
overlayPriority: z.enum(['hero-only', 'caption-only', 'header-plus-hero', 'callout-max-2']).default('caption-only'),
```

---

## 4. Deterministic Normalization & Fail-Closed Resolution Rules

When `server/motionAiDirector.ts` parses Gemini's JSON response:
1. **Fail-Closed Runtime Contract Preserved (`src/lib/motion/assetResolver.ts:22–58`):** Runtime `resolveMotionAsset(requestedId, fallbackId?)` performs **exact ID lookup ONLY** and fails closed (`reason: 'unknown-asset'`) unless an explicit registered `fallbackId` is supplied (`motionVisualQa.ts:676`: *"renderer substitutions are not permitted"*). Therefore:
   - `server/motionAiDirector.ts` continues validating `illustrationPreset` against live `VALID_ILLUSTRATIONS` (52 registered 2D presets) and `use3DVisual` against live `VALID_3D_VISUALS` (7 AI-selectable 3D primitives union `'globe-3d'` and `'none'`).
   - Any future **proposed** semantic tag-matching helper MUST run **exclusively inside the AI planning normalizer** (`server/motionAiDirector.ts`) *before* persisting a canonical registered asset ID, emitting an explicit normalization diagnostic—never as silent substitution inside `assetResolver.ts` or any renderer.
2. **Quantitative Provenance Gate (`PROPOSED`):** If a scene declares `archetype === 'data-telemetry'` or includes numeric `metricTo`/`chartData`, AND `dataProvenance?.sourceQuote` is absent or cannot be matched to `creativeVision.verifiedNumbers` / user prompt digits, the AI director normalizer demotes the scene to `'character-explainer'`, `'process-flow'`, or illustration-led staging using `visualFallbackIntent`.
3. **Aspect-Safe Layout Override (`PROPOSED`):** On `'9:16'` or `'4:5'`, `thirds-left` / `thirds-right` layouts carrying text callouts automatically adapt to vertical safe-column stacking (`header y: 13%–24%`, `hero y: 24%–66%`, `caption y: 66%–79%`).
4. **Zero Script Mutation:** Whenever `brief.sourceStoryId` is present, narration text, scene timing, and audio/subtitle sync remain strictly read-only.
