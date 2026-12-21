import {
  validateMotionAssetCommercialRights,
  validateMotionAssetLicenseProvenance,
} from './motionAssetAttribution';
import {
  canLocalReviewPreviewPendingHdri,
  type MotionLocalReviewPreviewRuntimeCheck,
  type MotionLocalReviewPreviewSession,
} from './motionReviewPreview';

export interface MotionHdriManifestEntry {
  id: string;
  slug: string;
  version: string;
  title: string;
  source: string;
  sourceUrl: string;
  sourceRevision: string;
  retrievedAt: string;
  sha256: string;
  bytes: number;
  sourceFilePath?: string;
  dimensions?: {
    width: number;
    height: number;
  };
  author: string;
  license: {
    spdxId?: string;
    name: string;
    url?: string;
    attributionRequired: boolean;
    attributionText?: string;
    sourceUrl?: string;
    sourceRevision?: string;
    retrievedAt?: string;
    author?: string;
  };
  reviewStatus: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  ownerApprovalOverride?: { approvedBy: string; approvedAt: string; note: string };
  note?: string;
}

const SEMVER_PATTERN = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const SHA256_PATTERN = /^[a-f0-9]{64}$/;
const HEX_REVISION_PATTERN = /^[A-Fa-f0-9]{7,64}$/;

function isValidHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function isValidIsoUtcTimestamp(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 19) === value.slice(0, 19);
}

export function extractMotionHdriSlugFromSource(source: string): string | null {
  const match = source.match(/\/([a-z0-9_]+)\.hdr(?:$|\?)/i);
  return match ? match[1] : null;
}

/**
 * Canonical HDRI manifest mirror of `public/assets/motion/hdri/ingestion-manifest.json`.
 * Production eligibility is explicit per entry. Owner-approved overrides record provenance
 * and authorization without claiming that independent visual or target-device QA is complete.
 */
