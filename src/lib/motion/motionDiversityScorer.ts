import type { MotionAiScenePlan, MotionAiStoryboard } from './motionAiTypes';

export const MOTION_FINGERPRINT_DIMENSIONS = [
  'styleId', 'genre', 'rendererModality', 'archetype', 'environmentPreset', 'lightingMood',
  'paletteLuminanceBand', 'primaryAssetId', 'compositionLayout', 'shotScale', 'cameraMotion',
  'transitionType', 'textPlacement', 'particleSignature',
] as const;

export type MotionFingerprint = readonly string[];
export interface MotionVideoFingerprintSummary {
  dimensions: readonly string[];
}

/** Backwards-compatible fingerprint input used by existing production callers. */
export interface MotionVisualFingerprintEntry { dimensions: readonly string[]; }

export interface MotionDiversityScoreResult extends MotionDiversityDiagnostics {
  crossVideoOverlapRatio: number;
  continuityProtectedScenes: number;
}

type DiversityStoryboardInput = Pick<MotionAiStoryboard, 'primaryStyleId' | 'creativeVision' | 'scenes'>
  & Partial<Pick<MotionAiStoryboard, 'productionBible' | 'aspectRatio' | 'pacingProfile'>>;

export interface MotionDiversityDiagnostics {
  score: number;
  maxConsecutiveArchetypeRun: number;
  maxConsecutiveCameraRun: number;
  maxConsecutiveTransitionRun: number;
  uniqueSceneFingerprints: number;
  fingerprint: MotionFingerprint;
  recentSimilarity: number;
  crossVideoPenalty: number;
}

function normalized(value: unknown, fallback = 'none'): string {
  return typeof value === 'string' && value.trim() ? value.trim().toLowerCase().slice(0, 120) : fallback;
}

function paletteBand(color: unknown): string {
  if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) return 'unknown';
  const channels = [1, 3, 5].map(index => parseInt(color.slice(index, index + 2), 16) / 255);
  const linear = channels.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  const luminance = linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  const spread = Math.max(...channels) - Math.min(...channels);
  if (luminance < 0.16 && spread > 0.38) return 'high-contrast-noir';
  if (luminance > 0.62) return 'bright-light';
  if (channels[0] > channels[2] * 1.12) return 'warm-mid';
  return 'cool-dark';
}

function sceneFingerprint(storyboard: DiversityStoryboardInput, scene: MotionAiScenePlan): MotionFingerprint {
  const firstBeat = scene.beats?.[0];
  const firstCharacter = scene.characterId;
  const primaryAsset = scene.heroObjectId ?? scene.illustrationPreset ?? scene.use3DVisual ?? firstCharacter ?? scene.mapRegion ?? scene.requiredAssets[0] ?? 'none';
  const dimensions = [
    normalized(storyboard.primaryStyleId),
    normalized(storyboard.creativeVision?.genre, 'unspecified'),
    normalized(scene.visualModality, 'procedural'),
    normalized(scene.archetype),
    normalized(scene.environmentPreset),
    normalized(scene.lightingPreset ?? scene.timeOfDay ?? storyboard.productionBible?.lighting, 'default'),
    paletteBand(storyboard.productionBible?.palette?.[0]),
    normalized(primaryAsset),
    normalized(scene.compositionLayout, scene.archetype),
    normalized(firstBeat?.shotType, 'medium'),
    normalized(firstBeat?.cameraAction ?? scene.cameraMove, 'push-in'),
    normalized(scene.transition),
    normalized(scene.titlePlacement, 'default'),
    normalized(scene.particleSignature, 'none'),
  ];
  return dimensions as MotionFingerprint;
}

export function fingerprintMotionStoryboard(storyboard: DiversityStoryboardInput): MotionVideoFingerprintSummary {
  const sceneFingerprints = storyboard.scenes.map(scene => sceneFingerprint(storyboard, scene));
  const dimensions = MOTION_FINGERPRINT_DIMENSIONS.map((_, index) => {
    const values = [...new Set(sceneFingerprints.map(fingerprint => fingerprint[index]))].sort();
    const joined = values.join('|') || 'none';
    return joined.length <= 120 ? joined : `set:${values.length}:hash:${hash32(joined).toString(16)}`;
  }) as MotionFingerprint;
  return { dimensions };
}

function longestRun(values: string[]): number {
  let longest = 0;
  let current = 0;
  let previous = '';
  for (const value of values) {
    current = value === previous ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = value;
  }
  return longest;
}

function vectorize(fingerprint: readonly string[]): Map<string, number> {
  const vector = new Map<string, number>();
  fingerprint.forEach((value, index) => vector.set(`${index}:${value}`, 1));
  return vector;
}

export function motionFingerprintCosineSimilarity(a: readonly string[], b: readonly string[]): number {
  const left = vectorize(a);
  const right = vectorize(b);
  let dot = 0;
  for (const [key, value] of left) dot += value * (right.get(key) ?? 0);
  const denominator = Math.sqrt(left.size * right.size);
  return denominator ? dot / denominator : 0;
}

