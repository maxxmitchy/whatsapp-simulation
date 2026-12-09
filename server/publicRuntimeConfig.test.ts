import assert from 'node:assert/strict';
import test from 'node:test';
import { createPublicRuntimeConfig } from './publicRuntimeConfig';

test('dedicated Chromium is disabled when either private worker setting is absent', () => {
  assert.equal(createPublicRuntimeConfig({ CHROMIUM_RENDERER_URL: 'https://renderer.internal' }).chromiumRendererEnabled, false);
  assert.equal(createPublicRuntimeConfig({ CHROMIUM_RENDERER_TOKEN: 'private-token' }).chromiumRendererEnabled, false);
  assert.equal(createPublicRuntimeConfig({ CHROMIUM_RENDERER_URL: '   ', CHROMIUM_RENDERER_TOKEN: 'private-token' }).chromiumRendererEnabled, false);
  assert.equal(createPublicRuntimeConfig({ CHROMIUM_RENDERER_URL: 'https://renderer.internal', CHROMIUM_RENDERER_TOKEN: '   ' }).chromiumRendererEnabled, false);
});

test('dedicated Chromium is enabled only when both private worker settings are present', () => {
  assert.equal(createPublicRuntimeConfig({
    CHROMIUM_RENDERER_URL: ' https://renderer.internal/ ',
    CHROMIUM_RENDERER_TOKEN: ' private-token ',
  }).chromiumRendererEnabled, true);
});

test('public runtime configuration exposes neither the worker URL nor its token', () => {
  const config = createPublicRuntimeConfig({
    FIREBASE_WEB_API_KEY: 'public-web-key',
    FIREBASE_PROJECT_ID: 'project-id',
    CHROMIUM_RENDERER_URL: 'https://renderer.internal',
    CHROMIUM_RENDERER_TOKEN: 'do-not-expose-this-token',
  });

  assert.deepEqual(config, {
    firebaseApiKey: 'public-web-key',
    firebaseProjectId: 'project-id',
    chromiumRendererEnabled: true,
  });
  assert.equal(JSON.stringify(config).includes('renderer.internal'), false);
  assert.equal(JSON.stringify(config).includes('do-not-expose-this-token'), false);
});

test('runtime configuration keeps Firebase Vite environment fallbacks', () => {
  assert.deepEqual(createPublicRuntimeConfig({
    VITE_FIREBASE_API_KEY: 'vite-public-key',
    VITE_FIREBASE_PROJECT_ID: 'vite-project-id',
  }), {
    firebaseApiKey: 'vite-public-key',
    firebaseProjectId: 'vite-project-id',
    chromiumRendererEnabled: false,
  });
});
