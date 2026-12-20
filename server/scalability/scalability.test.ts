import assert from 'node:assert/strict';
import test from 'node:test';

import { createMotionProjectByPreset } from '../../src/lib/motion/motionProjectStorage';
import { motionProjectToProductionIr } from '../../src/lib/motion/engine/productionIr';
import {
  measureProductionBenchmark,
  selectAdaptiveRenderQuality,
  WebglContextLossRecovery,
} from './adaptiveQualityBenchmark';
import {
  buildContentAddressedCacheKey,
  ContentAddressedArtifactCache,
} from './contentAddressedCache';
import {
  DistributedProductionCoordinator,
  FirestoreCompatibleCasStore,
} from './distributedJobCoordinator';

test('Distributed coordinator enforces idempotency, atomic multi-worker claims, stale lease crash recovery, ordered reconciliation, and cancellation', async () => {
  let nowMs = 1_700_000_000_000;
  const store = new FirestoreCompatibleCasStore();
  const coordinator = new DistributedProductionCoordinator(store, () => nowMs);
  const ir = motionProjectToProductionIr(createMotionProjectByPreset('geo'));
  const sceneCount = ir.scenes.length;
  assert.ok(sceneCount >= 2);

  // 1. Idempotent submission deduplicates identical key
  const first = await coordinator.submitProductionJob({
    userId: 'user-a',
    ir,
    idempotencyKey: 'idem-run-1',
  });
  const second = await coordinator.submitProductionJob({
    userId: 'user-a',
    ir,
    idempotencyKey: 'idem-run-1',
  });
  assert.equal(first.deduplicated, false);
  assert.equal(second.deduplicated, true);
  assert.equal(second.job.jobId, first.job.jobId);
  assert.equal(first.tasks.length, sceneCount);

  // 2. Concurrent multi-worker claims: more workers than tasks -> every task won by strictly 1 worker
  const claimPromises = Array.from({ length: sceneCount + 3 }, (_, idx) =>
    coordinator.claimNextTask(`worker-${idx}`, 5_000),
  );
  const claimed = (await Promise.all(claimPromises)).filter((t): t is NonNullable<typeof t> => Boolean(t));
  assert.equal(claimed.length, sceneCount);
  const uniqueTaskIds = new Set(claimed.map(c => c.taskId));
  assert.equal(uniqueTaskIds.size, sceneCount);

  // 3. Complete tasks OUT OF ORDER (except task 0 which simulates a crashed worker!)
  for (let i = claimed.length - 1; i >= 1; i -= 1) {
    const task = claimed[i];
    const ok = await coordinator.completeTask(task.taskId, task.workerId!, {
      artifactUri: `r2://renders/${task.sceneIndex}-${task.sceneId}.mp4`,
      sha256: 'a'.repeat(64),
    });
    assert.equal(ok, true);
  }

  // 4. Advance clock past task 0's 5s lease -> healthy recovery worker reclaims task 0 cleanly
  nowMs += 6_000;
  const reclaimed = await coordinator.claimNextTask('worker-recovery', 10_000);
  assert.ok(reclaimed);
  assert.equal(reclaimed.taskId, claimed[0].taskId);
  assert.equal(reclaimed.attempt, 2);
  assert.equal(reclaimed.workerId, 'worker-recovery');
  assert.deepEqual(reclaimed.attemptHistory?.map(entry => entry.status), ['lease-expired', 'running']);
  assert.equal(reclaimed.attemptHistory?.[0]?.workerId, claimed[0].workerId);

  // Old crashed worker can NO LONGER complete task 0
  const staleComplete = await coordinator.completeTask(claimed[0].taskId, claimed[0].workerId!, {
    artifactUri: 'r2://renders/stale.mp4',
    sha256: 'c'.repeat(64),
  });
  assert.equal(staleComplete, false);

  // Recovery worker completes task 0 -> parent reconciles STRICTLY in sceneIndex order [0..N-1]
  const recoveredComplete = await coordinator.completeTask(reclaimed.taskId, 'worker-recovery', {
    artifactUri: `r2://renders/${reclaimed.sceneIndex}-${reclaimed.sceneId}.mp4`,
    sha256: 'b'.repeat(64),
  });
  assert.equal(recoveredComplete, true);
  const recoveredTask = await coordinator.getTasksForParent(first.job.jobId).then(tasks => tasks.find(task => task.taskId === reclaimed.taskId));
  assert.deepEqual(recoveredTask?.attemptHistory?.map(entry => entry.status), ['lease-expired', 'completed']);

  const reconciled = await coordinator.reconcileParentJob(first.job.jobId);
  assert.equal(reconciled.status, 'completed');
  assert.equal(reconciled.overallProgressPercent, 100);
  assert.equal(reconciled.orderedOutputUris.length, sceneCount);
  for (let i = 0; i < sceneCount; i += 1) {
    assert.ok(reconciled.orderedOutputUris[i].startsWith(`r2://renders/${i}-`));
  }

  // 5. Cancellation propagation stops active leases and queued tasks immediately
  const sub2 = await coordinator.submitProductionJob({
    userId: 'user-b',
    ir,
    idempotencyKey: 'idem-cancel-2',
  });
  const activeTask = await coordinator.claimNextTask('worker-c', 15_000);
  assert.ok(activeTask);
  await coordinator.cancelParentJob(sub2.job.jobId);
  const renewAfterCancel = await coordinator.renewTaskLease(activeTask.taskId, 'worker-c', 15_000, 50);
  assert.equal(renewAfterCancel, false);
  const cancelledTask = (await coordinator.getTasksForParent(sub2.job.jobId)).find(task => task.taskId === activeTask.taskId);
  assert.equal(cancelledTask?.attemptHistory?.at(-1)?.status, 'cancelled');
  const cancelledRec = await coordinator.reconcileParentJob(sub2.job.jobId);
  assert.equal(cancelledRec.status, 'cancelled');
  assert.equal(cancelledRec.cancelledScenes, sceneCount);
});

