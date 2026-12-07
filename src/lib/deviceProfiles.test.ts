import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MOBILE_DEVICE,
  MOBILE_DEVICE_PRESETS,
  getMobileDevicePreset,
} from './deviceProfiles';

test('provides all seven requested phone models with real browser viewport profiles', () => {
  assert.deepEqual(MOBILE_DEVICE_PRESETS.map(device => device.name), [
    'iPhone SE',
    'iPhone 16',
    'iPhone 16 Pro Max',
    'Pixel 9',
    'Pixel 9 Pro',
    'Pixel 10',
    'Samsung Galaxy A55',
  ]);

  for (const device of MOBILE_DEVICE_PRESETS) {
    assert.ok(device.viewportWidth > 0);
    assert.ok(device.viewportHeight > device.viewportWidth);
    assert.ok(device.devicePixelRatio > 1);
    assert.match(device.resolution, /^\d+ × \d+$/);
    assert.match(device.bodyDimensions, /^\d+\.\d+ × \d+\.\d+ mm$/);
  }
});

test('uses Pixel 9 as a stable fallback for legacy and unknown device IDs', () => {
  assert.equal(DEFAULT_MOBILE_DEVICE, 'pixel-9');
  assert.equal(getMobileDevicePreset('not-a-phone').id, 'pixel-9');
  assert.equal(getMobileDevicePreset(null).id, 'pixel-9');
});

test('returns the selected viewport and density without confusing panel pixels with CSS pixels', () => {
  const pixel = getMobileDevicePreset('pixel-9-pro');
  assert.equal(pixel.viewportWidth, 427);
  assert.equal(pixel.viewportHeight, 952);
  assert.equal(pixel.devicePixelRatio, 3);
  assert.equal(pixel.resolution, '1280 × 2856');
});
