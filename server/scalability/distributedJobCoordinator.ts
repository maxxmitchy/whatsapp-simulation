import { createHash } from 'node:crypto';
import type { ProductionIr } from '../../src/lib/motion/engine/productionIr';
import { sanitizeProductionFailureMessage } from '../autonomous/productionObservability';
import {
  decodeFirestoreSafeRecord,
  encodeFirestoreSafeRecord,
  fsGetServerRecord,
  fsListServerRecordsByInFilter,
  fsListServerRecordsByStringField,
  fsSaveServerRecordCAS,
  shouldUseFirestoreExportStore,
} from '../exportFirestoreStore';
import {
  isPostgresDatabaseConfigured,
  resolveProductionBackends,
  shouldUseFirestoreProductionStore,
} from '../productionReadiness';
import { PostgresCasStore } from '../postgresStore';

export type DistributedTaskStatus =
  | 'queued'
  | 'leased'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface SceneWorkerAttempt {
  attempt: number;
  workerId: string;
  status: 'running' | 'completed' | 'failed' | 'lease-expired' | 'interrupted' | 'cancelled';
  startedAtMs: number;
  finishedAtMs?: number;
  progressPercent: number;
  errorMessage?: string;
  failureClass?: string;
  failureCategory?: 'infrastructure' | 'render' | 'configuration' | 'cancelled';
}

export interface SceneWorkerTask {
  taskId: string;
  parentJobId: string;
  userId: string;
  projectId: string;
  sceneId: string;
  sceneIndex: number;
  status: DistributedTaskStatus;
  workerId: string | null;
  leaseExpiresAtMs: number | null;
  attempt: number;
  maxAttempts: number;
  /** Number of genuine render failures counted against maxAttempts. */
  renderFailureCount?: number;
  /** Number of infrastructure interruptions (shutdown, lease expiry, DB/network outage). */
  infraInterruptionCount?: number;
  /** Bounded cap on infrastructure interruptions to prevent infinite retry loops. */
  maxInfraInterruptions?: number;
  /** Optional backoff timestamp; workers skip queued tasks until now >= nextEligibleAtMs. */
  nextEligibleAtMs?: number | null;
  lastFailureClass?: string;
  progressPercent: number;
  outputArtifactUri?: string;
  outputSha256?: string;
  errorMessage?: string;
  attemptHistory?: SceneWorkerAttempt[];
  version: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface DistributedParentJob {
  jobId: string;
  userId: string;
  projectId: string;
  idempotencyKey: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  sceneIds: string[];
  taskIds: string[];
  cancelRequestedAtMs: number | null;
  createdAtMs: number;
  updatedAtMs: number;
  reconciledOutputUris?: string[];
  errorMessage?: string;
  version: number;
}

export interface CasBackingStore {
  getParentJob(jobId: string): Promise<DistributedParentJob | null>;
  findParentByIdempotencyKey(userId: string, idempotencyKey: string): Promise<DistributedParentJob | null>;
  saveParentJob(job: DistributedParentJob, expectedVersion: number | null): Promise<boolean>;
  getTask(taskId: string): Promise<SceneWorkerTask | null>;
  listTasksByParent(parentJobId: string): Promise<SceneWorkerTask[]>;
  listAllTasks(): Promise<SceneWorkerTask[]>;
  listClaimableTasks?(limit?: number): Promise<SceneWorkerTask[]>;
  listParentJobsForUser(userId: string, limit?: number): Promise<DistributedParentJob[]>;
  saveTask(task: SceneWorkerTask, expectedVersion: number | null): Promise<boolean>;
}

/**
 * In-memory Compare-And-Swap store that enforces Firestore-equivalent optimistic locking
 * and validates every record through `encodeFirestoreSafeRecord` / `decodeFirestoreSafeRecord`
 * so Firestore document-size & encoding constraints are verified on every write.
 */
export class FirestoreCompatibleCasStore implements CasBackingStore {
  private readonly parentDocs = new Map<string, { version: number; fields: Record<string, unknown> }>();
  private readonly taskDocs = new Map<string, { version: number; fields: Record<string, unknown> }>();

  async getParentJob(jobId: string): Promise<DistributedParentJob | null> {
    const entry = this.parentDocs.get(jobId);
    if (!entry) return null;
    return decodeFirestoreSafeRecord<DistributedParentJob>({
      name: `distributed_jobs/${jobId}`,
      fields: entry.fields as never,
    });
  }

  async findParentByIdempotencyKey(userId: string, idempotencyKey: string): Promise<DistributedParentJob | null> {
    for (const jobId of this.parentDocs.keys()) {
      const job = await this.getParentJob(jobId);
      if (job && job.userId === userId && job.idempotencyKey === idempotencyKey) {
        return job;
      }
    }
    return null;
  }