export const MOTION_HDRI_INGESTION_MANIFEST: readonly Readonly<MotionHdriManifestEntry>[] = Object.freeze([
  Object.freeze({
    id: 'polyhaven-studio-small-09-hdri',
    slug: 'studio_small_09',
    version: '1.0.0',
    title: 'studio small 09',
    source: '/assets/motion/hdri/studio_small_09.hdr',
    sourceUrl: 'https://polyhaven.com/a/studio_small_09',
    sourceRevision: 'ffa1de6f4c30e34f97f33af13411c4b4a08543d1',
    retrievedAt: '2026-12-18T16:53:15.140Z',
    sha256: 'e7cfda5f4e98e623db12b8bfd0184e048488e4855d9c83e2751fb44a32e80c45',
    bytes: 1615248,
    sourceFilePath: 'hdri/1k/hdr',
    dimensions: Object.freeze({ width: 1024, height: 512 }),
    author: 'Sergej Majboroda',
    license: Object.freeze({
      spdxId: 'CC0-1.0',
      name: 'Creative Commons Zero v1.0 Universal',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
      attributionRequired: false,
      sourceUrl: 'https://polyhaven.com/a/studio_small_09',
      sourceRevision: 'ffa1de6f4c30e34f97f33af13411c4b4a08543d1',
      retrievedAt: '2026-12-18T16:53:15.140Z',
      author: 'Sergej Majboroda',
    }),
    reviewStatus: 'approved',
    reviewedBy: 'Project owner (explicit approval)',
    reviewedAt: '2026-12-21T02:03:00.000Z',
    ownerApprovalOverride: { approvedBy: 'Project owner (explicit approval)', approvedAt: '2026-12-21T02:03:00.000Z', note: 'Owner-authorized production use. Independent visual and target-device performance review remains outstanding; this override does not claim those checks passed.' },
    note: 'Owner-approved override; provenance is recorded. Independent visual and target-device performance review remains outstanding.',
  }),
  Object.freeze({
    id: 'polyhaven-studio-small-08-hdri',
    slug: 'studio_small_08',
    version: '1.0.0',
    title: 'studio small 08',
    source: '/assets/motion/hdri/studio_small_08.hdr',
    sourceUrl: 'https://polyhaven.com/a/studio_small_08',
    sourceRevision: 'fd97af68d48d8fe35ca4556b5a7a28938906d37a',
    retrievedAt: '2026-12-18T16:53:15.252Z',
    sha256: 'f6a989f89432eb4eee3191364a9c1ceed195c4ec3544173a3c04fd96cb91d0ba',
    bytes: 1508872,
    sourceFilePath: 'hdri/1k/hdr',
    dimensions: Object.freeze({ width: 1024, height: 512 }),
    author: 'Sergej Majboroda',
    license: Object.freeze({
      spdxId: 'CC0-1.0',
      name: 'Creative Commons Zero v1.0 Universal',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
      attributionRequired: false,
      sourceUrl: 'https://polyhaven.com/a/studio_small_08',
      sourceRevision: 'fd97af68d48d8fe35ca4556b5a7a28938906d37a',
      retrievedAt: '2026-12-18T16:53:15.252Z',
      author: 'Sergej Majboroda',
    }),
    reviewStatus: 'approved',
    reviewedBy: 'Project owner (explicit approval)',
    reviewedAt: '2026-12-21T02:03:00.000Z',
    ownerApprovalOverride: { approvedBy: 'Project owner (explicit approval)', approvedAt: '2026-12-21T02:03:00.000Z', note: 'Owner-authorized production use. Independent visual and target-device performance review remains outstanding; this override does not claim those checks passed.' },
    note: 'Owner-approved override; provenance is recorded. Independent visual and target-device performance review remains outstanding.',
  }),
  Object.freeze({
    id: 'polyhaven-industrial-workshop-foundry-hdri',
    slug: 'industrial_workshop_foundry',
    version: '1.0.0',
    title: 'industrial workshop foundry',
    source: '/assets/motion/hdri/industrial_workshop_foundry.hdr',
    sourceUrl: 'https://polyhaven.com/a/industrial_workshop_foundry',
    sourceRevision: '3353c78f743e53a70c8228eab121a0f52f27a9dd',
    retrievedAt: '2026-12-18T16:53:15.357Z',
    sha256: '3ee689931f2b1a661e1c8d101539cdd82a8546655813c1fdcd26ab6f248aa54f',
    bytes: 1701301,
    sourceFilePath: 'hdri/1k/hdr',
    dimensions: Object.freeze({ width: 1024, height: 512 }),
    author: 'Dimitrios Savva, Jarod Guest',
    license: Object.freeze({
      spdxId: 'CC0-1.0',
      name: 'Creative Commons Zero v1.0 Universal',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
      attributionRequired: false,
      sourceUrl: 'https://polyhaven.com/a/industrial_workshop_foundry',
      sourceRevision: '3353c78f743e53a70c8228eab121a0f52f27a9dd',
      retrievedAt: '2026-12-18T16:53:15.357Z',
      author: 'Dimitrios Savva, Jarod Guest',
    }),
    reviewStatus: 'approved',
    reviewedBy: 'Project owner (explicit approval)',
    reviewedAt: '2026-12-21T02:03:00.000Z',
    ownerApprovalOverride: { approvedBy: 'Project owner (explicit approval)', approvedAt: '2026-12-21T02:03:00.000Z', note: 'Owner-authorized production use. Independent visual and target-device performance review remains outstanding; this override does not claim those checks passed.' },
    note: 'Owner-approved override; provenance is recorded. Independent visual and target-device performance review remains outstanding.',
  }),
  Object.freeze({
    id: 'polyhaven-kloppenheim-06-hdri',
    slug: 'kloppenheim_06',
    version: '1.0.0',
    title: 'kloppenheim 06',
    source: '/assets/motion/hdri/kloppenheim_06.hdr',
    sourceUrl: 'https://polyhaven.com/a/kloppenheim_06',
    sourceRevision: '307e1217f0f084c4aaa15d975e992d57404a6a32',
    retrievedAt: '2026-12-18T16:53:15.446Z',
    sha256: 'e3f27189b1e8fdeeaa7aa1f4dc4aad54a4c4294870dc89ad23479d563e3a0f70',
    bytes: 1485234,
    sourceFilePath: 'hdri/1k/hdr',
    dimensions: Object.freeze({ width: 1024, height: 512 }),
    author: 'Greg Zaal',
    license: Object.freeze({
      spdxId: 'CC0-1.0',
      name: 'Creative Commons Zero v1.0 Universal',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
      attributionRequired: false,
      sourceUrl: 'https://polyhaven.com/a/kloppenheim_06',
      sourceRevision: '307e1217f0f084c4aaa15d975e992d57404a6a32',
      retrievedAt: '2026-12-18T16:53:15.446Z',
      author: 'Greg Zaal',
    }),
    reviewStatus: 'approved',
    reviewedBy: 'Project owner (explicit approval)',
    reviewedAt: '2026-12-21T02:03:00.000Z',
    ownerApprovalOverride: { approvedBy: 'Project owner (explicit approval)', approvedAt: '2026-12-21T02:03:00.000Z', note: 'Owner-authorized production use. Independent visual and target-device performance review remains outstanding; this override does not claim those checks passed.' },
    note: 'Owner-approved override; provenance is recorded. Independent visual and target-device performance review remains outstanding.',
  }),
  Object.freeze({
    id: 'polyhaven-photo-studio-loft-hall-hdri',
    slug: 'photo_studio_loft_hall',
    version: '1.0.0',
    title: 'photo studio loft hall',
    source: '/assets/motion/hdri/photo_studio_loft_hall.hdr',
    sourceUrl: 'https://polyhaven.com/a/photo_studio_loft_hall',
    sourceRevision: 'ccf741c0d7d4f7a771458176b5a29d18ada63d48',
    retrievedAt: '2026-12-18T16:53:15.538Z',
    sha256: '2243ac7b3418e0f4ade3a39ebf29856e6c581134ce8e557d9e6464ff15459513',
    bytes: 1640243,
    sourceFilePath: 'hdri/1k/hdr',
    dimensions: Object.freeze({ width: 1024, height: 512 }),
    author: 'Sergej Majboroda',
    license: Object.freeze({
      spdxId: 'CC0-1.0',
      name: 'Creative Commons Zero v1.0 Universal',
      url: 'https://creativecommons.org/publicdomain/zero/1.0/',
      attributionRequired: false,
      sourceUrl: 'https://polyhaven.com/a/photo_studio_loft_hall',
      sourceRevision: 'ccf741c0d7d4f7a771458176b5a29d18ada63d48',
      retrievedAt: '2026-12-18T16:53:15.538Z',
      author: 'Sergej Majboroda',
    }),
    reviewStatus: 'approved',
    reviewedBy: 'Project owner (explicit approval)',
    reviewedAt: '2026-12-21T02:03:00.000Z',
    ownerApprovalOverride: { approvedBy: 'Project owner (explicit approval)', approvedAt: '2026-12-21T02:03:00.000Z', note: 'Owner-authorized production use. Independent visual and target-device performance review remains outstanding; this override does not claim those checks passed.' },
    note: 'Owner-approved override; provenance is recorded. Independent visual and target-device performance review remains outstanding.',
  }),
]);

