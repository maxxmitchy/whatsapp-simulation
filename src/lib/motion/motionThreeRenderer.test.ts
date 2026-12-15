import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MOTION_THREE_RENDER_PIXEL_RATIO,
  normalizeMotionThreeRenderTargetSize,
} from './motionThreeRenderer';

test('Three.js offscreen output remains at exact project pixel dimensions independent of device DPR', () => {
  assert.equal(MOTION_THREE_RENDER_PIXEL_RATIO, 1);
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(1280, 720), { width: 1280, height: 720 });
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(1920, 1080), { width: 1920, height: 1080 });
});

test('Three.js render target dimensions are rounded, bounded and safe for invalid inputs', () => {
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(719.6, 1279.4), { width: 720, height: 1279 });
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(12, 24), { width: 64, height: 64 });
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(Number.NaN, Number.POSITIVE_INFINITY), { width: 64, height: 64 });
  assert.deepEqual(normalizeMotionThreeRenderTargetSize(9000, 9000), { width: 8192, height: 8192 });
});
