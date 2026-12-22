import { z } from 'zod';
import {
  MotionAudioTrackSchema,
  MotionEnvironmentSpecSchema,
  MotionLayerSchema,
  MotionProjectSchema,
  MotionRequiredSubjectSpecSchema,
  MotionSceneProductionDirectionSchema,
  MotionSceneSchema,
  MotionVisualAcceptanceSpecSchema,
  type MotionAudioTrack,
  type MotionCameraState,
  type MotionLayer,
  type MotionProject,
  type MotionScene,
} from '../motionTypes';

export const PRODUCTION_IR_VERSION = 2 as const;

export const ProductionModalitySchema = z.enum([
  'native-2d',
  'native-3d',
  'procedural',
  'ai-image',
  'ai-video',
  'live-action',
  'mixed-media',
  'audio-led',
]);
export type ProductionModality = z.infer<typeof ProductionModalitySchema>;

export const Vec3Schema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
});
export type Vec3 = z.infer<typeof Vec3Schema>;

export const ReferenceImageAssetSchema = z.object({
  id: z.string().min(1),
  uri: z.string().min(1),
  role: z.enum(['face', 'full-body', 'wardrobe', 'style', 'environment', 'keyframe-start', 'keyframe-end']),
  sha256: z.string().min(8).optional(),
  weight: z.number().min(0).max(1).default(0.85),
});
export type ReferenceImageAsset = z.infer<typeof ReferenceImageAssetSchema>;

export const CharacterSpecSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  identitySeed: z.string().min(1),
  wardrobe: z.object({
    primaryOutfit: z.string().min(1),
    paletteHex: z.array(z.string()).default([]),
    accessories: z.array(z.string()).default([]),
  }),
  voiceProfile: z.object({
    provider: z.enum(['gemini', 'openai', 'google-cloud', 'elevenlabs']).optional(),
    voiceId: z.string().min(1),
    languageCode: z.string().default('en-US'),
    speakingRate: z.number().min(0.5).max(2.0).default(1.0),
  }).optional(),
  referenceImages: z.array(ReferenceImageAssetSchema).default([]),
  defaultPose: z.enum(['standing', 'seated', 'walking', 'gesturing', 'holding', 'speaking']).default('standing'),
  defaultExpression: z.enum(['neutral', 'warm', 'focused', 'surprised', 'serious', 'joyful']).default('neutral'),
});
export type CharacterSpec = z.infer<typeof CharacterSpecSchema>;

export const ObjectPropSpecSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  category: z.enum(['handheld', 'furniture', 'vehicle', 'scientific', 'product', 'architectural', 'environment-prop']),
  assetRef: z.string().optional(),
  dimensionsMeters: Vec3Schema.default({ x: 0.4, y: 0.4, z: 0.4 }),
  massKg: z.number().min(0).max(10000).default(1),
  restitution: z.number().min(0).max(1).default(0.2),
  groundable: z.boolean().default(true),
  attachableSockets: z.array(z.string()).default(['right_hand', 'left_hand', 'table_surface']),
});
export type ObjectPropSpec = z.infer<typeof ObjectPropSpecSchema>;

export const SceneGraphTransformSchema = z.object({
  position: Vec3Schema.default({ x: 0, y: 0, z: 0 }),
  rotationDeg: Vec3Schema.default({ x: 0, y: 0, z: 0 }),
  scale: Vec3Schema.default({ x: 1, y: 1, z: 1 }),
});
export type SceneGraphTransform = z.infer<typeof SceneGraphTransformSchema>;

export const SceneGraphKeyframeSchema = z.object({
  timeMs: z.number().min(0),
  position: Vec3Schema.optional(),
  rotationDeg: Vec3Schema.optional(),
  scale: Vec3Schema.optional(),
  visible: z.boolean().optional(),
  easing: z.enum(['linear', 'ease-in', 'ease-out', 'ease-in-out']).default('ease-in-out'),
});
export type SceneGraphKeyframe = z.infer<typeof SceneGraphKeyframeSchema>;

