import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { createMotionProjectByPreset } from '../../src/lib/motion/motionProjectStorage';
import { motionProjectToProductionIr } from '../../src/lib/motion/engine/productionIr';
import { ProductionCheckpointStore } from './productionCheckpointStore';
import { buildProductionFinalExportProject, ProductionOrchestrator } from './productionOrchestrator';
import { DistributedProductionCoordinator, FirestoreCompatibleCasStore } from '../scalability/distributedJobCoordinator';
import type { QaReviewReport } from './independentQaReviewer';

function passedQa(projectId: string): QaReviewReport {
  return { reviewedAt: new Date().toISOString(), projectId, passed: true, score: 100, issues: [] };
}

function createAudioAwareIr() {
  const project = createMotionProjectByPreset('geo');
  project.audioTracks = [{
    id: 'music-main', name: 'Main score', startMs: 0, durationMs: 12_000,
    volume: 0.62, muted: false, role: 'music', bus: 'music', duckingDb: -12,
  }];
  return motionProjectToProductionIr(project);
}

test('integrated production run persists IR, checkpoints and QA per scene, reconciles every scene, and hands the complete audio-aware MotionProject to export', async () => {
  const coordinator = new DistributedProductionCoordinator(new FirestoreCompatibleCasStore());
  const checkpoints = new ProductionCheckpointStore();
  const submittedProjects: Array<{ scenes: number; audioTracks: number; audioTrackIds: string[] }> = [];
  let exportStatus: 'queued' | 'completed' = 'queued';
  let renderCount = 0;

  const orchestrator = new ProductionOrchestrator(coordinator, checkpoints, {
    r2Configured: () => true,
    persistIrSnapshot: async input => ({
      artifactUri: `r2://ir/${input.runId}/${input.revisionHash}.json`,
      objectKey: `ir/${input.runId}/${input.revisionHash}.json`,
      sha256: input.revisionHash, byteLength: JSON.stringify(input.ir).length, storageBackend: 'r2',
    }),
    renderScene: async input => {
      renderCount += 1;
      return { filePath: `/tmp/${input.sceneId}.mp4`, cleanup: async () => undefined };
    },
    reviewScene: async (_filePath, ir, sceneId) => passedQa(`${ir.projectId}:${sceneId}`),
    persistSceneArtifact: async input => ({
      artifactUri: `r2://scenes/${input.runId}/${input.sceneId}.mp4`,
      objectKey: `scenes/${input.runId}/${input.sceneId}.mp4`,
      sha256: createHash('sha256').update(`${input.runId}:${input.sceneId}`).digest('hex'),
      byteLength: 4096, storageBackend: 'r2',
    }),
    submitFinalExport: async input => {
      submittedProjects.push({
        scenes: input.project.scenes.length,
        audioTracks: input.project.audioTracks.length,
        audioTrackIds: input.project.audioTracks.map(track => track.id),
      });
      return { jobId: 'final-export-1' };
    },
    getExportJob: async (_userId, jobId) => ({ jobId, status: exportStatus, exportId: exportStatus === 'completed' ? 'export-1' : null }),
    getExportArtifact: async () => ({
      record: {
        exportId: 'export-1', userId: 'user-1', projectId: 'project-1', projectTitle: 'Audio aware production',
        studio: 'motion', objectKey: 'users/user-1/exports/export-1/video.mp4', thumbnailKey: null,
        storageBackend: 'r2', localFilePath: null, localThumbPath: null, fileSize: Buffer.byteLength('final-export'),
        durationSec: 12, width: 1920, height: 1080, fps: 30, codec: 'h264', audioCodec: 'aac',
        pixelFormat: 'yuv420p', bitrateBps: 12_000_000,
        checksumSha256: createHash('sha256').update('final-export').digest('hex'),
        validationStatus: 'passed', validationJson: '{}', createdAt: new Date().toISOString(),
      }, downloadUrl: 'https://r2.example/final.mp4', thumbnailUrl: null, localFilePath: null,
    }),
    downloadFinalArtifact: async (_objectKey, destination) => { await writeFile(destination, 'final-export'); return true; },
    reviewFinalArtifact: async () => passedQa('project-1'),
  });

  const ir = createAudioAwareIr();
  const result = await orchestrator.submitProductionJob({
    userId: 'user-1', ir, idempotencyKey: 'integrated-production-001', maxAttemptsPerScene: 2,
  });
  assert.equal(result.run.stage, 'assets-resolved');
  assert.equal(result.tasks.length, ir.scenes.length);
  assert.equal(result.deduplicated, false);

  for (let i = 0; i < ir.scenes.length; i += 1) {
    assert.equal(await orchestrator.processNextScene(`scene-worker-${i}`), true);
  }
  assert.equal(renderCount, ir.scenes.length);
  await Promise.all([orchestrator.finalizeReadyRuns('finalizer-A'), orchestrator.finalizeReadyRuns('finalizer-B')]);

  assert.equal(submittedProjects.length, 1, 'only one final export may be submitted when multiple workers reconcile the same completed run');
  assert.equal(submittedProjects[0].scenes, ir.scenes.length, 'final export receives every scene in the original order');
  assert.equal(submittedProjects[0].audioTracks, 1, 'scene workers may render visual-only clips, but final export receives the full audio timeline');
  assert.deepEqual(submittedProjects[0].audioTrackIds, ['music-main']);

  const queuedRun = await checkpoints.getRun(result.job.jobId);
  assert.ok(queuedRun?.exportJobId);
  assert.equal(Object.values(queuedRun!.sceneCheckpoints).every(scene => scene.status === 'completed' && scene.artifactUri && scene.artifactHash), true);
  assert.equal(Object.values(queuedRun!.sceneQaReports ?? {}).length, ir.scenes.length);
  assert.equal(queuedRun?.qaReport?.passed, true);

  exportStatus = 'completed';
  await orchestrator.finalizeReadyRuns();
  const finalRun = await checkpoints.getRun(result.job.jobId);
  assert.equal(finalRun?.stage, 'awaiting-approval');
  assert.equal(finalRun?.finalArtifact?.exportId, 'export-1');
  assert.equal(finalRun?.finalArtifact?.storageBackend, 'r2');
  assert.equal(finalRun?.qaReport?.passed, true);

  const status = await orchestrator.getJobStatus(result.job.jobId, 'user-1');
  assert.equal(status?.run.finalDownloadUrl, 'https://r2.example/final.mp4');
  assert.equal(status?.run.stage, 'awaiting-approval');
  assert.ok((status?.run.recentHistory.length ?? 0) > 0, 'status includes a bounded, readable recovery/audit timeline');
  const listed = await orchestrator.listJobStatuses('user-1', 10);
  assert.equal(listed.some(item => item.job.jobId === result.job.jobId), true);
  assert.equal((await orchestrator.listJobStatuses('another-user')).length, 0, 'job history is owner-scoped');
});

