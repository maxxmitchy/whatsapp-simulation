import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMp4AuthHeaders, isValidMp4Payload } from './videoExport';

test('isValidMp4Payload accepts valid ISO BMFF ftyp MP4 headers and rejects invalid payloads', () => {
  const validMp4 = new Uint8Array([
    0x00, 0x00, 0x00, 0x20,
    0x66, 0x74, 0x79, 0x70, // ftyp
    0x69, 0x73, 0x6f, 0x6d, // isom
    0x00, 0x00, 0x02, 0x00,
  ]);
  assert.equal(isValidMp4Payload(validMp4), true);

  // Empty, truncated, HTML, and JSON responses must be rejected.
  assert.equal(isValidMp4Payload(new Uint8Array([])), false);
  assert.equal(isValidMp4Payload(new Uint8Array([0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70])), false);
  assert.equal(isValidMp4Payload(new TextEncoder().encode('<!doctype html><html></html>')), false);
  assert.equal(isValidMp4Payload(new TextEncoder().encode('{"error":"MP4_FAILED"}')), false);
});

test('buildMp4AuthHeaders avoids Authorization Bearer collision on same-origin and *.run.app hosts', () => {
  const sameOriginHeaders = buildMp4AuthHeaders(
    'firebase-jwt-token',
    20,
    '/api/exports/mp4',
    'ais-dev-example.europe-west2.run.app',
  );
  assert.equal(sameOriginHeaders['X-Firebase-Id-Token'], 'firebase-jwt-token');
  assert.equal(sameOriginHeaders.Authorization, undefined);
  assert.equal(sameOriginHeaders['Content-Type'], 'video/webm');
  assert.equal(sameOriginHeaders['X-Export-Bitrate-Mbps'], '20');

  const runAppFullUrlHeaders = buildMp4AuthHeaders(
    'firebase-jwt-token',
    12,
    'https://api-service.europe-west2.run.app/api/exports/mp4',
    'example.com',
  );
  assert.equal(runAppFullUrlHeaders['X-Firebase-Id-Token'], 'firebase-jwt-token');
  assert.equal(runAppFullUrlHeaders.Authorization, undefined);

  const externalHostHeaders = buildMp4AuthHeaders(
    'firebase-jwt-token',
    30,
    'https://api.customdomain.example/api/exports/mp4',
    'app.customdomain.example',
  );
  assert.equal(externalHostHeaders['X-Firebase-Id-Token'], 'firebase-jwt-token');
  assert.equal(externalHostHeaders.Authorization, 'Bearer firebase-jwt-token');
});



test('MP4 conversion timeout is long enough for server-side encoding and is finite', async () => {
  const source = await import('node:fs/promises').then(fs => fs.readFile(new URL('./videoExport.ts', import.meta.url), 'utf8'));
  assert.match(source, /MP4_CONVERSION_TIMEOUT_MS = 16 \* 60 \* 1000/);
  assert.match(source, /signal: controller\.signal/);
  assert.match(source, /clearTimeout\(timeout\)/);
});
