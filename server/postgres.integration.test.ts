import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { closePostgresPool, getPostgresPool, PostgresCasStore } from './postgresStore';
import { PostgresProductionCheckpointStore } from './postgresProductionCheckpointStore';
import { PostgresProductionArtifactStore } from './postgresProductionArtifactStore';
import { createMotionProjectByPreset } from '../src/lib/motion/motionProjectStorage';
import { motionProjectToProductionIr } from '../src/lib/motion/engine/productionIr';
import type { DistributedParentJob, SceneWorkerTask } from './scalability/distributedJobCoordinator';

const enabled = Boolean(process.env.DATABASE_URL);
const store = new PostgresCasStore();

function records() {
  const suffix = randomUUID();
  const now = Date.now();
  const job: DistributedParentJob = {
    jobId: `pg-it-${suffix}`, userId: `user-${suffix}`, projectId: `project-${suffix}`,
    idempotencyKey: `key-${suffix}`, status: 'queued', sceneIds: ['scene-0'],
    taskIds: [`pg-task-${suffix}`], cancelRequestedAtMs: null,
    createdAtMs: now, updatedAtMs: now, version: 0,
  };
  const task: SceneWorkerTask = {
    taskId: job.taskIds[0], parentJobId: job.jobId, userId: job.userId,
    projectId: job.projectId, sceneId: 'scene-0', sceneIndex: 0, status: 'queued',
    workerId: null, leaseExpiresAtMs: null, attempt: 0, maxAttempts: 3,
    progressPercent: 0, version: 0, createdAtMs: now, updatedAtMs: now,
  };
  return { job, task };
}