test('Content-Addressed Cache guarantees strict cross-project/cross-user isolation, quality separation, LRU eviction, and TTL expiry', () => {
  let nowMs = 1_700_000_000_000;
  const cache = new ContentAddressedArtifactCache({ maxBytes: 1500, defaultTtlMs: 10_000, clock: () => nowMs });

  const baseInputs = { sceneId: 's1', prompt: 'sunrise over glacier', seed: 42 };
  const keyA = buildContentAddressedCacheKey({ userId: 'u1', projectId: 'p1', domain: 'generated-media', qualityTier: 'high', inputs: baseInputs });
  const keyB = buildContentAddressedCacheKey({ userId: 'u1', projectId: 'p2', domain: 'generated-media', qualityTier: 'high', inputs: baseInputs });
  const keyDraft = buildContentAddressedCacheKey({ userId: 'u1', projectId: 'p1', domain: 'generated-media', qualityTier: 'draft', inputs: baseInputs });
  assert.notEqual(keyA, keyB);
  assert.notEqual(keyA, keyDraft);

  cache.set(
    { userId: 'u1', projectId: 'p1', domain: 'generated-media', qualityTier: 'high', inputs: baseInputs },
    Buffer.alloc(700, 0xaa),
  );

  // Project p2 CANNOT read project p1's cached output
  assert.equal(
    cache.get({ userId: 'u1', projectId: 'p2', domain: 'generated-media', qualityTier: 'high', inputs: baseInputs }),
    null,
  );

  // Project p1 gets exact hit
  const hit = cache.get({ userId: 'u1', projectId: 'p1', domain: 'generated-media', qualityTier: 'high', inputs: baseInputs });
  assert.ok(hit);
  assert.equal(hit.data.length, 700);

  // LRU byte-budget eviction triggers cleanly when adding 2 more 700-byte entries (total 2100 > 1500)
  cache.set(
    { userId: 'u1', projectId: 'p1', domain: 'scene-prep', qualityTier: 'high', inputs: { n: 2 } },
    Buffer.alloc(700, 0xbb),
  );
  cache.set(
    { userId: 'u1', projectId: 'p1', domain: 'final-segment', qualityTier: 'high', inputs: { n: 3 } },
    Buffer.alloc(700, 0xcc),
  );

  const stats = cache.getStats();
  assert.ok(stats.evictions >= 1);
  assert.ok(stats.totalBytes <= 1500);
  assert.equal(stats.hits, 1);
  assert.equal(stats.misses, 1);

  // TTL expiry evicts remaining items after 11s
  nowMs += 11_000;
  assert.equal(
    cache.get({ userId: 'u1', projectId: 'p1', domain: 'final-segment', qualityTier: 'high', inputs: { n: 3 } }),
    null,
  );
});

