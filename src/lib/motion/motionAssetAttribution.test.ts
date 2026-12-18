import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMotionAssetCredits, collectMotionProjectAssetCredits, formatMotionAssetCredits, validateMotionAssetCommercialRights } from './motionAssetAttribution';
import { createBlankMotionProject } from './motionTemplates';
import type { MotionGltfManifestEntry } from './motionGltfManifest';

const entry = (overrides: Partial<MotionGltfManifestEntry> = {}): MotionGltfManifestEntry => ({
  id: 'approved-camera', version: '1.0.0', title: 'Camera', source: '/assets/camera.gltf',
  license: { name: 'CC0-1.0', spdxId: 'CC0-1.0', url: 'https://creativecommons.org/publicdomain/zero/1.0/', attributionRequired: false, sourceUrl: 'https://polyhaven.com/a/Camera_01', sourceRevision: 'immutable-hash', retrievedAt: '2026-12-18T00:00:00Z', author: 'Creator Name' },
  units: 'm', unitScale: 1, pivot: [0, 0, 0], memoryBudgetBytes: 8 * 1024 * 1024, fallbackPrimitive: 'silicon-wafer',
  reviewStatus: 'approved', reviewedBy: 'reviewer', reviewedAt: '2026-12-18T00:00:00Z', ...overrides,
});

test('credits include only approved assets, deduplicate repeated references and preserve version identity', () => {
  const a = entry();
  const pending = entry({ id: 'pending-camera', reviewStatus: 'pending' });
  const nextVersion = entry({ version: '2.0.0' });
  const credits = buildMotionAssetCredits([a, a, pending, nextVersion]);
  assert.equal(credits.length, 2);
  assert.deepEqual(credits.map(item => item.version), ['1.0.0', '2.0.0']);
});

test('required CC-BY attribution uses supplied credit text in export copy', () => {
  const asset = entry({ license: { ...entry().license, name: 'CC-BY-4.0', spdxId: 'CC-BY-4.0', attributionRequired: true, attributionText: 'Creator — Model, CC BY 4.0' } });
  const credits = buildMotionAssetCredits([asset]);
  assert.deepEqual(formatMotionAssetCredits(credits), ['Required attribution: Creator — Model, CC BY 4.0']);
});

test('commercial rights gate blocks non-commercial, no-derivatives and share-alike licenses', () => {
  for (const spdxId of ['CC-BY-NC-4.0', 'CC-BY-ND-4.0', 'CC-BY-SA-4.0']) {
    const asset = entry({ license: { ...entry().license, spdxId } });
    assert.ok(validateMotionAssetCommercialRights(asset).length > 0, spdxId);
  }
  assert.deepEqual(validateMotionAssetCommercialRights(entry()), []);
});

test('commercial rights gate refuses incomplete creator and immutable-source provenance', () => {
  const asset = entry({ license: { ...entry().license, author: undefined, sourceRevision: undefined } });
  const issues = validateMotionAssetCommercialRights(asset);
  assert.ok(issues.some(issue => issue.includes('creator')));
  assert.ok(issues.some(issue => issue.includes('immutable source revision')));
});

test('project export credits include only approved GLTF assets actually referenced by project layers', () => {
  const project = createBlankMotionProject('attribution-project');
  const layer = project.scenes[0].layers[0];
  layer.kind = 'object-3d';
  layer.threeConfig = { primitive: 'medical-molecule', gltfAsset: entry({ license: { ...entry().license, name: 'CC-BY-4.0', spdxId: 'CC-BY-4.0', attributionRequired: true, attributionText: 'Creator — Glomerulus, CC BY 4.0' } }) };
  const credits = collectMotionProjectAssetCredits(project);
  assert.equal(credits.length, 1);
  assert.equal(credits[0].attributionRequired, true);
  layer.threeConfig.gltfAsset = entry({ reviewStatus: 'pending' });
  assert.deepEqual(collectMotionProjectAssetCredits(project), []);
});