test('PostgreSQL production coordinator integration', { skip: !enabled }, async t => {
  await getPostgresPool().query('SELECT 1');
  t.after(async () => { await closePostgresPool(); });

  await t.test('atomic submission rolls back parent, tasks and event on a task insert failure', async () => {
    const { job, task } = records();
    const invalid = { ...task, taskId: task.taskId, sceneIndex: 1, sceneId: 'scene-1' };
    await assert.rejects(store.createJobWithTasks(job, [task, invalid]));
    assert.equal(await store.getParentJob(job.jobId), null);
    const count = await getPostgresPool().query(
      'SELECT COUNT(*)::int AS count FROM production_events WHERE aggregate_id=$1',
      [job.jobId],
    );
    assert.equal(count.rows[0].count, 0);
  });

  await t.test('optimistic CAS allows exactly one concurrent lease writer', async () => {
    const { job, task } = records();
    assert.equal(await store.createJobWithTasks(job, [task]), true);
    const current = await store.getTask(task.taskId);
    assert.ok(current);
    const writes = await Promise.all([
      store.saveTask({ ...current, status: 'leased', workerId: 'worker-a', leaseExpiresAtMs: Date.now() + 60_000 }, current.version),
      store.saveTask({ ...current, status: 'leased', workerId: 'worker-b', leaseExpiresAtMs: Date.now() + 60_000 }, current.version),
    ]);
    assert.equal(writes.filter(Boolean).length, 1);
    const persisted = await store.getTask(task.taskId);
    assert.ok(persisted?.workerId === 'worker-a' || persisted?.workerId === 'worker-b');
  });

  await t.test('expired leases are claimable and terminal tasks remain visible after restart', async () => {
    const { job, task } = records();
    assert.equal(await store.createJobWithTasks(job, [{ ...task, status: 'completed', progressPercent: 100 }]), true);
    const visible = await store.listAllTasks();
    assert.ok(visible.some(item => item.taskId === task.taskId && item.status === 'completed'));

    const leaseRecords = records();
    assert.equal(await store.createJobWithTasks(leaseRecords.job, [leaseRecords.task]), true);
    const current = await store.getTask(leaseRecords.task.taskId);
    assert.ok(current);
    assert.equal(await store.saveTask({
      ...current, status: 'leased', workerId: 'crashed-worker',
      leaseExpiresAtMs: Date.now() - 1, attempt: 1,
    }, current.version), true);
    assert.ok((await store.listClaimableTasks()).some(item => item.taskId === leaseRecords.task.taskId));

    await closePostgresPool();
    const reopened = new PostgresCasStore();
    const recovered = await reopened.getTask(leaseRecords.task.taskId);
    assert.equal(recovered?.workerId, 'crashed-worker');
    assert.equal(recovered?.status, 'leased');
    assert.equal(recovered?.leaseExpiresAtMs !== null && recovered!.leaseExpiresAtMs! < Date.now(), true);
  });
  await t.test('checkpoint payload, artifact metadata, audit events and cancellation survive reconnect', async () => {
    const runId = `pg-run-${randomUUID()}`;
    const ir = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
    const checkpoints = new PostgresProductionCheckpointStore();
    const created = await checkpoints.createRun(runId, ir, 'integration-test', 'integration-user');
    assert.equal(created.runId, runId);
    const sceneId = ir.scenes[0].id;
    await checkpoints.markSceneCompleted(runId, sceneId, 'sha256-test', 'integration-worker', 'r2://test/scene.mp4', 4096);

    await closePostgresPool();
    const reopened = new PostgresProductionCheckpointStore();
    const recovered = await reopened.getRun(runId);
    assert.equal(recovered?.sceneCheckpoints[sceneId].status, 'completed');
    assert.equal(recovered?.sceneCheckpoints[sceneId].artifactUri, 'r2://test/scene.mp4');
    assert.equal(recovered?.sceneCheckpoints[sceneId].artifactByteLength, 4096);
    assert.ok((recovered?.history.length ?? 0) >= 2);

    const events = await getPostgresPool().query(
      "SELECT event_type FROM production_events WHERE aggregate_type='run' AND aggregate_id=$1 ORDER BY event_id",
      [runId],
    );
    assert.deepEqual(events.rows.map(row => row.event_type), ['run-created', `scene-completed:${sceneId}`]);

    await reopened.cancelRun(runId, 'integration-test', 'test cancellation');
    await closePostgresPool();
    assert.equal((await new PostgresProductionCheckpointStore().getRun(runId))?.stage, 'cancelled');
    await closePostgresPool();
  });

  await t.test('final export lease is exclusive, expires safely, and gates export-job attachment', async () => {
    const runId = `pg-export-lease-${randomUUID()}`;
    const ir = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
    const checkpoints = new PostgresProductionCheckpointStore();
    await checkpoints.createRun(runId, ir, 'integration-test', 'integration-user');

    assert.equal(await checkpoints.claimFinalExport(runId, 'export-worker-a', 60_000), true);
    assert.equal(await checkpoints.claimFinalExport(runId, 'export-worker-b', 60_000), false);
    await assert.rejects(
      checkpoints.attachExportJob(runId, 'export-job-without-owner', 'integration-test', ''),
      /FINAL_EXPORT_LEASE_NOT_OWNED/,
    );

    const expiredAt = Date.now() - 1;
    await getPostgresPool().query(
      `UPDATE production_runs
       SET export_lease_expires_at_ms=$1,
           payload=jsonb_set(payload, '{exportLeaseExpiresAtMs}', to_jsonb($1::bigint))
       WHERE run_id=$2`,
      [expiredAt, runId],
    );
    await assert.rejects(
      checkpoints.attachExportJob(runId, 'export-job-expired-owner', 'integration-test', 'export-worker-a'),
      /FINAL_EXPORT_LEASE_NOT_OWNED/,
    );
    assert.equal(await checkpoints.claimFinalExport(runId, 'export-worker-b', 60_000), true);
    await assert.rejects(
      checkpoints.attachExportJob(runId, 'export-job-wrong-owner', 'integration-test', 'export-worker-a'),
      /FINAL_EXPORT_LEASE_NOT_OWNED/,
    );
    const attached = await checkpoints.attachExportJob(runId, 'export-job-b', 'integration-test', 'export-worker-b');
    assert.equal(attached.exportJobId, 'export-job-b');
    assert.equal(attached.exportLeaseOwner, undefined);
  });

  await t.test('passed QA and final artifact are required for approval; approved output is immutable', async () => {
    const runId = `pg-approval-${randomUUID()}`;
    const ir = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
    const checkpoints = new PostgresProductionCheckpointStore();
    await checkpoints.createRun(runId, ir, 'integration-test', 'integration-user');
    for (const scene of ir.scenes) {
      await checkpoints.markSceneCompleted(runId, scene.id, `hash-${scene.id}`, 'integration-worker');
    }
    const report = {
      reviewedAt: new Date().toISOString(), projectId: ir.projectId,
      passed: true, score: 100, issues: [],
    };
    await checkpoints.saveQaReport(runId, report, 'integration-qa');
    await checkpoints.saveStageCheckpoint(runId, 'qa-reviewed', ir, 'integration-qa');
    const artifact = {
      exportId: `export-${runId}`, objectKey: `production/${runId}/final.mp4`,
      storageBackend: 'r2' as const, sha256: 'a'.repeat(64), fileSize: 4096,
      durationSec: 30, width: 1920, height: 1080, fps: 30,
      audioCodec: 'aac', createdAt: new Date().toISOString(),
    };
    const ready = await checkpoints.recordFinalArtifact(runId, artifact, 'integration-export');
    assert.equal(ready.stage, 'awaiting-approval');
    const approved = await checkpoints.approveRun(runId, 'reviewer-1', 'Integration approval');
    assert.equal(approved.approved, true);
    assert.equal(approved.stage, 'approved');
    assert.equal(approved.approvedBy, 'reviewer-1');
    await assert.rejects(
      checkpoints.saveQaReport(runId, report, 'late-qa'),
      /APPROVED_OUTPUT_IMMUTABLE/,
    );
    await assert.rejects(
      checkpoints.requestPartialSceneRerender(runId, [ir.scenes[0].id], 'late change'),
      /APPROVED_OUTPUT_IMMUTABLE/,
    );
  });

  await t.test('partial scene rerender invalidates only the requested scene checkpoints', async () => {
    const runId = `pg-partial-rerender-${randomUUID()}`;
    const ir = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
    assert.ok(ir.scenes.length >= 2);
    const checkpoints = new PostgresProductionCheckpointStore();
    await checkpoints.createRun(runId, ir, 'integration-test', 'integration-user');
    await checkpoints.markSceneCompleted(runId, ir.scenes[0].id, 'first-hash', 'integration-worker');
    await checkpoints.markSceneCompleted(runId, ir.scenes[1].id, 'second-hash', 'integration-worker');
    const report = {
      reviewedAt: new Date().toISOString(), projectId: ir.projectId,
      passed: true, score: 100, issues: [],
    };
    await checkpoints.saveSceneQaReport(runId, ir.scenes[0].id, report, 'scene-qa');
    await checkpoints.saveSceneQaReport(runId, ir.scenes[1].id, report, 'scene-qa');
    await checkpoints.saveQaReport(runId, report, 'integration-qa');
    await checkpoints.saveStageCheckpoint(runId, 'qa-reviewed', ir, 'integration-qa');
    await checkpoints.recordFinalArtifact(runId, {
      exportId: 'export-' + runId, objectKey: 'production/' + runId + '/final.mp4',
      storageBackend: 'r2', sha256: 'b'.repeat(64), fileSize: 4096,
      durationSec: 30, width: 1920, height: 1080, fps: 30,
      audioCodec: 'aac', createdAt: new Date().toISOString(),
    }, 'integration-export');

    const invalidated = await checkpoints.requestPartialSceneRerender(
      runId, [ir.scenes[0].id], 'Reviewer requested a targeted correction', 'integration-reviewer',
    );
    assert.deepEqual(invalidated, [ir.scenes[0].id]);
    const recovered = await checkpoints.getRun(runId);
    assert.equal(recovered?.sceneCheckpoints[ir.scenes[0].id].status, 'invalidated');
    assert.equal(recovered?.sceneCheckpoints[ir.scenes[1].id].status, 'completed');
    assert.equal(recovered?.finalArtifact, undefined);
    assert.equal(recovered?.exportJobId, undefined);
    assert.equal(recovered?.qaReport, undefined);
    assert.equal(recovered?.sceneQaReports?.[ir.scenes[0].id], undefined);
    assert.ok(recovered?.sceneQaReports?.[ir.scenes[1].id]);
    assert.equal(recovered?.sceneCheckpoints[ir.scenes[2]?.id ?? ir.scenes[1].id]?.status,
      ir.scenes[2] ? 'pending' : 'completed');
    assert.ok((await checkpoints.getScenesPendingRender(runId)).includes(ir.scenes[0].id));
  });
  await t.test('artifact intent is durable, idempotent, ownership-scoped and verifiable', async () => {
    const runId = `pg-artifact-${randomUUID()}`;
    const ir = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
    await new PostgresProductionCheckpointStore().createRun(runId, ir, 'integration-test', 'artifact-owner');
    const artifacts = new PostgresProductionArtifactStore();
    const input = {
      artifactId: `artifact-${randomUUID()}`, runId, userId: 'artifact-owner',
      projectId: ir.projectId, sceneId: ir.scenes[0].id, artifactKind: 'scene' as const,
      objectKey: `users/artifact-owner/production/${runId}/scene.mp4`,
      sha256: 'c'.repeat(64), byteLength: 8192, contentType: 'video/mp4',
      state: 'uploading' as const, revisionHash: 'd'.repeat(64),
      createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    };
    const first = await artifacts.createIntent(input);
    const duplicate = await artifacts.createIntent(input);
    assert.equal(first.artifactId, duplicate.artifactId);
    assert.equal(duplicate.state, 'uploading');
    await assert.rejects(
      artifacts.createIntent({ ...input, objectKey: 'users/other/scene.mp4' }),
      /PRODUCTION_ARTIFACT_METADATA_CONFLICT/,
    );
    await assert.rejects(
      artifacts.createIntent({ ...input, artifactId: `foreign-${randomUUID()}`, userId: 'not-owner' }),
      /PRODUCTION_ARTIFACT_OWNER_MISMATCH/,
    );
    const uploaded = await artifacts.markUploaded(input.artifactId, input.sha256);
    assert.equal(uploaded.state, 'uploaded');
    assert.equal((await artifacts.get(input.artifactId))?.objectKey, input.objectKey);
    const events = await getPostgresPool().query(
      "SELECT event_type FROM production_events WHERE aggregate_type='artifact' AND aggregate_id=$1 ORDER BY event_id",
      [input.artifactId],
    );
    assert.deepEqual(events.rows.map(row => row.event_type), ['artifact-upload-intent', 'artifact-uploaded']);
  });

});