  async listParentJobsForUser(userId: string, limit = 25): Promise<DistributedParentJob[]> {
    const jobs: DistributedParentJob[] = [];
    for (const jobId of this.parentDocs.keys()) {
      const job = await this.getParentJob(jobId);
      if (job?.userId === userId) jobs.push(job);
    }
    return jobs.sort((a, b) => b.updatedAtMs - a.updatedAtMs).slice(0, Math.max(1, Math.min(100, limit)));
  }

  async saveParentJob(job: DistributedParentJob, expectedVersion: number | null): Promise<boolean> {
    const existing = this.parentDocs.get(job.jobId);
    if (expectedVersion === null) {
      if (existing) return false;
    } else if (!existing || existing.version !== expectedVersion) {
      return false;
    }
    const next: DistributedParentJob = { ...job, version: (expectedVersion ?? 0) + 1 };
    const encoded = encodeFirestoreSafeRecord(next as unknown as Record<string, unknown>);
    this.parentDocs.set(job.jobId, { version: next.version, fields: encoded.fields });
    return true;
  }

  async getTask(taskId: string): Promise<SceneWorkerTask | null> {
    const entry = this.taskDocs.get(taskId);
    if (!entry) return null;
    return decodeFirestoreSafeRecord<SceneWorkerTask>({
      name: `distributed_tasks/${taskId}`,
      fields: entry.fields as never,
    });
  }

  async listTasksByParent(parentJobId: string): Promise<SceneWorkerTask[]> {
    const out: SceneWorkerTask[] = [];
    for (const id of this.taskDocs.keys()) {
      const task = await this.getTask(id);
      if (task && task.parentJobId === parentJobId) out.push(task);
    }
    return out.sort((a, b) => a.sceneIndex - b.sceneIndex);
  }

  async listAllTasks(): Promise<SceneWorkerTask[]> {
    const out: SceneWorkerTask[] = [];
    for (const id of this.taskDocs.keys()) {
      const task = await this.getTask(id);
      if (task) out.push(task);
    }
    return out.sort((a, b) => a.createdAtMs - b.createdAtMs || a.sceneIndex - b.sceneIndex);
  }

  async saveTask(task: SceneWorkerTask, expectedVersion: number | null): Promise<boolean> {
    const existing = this.taskDocs.get(task.taskId);
    if (expectedVersion === null) {
      if (existing) return false;
    } else if (!existing || existing.version !== expectedVersion) {
      return false;
    }
    const next: SceneWorkerTask = { ...task, version: (expectedVersion ?? 0) + 1 };
    const encoded = encodeFirestoreSafeRecord(next as unknown as Record<string, unknown>);
    this.taskDocs.set(task.taskId, { version: next.version, fields: encoded.fields });
    return true;
  }
}

/** Production Firestore CAS store. Parent/task documents are server-only collections. */
export class FirestoreCasStore implements CasBackingStore {
  private readonly parents = '/serverProductionJobs';
  private readonly tasks = '/serverProductionTasks';