test('Adaptive quality selector records transparent fallback reasons, bounds WebGL context loss, and runs live benchmark telemetry', async () => {
  // Software WebGL + master tier transparently steps down with explicit reason
  const swDecision = selectAdaptiveRenderQuality({
    requestedTier: 'master',
    availableMemoryMb: 4096,
    cpuCoreCount: 4,
    queueDepth: 1,
    env: { CHROMIUM_GPU_BACKEND: 'swiftshader' },
  });
  assert.equal(swDecision.gpuBackend, 'swiftshader-software');
  assert.equal(swDecision.downgraded, true);
  assert.equal(swDecision.resolvedTier, 'high');
  assert.ok(swDecision.fallbackReason?.includes('SwiftShader'));

  // Low memory steps down to balanced with explicit reason
  const lowMemDecision = selectAdaptiveRenderQuality({
    requestedTier: 'high',
    availableMemoryMb: 512,
    cpuCoreCount: 4,
    env: { CHROMIUM_GPU_BACKEND: 'hardware' },
  });
  assert.equal(lowMemDecision.downgraded, true);
  assert.equal(lowMemDecision.resolvedTier, 'balanced');
  assert.ok(lowMemDecision.fallbackReason?.includes('512MB'));

  // Bounded WebGL context-loss recovery
  const recovery = new WebglContextLossRecovery(2);
  const r1 = recovery.handleContextLost('GPU reset #1');
  assert.equal(r1.shouldRetry, true);
  assert.equal(r1.fallbackToSoftware, false);
  recovery.markRestored();
  const r2 = recovery.handleContextLost('GPU reset #2');
  assert.equal(r2.shouldRetry, true);
  assert.equal(r2.fallbackToSoftware, true);
  const r3 = recovery.handleContextLost('GPU reset #3');
  assert.equal(r3.shouldRetry, false);

  // Live production benchmark telemetry
  const cache = new ContentAddressedArtifactCache();
  const bench = await measureProductionBenchmark(async () => {
    const buf = Buffer.alloc(1024, 0x42);
    for (let i = 0; i < 40; i += 1) {
      const key = { userId: 'bench-u', projectId: 'bench-p', domain: 'scene-prep' as const, qualityTier: 'balanced' as const, inputs: { frame: i % 10 } };
      if (!cache.get(key)) cache.set(key, buf);
    }
    const s = cache.getStats();
    return { operationsCompleted: 40, cacheHitRate: s.hitRate, avgQueueLatencyMs: 1.2, retryRate: 0 };
  });

  assert.equal(bench.operationsCompleted, 40);
  assert.ok(bench.opsPerSecond > 0);
  assert.ok(bench.rssMemoryMb > 0);
  assert.ok((bench.cacheHitRate ?? 0) >= 0.7);
});


test('Distributed coordinator rejects stale/expired completions, invalid artifact hashes, and terminal-parent child claims', async () => {
  let nowMs = 1_700_000_000_000;
  const coordinator = new DistributedProductionCoordinator(new FirestoreCompatibleCasStore(), () => nowMs);
  const ir = motionProjectToProductionIr(createMotionProjectByPreset('geo'));

  const submitted = await coordinator.submitProductionJob({
    userId: 'terminal-test-user',
    ir,
    idempotencyKey: 'terminal-job-1',
    maxAttemptsPerScene: 1,
  });

  const claimed = await coordinator.claimNextTask('worker-terminal', 1_000);
  assert.ok(claimed);
  await assert.rejects(
    coordinator.completeTask(claimed.taskId, 'worker-terminal', {
      artifactUri: 'r2://renders/invalid.mp4',
      sha256: 'not-a-sha256',
    }),
    /PRODUCTION_ARTIFACT_INTEGRITY_INVALID/,
  );

  // Lease expiry is terminal for the current attempt: the old owner cannot publish
  // an artifact after a recovery worker should have been allowed to take over.
  nowMs += 1_001;
  const expiredCompletion = await coordinator.completeTask(claimed.taskId, 'worker-terminal', {
    artifactUri: 'r2://renders/expired.mp4',
    sha256: 'a'.repeat(64),
  });
  assert.equal(expiredCompletion, false);

  // Exhaust the only attempt and ensure the parent job is reconciled as failed.
  const terminal = await coordinator.claimNextTask('worker-terminal-2', 1_000);
  assert.equal(terminal, null);
  const parentAfterExhaustion = await coordinator.reconcileParentJob(submitted.job.jobId);
  assert.equal(parentAfterExhaustion.status, 'failed');
  assert.ok(parentAfterExhaustion.failedScenes >= 1);
  assert.match((await coordinator.getAuthorizedParentJob(submitted.job.jobId, submitted.job.userId))?.errorMessage ?? '', /Exceeded maxAttempts/);
  const terminalTask = (await coordinator.getTasksForParent(submitted.job.jobId)).find(task => task.status === 'failed');
  assert.equal(terminalTask?.attemptHistory?.[0]?.status, 'lease-expired');
  assert.match(terminalTask?.errorMessage ?? '', /Exceeded maxAttempts/);

  // No further queued child can be claimed under a terminal parent.
  assert.equal(await coordinator.claimNextTask('worker-terminal-3', 1_000), null);
});
