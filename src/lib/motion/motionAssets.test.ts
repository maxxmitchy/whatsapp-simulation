import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectMotionObjectKeys,
  isEphemeralMediaUrl,
  lookupMotionMediaFromCache,
  sanitizeMotionProjectForCloud,
} from './motionAssets';
import { createBlankMotionProject } from './motionTemplates';

test('isEphemeralMediaUrl identifies blob URLs and signed R2 URLs while preserving inline data URLs', () => {
  assert.equal(isEphemeralMediaUrl('blob:https://app.example.com/1234-5678'), true);
  assert.equal(
    isEphemeralMediaUrl('https://bucket.account.r2.cloudflarestorage.com/users/u1/a.png?X-Amz-Signature=abc'),
    true,
  );
  assert.equal(isEphemeralMediaUrl('data:image/png;base64,iVBORw0KGgo='), false);
  assert.equal(isEphemeralMediaUrl(undefined), false);
});

test('sanitizeMotionProjectForCloud strips blob/signed URLs, drops base64 duplicates when objectKey exists, and preserves legacy inline data', () => {
  const project = createBlankMotionProject('motion-persist-test');
  project.assets = [
    {
      id: 'asset-r2-img',
      name: 'photo.png',
      kind: 'image',
      mimeType: 'image/png',
      size: 204800,
      objectKey: 'users/uid1/assets/photo-123.png',
      localUrl: 'blob:http://localhost:3000/abc',
      dataUrl: 'data:image/png;base64,QUFB',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'asset-r2-vid',
      name: 'clip.mp4',
      kind: 'video',
      mimeType: 'video/mp4',
      size: 3_000_000,
      objectKey: 'users/uid1/assets/clip-456.mp4',
      localUrl: 'blob:http://localhost:3000/def',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'asset-legacy-inline',
      name: 'legacy.png',
      kind: 'image',
      mimeType: 'image/png',
      size: 12000,
      dataUrl: 'data:image/png;base64,TEVHQUNZ',
      createdAt: new Date().toISOString(),
    },
  ];

  project.scenes[0].layers.push(
    {
      ...project.scenes[0].layers[0],
      id: 'layer-r2-img',
      kind: 'image',
      name: 'Hero Photo',
      mediaConfig: {
        assetId: 'asset-r2-img',
        src: 'blob:http://localhost:3000/abc',
        fit: 'cover',
      },
    },
    {
      ...project.scenes[0].layers[0],
      id: 'layer-r2-vid',
      kind: 'video',
      name: 'B-Roll Clip',
      mediaConfig: {
        assetId: 'asset-r2-vid',
        src: 'https://bucket.r2.cloudflarestorage.com/users/uid1/assets/clip-456.mp4?X-Amz-Signature=deadbeef',
        fit: 'cover',
      },
    },
    {
      ...project.scenes[0].layers[0],
      id: 'layer-legacy',
      kind: 'image',
      name: 'Legacy Sticker',
      mediaConfig: {
        assetId: 'asset-legacy-inline',
        src: 'data:image/png;base64,TEVHQUNZ',
        fit: 'contain',
      },
    },
  );

  project.audioTracks.push({
    id: 'aud-1',
    name: 'Voiceover',
    assetId: 'asset-r2-vid',
    src: 'blob:http://localhost:3000/audio',
    objectKey: 'users/uid1/assets/vo-789.wav',
    startMs: 0,
    durationMs: 4000,
    volume: 1,
    muted: false,
  });

  const sanitized = sanitizeMotionProjectForCloud(project);

  // R2-backed asset strips localUrl & duplicate dataUrl
  const r2Img = sanitized.assets.find(a => a.id === 'asset-r2-img')!;
  assert.equal(r2Img.objectKey, 'users/uid1/assets/photo-123.png');
  assert.equal(r2Img.localUrl, undefined);
  assert.equal(r2Img.dataUrl, undefined);

  // Legacy inline asset keeps dataUrl
  const legacy = sanitized.assets.find(a => a.id === 'asset-legacy-inline')!;
  assert.equal(legacy.dataUrl, 'data:image/png;base64,TEVHQUNZ');

  // Layer inherited objectKey from assetId and stripped ephemeral blob/signed src
  const layerImg = sanitized.scenes[0].layers.find(l => l.id === 'layer-r2-img')!;
  assert.equal(layerImg.mediaConfig?.objectKey, 'users/uid1/assets/photo-123.png');
  assert.equal(layerImg.mediaConfig?.src, undefined);

  const layerVid = sanitized.scenes[0].layers.find(l => l.id === 'layer-r2-vid')!;
  assert.equal(layerVid.mediaConfig?.objectKey, 'users/uid1/assets/clip-456.mp4');
  assert.equal(layerVid.mediaConfig?.src, undefined);

  // Legacy layer preserved inline data URL
  const layerLegacy = sanitized.scenes[0].layers.find(l => l.id === 'layer-legacy')!;
  assert.equal(layerLegacy.mediaConfig?.src, 'data:image/png;base64,TEVHQUNZ');

  // Audio track stripped blob URL and kept durable objectKey
  assert.equal(sanitized.audioTracks[0].objectKey, 'users/uid1/assets/vo-789.wav');
  assert.equal(sanitized.audioTracks[0].src, undefined);

  // Collected keys contain all 3 durable R2 keys
  const keys = collectMotionObjectKeys(sanitized).sort();
  assert.deepEqual(keys, [
    'users/uid1/assets/clip-456.mp4',
    'users/uid1/assets/photo-123.png',
    'users/uid1/assets/vo-789.wav',
  ]);
});

