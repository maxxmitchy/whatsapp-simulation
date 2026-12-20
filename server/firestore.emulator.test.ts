import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { createAssetReservation, deleteAssetRecord, listAllAssets, type AssetRecord } from './firestore';
import { createMotionProjectByPreset } from '../src/lib/motion/motionProjectStorage';
import { motionProjectToProductionIr } from '../src/lib/motion/engine/productionIr';
import { FirestoreProductionCheckpointStore } from './autonomous/productionCheckpointStore';
import { ProductionOrchestrator } from './autonomous/productionOrchestrator';
import { DistributedProductionCoordinator, FirestoreCasStore } from './scalability/distributedJobCoordinator';
import { fsGetServerRecord, fsSaveServerRecordCAS } from './exportFirestoreStore';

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
    const normalizedPathId = randomUUID();
    assert.equal(await fsSaveServerRecordCAS('serverPathNormalization', normalizedPathId, { ownerUid, marker: 'leading-slash-normalized' }, null), true);
    assert.equal((await fsGetServerRecord<{ marker: string }>('serverPathNormalization', normalizedPathId))?.value.marker, 'leading-slash-normalized');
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


test('Firestore production orchestration survives process replacement, worker lease expiry and failures, and elects one final exporter', {
  skip: process.env.RUN_FIRESTORE_EMULATOR_INTEGRATION !== 'true',
}, async () => {
  const originalEmulator = process.env.FIRESTORE_EMULATOR_HOST;
  const originalProject = process.env.FIREBASE_PROJECT_ID;
  const originalNodeEnv = process.env.NODE_ENV;
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8085';
  process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'demo-conversation-studio';
  process.env.NODE_ENV = 'test';

  const userId = `production-recovery-owner-${randomUUID()}`;
  const idempotencyKey = `production-recovery-${randomUUID()}`;
  const ir = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
  let nowMs = 1_800_000_000_000;
  let finalExportSubmissions = 0;
  const dependencies = {
    r2Configured: () => true,
    persistIrSnapshot: async (input: { runId: string; userId: string; ir: typeof ir; revisionHash: string }) => ({
      artifactUri: `r2://ir/${input.runId}/${input.revisionHash}.json`, objectKey: `ir/${input.runId}/${input.revisionHash}.json`,
      sha256: input.revisionHash, byteLength: 1024, storageBackend: 'r2' as const,
    }),
    persistSceneArtifact: async (input: { runId: string; userId: string; sceneId: string; revisionHash: string; filePath: string }) => ({
      artifactUri: `r2://scenes/${input.runId}/${input.revisionHash}/${input.sceneId}.mp4`,
      objectKey: `scenes/${input.runId}/${input.revisionHash}/${input.sceneId}.mp4`,
      sha256: 'a'.repeat(64), byteLength: 4096, storageBackend: 'r2' as const,
    }),
    submitFinalExport: async () => {
      finalExportSubmissions += 1;
      return { jobId: 'firestore-recovery-final-export' };
    },
    getExportJob: async (_owner: string, jobId: string) => ({ jobId, status: 'queued' as const, exportId: null }),
  };

  try {
    // Process A creates the job and writes its IR and scene checkpoints to Firestore.
    const coordinatorA = new DistributedProductionCoordinator(new FirestoreCasStore(), () => nowMs);
    const checkpointA = new FirestoreProductionCheckpointStore();
    const processA = new ProductionOrchestrator(coordinatorA, checkpointA, dependencies);
    const submitted = await processA.submitProductionJob({ userId, ir, idempotencyKey, maxAttemptsPerScene: 4 });
    assert.equal(submitted.deduplicated, false);

    // Simulate process death after a task lease is persisted but before any artifact is committed.
    const crashedTask = await coordinatorA.claimNextTask('process-a-crashed', 1_000);
    assert.ok(crashedTask);
    nowMs += 1_001;

    // A fresh process constructs fresh Firestore adapters and reclaims the expired lease.
    const coordinatorB = new DistributedProductionCoordinator(new FirestoreCasStore(), () => nowMs);
    const checkpointB = new FirestoreProductionCheckpointStore();
    const reclaimedTask = await coordinatorB.claimNextTask('process-b-recovery', 5_000);
    assert.equal(reclaimedTask?.taskId, crashedTask.taskId);
    assert.equal(reclaimedTask?.attempt, 2);
    assert.deepEqual(reclaimedTask?.attemptHistory?.map(entry => entry.status), ['lease-expired', 'running']);
    assert.equal(await coordinatorB.completeTask(crashedTask.taskId, 'process-a-crashed', {
      artifactUri: 'r2://stale/scene.mp4', sha256: 'b'.repeat(64),
    }), false, 'a stale process must not publish after lease ownership changes');

    // Inject a worker failure on the replacement process and prove it remains retryable with history.
    assert.equal(await coordinatorB.failTask(reclaimedTask!.taskId, 'process-b-recovery', 'SIMULATED_WORKER_FAILURE'), true);
    const afterFailure = await new FirestoreProductionCheckpointStore().getRun(submitted.job.jobId);
    assert.ok(afterFailure, 'checkpoint must be visible from a fresh store instance');
    const failedTask = await coordinatorB.getTasksForParent(submitted.job.jobId).then(tasks => tasks.find(task => task.taskId === reclaimedTask!.taskId));
    assert.equal(failedTask?.status, 'queued');
    assert.deepEqual(failedTask?.attemptHistory?.map(entry => entry.status), ['lease-expired', 'failed']);
    assert.equal(failedTask?.errorMessage, 'SIMULATED_WORKER_FAILURE');

    // A third process completes all scenes; every scene result and QA report is persisted before finalization.
    const coordinatorC = new DistributedProductionCoordinator(new FirestoreCasStore(), () => nowMs);
    for (let index = 0; index < ir.scenes.length; index += 1) {
      const task = await coordinatorC.claimNextTask(`process-c-scene-${index}`, 5_000);
      assert.ok(task, `expected a claimable scene task at index ${index}`);
      const scene = ir.scenes.find(item => item.id === task.sceneId)!;
      const artifactUri = `r2://recovered/${submitted.job.jobId}/${scene.id}.mp4`;
      const qa = { reviewedAt: new Date().toISOString(), projectId: `${ir.projectId}:${scene.id}`, passed: true, score: 100, issues: [] };
      await checkpointB.saveSceneQaReport(submitted.job.jobId, scene.id, qa, task.workerId ?? 'process-c');
      await checkpointB.markSceneCompleted(submitted.job.jobId, scene.id, 'a'.repeat(64), task.workerId ?? 'process-c', artifactUri);
      assert.equal(await coordinatorC.completeTask(task.taskId, task.workerId!, { artifactUri, sha256: 'a'.repeat(64) }), true);
    }

    // Two independent finalizer processes race. Firestore's durable lease elects exactly one.
    const finalizerA = new ProductionOrchestrator(new DistributedProductionCoordinator(new FirestoreCasStore(), () => nowMs), new FirestoreProductionCheckpointStore(), dependencies);
    const finalizerB = new ProductionOrchestrator(new DistributedProductionCoordinator(new FirestoreCasStore(), () => nowMs), new FirestoreProductionCheckpointStore(), dependencies);
    await Promise.all([finalizerA.finalizeReadyRuns('finalizer-a'), finalizerB.finalizeReadyRuns('finalizer-b')]);
    assert.equal(finalExportSubmissions, 1, 'competing finalizers must submit exactly one final export');

    // A fourth process reads the persisted state and audit history; access remains owner-scoped.
    const processD = new ProductionOrchestrator(new DistributedProductionCoordinator(new FirestoreCasStore(), () => nowMs), new FirestoreProductionCheckpointStore(), dependencies);
    const status = await processD.getJobStatus(submitted.job.jobId, userId);
    assert.ok(status);
    assert.equal(status.run.exportJobId, 'firestore-recovery-final-export');
    assert.equal(status.run.stage, 'qa-reviewed');
    assert.equal(status.tasks.length, ir.scenes.length);
    assert.deepEqual(status.tasks[0].attemptHistory?.map(entry => entry.status), ['lease-expired', 'failed', 'completed']);
    assert.ok(status.run.recentHistory.length > 0);
    const listed = await processD.listJobStatuses(userId, 10);
    assert.equal(listed.some(item => item.job.jobId === submitted.job.jobId), true);
    assert.equal((await processD.listJobStatuses(`${userId}-other`, 10)).length, 0);
    assert.equal(await processD.getJobStatus(submitted.job.jobId, `${userId}-other`), null);
  } finally {
    if (originalEmulator === undefined) delete process.env.FIRESTORE_EMULATOR_HOST;
    else process.env.FIRESTORE_EMULATOR_HOST = originalEmulator;
    if (originalProject === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = originalProject;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }
});
