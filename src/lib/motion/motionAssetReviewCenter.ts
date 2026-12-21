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
  /** Number of constituent files (model + binary + textures). */
  fileCount: number;
}

export interface MotionAssetProvenance {
  creator: string;
  organization?: string;
  sourceUrl?: string;
  sourcePath: string;
  sourceRevision?: string;
  retrievedAt?: string;
  sha256?: string;
  licenseSpdxId: string;
  licenseName: string;
  licenseUrl?: string;
  attributionRequired: boolean;
  attributionText: string;
}

export interface MotionAssetPreviewDescriptor {
  kind: 'illustration-2d' | 'three-primitive' | 'gltf-model' | 'hdri' | 'environment' | 'material';
  illustrationId?: MotionIllustrationPreset;
  primitiveId?: string;
  hdriSlug?: string;
  accentColor: string;
  secondaryColor: string;
  materialProps?: {
    color: string;
    metalness: number;
    roughness: number;
  };
}

export interface MotionReviewCenterAsset {
  canonicalKey: string;
  id: string;
  version: string;
  title: string;
  summary: string;
  category: MotionDiscoveryCategory;
  origin: MotionAssetReviewOrigin;
  assetKind: 'illustration-2d' | 'primitive-3d' | 'gltf-model' | 'hdri' | 'environment' | 'material';
  reviewStatus: MotionAssetReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  aiSelectable: boolean;
  productionEligible: boolean;
  localReviewPreviewAllowed: boolean;
  tags: readonly string[];
  genres: readonly string[];
  provenance: MotionAssetProvenance;
  metrics: MotionAssetBudgetMetrics;
  approvalRequirements: readonly string[];
  validationIssues: readonly string[];
  commercialRightsIssues: readonly string[];
  reviewHistory: readonly MotionAssetReviewHistoryEntry[];
  preview: MotionAssetPreviewDescriptor;
  gltfManifest?: MotionGltfManifestEntry;
  hdriManifest?: MotionHdriManifestEntry;
}

export interface MotionReviewCatalogResult {
  items: MotionReviewCenterAsset[];
  duplicatesMerged: number;
  conflicts: string[];
}

export interface MotionIngestedModelSnapshot {
  category: MotionDiscoveryCategory;
  summary: string;
  organization: string;
  sha256: string;
  fileSizeBytes: number;
  textureDimensions: string;
  estimatedGpuMemoryBytes: number;
  fileCount: number;
  tags: readonly string[];
  genres: readonly string[];
  approvalRequirements: readonly string[];
  manifest: Readonly<MotionGltfManifestEntry>;
}

/**
 * Canonical runtime snapshots of ingested external GLTF/GLB assets on disk.
 * All three assets remain `reviewStatus: 'pending'` until full human + runtime QA
 * completes; owner authorization records are preserved in `ownerApprovalOverride`.
 */
