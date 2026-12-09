import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_EXPORT_PROJECT_SETTINGS,
  mergeExportProjectSettings,
} from './exportProjectDefaults';
import {
  exportAdvertAssetReferenceSchema,
  exportProjectSettingsSchema,
} from './exportProjectSettings';

test('defaults legacy or empty export settings without requiring an advert', () => {
  const settings = exportProjectSettingsSchema.parse({});
  assert.deepEqual(settings, DEFAULT_EXPORT_PROJECT_SETTINGS);
  assert.equal(settings.advertAsset, null);
  assert.equal(settings.ratio, '9:16');
  assert.equal(settings.composition.layoutMode, 'single-frame');
});

test('accepts the native 9:20 phone screen export ratio', () => {
  const settings = exportProjectSettingsSchema.parse({ ratio: '9:20' });
  assert.equal(settings.ratio, '9:20');
  assert.deepEqual(DEFAULT_EXPORT_PROJECT_SETTINGS.ratio, '9:16');
});

test('merges export-setting edits without mutating the previous project settings', () => {
  const before = DEFAULT_EXPORT_PROJECT_SETTINGS;
  const next = mergeExportProjectSettings(before, {
    ratio: '1:1',
    composition: {
      layoutMode: 'side-ad',
      advertHeadline: 'A project-specific campaign',
      mainRegion: { x: 0.04, y: 0.1, width: 0.58, height: 0.8 },
    },
  });

  assert.equal(before.ratio, '9:16');
  assert.equal(before.composition.layoutMode, 'single-frame');
  assert.equal(next.ratio, '1:1');
  assert.equal(next.composition.layoutMode, 'side-ad');
  assert.equal(next.composition.advertHeadline, 'A project-specific campaign');
  assert.deepEqual(next.composition.mainRegion, { x: 0.04, y: 0.1, width: 0.58, height: 0.8 });
  assert.deepEqual(next.composition.advertRegion, before.composition.advertRegion);
});

test('accepts valid local and cloud advert references', () => {
  const common = {
    id: 'c6f52e74-339a-4306-b605-f4bc9cd30e92',
    name: 'campaign.png',
    kind: 'image' as const,
    mimeType: 'image/png' as const,
    size: 1024,
  };
  assert.equal(exportAdvertAssetReferenceSchema.safeParse({
    ...common,
    storage: { type: 'local', assetId: '1dfb4d75-728e-465b-80f8-8f38c94475c9' },
  }).success, true);
  assert.equal(exportAdvertAssetReferenceSchema.safeParse({
    ...common,
    storage: { type: 'cloud', objectKey: 'users/user-123/advert/campaign.png' },
  }).success, true);
  assert.equal(exportAdvertAssetReferenceSchema.safeParse({
    ...common,
    storage: {
      type: 'cloud',
      objectKey: 'users/user-123/advert/campaign.png',
      localAssetId: '1dfb4d75-728e-465b-80f8-8f38c94475c9',
    },
  }).success, true);
});

test('requires a durable storage reference for every advert asset', () => {
  const asset = {
    id: 'c6f52e74-339a-4306-b605-f4bc9cd30e92',
    name: 'campaign.png',
    kind: 'image' as const,
    mimeType: 'image/png' as const,
    size: 1024,
  };

  assert.equal(exportAdvertAssetReferenceSchema.safeParse(asset).success, false);
  assert.equal(exportAdvertAssetReferenceSchema.safeParse({
    ...asset,
    storage: { type: 'local', assetId: '1dfb4d75-728e-465b-80f8-8f38c94475c9' },
  }).success, true);
});

test('rejects references with mismatched media types, invalid owners or excessive sizes', () => {
  const base = {
    id: 'c6f52e74-339a-4306-b605-f4bc9cd30e92',
    name: 'campaign.png',
    kind: 'image' as const,
    mimeType: 'image/png' as const,
    size: 1024,
    storage: { type: 'cloud' as const, objectKey: 'users/user-123/advert/campaign.png' },
  };
  assert.equal(exportAdvertAssetReferenceSchema.safeParse({ ...base, kind: 'video' }).success, false);
  assert.equal(exportAdvertAssetReferenceSchema.safeParse({ ...base, storage: { type: 'cloud', objectKey: 'other-user/advert.png' } }).success, false);
  assert.equal(exportAdvertAssetReferenceSchema.safeParse({ ...base, size: 26 * 1024 * 1024 }).success, false);
});