  async getParentJob(jobId: string): Promise<DistributedParentJob | null> {
    return (await fsGetServerRecord<DistributedParentJob>(this.parents, jobId))?.value ?? null;
  }
  async findParentByIdempotencyKey(userId: string, idempotencyKey: string): Promise<DistributedParentJob | null> {
    const rows = await fsListServerRecordsByStringField<DistributedParentJob>(
      this.parents,
      'idempotencyKey',
      idempotencyKey,
      10,
      'production-history',
    );
    return rows.find(row => row.userId === userId && row.idempotencyKey === idempotencyKey) ?? null;
  }
  async saveParentJob(job: DistributedParentJob, expectedVersion: number | null): Promise<boolean> {
    const existing = await fsGetServerRecord<DistributedParentJob>(this.parents, job.jobId);
    if (expectedVersion === null ? Boolean(existing) : !existing || existing.value.version !== expectedVersion) return false;
    return fsSaveServerRecordCAS(this.parents, job.jobId, { ...job, version: (expectedVersion ?? 0) + 1 }, existing?.updateTime ?? null);
  }
  async listParentJobsForUser(userId: string, limit = 25): Promise<DistributedParentJob[]> {
    const rows = await fsListServerRecordsByStringField<DistributedParentJob>(
      this.parents,
      'userId',
      userId,
      Math.max(1, Math.min(100, limit)),
      'production-history',
    );
    return rows.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  async getTask(taskId: string): Promise<SceneWorkerTask | null> {
    return (await fsGetServerRecord<SceneWorkerTask>(this.tasks, taskId))?.value ?? null;
  }
  async listTasksByParent(parentJobId: string): Promise<SceneWorkerTask[]> {
    const rows = await fsListServerRecordsByStringField<SceneWorkerTask>(
      this.tasks,
      'parentJobId',
      parentJobId,
      50,
      'production-history',
    );
    return rows.filter(task => task.parentJobId === parentJobId).sort((a, b) => a.sceneIndex - b.sceneIndex);
  }
  async listClaimableTasks(limit = 25): Promise<SceneWorkerTask[]> {
    const rows = await fsListServerRecordsByInFilter<SceneWorkerTask>(
      this.tasks,
      'status',
      ['queued', 'leased'],
      Math.max(1, Math.min(50, limit)),
      'production-worker',
    );
    return rows.sort((a, b) => a.createdAtMs - b.createdAtMs || a.sceneIndex - b.sceneIndex);
  }
  async listAllTasks(): Promise<SceneWorkerTask[]> {
    // Bounded to active/claimable statuses so callers can never trigger an unbounded full-collection scan.
    return this.listClaimableTasks(50);
  }
  async saveTask(task: SceneWorkerTask, expectedVersion: number | null): Promise<boolean> {
    const existing = await fsGetServerRecord<SceneWorkerTask>(this.tasks, task.taskId);
    if (expectedVersion === null ? Boolean(existing) : !existing || existing.value.version !== expectedVersion) return false;
    return fsSaveServerRecordCAS(this.tasks, task.taskId, { ...task, version: (expectedVersion ?? 0) + 1 }, existing?.updateTime ?? null);
  }
}

export interface ReconciledJobProgress {
  jobId: string;
  status: DistributedParentJob['status'];
  totalScenes: number;
  completedScenes: number;
  failedScenes: number;
  cancelledScenes: number;
  overallProgressPercent: number;
  orderedOutputUris: string[];
}

/**
 * Select durable Firestore state by default in deployed environments. The in-memory
 * implementation is deliberately restricted to tests and explicit local development;
 * a production process must never acknowledge a job that would disappear on restart.
 */
export function createDefaultCasStore(): CasBackingStore {
  const resolved = resolveProductionBackends();
  if (resolved.coordinator === 'postgres') {
    if (!isPostgresDatabaseConfigured()) {
      throw new Error('POSTGRES_DATABASE_URL_REQUIRED');
    }
    return new PostgresCasStore();
  }
  if (resolved.coordinator === 'firestore') {
    return new FirestoreCasStore();
  }
  if (process.env.PRODUCTION_COORDINATOR_BACKEND?.trim().toLowerCase() === 'memory') {
    return new FirestoreCompatibleCasStore();
  }
  if (shouldUseFirestoreExportStore() || shouldUseFirestoreProductionStore()) return new FirestoreCasStore();
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FIRESTORE_PRODUCTION_COORDINATOR_REQUIRED');
  }
  // Local/test runtimes may use the deterministic in-memory CAS adapter.
  // Production always requires PostgreSQL or Firestore regardless of the memory override.
  return new FirestoreCompatibleCasStore();
}

/**
 * Distributed scene-partitioning job coordinator built on Firestore-authority CAS leases:
 * - Idempotent parent submission
 * - Scene-level partitioning into parallel worker tasks
 * - Atomic worker claiming (only 1 worker can win a task lease under concurrency)
 * - Lease expiry & stale worker recovery
 * - Cancellation propagation across parent + all scene tasks
 * - Ordered deterministic output reconciliation
 */
export class DistributedProductionCoordinator {
  constructor(
    private readonly store: CasBackingStore = createDefaultCasStore(),
    private readonly clock: () => number = () => Date.now(),
  ) {}

  async retryFailedSingleSceneJob(
    jobId: string,
    userId: string,
    sceneId: string,
    recovery?: { revisionHash: string; profileId: string; profileHash: string; expectedFrameCount: number; verifiedFrameCount: number },
  ): Promise<boolean> {
    if (!(this.store instanceof PostgresCasStore)) throw new Error('PRODUCTION_RETRY_REQUIRES_POSTGRES');
    return this.store.retryFailedSingleSceneJob(jobId, userId, sceneId, this.clock(), recovery);
  }

  async getAuthorizedParentJob(jobId: string, userId: string): Promise<DistributedParentJob | null> {
    const job = await this.store.getParentJob(jobId);
    return job && job.userId === userId ? job : null;
  }

  async listAuthorizedParentJobs(userId: string, limit = 25): Promise<DistributedParentJob[]> {
    if (!userId.trim()) return [];
    return this.store.listParentJobsForUser(userId, limit);
  }