test('scene worker retries failed independent QA and never marks a failed render complete', async () => {
  const coordinator = new DistributedProductionCoordinator(new FirestoreCompatibleCasStore());
  const checkpoints = new ProductionCheckpointStore();
  let reviewAttempts = 0;
  const orchestrator = new ProductionOrchestrator(coordinator, checkpoints, {
    r2Configured: () => true,
    persistIrSnapshot: async input => ({ artifactUri: 'r2://ir', objectKey: 'ir', sha256: input.revisionHash, byteLength: 10, storageBackend: 'r2' }),
    renderScene: async input => ({ filePath: `/tmp/${input.sceneId}.mp4`, cleanup: async () => undefined }),
    reviewScene: async (_path, ir, sceneId) => {
      reviewAttempts += 1;
      return reviewAttempts === 1
        ? { ...passedQa(`${ir.projectId}:${sceneId}`), passed: false, score: 40, issues: [{ id: 'bad', category: 'media-integrity', severity: 'error', sceneId, autoFixable: false, code: 'CORRUPTED_MEDIA_CONTAINER', message: 'bad scene render', recommendedAction: 'retry' }] }
        : passedQa(`${ir.projectId}:${sceneId}`);
    },
    persistSceneArtifact: async input => ({ artifactUri: `r2://${input.sceneId}`, objectKey: input.sceneId, sha256: createHash('sha256').update(input.sceneId).digest('hex'), byteLength: 10, storageBackend: 'r2' }),
    submitFinalExport: async () => ({ jobId: 'should-not-queue-yet' }),
  });
  const ir = createAudioAwareIr();
  const result = await orchestrator.submitProductionJob({ userId: 'user-2', ir, idempotencyKey: 'retry-production-001', maxAttemptsPerScene: 2 });
  await orchestrator.processNextScene('retry-worker-1');
  const afterFailure = await checkpoints.getRun(result.job.jobId);
  assert.equal(afterFailure?.sceneCheckpoints[ir.scenes[0].id].status, 'pending');
  assert.equal(afterFailure?.sceneQaReports?.[ir.scenes[0].id]?.passed, false);

  await orchestrator.processNextScene('retry-worker-2');
  const afterRetry = await checkpoints.getRun(result.job.jobId);
  assert.equal(afterRetry?.sceneCheckpoints[ir.scenes[0].id].status, 'completed');
  assert.equal(afterRetry?.sceneQaReports?.[ir.scenes[0].id]?.passed, true);
  assert.equal(reviewAttempts, 2);
});


