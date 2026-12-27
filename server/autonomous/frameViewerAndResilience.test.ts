import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import {
  classifyRenderFailure,
  computeFilmThroughputProjection,
  probeWorkerHardwareProfile,
  RENDER_PROFILES,
  resolveRenderProfile,
} from './renderProfiles';
import {
  assessProfileQualityScreening,
  selectRepresentativeFramesForShot,
} from './blenderRenderBenchmark';
import {
  buildFrameCheckpointR2Key,
  InMemoryFrameCheckpointDb,
  type DurableFrameCheckpoint,
} from './frameCheckpointStore';
import {
  assertFrameCheckpointR2KeyConfinement,
  fetchVerifiedShotFramePng,
  FrameViewerError,
  listVerifiedShotFrames,
  resolveAuthorizedShotFrameScope,
} from './frameViewerService';
import {
  buildJobObservabilitySnapshot,
  evaluateWorkerHealth,
  type WorkerHeartbeatRecord,
} from './productionObservability';
import {
  DistributedFramePartitionCoordinator,
  InMemoryFramePartitionStore,
  planDisjointFramePartitions,
} from '../scalability/framePartitionCoordinator';
import {
  DistributedProductionCoordinator,
  FirestoreCompatibleCasStore,
} from '../scalability/distributedJobCoordinator';
import { ProductionCheckpointStore } from './productionCheckpointStore';
import { ProductionOrchestrator } from './productionOrchestrator';
import { motionProjectToProductionIr } from '../../src/lib/motion/engine/productionIr';
import { createLastBroadcastMotionProject } from '../../src/lib/motion/lastBroadcastProduction';

function buildMinimalValidPng(width: number, height: number): Buffer {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 6;
  const ihdrLen = Buffer.alloc(4);
  ihdrLen.writeUInt32BE(13, 0);
  const ihdrType = Buffer.from('IHDR', 'ascii');
  const ihdrCrc = Buffer.alloc(4);
  const idatPayload = Buffer.alloc(96, 0x2a);
  const idatLen = Buffer.alloc(4);
  idatLen.writeUInt32BE(idatPayload.byteLength, 0);
  const idatType = Buffer.from('IDAT', 'ascii');
  const idatCrc = Buffer.alloc(4);
  const iend = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
  return Buffer.concat([sig, ihdrLen, ihdrType, ihdrData, ihdrCrc, idatLen, idatType, idatPayload, idatCrc, iend]);
}

function makeCheckpoint(input: {
  ownerUserId: string;
  runId: string;
  sceneId: string;
  revisionHash: string;
  profileId: 'production' | 'balanced' | 'accelerated';
  profileHash?: string;
  frameNumber: number;
  pngBuffer: Buffer;
  r2ObjectKeyOverride?: string;
}): DurableFrameCheckpoint {
  const sha256 = createHash('sha256').update(input.pngBuffer).digest('hex');
  const profileHash = input.profileHash ?? resolveRenderProfile(input.profileId).configHash;
  const r2ObjectKey = input.r2ObjectKeyOverride ?? buildFrameCheckpointR2Key({
    userId: input.ownerUserId,
    runId: input.runId,
    revisionHash: input.revisionHash,
    profileHash,
    sceneId: input.sceneId,
    frameNumber: input.frameNumber,
    sha256,
  });
  return {
    runId: input.runId,
    sceneId: input.sceneId,
    revisionHash: input.revisionHash,
    profileId: input.profileId,
    profileHash,
    frameNumber: input.frameNumber,
    r2ObjectKey,
    sha256,
    byteLength: input.pngBuffer.byteLength,
    width: 1920,
    height: 1080,
    wallDurationMs: 120_000,
    cpuDurationMs: 410_000,
    rssMb: 1950,
    workerId: 'motion-studio-production-worker-pg',
    attempt: 1,
    verifiedAt: '2026-12-26T10:00:00.000Z',
  };
}