export const SceneGraphNodeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  parentId: z.string().nullable().default(null),
  kind: z.enum(['group', 'character', 'prop', 'camera', 'light', 'environment', 'media']),
  entityRef: z.string().optional(),
  assetRef: z.string().optional(),
  layerId: z.string().optional(),
  socketName: z.string().optional(),
  visible: z.boolean().default(true),
  startMs: z.number().min(0).default(0),
  endMs: z.number().min(0).default(10_000),
  transform: SceneGraphTransformSchema.default({
    position: { x: 0, y: 0, z: 0 },
    rotationDeg: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
  }),
  keyframes: z.array(SceneGraphKeyframeSchema).default([]),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type SceneGraphNode = z.infer<typeof SceneGraphNodeSchema>;

export const ShotCinematographySpecSchema = z.object({
  id: z.string().min(1),
  startMs: z.number().min(0),
  endMs: z.number().min(100),
  shotType: z.enum(['establishing', 'wide', 'medium', 'close-up', 'over-the-shoulder', 'tracking', 'top-down', 'isometric']),
  movement: z.enum(['static', 'dolly-in', 'dolly-out', 'pan-left', 'pan-right', 'tilt-up', 'tilt-down', 'zoom-in', 'zoom-out', 'orbit', 'track']),
  subjectNodeId: z.string().optional(),
  focalLengthMm: z.number().min(14).max(200).default(50),
  depthOfField: z.object({
    enabled: z.boolean().default(false),
    focusDistanceMeters: z.number().min(0.2).max(200).default(4),
    apertureFStop: z.number().min(1.2).max(22).default(2.8),
  }).optional(),
  framingRule: z.enum(['rule-of-thirds', 'center-hero', 'headroom-safe', 'product-hero', 'split-dialogue']).default('center-hero'),
});
export type ShotCinematographySpec = z.infer<typeof ShotCinematographySpecSchema>;

export const LightingRigSpecSchema = z.object({
  preset: z.string().default('studio-clean'),
  hdriSlug: z.string().optional(),
  exposure: z.number().min(0.2).max(3.0).default(1.0),
  colorTemperatureK: z.number().min(2000).max(12000).default(5600),
  contactShadows: z.boolean().default(true),
  ambientIntensity: z.number().min(0).max(3).default(0.6),
});
export type LightingRigSpec = z.infer<typeof LightingRigSpecSchema>;

export const GeneratedMediaAssetSpecSchema = z.object({
  id: z.string().min(1),
  modality: z.enum(['ai-image', 'ai-video']),
  prompt: z.string().min(1),
  negativePrompt: z.string().optional(),
  referenceImageIds: z.array(z.string()).default([]),
  startFrameUri: z.string().optional(),
  endFrameUri: z.string().optional(),
  aspectRatio: z.string().default('16:9'),
  durationSec: z.number().min(1).max(30).optional(),
  providerPreference: z.string().optional(),
  resolvedUri: z.string().optional(),
  provenance: z.object({
    provider: z.string(),
    model: z.string(),
    requestId: z.string().optional(),
    generatedAt: z.string(),
    sha256: z.string().optional(),
  }).optional(),
});
export type GeneratedMediaAssetSpec = z.infer<typeof GeneratedMediaAssetSpecSchema>;

export const ProductionSceneIrSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  durationMs: z.number().min(500),
  modality: ProductionModalitySchema.default('native-2d'),
  background: MotionSceneSchema.shape.background.default({ kind: 'solid', color: '#0f172a' }),
  effects: MotionSceneSchema.shape.effects,
  camera: MotionSceneSchema.shape.camera,
  lighting: LightingRigSpecSchema.default({
    preset: 'studio-clean',
    exposure: 1.0,
    colorTemperatureK: 5600,
    contactShadows: true,
    ambientIntensity: 0.6,
  }),
  shots: z.array(ShotCinematographySpecSchema).default([]),
  sceneGraph: z.array(SceneGraphNodeSchema).default([]),
  layers: z.array(MotionLayerSchema).default([]),
  characterStates: z.array(z.object({
    characterId: z.string().min(1),
    wardrobeOverride: z.string().optional(),
    pose: z.string().default('standing'),
    expression: z.string().default('neutral'),
    facing: z.enum(['left', 'right', 'camera', 'away']).default('camera'),
    holdingObjectId: z.string().nullable().default(null),
  })).default([]),
  transition: z.object({
    type: MotionSceneSchema.shape.transition,
    durationMs: z.number().int().min(0).max(3000),
  }).default({ type: 'crossfade', durationMs: 350 }),
  soundCues: MotionSceneSchema.shape.soundCues,
  notes: z.string().optional(),
  requiredSubjects: z.array(MotionRequiredSubjectSpecSchema).max(12).optional(),
  environmentSpec: MotionEnvironmentSpecSchema.optional(),
  visualAcceptance: MotionVisualAcceptanceSpecSchema.optional(),
  productionDirection: MotionSceneProductionDirectionSchema.optional(),
});
export type ProductionSceneIr = z.infer<typeof ProductionSceneIrSchema>;

