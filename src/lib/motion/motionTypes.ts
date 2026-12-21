import type { MotionGltfManifestEntry } from './motionGltfManifest';
import { z } from 'zod';

export type MotionAspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | '21:9' | 'custom';
export type MotionFps = 24 | 25 | 30 | 60;

export type MotionEasingType =
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'cubic-bezier'
  | 'spring'
  | 'stepped';

export type MotionTrackProperty =
  | 'x'
  | 'y'
  | 'width'
  | 'height'
  | 'scaleX'
  | 'scaleY'
  | 'rotation'
  | 'opacity'
  | 'blur'
  | 'pathProgress'
  | 'revealProgress'
  | 'color'
  | 'visible'
  | 'camX'
  | 'camY'
  | 'camZoom'
  | 'camPosX'
  | 'camPosY'
  | 'camPosZ'
  | 'camTargetX'
  | 'camTargetY'
  | 'camTargetZ'
  | 'camFov'
  | 'camOrthoScale';

export type MotionPresetId =
  | 'fade'
  | 'zoom'
  | 'slide'
  | 'pop'
  | 'bounce'
  | 'scale-reveal'
  | 'typewriter'
  | 'word-reveal'
  | 'wipe'
  | 'blur-reveal'
  | 'path-move'
  | 'rotate'
  | 'float'
  | 'ken-burns-in'
  | 'ken-burns-out'
  | 'lower-third-in'
  | 'ticker-scroll'
  | 'camera-pan'
  | 'camera-orbit'
  | 'camera-push-in'
  | 'camera-pull-out';

export type MotionTransitionType =
  | 'none'
  | 'fade'
  | 'wipe-left'
  | 'slide-up'
  | 'zoom-cut'
  | 'page-turn'
  | 'flash-flare'
  | 'iris-wipe'
  | 'whip-pan'
  | 'grid-zoom'
  | 'match-dissolve'
  | 'crossfade';

export type MotionLayerKind =
  | 'text'
  | 'image'
  | 'video'
  | 'shape'
  | 'svg'
  | 'icon'
  | 'map-2d'
  | 'map-3d'
  | 'object-3d'
  | 'path'
  | 'chart'
  | 'counter'
  | 'illustration'
  | 'particles'
  | 'evidence-card'
  | 'stamp'
  | 'character'
  | 'cutaway'
  | 'gauge'
  | 'caliper'
  | 'light-cone'
  | 'environment'
  | 'timeline-ribbon';

export type MotionMaskType =
  | 'none'
  | 'circle'
  | 'rounded'
  | 'torn-paper'
  | 'wipe-left'
  | 'wipe-up';

export type MotionBlendMode = 'source-over' | 'multiply' | 'screen' | 'overlay';

export type MotionSceneBackgroundKind =
  | 'solid'
  | 'gradient'
  | 'paper'
  | 'editorial-red'
  | 'dark-atlas'
…[1 chars truncated — re-run with head/grep/tail for full output]…
near', 'ease-in', 'ease-out', 'ease-in-out']).optional(),
    startOffsetMs: z.number().int().min(0).max(120000).optional(),
    durationMs: z.number().int().min(1).max(120000).optional(),
    pauseAtMs: z.number().int().min(0).max(120000).optional(),
    pauseDurationMs: z.number().int().min(0).max(120000).optional(),
    paused: z.boolean().optional(), holdAtEnd: z.boolean().optional(),
  }).optional(),
  camera: z.object({
    orbitEnabled: z.boolean().optional(), orbitSpeed: z.number().min(-20).max(20).optional(),
    radius: z.number().min(0.5).max(100).optional(), elevation: z.number().min(-50).max(50).optional(),
    targetYOffset: z.number().min(-20).max(20).optional(),
    framingPreset: z.enum(['auto', 'portrait', 'landscape', 'close-up', 'wide']).optional(),
  }).optional(),
  lightingPreset: z.string().max(64).optional(),
  postProcessing: z.object({
    bloom: z.object({
      enabled: z.boolean(),
      strength: z.number().min(0).max(2).optional(),
      radius: z.number().min(0).max(1).optional(),
      threshold: z.number().min(0).max(1).optional(),
    }).optional(),
    colorGrade: z.object({
      contrast: z.number().min(0.5).max(1.5).optional(),
      saturation: z.number().min(0).max(2).optional(),
      warmth: z.number().min(-1).max(1).optional(),
      vignette: z.number().min(0).max(1).optional(),
    }).optional(),
  }).optional(),
  animationBehaviors: z.array(MotionThreeAnimationBehaviorSchema).max(8).optional(),
  animationSeed: z.number().int().optional(),
  gltfAsset: MotionGltfManifestSchema.optional(),
  gltfAnimationName: z.string().max(120).optional(),
  accentColor: z.string().max(64).optional(),
  label: z.string().max(120).optional(),
}).passthrough();

