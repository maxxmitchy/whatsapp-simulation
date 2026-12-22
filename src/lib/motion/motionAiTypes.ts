import { z } from 'zod';
import {
  MotionEnvironmentSpecSchema,
  MotionRequiredSubjectSpecSchema,
  MotionThreeAnimationBehaviorSchema,
  MotionVisualAcceptanceSpecSchema,
} from './motionTypes';
import type {
  MotionAspectRatio,
  MotionCharacterExpression,
  MotionCharacterPose,
  MotionCharacterStyle,
  MotionEnvironmentPreset,
  MotionFps,
  MotionIllustrationPreset,
  MotionMapRegion,
  MotionProject,
  MotionThreePrimitive,
  MotionTransitionType,
} from './motionTypes';

export type MotionSceneArchetype =
  | 'hero-hook'
  | 'character-explainer'
  | 'cutaway-cross-section'
  | 'comparison-split'
  | 'process-flow'
  | 'data-telemetry'
  | 'map-corridor'
  | 'cinematic-finale';

export const MotionPacingProfileSchema = z.enum([
  'auto',
  'fast-explainer',
  'cinematic-documentary',
  'historical-reconstruction',
  'investigative',
  'educational-visual',
  'dramatic-political',
]);

export type MotionPacingProfile = z.infer<typeof MotionPacingProfileSchema>;

export const MotionVoiceoverVoiceSchema = z.enum(['Charon', 'Kore', 'Puck', 'Fenrir', 'Zephyr']);
export type MotionVoiceoverVoice = z.infer<typeof MotionVoiceoverVoiceSchema>;

export const MotionScoreMoodSchema = z.enum(['editorial-pulse', 'scientific-ambient', 'noir-tension', 'none']);
export type MotionScoreMood = z.infer<typeof MotionScoreMoodSchema>;

export const MotionAiBriefSchema = z.object({
  prompt: z.string().trim().min(10).max(4000),
  primaryStyleId: z.string().max(80).default('technical-3d-cutaway'),
  secondaryStyleId: z.string().max(80).optional(),
  blendWeight: z.number().min(0).max(0.5).optional(),
  customStylePrompt: z.string().max(1000).optional(),
  styleIntensity: z.number().min(0.5).max(1.5).optional(),
  pacingProfile: MotionPacingProfileSchema.optional(),
  durationSec: z.number().int().min(15).max(180).default(60),
  aspectRatio: z.enum(['9:16', '16:9', '1:1', '4:5', '21:9']).default('9:16'),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]).default(30),
  language: z.string().trim().min(2).max(40).default('English'),
  narrationTone: z.enum(['documentary', 'friendly', 'technical', 'dramatic', 'editorial']).default('documentary'),
  skipStoryboardReview: z.boolean().optional(),
  flagshipEditorialMode: z.boolean().optional(),
  generateVoiceover: z.boolean().optional(),
  voiceoverVoice: MotionVoiceoverVoiceSchema.optional(),
  scoreMood: MotionScoreMoodSchema.optional(),
  sourceStoryId: z.string().max(80).optional(),
  sourceAccuracyNote: z.string().max(1000).optional(),
  referenceNotes: z.string().max(1000).optional(),
  referenceImageDataUrl: z.string().max(1_500_000).optional(),
  visualVariationSeed: z.number().int().min(0).max(2_147_483_647).optional(),
  recentVisualFingerprints: z.array(z.object({ dimensions: z.array(z.string().max(120)).length(14) })).max(5).optional(),
});

export type MotionAiBrief = z.infer<typeof MotionAiBriefSchema>;

export const MotionAiCharacterSheetSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(60),
  role: z.string().min(1).max(80),
  style: z.enum(['playful-cartoon', 'minimal-editorial', 'documentary-silhouette', 'presenter-avatar']),
  primaryColor: z.string().max(32),
  secondaryColor: z.string().max(32),
  accentColor: z.string().max(32).optional(),
  hairStyle: z.enum(['short', 'curly', 'long', 'headwrap', 'bald']).optional(),
  bodyType: z.enum(['slim', 'average', 'broad']).optional(),
  wardrobe: z.enum(['casual', 'professional', 'workwear', 'lab-coat', 'uniform', 'traditional']).optional(),
  identitySeed: z.number().int().min(0).max(2_147_483_647).optional(),
  prop: z.enum(['none', 'clipboard', 'flashlight', 'phone', 'magnifier', 'parcel', 'stethoscope']).optional(),
});

export const MotionAiVisualBeatSchema = z.object({
  id: z.string().min(1).max(40),
  startOffsetMs: z.number().int().min(0).max(60_000),
  durationMs: z.number().int().min(800).max(18_000),
  purpose: z.enum(['establish', 'escalate', 'reveal', 'action', 'detail', 'contrast', 'payoff', 'transition']),
  shotType: z.enum(['wide', 'medium', 'close-up', 'insert', 'overhead', 'split']).default('medium'),
  cameraAction: z
    .enum(['push-in', 'pull-out', 'pan-left', 'pan-right', 'reframe-up', 'reframe-down', 'punch-in', 'settle'])
    .default('push-in'),
  visualEvent: z.string().min(2).max(260),
  subjectFocus: z.string().max(120).optional(),
  lensMm: z.number().min(8).max(400).optional(),
  cameraAngle: z.enum(['eye-level', 'low', 'high', 'overhead', 'dutch']).optional(),
  cameraHeight: z.enum(['ground', 'waist', 'eye', 'elevated', 'aerial']).optional(),
  movementSpeed: z.enum(['slow', 'moderate', 'fast']).optional(),
  focusTarget: z.string().max(120).optional(),
  cameraProjection: z.enum(['perspective', 'orthographic']).optional(),
  orthographicScale: z.number().positive().max(100_000).optional(),
  continuityCharacterIds: z.array(z.string().max(80)).max(12).optional(),
  continuityObjectIds: z.array(z.string().max(80)).max(24).optional(),
  assetInstructions: z.array(z.object({
    assetId: z.string().max(80),
    purpose: z.string().max(180),
    required: z.boolean().default(true),
  })).max(8).optional(),
  onScreenText: z.string().max(72).optional(),
  captionChunk: z.string().max(110).optional(),
  characterPose: z.enum(['idle', 'walk', 'point', 'present', 'inspect', 'alert', 'sit', 'run', 'carry', 'collaborate', 'react', 'celebrate', 'worry', 'relieved', 'determined', 'hand-over', 'interact']).optional(),
  characterExpression: z.enum(['neutral', 'curious', 'happy', 'concerned', 'surprised', 'focused', 'confused', 'confident', 'sad', 'relieved', 'determined']).optional(),
  sfxCue: z
    .enum(['whoosh', 'stamp-thud', 'typewriter', 'radar-ping', 'paper-flip', 'bass-hit', 'chime', 'ambient-swell'])
    .optional(),
  holdJustification: z.string().max(180).optional(),
  threeAnimationBehaviors: z.array(MotionThreeAnimationBehaviorSchema).max(8).optional(),
});

export type MotionAiVisualBeat = z.infer<typeof MotionAiVisualBeatSchema>;

const MotionEnvironmentPresetEnum = z.enum([
  'archival-desk',
  'city-skyline',
  'coastal-horizon',
  'clinical-lab',
  'chamber-hall',
  'industrial-grid',
  'mountain-valley',
  'night-storm',
  'studio-cyclorama',
  'historical-town',
  'microscopic-field',
  'orbital-space',
  'home-interior',
  'office-interior',
  'classroom',
  'hospital-room',
  'factory-floor',
  'rural-landscape',
  'underwater-depth',
  'abstract-field',
  'isometric-world',
]);