test('hosted Blender final export composes video layers for the layerless Last Broadcast project shell', () => {
  const project = createMotionProjectByPreset('last-broadcast');
  const ir = motionProjectToProductionIr(project);
  const checkpoints = new ProductionCheckpointStore();
  let run = checkpoints.createRun('last-broadcast-run', ir, 'test', 'user-1');
  for (const scene of ir.scenes) {
    const sha256 = createHash('sha256').update(scene.id).digest('hex');
    const artifactUri = `r2://users/user-1/production/last-broadcast-run/scenes/${run.revisionHash}/${scene.id}/${sha256}.mp4`;
    run = checkpoints.markSceneCompleted(run.runId, scene.id, sha256, 'test', artifactUri, 4096);
  }
  const finalProject = buildProductionFinalExportProject(run);
  assert.equal(finalProject.scenes.length, 12);
  assert.equal(finalProject.assets.length, 12);
  assert.ok(finalProject.scenes.every(scene => scene.layers.length === 1 && scene.layers[0].kind === 'video'));
  assert.ok(finalProject.scenes.every(scene => scene.layers[0].mediaConfig?.assetId === `blender-render-${scene.id}`));
  assert.ok(finalProject.assets.every(asset => asset.size === 4096), 'persisted byte lengths are carried into Motion Studio asset metadata');
});


test('hosted Blender final assembly rejects swapped shot metadata and reordered scene timelines', () => {
  const project = createMotionProjectByPreset('last-broadcast');
  const ir = motionProjectToProductionIr(project);
  const checkpoints = new ProductionCheckpointStore();
  let run = checkpoints.createRun('last-broadcast-order-check', ir, 'test', 'user-1');
  for (const scene of ir.scenes) {
    const sha256 = createHash('sha256').update(scene.id).digest('hex');
    const artifactUri = `r2://users/user-1/production/last-broadcast-order-check/scenes/${run.revisionHash}/${scene.id}/${sha256}.mp4`;
    run = checkpoints.markSceneCompleted(run.runId, scene.id, sha256, 'test', artifactUri, 4096);
  }
  const swapped = structuredClone(run);
  const first = swapped.ir.scenes[0];
  const second = swapped.ir.scenes[1];
  const firstMetadata = first.notes?.match(/\[motion-studio-shot:v1\] (\{[^\n]+\})/)?.[1];
  const secondMetadata = second.notes?.match(/\[motion-studio-shot:v1\] (\{[^\n]+\})/)?.[1];
  assert.ok(firstMetadata && secondMetadata);
  first.notes = first.notes!.replace(firstMetadata, secondMetadata);
  assert.throws(() => buildProductionFinalExportProject(swapped), /BLENDER_SHOT_METADATA_SOURCE_MISMATCH/);

  const reordered = structuredClone(run);
  [reordered.ir.scenes[0], reordered.ir.scenes[1]] = [reordered.ir.scenes[1], reordered.ir.scenes[0]];
  assert.throws(() => buildProductionFinalExportProject(reordered), /BLENDER_FINAL_SEQUENCE_SHOT_ORDER_MISMATCH/);
});