export function findMotionHdriManifestBySlug(
  slug: string,
  entries: readonly MotionHdriManifestEntry[] = MOTION_HDRI_INGESTION_MANIFEST,
): MotionHdriManifestEntry | undefined {
  return entries.find(entry => entry.slug === slug || extractMotionHdriSlugFromSource(entry.source) === slug);
}

export function validateMotionHdriManifestEntry(entry: MotionHdriManifestEntry): string[] {
  const issues: string[] = [];
  if (!entry || typeof entry !== 'object') return ['HDRI manifest entry must be an object.'];
  if (typeof entry.id !== 'string' || !/^[a-z0-9][a-z0-9._-]{1,79}$/.test(entry.id)) {
    issues.push('HDRI ID must be a stable lowercase identifier.');
  }
  if (typeof entry.slug !== 'string' || !/^[a-z0-9][a-z0-9_]{1,79}$/.test(entry.slug)) {
    issues.push('HDRI slug must contain lowercase letters, digits, or underscores.');
  }
  if (typeof entry.version !== 'string' || !SEMVER_PATTERN.test(entry.version)) {
    issues.push('HDRI version must use MAJOR.MINOR.PATCH.');
  }
  if (typeof entry.title !== 'string' || !entry.title.trim() || entry.title.length > 120) {
    issues.push('HDRI title must contain 1–120 characters.');
  }
  if (typeof entry.source !== 'string' || !entry.source.trim().endsWith('.hdr')) {
    issues.push('HDRI source path must point to an .hdr file.');
  }
  if (typeof entry.sourceUrl !== 'string' || !isValidHttpsUrl(entry.sourceUrl)) {
    issues.push('HDRI sourceUrl must be a valid HTTPS URL.');
  }
  if (typeof entry.sourceRevision !== 'string' || !HEX_REVISION_PATTERN.test(entry.sourceRevision)) {
    issues.push('HDRI sourceRevision must be an immutable hexadecimal revision identifier.');
  }
  if (typeof entry.retrievedAt !== 'string' || !isValidIsoUtcTimestamp(entry.retrievedAt)) {
    issues.push('HDRI retrievedAt must be a valid ISO-8601 UTC timestamp.');
  }
  if (typeof entry.sha256 !== 'string' || !SHA256_PATTERN.test(entry.sha256)) {
    issues.push('HDRI sha256 must be a 64-character lowercase hexadecimal digest.');
  }
  if (!Number.isInteger(entry.bytes) || entry.bytes <= 0) {
    issues.push('HDRI bytes must be a positive integer.');
  }
  if (typeof entry.author !== 'string' || !entry.author.trim() || entry.author.length > 160) {
    issues.push('HDRI author must contain 1–160 characters.');
  }
  if (!entry.license || typeof entry.license !== 'object') {
    issues.push('HDRI license metadata is missing.');
    return issues;
  }
  if (typeof entry.license.name !== 'string' || !entry.license.name.trim()) {
    issues.push('HDRI license name is required.');
  }
  if (!['pending', 'approved', 'rejected'].includes(entry.reviewStatus)) {
    issues.push('HDRI reviewStatus must be pending, approved, or rejected.');
  }
  if (entry.reviewStatus === 'approved') {
    if (typeof entry.reviewedBy !== 'string' || !entry.reviewedBy.trim() || entry.reviewedBy.length > 120) {
      issues.push('Approved HDRI assets must identify the human reviewer (1–120 characters).');
    }
    if (typeof entry.reviewedAt !== 'string' || !isValidIsoUtcTimestamp(entry.reviewedAt)) {
      issues.push('Approved HDRI assets must include a valid ISO-8601 UTC review timestamp.');
    }
    if (typeof entry.license.spdxId !== 'string' || !entry.license.spdxId.trim()) {
      issues.push('Approved HDRI assets must declare an SPDX license identifier.');
    }
  }
  if (entry.reviewedBy !== undefined && (typeof entry.reviewedBy !== 'string' || !entry.reviewedBy.trim() || entry.reviewedBy.length > 120)) {
    issues.push('HDRI reviewer name must contain 1–120 characters.');
  }
  if (entry.reviewedAt !== undefined && (typeof entry.reviewedAt !== 'string' || !isValidIsoUtcTimestamp(entry.reviewedAt))) {
    issues.push('HDRI review timestamp must be a valid ISO-8601 UTC timestamp.');
  }
  return issues;
}

