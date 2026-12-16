import type { MotionAsset, MotionLayer, MotionProject } from './motionTypes';

/**
 * Returns true if a URL is transient/ephemeral and must NOT be persisted in Firestore
 * (browser-only `blob:` URLs or short-lived presigned R2 URLs).
 */
export function isEphemeralMediaUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('blob:')) return true;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (
        parsed.searchParams.has('X-Amz-Signature') ||
        parsed.searchParams.has('X-Amz-Credential') ||
        parsed.hostname.endsWith('.r2.cloudflarestorage.com')
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Collects all unique durable R2 `objectKey`s referenced anywhere in a Motion Studio project
 * (assets library, image/svg/video layers, and audio tracks).
 */
export function collectMotionObjectKeys(project: MotionProject): string[] {
  const keys = new Set<string>();
  for (const asset of project.assets) {
    if (asset.objectKey) keys.add(asset.objectKey);
  }
  const collectFromScenes = (scenes: MotionProject['scenes']) => {
    for (const scene of scenes) {
      for (const layer of scene.layers) {
        if (layer.mediaConfig?.objectKey) keys.add(layer.mediaConfig.objectKey);
      }
    }
  };
  collectFromScenes(project.scenes);
  if (project.aspectVariants) {
    for (const variant of Object.values(project.aspectVariants)) {
      if (variant?.scenes) collectFromScenes(variant.scenes);
    }
  }
  for (const track of project.audioTracks) {
    if (track.objectKey) keys.add(track.objectKey);
  }
  return [...keys];
}

/**
 * Resolves the canonical durable R2 `objectKey` for a layer, checking both
 * `layer.mediaConfig.objectKey` and the matching `project.assets` entry.
 */
export function getLayerObjectKey(layer: MotionLayer, assetsById: Map<string, MotionAsset>): string | undefined {
  if (layer.mediaConfig?.objectKey) return layer.mediaConfig.objectKey;
  if (layer.mediaConfig?.assetId) return assetsById.get(layer.mediaConfig.assetId)?.objectKey;
  return undefined;
}

/**
 * Produces a cloud-safe copy of a MotionProject before persisting to Firestore:
 * - Strips browser-local `blob:` URLs and short-lived presigned R2 URLs.
 * - Drops redundant `dataUrl` copies whenever a durable R2 `objectKey` is present,
 *   keeping Firestore documents well under the 700 KB limit.
 * - Propagates `objectKey` from `project.assets` onto any layer or audio track referencing `assetId`.
 * - Sanitizes both active `scenes` and stored `aspectVariants` (`9:16` / `16:9`).
 * - Preserves legacy inline `data:` URLs for older projects that have no `objectKey`.
 */
export function sanitizeMotionProjectForCloud(project: MotionProject): MotionProject {
  const assetById = new Map(project.assets.map(a => [a.id, a]));

  const assets = project.assets.map(asset => {
    const next: MotionAsset = { ...asset };
    if (isEphemeralMediaUrl(next.localUrl)) {
      delete next.localUrl;
    }
    if (next.objectKey) {
      // Media is durably stored in R2; never bloat Firestore with a duplicate base64 copy.
      delete next.dataUrl;
      delete next.localUrl;
    }
    return next;
  });

  const sanitizeScenes = (inputScenes: MotionProject['scenes']) =>
    inputScenes.map(scene => ({
      ...scene,
      layers: scene.layers.map(layer => {
        if (!layer.mediaConfig) return layer;
        const linkedAsset = layer.mediaConfig.assetId ? assetById.get(layer.mediaConfig.assetId) : undefined;
        const objectKey = layer.mediaConfig.objectKey || linkedAsset?.objectKey;
        const nextMedia = { ...layer.mediaConfig };
        if (objectKey) {
          nextMedia.objectKey = objectKey;
          if (isEphemeralMediaUrl(nextMedia.src) || nextMedia.src?.startsWith('data:')) {
            delete nextMedia.src;
          }
        } else if (isEphemeralMediaUrl(nextMedia.src)) {
          delete nextMedia.src;
        }
        return { ...layer, mediaConfig: nextMedia };
      }),
    }));

  const scenes = sanitizeScenes(project.scenes);
  let aspectVariants: MotionProject['aspectVariants'] = project.aspectVariants;
  if (project.aspectVariants) {
    const nextVariants: NonNullable<MotionProject['aspectVariants']> = {};
    for (const [ratio, variant] of Object.entries(project.aspectVariants) as Array<
      [Exclude<MotionProject['aspectRatio'], 'custom'>, NonNullable<MotionProject['aspectVariants']>[keyof NonNullable<MotionProject['aspectVariants']>]]
    >) {
      if (variant) {
        nextVariants[ratio] = {
          ...variant,
          scenes: sanitizeScenes(variant.scenes),
        };
      }
    }
    aspectVariants = nextVariants;
  }

  const audioTracks = project.audioTracks.map(track => {
    const linkedAsset = track.assetId ? assetById.get(track.assetId) : undefined;
    const objectKey = track.objectKey || linkedAsset?.objectKey;
    const nextTrack = { ...track };
    if (objectKey) {
      nextTrack.objectKey = objectKey;
      if (isEphemeralMediaUrl(nextTrack.src) || nextTrack.src?.startsWith('data:')) {
        delete nextTrack.src;
      }
    } else if (isEphemeralMediaUrl(nextTrack.src)) {
      delete nextTrack.src;
    }
    return nextTrack;
  });

  return {
    ...project,
    assets,
    scenes,
    ...(aspectVariants ? { aspectVariants } : {}),
    audioTracks,
  };
}

/**
 * Looks up a cached HTMLImageElement or HTMLVideoElement using all stable identifiers
 * (`objectKey`, `assetId`, then `src`) so rendering works seamlessly after cloud reload.
 */
export function lookupMotionMediaFromCache<T>(
  cache: Map<string, T> | undefined,
  ref?: { objectKey?: string; assetId?: string; src?: string },
): T | undefined {
  if (!cache || !ref) return undefined;
  if (ref.objectKey) {
    const byKey = cache.get(ref.objectKey);
    if (byKey) return byKey;
  }
  if (ref.assetId) {
    const byId = cache.get(ref.assetId);
    if (byId) return byId;
  }
  if (ref.src) {
    const bySrc = cache.get(ref.src);
    if (bySrc) return bySrc;
  }
  return undefined;
}
