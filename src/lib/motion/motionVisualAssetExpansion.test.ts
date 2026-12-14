import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MOTION_2D_ASSET_REGISTRY,
  MOTION_3D_ASSET_REGISTRY,
  MOTION_ASSET_REGISTRY,
  MOTION_ASSET_TAXONOMY,
  getMotionAssetById,
} from './assetRegistry';
import { ILLUSTRATION_CATALOG } from './motionCutoutLibrary';
import type { MotionThreePrimitive } from './motionTypes';
import { MotionIllustrationPresetEnum, MotionThreePrimitiveEnum } from './motionAiTypes';

test('motion asset registry mirrors every existing procedural illustration without changing IDs', () => {
  assert.deepEqual(
    MOTION_2D_ASSET_REGISTRY.map(asset => asset.id).sort(),
    ILLUSTRATION_CATALOG.map(asset => asset.id).sort(),
  );
  assert.equal(new Set(MOTION_2D_ASSET_REGISTRY.map(asset => asset.id)).size, MOTION_2D_ASSET_REGISTRY.length);
  assert.ok(MOTION_2D_ASSET_REGISTRY.every(asset => asset.domain === '2d' && asset.renderStrategy === 'canvas-procedural'));
});

test('motion 3D registry covers the complete typed primitive inventory', () => {
  const expected: MotionThreePrimitive[] = [
    'terrain-map', 'globe', 'silicon-wafer', 'prism', 'orbital-node', 'product-phone',
    'product-box', 'data-towers', 'cube-cluster', 'camera-lens', 'medical-molecule',
    'orbital-satellite', 'architectural-monument', 'industrial-turbine',
  ];
  assert.deepEqual(MOTION_3D_ASSET_REGISTRY.map(asset => asset.id).sort(), expected.sort());
  assert.equal(new Set(MOTION_3D_ASSET_REGISTRY.map(asset => asset.id)).size, expected.length);
  assert.ok(MOTION_3D_ASSET_REGISTRY.every(asset => asset.domain === '3d'));
});

test('registry exposes only known assets and keeps planned taxonomy separate from inventory', () => {
  assert.equal(getMotionAssetById('medical-capsule')?.category, 'medicine');
  assert.equal(getMotionAssetById('not-yet-implemented-animal'), undefined);
  assert.ok(MOTION_ASSET_TAXONOMY.includes('animals'));
  assert.equal(MOTION_ASSET_REGISTRY.some(asset => asset.category === 'animals'), false);
});

test('AI selectability is explicit for current 3D schema support', () => {
  const aiSelectable = MOTION_3D_ASSET_REGISTRY.filter(asset => asset.aiSelectable).map(asset => asset.id).sort();
  assert.deepEqual(aiSelectable, [
    'architectural-monument', 'data-towers', 'industrial-turbine', 'medical-molecule',
    'orbital-satellite', 'product-phone', 'silicon-wafer',
  ].sort());
});

test('AI schema allowlists exactly match registry AI-selectability declarations', () => {
  const aiIllustrations = [...MotionIllustrationPresetEnum.options].sort();
  const registeredIllustrations = MOTION_2D_ASSET_REGISTRY.filter(asset => asset.aiSelectable).map(asset => asset.id).sort();
  assert.deepEqual(registeredIllustrations, aiIllustrations);

  const aiThreePrimitives = [...MotionThreePrimitiveEnum.options].sort();
  const registeredThreePrimitives = MOTION_3D_ASSET_REGISTRY.filter(asset => asset.aiSelectable).map(asset => asset.id).sort();
  assert.deepEqual(registeredThreePrimitives, aiThreePrimitives);
});
