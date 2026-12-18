import assert from 'node:assert/strict';
import test from 'node:test';
import { compileStoryboardToMotionProject } from './motionProductionCompiler';
import { KIDNEY_GLOMERULUS_REALISM_STORY, PREMIUM_HEADPHONE_REALISM_BRIEF } from './motionRealismDemoStories';

test('kidney glomerulus realism storyboard compiles as scientific visualization and never substitutes generic 3D primitives', () => {
  assert.equal(KIDNEY_GLOMERULUS_REALISM_STORY.scenes.length, 6);
  assert.ok(KIDNEY_GLOMERULUS_REALISM_STORY.scenes.every(scene => scene.visualModality === 'scientific-visualization'));
  assert.ok(KIDNEY_GLOMERULUS_REALISM_STORY.scenes.every(scene => scene.requiredAssets.includes('nih3d-kidney-glomerulus-ftu')));
  const compiled = compileStoryboardToMotionProject(KIDNEY_GLOMERULUS_REALISM_STORY, { projectId: 'kidney-glomerulus-review-demo' });
  assert.equal(compiled.project.scenes.length, 6);
  assert.ok(compiled.project.scenes.every(scene => scene.layers.every(layer => layer.kind !== 'object-3d' || layer.threeConfig?.gltfAsset?.id === 'nih3d-kidney-glomerulus-ftu')));
  assert.match(KIDNEY_GLOMERULUS_REALISM_STORY.sourceAccuracyNote ?? '', /separately labelled explanatory schematics/);
});

test('premium headphone realism brief selects the dedicated product asset and soft-product HDRI', () => {
  assert.equal(PREMIUM_HEADPHONE_REALISM_BRIEF.visualModality, 'realistic-3d');
  assert.deepEqual(PREMIUM_HEADPHONE_REALISM_BRIEF.requiredAssets, ['product-headphones-over-ear']);
  assert.equal(PREMIUM_HEADPHONE_REALISM_BRIEF.lightingPreset, 'soft-product');
});