  async submitProductionJob(params: {
    userId: string;
    ir: ProductionIr;
    idempotencyKey: string;
    maxAttemptsPerScene?: number;
    maxInfraInterruptionsPerScene?: number;
  }): Promise<{ job: DistributedParentJob; tasks: SceneWorkerTask[]; deduplicated: boolean }> {
    if (!params.userId.trim() || !params.idempotencyKey.trim()) throw new Error('PRODUCTION_JOB_IDENTITY_REQUIRED');
    if (params.ir.scenes.length === 0 || params.ir.scenes.length > 25) throw new Error('PRODUCTION_SCENE_COUNT_INVALID');

    const jobId = `djob-${createHash('sha256').update(`${params.userId}:${params.idempotencyKey}`).digest('hex').slice(0, 24)}`;
    // A deterministic parent document is created first, so concurrent retries cannot
    // publish competing task sets. The idempotency lookup is an optimization only;
    // the create-only parent CAS is the authoritative deduplication gate.
    const existing = await this.store.getParentJob(jobId);
    if (existing) {
      if (existing.userId !== params.userId || existing.idempotencyKey !== params.idempotencyKey) {
        throw new Error('PRODUCTION_JOB_IDEMPOTENCY_CONFLICT');
      }
      return { job: existing, tasks: await this.store.listTasksByParent(jobId), deduplicated: true };
    }

    const now = this.clock();
    const maxAttempts = Math.max(1, Math.min(5, params.maxAttemptsPerScene ?? 3));
    const maxInfraInterruptions = typeof params.maxInfraInterruptionsPerScene === 'number'
      ? Math.max(0, Math.min(50, Math.trunc(params.maxInfraInterruptionsPerScene)))
      : (maxAttempts === 1 ? 0 : 12);
    const taskIds = params.ir.scenes.map((scene, index) => `${jobId}-sc-${index}-${scene.id}`);
    const parent: DistributedParentJob = {
      jobId, userId: params.userId, projectId: params.ir.projectId,
      idempotencyKey: params.idempotencyKey, status: 'queued',
      sceneIds: params.ir.scenes.map(scene => scene.id), taskIds,
      cancelRequestedAtMs: null, createdAtMs: now, updatedAtMs: now, version: 0,
    };

    const parentSaved = await this.store.saveParentJob(parent, null);
    if (!parentSaved) {
      const winner = await this.store.getParentJob(jobId);
      if (!winner || winner.userId !== params.userId || winner.idempotencyKey !== params.idempotencyKey) {
        throw new Error('PRODUCTION_JOB_IDEMPOTENCY_CONFLICT');
      }
      return { job: winner, tasks: await this.store.listTasksByParent(jobId), deduplicated: true };
    }

    const tasks: SceneWorkerTask[] = [];
    try {
      for (let i = 0; i < params.ir.scenes.length; i += 1) {
        const scene = params.ir.scenes[i];
        const task: SceneWorkerTask = {
          taskId: taskIds[i], parentJobId: jobId, userId: params.userId,
          projectId: params.ir.projectId, sceneId: scene.id, sceneIndex: i,
          status: 'queued', workerId: null, leaseExpiresAtMs: null,
          attempt: 0, maxAttempts, renderFailureCount: 0,
          infraInterruptionCount: 0, maxInfraInterruptions, nextEligibleAtMs: null,
          progressPercent: 0, version: 0,
          createdAtMs: now, updatedAtMs: now,
        };
        const saved = await this.store.saveTask(task, null);
        if (!saved) throw new Error('PRODUCTION_TASK_CREATE_CONFLICT');
        const persisted = await this.store.getTask(task.taskId);
        if (!persisted) throw new Error('PRODUCTION_TASK_PERSIST_FAILED');
        tasks.push(persisted);
      }
      return { job: (await this.store.getParentJob(jobId))!, tasks, deduplicated: false };
    } catch (error) {
      const failedParent = await this.store.getParentJob(jobId);
      if (failedParent) await this.store.saveParentJob({
        ...failedParent, status: 'failed', updatedAtMs: this.clock(),
      }, failedParent.version);
      throw error;
    }
  }

