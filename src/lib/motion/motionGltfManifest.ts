import type { MotionThreePrimitive } from './motionTypes';

export type MotionGltfUnit = 'm' | 'cm' | 'mm';

export interface MotionGltfManifestEntry {
  id: string;
  version: string;
  title: string;
  source: string;
  license: {
    name: string;
    url?: string;
    attributionRequired: boolean;
    attributionText?: string;
    /** SPDX identifier for the exact model payload, not merely its source repository. */
    spdxId?: string;
    /** Original model page or immutable upstream source record. */
    sourceUrl?: string;
    /** Immutable upstream commit, tag, or content hash used for this exact binary. */
    sourceRevision?: string;
    /** ISO-8601 retrieval timestamp for the approved binary. */
    retrievedAt?: string;
    /** Creator or rights holder required by the model's own license record. */
    author?: string;
  };
  units: MotionGltfUnit;
  unitScale: number;
  pivot: [number, number, number];
  expectedBounds?: {
    min: [number, number, number];
    max: [number, number, number];
  };
  memoryBudgetBytes: number;
  /** Same-origin/HTTPS URL of the exact compressed .bin or .glb payload. */
  binarySource?: string;
  /** Exact compressed GLTF/GLB binary payload size; approved assets must stay <= 2 MiB. */
  binarySizeBytes?: number;
  /** Triangle count after node/instance expansion; approved assets must stay <= 30,000. */
  triangleCount?: number;
  /** SHA-256 of the exact primary GLTF/GLB payload. */
  binarySha256?: string;
  /** Number of unique source textures referenced by the model. */
  textureCount?: number;
  /** Largest decoded texture edge in pixels. */
  maxTextureDimension?: number;
  fallbackPrimitive: MotionThreePrimitive;
  /** Use no visual stand-in when a primitive would misrepresent the imported asset. */
  fallbackPolicy?: 'declared-primitive' | 'none';
  animationNames?: string[];
  /** Imported media stays unavailable to renderers until a human review approves it. */
  reviewStatus: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  ownerApprovalOverride?: { approvedBy: string; approvedAt: string; note: string; outstandingChecks: string[] };
}



const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const MIN_MODEL_BUDGET_BYTES = 1024 * 1024;
const MAX_MODEL_BUDGET_BYTES = 256 * 1024 * 1024;

function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

/** Format an ISO timestamp as a local datetime-local input value without truncating UTC as if it were local time. */
export function formatMotionGltfTimestampForInput(value?: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Convert a local datetime-local value to UTC; preserve malformed legacy data for validator diagnostics. */
export function parseMotionGltfTimestampFromInput(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : value;
}

function isValidIsoUtcTimestamp(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 19) === value.slice(0, 19);
}

export function getMotionGltfResourceFingerprint(entry: MotionGltfManifestEntry): string {
  return JSON.stringify({
    id: entry.id,
    version: entry.version,
    source: entry.source,
    units: entry.units,
    unitScale: entry.unitScale,
    pivot: entry.pivot,
    expectedBounds: entry.expectedBounds ?? null,
    memoryBudgetBytes: entry.memoryBudgetBytes,
    binarySource: entry.binarySource ?? null,
    binarySizeBytes: entry.binarySizeBytes ?? null,
    triangleCount: entry.triangleCount ?? null,
    binarySha256: entry.binarySha256 ?? null,
    textureCount: entry.textureCount ?? null,
    maxTextureDimension: entry.maxTextureDimension ?? null,
    animationNames: entry.animationNames ?? [],
    // Only binary-level rights provenance belongs in the resource identity.
    // Display attribution (license name/URL/text) and fallback primitives are
    // editor-layer metadata and may legitimately differ for the same payload.
    licenseProvenance: {
      spdxId: entry.license.spdxId ?? null,
      sourceUrl: entry.license.sourceUrl ?? null,
      sourceRevision: entry.license.sourceRevision ?? null,
      retrievedAt: entry.license.retrievedAt ?? null,
      author: entry.license.author ?? null,
    },
    reviewStatus: entry.reviewStatus,
    reviewedBy: entry.reviewedBy ?? null,
    reviewedAt: entry.reviewedAt ?? null,
  });
}

