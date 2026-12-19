import assert from 'node:assert/strict';
import test from 'node:test';

import {
  GeminiGenerativeImageAdapter,
  GeminiGenerativeVideoAdapter,
  OpenAiImageAdapter,
  RunwayVideoAdapter,
} from './generativeAdapters';
import {
  assertAllowedProviderUri,
  GenerativeProviderError,
  validateGeneratedMediaBuffer,
} from './generativeTypes';
import { GenerativeModelRouter } from './modelRouter';

// Valid minimal PNG header (89 50 4E 47 0D 0A 1A 0A + padding >= 16 bytes)
const SAMPLE_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
]);

// Valid minimal MP4 ftyp header (>= 16 bytes)
const SAMPLE_MP4 = Buffer.from([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, // ....ftyp
  0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00, // isom....
  0x69, 0x73, 0x6f, 0x6d, 0x6d, 0x70, 0x34, 0x31, // isommp41
]);

test('Generative adapters return explicit GENERATIVE_PROVIDER_UNAVAILABLE when keys are missing', async () => {
  const adapters = [
    new GeminiGenerativeImageAdapter({ apiKey: '' }),
    new GeminiGenerativeVideoAdapter({ apiKey: '' }),
    new OpenAiImageAdapter({ apiKey: '' }),
    new RunwayVideoAdapter({ apiKey: '' }),
  ];

  for (const adapter of adapters) {
    assert.equal(adapter.isConfigured(), false);
    await assert.rejects(
      () => adapter.generate({ modality: adapter.capabilities.supportedModalities[0], prompt: 'Sunset mountains' }),
      (err: unknown) => err instanceof GenerativeProviderError && err.code === 'GENERATIVE_PROVIDER_UNAVAILABLE',
    );
  }
});

test('SSRF URI allowlist and container magic-byte output validator block unsafe URIs and corrupt payloads', () => {
  assert.ok(assertAllowedProviderUri('https://generativelanguage.googleapis.com/v1beta/files/abc', ['generativelanguage.googleapis.com'], 'gemini-video'));

  assert.throws(
    () => assertAllowedProviderUri('http://169.254.169.254/latest/meta-data', ['generativelanguage.googleapis.com'], 'gemini-video'),
    (err: unknown) => err instanceof GenerativeProviderError && err.code === 'GENERATIVE_UNSAFE_URI',
  );
  assert.throws(
    () => assertAllowedProviderUri('https://evil.example.com/file.mp4', ['generativelanguage.googleapis.com'], 'gemini-video'),
    (err: unknown) => err instanceof GenerativeProviderError && err.code === 'GENERATIVE_UNSAFE_URI',
  );

  const imgCheck = validateGeneratedMediaBuffer(SAMPLE_PNG, 'image', 'gemini-image');
  assert.equal(imgCheck.detectedMimeType, 'image/png');
  assert.equal(imgCheck.sha256.length, 64);

  const vidCheck = validateGeneratedMediaBuffer(SAMPLE_MP4, 'video', 'gemini-video');
  assert.equal(vidCheck.detectedMimeType, 'video/mp4');

  // HTML error body masquerading as image/video is rejected
  assert.throws(
    () => validateGeneratedMediaBuffer(Buffer.from('<html><body>502 Bad Gateway</body></html>'), 'image', 'openai-image'),
    (err: unknown) => err instanceof GenerativeProviderError && err.code === 'GENERATIVE_OUTPUT_INVALID',
  );
  assert.throws(
    () => validateGeneratedMediaBuffer(SAMPLE_PNG, 'video', 'runway-video'),
    (err: unknown) => err instanceof GenerativeProviderError && err.code === 'GENERATIVE_OUTPUT_INVALID',
  );
});

