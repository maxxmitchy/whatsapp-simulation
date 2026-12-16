import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import {
  createR2PresignedUrl,
  deleteR2Object,
  inspectR2Object,
} from './r2';

const enabled = process.env.RUN_R2_INTEGRATION_TEST === 'true';
const configured = Boolean(
  process.env.R2_ACCOUNT_ID &&
  process.env.R2_BUCKET_NAME &&
  process.env.R2_ACCESS_KEY_ID &&
  process.env.R2_SECRET_ACCESS_KEY,
);

test(
  'round-trips and idempotently deletes an object in the configured private R2 bucket',
  { skip: !enabled },
  async () => {
    assert.ok(configured, 'Set all R2 credentials before enabling the R2 integration test.');

    const objectKey = 'users/r2-integration/' + randomUUID() + '.png';
    const bytes = new Uint8Array([
      137, 80, 78, 71, 13, 10, 26, 10,
      0, 0, 0, 0, 0, 0, 0, 0,
    ]);

    let operationError: unknown;
    let cleanupError: unknown;

    try {
      const uploadUrl = await createR2PresignedUrl('PUT', objectKey, 600);
      const uploaded = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/png' },
        body: bytes,
      });

      assert.equal(uploaded.status, 200, 'R2 must accept the signed upload');

      const metadata = await inspectR2Object(objectKey);
      assert.equal(metadata.status, 200, 'uploaded object must be visible to HEAD');
      assert.equal(Number(metadata.headers.get('content-length')), bytes.byteLength);
      assert.equal(
        (metadata.headers.get('content-type') ?? '').split(';')[0],
        'image/png',
      );

      const downloadUrl = await createR2PresignedUrl('GET', objectKey, 60);
      const downloaded = await fetch(downloadUrl);

      assert.equal(downloaded.status, 200, 'private object must be retrievable');
      assert.deepEqual(
        new Uint8Array(await downloaded.arrayBuffer()),
        bytes,
      );
    } catch (error) {
      operationError = error;
    }

    try {
      const deleted = await deleteR2Object(objectKey);
      assert.equal(deleted.status, 204, 'cleanup must succeed, including for absent objects');

      const repeatedDelete = await deleteR2Object(objectKey);
      assert.equal(repeatedDelete.status, 204, 'repeated deletion must be safe');
    } catch (error) {
      cleanupError = error;
    }

    if (operationError && cleanupError) {
      throw new AggregateError(
        [operationError, cleanupError],
        'R2 operation and cleanup both failed',
      );
    }

    if (operationError) throw operationError;
    if (cleanupError) throw cleanupError;
  },
);