export const MotionIllustrationPresetEnum = z.enum([
  'jet-727',
  'control-tower',
  'briefcase',
  'cash-stack',
  'parachute',
  'storm-cloud',
  'wafer-chip',
  'cargo-ship',
  'radar-beacon',
  'pushpin',
  'masking-tape',
  'newspaper-clip',
  'document-dossier',
  'medical-capsule',
  'microscope',
  'parliament-dome',
  'radio-tower',
  'archive-photo',
  'vessel-silhouette',
  'satellite-orbit',
  'gavel-scales',
  'neural-network',
  'person-presenter',
  'person-worker',
  'person-student',
  'person-doctor',
  'person-farmer',
  'person-journalist',
  'animal-bird',
  'animal-elephant',
  'animal-fish',
  'vehicle-car',
  'vehicle-train',
  'architecture-house',
  'architecture-factory',
  'nature-tree',
  'nature-mountain',
  'nature-wave',
  'food-apple',
  'food-bowl',
  'everyday-book',
  'everyday-lamp',
  'editorial-megaphone',
  'business-storefront',
  'business-shopping-bag',
  'person-nurse',
  'person-child',
  'animal-dog',
  'animal-lion',
  'animal-butterfly',
  'science-dna',
  'technology-server',
]);

const MotionMapRegionEnum = z.enum([
  'pacific-corridor',
  'north-america-pnw',
  'world',
  'africa',
  'west-africa',
  'europe',
  'americas',
  'middle-east',
  'south-asia',
]);

export const MotionThreePrimitiveEnum = z.enum([
  'silicon-wafer',
  'data-towers',
  'product-phone',
  'medical-molecule',
  'orbital-satellite',
  'architectural-monument',
  'industrial-turbine',
]);

