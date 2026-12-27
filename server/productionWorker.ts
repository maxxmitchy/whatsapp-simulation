import 'dotenv/config';
import { createServer } from 'node:http';
import { hostname } from 'node:os';
import { DistributedProductionCoordinator } from './scalability/distributedJobCoordinator';
import { createProductionOrchestrator, startProductionWorkerLoop } from './autonomous/productionOrchestrator';
import { probeWorkerHardwareProfile, resolveSafeWorkerConcurrency } from './autonomous/renderProfiles';
import {
  evaluateWorkerHealth,
  sanitizeProductionFailureMessage,
  type WorkerHeartbeatRecord,
} from './autonomous/productionObservability';
import { upsertPostgresWorkerHeartbeat } from './postgresStore';
import { isPostgresDatabaseConfigured, resolveProductionBackends } from './productionReadiness';

if (process.env.NODE_ENV !== 'production') throw new Error('PRODUCTION_WORKER_REQUIRES_NODE_ENV_PRODUCTION');
if (process.env.PRODUCTION_WORKER_ENABLED !== 'true') throw new Error('PRODUCTION_WORKER_MUST_BE_EXPLICITLY_ENABLED');

// Fail closed at worker boot on any invalid or split-brain persistence configuration.
const resolvedBackends = resolveProductionBackends();
if (resolvedBackends.coordinator === 'postgres' && !isPostgresDatabaseConfigured()) {
  throw new Error('POSTGRES_DATABASE_URL_REQUIRED');
}

const hardwareProfile = probeWorkerHardwareProfile();
const requestedConcurrency = Number(process.env.PRODUCTION_SCENE_WORKER_CONCURRENCY ?? 1);
const concurrencyDecision = resolveSafeWorkerConcurrency(requestedConcurrency, hardwareProfile);
if (!process.env.OMP_NUM_THREADS) {
  process.env.OMP_NUM_THREADS = String(hardwareProfile.recommendedBlenderThreads);
}
if (!process.env.LP_NUM_THREADS) {
  process.env.LP_NUM_THREADS = String(hardwareProfile.recommendedLlvmpipeThreads);
}

const workerId = process.env.PRODUCTION_WORKER_ID?.trim() || 'last-broadcast-blender-worker';
const hostName = process.env.PRODUCTION_WORKER_HOST?.trim() || hostname();
const usePostgresHeartbeats = resolvedBackends.checkpoints === 'postgres' && isPostgresDatabaseConfigured();

const workerState: WorkerHeartbeatRecord = {
  workerId,
  hostName,
  phase: 'waiting',
  detail: 'Worker booted and polling for renderable scene tasks.',
  currentJobId: null,
  currentTaskId: null,
  currentSceneId: null,
  currentAttempt: null,
  leaseExpiresAtMs: null,
  renderProfile: null,
  completedFrames: 0,
  expectedFrames: 0,
  failedFrames: 0,
  recoveredFrames: 0,
  avgFrameWallMs: null,
  avgFrameCpuMs: null,
  estimatedRemainingMs: null,
  cpuUtilizationPercent: null,
  memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
  memoryLimitMb: hardwareProfile.effectiveMemoryMb,
  r2UploadStatus: 'idle',
  checkpointStatus: 'ok',
  encodingStatus: 'idle',
  finalArtifactStatus: 'pending',
  hardwareProfile,
  lastError: null,
  heartbeatAtMs: Date.now(),
};

let lastHeartbeatPublishError: string | null = null;

async function publishHeartbeat(): Promise<void> {
  workerState.memoryRssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
  workerState.heartbeatAtMs = Date.now();
  if (!usePostgresHeartbeats) return;
  try {
    await upsertPostgresWorkerHeartbeat({ ...workerState });
    lastHeartbeatPublishError = null;
    if (workerState.checkpointStatus === 'error' && workerState.phase !== 'failed') {
      workerState.checkpointStatus = 'ok';
    }
  } catch (error) {
    lastHeartbeatPublishError = sanitizeProductionFailureMessage(error);
    workerState.checkpointStatus = 'error';
    workerState.lastError = lastHeartbeatPublishError;
  }
}

