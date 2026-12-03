import assert from 'node:assert/strict';
import test from 'node:test';
import { createR2PresignedUrl } from './r2';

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