export const MotionAiScenePlanSchema = z.object({
  id: z.string().min(1).max(40),
  title: z.string().min(1).max(90),
  kicker: z.string().max(60).optional(),
  durationMs: z.number().int().min(3000).max(35_000),
  archetype: z.enum([
    'hero-hook',
    'character-explainer',
    'cutaway-cross-section',
    'comparison-split',
    'process-flow',
    'data-telemetry',
    'map-corridor',
    'cinematic-finale',
  ]),
  narration: z.string().min(4).max(1200),
  captionText: z.string().min(2).max(240),
  visualDirection: z.string().min(4).max(800),
  visualModality: z.enum(['photography', 'video-footage', 'realistic-3d', 'scientific-visualization', 'illustration', 'data-visualization', 'typography', 'procedural']).optional(),
  animationDirection: z.string().max(300).optional(),
  cameraMove: z.enum(['camera-push-in', 'camera-pan', 'camera-pull-out', 'camera-orbit']).default('camera-push-in'),
  transition: z.enum([
    'none', 'fade', 'wipe-left', 'slide-up', 'zoom-cut', 'page-turn',
    'flash-flare', 'iris-wipe', 'whip-pan', 'grid-zoom', 'match-dissolve', 'crossfade',
  ]).default('fade'),
  requiredAssets: z.array(z.string().max(80)).max(8).default([]),
  characterId: z.string().max(40).optional(),
  characterPose: z.enum(['idle', 'walk', 'point', 'present', 'inspect', 'alert', 'sit', 'run', 'carry', 'collaborate', 'react', 'celebrate', 'worry', 'relieved', 'determined', 'hand-over', 'interact']).optional(),
  characterExpression: z.enum(['neutral', 'curious', 'happy', 'concerned', 'surprised', 'focused', 'confused', 'confident', 'sad', 'relieved', 'determined']).optional(),
  cutawayStrata: z.array(z.object({
    label: z.string().max(60),
    sublabel: z.string().max(80).optional(),
    color: z.string().max(32),
    ratio: z.number().min(0.08).max(0.7),
    pattern: z.enum(['solid', 'rock', 'water', 'circuit', 'grid', 'organic']).optional(),
  })).max(6).optional(),
  fluidLevel: z.number().min(0).max(1).optional(),
  metricLabel: z.string().max(60).optional(),
  metricFrom: z.number().optional(),
  metricTo: z.number().optional(),
  metricUnit: z.string().max(24).optional(),
  caliperMeasurement: z.string().max(32).optional(),
  caliperLabel: z.string().max(48).optional(),
  comparisonCards: z.array(z.object({
    title: z.string().max(50),
    detail: z.string().max(90),
    badge: z.string().max(30).optional(),
    color: z.string().max(32).optional(),
  })).max(4).optional(),
  chartData: z.array(z.object({
    label: z.string().max(40),
    value: z.number(),
    color: z.string().max(32).optional(),
  })).max(6).optional(),
  checklistItems: z.array(z.object({
    text: z.string().max(64),
    status: z.enum(['done', 'fail', 'pending']),
  })).max(5).optional(),
  stampText: z.string().max(36).optional(),
  useLightCone: z.enum(['none', 'flashlight', 'vertical-shaft', 'radial-glow']).optional(),
  customSvgMarkup: z.string().max(60_000).optional(),

  // Cinematic & Beat-Driven Direction Extensions (strictly optional / backward compatible)
  beats: z.array(MotionAiVisualBeatSchema).max(8).optional(),
  environmentPreset: MotionEnvironmentPresetEnum.optional(),
  timeOfDay: z.enum(['day', 'dusk', 'night', 'archival', 'clinical']).optional(),
  illustrationPreset: MotionIllustrationPresetEnum.optional(),
  use3DVisual: z.union([MotionThreePrimitiveEnum, z.literal('globe-3d'), z.literal('none')]).optional(),
  mapRegion: MotionMapRegionEnum.optional(),
  mapHighlights: z.array(z.object({
    code: z.string().max(8),
    label: z.string().max(32),
    fill: z.string().max(32).optional(),
  })).max(6).optional(),
  mapRoutes: z.array(z.object({
    fromLon: z.number().min(-180).max(180),
    fromLat: z.number().min(-90).max(90),
    toLon: z.number().min(-180).max(180),
    toLat: z.number().min(-90).max(90),
    label: z.string().max(40).optional(),
    color: z.string().max(32).optional(),
  })).max(4).optional(),
  mapPins: z.array(z.object({
    lon: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
    label: z.string().max(36),
    sublabel: z.string().max(40).optional(),
  })).max(6).optional(),
  timelineEvents: z.array(z.object({
    date: z.string().max(24),
    label: z.string().max(48),
    highlight: z.boolean().optional(),
  })).max(6).optional(),
  evidenceCards: z.array(z.object({
    title: z.string().max(40),
    subtitle: z.string().max(72),
    illustrationPreset: MotionIllustrationPresetEnum.optional(),
  })).max(3).optional(),
  titlePlacement: z.enum(['editorial-top', 'lower-third-accent', 'integrated-left', 'kinetic-center', 'minimal-whisper']).optional(),
  locationId: z.string().max(80).optional(),
  lightingPreset: z.string().max(80).optional(),
  compositionLayout: z.string().max(80).optional(),
  particleSignature: z.string().max(80).optional(),
  continuesLocationFromPrev: z.boolean().optional(),
  heroObjectId: z.string().max(80).optional(),
  worldState: z.object({
    id: z.string().min(1).max(80),
    locationId: z.string().max(80).optional(),
    environmentPreset: MotionEnvironmentPresetEnum.optional(),
    timeOfDay: z.enum(['day', 'dusk', 'night', 'archival', 'clinical']).optional(),
    weather: z.string().max(80).optional(),
    atmosphere: z.string().max(160).optional(),
    persistentDetails: z.array(z.string().max(160)).max(24).optional(),
  }).optional(),
  continuity: z.object({
    characterStates: z.array(z.object({
      characterId: z.string().max(80),
      pose: z.enum(['idle','walk','point','present','inspect','alert','sit','run','carry','collaborate','react','celebrate','worry','relieved','determined','hand-over','interact']).optional(),
      expression: z.enum(['neutral','curious','happy','concerned','surprised','focused','confused','confident','sad','relieved','determined']).optional(),
      wardrobe: z.enum(['casual','professional','workwear','lab-coat','uniform','traditional']).optional(),
      identitySeed: z.number().int().min(0).max(2_147_483_647).optional(),
      position: z.tuple([z.number(), z.number(), z.number()]).optional(),
      facing: z.enum(['left','right']).optional(),
    })).max(12).optional(),
    objectStates: z.array(z.object({
      objectId: z.string().max(80),
      assetId: z.string().max(80).optional(),
      position: z.tuple([z.number(), z.number(), z.number()]).optional(),
      rotation: z.tuple([z.number(), z.number(), z.number()]).optional(),
      scale: z.tuple([z.number(), z.number(), z.number()]).optional(),
      visibility: z.enum(['visible','hidden','offscreen']).optional(),
      condition: z.string().max(160).optional(),
    })).max(24).optional(),
    worldStateId: z.string().max(80).optional(),
    preserveFromPreviousScene: z.boolean().optional(),
  }).optional(),
  requiredSubjects: z.array(MotionRequiredSubjectSpecSchema).max(12).optional(),
  environmentSpec: MotionEnvironmentSpecSchema.optional(),
  visualAcceptance: MotionVisualAcceptanceSpecSchema.optional(),
});