const heartbeatTimer = setInterval(() => {
  void publishHeartbeat();
}, Math.max(5_000, Number(process.env.PRODUCTION_WORKER_HEARTBEAT_MS ?? 10_000)));
heartbeatTimer.unref?.();

const healthServer = createServer((request, response) => {
  if (request.method === 'GET' && request.url === '/healthz') {
    const evaluated = evaluateWorkerHealth(
      {
        ...workerState,
        memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      },
      Date.now(),
    );
    const statusCode = evaluated.healthy ? 200 : 503;
    response.writeHead(statusCode, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    });
    response.end(JSON.stringify({
      status: evaluated.healthStatus,
      healthy: evaluated.healthy,
      reasons: evaluated.reasons,
      service: 'motion-studio-production-worker',
      renderer: 'blender',
      workerId,
      hostName,
      phase: workerState.phase,
      detail: workerState.detail,
      backends: resolvedBackends,
      hardware: hardwareProfile,
      scheduler: {
        requestedConcurrency,
        effectiveConcurrency: concurrencyDecision.concurrency,
        clamped: concurrencyDecision.clamped,
        ...(concurrencyDecision.reason ? { reason: concurrencyDecision.reason } : {}),
      },
      observability: {
        currentJobId: workerState.currentJobId,
        currentTaskId: workerState.currentTaskId,
        currentSceneId: workerState.currentSceneId,
        currentAttempt: workerState.currentAttempt,
        leaseExpiresAtMs: workerState.leaseExpiresAtMs,
        leaseRemainingMs: evaluated.leaseRemainingMs,
        renderProfile: workerState.renderProfile,
        completedFrames: workerState.completedFrames,
        expectedFrames: workerState.expectedFrames,
        failedFrames: workerState.failedFrames,
        recoveredFrames: workerState.recoveredFrames,
        avgFrameWallMs: workerState.avgFrameWallMs,
        avgFrameCpuMs: workerState.avgFrameCpuMs,
        estimatedRemainingMs: workerState.estimatedRemainingMs,
        cpuUtilizationPercent: workerState.cpuUtilizationPercent,
        memoryRssMb: evaluated.worker.memoryRssMb,
        memoryLimitMb: workerState.memoryLimitMb,
        memoryUsagePercent: evaluated.memoryUsagePercent,
        r2UploadStatus: workerState.r2UploadStatus,
        checkpointStatus: workerState.checkpointStatus,
        encodingStatus: workerState.encodingStatus,
        finalArtifactStatus: workerState.finalArtifactStatus,
        heartbeatAgeMs: evaluated.heartbeatAgeMs,
        lastError: workerState.lastError ?? lastHeartbeatPublishError,
      },
    }));
    return;
  }
  response.writeHead(404, { 'cache-control': 'no-store' });
  response.end();
});
const port = Number(process.env.PORT ?? 8080);
healthServer.listen(port, '0.0.0.0', () => {
  console.log('Motion Studio Blender worker health endpoint listening.', {
    port,
    workerId,
    hostName,
    backends: resolvedBackends,
    executionMode: hardwareProfile.executionMode,
    gpuVerifiedByBlender: hardwareProfile.gpuVerifiedByBlender,
    effectiveCpuCores: hardwareProfile.effectiveCpuCores,
    effectiveMemoryMb: hardwareProfile.effectiveMemoryMb,
  });
});

