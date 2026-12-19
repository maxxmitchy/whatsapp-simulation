import type { MotionAiScenePlan, MotionAiStoryboard } from './motionAiTypes';

export interface MotionVisualFingerprintEntry {
  dimensions: string[];
}

export interface MotionDiversityScoreResult {
  score: number;
  fingerprint: string[];
  maxConsecutiveArchetypeRun: number;
  maxConsecutiveCameraRun: number;
  crossVideoOverlapRatio: number;
  continuityProtectedScenes: number;
}

const CAMERA_MOVES: ReadonlyArray<MotionAiScenePlan['cameraMove']> = [
  'camera-push-in',
  'camera-pan',
  'camera-pull-out',
  'camera-orbit',
];

function hash32(input: string): number {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash >>> 0;
}

function sanitizeEnumToken(value: string | undefined | null, fallback = 'none'): string {
  const cleaned = (value ?? '').trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return (cleaned || fallback).slice(0, 96);
}

function dominantValue(values: Array<string | undefined | null>, fallback = 'none'): string {
  const counts = new Map<string, number>();
  for (const raw of values) {
    if (!raw) continue;
    const key = sanitizeEnumToken(raw, fallback);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let best = fallback;
  let bestCount = -1;
  for (const [key, count] of counts.entries()) {
    if (count > bestCount || (count === bestCount && key < best)) {
      best = key;
      bestCount = count;
    }
  }
  return best;
}

function sceneHasHoldJustification(scene: MotionAiScenePlan): boolean {
  return Boolean(scene.beats?.some(beat => Boolean(beat.holdJustification?.trim())));
}

function computeMaxConsecutiveRun(values: string[]): number {
  let maxRun = 0;
  let currentRun = 0;
  let prev = '';
  for (const value of values) {
    if (value === prev) {
      currentRun += 1;
    } else {
      prev = value;
      currentRun = 1;
    }
    if (currentRun > maxRun) maxRun = currentRun;
  }
  return maxRun;
}

/**
 * Deterministically breaks accidental consecutive identical cameraMove runs
 * while protecting explicit holdJustification beats and preserving valid enum values.
 */
export function varyRepeatedCameraMoves(
  scenes: MotionAiScenePlan[],
  visualVariationSeed = 0,
): MotionAiScenePlan[] {
  const seed = Number.isFinite(visualVariationSeed) ? Math.max(0, Math.trunc(visualVariationSeed)) : 0;
  const result: MotionAiScenePlan[] = [];

  for (let index = 0; index < scenes.length; index += 1) {
    const scene = scenes[index];
    const hasHold = sceneHasHoldJustification(scene);

    const prev1 = index >= 1 ? result[index - 1] : undefined;
    const prev2 = index >= 2 ? result[index - 2] : undefined;

    const repeatedRun =
      prev1?.cameraMove === scene.cameraMove &&
      (prev2?.cameraMove === scene.cameraMove || (seed > 0 && !scene.continuesLocationFromPrev));

    if (!hasHold && repeatedRun) {
      const candidates = CAMERA_MOVES.filter(move => move !== scene.cameraMove && move !== prev1?.cameraMove);
      const pool = candidates.length > 0 ? candidates : CAMERA_MOVES.filter(move => move !== scene.cameraMove);
      const pickIndex = hash32(`${seed}:${index}:${scene.id}:${scene.archetype}:${scene.cameraMove}`) % pool.length;
      result.push({
        ...scene,
        cameraMove: pool[pickIndex],
      });
    } else if (!hasHold && seed > 0 && index > 0 && !scene.continuesLocationFromPrev) {
      const h = hash32(`take:${seed}:${index}:${scene.id}`);
      if (h % 3 === 0) {
        const candidates = CAMERA_MOVES.filter(move => move !== prev1?.cameraMove);
        const nextMove = candidates[h % candidates.length] ?? scene.cameraMove;
        result.push({
          ...scene,
          cameraMove: nextMove,
        });
      } else {
        result.push({ ...scene });
      }
    } else {
      result.push({ ...scene });
    }
  }

  return result;
}

/**
 * Computes a privacy-safe, enum-only 14-dimension visual fingerprint for a storyboard.
 */
export function computeMotionStoryboardFingerprint(
  storyboard: Pick<MotionAiStoryboard, 'primaryStyleId' | 'aspectRatio' | 'pacingProfile' | 'creativeVision' | 'scenes'>,
): string[] {
  const scenes = storyboard.scenes ?? [];
  const allShotTypes = scenes.flatMap(scene => (scene.beats ?? []).map(beat => beat.shotType));

  return [
    `style:${sanitizeEnumToken(storyboard.primaryStyleId, 'default')}`,
    `aspect:${sanitizeEnumToken(storyboard.aspectRatio, '16-9')}`,
    `pacing:${sanitizeEnumToken(storyboard.pacingProfile ?? storyboard.creativeVision?.pacingProfile, 'auto')}`,
    `genre:${sanitizeEnumToken(storyboard.creativeVision?.genre, 'general')}`,
    `archetype:${dominantValue(scenes.map(s => s.archetype), 'hero-hook')}`,
    `modality:${dominantValue(scenes.map(s => s.visualModality), 'procedural')}`,
    `environment:${dominantValue(scenes.map(s => s.environmentPreset), 'abstract-field')}`,
    `time:${dominantValue(scenes.map(s => s.timeOfDay), 'day')}`,
    `camera:${dominantValue(scenes.map(s => s.cameraMove), 'camera-push-in')}`,
    `transition:${dominantValue(scenes.map(s => s.transition), 'fade')}`,
    `title:${dominantValue(scenes.map(s => s.titlePlacement), 'editorial-top')}`,
    `lighting:${dominantValue(scenes.map(s => s.lightingPreset), 'default')}`,
    `layout:${dominantValue(scenes.map(s => s.compositionLayout), 'balanced')}`,
    `shot:${dominantValue(allShotTypes, 'medium')}`,
  ];
}

/**
 * Scores storyboard visual diversity deterministically (0..100) while applying
 * zero repetition penalty to continuity-protected scenes (continuesLocationFromPrev,
 * recurring characterId/heroObjectId, or explicit holdJustification).
 */
export function scoreMotionStoryboardDiversity(
  storyboard: Pick<MotionAiStoryboard, 'primaryStyleId' | 'aspectRatio' | 'pacingProfile' | 'creativeVision' | 'scenes'>,
  recentVisualFingerprints: MotionVisualFingerprintEntry[] = [],
): MotionDiversityScoreResult {
  const scenes = storyboard.scenes ?? [];
  const fingerprint = computeMotionStoryboardFingerprint(storyboard);

  if (scenes.length === 0) {
    return {
      score: 0,
      fingerprint,
      maxConsecutiveArchetypeRun: 0,
      maxConsecutiveCameraRun: 0,
      crossVideoOverlapRatio: 0,
      continuityProtectedScenes: 0,
    };
  }

  const total = scenes.length;
  const uniqueArchetypes = new Set(scenes.map(s => s.archetype)).size;
  const uniqueCameras = new Set(scenes.map(s => s.cameraMove)).size;
  const uniqueTransitions = new Set(scenes.map(s => s.transition)).size;
  const uniqueTitlePlacements = new Set(scenes.map(s => s.titlePlacement ?? 'editorial-top')).size;
  const shotTypes = scenes.flatMap(s => (s.beats ?? []).map(b => b.shotType));
  const uniqueShots = new Set(shotTypes).size;

  const archetypeVariety = Math.min(1, uniqueArchetypes / Math.min(total, 5));
  const cameraVariety = Math.min(1, uniqueCameras / Math.min(total, 4));
  const transitionVariety = Math.min(1, uniqueTransitions / Math.min(total, 4));
  const titleVariety = Math.min(1, uniqueTitlePlacements / Math.min(total, 3));
  const shotVariety = shotTypes.length > 0 ? Math.min(1, uniqueShots / Math.min(shotTypes.length, 4)) : 0.7;

  const baseScore =
    archetypeVariety * 34 +
    cameraVariety * 22 +
    transitionVariety * 16 +
    titleVariety * 12 +
    shotVariety * 16;

  // Soft exponential repetition decay (0.55^distance across prior 3 scenes),
  // strictly capped at 22 points and 0.00 on continuity-protected scenes.
  let repetitionPenalty = 0;
  let continuityProtectedScenes = 0;

  for (let i = 0; i < scenes.length; i += 1) {
    const current = scenes[i];
    const hasHold = sceneHasHoldJustification(current);
    const continuityProtected =
      Boolean(current.continuesLocationFromPrev) ||
      hasHold ||
      Boolean(i > 0 && current.characterId && current.characterId === scenes[i - 1].characterId) ||
      Boolean(i > 0 && current.heroObjectId && current.heroObjectId === scenes[i - 1].heroObjectId);

    if (continuityProtected) {
      continuityProtectedScenes += 1;
      continue;
    }

    for (let distance = 1; distance <= 3 && i - distance >= 0; distance += 1) {
      const prior = scenes[i - distance];
      const decay = Math.pow(0.55, distance);
      if (prior.archetype === current.archetype) {
        repetitionPenalty += 5.0 * decay;
      }
      if (prior.cameraMove === current.cameraMove) {
        repetitionPenalty += 3.5 * decay;
      }
      if (prior.transition === current.transition && current.transition !== 'none') {
        repetitionPenalty += 1.5 * decay;
      }
    }
  }
  const boundedRepetitionPenalty = Math.min(22, repetitionPenalty);

  // Gentle cross-video overlap cap (<= 6 points across recent session fingerprints)
  let maxOverlapRatio = 0;
  for (const recent of recentVisualFingerprints.slice(0, 5)) {
    if (!Array.isArray(recent.dimensions) || recent.dimensions.length !== fingerprint.length) continue;
    let matches = 0;
    for (let i = 0; i < fingerprint.length; i += 1) {
      if (recent.dimensions[i] === fingerprint[i]) matches += 1;
    }
    const ratio = matches / fingerprint.length;
    if (ratio > maxOverlapRatio) maxOverlapRatio = ratio;
  }
  const crossVideoPenalty = maxOverlapRatio > 0.5 ? (maxOverlapRatio - 0.5) * 12 : 0;

  const score = Math.round(Math.max(0, Math.min(100, baseScore - boundedRepetitionPenalty - crossVideoPenalty)));
  const maxConsecutiveArchetypeRun = computeMaxConsecutiveRun(scenes.map(s => s.archetype));
  const maxConsecutiveCameraRun = computeMaxConsecutiveRun(scenes.map(s => s.cameraMove));

  return {
    score,
    fingerprint,
    maxConsecutiveArchetypeRun,
    maxConsecutiveCameraRun,
    crossVideoOverlapRatio: Number(maxOverlapRatio.toFixed(3)),
    continuityProtectedScenes,
  };
}
