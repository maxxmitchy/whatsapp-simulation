# Phase 9 — Scene Plan & Storyboard Schema Extension Proposal

**Target Existing File (Read-Only Reference):** `src/lib/motion/motionAiTypes.ts`  
**Status:** **`PROPOSED / UNREGISTERED`** backward-compatible additive extension to `MotionAiStoryboardSchema`, `MotionAiScenePlanSchema`, and `MotionAiVisualBeatSchema`.  
**Compatibility Contract:** Every proposed field is `.optional()` with deterministic fallback behavior in `motionProductionCompiler.ts`, guaranteeing zero breakage for existing saved projects, cached storyboards, or existing tests.

---

## 1. Story-Level Creative Bible (`MotionAiStoryTreatmentSchema` — Proposed Additive Field on `MotionAiStoryboardSchema`)

Emitted **first** in the structured Gemini response so every downstream scene and beat inherits consistent creative direction:

```ts
export const MotionGenreIdSchema = z.enum([
  'historical-documentary',
  'science-medical-explainer',
  'technology-engineering',
  'product-showcase-commercial',
  'everyday-life-lifestyle',
  'food-culinary',
  'wildlife-nature',
  'climate-environment',
  'children-educational',
  'business-economics',
  'news-investigative',
  'architecture-urbanism',
  'travel-geography',
  'sports-fitness',
  'human-interest-biography',
  'civic-education-quiz',
  'thriller-cybersecurity',
  'cultural-heritage-arts',
]);

export const MotionVerifiedNumberSchema = z.object({
  rawText: z.string().min(1).max(60),           // Exact figure quoted from user prompt/source
  numericValue: z.number().optional(),
  unit: z.string().max(24).optional(),
  meaning: z.string().min(2).max(120),
});

export const MotionHeroObjectSheetSchema = z.object({
  objectId: z.string().min(1).max(40),
  label: z.string().min(1).max(80),
  preferredModality: z.enum(['2d-illustration', '3d-primitive', 'cutaway', 'imported-gltf']),
  assetId: z.string().min(1).max(80),            // Must resolve in assetRegistry.ts
  fallbackIllustrationId: z.string().max(80).optional(),
  primaryColor: z.string().max(32),
  accentColor: z.string().max(32).optional(),
});

export const MotionAiStoryTreatmentSchema = z.object({
  genre: MotionGenreIdSchema,
  subGenre: z.string().max(80).optional(),
  emotionalTone: z.enum([
    'empathetic', 'authoritative', 'curious', 'urgent', 'playful',
    'solemn', 'inspiring', 'sleek-modern', 'warm-everyday', 'suspenseful',
  ]),
  requiresHumanCast: z.boolean(),
  visualWorldPalette: z.array(z.string().max(32)).min(2).max(5),
  recurringEnvironments: z.array(z.string().max(60)).min(1).max(4),
  heroObjects: z.array(MotionHeroObjectSheetSchema).max(6).default([]),
  verifiedNumbers: z.array(MotionVerifiedNumberSchema).max(20).default([]),
  pacingNotes: z.string().max(280),
  antiClichéGuardrail: z.string().max(220),      // Explicit cliché to avoid for this story
});
```

---

## 2. Complete 23-Field Scene Plan Proposal (`MotionAiScenePlanSchema` Extensions)

Maps directly to every creative dimension required for cinematic realism while preserving all existing `MotionAiScenePlan` fields (`id`, `title`, `narration`, `durationMs`, `archetype`, `environmentPreset`, `illustrationPreset`, `threeVisual`, `mapRegion`, `transition`, `beats`, etc.):