test('Gemini Image, Gemini Omni Video, OpenAI Image, and Runway Gen-4 I2V adapters execute cleanly with provenance and async polling', async () => {
  // 1. Gemini Image with reference image conditioning & high quality model selection
  let geminiImageParams: Record<string, unknown> = {};
  const geminiImage = new GeminiGenerativeImageAdapter({
    apiKey: 'test-gem-key',
    clientFactory: () => ({
      interactions: {
        async create(params) {
          geminiImageParams = params;
          return {
            id: 'gem-img-1',
            outputs: [{ type: 'image', data: SAMPLE_PNG.toString('base64'), mime_type: 'image/png' }],
          };
        },
      },
    }),
  });
  const imgOut = await geminiImage.generate({
    modality: 'image',
    prompt: 'Studio product render of matte headphones',
    qualityTier: 'high',
    aspectRatio: '16:9',
    referenceImages: [{ role: 'style', mimeType: 'image/png', base64Data: SAMPLE_PNG.toString('base64') }],
  });
  assert.equal(geminiImageParams.model, 'gemini-nano-banana-3');
  assert.equal((geminiImageParams.input as unknown[]).length, 2);
  assert.equal(imgOut.provenance.provider, 'gemini-image');
  assert.equal(imgOut.provenance.sha256.length, 64);

  // 2. Gemini Omni Video downloading from allowlisted generativelanguage.googleapis.com URI
  const geminiVideo = new GeminiGenerativeVideoAdapter({
    apiKey: 'test-gem-key',
    clientFactory: () => ({
      interactions: {
        async create() {
          return {
            id: 'gem-vid-1',
            outputs: [{ type: 'video', uri: 'https://generativelanguage.googleapis.com/v1beta/files/vid1' }],
          };
        },
      },
    }),
    fetchImpl: async url => {
      assert.ok(String(url).startsWith('https://generativelanguage.googleapis.com/'));
      return new Response(new Uint8Array(SAMPLE_MP4), { status: 200 });
    },
  });
  const vidOut = await geminiVideo.generate({
    modality: 'image-to-video',
    prompt: 'Slow orbital camera move around headphones',
    durationSec: 6,
    resolution: '1080p',
    aspectRatio: '16:9',
    referenceImages: [{ role: 'start-frame', mimeType: 'image/png', base64Data: SAMPLE_PNG.toString('base64') }],
  });
  assert.equal(vidOut.mimeType, 'video/mp4');
  assert.equal(vidOut.provenance.model, 'gemini-omni-1.2-flash');

  // 3. Runway Gen-4 async submit -> poll PENDING -> poll SUCCEEDED -> download MP4
  let runwayPolls = 0;
  const runway = new RunwayVideoAdapter({
    apiKey: 'test-runway-key',
    pollIntervalMs: 5,
    fetchImpl: async (url, init) => {
      const u = String(url);
      if (u.endsWith('/image_to_video') && init?.method === 'POST') {
        return new Response(JSON.stringify({ id: 'rw-task-99' }), { status: 200 });
      }
      if (u.includes('/tasks/rw-task-99')) {
        runwayPolls += 1;
        if (runwayPolls === 1) {
          return new Response(JSON.stringify({ status: 'RUNNING' }), { status: 200 });
        }
        return new Response(
          JSON.stringify({ status: 'SUCCEEDED', output: ['https://cdn.runwayml.com/out/rw-task-99.mp4'] }),
          { status: 200 },
        );
      }
      if (u.startsWith('https://cdn.runwayml.com/')) {
        return new Response(new Uint8Array(SAMPLE_MP4), { status: 200 });
      }
      return new Response('not found', { status: 404 });
    },
  });
  const rwOut = await runway.generate({
    modality: 'image-to-video',
    prompt: 'Gentle fabric ripple in studio light',
    durationSec: 5,
    aspectRatio: '9:16',
    referenceImages: [{ role: 'start-frame', mimeType: 'image/png', base64Data: SAMPLE_PNG.toString('base64') }],
  });
  assert.equal(runwayPolls, 2);
  assert.equal(rwOut.provenance.requestId, 'rw-task-99');
  assert.equal(rwOut.mimeType, 'video/mp4');
});

test('GenerativeModelRouter routes dynamically by capabilities, rate-limit cooldown, preference, and executes failover', async () => {
  // Primary OpenAI returns 429 rate-limit -> router automatically fails over to Gemini Image!
  const openAiRateLimited = new OpenAiImageAdapter({
    apiKey: 'oa-key',
    fetchImpl: async () => new Response('too many requests', { status: 429, headers: { 'retry-after': '0' } }),
  });
  const geminiHealthy = new GeminiGenerativeImageAdapter({
    apiKey: 'gem-key',
    clientFactory: () => ({
      interactions: {
        async create() {
          return {
            id: 'gem-failover-1',
            outputs: [{ type: 'image', data: SAMPLE_PNG.toString('base64'), mime_type: 'image/png' }],
          };
        },
      },
    }),
  });
  const runwayLong = new RunwayVideoAdapter({
    apiKey: 'rw-key',
    pollIntervalMs: 5,
    fetchImpl: async () => new Response(new Uint8Array(SAMPLE_MP4), { status: 200 }),
  });
  const geminiShortVid = new GeminiGenerativeVideoAdapter({
    apiKey: 'gem-key',
  });

  const router = new GenerativeModelRouter([openAiRateLimited, geminiHealthy, runwayLong, geminiShortVid]);

  // 10s video request filters out Gemini Video (maxDurationSec: 8) and selects Runway (maxDurationSec: 10)
  const videoDecision = router.route({
    modality: 'image-to-video',
    prompt: 'Long aerial reveal',
    durationSec: 10,
  });
  assert.equal(videoDecision.selectedProvider, 'runway-video');
  assert.deepEqual(videoDecision.fallbackOrder, ['runway-video']);

  // Request preferring OpenAI fails over to Gemini Image when OpenAI returns 429
  const failover = await router.generateWithFailover({
    modality: 'image',
    prompt: 'Minimal architectural courtyard',
    preferredProvider: 'openai-image',
    maxRetries: 0,
  });
  assert.deepEqual(failover.attemptedProviders, ['openai-image', 'gemini-image']);
  assert.equal(failover.result.provenance.provider, 'gemini-image');

  // After cooldown is recorded for openai-image, next unpreferred route ranks gemini-image first
  const nextRoute = router.route({ modality: 'image', prompt: 'Next frame' });
  assert.equal(nextRoute.selectedProvider, 'gemini-image');
});


test('Generative router defaults to Gemini only and registers optional providers on explicit activation', () => {
  const router = new GenerativeModelRouter();
  assert.deepEqual(router.listProviders().map(provider => provider.provider).sort(), ['gemini-image', 'gemini-video']);
  router.enableProvider('runway-video');
  assert.deepEqual(router.listProviders().map(provider => provider.provider).sort(), ['gemini-image', 'gemini-video', 'runway-video']);
});