function createShot01Ir() {
  const project = createLastBroadcastMotionProject();
  const fullIr = motionProjectToProductionIr(project);
  return { ...fullIr, scenes: [fullIr.scenes[0]], audioTracks: [] };
}

test('canonical profile hashes stay backwards-compatible, accelerated profile is 1080p, and env-only GPU hints stay cpu-only', () => {
  assert.equal(
    RENDER_PROFILES.production.configHash,
    'd638c3b3605809200a88c081f50715ee4aeba96703fde0f1678433afee144fd8',
    'Production profile canonical hash must remain identical to existing PostgreSQL checkpoints',
  );
  assert.equal(
    RENDER_PROFILES.balanced.configHash,
    '903f063dae9bc1d448d044e39f51b5c5aa4af7247f1aaaf2a454120a14685af3',
    'Balanced profile canonical hash must remain backwards compatible',
  );

  const accelerated = resolveRenderProfile('accelerated');
  assert.equal(accelerated.width, 1920);
  assert.equal(accelerated.height, 1080);
  assert.equal(accelerated.fps, 24);
  assert.equal(accelerated.eevee.eeveeSamples, 8);
  assert.equal(accelerated.eevee.usePersistentData, true);
  assert.equal(accelerated.eevee.preserveCompositing, true);
  assert.equal(accelerated.eevee.preserveCameraAndGrading, true);
  assert.equal(accelerated.eevee.gpuBackendPolicy, 'auto-verified');
  assert.match(accelerated.configHash, /^[a-f0-9]{64}$/);
  assert.notEqual(accelerated.configHash, RENDER_PROFILES.production.configHash);

  // Environment variables alone must NEVER claim verified Blender hardware GPU execution.
  const hw = probeWorkerHardwareProfile(
    { hostCpuCores: 4, hostTotalMemoryMb: 3900 },
    { NVIDIA_VISIBLE_DEVICES: 'all' },
  );
  assert.equal(hw.gpuVerifiedByBlender, false);
  assert.equal(hw.executionMode, 'cpu-only');
});

test('13h 20m film throughput projection derives exact worker gap and temporal sampling bursts', () => {
  const slowProjection = computeFilmThroughputProjection({ measuredAvgFrameWallMs: 60_000 });
  assert.equal(slowProjection.targetAchievableOnSingleWorker, false);
  assert.ok(slowProjection.minimumEquivalentWorkersForTarget >= 6);
  assert.ok(slowProjection.singleWorkerProjectedTotalMs > slowProjection.targetBudgetMs);
  assert.ok(slowProjection.recommendedDeploymentOptions.length >= 2);

  const fastProjection = computeFilmThroughputProjection({ measuredAvgFrameWallMs: 8_000 });
  assert.equal(fastProjection.targetAchievableOnSingleWorker, true);
  assert.equal(fastProjection.minimumEquivalentWorkersForTarget, 1);

  const temporal = selectRepresentativeFramesForShot('01_CITY_DAWN', 'temporal-sequence');
  assert.equal(temporal.sampledFrames.length, 9);
  const fullShot = selectRepresentativeFramesForShot('01_CITY_DAWN', 'full-shot');
  assert.equal(fullShot.sampledFrames.length, 432);

  const passScreen = assessProfileQualityScreening({
    avgPsnrDb: 40.2,
    avgSsim: 0.985,
    temporal: {
      pairCount: 6,
      framePairs: [],
      maxTemporalDrift: 0.008,
      avgTemporalDrift: 0.004,
      flickerWarning: false,
    },
  });
  assert.equal(passScreen.initialScreenPassed, true);
  assert.equal(passScreen.humanReviewRequired, true);

  const failScreen = assessProfileQualityScreening({
    avgPsnrDb: 26.0,
    avgSsim: 0.89,
    temporal: {
      pairCount: 6,
      framePairs: [],
      maxTemporalDrift: 0.05,
      avgTemporalDrift: 0.04,
      flickerWarning: true,
    },
  });
  assert.equal(failScreen.initialScreenPassed, false);
  assert.equal(failScreen.humanReviewRequired, true);
});