  /**
   * Atomically claims the next claimable task (queued OR stale expired lease) for `workerId`.
   * Optimistic CAS version check ensures at most one worker wins even under concurrent calls.
   */
  async claimNextTask(workerId: string, leaseDurationMs = 30_000): Promise<SceneWorkerTask | null> {
    const now = this.clock();
    const allTasks = this.store.listClaimableTasks
      ? await this.store.listClaimableTasks(25)
      : await this.store.listAllTasks();

    for (const candidate of allTasks) {
      const isQueued = candidate.status === 'queued';
      const isStaleLease =
        candidate.status === 'leased' &&
        candidate.leaseExpiresAtMs !== null &&
        candidate.leaseExpiresAtMs <= now;

      if (!isQueued && !isStaleLease) continue;
      if (isQueued && typeof candidate.nextEligibleAtMs === 'number' && candidate.nextEligibleAtMs > now) continue;

      // Respect parent cancellation before claiming
      const parent = await this.store.getParentJob(candidate.parentJobId);
      if (!parent || parent.status === 'cancelled' || parent.cancelRequestedAtMs !== null) {
        await this.store.saveTask(
          { ...candidate, status: 'cancelled', workerId: null, leaseExpiresAtMs: null, updatedAtMs: now },
          candidate.version,
        );
        if (parent) await this.reconcileParentJob(parent.jobId);
        continue;
      }
      if (parent.status === 'failed' || parent.status === 'completed') {
        const terminalStatus = parent.status === 'failed' ? 'failed' : 'cancelled';
        await this.store.saveTask(
          { ...candidate, status: terminalStatus, workerId: null, leaseExpiresAtMs: null,
            errorMessage: parent.status === 'failed' ? 'Parent production job has failed.' : 'Parent production job is already complete.',
            updatedAtMs: now },
          candidate.version,
        );
        continue;
      }

      const renderFailureCount = candidate.renderFailureCount ?? 0;
      const currentInfraCount = candidate.infraInterruptionCount ?? 0;
      const maxInfraInterruptions = candidate.maxInfraInterruptions ?? (candidate.maxAttempts === 1 ? 0 : 12);
      const nextInfraCount = isStaleLease ? currentInfraCount + 1 : currentInfraCount;

      const renderBudgetExhausted = renderFailureCount >= candidate.maxAttempts;
      const infraBudgetExhausted = isStaleLease && nextInfraCount > maxInfraInterruptions;
      const legacySingleAttemptLeaseExhausted = isStaleLease && candidate.maxAttempts === 1 && maxInfraInterruptions === 0 && candidate.attempt >= candidate.maxAttempts;

      if (renderBudgetExhausted || infraBudgetExhausted || legacySingleAttemptLeaseExhausted) {
        const message = legacySingleAttemptLeaseExhausted
          ? `Exceeded maxAttempts (${candidate.maxAttempts}) after stale worker lease expirations.`
          : infraBudgetExhausted
            ? `Exceeded maxInfraInterruptions (${maxInfraInterruptions}) after repeated worker lease expirations.`
            : `Exceeded maxAttempts (${candidate.maxAttempts}) after render failures.`;
        const attemptHistory = [...(candidate.attemptHistory ?? [])];
        const latestAttempt = attemptHistory.at(-1);
        if (isStaleLease && latestAttempt?.attempt === candidate.attempt && latestAttempt.status === 'running') {
          attemptHistory[attemptHistory.length - 1] = {
            ...latestAttempt,
            status: 'lease-expired',
            finishedAtMs: now,
            errorMessage: 'Worker lease expired before completion.',
            failureClass: 'LEASE_EXPIRED',
            failureCategory: 'infrastructure',
          };
        }
        const failed = await this.store.saveTask(
          {
            ...candidate,
            status: 'failed',
            workerId: null,
            leaseExpiresAtMs: null,
            infraInterruptionCount: nextInfraCount,
            lastFailureClass: isStaleLease ? 'LEASE_EXPIRED' : candidate.lastFailureClass,
            errorMessage: message,
            attemptHistory: attemptHistory.slice(-20),
            updatedAtMs: now,
          },
          candidate.version,
        );
        if (failed) await this.reconcileParentJob(candidate.parentJobId);
        continue;
      }

      const attemptHistory = [...(candidate.attemptHistory ?? [])];
      const previousAttempt = attemptHistory.at(-1);
      if (isStaleLease && previousAttempt?.attempt === candidate.attempt && previousAttempt.status === 'running') {
        attemptHistory[attemptHistory.length - 1] = {
          ...previousAttempt,
          status: 'lease-expired',
          finishedAtMs: now,
          errorMessage: 'Worker lease expired before completion (infrastructure interruption; verified frame checkpoints preserved).',
          failureClass: 'LEASE_EXPIRED',
          failureCategory: 'infrastructure',
        };
      }
      const nextAttempt = candidate.attempt + 1;
      const claimed: SceneWorkerTask = {
        ...candidate,
        status: 'leased',
        workerId,
        leaseExpiresAtMs: now + Math.max(1000, leaseDurationMs),
        attempt: nextAttempt,
        renderFailureCount,
        infraInterruptionCount: nextInfraCount,
        maxInfraInterruptions,
        nextEligibleAtMs: null,
        lastFailureClass: isStaleLease ? 'LEASE_EXPIRED' : candidate.lastFailureClass,
        attemptHistory: [
          ...attemptHistory,
          { attempt: nextAttempt, workerId, status: 'running' as const, startedAtMs: now, progressPercent: candidate.progressPercent },
        ].slice(-20),
        updatedAtMs: now,
      };
      const won = await this.store.saveTask(claimed, candidate.version);
      if (won) {
        // A queued parent remains claimable until every scene task is durably
        // materialized. This prevents workers racing with a partially-created job.
        const materialized = await this.store.listTasksByParent(parent.jobId);
        if (materialized.length !== parent.taskIds.length) {
          await this.store.saveTask({
            ...claimed, status: 'queued', workerId: null, leaseExpiresAtMs: null,
            attempt: Math.max(0, claimed.attempt - 1),
            infraInterruptionCount: currentInfraCount,
            attemptHistory: candidate.attemptHistory, updatedAtMs: this.clock(),
          }, claimed.version);
          continue;
        }
        if (parent.status === 'queued') {
          await this.store.saveParentJob({ ...parent, status: 'running', updatedAtMs: now }, parent.version);
        }
        return await this.store.getTask(candidate.taskId);
      }
    }

    return null;
  }