export type MotionAiScenePlan = z.infer<typeof MotionAiScenePlanSchema>;

export const MotionAiCreativeVisionSchema = z.object({
  narrativeConcept: z.string().max(320),
  targetAudience: z.string().max(160).optional(),
  visualApproach: z.string().max(320),
  pacingProfile: MotionPacingProfileSchema.default('auto'),
  retentionArc: z.string().max(280).optional(),
  typographyDirection: z.string().max(200).optional(),
  soundscapeDirection: z.string().max(220).optional(),
  genre: z.string().max(80).optional(),
});

export type MotionAiCreativeVision = z.infer<typeof MotionAiCreativeVisionSchema>;

export const MotionAiStoryboardSchema = z.object({
  title: z.string().min(2).max(110),
  hook: z.string().min(4).max(240),
  logline: z.string().max(400).optional(),
  resolvedStyleName: z.string().max(140),
  primaryStyleId: z.string().max(80),
  secondaryStyleId: z.string().max(80).optional(),
  blendWeight: z.number().min(0).max(0.5).optional(),
  customStylePrompt: z.string().max(1000).optional(),
  pacingProfile: MotionPacingProfileSchema.optional(),
  aspectRatio: z.enum(['9:16', '16:9', '1:1', '4:5', '21:9']),
  width: z.number().int().min(320).max(3840),
  height: z.number().int().min(320).max(3840),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]),
  language: z.string().max(40),
  sourceStoryId: z.string().max(80).optional(),
  sourceAccuracyNote: z.string().max(1000).optional(),
  flagshipEditorialMode: z.boolean().optional(),
  creativeVision: MotionAiCreativeVisionSchema.optional(),
  productionBible: z.object({
    palette: z.array(z.string().max(32)).min(2).max(8),
    lighting: z.string().max(240),
    cameraMotif: z.string().max(240),
    soundDesign: z.string().max(240),
    characters: z.array(MotionAiCharacterSheetSchema).max(6),
  }),
  scenes: z.array(MotionAiScenePlanSchema).min(5).max(24),
  visualDiversityScore: z.number().min(0).max(100).optional(),
  visualFingerprint: z.array(z.string().max(120)).length(14).optional(),
  usageEstimate: z.object({
    model: z.string(),
    estimatedCalls: z.number().int(),
    estimatedTokens: z.number().int(),
    costNotice: z.string(),
    exportBudgetRatio: z.number(),
    exportBudgetNote: z.string().optional(),
  }),
});