test('lookupMotionMediaFromCache prioritizes objectKey, then assetId, then src', () => {
  const cache = new Map<string, string>([
    ['users/u1/k1', 'by-key'],
    ['asset-1', 'by-asset'],
    ['https://example.com/a.png', 'by-src'],
  ]);
  assert.equal(lookupMotionMediaFromCache(cache, { objectKey: 'users/u1/k1', assetId: 'asset-1' }), 'by-key');
  assert.equal(lookupMotionMediaFromCache(cache, { objectKey: 'missing', assetId: 'asset-1' }), 'by-asset');
  assert.equal(lookupMotionMediaFromCache(cache, { src: 'https://example.com/a.png' }), 'by-src');
  assert.equal(lookupMotionMediaFromCache(cache, { src: 'missing' }), undefined);
});

test('sanitizeMotionProjectForCloud and collectMotionObjectKeys walk both active scenes and aspectVariants', () => {
  const project = createBlankMotionProject('motion-variant-sanitize-test');
  project.assets = [
    {
      id: 'asset-variant-img',
      name: 'hero.png',
      kind: 'image',
      mimeType: 'image/png',
      size: 64000,
      objectKey: 'users/uid1/assets/variant-hero.png',
      localUrl: 'blob:http://localhost:3000/variant-hero',
      createdAt: new Date().toISOString(),
    },
  ];
  const variantScene = {
    ...project.scenes[0],
    id: 'v-scene-1',
    layers: [
      {
        ...project.scenes[0].layers[0],
        id: 'variant-img-layer',
        kind: 'image' as const,
        mediaConfig: {
          assetId: 'asset-variant-img',
          src: 'blob:http://localhost:3000/variant-hero',
          fit: 'cover' as const,
        },
      },
      {
        ...project.scenes[0].layers[0],
        id: 'variant-signed-layer',
        kind: 'video' as const,
        mediaConfig: {
          objectKey: 'users/uid1/assets/variant-broll.mp4',
          src: 'https://bucket.r2.cloudflarestorage.com/users/uid1/assets/variant-broll.mp4?X-Amz-Signature=xyz',
          fit: 'cover' as const,
        },
      },
    ],
  };
  project.aspectVariants = {
    '16:9': {
      width: 1920,
      height: 1080,
      scenes: [variantScene],
    },
  };

  const sanitized = sanitizeMotionProjectForCloud(project);
  const vLayers = sanitized.aspectVariants?.['16:9']?.scenes[0].layers ?? [];
  assert.equal(vLayers[0].mediaConfig?.objectKey, 'users/uid1/assets/variant-hero.png');
  assert.equal(vLayers[0].mediaConfig?.src, undefined);
  assert.equal(vLayers[1].mediaConfig?.objectKey, 'users/uid1/assets/variant-broll.mp4');
  assert.equal(vLayers[1].mediaConfig?.src, undefined);

  const collected = collectMotionObjectKeys(sanitized).sort();
  assert.deepEqual(collected, [
    'users/uid1/assets/variant-broll.mp4',
    'users/uid1/assets/variant-hero.png',
  ]);
});