const coordinator = new DistributedProductionCoordinator();
const orchestrator = createProductionOrchestrator(coordinator);
const loop = startProductionWorkerLoop(orchestrator, {
  concurrency: concurrencyDecision.concurrency,
  intervalMs: Number(process.env.PRODUCTION_WORKER_POLL_MS ?? 3000),
  workerId,
  onWorkerState: update => {
    workerState.phase = update.phase;
    if (update.detail !== undefined) workerState.detail = update.detail;
    if (update.task !== undefined) {
      workerState.currentJobId = update.task?.parentJobId ?? null;
      workerState.currentTaskId = update.task?.taskId ?? null;
      workerState.currentSceneId = update.task?.sceneId ?? null;
      workerState.currentAttempt = update.task?.attempt ?? null;
      workerState.leaseExpiresAtMs = update.task?.leaseExpiresAtMs ?? null;
    }
    if (update.renderProfile !== undefined) workerState.renderProfile = update.renderProfile;
    if (update.telemetry) {
      workerState.completedFrames = update.telemetry.verifiedFrames;
      workerState.expectedFrames = update.telemetry.expectedFrames;
      workerState.recoveredFrames = update.telemetry.resumedFrames;
      workerState.avgFrameWallMs = update.telemetry.avgFrameWallMs;
      workerState.avgFrameCpuMs = update.telemetry.avgFrameCpuMs;
      workerState.estimatedRemainingMs = update.telemetry.estimatedRemainingMs;
      workerState.cpuUtilizationPercent = update.telemetry.lastCpuUtilizationPercent;
      if (update.telemetry.peakRssMb !== null) {
        workerState.memoryRssMb = Math.max(
          Math.round(process.memoryUsage().rss / (1024 * 1024)),
          Math.round(update.telemetry.peakRssMb),
        );
      }
    }
    if (update.r2UploadStatus) workerState.r2UploadStatus = update.r2UploadStatus;
    if (update.checkpointStatus) workerState.checkpointStatus = update.checkpointStatus;
    if (update.encodingStatus) workerState.encodingStatus = update.encodingStatus;
    if (update.finalArtifactStatus) workerState.finalArtifactStatus = update.finalArtifactStatus;
    if (update.error !== undefined) {
      workerState.lastError = update.error ? sanitizeProductionFailureMessage(update.error) : null;
      if (update.error && /CORRUPT_FRAME|CHECKSUM/i.test(update.error)) {
        workerState.failedFrames += 1;
      }
    }
    void publishHeartbeat();
  },
});

void publishHeartbeat();
console.log('Durable Motion Studio production worker started.', {
  workerId,
  hostName,
  requestedConcurrency,
  effectiveConcurrency: concurrencyDecision.concurrency,
  clamped: concurrencyDecision.clamped,
  ...(concurrencyDecision.reason ? { clampReason: concurrencyDecision.reason } : {}),
  recommendedBlenderThreads: hardwareProfile.recommendedBlenderThreads,
  recommendedLlvmpipeThreads: hardwareProfile.recommendedLlvmpipeThreads,
  blenderBinary: process.env.BLENDER_BINARY ?? 'blender',
  backends: resolvedBackends,
});

let shuttingDown = false;
const shutdownGraceMs = Math.max(3_000, Number(process.env.PRODUCTION_WORKER_SHUTDOWN_GRACE_MS ?? 15_000));
const shutdown = (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  clearInterval(heartbeatTimer);
  workerState.phase = 'draining';
  workerState.detail = `Received ${signal}; flushing verified frame checkpoints and releasing active leases.`;
  console.log('Motion Studio Blender worker draining cleanly for shutdown.', { signal, workerId, shutdownGraceMs });

  const forceExit = setTimeout(() => {
    console.warn('Motion Studio Blender worker shutdown grace period elapsed; exiting.', { workerId });
    process.exit(1);
  }, shutdownGraceMs + 4_000);
  forceExit.unref?.();

  void (async () => {
    await publishHeartbeat().catch(() => undefined);
    await loop.drain(shutdownGraceMs).catch(() => undefined);
    workerState.phase = 'offline';
    workerState.currentTaskId = null;
    workerState.currentSceneId = null;
    workerState.leaseExpiresAtMs = null;
    workerState.detail = `Clean shutdown complete after ${signal}.`;
    await publishHeartbeat().catch(() => undefined);
    healthServer.close(() => {
      clearTimeout(forceExit);
      process.exit(0);
    });
  })();
};
process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));