  async getTasksForParent(jobId: string): Promise<SceneWorkerTask[]> {
    return this.store.listTasksByParent(jobId);
  }

  /**
   * Gracefully releases an active worker lease on host/container shutdown (SIGTERM/SIGINT)
   * without consuming genuine render failure attempts and while preserving verified progress.
   */
  async releaseTaskForShutdown(
    taskId: string,
    workerId: string,
    reason = 'Worker gracefully released lease during shutdown; verified frames preserved.',
  ): Promise<boolean> {
    const task = await this.store.getTask(taskId);
    if (!task || task.status !== 'leased' || task.workerId !== workerId) return false;
    const parent = await this.store.getParentJob(task.parentJobId);
    if (!parent || parent.status === 'cancelled' || parent.cancelRequestedAtMs !== null) return false;
    const now = this.clock();
    if (task.leaseExpiresAtMs !== null && task.leaseExpiresAtMs <= now) return false;

    const maxInfra = task.maxInfraInterruptions ?? (task.maxAttempts === 1 ? 0 : 12);
    const nextInfra = (task.infraInterruptionCount ?? 0) + 1;
    const terminal = maxInfra > 0 ? nextInfra > maxInfra : false;
    const safeReason = sanitizeProductionFailureMessage(reason);
    const attemptHistory = [...(task.attemptHistory ?? [])];
    const latestAttempt = attemptHistory.at(-1);
    if (latestAttempt?.attempt === task.attempt && latestAttempt.workerId === workerId && latestAttempt.status === 'running') {
      attemptHistory[attemptHistory.length - 1] = {
        ...latestAttempt,
        status: 'interrupted',
        finishedAtMs: now,
        progressPercent: task.progressPercent,
        errorMessage: safeReason,
        failureClass: 'WORKER_SHUTDOWN',
        failureCategory: 'infrastructure',
      };
    }

    const saved = await this.store.saveTask(
      {
        ...task,
        status: terminal ? 'failed' : 'queued',
        workerId: null,
        leaseExpiresAtMs: null,
        infraInterruptionCount: nextInfra,
        maxInfraInterruptions: maxInfra,
        nextEligibleAtMs: null,
        lastFailureClass: 'WORKER_SHUTDOWN',
        progressPercent: task.progressPercent,
        errorMessage: terminal ? `Exceeded maxInfraInterruptions (${maxInfra}) after repeated worker shutdowns.` : safeReason,
        attemptHistory: attemptHistory.slice(-20),
        updatedAtMs: now,
      },
      task.version,
    );
    if (saved && terminal) await this.reconcileParentJob(task.parentJobId);
    return saved;
  }

