import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectLocalExportAssetReferences,
  collectLocalExportAssetSources,
} from './exportAssetReferences';

test('collects local advert assets from conversation, account and browser projects', () => {
  const result = collectLocalExportAssetReferences([
    {
      key: 'conversation-studio.projects.local.v2',
      raw: JSON.stringify([{ exportSettings: { advertAsset: { storage: { type: 'local', assetId: 'guest-local' } } } }]),
    },
    {
      key: 'conversation-studio.projects.user.user-123.v2',
      raw: JSON.stringify([{ exportSettings: { advertAsset: { storage: { type: 'cloud', objectKey: 'users/user-123/a.png', localAssetId: 'cloud-fallback' } } } }]),
    },
    {
      key: 'conversation-studio.browser-projects.v1',
      raw: JSON.stringify([{ exportSettings: { advertAsset: { storage: { type: 'local', assetId: 'browser-local' } } } }]),
    },
  ]);

  assert.deepEqual(result.assetIds.sort(), ['browser-local', 'cloud-fallback', 'guest-local']);
  assert.equal(result.safeToPrune, true);
});

test('fails closed when any saved project collection is malformed', () => {
  const result = collectLocalExportAssetReferences([
    {
      key: 'conversation-studio.projects.local.v2',
      raw: JSON.stringify([{ exportSettings: { advertAsset: { storage: { type: 'local', assetId: 'still-in-use' } } } }]),
    },
    { key: 'conversation-studio.browser-projects.v1', raw: '{broken' },
  ]);

  assert.deepEqual(result.assetIds, ['still-in-use']);
  assert.equal(result.safeToPrune, false);
});

test('ignores unrelated local storage keys and handles empty project stores', () => {
  const result = collectLocalExportAssetReferences([
    { key: 'conversation-studio.firebase-session.v1', raw: JSON.stringify({ storage: { type: 'local', assetId: 'not-a-project' } }) },
    { key: 'conversation-studio.projects.local.v2', raw: JSON.stringify([]) },
  ]);

  assert.deepEqual(result.assetIds, []);
  assert.equal(result.safeToPrune, true);
});

test('collects only known project store keys from browser storage', () => {
  const entries = [
    ['conversation-studio.projects.local.v2', '[]'],
    ['conversation-studio.projects.user.user-123.v2', '[]'],
    ['conversation-studio.browser-projects.v1', '[]'],
    ['conversation-studio.firebase-session.v1', '{}'],
  ] as const;
  const fakeStorage = {
    length: entries.length,
    key(index: number) { return entries[index]?.[0] ?? null; },
    getItem(key: string) { return entries.find(entry => entry[0] === key)?.[1] ?? null; },
  } as Storage;

  assert.deepEqual(
    collectLocalExportAssetSources(fakeStorage).map(entry => entry.key).sort(),
    [
      'conversation-studio.browser-projects.v1',
      'conversation-studio.projects.local.v2',
      'conversation-studio.projects.user.user-123.v2',
    ],
  );
});
