import {
  getMotionAssetById,
  MOTION_ASSET_REGISTRY,
  MOTION_ASSET_TAXONOMY,
  type MotionAssetDescriptor,
} from './assetRegistry';

export type MotionAssetResolutionReason =
  | 'resolved'
  | 'unknown-asset'
  | 'fallback-applied'
  | 'fallback-unavailable';

export interface MotionAssetResolution {
  requestedId: string;
  resolvedId?: string;
  asset?: MotionAssetDescriptor;
  fallbackUsed: boolean;
  reason: MotionAssetResolutionReason;
}

/**
 * Resolve only assets that exist in the canonical registry. A fallback is
 * explicit and reported to callers so unsupported AI/project IDs are never
 * silently presented as successful resolutions.
 */
export function resolveMotionAsset(
  requestedId: string,
  fallbackId?: string,
): MotionAssetResolution {
  const requested = getMotionAssetById(requestedId);
  if (requested) {
    return {
      requestedId,
      resolvedId: requested.id,
      asset: requested,
      fallbackUsed: false,
      reason: 'resolved',
    };
  }

  if (!fallbackId) {
    return { requestedId, fallbackUsed: false, reason: 'unknown-asset' };
  }

  const fallback = getMotionAssetById(fallbackId);
  if (!fallback) {
    return { requestedId, fallbackUsed: false, reason: 'fallback-unavailable' };
  }

  return {
    requestedId,
    resolvedId: fallback.id,
    asset: fallback,
    fallbackUsed: true,
    reason: 'fallback-applied',
  };
}

const SEMVER_PATTERN = /^(0|[1-9]\\d*)\\.(0|[1-9]\\d*)\\.(0|[1-9]\\d*)(?:-((?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)(?:\\.(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\\+([0-9A-Za-z-]+(?:\\.[0-9A-Za-z-]+)*))?$/;

export type MotionAssetDiagnosticCode =
  | 'duplicate-id'
  | 'empty-name'
  | 'missing-tags'
  | 'missing-genres'
  | 'unknown-category'
  | 'invalid-version'
  | 'invalid-status';

export interface MotionAssetDiagnostic {
  code: MotionAssetDiagnosticCode;
  assetId: string;
  message: string;
}

export function inspectMotionAssetRegistry(
  registry: readonly MotionAssetDescriptor[] = MOTION_ASSET_REGISTRY,
): MotionAssetDiagnostic[] {
  const diagnostics: MotionAssetDiagnostic[] = [];
  const seenIds = new Set<string>();

  for (const asset of registry) {
    if (seenIds.has(asset.id)) {
      diagnostics.push({
        code: 'duplicate-id',
        assetId: asset.id,
        message: `Asset ID "${asset.id}" is registered more than once.`,
      });
    }
    seenIds.add(asset.id);

    if (!asset.name.trim()) {
      diagnostics.push({ code: 'empty-name', assetId: asset.id, message: 'Asset name must not be empty.' });
    }
    if (asset.tags.length === 0) {
      diagnostics.push({ code: 'missing-tags', assetId: asset.id, message: 'Asset must have at least one semantic tag.' });
    }
    if (asset.genres.length === 0) {
      diagnostics.push({ code: 'missing-genres', assetId: asset.id, message: 'Asset must declare at least one supported genre.' });
    }
    if (!/^\d+\.\d+\.\d+$/.test(asset.version)) {
      diagnostics.push({ code: 'invalid-version', assetId: asset.id, message: `Asset version "${asset.version}" must use MAJOR.MINOR.PATCH format.` });
    }
    if (!['available', 'experimental', 'deprecated'].includes(asset.status)) {
      diagnostics.push({ code: 'invalid-status', assetId: asset.id, message: `Asset lifecycle status "${asset.status}" is not supported.` });
    }
    if (!MOTION_ASSET_TAXONOMY.includes(asset.category)) {
      diagnostics.push({
        code: 'unknown-category',
        assetId: asset.id,
        message: `Asset category "${asset.category}" is not in the canonical taxonomy.`,
      });
    }
  }

  return diagnostics;
}