export interface MotionHdriAccessDecision {
  mode: 'approved' | 'local-review-preview';
  entry: MotionHdriManifestEntry;
}

/**
 * Enforces HDRI review approval and commercial rights before loading any `.hdr` asset.
 * Production paths reject `pending`, `rejected`, and unregistered HDRIs.
 * Non-production local review previews may inspect explicitly allowlisted `pending`
 * HDRIs without mutating the manifest.
 */
export function assertMotionHdriManifestUsable(
  entry: MotionHdriManifestEntry | undefined,
  slug: string,
  options: {
    localReviewPreview?: MotionLocalReviewPreviewSession | null;
    runtimeOverride?: MotionLocalReviewPreviewRuntimeCheck;
  } = {},
): MotionHdriAccessDecision {
  if (!entry) {
    throw new Error(`HDRI environment "${slug}" is not registered in the Motion Studio HDRI manifest.`);
  }
  const issues = validateMotionHdriManifestEntry(entry);
  if (issues.length > 0) {
    throw new Error(`Invalid HDRI manifest for "${slug}": ${issues.join(' ')}`);
  }

  if (entry.reviewStatus === 'approved') {
    const rightsIssues = validateMotionAssetCommercialRights({
      id: entry.id,
      reviewStatus: entry.reviewStatus,
      license: entry.license,
    });
    if (rightsIssues.length > 0) {
      throw new Error(`HDRI rights review failed for "${slug}": ${rightsIssues.join(' ')}`);
    }
    return { mode: 'approved', entry };
  }
  if (entry.reviewStatus === 'rejected') {
    throw new Error(`HDRI environment "${slug}" is rejected and cannot be loaded.`);
  }
  if (canLocalReviewPreviewPendingHdri(options.localReviewPreview, entry, options.runtimeOverride)) {
    const provenanceIssues = validateMotionAssetLicenseProvenance({
      id: entry.id,
      license: entry.license,
    });
    if (provenanceIssues.length > 0) {
      throw new Error(`HDRI rights review failed for "${slug}": ${provenanceIssues.join(' ')}`);
    }
    return { mode: 'local-review-preview', entry };
  }
  throw new Error(`HDRI environment "${slug}" is not approved for production use (review status: ${entry.reviewStatus}).`);
}