export const MotionLayerSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  kind: z.enum([
    'text', 'image', 'video', 'shape', 'svg', 'icon', 'map-2d', 'map-3d',
    'object-3d', 'path', 'chart', 'counter', 'illustration', 'particles',
    'evidence-card', 'stamp', 'character', 'cutaway', 'gauge', 'caliper', 'light-cone',
    'environment', 'timeline-ribbon',
  ]),
  x: z.number(),
  y: z.number(),
  width: z.number().min(1),
  height: z.number().min(1),
  scaleX: z.number(),
  scaleY: z.number(),
  rotation: z.number(),
  opacity: z.number().min(0).max(1),
  anchorX: z.number().min(0).max(1),
  anchorY: z.number().min(0).max(1),
  zIndex: z.number(),
  color: z.string().max(64),
  backgroundColor: z.string().max(64),
  borderColor: z.string().max(64),
  borderWidth: z.number().min(0).max(64),
  borderRadius: z.number().min(0).max(500),
  shadow: LayerShadowSchema,
  blur: z.number().min(0).max(60),
  mask: z.enum(['none', 'circle', 'rounded', 'torn-paper', 'wipe-left', 'wipe-up']),
  blendMode: z.enum(['source-over', 'multiply', 'screen', 'overlay']).optional(),
  clipOverflow: z.boolean(),
  visible: z.boolean(),
  locked: z.boolean(),
  startMs: z.number().min(0),
  endMs: z.number().min(0),
  tracks: z.array(AnimationTrackSchema).max(32),
  threeConfig: MotionThreeConfigSchema.optional(),
  environmentConfig: MotionEnvironmentConfigSchema.optional(),
  parallaxDepth: z.number().min(0).max(2.5).optional(),
  groupId: z.string().max(80).optional(),
  secondaryMotion: z.object({
    type: z.enum(['breathe', 'float', 'pulse', 'flicker', 'sway']),
    amplitude: z.number().min(0).max(100),
    speed: z.number().min(0.1).max(12),
  }).optional(),
}).passthrough();

const MotionCameraSchema = z.object({
  x: z.number(),
  y: z.number(),
  zoom: z.number().min(0.1).max(8),
  rotation: z.number(),
  posX: z.number(),
  posY: z.number(),
  posZ: z.number(),
  targetX: z.number(),
  targetY: z.number(),
  targetZ: z.number(),
  fov: z.number().min(15).max(120),
  projection: z.union([
    z.enum(['perspective', 'orthographic']),
    z.object({
      type: z.enum(['perspective', 'orthographic']),
      orthographicScale: z.number().positive().max(100_000).optional(),
      near: z.number().positive().optional(),
      far: z.number().positive().optional(),
    }),
  ]).optional(),
  orthoScale: z.number().min(0.5).max(100).optional(),
  tracks: z.array(AnimationTrackSchema).max(24),
});

export const MotionSceneEffectsSchema = z.object({
  colorGrade: z.enum(['none', 'cinematic', 'archival', 'noir', 'vibrant', 'editorial']).optional(),
  vignette: z.number().min(0).max(1).optional(),
  letterbox: z.boolean().optional(),
  textureOverlay: z.enum(['none', 'halftone', 'crt-scanlines', 'risograph', 'film-dust']).optional(),
}).optional();

const MotionShotDirectionSchema = z.object({
  id: z.string().min(1).max(80),
  startMs: z.number().int().min(0).max(120_000),
  durationMs: z.number().int().min(100).max(120_000),
  framing: z.enum(['wide', 'medium', 'close-up', 'insert', 'overhead', 'split']),
  lensMm: z.number().min(8).max(400).optional(),
  cameraAngle: z.enum(['eye-level', 'low', 'high', 'overhead', 'dutch']).optional(),
  cameraHeight: z.enum(['ground', 'waist', 'eye', 'elevated', 'aerial']).optional(),
  movement: z.enum(['static', 'push-in', 'pull-out', 'pan-left', 'pan-right', 'tilt-up', 'tilt-down', 'orbit', 'tracking']).optional(),
  movementSpeed: z.enum(['slow', 'moderate', 'fast']).optional(),
  focusTarget: z.string().max(120).optional(),
  projection: z.enum(['perspective', 'orthographic']).optional(),
  orthographicScale: z.number().positive().max(100_000).optional(),
  assetInstructions: z.array(z.object({
    assetId: z.string().max(80),
    purpose: z.string().max(180),
    required: z.boolean().default(true),
  })).max(8).optional(),
});

export const MotionRequiredSubjectSpecSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
  role: z.enum(['primary', 'supporting', 'environment']).default('primary'),
  semanticConcept: z.string().min(1).max(120),
  preferredAssetId: z.string().max(80).optional(),
  continuityEntityId: z.string().max(80).optional(),
  mustAnimate: z.boolean().optional(),
  behavior: z.enum([
    'static',
    'move-forward',
    'braking-wave',
    'convoy-flow',
    'smooth-flow',
    'orbit',
    'interact',
    'reveal',
  ]).optional(),
  count: z.number().int().min(1).max(12).optional(),
  minAreaRatio: z.number().min(0.001).max(0.8).optional(),
});

export const MotionEnvironmentSpecSchema = z.object({
  setting: z.string().min(1).max(160),
  groundPlane: z.enum(['none', 'road', 'ground', 'desk', 'water', 'space']).optional(),
  roadCorridor: z.boolean().optional(),
  laneCount: z.number().int().min(1).max(4).optional(),
  required: z.boolean().optional(),
});

export const MotionVisualAcceptanceSpecSchema = z.object({
  requireAllPrimarySubjects: z.boolean().optional(),
  requireSubjectMotion: z.boolean().optional(),
  forbiddenAssetIds: z.array(z.string().max(80)).max(16).optional(),
});

export const MotionSceneProductionDirectionSchema = z.object({
  locationId: z.string().max(80).optional(),
  continuesLocationFromPrev: z.boolean().optional(),
  heroObjectId: z.string().max(80).optional(),
  lightingPreset: z.string().max(80).optional(),
  compositionLayout: z.string().max(80).optional(),
  particleSignature: z.string().max(80).optional(),
  requiredSubjects: z.array(MotionRequiredSubjectSpecSchema).max(12).optional(),
  environmentSpec: MotionEnvironmentSpecSchema.optional(),
  visualAcceptance: MotionVisualAcceptanceSpecSchema.optional(),
  shots: z.array(MotionShotDirectionSchema).max(24).optional(),
  continuity: z.object({
    characterStates: z.array(z.object({
      characterId: z.string().min(1).max(80),
      identitySeed: z.number().int().optional(),
      pose: z.enum(['idle', 'walk', 'point', 'present', 'inspect', 'alert', 'sit', 'run', 'carry', 'collaborate', 'react', 'celebrate', 'worry', 'relieved', 'determined', 'hand-over', 'interact']).optional(),
      expression: z.enum(['neutral', 'curious', 'happy', 'concerned', 'surprised', 'focused', 'confused', 'confident', 'sad', 'relieved', 'determined']).optional(),
      wardrobe: z.enum(['casual', 'professional', 'workwear', 'lab-coat', 'uniform', 'traditional']).optional(),
      position: z.tuple([z.number(), z.number(), z.number()]).optional(),
      facing: z.enum(['left', 'right']).optional(),
    })).max(12).optional(),
    objectStates: z.array(z.object({
      objectId: z.string().min(1).max(80),
      assetId: z.string().max(80).optional(),
      position: z.tuple([z.number(), z.number(), z.number()]).optional(),
      rotation: z.tuple([z.number(), z.number(), z.number()]).optional(),
      scale: z.tuple([z.number(), z.number(), z.number()]).optional(),
      visibility: z.enum(['visible', 'hidden', 'offscreen']).optional(),
      condition: z.string().max(160).optional(),
    })).max(24).optional(),
    worldStateId: z.string().max(80).optional(),
    preserveFromPreviousScene: z.boolean().optional(),
  }).optional(),
  worldState: z.object({
    id: z.string().min(1).max(80),
    locationId: z.string().max(80).optional(),
    environmentPreset: z.enum(['archival-desk','city-skyline','coastal-horizon','clinical-lab','chamber-hall','industrial-grid','mountain-valley','night-storm','studio-cyclorama','historical-town','microscopic-field','orbital-space','home-interior','office-interior','classroom','hospital-room','factory-floor','rural-landscape','underwater-depth','abstract-field','isometric-world']).optional(),
    timeOfDay: z.enum(['day','dusk','night','archival','clinical']).optional(),
    weather: z.string().max(80).optional(),
    atmosphere: z.string().max(160).optional(),
    persistentDetails: z.array(z.string().max(160)).max(24).optional(),
  }).optional(),
});