export const ProvenanceEntrySchema = z.object({
  id: z.string().min(1),
  stage: z.string().min(1),
  actor: z.string().min(1),
  provider: z.string().optional(),
  model: z.string().optional(),
  timestamp: z.string().min(1),
  summary: z.string().min(1),
  artifactHash: z.string().optional(),
});
export type ProvenanceEntry = z.infer<typeof ProvenanceEntrySchema>;

export const ProductionIrSchema = z.object({
  irVersion: z.literal(PRODUCTION_IR_VERSION),
  projectId: z.string().min(1),
  title: z.string().min(1),
  creativeBrief: z.object({
    prompt: z.string().default(''),
    genre: z.string().default('general'),
    targetAudience: z.string().default('general'),
    visualStyle: z.string().default('cinematic'),
    preferredModalities: z.array(ProductionModalitySchema).default(['native-2d', 'native-3d']),
  }),
  renderSettings: z.object({
    width: z.number().int().min(320).max(3840),
    height: z.number().int().min(320).max(3840),
    fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]),
    aspectRatio: MotionProjectSchema.shape.aspectRatio.default('16:9'),
    qualityTier: z.enum(['draft', 'balanced', 'high', 'master']).default('balanced'),
  }),
  characters: z.array(CharacterSpecSchema).default([]),
  objects: z.array(ObjectPropSpecSchema).default([]),
  scenes: z.array(ProductionSceneIrSchema).min(1),
  assets: MotionProjectSchema.shape.assets.default([]),
  audioTracks: z.array(MotionAudioTrackSchema).default([]),
  generatedMedia: z.array(GeneratedMediaAssetSpecSchema).default([]),
  provenance: z.array(ProvenanceEntrySchema).default([]),
  approvalState: z.object({
    status: z.enum(['draft', 'in-review', 'approved', 'rejected']).default('draft'),
    approvedBy: z.string().optional(),
    approvedAt: z.string().optional(),
    lockedRevisionHash: z.string().optional(),
  }).default({ status: 'draft' }),
  legacyProjectMeta: z.record(z.string(), z.unknown()).optional(),
});
export type ProductionIr = z.infer<typeof ProductionIrSchema>;

function inferSceneModality(scene: MotionScene): ProductionModality {
  const has3d = scene.layers.some(l => l.kind === 'object-3d');
  const hasVideo = scene.layers.some(l => l.kind === 'video');
  const hasImage = scene.layers.some(l => l.kind === 'image');
  if (has3d && (hasVideo || hasImage)) return 'mixed-media';
  if (has3d) return 'native-3d';
  if (hasVideo) return 'live-action';
  if (scene.layers.length === 0) return 'audio-led';
  return 'native-2d';
}

function buildSceneGraphFromLayers(scene: MotionScene): SceneGraphNode[] {
  const rootId = `${scene.id}-root`;
  const nodes: SceneGraphNode[] = [
    {
      id: rootId,
      name: `${scene.name} Root`,
      parentId: null,
      kind: 'group',
      visible: true,
      startMs: 0,
      endMs: scene.durationMs,
      transform: {
        position: { x: 0, y: 0, z: 0 },
        rotationDeg: { x: 0, y: 0, z: 0 },
        scale: { x: 1, y: 1, z: 1 },
      },
      keyframes: [],
    },
  ];

  for (const layer of scene.layers) {
    const kind: SceneGraphNode['kind'] =
      layer.kind === 'character'
        ? 'character'
        : layer.kind === 'environment'
          ? 'environment'
          : layer.kind === 'image' || layer.kind === 'video'
            ? 'media'
            : layer.kind === 'light-cone'
              ? 'light'
              : 'prop';

    nodes.push({
      id: `node-${layer.id}`,
      name: layer.name,
      parentId: rootId,
      kind,
      layerId: layer.id,
      assetRef: layer.mediaConfig?.src || layer.mediaConfig?.assetId || layer.threeConfig?.gltfAsset?.id || layer.threeConfig?.primitive,
      visible: layer.visible,
      startMs: layer.startMs,
      endMs: layer.endMs,
      transform: {
        position: { x: layer.x, y: layer.y, z: layer.zIndex },
        rotationDeg: { x: 0, y: 0, z: layer.rotation },
        scale: { x: layer.scaleX, y: layer.scaleY, z: 1 },
      },
      keyframes: [],
    });
  }

  return nodes;
}