test('distributed frame partitioning enforces disjoint ranges, single-winner CAS leases, per-frame fencing, and gated final assembly', async () => {
  let now = 1_700_000_000_000;
  const store = new InMemoryFramePartitionStore();
  const coord = new DistributedFramePartitionCoordinator(store, () => now);
  const scope = {
    runId: 'run-dist-01',
    sceneId: '01_CITY_DAWN',
    revisionHash: '31d547794397f82c830721c565fbbad8efbcb386abe90523a61c1fa3a500abc9',
    profileId: 'accelerated' as const,
    profileHash: RENDER_PROFILES.accelerated.configHash,
  };

  const plan = planDisjointFramePartitions({ ...scope, startFrame: 1, endFrame: 432, partitionSize: 144 });
  assert.equal(plan.length, 3);
  assert.deepEqual(plan.map(p => [p.startFrame, p.endFrame]), [[1, 144], [145, 288], [289, 432]]);

  const initialized = await coord.initializeShotPartitions({ ...scope, startFrame: 1, endFrame: 432, partitionSize: 144 });
  assert.equal(initialized.length, 3);

  const [pA, pB, pC, pNone] = await Promise.all([
    coord.claimNextPartition('worker-a', 60_000, scope),
    coord.claimNextPartition('worker-b', 60_000, scope),
    coord.claimNextPartition('worker-c', 60_000, scope),
    coord.claimNextPartition('worker-d', 60_000, scope),
  ]);
  const claimed = [pA, pB, pC, pNone].filter((p): p is NonNullable<typeof p> => p !== null);
  assert.equal(claimed.length, 3);
  assert.equal(new Set(claimed.map(p => p.partitionId)).size, 3);

  await coord.assertFrameCommitOwnership(claimed[0].partitionId, claimed[0].workerId!, claimed[0].startFrame);
  await assert.rejects(
    () => coord.assertFrameCommitOwnership(claimed[0].partitionId, 'rogue-worker', claimed[0].startFrame),
    /FRAME_PARTITION_LEASE_NOT_OWNED/,
  );
  await assert.rejects(
    () => coord.assertFrameCommitOwnership(claimed[0].partitionId, claimed[0].workerId!, claimed[0].endFrame + 1),
    /FRAME_PARTITION_RANGE_VIOLATION/,
  );

  assert.equal(await coord.tryClaimFinalAssembly(scope, 'worker-a'), false);

  const released = await coord.releasePartitionForShutdown(claimed[0].partitionId, claimed[0].workerId!, 50, 'Host SIGTERM');
  assert.equal(released, true);
  const afterRelease = await store.getPartition(claimed[0].partitionId);
  assert.equal(afterRelease?.status, 'queued');
  assert.equal(afterRelease?.renderFailureCount, 0);
  assert.equal(afterRelease?.infraInterruptionCount, 1);
  assert.equal(afterRelease?.verifiedFrameCount, 50);

  now += 65_000;
  const reclaimed1 = await coord.claimNextPartition('worker-d', 60_000, scope);
  const reclaimed2 = await coord.claimNextPartition('worker-e', 60_000, scope);
  const reclaimed3 = await coord.claimNextPartition('worker-f', 60_000, scope);
  assert.ok(reclaimed1 && reclaimed2 && reclaimed3);

  assert.equal(await coord.completePartition(reclaimed1.partitionId, reclaimed1.workerId!, reclaimed1.expectedFrameCount), true);
  assert.equal(await coord.completePartition(reclaimed2.partitionId, reclaimed2.workerId!, reclaimed2.expectedFrameCount), true);
  assert.equal(await coord.completePartition(reclaimed3.partitionId, reclaimed3.workerId!, reclaimed3.expectedFrameCount), true);

  const [win1, win2] = await Promise.all([
    coord.tryClaimFinalAssembly(scope, 'worker-d'),
    coord.tryClaimFinalAssembly(scope, 'worker-e'),
  ]);
  assert.equal([win1, win2].filter(Boolean).length, 1);
  const winner = win1 ? 'worker-d' : 'worker-e';
  assert.equal(await coord.completeFinalAssembly(scope, winner, 'a'.repeat(64)), true);
  assert.equal(await coord.tryClaimFinalAssembly(scope, 'worker-f'), false);
});