  /**
   * Releases a failed worker lease for bounded retry; only the current lease owner may fail it.
   * Separates infrastructure interruptions (bounded infra budget + exponential backoff) from
   * genuine render failures (bounded maxAttempts render budget).
   */
  async failTask(
    taskId: string,
    workerId: string,
    errorMessage: string,
    options?: {
      forceTerminal?: boolean;
      consumesRenderAttemptBudget?: boolean;
      backoffMs?: number;
      failureClass?: string;
      failureCategory?: 'infrastructure' | 'render' | 'configuration' | 'cancelled';
      preserveProgress?: boolean;
    },
  ): Promise<boolean> {
    const task = await this.store.getTask(taskId);
    if (!task || task.status !== 'leased' || task.workerId !== workerId) return false;
    const parent = await this.store.getParentJob(task.parentJobId);
    if (!parent || parent.status === 'cancelled' || parent.cancelRequestedAtMs !== null) return false;
    const now = this.clock();
    // An expired worker no longer owns the task, even if no replacement has claimed it yet.
    // Let claimNextTask perform the lease-expired transition so stale workers cannot reset it.
    if (task.leaseExpiresAtMs !== null && task.leaseExpiresAtMs <= now) return false;

    const consumesRender = options?.consumesRenderAttemptBudget ?? true;
    const nextRenderFailures = consumesRender
      ? (task.renderFailureCount ?? 0) + 1
      : (task.renderFailureCount ?? 0);
    const maxInfra = task.maxInfraInterruptions ?? (task.maxAttempts === 1 ? 0 : 12);
    const nextInfra = consumesRender
      ? (task.infraInterruptionCount ?? 0)
      : (task.infraInterruptionCount ?? 0) + 1;

    const terminal =
      Boolean(options?.forceTerminal) ||
      nextRenderFailures >= task.maxAttempts ||
      (!consumesRender && nextInfra > maxInfra);

    const safeError = sanitizeProductionFailureMessage(errorMessage);
    const backoffBase = Math.max(0, Math.round(options?.backoffMs ?? 0));
    const exponentialFactor = Math.min(16, Math.pow(2, Math.max(0, nextInfra - 1)));
    const appliedBackoffMs = !terminal && backoffBase > 0
      ? Math.min(5 * 60_000, backoffBase * (consumesRender ? 1 : exponentialFactor))
      : 0;

    const attemptHistory = [...(task.attemptHistory ?? [])];
    const latestAttempt = attemptHistory.at(-1);
    if (latestAttempt?.attempt === task.attempt && latestAttempt.workerId === workerId && latestAttempt.status === 'running') {
      attemptHistory[attemptHistory.length - 1] = {
        ...latestAttempt,
        status: consumesRender ? 'failed' : 'interrupted',
        finishedAtMs: now,
        progressPercent: task.progressPercent,
        errorMessage: safeError,
        ...(options?.failureClass ? { failureClass: options.failureClass } : {}),
        ...(options?.failureCategory ? { failureCategory: options.failureCategory } : {}),
      };
    }

    const saved = await this.store.saveTask({
      ...task,
      status: terminal ? 'failed' : 'queued',
      workerId: null,
      leaseExpiresAtMs: null,
      renderFailureCount: nextRenderFailures,
      infraInterruptionCount: nextInfra,
      maxInfraInterruptions: maxInfra,
      nextEligibleAtMs: appliedBackoffMs > 0 ? now + appliedBackoffMs : null,
      ...(options?.failureClass ? { lastFailureClass: options.failureClass } : {}),
      progressPercent: (terminal || options?.preserveProgress || !consumesRender) ? task.progressPercent : 0,
      errorMessage: safeError,
      attemptHistory: attemptHistory.slice(-20),
      updatedAtMs: now,
    }, task.version);
    if (saved && terminal) await this.reconcileParentJob(task.parentJobId);
    return saved;
  }

  async renewTaskLease(taskId: string, workerId: string, leaseDurationMs = 30_000, progressPercent?: number): Promise<boolean> {
    const task = await this.store.getTask(taskId);
    if (!task || task.status !== 'leased' || task.workerId !== workerId) return false;
    const now = this.clock();
    const parent = await this.store.getParentJob(task.parentJobId);
    if (!parent || parent.status === 'cancelled' || parent.cancelRequestedAtMs !== null) {
      return false;
    }
    return await this.store.saveTask(
      {
        ...task,
        leaseExpiresAtMs: now + Math.max(1000, leaseDurationMs),
        progressPercent: typeof progressPercent === 'number' ? Math.max(0, Math.min(99, progressPercent)) : task.progressPercent,
        attemptHistory: (task.attemptHistory ?? []).map((entry, index, all) => index === all.length - 1 && entry.status === 'running'
          ? { ...entry, progressPercent: typeof progressPercent === 'number' ? Math.max(0, Math.min(99, progressPercent)) : entry.progressPercent }
          : entry),
        updatedAtMs: now,
      },
      task.version,
    );
  }

  async completeTask(
    taskId: string,
    workerId: string,
    output: { artifactUri: string; sha256: string },
  ): Promise<boolean> {
    const task = await this.store.getTask(taskId);
    if (!task || task.status !== 'leased' || task.workerId !== workerId) return false;
    const now = this.clock();
    if (!output.artifactUri.trim() || !/^[a-f0-9]{64}$/i.test(output.sha256)) {
      throw new Error('PRODUCTION_ARTIFACT_INTEGRITY_INVALID');
    }
    const parent = await this.store.getParentJob(task.parentJobId);
    if (!parent || parent.status === 'cancelled' || parent.status === 'failed' ||
        parent.cancelRequestedAtMs !== null || (task.leaseExpiresAtMs !== null && task.leaseExpiresAtMs <= now)) {
      return false;
    }
    const ok = await this.store.saveTask(
      {
        ...task,
        status: 'completed',
        progressPercent: 100,
        leaseExpiresAtMs: null,
        outputArtifactUri: output.artifactUri,
        outputSha256: output.sha256,
        attemptHistory: (task.attemptHistory ?? []).map((entry, index, all) => index === all.length - 1 && entry.status === 'running'
          ? { ...entry, status: 'completed', finishedAtMs: now, progressPercent: 100 }
          : entry),
        updatedAtMs: now,
      },
      task.version,
    );
    if (ok) {
      await this.reconcileParentJob(task.parentJobId);
    }
    return ok;
  }