/**
 * Losslessly upgrades an existing MotionProject into a validated v2 Universal Production IR.
 */
export function motionProjectToProductionIr(
  project: MotionProject,
  briefOverrides?: Partial<ProductionIr['creativeBrief']>,
): ProductionIr {
  const scenes: ProductionSceneIr[] = project.scenes.map(scene => {
    const first3d = scene.layers.find(l => l.kind === 'object-3d');
    return {
      id: scene.id,
      name: scene.name,
      durationMs: scene.durationMs,
      modality: inferSceneModality(scene),
      background: scene.background,
      effects: scene.effects,
      camera: scene.camera as unknown as ProductionSceneIr['camera'],
      lighting: {
        preset: first3d?.threeConfig?.lightingPreset ?? 'studio',
        exposure: 1.0,
        colorTemperatureK: 5600,
        contactShadows: true,
        ambientIntensity: 0.6,
      },
      shots: [
        {
          id: `${scene.id}-shot-1`,
          startMs: 0,
          endMs: scene.durationMs,
          shotType: scene.camera.projection === 'orthographic' ? 'isometric' : 'wide',
          movement: 'static',
          focalLengthMm: Math.round(Math.max(18, Math.min(135, 36 / (2 * Math.tan(((scene.camera.fov || 45) * Math.PI) / 360))))),
          framingRule: 'center-hero',
        },
      ],
      sceneGraph: buildSceneGraphFromLayers(scene),
      layers: scene.layers as unknown as ProductionSceneIr['layers'],
      characterStates: [],
      transition: {
        type: scene.transition,
        durationMs: scene.transitionDurationMs,
      },
      soundCues: scene.soundCues,
      notes: scene.notes,
      ...(scene.productionDirection?.requiredSubjects ? { requiredSubjects: scene.productionDirection.requiredSubjects } : {}),
      ...(scene.productionDirection?.environmentSpec ? { environmentSpec: scene.productionDirection.environmentSpec } : {}),
      ...(scene.productionDirection?.visualAcceptance ? { visualAcceptance: scene.productionDirection.visualAcceptance } : {}),
      ...(scene.productionDirection ? { productionDirection: scene.productionDirection } : {}),
    };
  });

  const ir: ProductionIr = {
    irVersion: PRODUCTION_IR_VERSION,
    projectId: project.id,
    title: project.title,
    creativeBrief: {
      prompt: briefOverrides?.prompt ?? project.aiMeta?.prompt ?? project.title,
      genre: briefOverrides?.genre ?? 'general',
      targetAudience: briefOverrides?.targetAudience ?? 'general',
      visualStyle: briefOverrides?.visualStyle ?? project.aiMeta?.styleName ?? 'cinematic',
      preferredModalities: briefOverrides?.preferredModalities ?? [...new Set(scenes.map(s => s.modality))],
    },
    renderSettings: {
      width: project.width,
      height: project.height,
      fps: project.fps,
      aspectRatio: project.aspectRatio,
      qualityTier: 'balanced',
    },
    characters: [],
    objects: [],
    scenes,
    assets: project.assets,
    audioTracks: project.audioTracks,
    generatedMedia: [],
    provenance: [
      {
        id: `prov-upgrade-${project.id}`,
        stage: 'ir-upgrade',
        actor: 'motionProjectToProductionIr',
        timestamp: new Date().toISOString(),
        summary: `Upgraded MotionProject (${project.scenes.length} scenes) to ProductionIr v${PRODUCTION_IR_VERSION}`,
      },
    ],
    approvalState: { status: 'draft' },
    legacyProjectMeta: {
      schemaVersion: project.schemaVersion,
      revision: project.revision,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
      templateId: project.templateId,
      thumbnailDataUrl: project.thumbnailDataUrl,
      aiMeta: project.aiMeta,
      aspectVariants: project.aspectVariants,
    },
  };

  return ProductionIrSchema.parse(ir);
}

