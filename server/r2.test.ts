import assert from 'node:assert/strict';
import test from 'node:test';
import { createR2PresignedUrl } from './r2';

process.env.R2_ACCOUNT_ID = 'test-account';
process.env.R2_BUCKET_NAME = 'studio-private';
process.env.R2_ACCESS_KEY_ID = 'test-access-key';
process.env.R2_SECRET_ACCESS_KEY = 'test-secret-key';
delete process.env.R2_S3_ENDPOINT;

test('creates a short-lived presigned PUT URL for an owner-scoped object', async () => {
  const result = new URL(
    await createR2PresignedUrl('PUT', 'users/user-123/image.png', 600),
  );

  assert.equal(result.hostname, 'test-account.r2.cloudflarestorage.com');
  assert.equal(result.pathname, '/studio-private/users/user-123/image.png');
  assert.equal(result.searchParams.get('X-Amz-Algorithm'), 'AWS4-HMAC-SHA256');
  assert.equal(result.searchParams.get('X-Amz-Expires'), '600');
  assert.ok(result.searchParams.has('X-Amz-Signature'));
  assert.ok(result.searchParams.has('X-Amz-Credential'));
});

test('supports separately signed GET URLs for private previews', async () => {
  const result = new URL(
    await createR2PresignedUrl('GET', 'users/user-456/photo.webp', 3600),
  );

  assert.equal(result.pathname, '/studio-private/users/user-456/photo.webp');
  assert.equal(result.searchParams.get('X-Amz-Expires'), '3600');
  assert.ok(result.searchParams.has('X-Amz-Signature'));
});

test('refuses to create presigned URLs when required R2 credentials are missing', async () => {
  const previous = process.env.R2_SECRET_ACCESS_KEY;
  delete process.env.R2_SECRET_ACCESS_KEY;

  try {
    await assert.rejects(
      createR2PresignedUrl('GET', 'users/user-123/file.png'),
      /R2_NOT_CONFIGURED/,
    );
  } finally {
    if (previous !== undefined) {
      process.env.R2_SECRET_ACCESS_KEY = previous;
    }
  }
});

test('allows R2_S3_ENDPOINT to be configured without R2_ACCOUNT_ID', async () => {
  const prevAccountId = process.env.R2_ACCOUNT_ID;
  const prevEndpoint = process.env.R2_S3_ENDPOINT;
  delete process.env.R2_ACCOUNT_ID;
  process.env.R2_S3_ENDPOINT = 'https://custom-r2.r2.cloudflarestorage.com';

  try {
    const result = new URL(
      await createR2PresignedUrl('GET', 'users/user-789/voice.webm', 300),
    );
    assert.equal(result.hostname, 'custom-r2.r2.cloudflarestorage.com');
    assert.equal(result.pathname, '/studio-private/users/user-789/voice.webm');
  } finally {
    if (prevAccountId !== undefined) process.env.R2_ACCOUNT_ID = prevAccountId;
    if (prevEndpoint !== undefined) {
      process.env.R2_S3_ENDPOINT = prevEndpoint;
    } else {
      delete process.env.R2_S3_ENDPOINT;
    }
  }
});