export interface MotionGltfInspectorEditResult {
  manifest?: MotionGltfManifestEntry;
  requiresReload: boolean;
  approvalInvalidated: boolean;
  error?: string;
}

/**
 * Inspector edits cannot grant production approval. Any change to an already
 * approved resource fingerprint creates a new version and returns it to pending.
 */
export function resolveMotionGltfInspectorEdit(
  existing: MotionGltfManifestEntry | undefined,
  proposed: MotionGltfManifestEntry,
): MotionGltfInspectorEditResult {
  if (proposed.reviewStatus === 'approved' && existing?.reviewStatus !== 'approved') {
    return {
      requiresReload: false,
      approvalInvalidated: false,
      error: 'Production approval must be applied through the human asset-review workflow after every asset-specific requirement has been verified.',
    };
  }

  const requiresReload = !existing ||
    getMotionGltfResourceFingerprint(proposed) !== getMotionGltfResourceFingerprint(existing);
  const approvalInvalidated = Boolean(existing?.reviewStatus === 'approved' && requiresReload);
  const [major, minor, patch] = (existing?.version ?? proposed.version).split('.').map(Number);
  const version = existing && requiresReload
    ? `${major}.${minor}.${patch + 1}`
    : proposed.version;

  const manifest: MotionGltfManifestEntry = approvalInvalidated
    ? {
        ...proposed,
        version,
        reviewStatus: 'pending',
        reviewedBy: undefined,
        reviewedAt: undefined,
      }
    : { ...proposed, version };

  return { manifest, requiresReload, approvalInvalidated };
}