test('scene artifact checkpoints are idempotent for the same object and immutable until explicit invalidation', () => {
  const ir = createAudioAwareIr();
  const store = new ProductionCheckpointStore();
  let run = store.createRun('checkpoint-idempotency', ir, 'test', 'user-1');
  const sceneId = ir.scenes[0].id;
  const hash = createHash('sha256').update('artifact-a').digest('hex');
  const uri = 'r2://scenes/artifact-a.mp4';
  run = store.markSceneCompleted(run.runId, sceneId, hash, 'worker-a', uri, 4096);
  const historyCount = run.history.length;

  const replay = store.markSceneCompleted(run.runId, sceneId, hash, 'worker-recovery', uri, 4096);
  assert.equal(replay.sceneCheckpoints[sceneId].artifactHash, hash);
  assert.equal(replay.history.length, historyCount, 'replaying the exact checkpoint does not duplicate audit events');

  const otherHash = createHash('sha256').update('artifact-b').digest('hex');
  assert.throws(
    () => store.markSceneCompleted(run.runId, sceneId, otherHash, 'stale-worker', 'r2://scenes/artifact-b.mp4', 8192),
    /SCENE_ARTIFACT_ALREADY_CHECKPOINTED/,
  );
  assert.equal(store.getRun(run.runId)?.sceneCheckpoints[sceneId].artifactHash, hash);

  store.requestPartialSceneRerender(run.runId, [sceneId], 'Reviewer requested a new take.');
  const replacement = store.markSceneCompleted(run.runId, sceneId, otherHash, 'retry-worker', 'r2://scenes/artifact-b.mp4', 8192);
  assert.equal(replacement.sceneCheckpoints[sceneId].artifactHash, otherHash, 'explicit invalidation opens a new artifact revision');
});


test('worker recovery adopts a durable scene checkpoint when the prior lease expires before task completion', async () => {
  let nowMs = 1_700_000_000_000;
  class LeaseExpiryAfterCheckpointStore extends ProductionCheckpointStore {
    override markSceneCompleted(...args: Parameters<ProductionCheckpointStore['markSceneCompleted']>) {
      const saved = super.markSceneCompleted(...args);
      nowMs += 121_000; // Simulate process suspension after durable checkpoint, before task acknowledgement.
      return saved;
    }
  }
  const coordinator = new DistributedProductionCoordinator(new FirestoreCompatibleCasStore(), () => nowMs);
  const checkpoints = new LeaseExpiryAfterCheckpointStore();
  let renderCount = 0;
  const orchestrator = new ProductionOrchestrator(coordinator, checkpoints, {
    now: () => nowMs,
    r2Configured: () => true,
    persistIrSnapshot: async input => ({
      artifactUri: 'r2://ir/' + input.runId, objectKey: 'ir/' + input.runId,
      sha256: input.revisionHash, byteLength: 10, storageBackend: 'r2',
    }),
    renderScene: async input => {
      renderCount += 1;
      return { filePath: '/tmp/' + input.sceneId + '.mp4', cleanup: async () => undefined };
    },
    reviewScene: async (_path, ir, sceneId) => passedQa(ir.projectId + ':' + sceneId),
    persistSceneArtifact: async input => ({
      artifactUri: 'r2://scenes/' + input.sceneId,
      objectKey: 'scenes/' + input.sceneId,
      sha256: createHash('sha256').update(input.sceneId).digest('hex'),
      byteLength: 4096, storageBackend: 'r2',
    }),
  });
  const ir = createAudioAwareIr();
  const submitted = await orchestrator.submitProductionJob({
    userId: 'recovery-user', ir, idempotencyKey: 'checkpoint-before-ack-recovery',
  });

  assert.equal(await orchestrator.processNextScene('worker-before-suspension'), true);
  const afterSuspension = await checkpoints.getRun(submitted.job.jobId);
  const firstScene = ir.scenes[0];
  assert.equal(afterSuspension?.sceneCheckpoints[firstScene.id].status, 'completed');
  const firstTaskBeforeRecovery = (await coordinator.getTasksForParent(submitted.job.jobId)).find(task => task.sceneId === firstScene.id);
  assert.equal(firstTaskBeforeRecovery?.status, 'leased', 'the checkpoint survives even though the old worker never acknowledged its task');

  assert.equal(await orchestrator.processNextScene('worker-after-recovery'), true);
  const firstTaskAfterRecovery = (await coordinator.getTasksForParent(submitted.job.jobId)).find(task => task.sceneId === firstScene.id);
  assert.equal(firstTaskAfterRecovery?.status, 'completed');
  assert.equal(firstTaskAfterRecovery?.attempt, 2);
  assert.deepEqual(firstTaskAfterRecovery?.attemptHistory?.map(entry => entry.status), ['lease-expired', 'completed']);
  assert.equal(firstTaskAfterRecovery?.outputArtifactUri, afterSuspension?.sceneCheckpoints[firstScene.id].artifactUri);
  assert.equal(renderCount, 1, 'recovery adopts the persisted artifact instead of rendering the scene twice');
});


