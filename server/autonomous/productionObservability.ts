import type { RenderProfileId, SceneRenderTelemetrySnapshot, WorkerHardwareProfile } from './renderProfiles';
import type { DistributedParentJob, SceneWorkerTask } from '../scalability/distributedJobCoordinator';
import type { ProductionRunRecord } from './productionCheckpointStore';

/** Keep worker failures actionable without returning credentials or signed URLs to the owner UI. */
export function sanitizeProductionFailureMessage(input: unknown): string {
  const raw = input instanceof Error ? input.message : String(input ?? 'Production worker failed.');
  return raw
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{20,}\b/g, '[REDACTED]')
    .replace(/\bAKIA[0-9A-Z]{16}\b/g, '[REDACTED]')
    .replace(/\b(?:sk|rk|pk|ghp|github_pat|xox[baprs])_[A-Za-z0-9_-]{10,}\b/gi, '[REDACTED]')
    .replace(/([?&](?:X-Amz-Signature|X-Amz-Credential|Signature|sig|token|api[_-]?key|access[_-]?key)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/([A-Z0-9_-]*(?:api[_-]?key|access[_-]?key|secret|password|token)\s*[:=]\s*)[^\s,;]+/gi, '$1[REDACTED]')
    .slice(0, 500);
}

export type WorkerOperationalPhase =
  | 'waiting'
  | 'reconciling'
  | 'rendering'
  | 'uploading'
  | 'encoding'
  | 'recovering'
  | 'draining'
  | 'failed'
  | 'offline';

export type WorkerHealthStatus =
  | 'healthy'
  | 'degraded'
  | 'stalled'
  | 'offline'
  | 'draining';

export interface WorkerHeartbeatRecord {
  workerId: string;
  hostName: string;
  phase: WorkerOperationalPhase;
  detail?: string | null;
  currentJobId: string | null;
  currentTaskId: string | null;
  currentSceneId: string | null;
  currentAttempt: number | null;
  leaseExpiresAtMs: number | null;
  renderProfile: RenderProfileId | null;
  completedFrames: number;
  expectedFrames: number;
  failedFrames: number;
  recoveredFrames: number;
  avgFrameWallMs: number | null;
  avgFrameCpuMs: number | null;
  estimatedRemainingMs: number | null;
  cpuUtilizationPercent: number | null;
  memoryRssMb: number | null;
  memoryLimitMb: number | null;
  r2UploadStatus: 'idle' | 'ok' | 'error';
  checkpointStatus: 'idle' | 'ok' | 'error';
  encodingStatus: 'idle' | 'running' | 'ok' | 'error';
  finalArtifactStatus: 'pending' | 'verified' | 'error';
  hardwareProfile?: WorkerHardwareProfile | null;
  lastError: string | null;
  heartbeatAtMs: number;
}

export interface EvaluatedWorkerHealth {
  worker: WorkerHeartbeatRecord;
  healthStatus: WorkerHealthStatus;
  healthy: boolean;
  reasons: string[];
  heartbeatAgeMs: number;
  leaseRemainingMs: number | null;
  memoryUsagePercent: number | null;
}

/**
 * Evaluates real operational worker health from durable heartbeat telemetry.
 * Never reports a worker as healthy solely because an HTTP endpoint returns 200.
 */
