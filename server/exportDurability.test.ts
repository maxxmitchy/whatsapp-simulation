import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createBlankMotionProject } from '../src/lib/motion/motionTemplates';
import {
  cancelExportJob,
  createMotionRenderExportJob,
  getAuthorizedJobAsync,
  listAuthorizedExportsAsync,
  processNextClaimedExportJob,
  setAutoWorkerPausedForTest,
} from './exportJobs';
import {
  getExportDb,
  storeClaimNextQueuedJob,
  storeGetExportJobById,
  storeUpsertExportJob,
} from './exportStore';
import { shouldUseFirestoreExportStore } from './exportFirestoreStore';

test('durable export worker: atomic multi-instance claiming, crash/lease recovery, and cross-instance cancellation', async () => {
  const sandbox = await mkdtemp(join(tmpdir(), 'export-durability-test-'));
  const prevDb = process.env.EXPORT_STORE_DB_PATH;
  const prevData = process.env.EXPORT_DATA_DIR;
  const prevR2 = process.env.R2_BUCKET_NAME;
  const prevBackend = process.env.EXPORT_STORE_BACKEND;

  process.env.EXPORT_STORE_DB_PATH = join(sandbox, 'shared-durable.sqlite');
  process.env.EXPORT_DATA_DIR = join(sandbox, 'vault');
  process.env.EXPORT_STORE_BACKEND = 'sqlite';
  delete process.env.R2_BUCKET_NAME;
  getExportDb(process.env.EXPORT_STORE_DB_PATH);
  setAutoWorkerPausedForTest(true);

  try {
    // Create a valid 2D motion project (no Chromium-only features needed for durability test)
    const project = createBlankMotionProject('durability-motion-1');
    project.title = 'Durability & Recovery Test';
    project.width = 640;
    project.height = 360;
    project.fps = 24;
    project.scenes[0].durationMs = 1000;
    project.scenes[0].layers.push({
      id: 'txt-durable-1',
      name: 'Durable Title',
      kind: 'text',
      x: 50,
      y: 50,
      width: 60,
      height: 20,
      anchorX: 0.5,
      anchorY: 0.5,
      scaleX: 1,
      scaleY: 1,
      rotation: 0,
      opacity: 1,
      zIndex: 5,
      color: '#ffffff',
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      borderRadius: 0,
      shadow: { enabled: false, color: 'rgba(0,0,0,0.4)', blur: 0, offsetX: 0, offsetY: 0 },
      blur: 0,
      mask: 'none',
      blendMode: 'source-over',
      clipOverflow: false,
      visible: true,
      locked: false,
      startMs: 0,
      endMs: 1000,
      tracks: [
        {
          id: 'tr-move',
          property: 'x',
          keyframes: [
            { id: 'k1', timeMs: 0, value: 35, easing: 'linear' },
            { id: 'k2', timeMs: 1000, value: 65, easing: 'linear' },
          ],
        },
      ],
      textConfig: {
        content: 'MULTI INSTANCE RECOVERY',
        fontFamily: 'sans',
        fontSize: 32,
        fontWeight: 800,
        align: 'center',
        letterSpacing: 1,
        lineHeight: 1.2,
        revealMode: 'none',
        uppercase: true,
      },
    });

    // 1. Instance A enqueues job (auto-worker paused so we control claiming deterministically)
    const queued = await createMotionRenderExportJob({
      userId: 'durable-user-1',
      project,
      bitrateMbps: 12,
      idempotencyKey: 'durable-idem-1',
    });
    assert.equal(queued.status, 'queued');

    // 2. Two competing instances race to claim the same queued job -> ONLY ONE can claim it
    const [claimA, claimB] = await Promise.all([
      storeClaimNextQueuedJob('cloud-run-instance-a', 60_000),
      storeClaimNextQueuedJob('cloud-run-instance-b', 60_000),
    ]);
    const winners = [claimA, claimB].filter(Boolean);
    assert.equal(winners.length, 1, 'Exactly one worker instance must win the distributed lease');
    const winner = winners[0]!;
    assert.equal(winner.jobId, queued.jobId);

    // 3. Simulate instance crash: lease expires in the past while status is still 'rendering'
    const expiredLease = new Date(Date.now() - 5_000).toISOString();
    await storeUpsertExportJob({
      ...winner,
      status: 'rendering',
      workerId: 'crashed-instance-a',
      leaseExpiresAt: expiredLease,
    });

    // 4. Fresh recovery instance B reclaims the expired job, executes it, validates MP4, and saves to My Exports
    const recovered = await processNextClaimedExportJob({
      workerId: 'recovery-instance-b',
      leaseDurationMs: 60_000,
    });
    assert.equal(recovered.processed, true);
    assert.equal(recovered.jobId, queued.jobId);

    // 5. Verify completion + retryCount incremented by crash recovery + persistent export survives DB reopen
    const finished = await getAuthorizedJobAsync('durable-user-1', queued.jobId);
    assert.ok(finished);
    assert.equal(finished.status, 'completed', `Recovered job failed: ${finished.errorMessage}`);
    assert.equal(finished.retryCount, 1, 'Crash recovery must increment retryCount');
    assert.ok(finished.exportId);

    // Reopen SQLite handle to simulate a fresh Cloud Run container restart reading shared durable storage
    getExportDb(process.env.EXPORT_STORE_DB_PATH);
    const exportsAfterRestart = await listAuthorizedExportsAsync('durable-user-1');
    assert.equal(exportsAfterRestart.length, 1);
    assert.equal(exportsAfterRestart[0].exportId, finished.exportId);

    // 6. Cross-instance cancellation: cancel queued job via durable store -> worker skips it
    const queued2 = await createMotionRenderExportJob({
      userId: 'durable-user-1',
      project: { ...project, id: 'durability-motion-2' },
      bitrateMbps: 12,
      idempotencyKey: 'durable-idem-2',
    });
    const cancelled = await cancelExportJob('durable-user-1', queued2.jobId);
    assert.ok(cancelled);
    assert.equal(cancelled.status, 'cancelled');

    const postCancelClaim = await storeClaimNextQueuedJob('instance-c', 60_000);
    assert.equal(postCancelClaim, null, 'Cancelled jobs must never be claimed by another worker');

    const stored2 = await storeGetExportJobById(queued2.jobId);
    assert.equal(stored2?.status, 'cancelled');
  } finally {
    setAutoWorkerPausedForTest(false);
    if (prevDb === undefined) delete process.env.EXPORT_STORE_DB_PATH;
    else process.env.EXPORT_STORE_DB_PATH = prevDb;
    if (prevData === undefined) delete process.env.EXPORT_DATA_DIR;
    else process.env.EXPORT_DATA_DIR = prevData;
    if (prevR2 !== undefined) process.env.R2_BUCKET_NAME = prevR2;
    if (prevBackend === undefined) delete process.env.EXPORT_STORE_BACKEND;
    else process.env.EXPORT_STORE_BACKEND = prevBackend;
    await rm(sandbox, { recursive: true, force: true }).catch(() => undefined);
  }
});

