import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { createAssetReservation, deleteAssetRecord, listAllAssets, type AssetRecord } from './firestore';

test('runs asset reservation and collection-group enumeration against the Firestore emulator', {
  skip: process.env.RUN_FIRESTORE_EMULATOR_INTEGRATION !== 'true',
}, async () => {
  const originalEmulator = process.env.FIRESTORE_EMULATOR_HOST;
  const originalProject = process.env.FIREBASE_PROJECT_ID;
  const originalNodeEnv = process.env.NODE_ENV;
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';

  const ownerUid = 'asset-registry-emulator-test';
  const id = randomUUID();
  const asset: AssetRecord = {
    id,
    ownerUid,
    bucketKey: 'users/' + ownerUid + '/' + id + '.png',
    mediaType: 'image/png',
    byteSize: 1024,
    status: 'pending',
    createdAt: new Date().toISOString(),
    projectRefs: [],
  };

  try {
    const reservation = await createAssetReservation(asset, 1024 * 1024);
    assert.deepEqual(reservation, { created: true, usedBytes: 0 });

    const allAssets = await listAllAssets();
    assert.ok(allAssets.some(item => item.id === id && item.ownerUid === ownerUid));
  } finally {
    await deleteAssetRecord(ownerUid, id).catch(() => undefined);
    if (originalEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = originalEmulator;
    if (originalProject === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = originalProject;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }
});