export function evaluateWorkerHealth(
  heartbeat: WorkerHeartbeatRecord,
  nowMs = Date.now(),
  options: { staleAfterMs?: number; degradedAfterMs?: number } = {},
): EvaluatedWorkerHealth {
  const staleAfterMs = Math.max(15_000, options.staleAfterMs ?? 60_000);
  const degradedAfterMs = Math.max(5_000, Math.min(staleAfterMs - 5_000, options.degradedAfterMs ?? 25_000));
  const heartbeatAgeMs = Math.max(0, nowMs - heartbeat.heartbeatAtMs);
  const leaseRemainingMs = heartbeat.leaseExpiresAtMs !== null
    ? heartbeat.leaseExpiresAtMs - nowMs
    : null;
  const memoryUsagePercent =
    typeof heartbeat.memoryRssMb === 'number' &&
    typeof heartbeat.memoryLimitMb === 'number' &&
    heartbeat.memoryLimitMb > 0
      ? Number(((heartbeat.memoryRssMb / heartbeat.memoryLimitMb) * 100).toFixed(1))
      : null;

  const reasons: string[] = [];
  let healthStatus: WorkerHealthStatus = 'healthy';

  if (heartbeat.phase === 'offline' || heartbeatAgeMs > staleAfterMs) {
    healthStatus = 'offline';
    reasons.push(
      heartbeat.phase === 'offline'
        ? 'Worker explicitly reported offline.'
        : `Heartbeat stale (${Math.round(heartbeatAgeMs / 1000)}s since last update; threshold ${Math.round(staleAfterMs / 1000)}s).`,
    );
  } else if (heartbeat.phase === 'draining') {
    healthStatus = 'draining';
    reasons.push('Worker is draining active work for graceful shutdown.');
  } else {
    if (heartbeat.currentTaskId && leaseRemainingMs !== null && leaseRemainingMs <= 0) {
      healthStatus = 'stalled';
      reasons.push(`Active task lease expired ${Math.abs(Math.round(leaseRemainingMs / 1000))}s ago.`);
    }
    if (heartbeat.phase === 'failed') {
      if (healthStatus === 'healthy') healthStatus = 'degraded';
      reasons.push(heartbeat.lastError ? `Worker phase failed: ${heartbeat.lastError}` : 'Worker is in failed phase.');
    }
    if (heartbeat.r2UploadStatus === 'error') {
      if (healthStatus === 'healthy') healthStatus = 'degraded';
      reasons.push('R2 artifact/frame upload subsystem reported an error.');
    }
    if (heartbeat.checkpointStatus === 'error') {
      if (healthStatus === 'healthy') healthStatus = 'degraded';
      reasons.push('Checkpoint persistence subsystem reported an error.');
    }
    if (heartbeat.encodingStatus === 'error') {
      if (healthStatus === 'healthy') healthStatus = 'degraded';
      reasons.push('FFmpeg encoding subsystem reported an error.');
    }
    if (heartbeat.finalArtifactStatus === 'error') {
      if (healthStatus === 'healthy') healthStatus = 'degraded';
      reasons.push('Final artifact verification reported an error.');
    }
    if (memoryUsagePercent !== null && memoryUsagePercent >= 90) {
      if (healthStatus === 'healthy') healthStatus = 'degraded';
      reasons.push(`Container memory utilization high (${memoryUsagePercent}% of ${heartbeat.memoryLimitMb} MiB).`);
    }
    if (heartbeatAgeMs > degradedAfterMs) {
      if (healthStatus === 'healthy') healthStatus = 'degraded';
      reasons.push(`Delayed heartbeat (${Math.round(heartbeatAgeMs / 1000)}s old).`);
    }
  }

  return {
    worker: {
      ...heartbeat,
      lastError: heartbeat.lastError ? sanitizeProductionFailureMessage(heartbeat.lastError) : null,
    },
    healthStatus,
    healthy: healthStatus === 'healthy',
    reasons,
    heartbeatAgeMs,
    leaseRemainingMs,
    memoryUsagePercent,
  };
}

export interface ProductionJobObservabilitySnapshot {
  observedAt: string;
  jobId: string;
  jobStatus: DistributedParentJob['status'];
  runStage: ProductionRunRecord['stage'];
  renderProfile: RenderProfileId | null;
  renderProfileHash: string | null;
  lastFailureClass: string | null;
  overallHealth: 'healthy' | 'degraded' | 'stalled' | 'offline' | 'idle';
  healthReasons: string[];
  workers: EvaluatedWorkerHealth[];
  tasks: Array<{
    taskId: string;
    sceneId: string;
    status: SceneWorkerTask['status'];
    workerId: string | null;
    attempt: number;
    maxAttempts: number;
    renderFailureCount: number;
    infraInterruptionCount: number;
    maxInfraInterruptions: number;
    leaseExpiresAtMs: number | null;
    leaseRemainingMs: number | null;
    nextEligibleAtMs: number | null;
    progressPercent: number;
    lastFailureClass: string | null;
    errorMessage: string | null;
    telemetry: SceneRenderTelemetrySnapshot | null;
  }>;
}