export const MOTION_INGESTED_MODEL_SNAPSHOTS: readonly MotionIngestedModelSnapshot[] = Object.freeze([
  Object.freeze({
    category: 'scientific-medical' as const,
    summary:
      'Anatomical NIH 3D Glomerulus Functional Tissue Unit (19.1 MB GLB). Owner-authorized for local QA review; remains pending and fail-closed in production while exceeding the 2 MiB budget.',
    organization: 'Human Reference Atlas (HRA)',
    sha256: 'e25bd36dea3db29fa0341971b4c2ed1da88f82fa7d036709b9e16604196430ae',
    fileSizeBytes: 19_120_700,
    textureDimensions: 'Embedded GLB (19.1 MB)',
    estimatedGpuMemoryBytes: 96 * 1024 * 1024,
    fileCount: 1,
    tags: ['nih3d', 'glomerulus', 'kidney', 'anatomy', 'scientific', 'glb', 'qa-gated'],
    genres: ['science', 'medicine', 'educational'],
    approvalRequirements: [
      'Review anatomy and all labelled structures against NIH 3D 3DPX-023604 source',
      'Reduce binary payload to <= 2 MiB and verify expanded triangle count <= 30,000',
      'Measure decoded GPU memory on target devices and review close-up + wide renders',
      'Verify CC BY 4.0 attribution in rendered export and record human reviewer sign-off',
    ],
    manifest: NIH3D_GLOMERULUS_MANIFEST_OWNER_APPROVED,
  }),
  Object.freeze({
    category: 'products' as const,
    summary:
      'Vintage rangefinder camera 3D prop with leather strap and detailed lens (Poly Haven CC0, 26,987 triangles, 2K PBR textures).',
    organization: 'Poly Haven',
    sha256: '4d220d18f82449efac51ad3acae7fe2b736972c0cca8103be9f6f39b776483ba',
    fileSizeBytes: 6_187_970,
    textureDimensions: '2048×2048 (9 PBR maps)',
    estimatedGpuMemoryBytes: 48 * 1024 * 1024,
    fileCount: 11,
    tags: ['polyhaven', 'camera', 'product', 'pbr', 'gltf', 'cc0'],
    genres: ['commercial', 'documentary', 'editorial'],
    approvalRequirements: [
      'Verify asset-specific CC0-1.0 license and creator record (Rajil Jose Macatangay)',
      'Inspect model hierarchy, bounds, pivot, and 26,987-triangle mesh geometry',
      'Measure decoded 2K texture and GPU memory footprint on target devices',
      'Render close-up and wide visual QA and review commercial suitability',
    ],
    manifest: Object.freeze({
      id: 'polyhaven-camera-01',
      version: '1.0.0',
      title: 'Camera 01',
      source: '/assets/motion/models/Camera_01/Camera_01.gltf',
      license: Object.freeze({
        spdxId: 'CC0-1.0',
        name: 'Creative Commons Zero v1.0 Universal',
        url: 'https://creativecommons.org/publicdomain/zero/1.0/',
        attributionRequired: false,
        sourceUrl: 'https://polyhaven.com/a/Camera_01',
        sourceRevision: '6db4d73f8b708eb87597df841c1f6e9beea70778',
        retrievedAt: '2026-12-19T15:00:10.641Z',
        author: 'Rajil Jose Macatangay',
      }),
      units: 'm' as const,
      unitScale: 1,
      pivot: Object.freeze([0, 0, 0]) as unknown as [number, number, number],
      memoryBudgetBytes: 134_217_728,
      binarySource: '/assets/motion/models/Camera_01/Camera_01.bin',
      binarySizeBytes: 845_028,
      triangleCount: 26_987,
      binarySha256: 'd3d2c78458a4823bc9821c2ba3994c95d15b044c7a1444ba089b163f74c3fcf2',
      textureCount: 9,
      maxTextureDimension: 2048,
      fallbackPrimitive: 'camera-lens' as const,
      fallbackPolicy: 'none' as const,
      reviewStatus: 'pending' as const,
      ownerApprovalOverride: Object.freeze({
        approvedBy: 'Project owner (explicit approval)',
        approvedAt: '2026-12-21T02:03:00.000Z',
        note: 'Owner-authorized for local review; independent visual and target-device performance QA remains pending.',
        outstandingChecks: ['Independent visual and target-device performance review remains pending.'],
      }),
    }),
  }),
  Object.freeze({
    category: 'industrial' as const,
    summary:
      'Vintage industrial binocular microscope with triple objective turret and cast-metal body (Poly Haven CC0, 16,598 triangles, 2K PBR textures).',
    organization: 'Poly Haven',
    sha256: '5828b5d5ed8c1f143e4816009023931873cc809d48d196671a466f8d771d94a8',
    fileSizeBytes: 6_755_930,
    textureDimensions: '2048×2048 (3 PBR maps)',
    estimatedGpuMemoryBytes: 36 * 1024 * 1024,
    fileCount: 5,
    tags: ['polyhaven', 'microscope', 'industrial', 'science', 'gltf', 'cc0'],
    genres: ['science', 'engineering', 'documentary'],
    approvalRequirements: [
      'Verify asset-specific CC0-1.0 license and creator record (Lukas Walzer)',
      'Inspect model hierarchy, bounds, pivot, and 16,598-triangle mesh geometry',
      'Measure decoded 2K texture and GPU memory footprint on target devices',
      'Render close-up and wide visual QA and review commercial suitability',
    ],
    manifest: Object.freeze({
      id: 'polyhaven-industrial-microscope',
      version: '1.0.0',
      title: 'Industrial Microscope',
      source: '/assets/motion/models/industrial_microscope/industrial_microscope.gltf',
      license: Object.freeze({
        spdxId: 'CC0-1.0',
        name: 'Creative Commons Zero v1.0 Universal',
        url: 'https://creativecommons.org/publicdomain/zero/1.0/',
        attributionRequired: false,
        sourceUrl: 'https://polyhaven.com/a/industrial_microscope',
        sourceRevision: 'dd681bbd040ed4564ded02e6f4b6521d1080d005',
        retrievedAt: '2026-12-19T15:00:11.422Z',
        author: 'Lukas Walzer',
      }),
      units: 'm' as const,
      unitScale: 1,
      pivot: Object.freeze([0, 0, 0]) as unknown as [number, number, number],
      memoryBudgetBytes: 134_217_728,
      binarySource: '/assets/motion/models/industrial_microscope/industrial_microscope.bin',
      binarySizeBytes: 602_404,
      triangleCount: 16_598,
      binarySha256: 'a99e95a04673b96f7d6eb8cd68e204a76abde77c7dad3bcaea79e55219aeea40',
      textureCount: 3,
      maxTextureDimension: 2048,
      fallbackPrimitive: 'medical-molecule' as const,
      fallbackPolicy: 'none' as const,
      reviewStatus: 'pending' as const,
      ownerApprovalOverride: Object.freeze({
        approvedBy: 'Project owner (explicit approval)',
        approvedAt: '2026-12-21T02:03:00.000Z',
        note: 'Owner-authorized for local review; independent visual and target-device performance QA remains pending.',
        outstandingChecks: ['Independent visual and target-device performance review remains pending.'],
      }),
    }),
  }),
]);

