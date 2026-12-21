import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMotionAssetReviewCatalog,
  filterMotionReviewCenterAssets,
  formatAssetBytes,
  validateHumanProductionReviewProposal,
  type MotionDiscoveryCategory,
} from './motionAssetReviewCenter';
import { NIH3D_GLOMERULUS_MANIFEST_OWNER_APPROVED } from './motionRealismDemoStories';
import { MOTION_HDRI_INGESTION_MANIFEST } from './motionHdriManifest';

test('Asset Review and Discovery Center reuses canonical registries, covers all 6 categories, and deduplicates shared asset IDs', () => {
  const result = buildMotionAssetReviewCatalog();
  assert.equal(result.conflicts.length, 0, 'Canonical registries should have zero conflicting source paths');
  assert.ok(result.duplicatesMerged >= 1, 'NIH 3D glomerulus in both assetRegistry.ts and ingested manifests must be deduplicated, not listed twice');

  // Verify zero duplicate canonical keys
  const keys = result.items.map(item => item.canonicalKey);
  assert.equal(new Set(keys).size, keys.length, 'Catalog must contain unique canonical id@version keys');

  // Verify every required discovery category is populated
  const requiredCategories: MotionDiscoveryCategory[] = [
    'products',
    'scientific-medical',
    'industrial',
    'environments',
    'hdris',
    'materials-textures',
  ];
  for (const category of requiredCategories) {
    const matches = filterMotionReviewCenterAssets(result.items, { category });
    assert.ok(matches.length > 0, `Category "${category}" must contain real assets`);
  }

  // Verify QA-gated NIH 3D glomerulus stays pending (non-productionEligible) while preserving owner authorization
  const glomerulus = result.items.find(i => i.id === 'nih3d-kidney-glomerulus-ftu');
  assert.ok(glomerulus);
  assert.equal(glomerulus.reviewStatus, 'pending');
  assert.equal(glomerulus.reviewedBy, undefined);
  assert.ok(glomerulus.gltfManifest?.ownerApprovalOverride);
  assert.equal(glomerulus.productionEligible, false);
  assert.equal(glomerulus.provenance.licenseSpdxId, 'CC-BY-4.0');
  assert.equal(glomerulus.provenance.creator, 'Heidi Schlehlein');
  assert.equal(glomerulus.metrics.fileSizeBytes, 19_120_700);
  assert.ok(glomerulus.metrics.estimatedGpuMemoryBytes > 0);
  assert.ok(glomerulus.approvalRequirements.length >= 4);

  const hdris = filterMotionReviewCenterAssets(result.items, { category: 'hdris' });
  assert.equal(hdris.length, MOTION_HDRI_INGESTION_MANIFEST.length);
  for (const hdri of hdris) {
    assert.equal(hdri.reviewStatus, 'approved', `${hdri.id} must reflect the owner approval`);
    assert.equal(hdri.productionEligible, true);
    assert.ok(hdri.metrics.fileSizeBytes > 1_000_000);
    assert.ok(hdri.provenance.sourceRevision && hdri.provenance.sourceRevision.length >= 8);
  }
});

test('Asset Review and Discovery Center search and filter narrows accurately across categories, status, origin, and query text', () => {
  const { items } = buildMotionAssetReviewCatalog();

  const pendingExternal = filterMotionReviewCenterAssets(items, {
    reviewStatus: 'pending',
    origin: 'ingested-external',
  });
  // All 3 ingested external GLTF models remain pending until human visual/runtime QA completes;
  // the 5 Poly Haven HDRIs carry owner-approved production status.
  assert.equal(pendingExternal.length, 3);
  const approvedExternal = filterMotionReviewCenterAssets(items, { reviewStatus: 'approved', origin: 'ingested-external' });
  assert.equal(approvedExternal.length, 5);

  const cameraSearch = filterMotionReviewCenterAssets(items, {
    category: 'products',
    query: 'Rajil',
  });
  assert.equal(cameraSearch.length, 1);
  assert.equal(cameraSearch[0].id, 'polyhaven-camera-01');

  const leatherSearch = filterMotionReviewCenterAssets(items, {
    category: 'materials-textures',
    query: 'leather',
  });
  assert.ok(leatherSearch.length >= 1);
  assert.equal(formatAssetBytes(19_120_700), '18.2 MB');
  assert.equal(formatAssetBytes(0), 'Procedural');
});