  async markParentFailed(jobId: string, errorMessage: string): Promise<DistributedParentJob | null> {
    const parent = await this.store.getParentJob(jobId);
    if (!parent || parent.status === 'cancelled' || parent.cancelRequestedAtMs !== null) return parent;
    if (parent.status === 'failed') return parent;
    const now = this.clock();
    const saved = await this.store.saveParentJob({ ...parent, status: 'failed', errorMessage: sanitizeProductionFailureMessage(errorMessage), updatedAtMs: now }, parent.version);
    if (!saved) return await this.store.getParentJob(jobId);
    const tasks = await this.store.listTasksByParent(jobId);
    for (const task of tasks) {
      if (task.status === 'queued' || task.status === 'leased') {
        const attemptHistory = [...(task.attemptHistory ?? [])];
        const latestAttempt = attemptHistory.at(-1);
        if (task.status === 'leased' && latestAttempt?.attempt === task.attempt && latestAttempt.status === 'running') {
          attemptHistory[attemptHistory.length - 1] = { ...latestAttempt, status: 'failed', finishedAtMs: now, errorMessage: sanitizeProductionFailureMessage(errorMessage) };
        }
        await this.store.saveTask({ ...task, status: 'failed', workerId: null, leaseExpiresAtMs: null, errorMessage: sanitizeProductionFailureMessage(errorMessage), attemptHistory: attemptHistory.slice(-20), updatedAtMs: now }, task.version);
      }
    }
    return await this.store.getParentJob(jobId);
  }

  async cancelParentJob(jobId: string): Promise<DistributedParentJob | null> {
    const parent = await this.store.getParentJob(jobId);
    if (!parent) return null;
    const now = this.clock();
    if (parent.status === 'completed' || parent.status === 'failed') {
      return parent;
    }
    await this.store.saveParentJob(
      { ...parent, status: 'cancelled', cancelRequestedAtMs: now, updatedAtMs: now },
      parent.version,
    );
    const tasks = await this.store.listTasksByParent(jobId);
    for (const task of tasks) {
      if (task.status === 'queued' || task.status === 'leased') {
        const attemptHistory = [...(task.attemptHistory ?? [])];
        const latestAttempt = attemptHistory.at(-1);
        if (task.status === 'leased' && latestAttempt?.attempt === task.attempt && latestAttempt.status === 'running') {
          attemptHistory[attemptHistory.length - 1] = { ...latestAttempt, status: 'cancelled', finishedAtMs: now, errorMessage: 'Production run cancelled by its owner.' };
        }
        await this.store.saveTask(
          { ...task, status: 'cancelled', workerId: null, leaseExpiresAtMs: null, attemptHistory: attemptHistory.slice(-20), updatedAtMs: now },
          task.version,
        );
      }
    }
    return await this.store.getParentJob(jobId);
  }

  async reconcileParentJob(jobId: string): Promise<ReconciledJobProgress> {
    const parent = await this.store.getParentJob(jobId);
    if (!parent) throw new Error(`PARENT_JOB_NOT_FOUND: ${jobId}`);
    const tasks = await this.store.listTasksByParent(jobId);

    const completed = tasks.filter(t => t.status === 'completed');
    const failed = tasks.filter(t => t.status === 'failed');
    const cancelled = tasks.filter(t => t.status === 'cancelled');
    const total = Math.max(1, tasks.length);
    const overallProgressPercent = Math.round(
      tasks.reduce((sum, t) => sum + t.progressPercent, 0) / total,
    );

    const orderedOutputUris = tasks
      .filter(t => t.status === 'completed' && Boolean(t.outputArtifactUri))
      .map(t => t.outputArtifactUri!);

    let nextStatus = parent.status;
    if (parent.status === 'completed' || parent.status === 'failed' || parent.status === 'cancelled') {
      nextStatus = parent.status;
    } else if (parent.cancelRequestedAtMs !== null || cancelled.length > 0) {
      nextStatus = 'cancelled';
    } else if (failed.length > 0) {
      nextStatus = 'failed';
    } else if (completed.length === tasks.length && tasks.length > 0) {
      nextStatus = 'completed';
    } else if (tasks.some(t => t.status === 'leased' || t.status === 'completed')) {
      nextStatus = 'running';
    }

    if (nextStatus !== parent.status || nextStatus === 'completed' || (nextStatus === 'failed' && !parent.errorMessage)) {
      const failureReason = failed.find(task => task.errorMessage)?.errorMessage;
      await this.store.saveParentJob(
        {
          ...parent,
          status: nextStatus,
          ...(nextStatus === 'failed' && failureReason ? { errorMessage: failureReason } : {}),
          reconciledOutputUris: nextStatus === 'completed' ? orderedOutputUris : parent.reconciledOutputUris,
          updatedAtMs: this.clock(),
        },
        parent.version,
      );
    }

    return {
      jobId,
      status: nextStatus,
      totalScenes: tasks.length,
      completedScenes: completed.length,
      failedScenes: failed.length,
      cancelledScenes: cancelled.length,
      overallProgressPercent,
      orderedOutputUris,
    };
  }
}