test('shutdown resilience separates infrastructure interruptions from the 3-attempt render failure budget and backs off retries', async () => {
  let now = 1_700_000_000_000;
  const cas = new FirestoreCompatibleCasStore();
  const coordinator = new DistributedProductionCoordinator(cas, () => now);
  const ir = createShot01Ir();
  const { job } = await coordinator.submitProductionJob({
    userId: 'user-owner',
    ir,
    idempotencyKey: 'shutdown-resilience-test',
    maxAttemptsPerScene: 3,
  });

  // 5 consecutive host interruptions (3 power-off lease expirations + 2 graceful SIGTERM drains)
  // must NOT consume the 3-attempt renderFailureCount budget and must preserve progress.
  for (let i = 0; i < 3; i += 1) {
    const claimed = await coordinator.claimNextTask(`worker-poweroff-${i}`, 30_000);
    assert.ok(claimed);
    await coordinator.renewTaskLease(claimed.taskId, `worker-poweroff-${i}`, 30_000, 20 + i * 10);
    now += 35_000;
  }
  for (let i = 0; i < 2; i += 1) {
    const claimed = await coordinator.claimNextTask(`worker-sigterm-${i}`, 30_000);
    assert.ok(claimed);
    await coordinator.renewTaskLease(claimed.taskId, `worker-sigterm-${i}`, 30_000, 55 + i * 5);
    const released = await coordinator.releaseTaskForShutdown(claimed.taskId, `worker-sigterm-${i}`, 'SIGTERM drain');
    assert.equal(released, true);
  }

  const afterInfra = await coordinator.claimNextTask('worker-fresh', 30_000);
  assert.ok(afterInfra, 'Task must still be claimable after 5 infra interruptions');
  assert.equal(afterInfra.renderFailureCount, 0);
  assert.equal(afterInfra.infraInterruptionCount, 5);
  assert.equal(afterInfra.progressPercent, 60);

  // Network interruption with backoff delays premature reclaim until nextEligibleAtMs.
  const netClass = classifyRenderFailure({
    errorMessage: 'ECONNRESET while talking to postgres',
    framesCompletedInAttempt: 0,
    totalVerifiedFrames: 100,
  });
  assert.equal(netClass.consumesRenderAttemptBudget, false);
  await coordinator.failTask(afterInfra.taskId, 'worker-fresh', 'ECONNRESET', {
    consumesRenderAttemptBudget: false,
    backoffMs: 10_000,
    failureClass: netClass.failureClass,
  });
  assert.equal(await coordinator.claimNextTask('worker-too-soon', 30_000), null);
  now += 310_000;
  const afterBackoff = await coordinator.claimNextTask('worker-after-backoff', 30_000);
  assert.ok(afterBackoff);
  assert.equal(afterBackoff.renderFailureCount, 0);

  // 3 genuine render failures MUST terminally fail the task.
  for (let f = 1; f <= 3; f += 1) {
    const current = f === 1 ? afterBackoff : await coordinator.claimNextTask(`worker-fail-${f}`, 30_000);
    assert.ok(current);
    await coordinator.failTask(current.taskId, current.workerId!, `Blender render crash #${f}`, {
      consumesRenderAttemptBudget: true,
      failureClass: 'RUNTIME_ERROR',
    });
  }

  const summary = await coordinator.reconcileParentJob(job.jobId);
  assert.equal(summary.status, 'failed');
  assert.equal(summary.failedScenes, 1);
  assert.equal(await coordinator.claimNextTask('worker-after-terminal', 30_000), null);
});