test('Human production review validation enforces checklist completion, genuine reviewer identity, and never mutates manifests', () => {
  const { items } = buildMotionAssetReviewCatalog();
  const glomerulus = items.find(i => i.id === 'nih3d-kidney-glomerulus-ftu')!;
  const beforeSnapshot = JSON.stringify(NIH3D_GLOMERULUS_MANIFEST_OWNER_APPROVED);

  // Incomplete checklist and automated reviewer identity must fail closed
  const invalidProposal = validateHumanProductionReviewProposal(glomerulus, {
    assetId: glomerulus.id,
    assetVersion: glomerulus.version,
    decision: 'approved',
    reviewer: 'harness',
    timestamp: '2026-12-18T18:00:00.000Z',
    note: 'Looks good',
    checkedRequirements: glomerulus.approvalRequirements.slice(0, 1),
  });
  assert.equal(invalidProposal.valid, false);
  assert.ok(invalidProposal.blockingIssues.some(i => /genuine human reviewer/i.test(i)));
  assert.ok(invalidProposal.blockingIssues.some(i => /approval requirements must be verified/i.test(i)));

  // The oversized NIH model must remain non-promotable even with a complete human checklist.
  const completeGlomerulusProposal = validateHumanProductionReviewProposal(glomerulus, {
    assetId: glomerulus.id,
    assetVersion: glomerulus.version,
    decision: 'approved',
    reviewer: 'Dr. Elena Vance',
    timestamp: '2026-12-18T18:00:00.000Z',
    note: 'Anatomy reviewed; resource limits still require optimization.',
    checkedRequirements: [...glomerulus.approvalRequirements],
  });
  assert.equal(completeGlomerulusProposal.valid, false);
  assert.ok(completeGlomerulusProposal.blockingIssues.some(issue => /2 MiB|30,000|binary source|triangle count/i.test(issue)));

  // A model that satisfies all machine-verifiable caps can produce a signed review patch
  // after a genuine human reviewer checks every asset-specific requirement.
  const camera = items.find(i => i.id === 'polyhaven-camera-01')!;
  const validProposal = validateHumanProductionReviewProposal(camera, {
    assetId: camera.id,
    assetVersion: camera.version,
    decision: 'approved',
    reviewer: 'Dr. Elena Vance',
    timestamp: '2026-12-18T18:00:00.000Z',
    note: 'Verified model bounds, 26,987 triangles, texture inventory, and CC0 provenance.',
    checkedRequirements: [...camera.approvalRequirements],
  });
  assert.equal(validProposal.valid, true, validProposal.blockingIssues.join(' '));
  assert.deepEqual(validProposal.blockingIssues, []);
  assert.equal(validProposal.manifestPatch?.reviewStatus, 'approved');
  assert.equal(validProposal.manifestPatch?.reviewedBy, 'Dr. Elena Vance');

  // Verify the live manifests were NEVER mutated
  assert.equal(JSON.stringify(NIH3D_GLOMERULUS_MANIFEST_OWNER_APPROVED), beforeSnapshot);
  assert.equal(glomerulus.reviewStatus, 'pending');
  assert.equal(glomerulus.productionEligible, false);
  assert.equal(camera.reviewStatus, 'pending');

  // Rejection requires a meaningful rationale
  const badReject = validateHumanProductionReviewProposal(glomerulus, {
    assetId: glomerulus.id,
    assetVersion: glomerulus.version,
    decision: 'rejected',
    reviewer: 'Dr. Elena Vance',
    timestamp: '2026-12-18T18:00:00.000Z',
    note: 'no',
    checkedRequirements: [],
  });
  assert.equal(badReject.valid, false);
  assert.ok(badReject.blockingIssues.some(i => /rationale/i.test(i)));
});


test('Human production review proposal is bound to the exact asset ID and version', () => {
  const { items } = buildMotionAssetReviewCatalog();
  const glomerulus = items.find(i => i.id === 'nih3d-kidney-glomerulus-ftu')!;
  const result = validateHumanProductionReviewProposal(glomerulus, {
    assetId: 'a-different-asset',
    assetVersion: '99.0.0',
    decision: 'approved',
    reviewer: 'Dr. Elena Vance',
    timestamp: '2026-12-18T18:00:00.000Z',
    note: 'Verified the asset and completed the required review checklist.',
    checkedRequirements: [...glomerulus.approvalRequirements],
  });

  assert.equal(result.valid, false);
  assert.ok(result.blockingIssues.some(issue => /asset ID does not match/i.test(issue)));
  assert.ok(result.blockingIssues.some(issue => /asset version does not match/i.test(issue)));
});

test('Malformed human production review submissions fail closed without throwing', () => {
  const { items } = buildMotionAssetReviewCatalog();
  const glomerulus = items.find(i => i.id === 'nih3d-kidney-glomerulus-ftu')!;
  const malformed = validateHumanProductionReviewProposal(glomerulus, {
    assetId: glomerulus.id,
    assetVersion: glomerulus.version,
    decision: 'unknown',
    reviewer: null,
    timestamp: null,
    note: null,
    checkedRequirements: null,
  } as never);

  assert.equal(malformed.valid, false);
  assert.ok(malformed.blockingIssues.some(issue => /review decision/i.test(issue)));
  assert.ok(malformed.blockingIssues.some(issue => /reviewer identity/i.test(issue)));
  assert.ok(malformed.blockingIssues.some(issue => /real calendar date/i.test(issue)));
  assert.ok(malformed.blockingIssues.some(issue => /checklist must be supplied/i.test(issue)));
  assert.doesNotThrow(() => validateHumanProductionReviewProposal(glomerulus, null as never));
});


test('Human production review rejects impossible calendar timestamps', () => {
  const { items } = buildMotionAssetReviewCatalog();
  const glomerulus = items.find(i => i.id === 'nih3d-kidney-glomerulus-ftu')!;
  const result = validateHumanProductionReviewProposal(glomerulus, {
    assetId: glomerulus.id,
    assetVersion: glomerulus.version,
    decision: 'approved',
    reviewer: 'Dr. Elena Vance',
    timestamp: '2026-02-31T18:00:00.000Z',
    note: 'Verified the asset and completed the required review checklist.',
    checkedRequirements: [...glomerulus.approvalRequirements],
  });

  assert.equal(result.valid, false);
  assert.ok(result.blockingIssues.some(issue => /real calendar date/i.test(issue)));
});