test('invalid persisted artifact metadata never poisons a scene checkpoint and remains retryable', async () => {
  const coordinator = new DistributedProductionCoordinator(new FirestoreCompatibleCasStore());
  const checkpoints = new ProductionCheckpointStore();
  let persistenceAttempts = 0;
  const orchestrator = new ProductionOrchestrator(coordinator, checkpoints, {
    r2Configured: () => true,
    persistIrSnapshot: async input => ({
      artifactUri: 'r2://ir/' + input.runId, objectKey: 'ir/' + input.runId,
      sha256: input.revisionHash, byteLength: 10, storageBackend: 'r2',
    }),
    renderScene: async input => ({ filePath: '/tmp/' + input.sceneId + '.mp4', cleanup: async () => undefined }),
    reviewScene: async (_path, ir, sceneId) => passedQa(ir.projectId + ':' + sceneId),
    persistSceneArtifact: async input => {
      persistenceAttempts += 1;
      return {
        artifactUri: 'r2://scenes/' + input.sceneId, objectKey: 'scenes/' + input.sceneId,
        sha256: persistenceAttempts === 1 ? 'invalid-hash' : createHash('sha256').update(input.sceneId).digest('hex'),
        byteLength: 4096, storageBackend: 'r2',
      };
    },
  });
  const ir = createAudioAwareIr();
  const submitted = await orchestrator.submitProductionJob({
    userId: 'artifact-validation-user', ir, idempotencyKey: 'invalid-artifact-metadata-retry',
    maxAttemptsPerScene: 2,
  });

  await orchestrator.processNextScene('invalid-metadata-worker');
  const afterInvalid = await checkpoints.getRun(submitted.job.jobId);
  assert.equal(afterInvalid?.sceneCheckpoints[ir.scenes[0].id].status, 'pending');
  assert.equal((await coordinator.getTasksForParent(submitted.job.jobId))[0].status, 'queued');

  await orchestrator.processNextScene('valid-metadata-retry-worker');
  const afterValid = await checkpoints.getRun(submitted.job.jobId);
  assert.equal(afterValid?.sceneCheckpoints[ir.scenes[0].id].status, 'completed');
  assert.match(afterValid?.sceneCheckpoints[ir.scenes[0].id].artifactHash ?? '', /^[a-f0-9]{64}$/);
  assert.equal(persistenceAttempts, 2);
});