export const MotionSceneSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  durationMs: z.number().int().min(500).max(120_000),
  background: z.object({
    kind: z.enum([
      'solid', 'gradient', 'paper', 'editorial-red', 'dark-atlas',
      'mesh-gradient', 'studio-backdrop', 'blueprint-grid', 'newsroom', 'chalkboard',
      'underwater', 'dusk-city', 'cross-section', 'clean-white', 'noir-stage',
    ]),
    color: z.string().max(64),
    secondaryColor: z.string().max(64).optional(),
    grain: z.number().min(0).max(1).optional(),
  }),
  effects: MotionSceneEffectsSchema,
  transition: z.enum([
    'none', 'fade', 'wipe-left', 'slide-up', 'zoom-cut', 'page-turn',
    'flash-flare', 'iris-wipe', 'whip-pan', 'grid-zoom', 'match-dissolve', 'crossfade',
  ]),
  transitionDurationMs: z.number().int().min(0).max(3000),
  camera: MotionCameraSchema,
  layers: z.array(MotionLayerSchema).max(80),
  notes: z.string().max(2500).optional(),
  soundCues: z.array(z.object({
    timeMs: z.number().min(0).max(120_000),
    label: z.string().max(120),
    kind: z.enum(['riser', 'impact', 'whoosh', 'click', 'stamp', 'ambience', 'ping']),
  })).max(24).optional(),
  productionDirection: MotionSceneProductionDirectionSchema.optional(),
});

export const MotionAssetSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(160),
  kind: z.enum(['image', 'svg', 'video', 'audio']),
  mimeType: z.string().min(1).max(100),
  size: z.number().int().min(0).max(50 * 1024 * 1024),
  objectKey: z.string().max(300).optional(),
  localUrl: z.string().max(400).optional(),
  dataUrl: z.string().max(600_000).optional(),
  svgMarkup: z.string().max(100_000).optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  durationSec: z.number().optional(),
  createdAt: z.string(),
});

export const MotionAudioTrackSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(160),
  assetId: z.string().max(80).optional(),
  src: z.string().max(600_000).optional(),
  objectKey: z.string().max(300).optional(),
  startMs: z.number().min(0),
  durationMs: z.number().min(100),
  trimStartMs: z.number().min(0).optional(),
  trimEndMs: z.number().min(0).optional(),
  volume: z.number().min(0).max(1.5),
  pan: z.number().min(-1).max(1).optional(),
  playbackRate: z.number().min(0.25).max(4.0).optional(),
  fadeInMs: z.number().min(0).max(30_000).optional(),
  fadeOutMs: z.number().min(0).max(30_000).optional(),
  muted: z.boolean(),
  loop: z.boolean().optional(),
  role: z.enum(['music', 'voiceover', 'sfx', 'ambience']).optional(),
  bus: z.enum(['master', 'voiceover', 'music', 'sfx', 'ambience']).optional(),
  busId: z.string().max(80).optional(),
  gainDb: z.number().min(-60).max(12).optional(),
  ducking: z.object({
    enabled: z.boolean(),
    targetGain: z.number().min(0.05).max(1).optional(),
    attackMs: z.number().min(10).max(2000).optional(),
    releaseMs: z.number().min(10).max(4000).optional(),
  }).optional(),
  duckingDb: z.number().min(-36).max(0).optional(),
});

export const MotionProjectAiMetaSchema = z.object({
  prompt: z.string().max(4000).optional(),
  primaryStyleId: z.string().max(80).optional(),
  secondaryStyleId: z.string().max(80).optional(),
  blendWeight: z.number().min(0).max(1).optional(),
  customStylePrompt: z.string().max(1000).optional(),
  styleName: z.string().max(160).optional(),
  language: z.string().max(40).optional(),
  narrationScript: z.string().max(25_000).optional(),
  narrationSegments: z.array(z.object({
    sceneId: z.string().min(1).max(80),
    startMs: z.number().min(0).max(600_000),
    durationMs: z.number().min(100).max(120_000),
    text: z.string().trim().min(1).max(1200),
    language: z.string().max(40).optional(),
  })).max(40).optional(),
  sourceStoryId: z.string().max(80).optional(),
  sourceAccuracyNote: z.string().max(1000).optional(),
  modelUsed: z.string().max(80).optional(),
  generatedAt: z.string().max(64).optional(),
  productionBible: z.any().optional(),
  revisionHistory: z.array(z.object({
    at: z.string().max(64),
    scope: z.enum(['project', 'scene', 'layers']),
    instruction: z.string().max(1000),
    summary: z.string().max(400),
  })).max(30).optional(),
}).passthrough().optional();

