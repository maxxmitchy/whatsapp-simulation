import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_MOBILE_PREVIEW_SIZE,
  MOBILE_PREVIEW_PRESETS,
  getMobilePreviewPreset,
} from './deviceProfiles';

test('provides exactly three generic mobile preview sizes', () => {
  assert.deepEqual(MOBILE_PREVIEW_PRESETS.map(size => size.id), ['compact', 'standard', 'large']);
  assert.deepEqual(MOBILE_PREVIEW_PRESETS.map(size => size.label), ['Compact', 'Standard', 'Large']);

  for (const size of MOBILE_PREVIEW_PRESETS) {
    assert.ok(size.viewportWidth > 0);
    assert.ok(size.viewportHeight > size.viewportWidth);
    assert.ok(size.description.length > 0);
  }
});

test('uses Standard as the stable default and legacy fallback', () => {
  assert.equal(DEFAULT_MOBILE_PREVIEW_SIZE, 'standard');
  assert.equal(getMobilePreviewPreset('unknown-size').id, 'standard');
  assert.equal(getMobilePreviewPreset(null).id, 'standard');
});

test('keeps predictable responsive dimensions for each preview size', () => {
  assert.deepEqual(
    MOBILE_PREVIEW_PRESETS.map(({ viewportWidth, viewportHeight }) => [viewportWidth, viewportHeight]),
    [[375, 812], [412, 924], [440, 956]],
  );
});