test('Verified Shot Frame Viewer reproduces PR #39 legacy NULL metadata safely, enforces strict integrity & confinement, and new runs persist profile atomically', async () => {
  const legacyJobId = 'djob-afc7e4373e4bcf375bc17699';
  const legacyRunId = legacyJobId;
  const ownerUserId = 'owner-uid-1';
  const sceneId = '01_CITY_DAWN';
  const revisionHash = '31d547794397f82c830721c565fbbad8efbcb386abe90523a61c1fa3a500abc9';
  const productionHash = 'd638c3b3605809200a88c081f50715ee4aeba96703fde0f1678433afee144fd8';

  const db = new InMemoryFrameCheckpointDb();
  const r2Objects = new Map<string, Buffer>();
  const png1 = buildMinimalValidPng(1920, 1080);
  const png2 = Buffer.concat([buildMinimalValidPng(1920, 1080)]);
  const cp1 = makeCheckpoint({ ownerUserId, runId: legacyRunId, sceneId, revisionHash, profileId: 'production', frameNumber: 1, pngBuffer: png1 });
  const cp2 = makeCheckpoint({ ownerUserId, runId: legacyRunId, sceneId, revisionHash, profileId: 'production', frameNumber: 2, pngBuffer: png2 });
  await db.upsertVerifiedFrame(cp1);
  await db.upsertVerifiedFrame(cp2);
  r2Objects.set(cp1.r2ObjectKey, png1);
  r2Objects.set(cp2.r2ObjectKey, png2);

  const readR2 = async (key: string) => {
    const body = r2Objects.get(key);
    return body ? { body } : null;
  };

  // 1. Legacy run with NULL render_profile & NULL render_profile_hash recovers unambiguously read-only.
  const listed = await listVerifiedShotFrames({
    jobId: legacyJobId,
    runId: legacyRunId,
    ownerUserId,
    sceneId,
    revisionHash,
    runRenderProfile: null,
    runRenderProfileHash: null,
    db,
  });
  assert.equal(listed.recoveredLegacyScope, true);
  assert.equal(listed.profileId, 'production');
  assert.equal(listed.profileHash, productionHash);
  assert.equal(listed.totalVerifiedFrames, 2);
  assert.deepEqual(listed.frames.map(f => f.frameNumber), [1, 2]);

  // 2. Individual verified PNG fetch succeeds with exact SHA-256 and PNG verification.
  const fetched = await fetchVerifiedShotFramePng({
    jobId: legacyJobId,
    runId: legacyRunId,
    ownerUserId,
    sceneId,
    revisionHash,
    frameNumber: 1,
    runRenderProfile: null,
    runRenderProfileHash: null,
    db,
    readR2Object: readR2,
  });
  assert.equal(fetched.mimeType, 'image/png');
  assert.equal(fetched.recoveredLegacyScope, true);
  assert.equal(fetched.checkpoint.sha256, cp1.sha256);
  assert.deepEqual(fetched.buffer, png1);

  // 3. Tampered R2 object bytes fail closed with 502 FRAME_ARTIFACT_INTEGRITY_FAILED.
  r2Objects.set(cp2.r2ObjectKey, Buffer.from('NOT_A_VALID_PNG'));
  await assert.rejects(
    () => fetchVerifiedShotFramePng({
      jobId: legacyJobId,
      runId: legacyRunId,
      ownerUserId,
      sceneId,
      revisionHash,
      frameNumber: 2,
      runRenderProfile: null,
      runRenderProfileHash: null,
      db,
      readR2Object: readR2,
    }),
    (err: unknown) => err instanceof FrameViewerError && err.code === 'FRAME_ARTIFACT_INTEGRITY_FAILED' && err.httpStatus === 502,
  );

  // 4. Ambiguous multi-profile legacy checkpoints fail closed with 409 FRAME_CHECKPOINT_PROFILE_AMBIGUOUS.
  const cpBalanced = makeCheckpoint({ ownerUserId, runId: legacyRunId, sceneId, revisionHash, profileId: 'balanced', frameNumber: 3, pngBuffer: png1 });
  await db.upsertVerifiedFrame(cpBalanced);
  await assert.rejects(
    () => resolveAuthorizedShotFrameScope({
      runId: legacyRunId,
      sceneId,
      revisionHash,
      runRenderProfile: null,
      runRenderProfileHash: null,
      db,
    }),
    (err: unknown) => err instanceof FrameViewerError && err.code === 'FRAME_CHECKPOINT_PROFILE_AMBIGUOUS' && err.httpStatus === 409,
  );

  // 5. Non-canonical profile hash in legacy checkpoints fails closed with 409 FRAME_CHECKPOINT_PROFILE_HASH_MISMATCH.
  const badHashDb = new InMemoryFrameCheckpointDb();
  await badHashDb.upsertVerifiedFrame(
    makeCheckpoint({
      ownerUserId,
      runId: 'run-bad-hash',
      sceneId,
      revisionHash,
      profileId: 'production',
      profileHash: 'f'.repeat(64),
      frameNumber: 1,
      pngBuffer: png1,
    }),
  );
  await assert.rejects(
    () => resolveAuthorizedShotFrameScope({
      runId: 'run-bad-hash',
      sceneId,
      revisionHash,
      runRenderProfile: null,
      runRenderProfileHash: null,
      db: badHashDb,
    }),
    (err: unknown) => err instanceof FrameViewerError && err.code === 'FRAME_CHECKPOINT_PROFILE_HASH_MISMATCH' && err.httpStatus === 409,
  );

  // 6. Cross-tenant / path-traversal R2 object key fails closed with 403 FRAME_R2_PATH_CONFINEMENT_VIOLATION.
  const tamperedKeyCp = makeCheckpoint({
    ownerUserId,
    runId: 'run-confined',
    sceneId,
    revisionHash,
    profileId: 'production',
    frameNumber: 1,
    pngBuffer: png1,
    r2ObjectKeyOverride: `production-frames/other-tenant/${legacyRunId}/evil.png`,
  });
  assert.throws(
    () => assertFrameCheckpointR2KeyConfinement({
      ownerUserId,
      runId: 'run-confined',
      sceneId,
      revisionHash,
      profileHash: productionHash,
      checkpoint: tamperedKeyCp,
    }),
    (err: unknown) => err instanceof FrameViewerError && err.code === 'FRAME_R2_PATH_CONFINEMENT_VIOLATION' && err.httpStatus === 403,
  );

  // 7. New runs persist renderProfile + renderProfileHash atomically on creation BEFORE any checkpoint exists.
  const checkpoints = new ProductionCheckpointStore();
  const orchestrator = new ProductionOrchestrator(
    new DistributedProductionCoordinator(new FirestoreCompatibleCasStore()),
    checkpoints,
    {
      r2Configured: () => true,
      persistIrSnapshot: async ({ runId, revisionHash: rev }) => ({
        artifactUri: `r2://ir/${runId}/${rev}.json`,
        objectKey: `ir/${runId}/${rev}.json`,
        sha256: rev,
        byteLength: 512,
        storageBackend: 'r2',
      }),
    },
  );
  const submitted = await orchestrator.submitProductionJob({
    userId: ownerUserId,
    ir: createShot01Ir(),
    idempotencyKey: 'atomic-profile-check',
    renderProfile: 'accelerated',
  });
  const storedRun = await checkpoints.getRun(submitted.job.jobId);
  assert.equal(storedRun?.renderProfile, 'accelerated');
  assert.equal(storedRun?.renderProfileHash, RENDER_PROFILES.accelerated.configHash);
});