export const MotionAspectVariantSchema = z.object({
  width: z.number().int().min(320).max(3840),
  height: z.number().int().min(320).max(3840),
  scenes: z.array(MotionSceneSchema).min(1).max(40),
});

export const MotionAudioClipSchema = z.object({
  id: z.string().min(1).max(80),
  trackId: z.string().max(80).optional(),
  assetId: z.string().max(80).optional(),
  startMs: z.number().min(0),
  durationMs: z.number().min(1),
  trimStartMs: z.number().min(0).optional(),
  trimEndMs: z.number().min(0).optional(),
  gainDb: z.number().min(-60).max(12).optional(),
  pan: z.number().min(-1).max(1).optional(),
  playbackRate: z.number().min(0.25).max(4).optional(),
  busId: z.string().max(80).optional(),
  syncSceneId: z.string().max(80).optional(),
  syncOffsetMs: z.number().optional(),
});

export const MotionTtsConfigSchema = z.object({
  provider: z.enum(['none', 'openai', 'google', 'elevenlabs', 'custom']),
  model: z.string().max(120).optional(),
  voiceId: z.string().max(120).optional(),
  language: z.string().max(40).optional(),
  outputFormat: z.enum(['mp3', 'wav', 'aac', 'opus']).optional(),
  speakingRate: z.number().min(0.5).max(2).optional(),
  instructions: z.string().max(1000).optional(),
});

export const MotionAudioBusSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(100),
  role: z.enum(['master', 'music', 'voiceover', 'sfx', 'ambience']),
  gainDb: z.number().min(-60).max(12).optional(),
  muted: z.boolean().optional(),
  solo: z.boolean().optional(),
});

export const MotionWorldStateSchema = z.object({
  id: z.string().min(1).max(80),
  locationId: z.string().max(80).optional(),
  environmentPreset: z.enum(['archival-desk','city-skyline','coastal-horizon','clinical-lab','chamber-hall','industrial-grid','mountain-valley','night-storm','studio-cyclorama','historical-town','microscopic-field','orbital-space','home-interior','office-interior','classroom','hospital-room','factory-floor','rural-landscape','underwater-depth','abstract-field','isometric-world']).optional(),
  timeOfDay: z.enum(['day','dusk','night','archival','clinical']).optional(),
  weather: z.string().max(80).optional(),
  atmosphere: z.string().max(160).optional(),
  persistentDetails: z.array(z.string().max(160)).max(24).optional(),
});

export const MotionProjectSchema = z.object({
  id: z.string().min(1).max(80),
  title: z.string().trim().min(1).max(120),
  schemaVersion: z.literal(1),
  createdAt: z.string(),
  updatedAt: z.string(),
  revision: z.number().int().min(0),
  aspectRatio: z.enum(['16:9', '9:16', '1:1', '4:5', '21:9', 'custom']),
  width: z.number().int().min(320).max(3840),
  height: z.number().int().min(320).max(3840),
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]),
  scenes: z.array(MotionSceneSchema).min(1).max(40),
  assets: z.array(MotionAssetSchema).max(100),
  audioTracks: z.array(MotionAudioTrackSchema).max(48),
  audioClips: z.array(MotionAudioClipSchema).max(128).optional(),
  audioBuses: z.array(MotionAudioBusSchema).max(16).optional(),
  worldStates: z.array(MotionWorldStateSchema).max(40).optional(),
  templateId: z.string().min(1).max(80).optional(),
  thumbnailDataUrl: z.string().max(120_000).optional(),
  aiMeta: MotionProjectAiMetaSchema,
  ttsConfig: MotionTtsConfigSchema.optional(),
  aspectVariants: z.object({
    '9:16': MotionAspectVariantSchema.optional(),
    '16:9': MotionAspectVariantSchema.optional(),
    '1:1': MotionAspectVariantSchema.optional(),
    '4:5': MotionAspectVariantSchema.optional(),
    '21:9': MotionAspectVariantSchema.optional(),
  }).optional(),
});

export function createDefaultCamera(): MotionCameraState {
  return {
    x: 0,
    y: 0,
    zoom: 1,
    rotation: 0,
    posX: 0,
    posY: 4.5,
    posZ: 7.5,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    fov: 42,
    tracks: [],
  };
}

export function createDefaultShadow(enabled = false): LayerShadow {
  return {
    enabled,
    color: 'rgba(15, 23, 42, 0.35)',
    blur: 18,
    offsetX: 0,
    offsetY: 8,
  };
}
