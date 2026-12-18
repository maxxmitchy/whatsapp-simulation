import assert from 'node:assert/strict';
import test from 'node:test';
import { createBlankMotionProject } from './motionTemplates';
import type { MotionLayer } from './motionTypes';
import {
  applyMotionSceneComposition,
  listMotionSceneCompositions,
  MOTION_SCENE_COMPOSITIONS,
} from './motionSceneComposition';
import {
  applyMotionThreeStarterRecommendations,
  getAvailableMotionThreeStarterAsset,
  getAvailableMotionThreeStarterAssets,
  getAiSelectableMotionThreeStarterAssets,
  getMotionThreeStarterAsset,
  MOTION_THREE_STARTER_COLLECTION,
} from './motionThreeStarterCollection';

test('scene composition registry exposes all documented composition families', () => {
  assert.deepEqual(Object.keys(MOTION_SCENE_COMPOSITIONS).sort(), [
    'cinematic-night',
    'documentary-archive',
    'scientific-clinical',
    'studio-product',
  ]);
  assert.equal(listMotionSceneCompositions().length, 4);
});

test('applying a composition is immutable and preserves unrelated scene state', () => {
  const scene = createBlankMotionProject('composition-test').scenes[0];
  scene.camera.zoom = 1.23;
  scene.camera.tracks = [{ id: 'camera-track', property: 'camZoom', keyframes: [] }];
  scene.notes = 'Keep this scene note.';
  const originalBackground = { ...scene.background };
  const composed = applyMotionSceneComposition(scene, 'studio-product');

  assert.notEqual(composed, scene);
  assert.deepEqual(scene.background, originalBackground);
  assert.equal(composed.background.kind, 'studio-backdrop');
  assert.equal(composed.camera.zoom, 1.04, 'preset camera values should override the scene values they define');
  assert.deepEqual(composed.camera.tracks, scene.camera.tracks);
  assert.equal(composed.notes, scene.notes);
  assert.equal(composed.id, scene.id);
});

test('scene compositions apply genre-matched lighting to 3D layers only', () => {
  const scene = createBlankMotionProject('composition-lighting').scenes[0];
  const threeLayer = {
    id: 'three-layer',
    kind: 'object-3d',
    threeConfig: { primitive: 'product-box', roughness: 0.4, lightingPreset: 'studio' },
  } as unknown as MotionLayer;
  const twoDLayer = { id: 'two-d-layer', kind: 'text' } as unknown as MotionLayer;
  scene.layers = [threeLayer, twoDLayer];

  const cases = [
    ['studio-product', 'soft-product'],
    ['documentary-archive', 'editorial-warm'],
    ['scientific-clinical', 'scientific-clinical'],
    ['cinematic-night', 'dramatic-noir'],
  ] as const;

  for (const [compositionId, expectedLighting] of cases) {
    const composed = applyMotionSceneComposition(scene, compositionId);
    assert.equal(composed.layers[0].threeConfig?.lightingPreset, expectedLighting);
    assert.equal(composed.layers[0].threeConfig?.roughness, 0.4);
    assert.notEqual(composed.layers[0], threeLayer, '3D layers are immutably updated');
    assert.equal(composed.layers[1], twoDLayer, 'non-3D layers are preserved without cloning');
  }

  assert.equal(threeLayer.threeConfig?.lightingPreset, 'studio', 'source scene is not mutated');
});

test('composition presets retain scene camera properties they do not explicitly define', () => {
  const scene = createBlankMotionProject('composition-camera-merge').scenes[0];
  scene.camera.targetX = 3.5;
  scene.camera.targetY = 1.25;
  const composed = applyMotionSceneComposition(scene, 'documentary-archive');
  assert.equal(composed.camera.targetX, 3.5);
  assert.equal(composed.camera.targetY, 1.25);
  assert.equal(composed.camera.posZ, 8.2);
});

test('starter collection references only registered production-available 3D assets', () => {
  const available = getAvailableMotionThreeStarterAssets();
  assert.ok(available.length > 0);
  for (const item of available) {
    assert.equal(item.descriptor.domain, '3d');
    assert.equal(item.descriptor.status, 'available');
  }
  assert.equal(getMotionThreeStarterAsset('product-headphones-over-ear')?.recommendedLighting, 'soft-product');
  assert.equal(getMotionThreeStarterAsset('not-a-registered-asset'), undefined);
  assert.ok(getAiSelectableMotionThreeStarterAssets().every(item => item.descriptor.aiSelectable));
  assert.equal(getAiSelectableMotionThreeStarterAssets().some(item => item.id === 'product-headphones-over-ear'), false);
  assert.equal(MOTION_THREE_STARTER_COLLECTION.length, 12);
});


test('curated starter recommendations apply lighting and framing while preserving authored camera controls', () => {
  const available = getAvailableMotionThreeStarterAssets();
  assert.ok(available.length > 0);
  for (const asset of available) {
    const resolved = getAvailableMotionThreeStarterAsset(asset.id);
    assert.equal(resolved?.recommendedLighting, asset.recommendedLighting);
    assert.equal(resolved?.recommendedFraming, asset.recommendedFraming);
    const config = applyMotionThreeStarterRecommendations({
      primitive: 'product-box',
      roughness: 0.37,
      camera: { orbitEnabled: true, orbitSpeed: 0.8, radius: 7.5, targetYOffset: 0.4 },
    }, asset.id);
    assert.equal(config.primitive, asset.id);
    assert.equal(config.lightingPreset, asset.recommendedLighting);
    assert.equal(config.camera?.framingPreset, asset.recommendedFraming);
    assert.equal(config.camera?.orbitEnabled, true);
    assert.equal(config.camera?.orbitSpeed, 0.8);
    assert.equal(config.camera?.radius, 7.5);
    assert.equal(config.camera?.targetYOffset, 0.4);
    assert.equal(config.roughness, 0.37);
  }
  assert.equal(getAvailableMotionThreeStarterAsset('not-a-registered-asset'), undefined);
  const legacy = applyMotionThreeStarterRecommendations({
    primitive: 'data-towers',
    lightingPreset: 'studio',
    camera: { framingPreset: 'wide', radius: 9 },
  }, 'data-towers');
  assert.equal(legacy.lightingPreset, 'studio');
  assert.equal(legacy.camera?.framingPreset, 'wide');
  assert.equal(legacy.camera?.radius, 9);
});

test('project composition applies a selected scene family consistently and preserves project identity', async () => {
  const { applyMotionCompositionToProject } = await import('./motionSceneComposition');
  const project = createBlankMotionProject('composition-project');
  const originalScenes = project.scenes;
  const composed = applyMotionCompositionToProject(project, 'scientific-clinical');
  assert.notEqual(composed, project);
  assert.equal(composed.id, project.id);
  assert.notEqual(composed.scenes, originalScenes);
  assert.ok(composed.scenes.every(scene => scene.background.kind === 'clean-white'));
  assert.ok(composed.scenes.every(scene => scene.camera.fov === 40));
  assert.ok(project.scenes.every(scene => scene.background.kind !== 'clean-white' || scene === composed.scenes[0]));
});