test('Production Observability evaluates real worker health honestly and never masks stale, stalled, or degraded workers', () => {
  const now = 1_700_000_000_000;
  const baseHeartbeat: WorkerHeartbeatRecord = {
    workerId: 'motion-studio-production-worker-pg',
    hostName: 'render-node-01',
    phase: 'rendering',
    currentJobId: 'djob-obs-01',
    currentTaskId: 'djob-obs-01-sc-0-01_CITY_DAWN',
    currentSceneId: '01_CITY_DAWN',
    currentAttempt: 1,
    leaseExpiresAtMs: now + 90_000,
    renderProfile: 'production',
    completedFrames: 14,
    expectedFrames: 432,
    failedFrames: 0,
    recoveredFrames: 10,
    avgFrameWallMs: 95_000,
    avgFrameCpuMs: 320_000,
    estimatedRemainingMs: 39_710_000,
    cpuUtilizationPercent: 84,
    memoryRssMb: 2100,
    memoryLimitMb: 3891,
    r2UploadStatus: 'ok',
    checkpointStatus: 'ok',
    encodingStatus: 'idle',
    finalArtifactStatus: 'pending',
    lastError: null,
    heartbeatAtMs: now - 5_000,
  };

  assert.equal(evaluateWorkerHealth(baseHeartbeat, now).healthStatus, 'healthy');
  assert.equal(evaluateWorkerHealth({ ...baseHeartbeat, heartbeatAtMs: now - 90_000 }, now).healthStatus, 'offline');
  assert.equal(evaluateWorkerHealth({ ...baseHeartbeat, leaseExpiresAtMs: now - 5_000 }, now).healthStatus, 'stalled');
  assert.equal(evaluateWorkerHealth({ ...baseHeartbeat, r2UploadStatus: 'error' }, now).healthStatus, 'degraded');
  assert.equal(evaluateWorkerHealth({ ...baseHeartbeat, memoryRssMb: 3700 }, now).healthStatus, 'degraded');
  assert.equal(evaluateWorkerHealth({ ...baseHeartbeat, phase: 'draining' }, now).healthStatus, 'draining');

  const snapshot = buildJobObservabilitySnapshot({
    job: {
      jobId: 'djob-obs-01',
      userId: 'user-1',
      projectId: 'the-last-broadcast',
      idempotencyKey: 'k1',
      status: 'running',
      sceneIds: ['01_CITY_DAWN'],
      taskIds: ['djob-obs-01-sc-0-01_CITY_DAWN'],
      cancelRequestedAtMs: null,
      createdAtMs: now - 300_000,
      updatedAtMs: now - 10_000,
      version: 1,
    },
    run: {
      stage: 'assets-resolved',
      renderProfile: 'production',
      renderProfileHash: RENDER_PROFILES.production.configHash,
      frameTelemetry: {},
    },
    tasks: [{
      taskId: 'djob-obs-01-sc-0-01_CITY_DAWN',
      parentJobId: 'djob-obs-01',
      userId: 'user-1',
      projectId: 'the-last-broadcast',
      sceneId: '01_CITY_DAWN',
      sceneIndex: 0,
      status: 'leased',
      workerId: 'motion-studio-production-worker-pg',
      leaseExpiresAtMs: now - 15_000,
      attempt: 1,
      maxAttempts: 3,
      renderFailureCount: 0,
      infraInterruptionCount: 1,
      maxInfraInterruptions: 12,
      progressPercent: 3,
      attemptHistory: [],
      version: 2,
      createdAtMs: now - 300_000,
      updatedAtMs: now - 15_000,
    }],
    workerHeartbeats: [{ ...baseHeartbeat, heartbeatAtMs: now - 95_000 }],
    nowMs: now,
  });

  assert.equal(snapshot.overallHealth, 'stalled');
  assert.ok(snapshot.healthReasons.some(r => /expired leases/i.test(r)));
  assert.equal(snapshot.workers[0]?.healthStatus, 'offline');
});
