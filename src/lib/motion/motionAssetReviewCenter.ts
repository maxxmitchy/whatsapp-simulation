import {
  MOTION_2D_ASSET_REGISTRY,
  MOTION_3D_ASSET_REGISTRY,
  type MotionAssetDescriptor,
} from './assetRegistry';
import {
  validateMotionAssetCommercialRights,
  validateMotionAssetLicenseProvenance,
} from './motionAssetAttribution';
import {
  validateMotionGltfManifestEntry,
  type MotionGltfManifestEntry,
} from './motionGltfManifest';

export type MotionAssetReviewStatus = MotionGltfManifestEntry['reviewStatus'];
import {
  MOTION_HDRI_INGESTION_MANIFEST,
  validateMotionHdriManifestEntry,
  type MotionHdriManifestEntry,
} from './motionHdriManifest';
import { NIH3D_GLOMERULUS_MANIFEST_OWNER_APPROVED } from './motionRealismDemoStories';
import { isMotionLocalReviewPreviewAvailable } from './motionReviewPreview';
import {
  MOTION_HEADPHONE_MATERIAL_PROFILES,
  MOTION_THREE_LIGHTING_PRESETS,
} from './motionThreeRenderer';
import type { MotionEnvironmentPreset, MotionIllustrationPreset } from './motionTypes';

export type MotionDiscoveryCategory =
  | 'products'
  | 'scientific-medical'
  | 'industrial'
  | 'environments'
  | 'hdris'
  | 'materials-textures';

export type MotionAssetReviewOrigin = 'ingested-external' | 'built-in-procedural';

export type MotionAssetReviewDecision = 'ingested' | 'local-preview' | 'approved' | 'rejected';

export interface MotionAssetReviewHistoryEntry {
  id: string;
  reviewer: string;
  timestamp: string;
  decision: MotionAssetReviewDecision;
  scope: 'ingestion' | 'local-review-preview' | 'production';
  note: string;
}