| # | Field Name | Status | Type / Constraints | Creative & Compiler Responsibility |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `sceneId` (`id`) | **Implemented** | `string` | Unique stable scene identifier |
| 2 | `actRole` | `PROPOSED` | `'hook' \| 'establish' \| 'develop' \| 'mechanism' \| 'turn' \| 'climax' \| 'resolution' \| 'finale'` | Drives pacing curve & music/SFX intensity |
| 3 | `narrativePurpose` | `PROPOSED` | `string (max 220)` | Screenwriter goal: what the audience must understand or feel |
| 4 | `narration` | **Implemented** | `string` | Preserved verbatim when supplied by user/catalog |
| 5 | `durationMs` | **Implemented** | `number` | Synced to audio/narration timing |
| 6 | `archetype` | **Implemented** | 8 existing `MotionSceneArchetype` values | Compiler baseline layout structure |
| 7 | `rendererModality` | `PROPOSED` | `'character-2d' \| 'illustration-2d' \| 'cutaway-2d' \| 'native-3d' \| 'hybrid-2d-3d' \| 'map-corridor' \| 'curated-gltf'` | Explicit renderer selection; prevents inappropriate 3D/telemetry forcing |
| 8 | `environmentPreset` | **Implemented (Extended)** | Verified `MotionEnvironmentPreset` (future `env-*`) | Staged 3-plane world backdrop |
| 9 | `sceneCompositionPreset` | `PROPOSED` | Verified `motionSceneComposition.ts` ID (`studio-product`, `documentary-archive`, `scientific-clinical`, `cinematic-night`, plus Phase 7 proposed) | Unified lighting + color grade + ambient particle match |
| 10 | `timeOfDay` | **Implemented (Env)** | `'day' \| 'dusk' \| 'night' \| 'archival' \| 'clinical'` | Enforces temporal continuity across contiguous scenes |
| 11 | `weatherAndAtmosphere` | `PROPOSED` | `{ weather: 'clear' \| 'overcast' \| 'rain' \| 'mist' \| 'indoor-warm' \| 'underwater' \| 'space'; density: number (0..1) }` | Eliminates arbitrary particle spam |
| 12 | `lightingPreset` | **Implemented (3D)** | 11 verified `MotionThreeLightingPreset` values | Syncs 3D lighting rig & 2D directional shadow tint |
| 13 | `setDressingClusterId` | `PROPOSED` | Optional cluster ID (`PHASE_07_SET_DRESSING.md`) | Grounds props cleanly without clutter |
| 14 | `castIds` | `PROPOSED` | `string[]` referencing `characterSheets[].id` | Locks character identity & `identitySeed` across scenes |
| 15 | `heroObjectIds` | `PROPOSED` | `string[]` referencing `storyTreatment.heroObjects[].objectId` | Locks recurring object design/color across scenes |
| 16 | `primaryFocalAsset` | `PROPOSED` | `{ registryType: '2d' \| '3d' \| 'character' \| 'cutaway' \| 'map' \| 'gltf'; assetId: string; scaleHint: 'small' \| 'medium' \| 'hero' }` | Single unambiguous visual star per scene |
| 17 | `compositionLayout` | `PROPOSED` | `'center-hero' \| 'thirds-left' \| 'thirds-right' \| 'two-shot-exchange' \| 'stacked-split' \| 'overhead-table' \| 'map-focus'` | Explicit framing geometry avoiding `TEXT_FOCAL_COLLISION` |
| 18 | `cameraRecipeId` | `PROPOSED` | `rec-cam-*` (`PHASE_08_MOTION_RECIPES.md`) | Deterministic camera choreography |
| 19 | `actionRecipeIds` | `PROPOSED` | `string[]` (max 2: primary `rec-human-*`/`rec-obj-*` + optional `rec-env-*`) | Enforces "Rule of One Primary Mover" |
| 20 | `dataProvenance` | `PROPOSED` | `{ hasQuantitativeGraphic: boolean; metricType?: 'prompt-grounded' \| 'qualitative-conceptual'; sourceQuote?: string; unit?: string }` | **Hard anti-hallucination gate (`DEF-003`)** |
| 21 | `continuityLinks` | `PROPOSED` | `{ continuesLocationFromPrev: boolean; continuesTimeFromPrev: boolean; matchCutAnchor?: string }` | Script-supervisor continuity tracking |
| 22 | `visualFallbackIntent` | `PROPOSED` | `{ fallbackIllustrationPreset?: string; fallbackStrategy: '2d-approximation' \| '2d-illustration' \| 'character-focus' }` | Guarantees non-blank deterministic browser fallback when WebGL fails |
| 23 | `transitionIn` / `transitionOut` | **Implemented** | 12 verified `MotionTransitionType` values + optional `motivation: string` | Ensures motivated editorial cuts |

---

## 3. Beat-Level Additions (`MotionAiVisualBeatSchema` Extensions)

Add 3 minimal optional fields to existing `MotionAiVisualBeatSchema` (`src/lib/motion/motionAiTypes.ts:76-96`):

```ts
focalAnchor: z.object({
  x: z.number().min(0.15).max(0.85),
  y: z.number().min(0.18).max(0.76),
}).optional(), // Target coordinates for push-in / punch-in zoom lock
motionRecipeId: z.string().max(48).optional(),
overlayPriority: z.enum(['hero-only', 'caption-only', 'header-plus-hero', 'callout-max-2']).default('caption-only'),
```

---

## 4. Deterministic Normalization & Fallback Rules (Compiler Safety)

When `server/motionAiDirector.ts` parses Gemini's JSON response:
1. **Strict Registry Sync:** `primaryFocalAsset.assetId` and `illustrationPreset` MUST exist in `getAiSelectableIllustrationIds()` or `getAiSelectableThreePrimitiveIds()` exported from `assetRegistry.ts`. Any unknown or `PROPOSED / UNREGISTERED` ID is deterministically mapped via `assetResolver.ts` semantic tags to the highest-scoring *registered* `available` asset, logging a structured diagnostic (never crashing).
2. **Quantitative Gate Enforcement:** If a scene declares `archetype === 'data-telemetry'` OR includes numeric `gauge`/`chart` layers, **and** `dataProvenance?.sourceQuote` is absent or cannot be matched to `storyTreatment.verifiedNumbers` / user prompt digits, the normalizer **automatically demotes** the scene to `'character-explainer'`, `'process-flow'`, or `'illustration-2d'` using its `visualFallbackIntent`.
3. **Aspect-Safe Layout Override:** If `brief.aspectRatio` is `'9:16'` or `'4:5'`, any `compositionLayout === 'thirds-left'` or `'thirds-right'` with text callouts automatically adapts to vertical safe-column stacking (`header y: 13%–24%`, `hero y: 24%–66%`, `caption y: 66%–79%`).
4. **Zero Script Mutation:** If `brief.sourceStoryId` is present (e.g., any of the 20 curated stories in `motionStoryCatalog.ts`), narration text, scene timestamps, and audio/subtitle sync are locked read-only and never overwritten by Gemini.