export function scoreMotionStoryboardDiversity(
  storyboard: DiversityStoryboardInput,
  recent: readonly MotionVideoFingerprintSummary[] = [],
): MotionDiversityScoreResult {
  const sceneFingerprints = storyboard.scenes.map(scene => sceneFingerprint(storyboard, scene));
  const dimensions = MOTION_FINGERPRINT_DIMENSIONS.map((_, index) => sceneFingerprints.map(item => item[index]));
  // Style, genre, palette, location and hero identity are continuity locks: do not
  // reward needless changes to them. Score only cinematography/modality/layout.
  const scoredDimensions = [2, 3, 5, 8, 9, 10, 11, 12, 13];
  const sceneDimensionDiversity = scoredDimensions.reduce((sum, index) => sum + new Set(dimensions[index]).size / Math.max(1, dimensions[index].length), 0) / scoredDimensions.length;
  const archetypeRun = longestRun(storyboard.scenes.map(scene => scene.archetype));
  const cameraRun = longestRun(storyboard.scenes.map(scene => normalized(scene.beats?.[0]?.cameraAction ?? scene.cameraMove)));
  const transitionRun = longestRun(storyboard.scenes.map(scene => normalized(scene.transition)));
  const archetypePenalty = Math.max(0, archetypeRun - 2) * 0.09;
  const cameraPenalty = Math.max(0, cameraRun - 2) * 0.07;
  const transitionPenalty = Math.max(0, transitionRun - 2) * 0.04;
  const structuralPenalty = Math.min(0.35, archetypePenalty + cameraPenalty + transitionPenalty);
  const uniqueSceneFingerprints = new Set(sceneFingerprints.map(item => item.join('¦'))).size;
  const distinctiveness = uniqueSceneFingerprints / Math.max(1, sceneFingerprints.length);
  const fingerprint = fingerprintMotionStoryboard(storyboard).dimensions;
  const recentSimilarity = recent.length
    ? Math.max(...recent.slice(0, 5).map(item => motionFingerprintCosineSimilarity(fingerprint, item.dimensions)))
    : 0;
  const crossVideoPenalty = Math.min(0.06, Math.max(0, recentSimilarity - 0.45) * 0.1);
  // Apply recent-output similarity to the returned score, not just diagnostics;
  // continuity-locked identity dimensions remain excluded from within-story penalties.
  const score = Math.round(Math.max(0, Math.min(100,
    (sceneDimensionDiversity * 0.62 + distinctiveness * 0.38 - structuralPenalty - crossVideoPenalty) * 100,
  )));
  const continuityProtectedScenes = storyboard.scenes.filter((scene, index) =>
    Boolean(scene.continuesLocationFromPrev) || Boolean(scene.beats?.some(beat => Boolean(beat.holdJustification?.trim()))) ||
    Boolean(index > 0 && scene.characterId && scene.characterId === storyboard.scenes[index - 1].characterId) ||
    Boolean(index > 0 && scene.heroObjectId && scene.heroObjectId === storyboard.scenes[index - 1].heroObjectId),
  ).length;
  return {
    score,
    maxConsecutiveArchetypeRun: archetypeRun,
    maxConsecutiveCameraRun: cameraRun,
    maxConsecutiveTransitionRun: transitionRun,
    uniqueSceneFingerprints,
    fingerprint,
    recentSimilarity,
    crossVideoPenalty,
    crossVideoOverlapRatio: recentSimilarity,
    continuityProtectedScenes,
  };
}

function hash32(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Vary only repetitive camera defaults; preserve archetypes, assets, characters and justified holds. */
export function varyRepeatedCameraMoves(scenes: readonly MotionAiScenePlan[], seed = 0): MotionAiScenePlan[] {
  const choices: MotionAiScenePlan['cameraMove'][] = ['camera-push-in', 'camera-pan', 'camera-pull-out', 'camera-orbit'];
  return scenes.map((scene, index, all) => {
    if (index < 2 || scene.beats?.some(beat => Boolean(beat.holdJustification?.trim()))) return scene;
    const previous = all[index - 1];
    const beforePrevious = all[index - 2];
    if (scene.cameraMove !== previous.cameraMove || scene.cameraMove !== beforePrevious.cameraMove) return scene;
    const available = choices.filter(choice => choice !== previous.cameraMove && choice !== beforePrevious.cameraMove);
    if (!available.length) return scene;
    const choice = available[hash32(`${seed}:${index}:${scene.id}`) % available.length];
    return { ...scene, cameraMove: choice };
  });
}

/** Legacy enum-only fingerprint API retained for existing consumers. */
export function computeMotionStoryboardFingerprint(storyboard: DiversityStoryboardInput): string[] {
  return [...fingerprintMotionStoryboard(storyboard).dimensions];
}