export interface MotionAssetBudgetMetrics {
  /** Total on-disk asset payload in bytes (0 for pure procedural generators). */
  fileSizeBytes: number;
  /** Primary texture resolution label (e.g. "2048×2048", "1024×512 (HDR)", "Procedural"). */
  textureDimensions: string;
  /** Conservative estimated decoded GPU memory footprint in bytes. */
  estimatedGpuMemoryBytes: number;
  /** Optional declared manifest memory cap in bytes. */
  memoryBudgetBytes?: number;
  /** Number of constituent files (mod
…[1 chars truncated — re-run with head/grep/tail for full output]…
 manifest and human review before production use']
        : ['Covered by automated renderer parity and visual QA test suites'],
      validationIssues: [],
      commercialRightsIssues: [],
      reviewHistory: buildInitialReviewHistory({
        id: descriptor.id,
        origin: isExternalGltf ? 'ingested-external' : 'built-in-procedural',
        reviewStatus: isExternalGltf ? 'pending' : 'approved',
        creator: 'Motion Studio Core Team',
      }),
      preview:
        descriptor.domain === '2d'
          ? {
              kind: 'illustration-2d',
              illustrationId: descriptor.id as MotionIllustrationPreset,
              accentColor: '#38bdf8',
              secondaryColor: '#0f172a',
            }
          : {
              kind: 'three-primitive',
              primitiveId: descriptor.id,
              accentColor: category === 'products' ? '#f59e0b' : category === 'scientific-medical' ? '#06b6d4' : '#6366f1',
              secondaryColor: '#0f172a',
            },
    });
  }

  // 3. Canonical HDRIs (`motionHdriManifest.ts`)
  const hdriEntries = options.runtimeHdriManifests ?? MOTION_HDRI_INGESTION_MANIFEST;
  const hdriApprovalChecklist = [
    'Verify CC0-1.0 upstream license and creator provenance',
    'Verify HDR dynamic range, exposure calibration, and PMREM reflections on PBR materials',
    'Inspect GPU memory usage and 1K equirectangular framing artifacts',
    'Record human reviewer identity and UTC date before production approval',
  ] as const;

  for (const hdri of hdriEntries) {
    const key = `${hdri.id}@${hdri.version}`;
    const validationIssues = [
      ...new Set([
        ...validateMotionHdriManifestEntry(hdri),
        ...validateMotionAssetLicenseProvenance({ id: hdri.id, license: hdri.license }),
      ]),
    ];
    const commercialRightsIssues = validateMotionAssetCommercialRights({
      id: hdri.id,
      reviewStatus: hdri.reviewStatus,
      license: hdri.license,
    });
    const isWarm = hdri.slug.includes('foundry') || hdri.slug.includes('loft');
    const dimWidth = hdri.dimensions?.width ?? 1024;
    const dimHeight = hdri.dimensions?.height ?? 512;
    const resLabel = dimWidth >= 2048 ? '2K' : '1K';
    const estimatedHdriGpuBytes = dimWidth >= 2048 ? 32 * 1024 * 1024 : 12 * 1024 * 1024;

    upsert({
      canonicalKey: key,
      id: hdri.id,
      version: hdri.version,
      title: `${hdri.title} (${resLabel} HDRI)`,
      summary: `Equirectangular radiance HDR environment map (${hdri.slug}.hdr) compiled into PMREM IBL reflections for Three.js PBR scenes.`,
      category: 'hdris',
      origin: 'ingested-external',
      assetKind: 'hdri',
      reviewStatus: hdri.reviewStatus,
      reviewedBy: hdri.reviewedBy,
      reviewedAt: hdri.reviewedAt,
      aiSelectable: false,
      productionEligible: hdri.reviewStatus === 'approved' && validationIssues.length === 0 && commercialRightsIssues.length === 0,
      localReviewPreviewAllowed: localPreviewEnabled && hdri.reviewStatus === 'pending' && validationIssues.length === 0,
      tags: ['hdri', 'ibl', 'pmrem', 'lighting', hdri.slug, resLabel.toLowerCase()],
      genres: ['commercial', 'science', 'documentary', 'engineering'],
      provenance: {
        creator: hdri.author,
        organization: 'Poly Haven',
        sourceUrl: hdri.sourceUrl,
        sourcePath: hdri.source,
        sourceRevision: hdri.sourceRevision,
        retrievedAt: hdri.retrievedAt,
        sha256: hdri.sha256,
        licenseSpdxId: hdri.license.spdxId ?? 'UNSPECIFIED',
        licenseName: hdri.license.name,
        licenseUrl: hdri.license.url,
        attributionRequired: hdri.license.attributionRequired,
        attributionText: hdri.license.attributionText ?? `${hdri.author} / Poly Haven — ${hdri.title} (CC0 1.0)`,
      },
      metrics: {
        fileSizeBytes: hdri.bytes,
        textureDimensions: `${dimWidth}×${dimHeight} (RGBE Float)`,
        estimatedGpuMemoryBytes: estimatedHdriGpuBytes,
        memoryBudgetBytes: 24 * 1024 * 1024,
        fileCount: 1,
      },
      approvalRequirements: hdriApprovalChecklist,
      validationIssues,
      commercialRightsIssues,
      reviewHistory: buildInitialReviewHistory({
        id: hdri.id,
        origin: 'ingested-external',
        reviewStatus: hdri.reviewStatus,
        retrievedAt: hdri.retrievedAt,
        reviewedBy: hdri.reviewedBy,
        reviewedAt: hdri.reviewedAt,
        creator: hdri.author,
      }),
      preview: {
        kind: 'hdri',
        hdriSlug: hdri.slug,
        accentColor: isWarm ? '#f59e0b' : '#38bdf8',
        secondaryColor: isWarm ? '#292524' : '#0f172a',
      },
      hdriManifest: hdri,
    });
  }

  // 4. Canonical Scene Environments (20 presets + 3D lighting rigs)
  for (const env of CANONICAL_ENVIRONMENT_PRESETS) {
    upsert({
      canonicalKey: `env-${env.id}@1.0.0`,
      id: `env-${env.id}`,
      version: '1.0.0',
      title: env.title,
      summary: env.summary,
      category: 'environments',
      origin: 'built-in-procedural',
      assetKind: 'environment',
      reviewStatus: 'approved',
      reviewedBy: 'Motion Studio Core Registry',
      reviewedAt: '2026-01-01T00:00:00.000Z',
      aiSelectable: true,
      productionEligible: true,
      localReviewPreviewAllowed: false,
      tags: ['environment', ...env.tags],
      genres: env.genres,
      provenance: {
        creator: 'Motion Studio Core Team',
        organization: 'Motion Studio',
        sourcePath: `environment://${env.id}`,
        sourceRevision: 'environment-v1.0.0',
        licenseSpdxId: 'Proprietary-Built-In',
        licenseName: 'First-Party Procedural Environment Preset',
        attributionRequired: false,
        attributionText: `Built-in procedural environment (${env.id}); no external attribution required.`,
      },
      metrics: {
        fileSizeBytes: 0,
        textureDimensions: 'Resolution-independent',
        estimatedGpuMemoryBytes: 512 * 1024,
        fileCount: 0,
      },
      approvalRequirements: ['Verified across 16:9 and 9:16 framing presets'],
      validationIssues: [],
      commercialRightsIssues: [],
      reviewHistory: buildInitialReviewHistory({
        id: `env-${env.id}`,
        origin: 'built-in-procedural',
        reviewStatus: 'approved',
        creator: 'Motion Studio Core Team',
      }),
      preview: {
        kind: 'environment',
        accentColor: env.accentColor,
        secondaryColor: env.secondaryColor,
      },
    });
  }

  for (const [rigId, rig] of Object.entries(MOTION_THREE_LIGHTING_PRESETS)) {
    const rigLabel = rigId
      .split('-')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
    const rimHex = `#${rig.rimColor.toString(16).padStart(6, '0')}`;
    const groundHex = `#${rig.groundColor.toString(16).padStart(6, '0')}`;

    upsert({
      canonicalKey: `lighting-rig-${rigId}@1.0.0`,
      id: `lighting-rig-${rigId}`,
      version: '1.0.0',
      title: `${rigLabel} 3D Lighting Rig`,
      summary: `Calibrated Three.js lighting rig (${rigId}) with key ${rig.keyIntensity.toFixed(2)} / fill ${rig.fillIntensity.toFixed(2)} / rim ${rig.rimIntensity.toFixed(2)} intensity hierarchy and PMREM pairing.`,
      category: 'environments',
      origin: 'built-in-procedural',
      assetKind: 'environment',
      reviewStatus: 'approved',
      reviewedBy: 'Motion Studio Core Registry',
      reviewedAt: '2026-01-01T00:00:00.000Z',
      aiSelectable: true,
      productionEligible: true,
      localReviewPreviewAllowed: false,
      tags: ['lighting', '3d-rig', rigId],
      genres: ['commercial', 'science', 'documentary'],
      provenance: {
        creator: 'Motion Studio Core Team',
        organization: 'Motion Studio',
        sourcePath: `lighting://${rigId}`,
        sourceRevision: 'lighting-v1.0.0',
        licenseSpdxId: 'Proprietary-Built-In',
        licenseName: 'First-Party Three.js Lighting Rig',
        attributionRequired: false,
        attributionText: `Built-in Three.js lighting rig (${rigId}).`,
      },
      metrics: {
        fileSizeBytes: 0,
        textureDimensions: '256×256 PMREM Fallback',
        estimatedGpuMemoryBytes: 2 * 1024 * 1024,
        fileCount: 0,
      },
      approvalRequirements: ['Validated by motionThreeRenderer.test.ts lighting registry suite'],
      validationIssues: [],
      commercialRightsIssues: [],
      reviewHistory: buildInitialReviewHistory({
        id: `lighting-rig-${rigId}`,
        origin: 'built-in-procedural',
        reviewStatus: 'approved',
        creator: 'Motion Studio Core Team',
      }),
      preview: {
        kind: 'environment',
        accentColor: rimHex,
        secondaryColor: groundHex,
      },
    });
  }

  // 5. Canonical PBR Materials & Texture Profiles (`MOTION_HEADPHONE_MATERIAL_PROFILES`)
  const materialSwatchById: Record<string, string> = {
    'anodized-metal': '#b8c4d4',
    'pebbled-leather': '#2b323f',
    'woven-fabric': '#3b4252',
    'matte-polymer': '#1e293b',
  };

  for (const mat of MOTION_HEADPHONE_MATERIAL_PROFILES) {
    const colorHex = materialSwatchById[mat.id] ?? '#64748b';
    upsert({
      canonicalKey: `material-${mat.id}@1.0.0`,
      id: `material-${mat.id}`,
      version: '1.0.0',
      title: mat.label,
      summary: `Calibrated Three.js PBR material (${mat.parts.join(', ')}) — metalness ${mat.metalness.toFixed(2)}, roughness ${mat.roughness.toFixed(2)}.`,
      category: 'materials-textures',
      origin: 'built-in-procedural',
      assetKind: 'material',
      reviewStatus: 'approved',
      reviewedBy: 'Motion Studio Core Registry',
      reviewedAt: '2026-01-01T00:00:00.000Z',
      aiSelectable: true,
      productionEligible: true,
      localReviewPreviewAllowed: false,
      tags: ['pbr', 'material', mat.id, ...mat.parts],
      genres: ['commercial', 'technology', 'engineering'],
      provenance: {
        creator: 'Motion Studio Core Team',
        organization: 'Motion Studio',
        sourcePath: `material://${mat.id}`,
        sourceRevision: 'pbr-v1.0.0',
        licenseSpdxId: 'Proprietary-Built-In',
        licenseName: 'First-Party Calibrated PBR Material Profile',
        attributionRequired: false,
        attributionText: `Built-in Three.js PBR material profile (${mat.id}).`,
      },
      metrics: {
        fileSizeBytes: 0,
        textureDimensions: '512×512 Procedural Micro-Texture',
        estimatedGpuMemoryBytes: 1_536 * 1024,
        fileCount: 0,
      },
      approvalRequirements: ['Physical roughness and metalness separation verified by motionThreeRenderer.test.ts'],
      validationIssues: [],
      commercialRightsIssues: [],
      reviewHistory: buildInitialReviewHistory({
        id: `material-${mat.id}`,
        origin: 'built-in-procedural',
        reviewStatus: 'approved',
        creator: 'Motion Studio Core Team',
      }),
      preview: {
        kind: 'material',
        accentColor: colorHex,
        secondaryColor: '#0f172a',
        materialProps: {
          color: colorHex,
          metalness: mat.metalness,
          roughness: mat.roughness,
        },
      },
    });
  }

  return {
    items: [...byKey.values()],
    duplicatesMerged,
    conflicts,
  };
}

export interface MotionAssetDiscoveryFilter {
  query?: string;
  category?: MotionDiscoveryCategory | 'all';
  reviewStatus?: MotionAssetReviewStatus | 'all';
  origin?: MotionAssetReviewOrigin | 'all';
}

export function filterMotionReviewCenterAssets(
  items: readonly MotionReviewCenterAsset[],
  filter: MotionAssetDiscoveryFilter,
): MotionReviewCenterAsset[] {
  const q = (filter.query ?? '').trim().toLowerCase();
  return items.filter(item => {
    if (filter.category && filter.category !== 'all' && item.category !== filter.category) return false;
    if (filter.reviewStatus && filter.reviewStatus !== 'all' && item.reviewStatus !== filter.reviewStatus) return false;
    if (filter.origin && filter.origin !== 'all' && item.origin !== filter.origin) return false;
    if (!q) return true;
    const haystack = [
      item.id,
      item.title,
      item.summary,
      item.provenance.creator,
      item.provenance.organization ?? '',
      item.provenance.licenseSpdxId,
      ...item.tags,
      ...item.genres,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export interface MotionHumanReviewProposal {
  assetId: string;
  assetVersion: string;
  decision: 'approved' | 'rejected';
  reviewer: string;
  timestamp: string;
  note: string;
  checkedRequirements: readonly string[];
}

export interface MotionApprovalValidationResult {
  valid: boolean;
  blockingIssues: string[];
  manifestPatch?: Record<string, unknown>;
}

/**
 * Validates a human reviewer's proposed production decision against all automated
 * manifest, license/provenance, identity, timestamp, and checklist requirements.
 *
 * IMPORTANT: This function NEVER mutates the live catalog or auto-approves assets
 * in runtime memory; it produces a validated JSON manifest patch for human commit
 * and CI verification.
 */
export function validateHumanProductionReviewProposal(
  asset: MotionReviewCenterAsset,
  proposal: MotionHumanReviewProposal,
): MotionApprovalValidationResult {
  const blockingIssues: string[] = [];
  const input = proposal && typeof proposal === 'object'
    ? proposal as Partial<MotionHumanReviewProposal>
    : {};

  if (asset.origin !== 'ingested-external') {
    blockingIssues.push('Built-in procedural assets are governed by repository tests rather than external manifest review.');
  }

  if (input.assetId !== asset.id) {
    blockingIssues.push('Review proposal asset ID does not match the selected asset.');
  }
  if (input.assetVersion !== asset.version) {
    blockingIssues.push('Review proposal asset version does not match the selected asset version.');
  }

  const decision = input.decision;
  if (decision !== 'approved' && decision !== 'rejected') {
    blockingIssues.push('Review decision must be approved or rejected.');
  }

  const reviewer = typeof input.reviewer === 'string' ? input.reviewer.trim() : '';
  if (reviewer.length < 2 || reviewer.length > 120) {
    blockingIssues.push('Reviewer identity must be 2–120 characters (use your full name or engineering handle).');
  }
  if (/^(auto|bot|system|harness|test-harness|ai)$/i.test(reviewer)) {
    blockingIssues.push('Production approval requires a genuine human reviewer identity, not an automated harness.');
  }

  const timestamp = typeof input.timestamp === 'string' ? input.timestamp : '';
  const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
  const parsedTimestamp = new Date(timestamp);
  const normalizedTimestamp = Number.isNaN(parsedTimestamp.getTime())
    ? ''
    : parsedTimestamp.toISOString().replace(/\.000Z$/, 'Z');
  const comparableTimestamp = timestamp.replace(/\.000Z$/, 'Z');
  if (!timestampPattern.test(timestamp) || normalizedTimestamp !== comparableTimestamp) {
    blockingIssues.push('Review timestamp must be a real calendar date in ISO-8601 UTC format.');
  }

  const note = typeof input.note === 'string' ? input.note.trim() : '';
  if (!Array.isArray(input.checkedRequirements)) {
    blockingIssues.push('Review checklist must be supplied as a list of verified requirements.');
  }
  const checkedRequirements = Array.isArray(input.checkedRequirements)
    ? input.checkedRequirements.filter((item): item is string => typeof item === 'string')
    : [];

  if (decision === 'approved') {
    if (asset.validationIssues.length > 0) {
      blockingIssues.push(...asset.validationIssues);
    }
    const checked = new Set(checkedRequirements);
    const missingReqs = asset.approvalRequirements.filter(req => !checked.has(req));
    if (missingReqs.length > 0) {
      blockingIssues.push(
        `All ${asset.approvalRequirements.length} approval requirements must be verified (${missingReqs.length} remaining).`,
      );
    }
    if (asset.gltfManifest) {
      const simulated = {
        ...asset.gltfManifest,
        reviewStatus: 'approved' as const,
        reviewedBy: reviewer,
        reviewedAt: timestamp,
      };
      blockingIssues.push(...validateMotionGltfManifestEntry(simulated));
      blockingIssues.push(...validateMotionAssetCommercialRights(simulated));
    }
    if (asset.hdriManifest) {
      const simulated = {
        ...asset.hdriManifest,
        reviewStatus: 'approved' as const,
        reviewedBy: reviewer,
        reviewedAt: timestamp,
      };
      blockingIssues.push(...validateMotionHdriManifestEntry(simulated));
      blockingIssues.push(
        ...validateMotionAssetCommercialRights({
          id: simulated.id,
          reviewStatus: simulated.reviewStatus,
          license: simulated.license,
        }),
      );
    }
  } else if (decision === 'rejected' && note.length < 8) {
    blockingIssues.push('Rejection decisions require a concise rationale (at least 8 characters).');
  }

  const dedupedIssues = [...new Set(blockingIssues)];
  if (dedupedIssues.length > 0) {
    return { valid: false, blockingIssues: dedupedIssues };
  }

  return {
    valid: true,
    blockingIssues: [],
    manifestPatch: {
      id: asset.id,
      version: asset.version,
      sourcePath: asset.provenance.sourcePath,
      sourceRevision: asset.provenance.sourceRevision,
      sha256: asset.provenance.sha256,
      reviewStatus: decision,
      reviewedBy: reviewer,
      reviewedAt: timestamp,
      reviewNote: note,
      verifiedRequirements: [...checkedRequirements],
      note: 'Apply this signed review patch to the repository ingestion manifest and verify via CI before production release.',
    },
  };
}

export function formatAssetBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Procedural';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