interface CanonicalEnvironmentSpec {
  id: MotionEnvironmentPreset;
  title: string;
  summary: string;
  accentColor: string;
  secondaryColor: string;
  tags: readonly string[];
  genres: readonly string[];
}

const CANONICAL_ENVIRONMENT_PRESETS: readonly CanonicalEnvironmentSpec[] = [
  { id: 'studio-cyclorama', title: 'Studio Cyclorama', summary: 'Clean architectural studio sweep for hero products and portraits.', accentColor: '#d4a359', secondaryColor: '#111827', tags: ['studio', 'commercial'], genres: ['commercial', 'editorial'] },
  { id: 'clinical-lab', title: 'Clinical Laboratory', summary: 'Precision clinical backdrop for medical and scientific visualizers.', accentColor: '#38bdf8', secondaryColor: '#0b1726', tags: ['medical', 'lab'], genres: ['science', 'medicine'] },
  { id: 'archival-desk', title: 'Archival Evidence Desk', summary: 'Tactile warm paper desk surface for documentary storytelling.', accentColor: '#c2410c', secondaryColor: '#292524', tags: ['documentary', 'archival'], genres: ['documentary', 'history'] },
  { id: 'city-skyline', title: 'City Skyline', summary: 'Multi-plane urban silhouette with atmospheric depth cues.', accentColor: '#60a5fa', secondaryColor: '#0f172a', tags: ['urban', 'city'], genres: ['editorial', 'business'] },
  { id: 'coastal-horizon', title: 'Coastal Horizon', summary: 'Open maritime sea and shoreline atmosphere for geographic corridors.', accentColor: '#0ea5e9', secondaryColor: '#0c233c', tags: ['maritime', 'coast'], genres: ['geography', 'documentary'] },
  { id: 'industrial-grid', title: 'Industrial Grid', summary: 'Technical engineering floor with crisp structural cadence.', accentColor: '#f59e0b', secondaryColor: '#1e293b', tags: ['industrial', 'engineering'], genres: ['engineering', 'technology'] },
  { id: 'mountain-valley', title: 'Mountain Valley', summary: 'Layered topographic ridge silhouette for regional explainers.', accentColor: '#10b981', secondaryColor: '#132a26', tags: ['nature', 'terrain'], genres: ['geography', 'nature'] },
  { id: 'night-storm', title: 'Night Storm', summary: 'High-contrast nocturnal atmospheric stage for investigative arcs.', accentColor: '#93c5fd', secondaryColor: '#090d16', tags: ['night', 'storm'], genres: ['documentary', 'drama'] },
  { id: 'microscopic-field', title: 'Microscopic Field', summary: 'Soft bokeh biological field for cellular and physiological layers.', accentColor: '#2dd4bf', secondaryColor: '#08202b', tags: ['microscopic', 'biology'], genres: ['science', 'medicine'] },
  { id: 'orbital-space', title: 'Orbital Space', summary: 'Deep orbital horizon for satellite telemetry and aerospace narratives.', accentColor: '#818cf8', secondaryColor: '#050814', tags: ['space', 'orbital'], genres: ['science', 'technology'] },
  { id: 'isometric-world', title: 'Isometric Miniature World', summary: 'Layered miniature diorama backdrop for villages, rivers, and infrastructure.', accentColor: '#34d399', secondaryColor: '#0f2230', tags: ['isometric', 'diorama'], genres: ['educational', 'explainer'] },
  { id: 'chamber-hall', title: 'Civic Chamber Hall', summary: 'Architectural interior suited for policy and historical explainers.', accentColor: '#eab308', secondaryColor: '#1f1c18', tags: ['civic', 'interior'], genres: ['documentary', 'civic'] },
];

