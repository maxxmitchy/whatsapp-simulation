import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { createR2PresignedUrl, deleteR2Object, inspectR2Object } from './r2';

const enabled = process.env.RUN_R2_INTEGRATION_TEST === 'true';
const configured = Boolean(
  process.env.R2_ACCOUNT_ID &&
  process.env.R2_BUCKET_NAME &&
  process.env.R2_ACCESS_KEY_ID &&
  process.env.R2_SECRET_ACCESS_KEY,
);

test('round-trips and idempotently deletes an object in the configured private R2 bucket', { skip: !enabled }, async () => {
  assert.ok(configured, 'Set all R2 credentials before enabling the R2 integration test.');
  const objectKey = 'users/r2-integration/' + randomUUID() + '.png';
  const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0, 0, 0, 0, 0]);

  try {
    const uploaded = await fetch(createR2PresignedUrl('PUT', objectKey, 600), {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      body: bytes,
    });
    assert.equal(uploaded.status, 200, 'R2 must accept the signed upload');

    const metadata = await inspectR2Object(objectKey);
    assert.equal(metadata.status, 200, 'uploaded object must be visible to a signed HEAD request');
    assert.equal(Number(metadata.headers.get('content-length')), bytes.byteLength);
    assert.equal((metadata.headers.get('content-type') ?? '').split(';')[0], 'image/png');

    const downloaded = await fetch(createR2PresignedUrl('GET', objectKey, 60));
    assert.equal(downloaded.status, 200, 'private object must be retrievable using a signed GET URL');
    assert.deepEqual(new Uint8Array(await downloaded.arrayBuffer()), bytes);
  } finally {
    const deleted = await deleteR2Object(objectKey);
    assert.ok(deleted.ok || deleted.status === 404, 'cleanup must be safe even after a partial test failure');
  }

  const repeatedDelete = await deleteR2Object(objectKey);
  assert.equal(repeatedDelete.status, 404, 'deleting an already-removed object must be a safe retry');
});
