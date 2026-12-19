import type { MotionAiStoryboard, MotionAiVisualFingerprint } from './motionAiTypes';

export type MotionVisualFingerprintDimension =
  | 'styleId'
  | 'archetypes'
  | 'modalities'
  | 'environments'
  | 'lightingMoods'
  | 'assets'
  | 'shotScales'
  | 'cameraActions'
  | 'transitions'
  | 'titlePlacements';

export interface MotionVisualDiversityScore {
  similarity: number;
  overlap: number;
  dimensions: Record<MotionVisualFingerprintDimension, number>;
  continuityProtected: boolean;
}

const WEIGHTS: Record<MotionVisualFingerprintDimension, number> = {
  styleId: 0.12,
  archetypes: 0.14,
  modalities: 0.12,
  environments: 0.12,
  lightingMoods: 0.08,
  assets: 0.12,
  shotScales: 0.10,
  cameraActions: 0.08,
  transitions: 0.06,
  titlePlacements: 0.06,
};

function normalizedSet(values: readonly string[] | undefined): Set<string> {
  return new Set((values ?? []).filter(Boolean).map(value => value.trim().toLowerCase()).filter(Boolean));
}

function setSimilarity(a: readonly string[] | undefined, b: readonly string[] | undefined): number {
  const left = normalizedSet(a);
  const right = normalizedSet(b);
  if (!left.size && !right.size) return 1;
  if (!left.size || !right.size) return 0;
  let intersection = 0;
  left.forEach(value => { if (right.has(value)) intersection += 1; });
  return intersection / (left.size + right.size - intersection);
}

function scalarSimilarity(a: string | undefined, b: string | undefined): number {
  if (!a && !b) return 1;
  if (!a || !b) return 0;
  return a.trim().toLowerCase() === b.trim().toLowerCase() ? 1 : 0;
}

export function buildMotionAiVisualFingerprint(storyboard: MotionAiStoryboard): MotionAiVisualFingerprint {
  const scenes = storyboard.scenes;
  return {
    styleId: storyboard.primaryStyleId,
    aspectRatio: storyboard.aspectRatio,
    archetypes: scenes.map(scene => scene.archetype),
    modalities: scenes.map(scene => scene.visualModality ?? inferFallbackModality(scene)),
    environments: scenes.map(scene => scene.environmentPreset ?? 'inferred'),
    lightingMoods: scenes.map(scene => scene.timeOfDay ?? 'inferred'),
    assets: scenes.map(scene => scene.illustrationPreset ?? scene.use3DVisual ?? scene.mapRegion ?? 'none'),
    shotScales: scenes.flatMap(scene => (scene.beats ?? []).map(beat => beat.shotType)),
    cameraActions: scenes.flatMap(scene => (scene.beats ?? []).map(beat => beat.cameraAction)),
    transitions: scenes.map(scene => scene.transition),
    titlePlacements: scenes.map(scene => scene.titlePlacement ?? 'inferred'),
    characterIds: storyboard.productionBible.characters.map(character => character.id),
    ...(storyboard.sourceStoryId ? { sourceStoryId: storyboard.sourceStoryId } : {}),
  };
}

function inferFallbackModality(scene: MotionAiStoryboard['scenes'][number]): string {
  if (scene.use3DVisual && scene.use3DVisual !== 'none') return 'realistic-3d';
  if (scene.illustrationPreset) return 'illustration';
  if (scene.mapRegion || scene.mapPins?.length || scene.mapRoutes?.length) return 'data-visualization';
  return 'procedural';
}

export function scoreMotionAiVisualDiversity(
  candidate: MotionAiVisualFingerprint,
  recent: readonly MotionAiVisualFingerprint[],
): MotionVisualDiversityScore {
  const latest = recent.slice(-5);
  const dimensions = {} as Record<MotionVisualFingerprintDimension, number>;
  let weightedSimilarity = 0;
  for (const key of Object.keys(WEIGHTS) as MotionVisualFingerprintDimension[]) {
    const scores = latest.map(previous => key === 'styleId'
      ? scalarSimilarity(candidate.styleId, previous.styleId)
      : setSimilarity(candidate[key] as readonly string[], previous[key] as readonly string[]));
    const similarity = scores.length ? Math.max(...scores) : 0;
    dimensions[key] = similarity;
    weightedSimilarity += similarity * WEIGHTS[key];
  }

  // Character identity is protected continuity, not a dimension to randomize.
  const continuityProtected = latest.some(previous =>
    previous.characterIds.some(id => candidate.characterIds.includes(id)) ||
    Boolean(previous.sourceStoryId && candidate.sourceStoryId && previous.sourceStoryId === candidate.sourceStoryId),
  );
  const similarity = Math.max(0, Math.min(1, weightedSimilarity));
  const overlap = continuityProtected ? similarity * 0.94 : similarity;
  return { similarity, overlap, dimensions, continuityProtected };
}

/** Keep diversity tie-break influence small enough that it never overrides semantic relevance. */
export function getMotionAiDiversityTieBreak(score: MotionVisualDiversityScore): number {
  return Math.max(-0.06, Math.min(0.06, (0.5 - score.similarity) * 0.12));
}