function mapDescriptorToDiscoveryCategory(descriptor: MotionAssetDescriptor): MotionDiscoveryCategory {
  if (descriptor.id === 'product-headphones-over-ear' || descriptor.id === 'product-phone' || descriptor.id === 'product-box' || descriptor.id === 'camera-lens') {
    return 'products';
  }
  if (descriptor.category === 'medicine' || descriptor.category === 'science' || descriptor.id.includes('medical') || descriptor.id.includes('science')) {
    return 'scientific-medical';
  }
  if (descriptor.category === 'vehicles' || descriptor.category === 'technology' || descriptor.id.includes('industrial') || descriptor.id.includes('turbine') || descriptor.id.includes('wafer')) {
    return 'industrial';
  }
  if (descriptor.category === 'nature' || descriptor.category === 'architecture' || descriptor.category === 'geography') {
    return 'environments';
  }
  return 'products';
}

function buildInitialReviewHistory(input: {
  id: string;
  origin: MotionAssetReviewOrigin;
  reviewStatus: MotionAssetReviewStatus;
  retrievedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  creator: string;
  ownerApprovalOverride?: { approvedBy: string; approvedAt: string; note: string };
}): MotionAssetReviewHistoryEntry[] {
  const entries: MotionAssetReviewHistoryEntry[] = [];
  if (input.origin === 'ingested-external') {
    entries.push({
      id: `${input.id}-ingested`,
      reviewer: 'Asset Ingestion Pipeline',
      timestamp: input.retrievedAt ?? '2026-12-19T15:00:00.000Z',
      decision: 'ingested',
      scope: 'ingestion',
      note: `Ingested external asset authored by ${input.creator} with SHA-256 and provenance verification.`,
    });
    if (input.ownerApprovalOverride) {
      entries.push({
        id: `${input.id}-owner-override`,
        reviewer: input.ownerApprovalOverride.approvedBy,
        timestamp: input.ownerApprovalOverride.approvedAt,
        decision: input.reviewStatus === 'approved' ? 'approved' : 'local-preview',
        scope: input.reviewStatus === 'approved' ? 'production' : 'local-review-preview',
        note: input.ownerApprovalOverride.note,
      });
    } else if (input.reviewStatus === 'approved' && input.reviewedBy && input.reviewedAt) {
      entries.push({
        id: `${input.id}-approved`,
        reviewer: input.reviewedBy,
        timestamp: input.reviewedAt,
        decision: 'approved',
        scope: 'production',
        note: 'Approved for production use after manifest and visual QA verification.',
      });
    }
  } else {
    entries.push({
      id: `${input.id}-builtin`,
      reviewer: 'Motion Studio Core Registry',
      timestamp: '2026-01-01T00:00:00.000Z',
      decision: 'approved',
      scope: 'production',
      note: 'Built-in procedural asset validated by repository renderer and visual QA suites.',
    });
  }
  return entries;
}

