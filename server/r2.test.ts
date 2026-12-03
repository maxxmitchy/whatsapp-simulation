import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import test from 'node:test';
import { createR2PresignedUrl, inspectR2Object } from './r2';

process.env.R2_ACCOUNT_ID = 'test-account';
process.env.R2_BUCKET_NAME = 'studio-private';
process.env.R2_ACCESS_KEY_ID = 'test-access-key';
process.env.R2_SECRET_ACCESS_KEY = 'test-secret-key';
delete process.env.R2_S3_ENDPOINT;

test('creates a short-lived presigned PUT URL for an owner-scoped object', () => {
  const result = new URL(createR2PresignedUrl('PUT', 'users/user-123/image.png', 600));
  assert.equal(result.hostname, 'test-account.r2.cloudflarestorage.com');
  assert.equal(result.pathname, '/studio-private/users/user-123/image.png');
  assert.equal(result.searchParams.get('X-Amz-Algorithm'), 'AWS4-HMAC-SHA256');
  assert.equal(result.searchParams.get('X-Amz-Expires'), '600');
  assert.equal(result.searchParams.get('X-Amz-SignedHeaders'), 'host');
  assert.equal(result.searchParams.get('X-Amz-Signature')?.length, 64);
});

test('supports a separately signed GET URL for private previews', () => {
  const result = new URL(createR2PresignedUrl('GET', 'users/user-456/photo.webp', 3600));
  assert.equal(result.pathname, '/studio-private/users/user-456/photo.webp');
  assert.equal(result.searchParams.get('X-Amz-Expires'), '3600');
  assert.equal(result.searchParams.get('X-Amz-Signature')?.length, 64);
});

test('refuses to sign URLs when required R2 credentials are missing', () => {
  const previous = process.env.R2_SECRET_ACCESS_KEY;
  delete process.env.R2_SECRET_ACCESS_KEY;
  assert.throws(() => createR2PresignedUrl('GET', 'users/user-123/file.png'), /R2_NOT_CONFIGURED/);
  process.env.R2_SECRET_ACCESS_KEY = previous;
});


test('signs the R2 HEAD verification request with canonical headers in the correct order', async () => {
  const originalFetch = globalThis.fetch;
  let capturedUrl = '';
  let capturedHeaders: Headers | undefined;
  globalThis.fetch = async (input, init) => {
    capturedUrl = String(input);
    capturedHeaders = new Headers(init?.headers);
    return new Response(null, { status: 200, headers: { 'content-length': '42', 'content-type': 'image/png' } });
  };

  try {
    const response = await inspectR2Object('users/user-123/image.png');
    assert.equal(response.ok, true);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.ok(capturedHeaders);
  const url = new URL(capturedUrl);
  const amzDate = capturedHeaders.get('x-amz-date');
  assert.ok(amzDate);
  const shortDate = amzDate.slice(0, 8);
  const scope = shortDate + '/auto/s3/aws4_request';
  const payloadHash = 'UNSIGNED-PAYLOAD';
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalHeaders =
    'host:' + url.host + '\n' +
    'x-amz-content-sha256:' + payloadHash + '\n' +
    'x-amz-date:' + amzDate + '\n';
  const canonicalRequest =
    'HEAD\n' + url.pathname + '\n\n' + canonicalHeaders +
    signedHeaders + '\n' + payloadHash;
  const hash = (value: string) => createHash('sha256').update(value).digest('hex');
  const hmac = (key: Buffer | string, value: string) => createHmac('sha256', key).update(value).digest();
  const dateKey = hmac('AWS4test-secret-key', shortDate);
  const regionKey = hmac(dateKey, 'auto');
  const serviceKey = hmac(regionKey, 's3');
  const signingKey = hmac(serviceKey, 'aws4_request');
  const stringToSign = 'AWS4-HMAC-SHA256\n' + amzDate + '\n' + scope + '\n' + hash(canonicalRequest);
  const expectedSignature = createHmac('sha256', signingKey).update(stringToSign).digest('hex');
  assert.equal(
    capturedHeaders.get('authorization'),
    'AWS4-HMAC-SHA256 Credential=test-access-key/' + scope +
      ', SignedHeaders=' + signedHeaders + ', Signature=' + expectedSignature
  );
});


test('signs R2 DELETE requests so object removal is retry-safe', async () => {
  const originalFetch = globalThis.fetch;
  let capturedMethod = '';
  let capturedHeaders: Headers | undefined;
  globalThis.fetch = async (_input, init) => {
    capturedMethod = init?.method ?? '';
    capturedHeaders = new Headers(init?.headers);
    return new Response(null, { status: 204 });
  };

  try {
    const { deleteR2Object } = await import('./r2');
    const response = await deleteR2Object('users/user-123/asset.png');
    assert.equal(response.status, 204);
  } finally {
    globalThis.fetch = originalFetch;
  }

  assert.equal(capturedMethod, 'DELETE');
  assert.ok(capturedHeaders);
  assert.ok((capturedHeaders.get('authorization') ?? '').startsWith('AWS4-HMAC-SHA256 Credential=test-access-key/'));
  assert.equal(capturedHeaders.get('x-amz-content-sha256'), 'UNSIGNED-PAYLOAD');
  assert.ok(capturedHeaders.get('x-amz-date'));
});
