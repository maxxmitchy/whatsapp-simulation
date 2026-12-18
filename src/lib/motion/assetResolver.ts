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

const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;



export type MotionAssetDiagnosticCode =
  | 'duplicate-id'
  | 'empty-name'
  | 'missing-tags'
  | 'missing-genres'
  | 'unknown-category'
  | 'invalid-version'
  | 'invalid-status'
  | 'missing-renderer-capability'
  | 'invalid-renderer-capability'
  | 'renderer-strategy-mismatch'
  | 'invalid-render-strategy'
  | 'invalid-render-domain';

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

    if (!['2d', '3d'].includes(asset.domain)) {
      diagnostics.push({
        code: 'invalid-render-domain',
        assetId: asset.id,
        message: `Asset domain "${String(asset.domain)}" is not supported.`,
      });
    }
    if (!['canvas-procedural', 'three-dedicated', 'three-generic', 'three-gltf'].includes(asset.renderStrategy)) {
      diagnostics.push({
        code: 'invalid-render-strategy',
        assetId: asset.id,
        message: `Render strategy "${String(asset.renderStrategy)}" is not supported.`,
      });
    }

    if (!asset.name.trim()) {
      diagnostics.push({ code: 'empty-name', assetId: asset.id, message: 'Asset name must not be empty.' });
    }
    if (asset.tags.length === 0) {
      diagnostics.push({ code: 'missing-tags', assetId: asset.id, message: 'Asset must have at least one semantic tag.' });
    }
    if (asset.genres.length === 0) {
      diagnostics.push({ code: 'missing-genres', assetId: asset.id, message: 'Asset must declare at least one supported genre.' });
    }
    if (!SEMVER_PATTERN.test(asset.version)) {
      diagnostics.push({ code: 'invalid-version', assetId: asset.id, message: `Asset version "${asset.version}" must use MAJOR.MINOR.PATCH format.` });
    }
    if (!['available', 'experimental', 'deprecated'].includes(asset.status)) {
      diagnostics.push({ code: 'invalid-status', assetId: asset.id, message: `Asset lifecycle status "${asset.status}" is not supported.` });
    }
    const capabilityKeys = [
      'browserCanvas',
      'browserThree',
      'browserWebglFallback',
      'browserWebmExport',
      'chromiumExport',
      'svgFallback',
    ] as const;
    const supportedCapabilityValues: readonly string[] = [
      'native',
      'approximation',
      'unavailable',
      'unsupported',
      'not-applicable',
    ];
    const capabilities = asset.rendererCapabilities as unknown as Record<string, unknown>;
    for (const key of capabilityKeys) {
      const value = capabilities?.[key];
      if (value === undefined || value === null) {
        diagnostics.push({
          code: 'missing-renderer-capability',
          assetId: asset.id,
          message: `Renderer capability "${key}" must be explicitly declared.`,
        });
      } else if (!supportedCapabilityValues.includes(String(value))) {
        diagnostics.push({
          code: 'invalid-renderer-capability',
          assetId: asset.id,
          message: `Renderer capability "${key}" has unsupported value "${String(value)}".`,
        });
      }
    }

    const strategyMismatch =
      asset.renderStrategy === 'canvas-procedural'
        ? capabilities?.browserCanvas !== 'native' ||
          capabilities?.browserThree !== 'unsupported' ||
          capabilities?.browserWebglFallback !== 'not-applicable' ||
          capabilities?.browserWebmExport !== 'native'
        : capabilities?.browserCanvas !== 'unsupported' ||
          capabilities?.browserThree !== 'native' ||
          !['approximation', 'unavailable'].includes(String(capabilities?.browserWebglFallback)) ||
          capabilities?.browserWebmExport !== 'native';
    const domainStrategyMismatch =
      (asset.domain === '2d' && asset.renderStrategy !== 'canvas-procedural') ||
      (asset.domain === '3d' && asset.renderStrategy === 'canvas-procedural');
    if (strategyMismatch || domainStrategyMismatch) {
      diagnostics.push({
        code: 'renderer-strategy-mismatch',
        assetId: asset.id,
        message: `Declared renderer capabilities do not match the "${asset.renderStrategy}" implementation strategy.`,
      });
    }
    if (
      asset.status === 'available' &&
      (capabilities?.chromiumExport !== 'native')
    ) {
      diagnostics.push({
        code: 'renderer-strategy-mismatch',
        assetId: asset.id,
        message: 'Available production assets must declare a native Chromium export path.',
      });
    }

    if (!MOTION_ASSET_TAXONOMY.includes(asset.category)) {
      diagnostics.push({ code: 'unknown-category', assetId: asset.id, message: `Asset category "${asset.category}" is not in the canonical taxonomy.` });
    }
    for (const category of asset.secondaryCategories ?? []) {
      if (!MOTION_ASSET_TAXONOMY.includes(category)) {
        diagnostics.push({ code: 'unknown-category', assetId: asset.id, message: `Secondary asset category "${category}" is not in the canonical taxonomy.` });
      }
    }
  }

  return diagnostics;
}
