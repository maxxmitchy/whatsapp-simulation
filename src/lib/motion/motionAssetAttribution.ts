import type { MotionGltfManifestEntry } from './motionGltfManifest';
import type { MotionProject } from './motionTypes';

export interface MotionAssetCredit {
  assetId: string;
  version: string;
  title: string;
  author: string;
  license: string;
  sourceUrl: string;
  attributionRequired: boolean;
  creditLine: string;
}

/**
 * Derive credits only from assets actually referenced by rendered project layers.
 * De-duplicates repeated uses while preserving distinct versions of the same asset.
 */
export function buildMotionAssetCredits(entries: readonly MotionGltfManifestEntry[]): MotionAssetCredit[] {
  const unique = new Map<string, MotionAssetCredit>();
  for (const entry of entries) {
    if (!entry || entry.reviewStatus !== 'approved') continue;
    const license = entry.license;
    const author = license.author?.trim() || 'Creator not recorded';
    const sourceUrl = license.sourceUrl?.trim() || '';
    const licenseName = license.name.trim();
    const key = `${entry.id}@${entry.version}`;
    const supplied = license.attributionText?.trim();
    const creditLine = supplied || [author, entry.title, licenseName, sourceUrl].filter(Boolean).join('. ');
    unique.set(key, {
      assetId: entry.id,
      version: entry.version,
      title: entry.title,
      author,
      license: licenseName,
      sourceUrl,
      attributionRequired: license.attributionRequired,
      creditLine,
    });
  }
  return [...unique.values()].sort((a, b) => a.title.localeCompare(b.title) || a.version.localeCompare(b.version));
}

/** Compact export end-card copy: required credits first, optional courtesy credits second. */
export function formatMotionAssetCredits(credits: readonly MotionAssetCredit[]): string[] {
  return credits.map(credit => `${credit.attributionRequired ? 'Required attribution' : 'Courtesy credit'}: ${credit.creditLine}`);
}

export type MotionLicenseProvenanceSubject = Pick<MotionGltfManifestEntry, 'id' | 'license'>;

/** Validate SPDX, provenance, attribution, and commercial restrictions (independent of review status). */
export function validateMotionAssetLicenseProvenance(entry: MotionLicenseProvenanceSubject): string[] {
  const issues: string[] = [];
  if (!entry.license.spdxId) issues.push(`Asset ${entry.id} has no SPDX license identifier.`);
  if (!entry.license.sourceUrl) issues.push(`Asset ${entry.id} has no source URL.`);
  if (!entry.license.sourceRevision) issues.push(`Asset ${entry.id} has no immutable source revision.`);
  if (!entry.license.retrievedAt) issues.push(`Asset ${entry.id} has no retrieval timestamp.`);
  if (!entry.license.author) issues.push(`Asset ${entry.id} has no creator/rights-holder record.`);
  if (entry.license.attributionRequired && !entry.license.attributionText?.trim()) {
    issues.push(`Asset ${entry.id} requires attribution text.`);
  }
  const spdx = entry.license.spdxId ?? '';
  if (/(^|-)NC(-|$)/i.test(spdx)) issues.push(`Asset ${entry.id} has a non-commercial license and is blocked from commercial exports.`);
  if (/(^|-)ND(-|$)/i.test(spdx)) issues.push(`Asset ${entry.id} has a no-derivatives license and is blocked from transformed exports.`);
  if (/(^|-)SA(-|$)/i.test(spdx)) issues.push(`Asset ${entry.id} has a share-alike license and requires legal review before inclusion in proprietary exports.`);
  return issues;
}

/** Fail closed when an approved asset has an incomplete rights record or is not approved. */
export function validateMotionAssetCommercialRights(entry: Pick<MotionGltfManifestEntry, 'id' | 'reviewStatus' | 'license'>): string[] {
  if (entry.reviewStatus !== 'approved') return [`Asset ${entry.id} is not approved.`];
  return validateMotionAssetLicenseProvenance(entry);
}

/** Collect only the GLTF assets referenced by a project; pending/rejected assets are never credited as rendered content. */
export function collectMotionProjectAssetCredits(project: MotionProject): MotionAssetCredit[] {
  const entries: MotionGltfManifestEntry[] = [];
  for (const scene of project.scenes) {
    for (const layer of scene.layers) {
      const asset = layer.threeConfig?.gltfAsset;
      if (asset) entries.push(asset);
    }
  }
  return buildMotionAssetCredits(entries);
}