export type MotionAiStoryboard = z.infer<typeof MotionAiStoryboardSchema>;

export interface MotionAiJobSnapshot {
  id: string;
  status: 'queued' | 'planning' | 'generating-scenes' | 'compiling' | 'validating' | 'completed' | 'failed' | 'cancelled';
  progress: number; // 0..100
  stepLabel: string;
  completedScenes: number;
  totalScenes: number;
  failedSceneIndices: number[];
  warnings: string[];
  storyboard?: MotionAiStoryboard;
  project?: MotionProject;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export const MotionAiRevisionRequestSchema = z.object({
  project: z.any(),
  instruction: z.string().trim().min(4).max(1500),
  scope: z.enum(['project', 'scene', 'layers']).default('project'),
  activeSceneId: z.string().max(80).optional(),
  selectedLayerIds: z.array(z.string().max(80)).max(20).optional(),
});

export type MotionAiRevisionRequest = {
  project: MotionProject;
  instruction: string;
  scope: 'project' | 'scene' | 'layers';
  activeSceneId?: string;
  selectedLayerIds?: string[];
};

export interface MotionAiRevisionResponse {
  project: MotionProject;
  summary: string;
  changedScenes: number;
  preservedLayers: number;
  warnings: string[];
}

export interface MotionAiCapabilities {
  available: boolean;
  provider: 'google-gemini';
  planningModel: string;
  externalVideoApiUsed: false;
  nativeEngineCapabilities: string[];
  styleCount: number;
  curatedStoryCount: number;
  note: string;
}

const MAX_SERVER_PIXELS = 1920 * 1080 * 3600;

export function computeSafeExportDimensionsClient(options: {
  durationSec: number;
  aspectRatio: Exclude<MotionAspectRatio, 'custom'>;
  fps?: MotionFps;
}): {
  width: number;
  height: number;
  fps: MotionFps;
  budgetUsageRatio: number;
  note?: string;
} {
  const safePixelCeiling = MAX_SERVER_PIXELS * 0.85;
  const sec = Math.max(5, Math.min(240, options.durationSec));
  let fps: MotionFps = options.fps ?? 30;
  const presets: Record<Exclude<MotionAspectRatio, 'custom'>, { hd: [number, number]; fhd: [number, number] }> = {
    '9:16': { hd: [720, 1280], fhd: [1080, 1920] },
    '16:9': { hd: [1280, 720], fhd: [1920, 1080] },
    '1:1': { hd: [720, 720], fhd: [1080, 1080] },
    '4:5': { hd: [720, 900], fhd: [1080, 1350] },
    '21:9': { hd: [1280, 548], fhd: [1920, 822] },
  };
  let [width, height] = presets[options.aspectRatio].fhd;
  let note: string | undefined;
  if (width * height * Math.ceil(sec * fps) > safePixelCeiling) {
    [width, height] = presets[options.aspectRatio].hd;
    note = `Using ${width}×${height} @ ${fps}fps to maintain a >=15% MP4 export safety margin.`;
  }
  if (width * height * Math.ceil(sec * fps) > safePixelCeiling && fps > 24) {
    fps = 24;
    note = `Using ${width}×${height} @ 24fps to stay comfortably within the server MP4 pixel budget.`;
  }
  const usage = (width * height * Math.ceil(sec * fps)) / MAX_SERVER_PIXELS;
  return { width, height, fps, budgetUsageRatio: Number(usage.toFixed(3)), note };
}

export type {
  MotionCharacterExpression,
  MotionCharacterPose,
  MotionCharacterStyle,
  MotionEnvironmentPreset,
  MotionIllustrationPreset,
  MotionMapRegion,
  MotionThreePrimitive,
  MotionTransitionType,
};
