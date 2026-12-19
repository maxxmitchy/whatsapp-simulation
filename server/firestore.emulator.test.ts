import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { createAssetReservation, deleteAssetRecord, listAllAssets, type AssetRecord } from './firestore';
import { createMotionProjectByPreset } from '../src/lib/motion/motionProjectStorage';
import { motionProjectToProductionIr } from '../src/lib/motion/engine/productionIr';
import { FirestoreProductionCheckpointStore } from './autonomous/productionCheckpointStore';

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


test('production checkpoint lifecycle persists scene QA, ordered artifact references, final export and approval in Firestore', {
  skip: process.env.RUN_FIRESTORE_EMULATOR_INTEGRATION !== 'true',
}, async () => {
  const originalEmulator = process.env.FIRESTORE_EMULATOR_HOST;
  const originalProject = process.env.FIREBASE_PROJECT_ID;
  const originalNodeEnv = process.env.NODE_ENV;
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';
  const store = new FirestoreProductionCheckpointStore();
  const runId = `production-checkpoint-${randomUUID()}`;
  const ir = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
  const ownerUserId = `checkpoint-owner-${randomUUID()}`;
  const qa = { reviewedAt: new Date().toISOString(), projectId: ir.projectId, passed: true, score: 100, issues: [] };

  try {
    const created = await store.createRun(runId, ir, ownerUserId, ownerUserId);
    assert.equal(created.ownerUserId, ownerUserId);
    assert.equal((await store.getRun(runId))?.revisionHash, created.revisionHash);

    for (const scene of ir.scenes) {
      const hash = 'a'.repeat(64);
      const artifactUri = `r2://users/${ownerUserId}/${runId}/${scene.id}.mp4`;
      await store.saveSceneQaReport(runId, scene.id, { ...qa, projectId: `${ir.projectId}:${scene.id}` });
      await store.markSceneCompleted(runId, scene.id, hash, 'emulator-scene-worker', artifactUri);
    }
    const pending = await store.listRunsPendingFinalExport();
    assert.ok(pending.some(run => run.runId === runId && run.ownerUserId === ownerUserId));
    const leaseClaims = await Promise.all([
      store.claimFinalExport(runId, 'emulator-finalizer-a'),
      store.claimFinalExport(runId, 'emulator-finalizer-b'),
    ]);
    assert.equal(leaseClaims.filter(Boolean).length, 1, 'Firestore CAS must grant the final export lease to exactly one worker');
    const leaseOwner = leaseClaims[0] ? 'emulator-finalizer-a' : 'emulator-finalizer-b';
    await store.saveQaReport(runId, qa, 'emulator-independent-qa');
    await store.attachExportJob(runId, `export-${randomUUID()}`, 'emulator-production-orchestrator', leaseOwner);
    const artifact = {
      exportId: `export-id-${randomUUID()}`, objectKey: `users/${ownerUserId}/${runId}/final.mp4`,
      storageBackend: 'r2' as const, sha256: 'b'.repeat(64), fileSize: 1024, durationSec: 12,
      width: 1920, height: 1080, fps: 30, audioCodec: 'aac', createdAt: new Date().toISOString(),
    };
    await store.recordFinalArtifact(runId, artifact);
    const approved = await store.approveRun(runId, ownerUserId, 'Firestore emulator lifecycle verification');
    assert.equal(approved.stage, 'approved');
    assert.equal(approved.approved, true);
    assert.deepEqual(approved.finalArtifact, artifact);
    assert.equal(approved.ir.approvalState.status, 'approved');
    await assert.rejects(() => store.saveQaReport(runId, qa), /APPROVED_OUTPUT_IMMUTABLE/);
  } finally {
    if (originalEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = originalEmulator;
    if (originalProject === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = originalProject;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }
});
