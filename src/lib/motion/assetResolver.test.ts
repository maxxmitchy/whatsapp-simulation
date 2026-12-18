import assert from 'node:assert/strict';
import test from 'node:test';
import { MOTION_ASSET_REGISTRY, MOTION_3D_ASSET_REGISTRY, getMotionAssetById, getMotionAssetsByCategory } from './assetRegistry';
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


test('registry diagnostics reject missing and invalid renderer capability declarations', () => {
  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');
  assert.ok(valid);
  const missing = {
    ...valid,
    rendererCapabilities: {
      ...valid.rendererCapabilities,
      browserWebmExport: undefined,
    },
  } as unknown as MotionAssetDescriptor;
  assert.ok(inspectMotionAssetRegistry([missing]).some(item => item.code === 'missing-renderer-capability'));

  const invalid = {
    ...valid,
    rendererCapabilities: {
      ...valid.rendererCapabilities,
      browserWebmExport: 'sometimes' as never,
    },
  };
  assert.ok(inspectMotionAssetRegistry([invalid]).some(item => item.code === 'invalid-renderer-capability'));
});

test('registry diagnostics reject capability declarations that contradict the renderer strategy', () => {
  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');
  assert.ok(valid);
  const mismatch = {
    ...valid,
    rendererCapabilities: {
      ...valid.rendererCapabilities,
      browserCanvas: 'unsupported' as const,
    },
  };
  const diagnostics = inspectMotionAssetRegistry([mismatch]);
  assert.ok(diagnostics.some(item => item.code === 'renderer-strategy-mismatch'));
});

test('registry diagnostics reject a renderer strategy that contradicts the asset domain', () => {
  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');
  assert.ok(valid);
  const wrongDomainStrategy = {
    ...valid,
    renderStrategy: 'three-generic' as const,
    rendererCapabilities: {
      browserCanvas: 'unsupported' as const,
      browserThree: 'native' as const,
      browserWebglFallback: 'unavailable' as const,
      browserWebmExport: 'native' as const,
      chromiumExport: 'native' as const,
      svgFallback: 'unsupported' as const,
    },
  };
  assert.ok(
    inspectMotionAssetRegistry([wrongDomainStrategy]).some(item => item.code === 'renderer-strategy-mismatch'),
  );
});

test('registry diagnostics reject invalid render domains and strategies', () => {
  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');
  assert.ok(valid);
  const malformed = {
    ...valid,
    domain: '4d' as never,
    renderStrategy: 'unknown-renderer' as never,
  };
  const codes = inspectMotionAssetRegistry([malformed]).map(item => item.code);
  assert.ok(codes.includes('invalid-render-domain'));
  assert.ok(codes.includes('invalid-render-strategy'));
});

test('canonical assets carry semantic versions and an explicit lifecycle status', () => {
  assert.ok(MOTION_ASSET_REGISTRY.every(asset => /^\d+\.\d+\.\d+$/.test(asset.version)));
  assert.ok(MOTION_ASSET_REGISTRY.every(asset => ['available', 'experimental', 'deprecated'].includes(asset.status)));
  assert.ok(MOTION_ASSET_REGISTRY.filter(asset => asset.id !== 'nih3d-kidney-glomerulus-ftu').every(asset => asset.status === 'available'));
  const importedGlomerulus = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'nih3d-kidney-glomerulus-ftu');
  assert.equal(importedGlomerulus?.status, 'experimental');
  assert.equal(importedGlomerulus?.aiSelectable, false);
});

test('registry diagnostics accept valid SemVer prerelease/build metadata', () => {
  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');
  assert.ok(valid);
  const versioned = { ...valid, version: '1.2.3-alpha.1+build.7' };
  assert.deepEqual(inspectMotionAssetRegistry([versioned]), []);
});

test('registry diagnostics reject malformed SemVer versions', () => {
  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');
  assert.ok(valid);
  const malformed = { ...valid, version: '01.2.3' };
  const diagnostics = inspectMotionAssetRegistry([malformed]);
  assert.deepEqual(diagnostics.map(item => item.code), ['invalid-version']);
});


test('registry diagnostics reject unsupported runtime lifecycle status values', () => {
  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'jet-727');
  assert.ok(valid);
  const malformed = { ...valid, status: 'planned' as MotionAssetDescriptor['status'] };
  const diagnostics = inspectMotionAssetRegistry([malformed]);
  assert.deepEqual(diagnostics.map(item => item.code), ['invalid-status']);
});

test('animal category search includes all animal assets without changing primary taxonomy', () => {
  const animals = getMotionAssetsByCategory('animals');
  assert.equal(animals.length, 6);
  assert.deepEqual(animals.map(asset => asset.id).sort(), ['animal-bird', 'animal-butterfly', 'animal-dog', 'animal-elephant', 'animal-fish', 'animal-lion']);
  assert.ok(animals.every(asset => asset.category === 'nature'));
  assert.ok(animals.every(asset => asset.secondaryCategories?.includes('animals')));
});

test('registry diagnostics reject unknown secondary taxonomy memberships', () => {
  const valid = MOTION_ASSET_REGISTRY.find(asset => asset.id === 'animal-bird');
  assert.ok(valid);
  const malformed = { ...valid, secondaryCategories: ['imaginary-category'] as never };
  const diagnostics = inspectMotionAssetRegistry([malformed]);
  assert.ok(diagnostics.some(item => item.code === 'unknown-category' && item.message.includes('Secondary')));
});

test('every AI-selectable native 3D asset has a deterministic WebGL-unavailable approximation', () => {
  const selectable = MOTION_3D_ASSET_REGISTRY.filter(asset => asset.aiSelectable);
  assert.ok(selectable.length > 0);
  for (const asset of selectable) {
    assert.equal(asset.rendererCapabilities.browserWebglFallback, 'approximation', `${asset.id} must have a Canvas fallback before AI selection`);
  }
});
