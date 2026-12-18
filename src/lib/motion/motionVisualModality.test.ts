import test from 'node:test';
import assert from 'node:assert/strict';
import { selectMotionVisualModality } from './motionVisualModality';

test('quantitative evidence selects charts before decorative assets', () => {
  const result = selectMotionVisualModality({ subject: 'kidney trial results', hasQuantitativeEvidence: true });
  assert.equal(result.primary, 'data-visualization');
  assert.equal(result.allowPrimitiveFallback, false);
});

test('anatomical accuracy requires scientific visualization and forbids primitive fallback', () => {
  const result = selectMotionVisualModality({ subject: 'kidney glomerulus', needsAnatomicalAccuracy: true, hasApproved3dAsset: true });
  assert.equal(result.primary, 'scientific-visualization');
  assert.equal(result.requiresApprovedAsset, true);
  assert.equal(result.allowPrimitiveFallback, false);
});

test('product accuracy prefers approved photography and never permits generic primitive hero', () => {
  const result = selectMotionVisualModality({ subject: 'premium headphones', purpose: 'advertise', needsPhysicalProductAccuracy: true, hasApprovedPhotography: true });
  assert.equal(result.primary, 'photography');
  assert.equal(result.requiresApprovedAsset, true);
  assert.equal(result.allowPrimitiveFallback, false);
});

test('documentary scenes use footage only when licensed footage is available', () => {
  assert.equal(selectMotionVisualModality({ subject: 'factory', purpose: 'document', hasLicensedFootage: true }).primary, 'video-footage');
});

test('unconstrained emotional and abstract scenes retain illustration/procedural routes', () => {
  assert.equal(selectMotionVisualModality({ subject: 'celebration', purpose: 'emote' }).primary, 'illustration');
  assert.equal(selectMotionVisualModality({ subject: 'abstract transition', realism: 'abstract' }).primary, 'procedural');
});