export interface MotionReviewCatalogBuildOptions {
  localPreviewAvailable?: boolean;
  runtimeHdriManifests?: readonly MotionHdriManifestEntry[];
}

export function buildMotionAssetReviewCatalog(
  options: MotionReviewCatalogBuildOptions = {},
): MotionReviewCatalogResult {
  const localPreviewEnabled = options.localPreviewAvailable ?? isMotionLocalReviewPreviewAvailable();
  const byKey = new Map<string, MotionReviewCenterAsset>();
  let duplicatesMerged = 0;
  const conflicts: string[] = [];

  const upsert = (entry: MotionReviewCenterAsset) => {
    const existing = byKey.get(entry.canonicalKey);
    if (!existing) {
      byKey.set(entry.canonicalKey, entry);
      return;
    }
    duplicatesMerged += 1;
    if (
      existing.origin === entry.origin &&
      existing.provenance.sourcePath !== entry.provenance.sourcePath
    ) {
      conflicts.push(
        `Conflicting sourcePath for ${entry.canonicalKey}: "${existing.provenance.sourcePath}" vs "${entry.provenance.sourcePath}".`,
      );
    }
    // Prefer ingested-external authoritative manifest record over generic registry stub
    if (existing.origin !== 'ingested-external' && entry.origin === 'ingested-external') {
      byKey.set(entry.canonicalKey, entry);
    }
  };

  // 1. Authoritative Ingested External 3D Models (`MOTION_INGESTED_MODEL_SNAPSHOTS`)
  for (const snapshot of MOTION_INGESTED_MODEL_SNAPSHOTS) {
    const manifest = snapshot.manifest;
    const key = `${manifest.id}@${manifest.version}`;
    const validationIssues = [
      ...new Set([
        ...validateMotionGltfManifestEntry(manifest),
        ...validateMotionAssetLicenseProvenance({ id: manifest.id, license: manifest.license }),
      ]),
    ];
    const commercialRightsIssues = validateMotionAssetCommercialRights(manifest);
    const isProductionApproved =
      manifest.reviewStatus === 'approved' &&
      validationIssues.length === 0 &&
      commercialRightsIssues.length === 0;

    upsert({
      canonicalKey: key,
      id: manifest.id,
      version: manifest.version,
      title: manifest.title,
      summary: snapshot.summary,
      category: snapshot.category,
      origin: 'ingested-external',
      assetKind: 'gltf-model',
      reviewStatus: manifest.reviewStatus,
      reviewedBy: manifest.reviewedBy,
      reviewedAt: manifest.reviewedAt,
      aiSelectable: false,
      productionEligible: isProductionApproved,
      localReviewPreviewAllowed:
        localPreviewEnabled && manifest.reviewStatus === 'pending' && validationIssues.length === 0,
      tags: snapshot.tags,
      genres: snapshot.genres,
      provenance: {
        creator: manifest.license.author ?? 'Unknown Creator',
        organization: snapshot.organization,
        sourceUrl: manifest.license.sourceUrl,
        sourcePath: manifest.source,
        sourceRevision: manifest.license.sourceRevision,
        retrievedAt: manifest.license.retrievedAt,
        sha256: snapshot.sha256,
        licenseSpdxId: manifest.license.spdxId ?? 'UNSPECIFIED',
        licenseName: manifest.license.name,
        licenseUrl: manifest.license.url,
        attributionRequired: manifest.license.attributionRequired,
        attributionText: manifest.license.attributionText ?? `${manifest.license.author ?? snapshot.organization} — ${manifest.title} (${manifest.license.spdxId ?? manifest.license.name})`,
      },
      metrics: {
        fileSizeBytes: snapshot.fileSizeBytes,
        textureDimensions: snapshot.textureDimensions,
        estimatedGpuMemoryBytes: snapshot.estimatedGpuMemoryBytes,
        memoryBudgetBytes: manifest.memoryBudgetBytes,
        fileCount: snapshot.fileCount,
      },
      approvalRequirements: snapshot.approvalRequirements,
      validationIssues,
      commercialRightsIssues,
      reviewHistory: buildInitialReviewHistory({
        id: manifest.id,
        origin: 'ingested-external',
        reviewStatus: manifest.reviewStatus,
        retrievedAt: manifest.license.retrievedAt,
        reviewedBy: manifest.reviewedBy,
        reviewedAt: manifest.reviewedAt,
        creator: manifest.license.author ?? snapshot.organization,
        ownerApprovalOverride: manifest.ownerApprovalOverride,
      }),
      preview: {
        kind: 'gltf-model',
        primitiveId: manifest.fallbackPrimitive,
        accentColor: snapshot.category === 'scientific-medical' ? '#38bdf8' : '#f59e0b',
        secondaryColor: '#0f172a',
      },
      gltfManifest: manifest,
    });
  }

  // 2. Canonical 2D & 3D Procedural Asset Registries (`assetRegistry.ts`)
  for (const descriptor of [...MOTION_2D_ASSET_REGISTRY, ...MOTION_3D_ASSET_REGISTRY]) {
    const isExternalGltf = descriptor.renderStrategy === 'three-gltf';
    const category = mapDescriptorToDiscoveryCategory(descriptor);
    const key = `${descriptor.id}@${descriptor.version}`;
    if (byKey.has(key)) {
      duplicatesMerged += 1;
      continue;
    }

    upsert({
      canonicalKey: key,
      id: descriptor.id,
      version: descriptor.version,
      title: descriptor.name,
      summary:
        descriptor.domain === '2d'
          ? `Procedural 2D illustration (${descriptor.category}) rendered natively in Canvas across portrait and landscape frames.`
          : isExternalGltf
            ? 'External GLTF 3D asset requiring manifest verification and human review before production use.'
            : `Built-in Three.js procedural 3D asset (${descriptor.category}) with studio PBR lighting support.`,
      category,
      origin: isExternalGltf ? 'ingested-external' : 'built-in-procedural',
      assetKind: descriptor.domain === '2d' ? 'illustration-2d' : isExternalGltf ? 'gltf-model' : 'primitive-3d',
      reviewStatus: isExternalGltf ? 'pending' : 'approved',
      reviewedBy: isExternalGltf ? undefined : 'Motion Studio Core Registry',
      reviewedAt: isExternalGltf ? undefined : '2026-01-01T00:00:00.000Z',
      aiSelectable: descriptor.aiSelectable,
      productionEligible: !isExternalGltf,
      localReviewPreviewAllowed: false,
      tags: descriptor.tags,
      genres: descriptor.genres,
      provenance: {
        creator: 'Motion Studio Core Team',
        organization: 'Motion Studio',
        sourcePath: `${descriptor.domain}://${descriptor.id}`,
        sourceRevision: `registry-v${descriptor.version}`,
        licenseSpdxId: 'Proprietary-Built-In',
        licenseName: 'First-Party Procedural Motion Studio Asset',
        attributionRequired: false,
        attributionText: `Built-in procedural asset (${descriptor.id}); no external attribution required.`,
      },
      metrics: {
        fileSizeBytes: 0,
        textureDimensions: descriptor.domain === '2d' ? 'Vector-procedural' : 'Procedural PBR',
        estimatedGpuMemoryBytes: descriptor.domain === '2d' ? 256 * 1024 : 2 * 1024 * 1024,
        fileCount: 0,
      },
      approvalRequirements: isExternalGltf
        ? ['Requires verified ingestion manifest and human review before production use']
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
