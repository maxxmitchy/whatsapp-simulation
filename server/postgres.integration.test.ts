import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { closePostgresPool, getPostgresPool, PostgresCasStore } from './postgresStore';
import { PostgresProductionCheckpointStore } from './postgresProductionCheckpointStore';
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

});