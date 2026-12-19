import type {
  CharacterSpec,
  ProductionIr,
  ProductionSceneIr,
  ReferenceImageAsset,
} from '../engine/productionIr';

export interface CharacterContinuityIssue {
  severity: 'error' | 'warning';
  code:
    | 'UNKNOWN_CHARACTER_REFERENCE'
    | 'WARDROBE_DRIFT'
    | 'MISSING_REFERENCE_IMAGE_FOR_GENERATIVE_SCENE'
    | 'DUPLICATE_CHARACTER_ID'
    | 'HOLDING_UNKNOWN_OBJECT'
    | 'VOICE_PROFILE_MISSING';
  characterId: string;
  sceneId?: string;
  message: string;
}

export interface CharacterConditioningDirective {
  characterId: string;
  identitySeed: string;
  wardrobeSummary: string;
  pose: string;
  expression: string;
  facing: string;
  referenceImages: ReferenceImageAsset[];
  promptFragment: string;
}

/**
 * Builds deterministic reference-image and wardrobe conditioning metadata for a character
 * inside a specific scene so both 2D/3D rigs and generative media adapters stay visually consistent.
 */
export function buildCharacterConditioningDirective(
  character: CharacterSpec,
  scene: ProductionSceneIr,
): CharacterConditioningDirective {
  const sceneState = scene.characterStates.find(s => s.characterId === character.id);
  const outfit = sceneState?.wardrobeOverride ?? character.wardrobe.primaryOutfit;
  const accessories = character.wardrobe.accessories.length > 0
    ? `, accessories: ${character.wardrobe.accessories.join(', ')}`
    : '';
  const pose = sceneState?.pose ?? character.defaultPose;
  const expression = sceneState?.expression ?? character.defaultExpression;
  const facing = sceneState?.facing ?? 'camera';

  const promptFragment = [
    `Character "${character.name}" (seed:${character.identitySeed})`,
    `wearing ${outfit}${accessories}`,
    `pose: ${pose}, expression: ${expression}, facing: ${facing}`,
  ].join('; ');

  return {
    characterId: character.id,
    identitySeed: character.identitySeed,
    wardrobeSummary: `${outfit}${accessories}`,
    pose,
    expression,
    facing,
    referenceImages: character.referenceImages,
    promptFragment,
  };
}

/**
 * Audits cross-scene character identity, wardrobe lock, voice consistency, reference image
 * availability for generative scenes, and held-object validity across the entire ProductionIr.
 */
export function validateCharacterContinuity(ir: ProductionIr): {
  valid: boolean;
  issues: CharacterContinuityIssue[];
} {
  const issues: CharacterContinuityIssue[] = [];
  const charactersById = new Map<string, CharacterSpec>();
  const objectIds = new Set(ir.objects.map(o => o.id));

  for (const ch of ir.characters) {
    if (charactersById.has(ch.id)) {
      issues.push({
        severity: 'error',
        code: 'DUPLICATE_CHARACTER_ID',
        characterId: ch.id,
        message: `Duplicate character identifier "${ch.id}" in ProductionIr.`,
      });
    }
    charactersById.set(ch.id, ch);
  }

  const lastWardrobeByChar = new Map<string, { outfit: string; sceneId: string }>();

  for (const scene of ir.scenes) {
    const isGenerativeScene = scene.modality === 'ai-image' || scene.modality === 'ai-video';

    for (const state of scene.characterStates) {
      const spec = charactersById.get(state.characterId);
      if (!spec) {
        issues.push({
          severity: 'error',
          code: 'UNKNOWN_CHARACTER_REFERENCE',
          characterId: state.characterId,
          sceneId: scene.id,
          message: `Scene "${scene.id}" references undefined character "${state.characterId}".`,
        });
        continue;
      }

      const activeOutfit = state.wardrobeOverride ?? spec.wardrobe.primaryOutfit;
      const previous = lastWardrobeByChar.get(spec.id);
      if (previous && previous.outfit !== activeOutfit && !state.wardrobeOverride) {
        issues.push({
          severity: 'warning',
          code: 'WARDROBE_DRIFT',
          characterId: spec.id,
          sceneId: scene.id,
          message: `Character "${spec.name}" wardrobe changed unexpectedly between scenes "${previous.sceneId}" and "${scene.id}".`,
        });
      }
      if (previous && state.wardrobeOverride && state.wardrobeOverride !== spec.wardrobe.primaryOutfit && previous.outfit === spec.wardrobe.primaryOutfit) {
        issues.push({
          severity: 'warning',
          code: 'WARDROBE_DRIFT',
          characterId: spec.id,
          sceneId: scene.id,
          message: `Character "${spec.name}" has an uncoordinated wardrobe override "${state.wardrobeOverride}" in scene "${scene.id}".`,
        });
      }
      lastWardrobeByChar.set(spec.id, { outfit: activeOutfit, sceneId: scene.id });

      if (isGenerativeScene && !spec.referenceImages.some(r => r.role === 'face' || r.role === 'full-body')) {
        issues.push({
          severity: 'error',
          code: 'MISSING_REFERENCE_IMAGE_FOR_GENERATIVE_SCENE',
          characterId: spec.id,
          sceneId: scene.id,
          message: `Generative scene "${scene.id}" uses character "${spec.name}" without a face or full-body reference image.`,
        });
      }

      if (state.holdingObjectId && !objectIds.has(state.holdingObjectId)) {
        issues.push({
          severity: 'error',
          code: 'HOLDING_UNKNOWN_OBJECT',
          characterId: spec.id,
          sceneId: scene.id,
          message: `Character "${spec.name}" holds unregistered object "${state.holdingObjectId}" in scene "${scene.id}".`,
        });
      }

      if (state.pose === 'speaking' && !spec.voiceProfile) {
        issues.push({
          severity: 'warning',
          code: 'VOICE_PROFILE_MISSING',
          characterId: spec.id,
          sceneId: scene.id,
          message: `Speaking character "${spec.name}" in scene "${scene.id}" lacks a locked voiceProfile.`,
        });
      }
    }
  }

  return {
    valid: issues.every(i => i.severity !== 'error'),
    issues,
  };
}