test('unified FFmpeg concurrency coordinator gates both legacy sync MP4 and background workers', async () => {
  const { acquireFfmpegSlot, getActiveFfmpegSlots, tryAcquireFfmpegSlot } = await import('./ffmpegConcurrency');

  assert.equal(getActiveFfmpegSlots(), 0);
  const releaseBg = await acquireFfmpegSlot();
  assert.equal(getActiveFfmpegSlots(), 1);

  // Legacy /api/exports/mp4 non-blocking tryAcquire must return null while background worker holds slot
  const legacySlot = tryAcquireFfmpegSlot();
  assert.equal(legacySlot, null);

  // A second queued background worker must wait until releaseBg() is called
  let secondAcquired = false;
  const secondPromise = acquireFfmpegSlot().then(rel => {
    secondAcquired = true;
    return rel;
  });
  await new Promise(r => setTimeout(r, 25));
  assert.equal(secondAcquired, false);

  releaseBg();
  const releaseSecond = await secondPromise;
  assert.equal(secondAcquired, true);
  assert.equal(getActiveFfmpegSlots(), 1);
  releaseSecond();
  assert.equal(getActiveFfmpegSlots(), 0);
});

test('hosted development containers keep export metadata local unless Firestore is explicitly selected', () => {
  const previous = {
    NODE_ENV: process.env.NODE_ENV,
    K_SERVICE: process.env.K_SERVICE,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    GOOGLE_CLOUD_PROJECT: process.env.GOOGLE_CLOUD_PROJECT,
    EXPORT_STORE_BACKEND: process.env.EXPORT_STORE_BACKEND,
    FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST,
  };
  try {
    process.env.NODE_ENV = 'development';
    process.env.K_SERVICE = 'hosted-applet-dev';
    process.env.FIREBASE_PROJECT_ID = 'demo-applet-project';
    delete process.env.GOOGLE_CLOUD_PROJECT;
    delete process.env.EXPORT_STORE_BACKEND;
    delete process.env.FIRESTORE_EMULATOR_HOST;
    assert.equal(shouldUseFirestoreExportStore(), false);

    process.env.EXPORT_STORE_BACKEND = 'firestore';
    assert.equal(shouldUseFirestoreExportStore(), true);

    process.env.EXPORT_STORE_BACKEND = 'sqlite';
    process.env.NODE_ENV = 'production';
    assert.equal(shouldUseFirestoreExportStore(), false);

    delete process.env.EXPORT_STORE_BACKEND;
    assert.equal(shouldUseFirestoreExportStore(), true);
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