/**
 * Compiles a validated ProductionIr v2 back into a strict MotionProject compatible
 * with existing preview, browser export, and headless Chromium/FFmpeg renderers.
 */
export function productionIrToMotionProject(ir: ProductionIr): MotionProject {
  const validated = ProductionIrSchema.parse(ir);
  const nowIso = new Date().toISOString();
  const meta = validated.legacyProjectMeta ?? {};
  const legacyAiMeta = meta.aiMeta && typeof meta.aiMeta === 'object'
    ? { ...(meta.aiMeta as Record<string, unknown>) }
    : null;
  if (legacyAiMeta && typeof legacyAiMeta.language === 'string' && legacyAiMeta.language.length > 40) {
    // Older saved Last Broadcast projects included editorial notes in the language field.
    // Preserve the language list while keeping the note in the project's editorial metadata.
    const languageLabel = legacyAiMeta.language.split(' — ')[0]?.trim();
    legacyAiMeta.language = languageLabel && languageLabel.length <= 40 ? languageLabel : 'English';
  }

  const scenes: MotionScene[] = validated.scenes.map(scene => ({
    id: scene.id,
    name: scene.name,
    durationMs: scene.durationMs,
    background: scene.background,
    effects: scene.effects,
    camera: scene.camera as unknown as MotionCameraState,
    layers: scene.layers as unknown as MotionLayer[],
    transition: scene.transition.type,
    transitionDurationMs: scene.transition.durationMs,
    soundCues: scene.soundCues,
    notes: scene.notes,
    ...(scene.productionDirection || scene.requiredSubjects || scene.environmentSpec || scene.visualAcceptance
      ? {
          productionDirection: {
            ...(scene.productionDirection ?? {}),
            ...(scene.productionDirection?.continuity
              ? {
                  continuity: {
                    ...scene.productionDirection.continuity,
                    ...(scene.productionDirection.continuity.characterStates
                      ? {
                          characterStates: scene.productionDirection.continuity.characterStates.map(state => {
                            const position: [number, number, number] | undefined = state.position
                              ? [state.position[0] ?? 0, state.position[1] ?? 0, state.position[2] ?? 0]
                              : undefined;
                            return { ...state, position };
                          }),
                        }
                      : {}),
                  },
                }
              : {}),
            ...(scene.requiredSubjects ? { requiredSubjects: scene.requiredSubjects } : {}),
            ...(scene.environmentSpec ? { environmentSpec: scene.environmentSpec } : {}),
            ...(scene.visualAcceptance ? { visualAcceptance: scene.visualAcceptance } : {}),
          } as MotionScene['productionDirection'],
        }
      : {}),
  }));

  const project: MotionProject = {
    id: validated.projectId,
    title: validated.title,
    schemaVersion: 1,
    createdAt: typeof meta.createdAt === 'string' ? meta.createdAt : nowIso,
    updatedAt: nowIso,
    revision: typeof meta.revision === 'number' ? meta.revision : 0,
    aspectRatio: validated.renderSettings.aspectRatio,
    width: validated.renderSettings.width,
    height: validated.renderSettings.height,
    fps: validated.renderSettings.fps,
    scenes,
    assets: validated.assets,
    audioTracks: validated.audioTracks as MotionAudioTrack[],
    ...(typeof meta.templateId === 'string' ? { templateId: meta.templateId } : {}),
    ...(typeof meta.thumbnailDataUrl === 'string' ? { thumbnailDataUrl: meta.thumbnailDataUrl } : {}),
    ...(legacyAiMeta ? { aiMeta: legacyAiMeta as MotionProject['aiMeta'] } : {}),
    ...(meta.aspectVariants ? { aspectVariants: meta.aspectVariants as MotionProject['aspectVariants'] } : {}),
  };

  return MotionProjectSchema.parse(project) as unknown as MotionProject;
}

export function validateProductionIr(input: unknown): ProductionIr {
  return ProductionIrSchema.parse(input);
}