export function validateMotionGltfManifestEntry(entry: MotionGltfManifestEntry): string[] {
  const issues: string[] = [];
  if (!entry || typeof entry !== 'object') return ['Manifest entry must be an object.'];
  if (typeof entry.title !== 'string') issues.push('Asset title must contain 1–120 characters.');
  if (typeof entry.source !== 'string') issues.push('Asset source URL must contain 1–2048 characters.');
  if (!entry.license || typeof entry.license !== 'object') {
    issues.push('License metadata must be an object.');
    return issues;
  }
  if (!Array.isArray(entry.pivot) || entry.pivot.length !== 3) {
    issues.push('Pivot coordinates must contain exactly three finite numbers.');
  }
  if (entry.expectedBounds && (!Array.isArray(entry.expectedBounds.min) || !Array.isArray(entry.expectedBounds.max) || entry.expectedBounds.min.length !== 3 || entry.expectedBounds.max.length !== 3)) {
    issues.push('Expected model bounds must contain three min and max coordinates.');
  }
  if (entry.fallbackPolicy !== undefined && !['declared-primitive', 'none'].includes(entry.fallbackPolicy)) issues.push('Fallback policy must be declared-primitive or none.');
  if (entry.animationNames !== undefined && (!Array.isArray(entry.animationNames) || entry.animationNames.some(name => typeof name !== 'string'))) {
    issues.push('Animation names must be an array of strings.');
  }
  if (!/^[a-z0-9][a-z0-9._-]{1,79}$/.test(entry.id)) issues.push('Asset ID must be a stable lowercase identifier.');
  if (!SEMVER_PATTERN.test(entry.version)) issues.push('Asset version must use MAJOR.MINOR.PATCH.');
  if (typeof entry.title === 'string' && (!entry.title.trim() || entry.title.length > 120)) issues.push('Asset title must contain 1–120 characters.');
  if (typeof entry.source === 'string' && (!entry.source.trim() || entry.source.length > 2048)) issues.push('Asset source URL must contain 1–2048 characters.');
  if (typeof entry.license.name !== 'string' || !entry.license.name.trim() || entry.license.name.length > 120) issues.push('License name must contain 1–120 characters.');
  if (typeof entry.license.attributionRequired !== 'boolean') issues.push('License attribution requirement must be a boolean.');
  if (entry.license.attributionRequired && (typeof entry.license.attributionText !== 'string' || !entry.license.attributionText.trim())) {
    issues.push('Required license attribution text is missing.');
  }
  if (typeof entry.license.attributionText === 'string' && entry.license.attributionText.length > 500) {
    issues.push('License attribution text cannot exceed 500 characters.');
  }
  if (entry.license.spdxId !== undefined && (typeof entry.license.spdxId !== 'string' || !/^[A-Za-z0-9.+-]{2,80}$/.test(entry.license.spdxId))) {
    issues.push('License SPDX identifier is malformed.');
  }
  if (entry.license.url !== undefined && (typeof entry.license.url !== 'string' || !isValidHttpsUrl(entry.license.url))) {
    issues.push('License URL must be a valid HTTPS URL.');
  }
  if (entry.license.sourceUrl !== undefined && (typeof entry.license.sourceUrl !== 'string' || !isValidHttpsUrl(entry.license.sourceUrl))) {
    issues.push('Model provenance source URL must be a valid HTTPS URL.');
  }
  if (entry.license.sourceRevision !== undefined && (typeof entry.license.sourceRevision !== 'string' || !/^[A-Fa-f0-9]{7,64}$/.test(entry.license.sourceRevision))) {
    issues.push('Model provenance revision must be an immutable hexadecimal commit identifier.');
  }
  if (entry.license.retrievedAt !== undefined && (typeof entry.license.retrievedAt !== 'string' || !isValidIsoUtcTimestamp(entry.license.retrievedAt))) {
    issues.push('Model provenance retrieval time must be an ISO-8601 UTC timestamp.');
  }
  if (entry.license.author !== undefined && (typeof entry.license.author !== 'string' || !entry.license.author.trim() || entry.license.author.length > 160)) {
    issues.push('Model author/rights holder must contain 1–160 characters.');
  }
  if (!['m', 'cm', 'mm'].includes(entry.units)) issues.push('Model units must be m, cm or mm.');
  if (!Number.isFinite(entry.unitScale) || entry.unitScale <= 0 || entry.unitScale > 1000) {
    issues.push('Unit scale must be greater than 0 and no greater than 1000.');
  }
  if (Array.isArray(entry.pivot) && entry.pivot.length === 3 && !entry.pivot.every(Number.isFinite)) issues.push('Pivot coordinates must be finite numbers.');
  if (!['pending', 'approved', 'rejected'].includes(entry.reviewStatus)) {
    issues.push('Asset review status must be pending, approved or rejected.');
  }
  if (entry.reviewStatus === 'approved') {
    if (typeof entry.reviewedBy !== 'string' || !entry.reviewedBy.trim() || entry.reviewedBy.length > 120) {
      issues.push('Approved assets must identify the reviewer (1–120 characters).');
    }
    if (typeof entry.reviewedAt !== 'string' || !isValidIsoUtcTimestamp(entry.reviewedAt)) {
      issues.push('Approved assets must include a valid ISO-8601 UTC review timestamp.');
    }
    if (typeof entry.license.spdxId !== 'string' || !entry.license.spdxId) issues.push('Approved assets must declare the SPDX identifier for the exact model payload.');
    if (typeof entry.license.sourceUrl !== 'string' || !entry.license.sourceUrl) issues.push('Approved assets must record the original model source URL.');
    if (typeof entry.license.sourceRevision !== 'string' || !entry.license.sourceRevision) issues.push('Approved assets must record an immutable source revision.');
    if (typeof entry.license.retrievedAt !== 'string' || !entry.license.retrievedAt) issues.push('Approved assets must record the binary retrieval timestamp.');
    if (typeof entry.license.author !== 'string' || !entry.license.author) issues.push('Approved assets must identify the creator or rights holder.');
  }
  if (entry.reviewedBy !== undefined && (typeof entry.reviewedBy !== 'string' || !entry.reviewedBy.trim() || entry.reviewedBy.length > 120)) {
    issues.push('Reviewer name must contain 1–120 characters.');
  }
  if (entry.reviewedAt !== undefined && (typeof entry.reviewedAt !== 'string' || !isValidIsoUtcTimestamp(entry.reviewedAt))) {
    issues.push('Review timestamp must be a valid ISO-8601 UTC timestamp.');
  }
  if (Array.isArray(entry.animationNames) && (entry.animationNames.length > 32 || entry.animationNames.some(name => typeof name !== 'string' || !name.trim() || name.length > 120))) {
    issues.push('Animation names must contain 1–120 characters, with no more than 32 clips.');
  }
  if (!Number.isInteger(entry.memoryBudgetBytes) ||
      entry.memoryBudgetBytes < MIN_MODEL_BUDGET_BYTES ||
      entry.memoryBudgetBytes > MAX_MODEL_BUDGET_BYTES) {
    issues.push('Memory budget must be between 1 MiB and 256 MiB.');
  }
  if (entry.binarySource !== undefined) {
    try {
      const binaryUrl = new URL(entry.binarySource, 'https://motion.invalid');
      if ((binaryUrl.protocol !== 'https:' && binaryUrl.origin !== 'https://motion.invalid') || binaryUrl.username || binaryUrl.password) {
        issues.push('Binary payload source must use HTTPS or a same-origin path without credentials.');
      }
    } catch {
      issues.push('Binary payload source must be a valid HTTPS URL or same-origin path.');
    }
  }
  if (entry.binarySizeBytes !== undefined && (!Number.isInteger(entry.binarySizeBytes) || entry.binarySizeBytes < 1 || entry.binarySizeBytes > 2 * 1024 * 1024)) {
    issues.push('Compressed model binary must be between 1 byte and 2 MiB.');
  }
  if (entry.triangleCount !== undefined && (!Number.isInteger(entry.triangleCount) || entry.triangleCount < 1 || entry.triangleCount > 30_000)) {
    issues.push('Expanded model triangle count must be between 1 and 30,000.');
  }
  if (entry.binarySha256 !== undefined && (typeof entry.binarySha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(entry.binarySha256))) {
    issues.push('Primary model binary SHA-256 must be a 64-character hexadecimal digest.');
  }
  if (entry.textureCount !== undefined && (!Number.isInteger(entry.textureCount) || entry.textureCount < 0 || entry.textureCount > 16)) {
    issues.push('Approved model texture count must be between 0 and 16.');
  }
  const minimumTextureDimension = entry.textureCount === 0 ? 0 : 1;
  if (entry.maxTextureDimension !== undefined && (!Number.isInteger(entry.maxTextureDimension) || entry.maxTextureDimension < minimumTextureDimension || entry.maxTextureDimension > 4096)) {
    issues.push(`Maximum decoded texture dimension must be between ${minimumTextureDimension} and 4096 pixels.`);
  }
  if (entry.reviewStatus === 'approved') {
    if (entry.binarySource === undefined) issues.push('Approved assets must declare the exact model binary source URL.');
    if (entry.binarySizeBytes === undefined) issues.push('Approved assets must declare the exact compressed model binary size.')
    if (entry.triangleCount === undefined) issues.push('Approved assets must declare the expanded triangle count.');
    if (entry.binarySha256 === undefined) issues.push('Approved assets must declare the primary model binary SHA-256.');
    if (entry.textureCount === undefined) issues.push('Approved assets must declare the unique source texture count.');
    if (entry.maxTextureDimension === undefined) issues.push('Approved assets must declare the maximum decoded texture dimension.');
  }
  if (entry.expectedBounds && Array.isArray(entry.expectedBounds.min) && Array.isArray(entry.expectedBounds.max) && entry.expectedBounds.min.length === 3 && entry.expectedBounds.max.length === 3) {
    for (let axis = 0; axis < 3; axis += 1) {
      if (!Number.isFinite(entry.expectedBounds.min[axis]) ||
          !Number.isFinite(entry.expectedBounds.max[axis]) ||
          entry.expectedBounds.min[axis] >= entry.expectedBounds.max[axis]) {
        issues.push('Expected model bounds must contain finite, increasing min/max coordinates.');
        break;
      }
    }
  }
  return issues;
}

export function resolveMotionGltfSourceUrl(source: string, appOrigin: string): string {
  const url = new URL(source, appOrigin);
  const app = new URL(appOrigin);
  const isSecure = url.protocol === 'https:';
  const isSameOriginHttp = url.protocol === 'http:' && url.origin === app.origin;
  if (!isSecure && !isSameOriginHttp) {
    throw new Error('3D model sources must use HTTPS or the application origin.');
  }
  if (url.username || url.password) {
    throw new Error('3D model source URLs must not contain embedded credentials.');
  }
  return url.href;
}