export function buildJobObservabilitySnapshot(input: {
  job: DistributedParentJob;
  run: Pick<ProductionRunRecord, 'stage' | 'renderProfile' | 'renderProfileHash' | 'frameTelemetry' | 'lastFailureClass'>;
  tasks: SceneWorkerTask[];
  workerHeartbeats: WorkerHeartbeatRecord[];
  nowMs?: number;
}): ProductionJobObservabilitySnapshot {
  const nowMs = input.nowMs ?? Date.now();
  const evaluatedWorkers = input.workerHeartbeats
    .map(hb => evaluateWorkerHealth(hb, nowMs))
    .sort((a, b) => b.worker.heartbeatAtMs - a.worker.heartbeatAtMs);

  const taskWorkerIds = new Set(input.tasks.map(t => t.workerId).filter((v): v is string => Boolean(v)));
  const relevantWorkers = evaluatedWorkers.filter(
    w =>
      w.worker.currentJobId === input.job.jobId ||
      (w.worker.workerId && taskWorkerIds.has(w.worker.workerId)) ||
      (w.worker.currentJobId === null && w.healthStatus !== 'offline'),
  );
  const displayWorkers = relevantWorkers.length > 0 ? relevantWorkers : evaluatedWorkers;

  const taskSummaries = input.tasks.map(task => {
    const leaseRemainingMs = task.leaseExpiresAtMs !== null ? task.leaseExpiresAtMs - nowMs : null;
    return {
      taskId: task.taskId,
      sceneId: task.sceneId,
      status: task.status,
      workerId: task.workerId,
      attempt: task.attempt,
      maxAttempts: task.maxAttempts,
      renderFailureCount: task.renderFailureCount ?? 0,
      infraInterruptionCount: task.infraInterruptionCount ?? 0,
      maxInfraInterruptions: task.maxInfraInterruptions ?? (task.maxAttempts === 1 ? 0 : 12),
      leaseExpiresAtMs: task.leaseExpiresAtMs,
      leaseRemainingMs,
      nextEligibleAtMs: task.nextEligibleAtMs ?? null,
      progressPercent: task.progressPercent,
      lastFailureClass: task.lastFailureClass ?? null,
      errorMessage: task.errorMessage ? sanitizeProductionFailureMessage(task.errorMessage) : null,
      telemetry: input.run.frameTelemetry?.[task.sceneId] ?? null,
    };
  });

  const healthReasons: string[] = [];
  let overallHealth: ProductionJobObservabilitySnapshot['overallHealth'] = 'idle';

  const hasActiveWork = taskSummaries.some(t => t.status === 'queued' || t.status === 'leased');
  const expiredLeasedTasks = taskSummaries.filter(t => t.status === 'leased' && t.leaseRemainingMs !== null && t.leaseRemainingMs <= 0);
  const healthyWorkers = displayWorkers.filter(w => w.healthy);
  const stalledWorkers = displayWorkers.filter(w => w.healthStatus === 'stalled');
  const degradedWorkers = displayWorkers.filter(w => w.healthStatus === 'degraded');

  if (expiredLeasedTasks.length > 0) {
    overallHealth = 'stalled';
    healthReasons.push(
      `${expiredLeasedTasks.length} leased task(s) have expired leases awaiting worker recovery (${expiredLeasedTasks.map(t => t.sceneId).join(', ')}).`,
    );
  } else if (stalledWorkers.length > 0) {
    overallHealth = 'stalled';
    healthReasons.push(...stalledWorkers.flatMap(w => w.reasons));
  } else if (hasActiveWork && healthyWorkers.length === 0) {
    overallHealth = displayWorkers.length === 0 || displayWorkers.every(w => w.healthStatus === 'offline')
      ? 'offline'
      : 'degraded';
    healthReasons.push(
      displayWorkers.length === 0
        ? 'No active production worker heartbeat detected in PostgreSQL.'
        : 'All detected workers are offline, draining, or degraded while work is queued/leased.',
    );
  } else if (degradedWorkers.length > 0) {
    overallHealth = 'degraded';
    healthReasons.push(...degradedWorkers.flatMap(w => w.reasons));
  } else if (healthyWorkers.length > 0) {
    overallHealth = 'healthy';
  }

  return {
    observedAt: new Date(nowMs).toISOString(),
    jobId: input.job.jobId,
    jobStatus: input.job.status,
    runStage: input.run.stage,
    renderProfile: input.run.renderProfile ?? null,
    renderProfileHash: input.run.renderProfileHash ?? null,
    lastFailureClass: input.run.lastFailureClass ?? null,
    overallHealth,
    healthReasons,
    workers: displayWorkers,
    tasks: taskSummaries,
  };
}
