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
import { NIH3D_GLOMERULUS_MANIFEST_PENDING } from './motionRealismDemoStories';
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
  /** Number of constituent files (model + bin + textures). */
  fileCount: number;
}

export interface MotionAssetProvenanceInfo {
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

export interface MotionAssetPreviewSpec {
  kind: 'illustration-2d' | 'gltf-model' | 'three-primitive' | 'hdri' | 'environment' | 'material';
  illustrationId?: MotionIllustrationPreset;
  primitiveId?: string;
  accentColor: string;
  secondaryColor: string;
  materialProps?: {
    color: string;
    metalness: number;
    roughness: number;
    clearcoat?: number;
  };
  hdriSlug?: string;
}

export interface MotionReviewCenterAsset {
  /** Canonical deduplication key: `${id}@${version}`. */
  canonicalKey: string;
  id: string;
  version: string;
  title: string;
  summary: string;
  category: MotionDiscoveryCategory;
  origin: MotionAssetReviewOrigin;
  assetKind: 'gltf-model' | 'hdri' | '3d-procedural' | '2d-procedural' | 'environment' | 'material';
  reviewStatus: MotionAssetReviewStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  aiSelectable: boolean;
  productionEligible: boolean;
  localReviewPreviewAllowed: boolean;
  tags: readonly string[];
  genres: readonly string[];
  provenance: MotionAssetProvenanceInfo;
  metrics: MotionAssetBudgetMetrics;
  approvalRequirements: readonly string[];
  validationIssues: readonly string[];
  commercialRightsIssues: readonly string[];
  reviewHistory: readonly MotionAssetReviewHistoryEntry[];
  preview: MotionAssetPreviewSpec;
  /** Underlying GLTF manifest when applicable (read-only snapshot; never mutated in place). */
  gltfManifest?: MotionGltfManifestEntry;
  /** Underlying HDRI manifest when applicable (read-only snapshot; never mutated in place). */
  hdriManifest?: MotionHdriManifestEntry;
}

export interface MotionAssetCatalogConflict {
  canonicalKey: string;
  reason: string;
}

export interface MotionAssetReviewCatalogResult {
  items: readonly MotionReviewCenterAsset[];
  duplicatesMerged: number;
  conflicts: readonly MotionAssetCatalogConflict[];
}

export interface MotionIngestedModelManifestSnapshot {
  manifest: MotionGltfManifestEntry;
  category: MotionDiscoveryCategory;
  organization?: string;
  totalBytes: number;
  fileCount: number;
  textureDimensions: string;
  estimatedGpuMemoryBytes: number;
  sha256?: string;
  summary: string;
  tags: readonly string[];
  genres: readonly string[];
  approvalRequirements: readonly string[];
  accentColor: string;
  secondaryColor: string;
}

/**
 * Canonical snapshots of the repository's on-disk ingested 3D model manifests
 * (`public/assets/motion/models/*\/ingestion-manifest.json`).
 * All ingested external assets remain strictly `reviewStatus: 'pending'` until human sign-off.
 */
export const MOTION_INGESTED_MODEL_SNAPSHOTS: readonly MotionIngestedModelManifestSnapshot[] = [
  {
    manifest: NIH3D_GLOMERULUS_MANIFEST_PENDING,
    category: 'scientific-medical',
    organization: 'Human Reference Atlas (HRA)',
    totalBytes: 19_120_700,
    fileCount: 1,
    textureDimensions: 'Vertex / PBR Embedded GLB',
    estimatedGpuMemoryBytes: 68 * 1024 * 1024,
    sha256: 'e25bd36dea3db29fa0341971b4c2ed1da88f82fa7d036709b9e16604196430ae',
    summary: 'NIH 3D Functional Tissue Unit (3DPX-023604 v2) gross glomerular capillary tuft, afferent/efferent arterioles, and Bowman capsule reference geometry.',
    tags: ['kidney', 'glomerulus', 'anatomy', 'nih-3d', 'scientific-model', 'medical'],
    genres: ['medical', 'science', 'education', 'documentary'],
    approvalRequirements: [
      'Review anatomy and all labelled structures against NIH 3D 3DPX-023604 source',
      'Measure decoded GPU memory on target devices',
      'Review close-up and wide renders in 16:9 and 9:16',
      'Verify CC BY 4.0 attribution in rendered export',
      'Record human reviewer identity and UTC date before production approval',
    ],
    accentColor: '#e11d48',
    secondaryColor: '#0284c7',
  },
  {
    manifest: {
      id: 'polyhaven-camera-01',
      version: '1.0.0',
      title: 'Camera 01 (SLR Product Model)',
      source: '/assets/motion/models/Camera_01/Camera_01.gltf',
      license: {
        spdxId: 'CC0-1.0',
        name: 'Creative Commons Zero v1.0 Universal',
        url: 'https://creativecommons.org/publicdomain/zero/1.0/',
        attributionRequired: false,
        attributionText: 'Rajil Jose Macatangay / Poly Haven — Camera 01 (CC0 1.0; attribution appreciated, not required). https://polyhaven.com/a/Camera_01',
        sourceUrl: 'https://polyhaven.com/a/Camera_01',
        sourceRevision: '6db4d73f8b708eb87597df841c1f6e9beea70778',
        retrievedAt: '2026-12-18T16:53:16.484Z',
        author: 'Rajil Jose Macatangay',
      },
      units: 'm',
      unitScale: 1,
      pivot: [0, 0, 0],
      memoryBudgetBytes: 134_217_728,
      binarySource: '/assets/motion/models/Camera_01/Camera_01.bin',
      binarySizeBytes: 845028,
      triangleCount: 26987,
      binarySha256: 'd3d2c78458a4823bc9821c2ba3994c95d15b044c7a1444ba089b163f74c3fcf2',
      textureCount: 9,
      maxTextureDimension: 2048,
      fallbackPrimitive: 'camera-lens',
      reviewStatus: 'pending',
    },
    category: 'products',
    organization: 'Poly Haven',
    totalBytes: 6_197_144,
    fileCount: 11,
    textureDimensions: '2048×2048 (9 PBR JPG maps)',
    estimatedGpuMemoryBytes: 56 * 1024 * 1024,
    sha256: '4d220d18f82449efac51ad3acae7fe2b736972c0cca8103be9f6f39b776483ba',
    summary: 'Photorealistic 35mm camera product model with 2K diffuse, OpenGL normal, and ARM (AO/roughness/metalness) maps across body, lens, and strap.',
    tags: ['camera', 'optics', 'product', 'polyhaven', 'gltf', '2k-pbr'],
    genres: ['commercial', 'technology', 'tutorial', 'documentary'],
    approvalRequirements: [
      'Verify asset-specific CC0-1.0 license and creator record',
      'Inspect model hierarchy, bounds, pivot, and triangle count',
      'Measure decoded 2K texture and GPU memory footprint',
      'Render close-up and wide visual QA frames',
      'Review commercial suitability and surface fidelity',
    ],
    accentColor: '#f59e0b',
    secondaryColor: '#334155',
  },
  {
    manifest: {
      id: 'polyhaven-industrial-microscope',
      version: '1.0.0',
      title: 'Industrial Microscope',
      source: '/assets/motion/models/industrial_microscope/industrial_microscope.gltf',
      license: {
        spdxId: 'CC0-1.0',
        name: 'Creative Commons Zero v1.0 Universal',
        url: 'https://creativecommons.org/publicdomain/zero/1.0/',
        attributionRequired: false,
        attributionText: 'Lukas Walzer / Poly Haven — Industrial Microscope (CC0 1.0; attribution appreciated, not required). https://polyhaven.com/a/industrial_microscope',
        sourceUrl: 'https://polyhaven.com/a/industrial_microscope',
        sourceRevision: 'dd681bbd040ed4564ded02e6f4b6521d1080d005',
        retrievedAt: '2026-12-18T16:53:17.326Z',
        author: 'Lukas Walzer',
      },
      units: 'm',
      unitScale: 1,
      pivot: [0, 0, 0],
      memoryBudgetBytes: 134_217_728,
      binarySource: '/assets/motion/models/industrial_microscope/industrial_microscope.bin',
      binarySizeBytes: 602404,
      triangleCount: 16598,
      binarySha256: 'a99e95a04673b96f7d6eb8cd68e204a76abde77c7dad3bcaea79e55219aeea40',
      textureCount: 3,
      maxTextureDimension: 2048,
      fallbackPrimitive: 'medical-molecule',
      reviewStatus: 'pending',
    },
    category: 'scientific-medical',
    organization: 'Poly Haven',
    totalBytes: 6_755_930,
    fileCount: 5,
    textureDimensions: '2048×2048 (3 PBR JPG maps)',
    estimatedGpuMemoryBytes: 38 * 1024 * 1024,
    sha256: '5828b5d5ed8c1f143e4816009023931873cc809d48d196671a466f8d771d94a8',
    summary: 'Laboratory and industrial optical inspection microscope with 2K PBR metal/enamel maps for science, medical, and manufacturing explainers.',
    tags: ['microscope', 'laboratory', 'scientific', 'industrial', 'polyhaven', 'gltf'],
    genres: ['science', 'medical', 'engineering', 'education'],
    approvalRequirements: [
      'Verify asset-specific CC0-1.0 license and creator record',
      'Inspect model hierarchy, bounds, pivot, and triangle count',
      'Measure decoded 2K texture and GPU memory footprint',
      'Render close-up and wide visual QA frames',
      'Review commercial suitability',
    ],
    accentColor: '#10b981',
    secondaryColor: '#0f172a',
  },
];

interface EnvironmentPresetMetadata {
  id: MotionEnvironmentPreset;
  title: string;
  summary: string;
  accentColor: string;
  secondaryColor: string;
  genres: readonly string[];
  tags: readonly string[];
}

const CANONICAL_ENVIRONMENT_PRESETS: readonly EnvironmentPresetMetadata[] = [
  { id: 'studio-cyclorama', title: 'Studio Cyclorama', summary: 'Clean seamless cyclorama sweep for product launches and object-led explainers.', accentColor: '#e2e8f0', secondaryColor: '#1e293b', genres: ['commercial', 'technology', 'tutorial'], tags: ['studio', 'cyclorama', 'product'] },
  { id: 'clinical-lab', title: 'Clinical Lab', summary: 'Controlled medical and laboratory backdrop calibrated for scientific readability.', accentColor: '#0ea5e9', secondaryColor: '#0f172a', genres: ['medical', 'science', 'education'], tags: ['clinical', 'medical', 'laboratory'] },
  { id: 'microscopic-field', title: 'Microscopic Field', summary: 'Deep optical darkfield/brightfield staging for cellular and molecular narration.', accentColor: '#06b6d4', secondaryColor: '#082f49', genres: ['medical', 'science', 'education'], tags: ['microscopy', 'biology', 'cellular'] },
  { id: 'industrial-grid', title: 'Industrial Grid', summary: 'Technical engineering grid and foundry atmosphere for infrastructure and hardware stories.', accentColor: '#f59e0b', secondaryColor: '#111827', genres: ['engineering', 'technology', 'documentary'], tags: ['industrial', 'grid', 'engineering'] },
  { id: 'city-skyline', title: 'City Skyline', summary: 'Urban architectural depth layers for civic, finance, and mobility narratives.', accentColor: '#3b82f6', secondaryColor: '#0f172a', genres: ['documentary', 'business', 'news'], tags: ['city', 'urban', 'architecture'] },
  { id: 'coastal-horizon', title: 'Coastal Horizon', summary: 'Maritime horizon plane for shipping, climate, and environmental documentaries.', accentColor: '#0284c7', secondaryColor: '#0c4a6e', genres: ['documentary', 'nature', 'travel'], tags: ['ocean', 'maritime', 'coastal'] },
  { id: 'mountain-valley', title: 'Mountain Valley', summary: 'Multi-plane atmospheric ridge environment for wildlife and terrain explainers.', accentColor: '#10b981', secondaryColor: '#064e3b', genres: ['nature', 'wildlife', 'geography'], tags: ['terrain', 'mountain', 'nature'] },
  { id: 'night-storm', title: 'Night Storm', summary: 'High-contrast atmospheric tension backdrop for investigative and weather stories.', accentColor: '#6366f1', secondaryColor: '#090d16', genres: ['documentary', 'news', 'mystery'], tags: ['storm', 'night', 'atmosphere'] },
  { id: 'archival-desk', title: 'Archival Desk', summary: 'Warm documentary desk surface for dossiers, paper cutouts, and historical evidence.', accentColor: '#d97706', secondaryColor: '#292524', genres: ['history', 'documentary', 'editorial'], tags: ['archive', 'desk', 'paper'] },
  { id: 'chamber-hall', title: 'Chamber Hall', summary: 'Structured civic chamber backdrop for policy, legal, and institutional explainers.', accentColor: '#94a3b8', secondaryColor: '#1e293b', genres: ['civic', 'news', 'history'], tags: ['civic', 'legal', 'architecture'] },
  { id: 'historical-town', title: 'Historical Town', summary: 'Layered historical streetscape silhouette for period documentaries.', accentColor: '#b45309', secondaryColor: '#1c1917', genres: ['history', 'documentary', 'education'], tags: ['historical', 'heritage', 'town'] },
  { id: 'orbital-space', title: 'Orbital Space', summary: 'Deep-space orbital horizon for aerospace, satellite, and astronomy visualizations.', accentColor: '#38bdf8', secondaryColor: '#020617', genres: ['science', 'technology', 'documentary'], tags: ['space', 'orbit', 'satellite'] },
  { id: 'home-interior', title: 'Home Interior', summary: 'Warm lived-in domestic room with windows, seating, tables and practical props for everyday-life stories.', accentColor: '#d6a77a', secondaryColor: '#3f342c', genres: ['lifestyle', 'education', 'documentary'], tags: ['home', 'living-room', 'domestic'] },
  { id: 'office-interior', title: 'Office Interior', summary: 'Contemporary workplace with desk stations, monitors and glass daylight for business and technology explainers.', accentColor: '#60a5fa', secondaryColor: '#1e293b', genres: ['business', 'technology', 'documentary'], tags: ['office', 'workplace', 'business'] },
  { id: 'classroom', title: 'Classroom', summary: 'Readable learning environment with board, desks and projector cues for education stories.', accentColor: '#22c55e', secondaryColor: '#14532d', genres: ['education', 'science', 'documentary'], tags: ['classroom', 'school', 'learning'] },
  { id: 'hospital-room', title: 'Hospital Room', summary: 'Calm clinical patient-room setting with bed, privacy curtain and bedside monitor for healthcare narratives.', accentColor: '#38bdf8', secondaryColor: '#0f172a', genres: ['medical', 'healthcare', 'documentary'], tags: ['hospital', 'patient', 'clinical'] },
  { id: 'factory-floor', title: 'Factory Floor', summary: 'Industrial production floor with machinery silhouettes, overhead beams and service lines.', accentColor: '#f59e0b', secondaryColor: '#292524', genres: ['engineering', 'business', 'documentary'], tags: ['factory', 'manufacturing', 'industrial'] },
  { id: 'rural-landscape', title: 'Rural Landscape', summary: 'Open agricultural terrain with rolling fields, tree lines and distant hills for rural and ecology stories.', accentColor: '#84cc16', secondaryColor: '#365314', genres: ['nature', 'agriculture', 'documentary'], tags: ['rural', 'farm', 'fields'] },
  { id: 'underwater-depth', title: 'Underwater Depth', summary: 'Layered underwater light, drifting particles and coral silhouettes for ocean and marine-science narratives.', accentColor: '#22d3ee', secondaryColor: '#082f49', genres: ['nature', 'science', 'documentary'], tags: ['underwater', 'ocean', 'marine'] },
  { id: 'abstract-field', title: 'Abstract Field', summary: 'Restrained geometric space for conceptual, mathematical and non-literal visual explanations.', accentColor: '#a78bfa', secondaryColor: '#1e1b4b', genres: ['education', 'technology', 'abstract'], tags: ['abstract', 'geometry', 'concept'] },
];

function mapDescriptorToDiscoveryCategory(descriptor: MotionAssetDescriptor): MotionDiscoveryCategory | null {
  if (descriptor.category === 'products') return 'products';
  if (descriptor.category === 'medicine' || descriptor.category === 'science') return 'scientific-medical';
  if (
    descriptor.id === 'industrial-turbine' ||
    descriptor.id === 'silicon-wafer' ||
    descriptor.id === 'architecture-factory' ||
    descriptor.id === 'technology-server' ||
    descriptor.id === 'architectural-monument' ||
    descriptor.id === 'data-towers'
  ) {
    return 'industrial';
  }
  return null;
}

function estimateProceduralGpuBytes(descriptor: MotionAssetDescriptor): number {
  if (descriptor.domain === '2d') return 192 * 1024;
  if (descriptor.id === 'product-headphones-over-ear') return 6 * 1024 * 1024;
  if (descriptor.id === 'terrain-map' || descriptor.id === 'globe') return 4 * 1024 * 1024;
  return 2 * 1024 * 1024;
}

function buildInitialReviewHistory(params: {
  id: string;
  origin: MotionAssetReviewOrigin;
  reviewStatus: MotionAssetReviewStatus;
  retrievedAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  creator: string;
}): MotionAssetReviewHistoryEntry[] {
  const entries: MotionAssetReviewHistoryEntry[] = [];
  if (params.origin === 'ingested-external') {
    entries.push({
      id: `${params.id}:ingested`,
      reviewer: 'Motion Studio Ingestion Pipeline',
      timestamp: params.retrievedAt ?? '2026-12-18T16:53:00.000Z',
      decision: 'ingested',
      scope: 'ingestion',
      note: `Ingested from verified upstream source (${params.creator}); quarantined as pending human review.`,
    });
  } else {
    entries.push({
      id: `${params.id}:builtin`,
      reviewer: 'Motion Studio Engineering',
      timestamp: '2026-01-01T00:00:00.000Z',
      decision: 'approved',
      scope: 'production',
      note: 'Built-in procedural studio asset maintained in-repo with deterministic renderer coverage.',
    });
  }
  if (params.reviewedBy && params.reviewedAt && (params.reviewStatus === 'approved' || params.reviewStatus === 'rejected')) {
    entries.push({
      id: `${params.id}:review`,
      reviewer: params.reviewedBy,
      timestamp: params.reviewedAt,
      decision: params.reviewStatus,
      scope: 'production',
      note: `Manifest review decision recorded (${params.reviewStatus}).`,
    });
  }
  return entries;
}

export interface MotionAssetReviewCatalogOptions {
  /** Optional runtime-fetched GLTF manifests merged with canonical snapshots (deduplicated by id@version). */
  runtimeGltfManifests?: readonly MotionGltfManifestEntry[];
  /** Optional runtime-fetched HDRI manifests merged with canonical manifest (deduplicated by id@version). */
  runtimeHdriManifests?: readonly MotionHdriManifestEntry[];
}

/**
 * Builds the unified, deduplicated Motion Studio Asset Review & Discovery Center catalog
 * directly from existing canonical registries (`assetRegistry.ts`, `motionHdriManifest.ts`,
 * `motionThreeRenderer.ts`, `motionRealismDemoStories.ts`, and on-disk ingestion manifests).
 * Never creates a duplicate parallel registry or mutates underlying manifests.
 */
export function buildMotionAssetReviewCatalog(
  options: MotionAssetReviewCatalogOptions = {},
): MotionAssetReviewCatalogResult {
  const byKey = new Map<string, MotionReviewCenterAsset>();
  const conflicts: MotionAssetCatalogConflict[] = [];
  let duplicatesMerged = 0;

  const upsert = (item: MotionReviewCenterAsset) => {
    const existing = byKey.get(item.canonicalKey);
    if (!existing) {
      byKey.set(item.canonicalKey, item);
      return;
    }
    const existingIsRegistryShell = existing.provenance.sourcePath.startsWith('registry://');
    const incomingIsRegistryShell = item.provenance.sourcePath.startsWith('registry://');
    if (
      !existingIsRegistryShell &&
      !incomingIsRegistryShell &&
      existing.provenance.sourcePath !== item.provenance.sourcePath &&
      existing.origin === 'ingested-external' &&
      item.origin === 'ingested-external'
    ) {
      conflicts.push({
        canonicalKey: item.canonicalKey,
        reason: `Conflicting source paths for ${item.canonicalKey}: "${existing.provenance.sourcePath}" vs "${item.provenance.sourcePath}".`,
      });
      return;
    }
    // Prefer richer ingested external metadata over bare descriptor shell when merging the same canonical asset
    duplicatesMerged += 1;
    if (existingIsRegistryShell && !incomingIsRegistryShell) {
      byKey.set(item.canonicalKey, {
        ...item,
        tags: [...new Set([...existing.tags, ...item.tags])],
        genres: [...new Set([...existing.genres, ...item.genres])],
      });
    } else {
      byKey.set(item.canonicalKey, {
        ...existing,
        tags: [...new Set([...existing.tags, ...item.tags])],
        genres: [...new Set([...existing.genres, ...item.genres])],
      });
    }
  };

  const localPreviewEnabled = isMotionLocalReviewPreviewAvailable();

  // 1. Ingested external 3D models (canonical snapshots + optional runtime manifest updates)
  const runtimeGltfByKey = new Map(
    (options.runtimeGltfManifests ?? []).map(entry => [`${entry.id}@${entry.version}`, entry]),
  );

  for (const snap of MOTION_INGESTED_MODEL_SNAPSHOTS) {
    const key = `${snap.manifest.id}@${snap.manifest.version}`;
    const manifest = runtimeGltfByKey.get(key) ?? snap.manifest;
    runtimeGltfByKey.delete(key);

    const validationIssues = validateMotionGltfManifestEntry(manifest);
    const provenanceIssues = validateMotionAssetLicenseProvenance(manifest);
    const commercialRightsIssues = validateMotionAssetCommercialRights(manifest);
    const allValidation = [...new Set([...validationIssues, ...provenanceIssues])];

    upsert({
      canonicalKey: key,
      id: manifest.id,
      version: manifest.version,
      title: manifest.title,
      summary: snap.summary,
      category: snap.category,
      origin: 'ingested-external',
      assetKind: 'gltf-model',
      reviewStatus: manifest.reviewStatus,
      reviewedBy: manifest.reviewedBy,
      reviewedAt: manifest.reviewedAt,
      aiSelectable: false,
      productionEligible: manifest.reviewStatus === 'approved' && allValidation.length === 0 && commercialRightsIssues.length === 0,
      localReviewPreviewAllowed: localPreviewEnabled && manifest.reviewStatus === 'pending' && allValidation.length === 0,
      tags: snap.tags,
      genres: snap.genres,
      provenance: {
        creator: manifest.license.author ?? 'Unknown',
        organization: snap.organization,
        sourceUrl: manifest.license.sourceUrl,
        sourcePath: manifest.source,
        sourceRevision: manifest.license.sourceRevision,
        retrievedAt: manifest.license.retrievedAt,
        sha256: snap.sha256,
        licenseSpdxId: manifest.license.spdxId ?? 'UNSPECIFIED',
        licenseName: manifest.license.name,
        licenseUrl: manifest.license.url,
        attributionRequired: manifest.license.attributionRequired,
        attributionText: manifest.license.attributionText ?? `${manifest.license.author ?? 'Creator'} — ${manifest.title} (${manifest.license.name})`,
      },
      metrics: {
        fileSizeBytes: snap.totalBytes,
        textureDimensions: snap.textureDimensions,
        estimatedGpuMemoryBytes: snap.estimatedGpuMemoryBytes,
        memoryBudgetBytes: manifest.memoryBudgetBytes,
        fileCount: snap.fileCount,
      },
      approvalRequirements: snap.approvalRequirements,
      validationIssues: allValidation,
      commercialRightsIssues,
      reviewHistory: buildInitialReviewHistory({
        id: manifest.id,
        origin: 'ingested-external',
        reviewStatus: manifest.reviewStatus,
        retrievedAt: manifest.license.retrievedAt,
        reviewedBy: manifest.reviewedBy,
        reviewedAt: manifest.reviewedAt,
        creator: manifest.license.author ?? 'Upstream creator',
      }),
      preview: {
        kind: 'gltf-model',
        primitiveId: manifest.fallbackPrimitive,
        accentColor: snap.accentColor,
        secondaryColor: snap.secondaryColor,
      },
      gltfManifest: manifest,
    });
  }

  // Merge any additional runtime-supplied GLTF manifests
  for (const manifest of runtimeGltfByKey.values()) {
    const key = `${manifest.id}@${manifest.version}`;
    const validationIssues = [...new Set([...validateMotionGltfManifestEntry(manifest), ...validateMotionAssetLicenseProvenance(manifest)])];
    const commercialRightsIssues = validateMotionAssetCommercialRights(manifest);
    upsert({
      canonicalKey: key,
      id: manifest.id,
      version: manifest.version,
      title: manifest.title,
      summary: 'Imported GLTF/GLB asset pending or reviewed via manifest.',
      category: 'products',
      origin: 'ingested-external',
      assetKind: 'gltf-model',
      reviewStatus: manifest.reviewStatus,
      reviewedBy: manifest.reviewedBy,
      reviewedAt: manifest.reviewedAt,
      aiSelectable: false,
      productionEligible: manifest.reviewStatus === 'approved' && validationIssues.length === 0 && commercialRightsIssues.length === 0,
      localReviewPreviewAllowed: localPreviewEnabled && manifest.reviewStatus === 'pending' && validationIssues.length === 0,
      tags: ['gltf', '3d-model'],
      genres: ['commercial', 'documentary'],
      provenance: {
        creator: manifest.license.author ?? 'Unknown',
        sourceUrl: manifest.license.sourceUrl,
        sourcePath: manifest.source,
        sourceRevision: manifest.license.sourceRevision,
        retrievedAt: manifest.license.retrievedAt,
        licenseSpdxId: manifest.license.spdxId ?? 'UNSPECIFIED',
        licenseName: manifest.license.name,
        licenseUrl: manifest.license.url,
        attributionRequired: manifest.license.attributionRequired,
        attributionText: manifest.license.attributionText ?? manifest.title,
      },
      metrics: {
        fileSizeBytes: 0,
        textureDimensions: 'Inspect GLTF',
        estimatedGpuMemoryBytes: Math.min(manifest.memoryBudgetBytes, 32 * 1024 * 1024),
        memoryBudgetBytes: manifest.memoryBudgetBytes,
        fileCount: 1,
      },
      approvalRequirements: [
        'Verify license SPDX and creator metadata',
        'Inspect normalized bounds and GPU memory budget',
        'Record human reviewer identity and UTC timestamp',
      ],
      validationIssues,
      commercialRightsIssues,
      reviewHistory: buildInitialReviewHistory({
        id: manifest.id,
        origin: 'ingested-external',
        reviewStatus: manifest.reviewStatus,
        retrievedAt: manifest.license.retrievedAt,
        reviewedBy: manifest.reviewedBy,
        reviewedAt: manifest.reviewedAt,
        creator: manifest.license.author ?? 'Unknown',
      }),
      preview: {
        kind: 'gltf-model',
        primitiveId: manifest.fallbackPrimitive,
        accentColor: '#38bdf8',
        secondaryColor: '#0f172a',
      },
      gltfManifest: manifest,
    });
  }

  // 2. Existing canonical 3D & 2D Asset Registry (`assetRegistry.ts`) — deduplicated with ingested GLTF entries!
  for (const descriptor of [...MOTION_3D_ASSET_REGISTRY, ...MOTION_2D_ASSET_REGISTRY]) {
    const category = mapDescriptorToDiscoveryCategory(descriptor);
    if (!category) continue;
    const key = `${descriptor.id}@${descriptor.version}`;
    const isExternalGltf = descriptor.renderStrategy === 'three-gltf';
    upsert({
      canonicalKey: key,
      id: descriptor.id,
      version: descriptor.version,
      title: descriptor.name,
      summary:
        descriptor.domain === '3d'
          ? `Registered ${descriptor.renderStrategy} 3D asset (${descriptor.rendererCapabilities.browserThree} WebGL · ${descriptor.rendererCapabilities.browserWebglFallback} fallback).`
          : `Registered 2D procedural Canvas illustration preset in Motion Studio's canonical registry.`,
      category,
      origin: isExternalGltf ? 'ingested-external' : 'built-in-procedural',
      assetKind: descriptor.domain === '3d' ? (isExternalGltf ? 'gltf-model' : '3d-procedural') : '2d-procedural',
      reviewStatus: isExternalGltf ? 'pending' : 'approved',
      reviewedBy: isExternalGltf ? undefined : 'Motion Studio Core Registry',
      reviewedAt: isExternalGltf ? undefined : '2026-01-01T00:00:00.000Z',
      aiSelectable: descriptor.aiSelectable,
      productionEligible: !isExternalGltf && descriptor.status === 'available',
      localReviewPreviewAllowed: isExternalGltf ? localPreviewEnabled : false,
      tags: descriptor.tags,
      genres: descriptor.genres,
      provenance: {
        creator: 'Motion Studio Core Team',
        organization: 'Motion Studio',
        sourcePath: `registry://${descriptor.domain}/${descriptor.id}`,
        sourceRevision: `registry-v${descriptor.version}`,
        licenseSpdxId: 'Proprietary-Built-In',
        licenseName: 'First-Party Procedural Studio Asset',
        attributionRequired: false,
        attributionText: `Built-in procedural asset (${descriptor.id}@${descriptor.version}); no third-party attribution required.`,
      },
      metrics: {
        fileSizeBytes: 0,
        textureDimensions: descriptor.domain === '3d' ? 'Procedural PBR' : 'Vector Canvas',
        estimatedGpuMemoryBytes: estimateProceduralGpuBytes(descriptor),
        fileCount: 0,
      },
      approvalRequirements: isExternalGltf
        ? ['Requires verified external manifest and human review before production use']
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
