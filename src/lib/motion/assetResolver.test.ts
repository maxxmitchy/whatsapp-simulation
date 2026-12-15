import assert from 'node:assert/strict';
import test from 'node:test';
import { MOTION_ASSET_REGISTRY, getMotionAssetById } from './assetRegistry';
import { inspectMotionAssetRegistry, resolveMotionAsset } from './assetResolver';
import type { MotionAssetDescriptor } from './assetRegistry';

test('asset resolver returns registered assets without changing stable IDs', () => {
  const asset = getMotionAssetById('medical-capsule');
  assert.ok(asset);
  assert.deepEqual(resolveMotionAsset('medical-capsule'), {
    requestedId: 'medical-capsule',
    resolvedId: 'medical-capsule',
    asset,
    fallbackUsed: false,
    reason: 'resolved',
  });
});

test('unknown assets remain unresolved unless an explicit registered fallback is supplied', () => {
  assert.deepEqual(resolveMotionAsset('unregistered-animal'), {
    requestedId: 'unregistered-animal',
    fallbackUsed: false,
    reason: 'unknown-asset',
  });

  const fallback = resolveMotionAsset('unregistered-animal', 'medical-capsule');
  assert.equal(fallback.resolvedId, 'medical-capsule');
  assert.equal(fallback.fallbackUsed, true);
  assert.equal(fallback.reason, 'fallback-applied');

  assert.equal(resolveMotionAsset('unregistered-animal', 'also-unregistered').reason, 'fallback-unavailable');
});

test('canonical registry has no missing metadata or duplicate IDs', () => {
  assert.deepEqual(inspectMotionAssetRegistry(), []);
});

test('registry diagnostics identify duplicate IDs and incomplete metadata', () => {
  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');
  assert.ok(valid);
  const incomplete: MotionAssetDescriptor = {
    ...valid,
    name: ' ',
    tags: [],
    genres: [],
  };
  const diagnostics = inspectMotionAssetRegistry([valid, incomplete]);
  assert.deepEqual(diagnostics.map(item => item.code), [
    'duplicate-id',
    'empty-name',
    'missing-tags',
    'missing-genres',
  ]);
});

test('canonical assets carry semantic versions and an explicit lifecycle status', () => {
  assert.ok(MOTION_ASSET_REGISTRY.every(asset => /^\d+\.\d+\.\d+$/.test(asset.version)));
  assert.ok(MOTION_ASSET_REGISTRY.every(asset => ['available', 'experimental', 'deprecated'].includes(asset.status)));
  assert.ok(MOTION_ASSET_REGISTRY.every(asset => asset.status === 'available'));
});

test('registry diagnostics accept valid SemVer prerelease/build metadata', () => {\n  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');\n  assert.ok(valid);\n  const versioned = { ...valid, version: '1.2.3-alpha.1+build.7' };\n  assert.deepEqual(inspectMotionAssetRegistry([versioned]), []);\n});\n\ntest('registry diagnostics reject malformed SemVer versions', () => {
  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');
  assert.ok(valid);
  const malformed = { ...valid, version: '01.2.3' };
  const diagnostics = inspectMotionAssetRegistry([malformed]);
  assert.deepEqual(diagnostics.map(item => item.code), ['invalid-version']);
});
\n\ntest('registry diagnostics reject unsupported runtime lifecycle status values', () => {\n  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');\n  assert.ok(valid);\n  const malformed = { ...valid, status: 'planned' as typeof valid.status };\n  const diagnostics = inspectMotionAssetRegistry([malformed]);\n  assert.deepEqual(diagnostics.map(item => item.code), ['invalid-status']);\n});\n