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
