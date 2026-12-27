import { createHash } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import type {
  CasBackingStore,
  DistributedParentJob,
  SceneWorkerTask,
} from './scalability/distributedJobCoordinator';
import type {
  ProductionFinalArtifact,
  ProductionPipelineStage,
  ProductionRunRecord,
  SceneCheckpoint,
} from './autonomous/productionCheckpointStore';
import type { QaReviewReport } from './autonomous/independentQaReviewer';
import { computeIrSnapshotHash } from './autonomous/boundedAutoCorrector';
import {
  sanitizeProductionFailureMessage,
  type WorkerHeartbeatRecord,
  type WorkerOperationalPhase,
} from './autonomous/productionObservability';
import { ProductionIrSchema, type ProductionIr } from '../src/lib/motion/engine/productionIr';
import { inspectR2Object, readR2Object, uploadR2Object } from './r2';
import { isR2Configured } from './exportJobs';
import type { RenderFailureClass, RenderProfileId, SceneRenderTelemetrySnapshot, WorkerHardwareProfile } from './autonomous/renderProfiles';
import type {
  DistinctCheckpointProfileScope,
  DurableFrameCheckpoint,
  FrameCheckpointDbAdapter,
  ShotRenderManifest,
} from './autonomous/frameCheckpointStore';
import type {
  FramePartitionBackingStore,
  FramePartitionRecord,
  FramePartitionStatus,
  ShotAssemblyLeaseRecord,
} from './scalability/framePartitionCoordinator';
import type { IsolatedRenderBenchmarkReport } from './autonomous/blenderRenderBenchmark';

export interface PostgresQueryResult<T = Record<string, unknown>> {
  rows: T[];
  rowCount: number | null;
}

export interface PostgresQueryClient {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<PostgresQueryResult<T>>;
  release(): void;
}

export interface PostgresPoolLike {
  query<T = Record<string, unknown>>(text: string, values?: unknown[]): Promise<PostgresQueryResult<T>>;
  connect(): Promise<PostgresQueryClient>;
}

let sharedPool: Pool | null = null;
let sharedPoolUrl: string | null = null;
let schemaReadyPromise: Promise<void> | null = null;

export function parsePgBoolean(value: unknown): boolean {
  if (value === true || value === 1) return true;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return normalized === 't' || normalized === 'true' || normalized === '1';
  }
  return false;
}

export function parsePgJson<T>(value: unknown): T | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    return JSON.parse(trimmed) as T;
  }
  return value as T;
}

function resolvePgSsl(): boolean | { rejectUnauthorized: boolean } | undefined {
  const mode = process.env.PGSSL?.trim().toLowerCase();
  if (mode === 'false' || mode === '0' || mode === 'disable') return false;
  if (mode === 'true' || mode === '1' || mode === 'verify-full') return { rejectUnauthorized: true };
  if (mode === 'no-verify' || mode === 'require') return { rejectUnauthorized: false };
  return undefined;
}

export function getPostgresPool(): Pool {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) throw new Error('POSTGRES_DATABASE_URL_REQUIRED');
  if (sharedPool && sharedPoolUrl === connectionString) return sharedPool;
  if (sharedPool && sharedPoolUrl !== connectionString) {
    const old = sharedPool;
    sharedPool = null;
    sharedPoolUrl = null;
    schemaReadyPromise = null;
    void old.end().catch(() => undefined);
  }
  sharedPoolUrl = connectionString;
  sharedPool = new Pool({
    connectionString,
    max: Number.parseInt(process.env.PG_POOL_MAX ?? '8', 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: 'motion-studio',
    ssl: resolvePgSsl(),
  });
  sharedPool.on('error', error => {
    console.error('Unexpected idle PostgreSQL client error.', {
      message: error.message.slice(0, 300),
    });
  });
  return sharedPool;
}

export async function closePostgresPool(): Promise<void> {
  schemaReadyPromise = null;
  sharedPoolUrl = null;
  if (!sharedPool) return;
  const pool = sharedPool;
  sharedPool = null;
  await pool.end();
}

const POSTGRES_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS production_jobs (
  job_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','running','completed','failed','cancelled')),
  scene_ids JSONB NOT NULL,
  task_ids JSONB NOT NULL,
  cancel_requested_at_ms BIGINT,
  reconciled_output_uris JSONB,
  error_message TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL,
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS production_jobs_user_updated_idx
  ON production_jobs (user_id, updated_at_ms DESC);

CREATE TABLE IF NOT EXISTS production_tasks (
  task_id TEXT PRIMARY KEY,
  parent_job_id TEXT NOT NULL REFERENCES production_jobs(job_id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  scene_id TEXT NOT NULL,
  scene_index INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued','leased','completed','failed','cancelled')),
  worker_id TEXT,
  lease_expires_at_ms BIGINT,
  attempt INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  progress_percent DOUBLE PRECISION NOT NULL DEFAULT 0,
  output_artifact_uri TEXT,
  output_sha256 TEXT,
  error_message TEXT,
  attempt_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  version INTEGER NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL,
  UNIQUE (parent_job_id, scene_index)
);
CREATE INDEX IF NOT EXISTS production_tasks_claim_idx
  ON production_tasks (status, lease_expires_at_ms, created_at_ms, scene_index);
CREATE INDEX IF NOT EXISTS production_tasks_parent_idx
  ON production_tasks (parent_job_id, scene_index);

CREATE TABLE IF NOT EXISTS production_runs (
  run_id TEXT PRIMARY KEY,
  owner_user_id TEXT,
  project_id TEXT NOT NULL,
  stage TEXT NOT NULL,
  cancelled BOOLEAN NOT NULL DEFAULT FALSE,
  revision_hash TEXT NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  approved_by TEXT,
  approved_at TEXT,
  ir JSONB,
  ir_object_key TEXT,
  ir_storage_sha256 TEXT,
  scene_checkpoints JSONB NOT NULL DEFAULT '{}'::jsonb,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  qa_report JSONB,
  scene_qa_reports JSONB,
  export_job_id TEXT,
  export_lease_owner TEXT,
  export_lease_expires_at_ms BIGINT,
  final_artifact JSONB,
  error_message TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS production_runs_pending_export_idx
  ON production_runs (stage, updated_at)
  WHERE cancelled = FALSE AND approved = FALSE AND final_artifact IS NULL;

CREATE TABLE IF NOT EXISTS production_artifacts (
  artifact_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT,
  artifact_kind TEXT NOT NULL CHECK (artifact_kind IN ('ir','scene','final','qa')),
  object_key TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  byte_length BIGINT NOT NULL CHECK (byte_length > 0),
  content_type TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('uploading','uploaded','verified','failed')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (run_id, artifact_kind, scene_id, sha256)
);
CREATE INDEX IF NOT EXISTS production_artifacts_run_idx
  ON production_artifacts (run_id, created_at);

CREATE TABLE IF NOT EXISTS production_events (
  event_id BIGSERIAL PRIMARY KEY,
  aggregate_type TEXT NOT NULL CHECK (aggregate_type IN ('job','task','run','artifact')),
  aggregate_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  actor TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS production_events_aggregate_idx
  ON production_events (aggregate_type, aggregate_id, event_id);

CREATE TABLE IF NOT EXISTS api_rate_limits (
  rate_key TEXT PRIMARY KEY,
  timestamps JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at_ms BIGINT NOT NULL
);

ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS render_profile TEXT;
ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS render_profile_hash TEXT;
ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS frame_telemetry JSONB;
ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS shot_manifests JSONB;
ALTER TABLE production_runs ADD COLUMN IF NOT EXISTS last_failure_class TEXT;

CREATE TABLE IF NOT EXISTS production_frame_checkpoints (
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  revision_hash TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  profile_hash TEXT NOT NULL,
  frame_number INTEGER NOT NULL CHECK (frame_number >= 1),
  sha256 TEXT NOT NULL,
  byte_length BIGINT NOT NULL CHECK (byte_length > 0),
  width INTEGER NOT NULL CHECK (width > 0),
  height INTEGER NOT NULL CHECK (height > 0),
  r2_object_key TEXT NOT NULL,
  wall_duration_ms INTEGER NOT NULL DEFAULT 0,
  cpu_duration_ms INTEGER NOT NULL DEFAULT 0,
  rss_mb DOUBLE PRECISION,
  worker_id TEXT NOT NULL,
  attempt INTEGER NOT NULL DEFAULT 1,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (run_id, scene_id, revision_hash, profile_hash, frame_number)
);
CREATE INDEX IF NOT EXISTS production_frame_checkpoints_scope_idx
  ON production_frame_checkpoints (run_id, scene_id, revision_hash, profile_hash, frame_number);

CREATE TABLE IF NOT EXISTS production_shot_manifests (
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  revision_hash TEXT NOT NULL,
  profile_hash TEXT NOT NULL,
  manifest JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (run_id, scene_id, revision_hash, profile_hash)
);

CREATE TABLE IF NOT EXISTS production_render_telemetry (
  telemetry_id BIGSERIAL PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  profile_hash TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS production_render_telemetry_run_idx
  ON production_render_telemetry (run_id, scene_id, created_at DESC);

CREATE TABLE IF NOT EXISTS production_benchmarks (
  benchmark_id TEXT PRIMARY KEY,
  user_id TEXT,
  shot_id TEXT NOT NULL,
  source_revision INTEGER NOT NULL,
  source_sha256 TEXT NOT NULL,
  report JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS production_benchmarks_created_idx
  ON production_benchmarks (shot_id, created_at DESC);

ALTER TABLE production_tasks ADD COLUMN IF NOT EXISTS render_failure_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE production_tasks ADD COLUMN IF NOT EXISTS infra_interruption_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE production_tasks ADD COLUMN IF NOT EXISTS max_infra_interruptions INTEGER NOT NULL DEFAULT 12;
ALTER TABLE production_tasks ADD COLUMN IF NOT EXISTS next_eligible_at_ms BIGINT;
ALTER TABLE production_tasks ADD COLUMN IF NOT EXISTS last_failure_class TEXT;

CREATE TABLE IF NOT EXISTS production_frame_partitions (
  partition_id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  revision_hash TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  profile_hash TEXT NOT NULL,
  partition_index INTEGER NOT NULL CHECK (partition_index >= 0),
  start_frame INTEGER NOT NULL CHECK (start_frame >= 1),
  end_frame INTEGER NOT NULL CHECK (end_frame >= start_frame),
  expected_frame_count INTEGER NOT NULL CHECK (expected_frame_count > 0),
  verified_frame_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('queued','leased','completed','failed','cancelled')),
  worker_id TEXT,
  lease_expires_at_ms BIGINT,
  attempt INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  render_failure_count INTEGER NOT NULL DEFAULT 0,
  infra_interruption_count INTEGER NOT NULL DEFAULT 0,
  max_infra_interruptions INTEGER NOT NULL DEFAULT 12,
  next_eligible_at_ms BIGINT,
  last_error TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at_ms BIGINT NOT NULL,
  updated_at_ms BIGINT NOT NULL,
  UNIQUE (run_id, scene_id, revision_hash, profile_hash, partition_index)
);
CREATE INDEX IF NOT EXISTS production_frame_partitions_claim_idx
  ON production_frame_partitions (status, lease_expires_at_ms, created_at_ms, partition_index);

CREATE TABLE IF NOT EXISTS production_shot_assembly_leases (
  assembly_key TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES production_runs(run_id) ON DELETE CASCADE,
  scene_id TEXT NOT NULL,
  revision_hash TEXT NOT NULL,
  profile_hash TEXT NOT NULL,
  owner_worker_id TEXT,
  lease_expires_at_ms BIGINT,
  status TEXT NOT NULL CHECK (status IN ('idle','assembling','completed')),
  artifact_sha256 TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at_ms BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS production_worker_heartbeats (
  worker_id TEXT PRIMARY KEY,
  host_name TEXT NOT NULL,
  phase TEXT NOT NULL,
  detail TEXT,
  current_job_id TEXT,
  current_task_id TEXT,
  current_scene_id TEXT,
  current_attempt INTEGER,
  lease_expires_at_ms BIGINT,
  render_profile TEXT,
  completed_frames INTEGER NOT NULL DEFAULT 0,
  expected_frames INTEGER NOT NULL DEFAULT 0,
  failed_frames INTEGER NOT NULL DEFAULT 0,
  recovered_frames INTEGER NOT NULL DEFAULT 0,
  avg_frame_wall_ms DOUBLE PRECISION,
  avg_frame_cpu_ms DOUBLE PRECISION,
  estimated_remaining_ms BIGINT,
  cpu_utilization_percent DOUBLE PRECISION,
  memory_rss_mb DOUBLE PRECISION,
  memory_limit_mb DOUBLE PRECISION,
  r2_upload_status TEXT NOT NULL DEFAULT 'idle',
  checkpoint_status TEXT NOT NULL DEFAULT 'idle',
  encoding_status TEXT NOT NULL DEFAULT 'idle',
  final_artifact_status TEXT NOT NULL DEFAULT 'pending',
  hardware_profile JSONB,
  last_error TEXT,
  heartbeat_at_ms BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS production_worker_heartbeats_job_idx
  ON production_worker_heartbeats (current_job_id, heartbeat_at_ms DESC);
`;

export async function ensurePostgresProductionSchema(): Promise<void> {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const pool = getPostgresPool();
      await pool.query(POSTGRES_SCHEMA_SQL);
    })().catch(error => {
      schemaReadyPromise = null;
      throw error;
    });
  }
  await schemaReadyPromise;
}

export async function verifyPostgresProductionConnectivity(): Promise<{ ok: boolean; detail: string }> {
  await ensurePostgresProductionSchema();
  const res = await getPostgresPool().query<{ db: string; usr: string }>(
    'SELECT current_database() AS db, current_user AS usr',
  );
  const row = res.rows[0];
  return {
    ok: true,
    detail: `Connected to PostgreSQL database "${row?.db ?? 'postgres'}" as "${row?.usr ?? 'user'}" and verified production_jobs, production_tasks, production_runs, production_artifacts, and api_rate_limits tables.`,
  };
}

async function withTransactionOnPool<T>(
  pool: PostgresPoolLike | undefined,
  work: (client: PostgresQueryClient) => Promise<T>,
): Promise<T> {
  if (!pool) await ensurePostgresProductionSchema();
  const activePool: PostgresPoolLike = pool ?? getPostgresPool();
  const client = await activePool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  await ensurePostgresProductionSchema();
  const client = await getPostgresPool().connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

function normalizeParentJobRecord(raw: DistributedParentJob | null | undefined): DistributedParentJob | null {
  if (!raw) return null;
  const parsed = parsePgJson<DistributedParentJob>(raw);
  if (!parsed) return null;
  return {
    ...parsed,
    sceneIds: parsePgJson<string[]>(parsed.sceneIds) ?? [],
    taskIds: parsePgJson<string[]>(parsed.taskIds) ?? [],
    cancelRequestedAtMs: parsed.cancelRequestedAtMs === null || parsed.cancelRequestedAtMs === undefined
      ? null
      : Number(parsed.cancelRequestedAtMs),
    ...(parsed.reconciledOutputUris ? { reconciledOutputUris: parsePgJson<string[]>(parsed.reconciledOutputUris) ?? undefined } : { reconciledOutputUris: undefined }),
    ...(parsed.errorMessage ? { errorMessage: parsed.errorMessage } : { errorMessage: undefined }),
    version: Number(parsed.version),
    createdAtMs: Number(parsed.createdAtMs),
    updatedAtMs: Number(parsed.updatedAtMs),
  };
}

function normalizeTaskRecord(raw: SceneWorkerTask | null | undefined): SceneWorkerTask | null {
  if (!raw) return null;
  const parsed = parsePgJson<SceneWorkerTask>(raw);
  if (!parsed) return null;
  const maxAttempts = Number(parsed.maxAttempts);
  return {
    ...parsed,
    sceneIndex: Number(parsed.sceneIndex),
    workerId: parsed.workerId ?? null,
    leaseExpiresAtMs: parsed.leaseExpiresAtMs === null || parsed.leaseExpiresAtMs === undefined
      ? null
      : Number(parsed.leaseExpiresAtMs),
    attempt: Number(parsed.attempt),
    maxAttempts,
    renderFailureCount: parsed.renderFailureCount === null || parsed.renderFailureCount === undefined
      ? 0
      : Number(parsed.renderFailureCount),
    infraInterruptionCount: parsed.infraInterruptionCount === null || parsed.infraInterruptionCount === undefined
      ? 0
      : Number(parsed.infraInterruptionCount),
    maxInfraInterruptions: parsed.maxInfraInterruptions === null || parsed.maxInfraInterruptions === undefined
      ? (maxAttempts === 1 ? 0 : 12)
      : Number(parsed.maxInfraInterruptions),
    nextEligibleAtMs: parsed.nextEligibleAtMs === null || parsed.nextEligibleAtMs === undefined
      ? null
      : Number(parsed.nextEligibleAtMs),
    ...(parsed.lastFailureClass ? { lastFailureClass: parsed.lastFailureClass } : { lastFailureClass: undefined }),
    progressPercent: Number(parsed.progressPercent),
    ...(parsed.outputArtifactUri ? { outputArtifactUri: parsed.outputArtifactUri } : { outputArtifactUri: undefined }),
    ...(parsed.outputSha256 ? { outputSha256: parsed.outputSha256 } : { outputSha256: undefined }),
    ...(parsed.errorMessage ? { errorMessage: parsed.errorMessage } : { errorMessage: undefined }),
    attemptHistory: parsePgJson<SceneWorkerTask['attemptHistory']>(parsed.attemptHistory) ?? [],
    version: Number(parsed.version),
    createdAtMs: Number(parsed.createdAtMs),
    updatedAtMs: Number(parsed.updatedAtMs),
  };
}

/**
 * PostgreSQL implementation of the coordinator's versioned CAS contract.
 * Each row is the authoritative aggregate for its parent/task. Updates use a
 * version predicate, so a stale worker cannot overwrite a newer lease owner.
 */
export class PostgresCasStore implements CasBackingStore {
  constructor(private readonly injectedPool?: PostgresPoolLike) {}

  private async pool(): Promise<PostgresPoolLike> {
    if (this.injectedPool) return this.injectedPool;
    await ensurePostgresProductionSchema();
    return getPostgresPool();
  }

  async getParentJob(jobId: string): Promise<DistributedParentJob | null> {
    const db = await this.pool();
    const result = await db.query<{ record: DistributedParentJob }>(
      'SELECT to_jsonb(j) - \'version\' AS unused, ' +
      'jsonb_build_object(' +
      '\'jobId\', job_id, \'userId\', user_id, \'projectId\', project_id, ' +
      '\'idempotencyKey\', idempotency_key, \'status\', status, ' +
      '\'sceneIds\', scene_ids, \'taskIds\', task_ids, ' +
      '\'cancelRequestedAtMs\', cancel_requested_at_ms, ' +
      '\'reconciledOutputUris\', reconciled_output_uris, \'errorMessage\', error_message, ' +
      '\'version\', version, \'createdAtMs\', created_at_ms, \'updatedAtMs\', updated_at_ms' +
      ') AS record FROM production_jobs j WHERE job_id = $1',
      [jobId],
    );
    return normalizeParentJobRecord(result.rows[0]?.record);
  }

  async findParentByIdempotencyKey(userId: string, idempotencyKey: string): Promise<DistributedParentJob | null> {
    const db = await this.pool();
    const result = await db.query<{ job_id: string }>(
      'SELECT job_id FROM production_jobs WHERE user_id = $1 AND idempotency_key = $2 LIMIT 1',
      [userId, idempotencyKey],
    );
    return result.rows[0] ? this.getParentJob(result.rows[0].job_id) : null;
  }

  async saveParentJob(job: DistributedParentJob, expectedVersion: number | null): Promise<boolean> {
    return withTransactionOnPool(this.injectedPool, async client => {
      if (expectedVersion === null) {
        const result = await client.query(
          `INSERT INTO production_jobs
           (job_id,user_id,project_id,idempotency_key,status,scene_ids,task_ids,cancel_requested_at_ms,
            reconciled_output_uris,error_message,version,created_at_ms,updated_at_ms)
           VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9::jsonb,$10,1,$11,$12)
           ON CONFLICT DO NOTHING`,
          [job.jobId,job.userId,job.projectId,job.idempotencyKey,job.status,
           JSON.stringify(job.sceneIds),JSON.stringify(job.taskIds),job.cancelRequestedAtMs,
           JSON.stringify(job.reconciledOutputUris ?? null),job.errorMessage ?? null,job.createdAtMs,job.updatedAtMs],
        );
        return (result.rowCount ?? 0) === 1;
      }
      const result = await client.query(
        `UPDATE production_jobs SET status=$1, scene_ids=$2::jsonb, task_ids=$3::jsonb,
         cancel_requested_at_ms=$4, reconciled_output_uris=$5::jsonb, error_message=$6,
         updated_at_ms=$7, version=version+1
         WHERE job_id=$8 AND version=$9`,
        [job.status,JSON.stringify(job.sceneIds),JSON.stringify(job.taskIds),job.cancelRequestedAtMs,
         JSON.stringify(job.reconciledOutputUris ?? null),job.errorMessage ?? null,job.updatedAtMs,
         job.jobId,expectedVersion],
      );
      return (result.rowCount ?? 0) === 1;
    });
  }

  async getTask(taskId: string): Promise<SceneWorkerTask | null> {
    const db = await this.pool();
    const result = await db.query<{ record: SceneWorkerTask }>(
      `SELECT jsonb_build_object(
        'taskId',task_id,'parentJobId',parent_job_id,'userId',user_id,'projectId',project_id,
        'sceneId',scene_id,'sceneIndex',scene_index,'status',status,'workerId',worker_id,
        'leaseExpiresAtMs',lease_expires_at_ms,'attempt',attempt,'maxAttempts',max_attempts,
        'renderFailureCount',render_failure_count,'infraInterruptionCount',infra_interruption_count,
        'maxInfraInterruptions',max_infra_interruptions,'nextEligibleAtMs',next_eligible_at_ms,
        'lastFailureClass',last_failure_class,
        'progressPercent',progress_percent,'outputArtifactUri',output_artifact_uri,
        'outputSha256',output_sha256,'errorMessage',error_message,'attemptHistory',attempt_history,
        'version',version,'createdAtMs',created_at_ms,'updatedAtMs',updated_at_ms
      ) AS record FROM production_tasks WHERE task_id=$1`,
      [taskId],
    );
    return normalizeTaskRecord(result.rows[0]?.record);
  }

  async listTasksByParent(parentJobId: string): Promise<SceneWorkerTask[]> {
    const db = await this.pool();
    const result = await db.query<{ task_id: string }>(
      'SELECT task_id FROM production_tasks WHERE parent_job_id=$1 ORDER BY scene_index',
      [parentJobId],
    );
    const tasks = await Promise.all(result.rows.map(row => this.getTask(row.task_id)));
    return tasks.filter((task): task is SceneWorkerTask => task !== null);
  }

  async listClaimableTasks(limit = 25): Promise<SceneWorkerTask[]> {
    const db = await this.pool();
    const result = await db.query<{ task_id: string }>(
      `SELECT t.task_id FROM production_tasks t
       INNER JOIN production_jobs j ON j.job_id = t.parent_job_id
       INNER JOIN production_runs r ON r.run_id = t.parent_job_id
       WHERE ((t.status = 'queued' AND (t.next_eligible_at_ms IS NULL OR t.next_eligible_at_ms <= $1))
              OR (t.status = 'leased' AND t.lease_expires_at_ms <= $1))
         AND j.status IN ('queued', 'running')
         AND j.cancel_requested_at_ms IS NULL
         AND j.project_id = t.project_id
         AND r.project_id = t.project_id
         AND (r.owner_user_id IS NULL OR r.owner_user_id = t.user_id)
         AND r.stage = 'assets-resolved'
         AND r.cancelled = FALSE
         AND r.approved = FALSE
       ORDER BY t.created_at_ms, t.scene_index
       LIMIT $2`,
      [Date.now(), Math.max(1, Math.min(100, limit))],
    );
    const tasks = await Promise.all(result.rows.map(row => this.getTask(row.task_id)));
    return tasks.filter((task): task is SceneWorkerTask => task !== null);
  }

  async listAllTasks(): Promise<SceneWorkerTask[]> {
    return this.listClaimableTasks(100);
  }

  async listParentJobsForUser(userId: string, limit = 25): Promise<DistributedParentJob[]> {
    const db = await this.pool();
    const result = await db.query<{ job_id: string }>(
      'SELECT job_id FROM production_jobs WHERE user_id=$1 ORDER BY updated_at_ms DESC LIMIT $2',
      [userId, Math.max(1, Math.min(100, limit))],
    );
    const jobs = await Promise.all(result.rows.map(row => this.getParentJob(row.job_id)));
    return jobs.filter((job): job is DistributedParentJob => job !== null);
  }

  async retryFailedSingleSceneJob(
    jobId: string,
    userId: string,
    sceneId: string,
    nowMs: number,
    recovery?: { revisionHash: string; profileId: string; profileHash: string; expectedFrameCount: number; verifiedFrameCount: number },
  ): Promise<boolean> {
    return withTransactionOnPool(this.injectedPool, async client => {
      const j = await client.query<any>('SELECT * FROM production_jobs WHERE job_id=$1 FOR UPDATE', [jobId]);
      const job = j.rows[0];
      if (!job || job.user_id !== userId || job.status !== 'failed' || job.cancel_requested_at_ms !== null || !Array.isArray(job.scene_ids) || job.scene_ids.length !== 1 || job.scene_ids[0] !== sceneId || !Array.isArray(job.task_ids) || job.task_ids.length !== 1) return false;
      const t = await client.query<any>('SELECT * FROM production_tasks WHERE task_id=$1 AND parent_job_id=$2 FOR UPDATE', [job.task_ids[0], jobId]);
      const task = t.rows[0];
      if (!task || task.user_id !== userId || task.project_id !== job.project_id || task.scene_id !== sceneId || task.status !== 'failed' || task.output_artifact_uri || task.output_sha256 || Number(task.attempt) < 1 || Number(task.attempt) >= 5) return false;
      const r = await client.query<any>('SELECT * FROM production_runs WHERE run_id=$1 FOR UPDATE', [jobId]);
      const run = r.rows[0];
      if (!run || (run.owner_user_id && run.owner_user_id !== userId) || run.project_id !== job.project_id || !['assets-resolved','failed'].includes(String(run.stage)) || run.cancelled !== false || run.approved !== false || !run.ir || !Array.isArray(run.ir.scenes) || !run.ir.scenes.some((s: {id?: string}) => s.id === sceneId)) return false;
      const artifacts = await client.query("SELECT 1 FROM production_artifacts WHERE run_id=$1 AND artifact_kind <> 'ir' LIMIT 1", [jobId]);
      if (artifacts.rows.length) return false;

      if (recovery) {
        if (run.stage !== 'failed' || run.last_failure_class !== 'FRAME_STALLED' ||
            run.revision_hash !== recovery.revisionHash || !Number.isInteger(recovery.expectedFrameCount) ||
            recovery.expectedFrameCount < 1 || !Number.isInteger(recovery.verifiedFrameCount) ||
            recovery.verifiedFrameCount < 1 || recovery.verifiedFrameCount >= recovery.expectedFrameCount ||
            !/^[a-f0-9]{64}$/.test(recovery.profileHash)) return false;
        const frames = await client.query<any>(
          `SELECT COUNT(*)::int AS frame_count, MIN(frame_number)::int AS min_frame,
                  MAX(frame_number)::int AS max_frame,
                  COUNT(DISTINCT profile_id)::int AS profile_count,
                  COUNT(DISTINCT profile_hash)::int AS hash_count
           FROM production_frame_checkpoints
           WHERE run_id=$1 AND scene_id=$2 AND revision_hash=$3 AND profile_id=$4 AND profile_hash=$5`,
          [jobId, sceneId, recovery.revisionHash, recovery.profileId, recovery.profileHash],
        );
        const f = frames.rows[0];
        if (Number(f?.frame_count) !== recovery.verifiedFrameCount || Number(f?.min_frame) !== 1 ||
            Number(f?.max_frame) !== recovery.verifiedFrameCount || Number(f?.profile_count) !== 1 ||
            Number(f?.hash_count) !== 1) return false;
        const history = Array.isArray(run.history) ? run.history : [];
        history.push({
          seq: history.length + 1, timestamp: new Date(nowMs).toISOString(),
          actor: userId, event: 'stalled-frame-recovery-queued', stage: 'assets-resolved',
          revisionHash: recovery.revisionHash,
          notes: `Preserved ${recovery.verifiedFrameCount}/${recovery.expectedFrameCount} verified frames; profile=${recovery.profileId}; R2 preflight passed.`,
        });
        const ru = await client.query(
          `UPDATE production_runs SET stage='assets-resolved', error_message=NULL,
             render_profile=$1, render_profile_hash=$2, history=$3::jsonb,
             updated_at=NOW(), version=version+1
           WHERE run_id=$4 AND stage='failed' AND last_failure_class='FRAME_STALLED'
             AND revision_hash=$5 AND cancelled=FALSE AND approved=FALSE`,
          [recovery.profileId, recovery.profileHash, JSON.stringify(history), jobId, recovery.revisionHash],
        );
        if (ru.rowCount !== 1) throw new Error('PRODUCTION_RECOVERY_RUN_CAS_CONFLICT');
      } else if (run.stage !== 'assets-resolved') {
        return false;
      }

      const ju = await client.query("UPDATE production_jobs SET status='queued',error_message=NULL,cancel_requested_at_ms=NULL,updated_at_ms=$1,version=version+1 WHERE job_id=$2 AND status='failed'", [nowMs,jobId]);
      if (ju.rowCount !== 1) throw new Error('PRODUCTION_RETRY_JOB_CAS_CONFLICT');
      const nextMaxAttempts = Math.max(Number(task.attempt) + 1, Number(task.render_failure_count ?? 0) + 1);
      const progress = recovery ? Math.min(99, Math.floor((recovery.verifiedFrameCount / recovery.expectedFrameCount) * 100)) : Number(task.progress_percent ?? 0);
      const tu = await client.query(
        `UPDATE production_tasks SET status='queued',worker_id=NULL,lease_expires_at_ms=NULL,
           max_attempts=$1,progress_percent=$2,error_message=NULL,next_eligible_at_ms=NULL,
           updated_at_ms=$3,version=version+1
         WHERE task_id=$4 AND status='failed' AND output_artifact_uri IS NULL AND output_sha256 IS NULL`,
        [nextMaxAttempts, progress, nowMs, task.task_id],
      );
      if (tu.rowCount !== 1) throw new Error('PRODUCTION_RETRY_TASK_CAS_CONFLICT');
      await client.query("INSERT INTO production_events (aggregate_type,aggregate_id,event_type,actor,payload,created_at) VALUES ('production_job',$1,'production.job.retry_requested',$2,$3::jsonb,now())", [jobId,userId,JSON.stringify({sceneId,attempt:Number(task.attempt)+1,previousAttempts:Number(task.attempt),recovery:recovery ? 'verified-frame-resume' : 'single-scene-retry', ...(recovery ? {verifiedFrameCount:recovery.verifiedFrameCount,expectedFrameCount:recovery.expectedFrameCount,profileId:recovery.profileId,profileHash:recovery.profileHash} : {})})]);
      return true;
    });
  }

  async saveTask(task: SceneWorkerTask, expectedVersion: number | null): Promise<boolean> {
    return withTransactionOnPool(this.injectedPool, async client => {
      const renderFailures = task.renderFailureCount ?? 0;
      const infraCount = task.infraInterruptionCount ?? 0;
      const maxInfra = task.maxInfraInterruptions ?? (task.maxAttempts === 1 ? 0 : 12);
      if (expectedVersion === null) {
        const result = await client.query(
          `INSERT INTO production_tasks
           (task_id,parent_job_id,user_id,project_id,scene_id,scene_index,status,worker_id,
            lease_expires_at_ms,attempt,max_attempts,progress_percent,output_artifact_uri,
            output_sha256,error_message,attempt_history,version,created_at_ms,updated_at_ms,
            render_failure_count,infra_interruption_count,max_infra_interruptions,next_eligible_at_ms,last_failure_class)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,1,$17,$18,$19,$20,$21,$22,$23)
           ON CONFLICT DO NOTHING`,
          [task.taskId,task.parentJobId,task.userId,task.projectId,task.sceneId,task.sceneIndex,
           task.status,task.workerId,task.leaseExpiresAtMs,task.attempt,task.maxAttempts,
           task.progressPercent,task.outputArtifactUri ?? null,task.outputSha256 ?? null,
           task.errorMessage ?? null,JSON.stringify(task.attemptHistory ?? []),task.createdAtMs,task.updatedAtMs,
           renderFailures,infraCount,maxInfra,task.nextEligibleAtMs ?? null,task.lastFailureClass ?? null],
        );
        return (result.rowCount ?? 0) === 1;
      }
      const result = await client.query(
        `UPDATE production_tasks SET status=$1,worker_id=$2,lease_expires_at_ms=$3,
         attempt=$4,max_attempts=$5,progress_percent=$6,output_artifact_uri=$7,
         output_sha256=$8,error_message=$9,attempt_history=$10::jsonb,updated_at_ms=$11,
         render_failure_count=$12,infra_interruption_count=$13,max_infra_interruptions=$14,
         next_eligible_at_ms=$15,last_failure_class=$16,
         version=version+1 WHERE task_id=$17 AND version=$18`,
        [task.status,task.workerId,task.leaseExpiresAtMs,task.attempt,task.maxAttempts,
         task.progressPercent,task.outputArtifactUri ?? null,task.outputSha256 ?? null,
         task.errorMessage ?? null,JSON.stringify(task.attemptHistory ?? []),task.updatedAtMs,
         renderFailures,infraCount,maxInfra,task.nextEligibleAtMs ?? null,task.lastFailureClass ?? null,
         task.taskId,expectedVersion],
      );
      return (result.rowCount ?? 0) === 1;
    });
  }
}

interface ProductionRunRow {
  run_id: string;
  owner_user_id: string | null;
  project_id: string;
  stage: ProductionPipelineStage;
  cancelled: boolean;
  revision_hash: string;
  approved: boolean;
  approved_by: string | null;
  approved_at: string | null;
  ir: ProductionIr | null;
  ir_object_key: string | null;
  ir_storage_sha256: string | null;
  scene_checkpoints: Record<string, SceneCheckpoint> | null;
  history: ProductionRunRecord['history'] | null;
  qa_report: QaReviewReport | null;
  scene_qa_reports: Record<string, QaReviewReport> | null;
  export_job_id: string | null;
  export_lease_owner: string | null;
  export_lease_expires_at_ms: string | number | null;
  final_artifact: ProductionFinalArtifact | null;
  error_message: string | null;
  render_profile?: RenderProfileId | null;
  render_profile_hash?: string | null;
  frame_telemetry?: Record<string, SceneRenderTelemetrySnapshot> | null;
  shot_manifests?: Record<string, ShotRenderManifest> | null;
  last_failure_class?: RenderFailureClass | null;
  version: number;
}

function rowToStoredRun(row: ProductionRunRow): ProductionRunRecord {
  const leaseExpires = row.export_lease_expires_at_ms === null || row.export_lease_expires_at_ms === undefined
    ? undefined
    : Number(row.export_lease_expires_at_ms);
  const parsedIr = parsePgJson<ProductionIr>(row.ir);
  const parsedCheckpoints = parsePgJson<Record<string, SceneCheckpoint>>(row.scene_checkpoints) ?? {};
  const parsedHistory = parsePgJson<ProductionRunRecord['history']>(row.history) ?? [];
  const parsedQaReport = parsePgJson<QaReviewReport>(row.qa_report);
  const parsedSceneQaReports = parsePgJson<Record<string, QaReviewReport>>(row.scene_qa_reports);
  const parsedFinalArtifact = parsePgJson<ProductionFinalArtifact>(row.final_artifact);
  const parsedFrameTelemetry = parsePgJson<Record<string, SceneRenderTelemetrySnapshot>>(row.frame_telemetry);
  const parsedShotManifests = parsePgJson<Record<string, ShotRenderManifest>>(row.shot_manifests);
  return {
    runId: row.run_id,
    ...(row.owner_user_id ? { ownerUserId: row.owner_user_id } : {}),
    projectId: row.project_id,
    stage: row.stage,
    cancelled: parsePgBoolean(row.cancelled),
    revisionHash: row.revision_hash,
    approved: parsePgBoolean(row.approved),
    ...(row.approved_by ? { approvedBy: row.approved_by } : {}),
    ...(row.approved_at ? { approvedAt: row.approved_at } : {}),
    ir: parsedIr as ProductionIr,
    ...(row.ir_object_key ? { irObjectKey: row.ir_object_key } : {}),
    ...(row.ir_storage_sha256 ? { irStorageSha256: row.ir_storage_sha256 } : {}),
    sceneCheckpoints: parsedCheckpoints,
    history: parsedHistory,
    ...(parsedQaReport ? { qaReport: parsedQaReport } : {}),
    ...(parsedSceneQaReports ? { sceneQaReports: parsedSceneQaReports } : {}),
    ...(row.export_job_id ? { exportJobId: row.export_job_id } : {}),
    ...(row.export_lease_owner ? { exportLeaseOwner: row.export_lease_owner } : {}),
    ...(typeof leaseExpires === 'number' && Number.isFinite(leaseExpires) ? { exportLeaseExpiresAtMs: leaseExpires } : {}),
    ...(parsedFinalArtifact ? { finalArtifact: parsedFinalArtifact } : {}),
    ...(row.error_message ? { errorMessage: row.error_message } : {}),
    ...(row.render_profile ? { renderProfile: row.render_profile } : {}),
    ...(row.render_profile_hash ? { renderProfileHash: row.render_profile_hash } : {}),
    ...(parsedFrameTelemetry ? { frameTelemetry: parsedFrameTelemetry } : {}),
    ...(parsedShotManifests ? { shotManifests: parsedShotManifests } : {}),
    ...(row.last_failure_class ? { lastFailureClass: row.last_failure_class } : {}),
  };
}

/**
 * PostgreSQL-backed production checkpoint repository with optimistic CAS locking
 * on `production_runs.version` and R2 offloading for large IR snapshots (> 600 KB).
 */
export class PostgresProductionCheckpointStore {
  private readonly inlineIrLimitBytes = 600 * 1024;

  constructor(private readonly injectedPool?: PostgresPoolLike) {}

  private async pool(): Promise<PostgresPoolLike> {
    if (this.injectedPool) return this.injectedPool;
    await ensurePostgresProductionSchema();
    return getPostgresPool();
  }

  private async hydrateRun(stored: ProductionRunRecord): Promise<ProductionRunRecord> {
    const inlineIr = parsePgJson<ProductionIr>(stored.ir);
    if (inlineIr && typeof inlineIr === 'object' && Array.isArray(inlineIr.scenes)) {
      return inlineIr === stored.ir ? stored : { ...stored, ir: inlineIr };
    }
    if (!stored.irObjectKey || !stored.irStorageSha256) {
      throw new Error(inlineIr ? 'PRODUCTION_IR_CHECKPOINT_INVALID' : 'PRODUCTION_IR_CHECKPOINT_MISSING');
    }
    const result = await readR2Object(stored.irObjectKey, 25 * 1024 * 1024);
    const ir = ProductionIrSchema.parse(JSON.parse(result.body.toString('utf8')));
    const hash = computeIrSnapshotHash(ir);
    if (hash !== stored.irStorageSha256) throw new Error('PRODUCTION_IR_CHECKPOINT_INTEGRITY_FAILED');
    return { ...stored, ir };
  }

  private async prepareIrColumns(run: ProductionRunRecord): Promise<{
    irJson: string | null;
    irObjectKey: string | null;
    irStorageSha256: string | null;
  }> {
    const serialized = JSON.stringify(run.ir);
    const bytes = Buffer.from(serialized, 'utf8');
    if (bytes.length <= this.inlineIrLimitBytes) {
      return { irJson: serialized, irObjectKey: null, irStorageSha256: null };
    }
    if (!isR2Configured()) throw new Error('PRODUCTION_IR_TOO_LARGE_REQUIRES_R2');
    const sha256 = computeIrSnapshotHash(run.ir);
    const owner = (run.ownerUserId ?? 'system').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'system';
    const runId = run.runId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'run';
    const objectKey = `users/${owner}/production/${runId}/checkpoint-ir/${sha256}.json`;
    await uploadR2Object(objectKey, bytes, 'application/json');
    const head = await inspectR2Object(objectKey);
    if (!head.ok || Number(head.headers.get('content-length') ?? 0) !== bytes.length) {
      throw new Error('PRODUCTION_IR_CHECKPOINT_R2_VERIFICATION_FAILED');
    }
    return { irJson: null, irObjectKey: objectKey, irStorageSha256: sha256 };
  }

  private async getRunRow(runId: string): Promise<{ record: ProductionRunRecord; version: number } | null> {
    const db = await this.pool();
    const res = await db.query<ProductionRunRow>(
      'SELECT * FROM production_runs WHERE run_id = $1',
      [runId],
    );
    const row = res.rows[0];
    if (!row) return null;
    return { record: rowToStoredRun(row), version: Number(row.version) };
  }

  async getRun(runId: string): Promise<ProductionRunRecord | null> {
    const found = await this.getRunRow(runId);
    return found ? await this.hydrateRun(found.record) : null;
  }

  async createRun(
    runId: string,
    ir: ProductionIr,
    actor = 'system',
    ownerUserId?: string,
    options?: { renderProfile?: RenderProfileId; renderProfileHash?: string },
  ): Promise<ProductionRunRecord> {
    const now = new Date().toISOString();
    const clonedIr = JSON.parse(JSON.stringify(ir)) as ProductionIr;
    const revisionHash = computeIrSnapshotHash(clonedIr);
    const sceneCheckpoints: Record<string, SceneCheckpoint> = {};
    for (const scene of clonedIr.scenes) {
      sceneCheckpoints[scene.id] = { sceneId: scene.id, status: 'pending', updatedAt: now };
    }
    const run: ProductionRunRecord = {
      runId,
      ...(ownerUserId ? { ownerUserId } : {}),
      projectId: clonedIr.projectId,
      stage: 'brief-compiled',
      cancelled: false,
      revisionHash,
      approved: false,
      ...(options?.renderProfile ? { renderProfile: options.renderProfile } : {}),
      ...(options?.renderProfileHash ? { renderProfileHash: options.renderProfileHash } : {}),
      ir: clonedIr,
      sceneCheckpoints,
      history: [{
        seq: 1,
        timestamp: now,
        actor,
        event: 'run-created',
        stage: 'brief-compiled',
        revisionHash,
        notes: `Initialized with ${clonedIr.scenes.length} scene(s).`,
      }],
    };
    const { irJson, irObjectKey, irStorageSha256 } = await this.prepareIrColumns(run);
    const inserted = await withTransactionOnPool(this.injectedPool, async client => {
      const res = await client.query(
        `INSERT INTO production_runs (
          run_id, owner_user_id, project_id, stage, cancelled, revision_hash,
          approved, approved_by, approved_at, ir, ir_object_key, ir_storage_sha256,
          scene_checkpoints, history, qa_report, scene_qa_reports,
          export_job_id, export_lease_owner, export_lease_expires_at_ms,
          final_artifact, error_message, render_profile, render_profile_hash, version
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10::jsonb, $11, $12,
          $13::jsonb, $14::jsonb, $15::jsonb, $16::jsonb,
          $17, $18, $19,
          $20::jsonb, $21, $22, $23, 1
        ) ON CONFLICT DO NOTHING`,
        [
          run.runId, run.ownerUserId ?? null, run.projectId, run.stage, run.cancelled, run.revisionHash,
          run.approved, run.approvedBy ?? null, run.approvedAt ?? null, irJson, irObjectKey, irStorageSha256,
          JSON.stringify(run.sceneCheckpoints), JSON.stringify(run.history),
          run.qaReport ? JSON.stringify(run.qaReport) : null,
          run.sceneQaReports ? JSON.stringify(run.sceneQaReports) : null,
          run.exportJobId ?? null, run.exportLeaseOwner ?? null, run.exportLeaseExpiresAtMs ?? null,
          run.finalArtifact ? JSON.stringify(run.finalArtifact) : null,
          run.errorMessage ?? null,
          run.renderProfile ?? null,
          run.renderProfileHash ?? null,
        ],
      );
      return (res.rowCount ?? 0) === 1;
    });
    if (!inserted) throw new Error(`RUN_ALREADY_EXISTS: ${runId}`);
    return run;
  }

  async saveStageCheckpoint(
    runId: string,
    stage: Exclude<ProductionPipelineStage, 'approved' | 'cancelled'>,
    updatedIr: ProductionIr,
    actor = 'pipeline',
    notes?: string,
  ): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      run.ir = JSON.parse(JSON.stringify(updatedIr)) as ProductionIr;
      run.revisionHash = computeIrSnapshotHash(run.ir);
      run.stage = stage;
      return this.audit(run, actor, `checkpoint:${stage}`, notes);
    });
  }

  async markSceneCompleted(
    runId: string,
    sceneId: string,
    artifactHash: string,
    actor = 'worker',
    artifactUri?: string,
    artifactByteLength?: number,
  ): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      const existing = run.sceneCheckpoints[sceneId];
      if (!existing) throw new Error(`SCENE_NOT_FOUND: ${sceneId}`);
      if (existing.status === 'completed') {
        const sameArtifact = existing.artifactHash === artifactHash &&
          (existing.artifactUri ?? '') === (artifactUri ?? '') &&
          (existing.artifactByteLength ?? null) === (Number.isSafeInteger(artifactByteLength) && artifactByteLength! > 0 ? artifactByteLength : null);
        if (sameArtifact) return run;
        throw new Error(`SCENE_ARTIFACT_ALREADY_CHECKPOINTED: ${sceneId}`);
      }
      run.sceneCheckpoints[sceneId] = {
        sceneId,
        status: 'completed',
        artifactHash,
        ...(artifactUri ? { artifactUri } : {}),
        ...(Number.isSafeInteger(artifactByteLength) && artifactByteLength! > 0 ? { artifactByteLength } : {}),
        updatedAt: new Date().toISOString(),
      };
      const checkpoints = Object.values(run.sceneCheckpoints);
      if (checkpoints.length > 0 && checkpoints.every(scene => scene.status === 'completed')) {
        run.stage = 'scenes-rendered';
      }
      return this.audit(run, actor, `scene-completed:${sceneId}`);
    });
  }

  async saveSceneQaReport(runId: string, sceneId: string, report: QaReviewReport, actor = 'scene-qa-worker'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      if (!run.sceneCheckpoints[sceneId]) throw new Error(`SCENE_NOT_FOUND: ${sceneId}`);
      run.sceneQaReports ??= {};
      run.sceneQaReports[sceneId] = JSON.parse(JSON.stringify(report)) as QaReviewReport;
      return this.audit(run, actor, `scene-qa-reviewed:${sceneId}`, `passed=${report.passed}; score=${report.score}; issues=${report.issues.length}`);
    });
  }

  async saveQaReport(runId: string, report: QaReviewReport, actor = 'independent-qa'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      run.qaReport = JSON.parse(JSON.stringify(report)) as QaReviewReport;
      return this.audit(run, actor, 'independent-qa-reviewed', `passed=${report.passed}; score=${report.score}; issues=${report.issues.length}`);
    });
  }

  async saveRenderProfile(runId: string, profileId: RenderProfileId, profileHash: string, actor = 'orchestrator'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.renderProfile && (run.renderProfile !== profileId || (run.renderProfileHash && run.renderProfileHash !== profileHash))) {
        throw new Error(`RENDER_PROFILE_IMMUTABLE_CONFLICT: run ${runId} already locked to ${run.renderProfile}`);
      }
      run.renderProfile = profileId;
      run.renderProfileHash = profileHash;
      return this.audit(run, actor, 'render-profile-locked', `profile=${profileId}; hash=${profileHash.slice(0, 16)}`);
    });
  }

  async saveSceneTelemetry(runId: string, sceneId: string, telemetry: SceneRenderTelemetrySnapshot, manifest?: ShotRenderManifest): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) return run;
      run.frameTelemetry ??= {};
      run.frameTelemetry[sceneId] = JSON.parse(JSON.stringify(telemetry)) as SceneRenderTelemetrySnapshot;
      if (manifest) {
        run.shotManifests ??= {};
        run.shotManifests[sceneId] = JSON.parse(JSON.stringify(manifest)) as ShotRenderManifest;
      }
      return run;
    });
  }

  async recordFailureClass(runId: string, failureClass: RenderFailureClass): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) return run;
      run.lastFailureClass = failureClass;
      return run;
    });
  }

  async claimFinalExport(runId: string, workerId: string, leaseDurationMs = 120_000): Promise<boolean> {
    let claimed = false;
    await this.mutate(runId, run => {
      claimed = false;
      const now = Date.now();
      if (run.approved || run.cancelled || run.stage === 'failed' || run.exportJobId || run.finalArtifact) return run;
      if (run.exportLeaseOwner && (run.exportLeaseExpiresAtMs ?? 0) > now && run.exportLeaseOwner !== workerId) return run;
      run.exportLeaseOwner = workerId;
      run.exportLeaseExpiresAtMs = now + Math.max(15_000, leaseDurationMs);
      claimed = true;
      return this.audit(run, workerId, 'final-export-lease-claimed', `expiresAtMs=${run.exportLeaseExpiresAtMs}`);
    });
    return claimed;
  }

  async renewFinalExportLease(runId: string, workerId: string, leaseDurationMs = 120_000): Promise<boolean> {
    let renewed = false;
    await this.mutate(runId, run => {
      renewed = false;
      const now = Date.now();
      if (run.exportLeaseOwner !== workerId || (run.exportLeaseExpiresAtMs ?? 0) <= now || run.exportJobId || run.finalArtifact || run.cancelled || run.stage === 'failed') return run;
      run.exportLeaseExpiresAtMs = now + Math.max(15_000, leaseDurationMs);
      renewed = true;
      return run;
    });
    return renewed;
  }

  async releaseFinalExportLease(runId: string, workerId: string): Promise<boolean> {
    let released = false;
    await this.mutate(runId, run => {
      released = false;
      if (run.exportLeaseOwner !== workerId || run.exportJobId || run.cancelled || run.stage === 'failed') return run;
      delete run.exportLeaseOwner;
      delete run.exportLeaseExpiresAtMs;
      released = true;
      return this.audit(run, workerId, 'final-export-lease-released');
    });
    return released;
  }

  async attachExportJob(runId: string, exportJobId: string, actor = 'production-orchestrator', workerId?: string): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled || run.stage === 'failed') throw new Error('RUN_NOT_ACTIVE');
      if (run.exportJobId && run.exportJobId !== exportJobId) throw new Error('FINAL_EXPORT_JOB_ALREADY_ATTACHED');
      if (run.exportLeaseOwner && run.exportLeaseOwner !== workerId) throw new Error('FINAL_EXPORT_LEASE_NOT_OWNED');
      run.exportJobId = exportJobId;
      delete run.exportLeaseOwner;
      delete run.exportLeaseExpiresAtMs;
      run.stage = 'qa-reviewed';
      return this.audit(run, actor, 'final-audio-aware-export-queued', `exportJobId=${exportJobId}`);
    });
  }

  async recordFinalArtifact(runId: string, artifact: ProductionFinalArtifact, actor = 'export-worker'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled || run.stage === 'failed') throw new Error('RUN_NOT_ACTIVE');
      if (run.finalArtifact) {
        if (run.finalArtifact.exportId === artifact.exportId && run.finalArtifact.sha256 === artifact.sha256) return run;
        throw new Error('FINAL_ARTIFACT_ALREADY_RECORDED');
      }
      if (!run.qaReport?.passed) throw new Error('FINAL_ARTIFACT_REQUIRES_PASSED_QA');
      run.finalArtifact = JSON.parse(JSON.stringify(artifact)) as ProductionFinalArtifact;
      run.stage = 'awaiting-approval';
      return this.audit(run, actor, 'final-r2-artifact-persisted', `exportId=${artifact.exportId}; sha256=${artifact.sha256}`);
    });
  }

  async failRun(runId: string, message: string, actor = 'production-orchestrator'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      run.stage = 'failed';
      run.errorMessage = sanitizeProductionFailureMessage(message);
      return this.audit(run, actor, 'run-failed', run.errorMessage);
    });
  }

  async requestPartialSceneRerender(runId: string, sceneIds: string[], reason: string, actor = 'reviewer'): Promise<string[]> {
    let invalidated: string[] = [];
    await this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      const now = new Date().toISOString();
      invalidated = [];
      for (const id of sceneIds) {
        if (run.sceneCheckpoints[id]) {
          run.sceneCheckpoints[id] = { sceneId: id, status: 'invalidated', updatedAt: now };
          invalidated.push(id);
        }
      }
      run.stage = 'assets-resolved';
      return this.audit(run, actor, 'partial-rerender-requested', `${reason} (scenes: ${invalidated.join(', ')})`);
    });
    return invalidated;
  }

  async getScenesPendingRender(runId: string): Promise<string[]> {
    const run = await this.getRun(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    return Object.values(run.sceneCheckpoints)
      .filter(scene => scene.status !== 'completed')
      .map(scene => scene.sceneId);
  }

  async listRunsPendingFinalExport(): Promise<ProductionRunRecord[]> {
    const db = await this.pool();
    const res = await db.query<ProductionRunRow>(
      `SELECT * FROM production_runs
       WHERE cancelled = FALSE AND approved = FALSE AND final_artifact IS NULL
         AND stage IN ('assets-resolved', 'scenes-rendered', 'audio-mixed', 'qa-reviewed')
       ORDER BY updated_at ASC
       LIMIT 25`,
    );
    const candidates = res.rows
      .map(rowToStoredRun)
      .filter(run =>
        Object.values(run.sceneCheckpoints).length > 0 &&
        Object.values(run.sceneCheckpoints).every(scene => scene.status === 'completed'),
      );
    return await Promise.all(candidates.map(run => this.hydrateRun(run)));
  }

  async cancelRun(runId: string, actor = 'user', reason = 'User requested cancellation'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      run.cancelled = true;
      run.stage = 'cancelled';
      delete run.exportLeaseOwner;
      delete run.exportLeaseExpiresAtMs;
      return this.audit(run, actor, 'run-cancelled', reason);
    });
  }

  async approveRun(runId: string, reviewerId: string, notes?: string): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      if (!run.finalArtifact || run.stage !== 'awaiting-approval' || !run.qaReport?.passed) {
        throw new Error('PRODUCTION_ARTIFACT_NOT_READY_FOR_APPROVAL');
      }
      if (Object.values(run.sceneCheckpoints).some(scene => scene.status !== 'completed')) {
        throw new Error('SCENES_NOT_COMPLETE');
      }
      run.approved = true;
      run.stage = 'approved';
      run.approvedBy = reviewerId;
      run.approvedAt = new Date().toISOString();
      run.ir.approvalState = {
        status: 'approved',
        approvedBy: reviewerId,
        approvedAt: run.approvedAt,
        lockedRevisionHash: run.revisionHash,
      };
      return this.audit(run, reviewerId, 'run-approved', notes);
    });
  }

  private audit(run: ProductionRunRecord, actor: string, event: string, notes?: string): ProductionRunRecord {
    run.history.push({
      seq: run.history.length + 1,
      timestamp: new Date().toISOString(),
      actor,
      event,
      stage: run.stage,
      revisionHash: run.revisionHash,
      notes,
    });
    return run;
  }

  private async mutate(runId: string, update: (run: ProductionRunRecord) => ProductionRunRecord): Promise<ProductionRunRecord> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = await this.getRunRow(runId);
      if (!current) throw new Error(`RUN_NOT_FOUND: ${runId}`);
      const hydrated = await this.hydrateRun(current.record);
      const next = update(JSON.parse(JSON.stringify(hydrated)) as ProductionRunRecord);
      const { irJson, irObjectKey, irStorageSha256 } = await this.prepareIrColumns(next);
      const saved = await withTransactionOnPool(this.injectedPool, async client => {
        const res = await client.query(
          `UPDATE production_runs SET
            stage = $1,
            cancelled = $2,
            revision_hash = $3,
            approved = $4,
            approved_by = $5,
            approved_at = $6,
            ir = $7::jsonb,
            ir_object_key = $8,
            ir_storage_sha256 = $9,
            scene_checkpoints = $10::jsonb,
            history = $11::jsonb,
            qa_report = $12::jsonb,
            scene_qa_reports = $13::jsonb,
            export_job_id = $14,
            export_lease_owner = $15,
            export_lease_expires_at_ms = $16,
            final_artifact = $17::jsonb,
            error_message = $18,
            render_profile = $19,
            render_profile_hash = $20,
            frame_telemetry = $21::jsonb,
            shot_manifests = $22::jsonb,
            last_failure_class = $23,
            version = version + 1,
            updated_at = NOW()
           WHERE run_id = $24 AND version = $25`,
          [
            next.stage,
            next.cancelled,
            next.revisionHash,
            next.approved,
            next.approvedBy ?? null,
            next.approvedAt ?? null,
            irJson,
            irObjectKey,
            irStorageSha256,
            JSON.stringify(next.sceneCheckpoints),
            JSON.stringify(next.history),
            next.qaReport ? JSON.stringify(next.qaReport) : null,
            next.sceneQaReports ? JSON.stringify(next.sceneQaReports) : null,
            next.exportJobId ?? null,
            next.exportLeaseOwner ?? null,
            next.exportLeaseExpiresAtMs ?? null,
            next.finalArtifact ? JSON.stringify(next.finalArtifact) : null,
            next.errorMessage ?? null,
            next.renderProfile ?? null,
            next.renderProfileHash ?? null,
            next.frameTelemetry ? JSON.stringify(next.frameTelemetry) : null,
            next.shotManifests ? JSON.stringify(next.shotManifests) : null,
            next.lastFailureClass ?? null,
            runId,
            current.version,
          ],
        );
        return (res.rowCount ?? 0) === 1;
      });
      if (saved) return next;
    }
    throw new Error('CHECKPOINT_CONCURRENT_MODIFICATION');
  }
}

export class PostgresFrameCheckpointDb implements FrameCheckpointDbAdapter {
  constructor(private readonly injectedPool?: PostgresPoolLike) {}

  private async pool(): Promise<PostgresPoolLike> {
    if (this.injectedPool) return this.injectedPool;
    await ensurePostgresProductionSchema();
    return getPostgresPool();
  }

  async listVerifiedFrames(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
  }): Promise<DurableFrameCheckpoint[]> {
    const db = await this.pool();
    const res = await db.query<{
      run_id: string;
      scene_id: string;
      revision_hash: string;
      profile_id: RenderProfileId;
      profile_hash: string;
      frame_number: number;
      sha256: string;
      byte_length: string | number;
      width: number;
      height: number;
      r2_object_key: string;
      wall_duration_ms: number;
      cpu_duration_ms: number;
      rss_mb: number | null;
      worker_id: string;
      attempt: number;
      verified_at: Date | string;
    }>(
      `SELECT run_id, scene_id, revision_hash, profile_id, profile_hash, frame_number,
              sha256, byte_length, width, height, r2_object_key,
              wall_duration_ms, cpu_duration_ms, rss_mb, worker_id, attempt, verified_at
       FROM production_frame_checkpoints
       WHERE run_id = $1 AND scene_id = $2 AND revision_hash = $3 AND profile_hash = $4
       ORDER BY frame_number ASC`,
      [scope.runId, scope.sceneId, scope.revisionHash, scope.profileHash],
    );
    return res.rows.map(row => ({
      runId: row.run_id,
      sceneId: row.scene_id,
      revisionHash: row.revision_hash,
      profileId: row.profile_id,
      profileHash: row.profile_hash,
      frameNumber: Number(row.frame_number),
      sha256: row.sha256,
      byteLength: Number(row.byte_length),
      width: Number(row.width),
      height: Number(row.height),
      r2ObjectKey: row.r2_object_key,
      wallDurationMs: Number(row.wall_duration_ms),
      cpuDurationMs: Number(row.cpu_duration_ms),
      rssMb: row.rss_mb === null || row.rss_mb === undefined ? null : Number(row.rss_mb),
      workerId: row.worker_id,
      attempt: Number(row.attempt),
      verifiedAt: row.verified_at instanceof Date ? row.verified_at.toISOString() : String(row.verified_at),
    }));
  }

  async getVerifiedFrame(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
    frameNumber: number;
  }): Promise<DurableFrameCheckpoint | null> {
    const db = await this.pool();
    const res = await db.query<{
      run_id: string;
      scene_id: string;
      revision_hash: string;
      profile_id: RenderProfileId;
      profile_hash: string;
      frame_number: number;
      sha256: string;
      byte_length: string | number;
      width: number;
      height: number;
      r2_object_key: string;
      wall_duration_ms: number;
      cpu_duration_ms: number;
      rss_mb: number | null;
      worker_id: string;
      attempt: number;
      verified_at: Date | string;
    }>(
      `SELECT run_id, scene_id, revision_hash, profile_id, profile_hash, frame_number,
              sha256, byte_length, width, height, r2_object_key,
              wall_duration_ms, cpu_duration_ms, rss_mb, worker_id, attempt, verified_at
       FROM production_frame_checkpoints
       WHERE run_id = $1 AND scene_id = $2 AND revision_hash = $3 AND profile_hash = $4 AND frame_number = $5
       LIMIT 1`,
      [scope.runId, scope.sceneId, scope.revisionHash, scope.profileHash, scope.frameNumber],
    );
    const row = res.rows[0];
    if (!row) return null;
    return {
      runId: row.run_id,
      sceneId: row.scene_id,
      revisionHash: row.revision_hash,
      profileId: row.profile_id,
      profileHash: row.profile_hash,
      frameNumber: Number(row.frame_number),
      sha256: row.sha256,
      byteLength: Number(row.byte_length),
      width: Number(row.width),
      height: Number(row.height),
      r2ObjectKey: row.r2_object_key,
      wallDurationMs: Number(row.wall_duration_ms),
      cpuDurationMs: Number(row.cpu_duration_ms),
      rssMb: row.rss_mb === null || row.rss_mb === undefined ? null : Number(row.rss_mb),
      workerId: row.worker_id,
      attempt: Number(row.attempt),
      verifiedAt: row.verified_at instanceof Date ? row.verified_at.toISOString() : String(row.verified_at),
    };
  }

  async listDistinctProfileScopes(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
  }): Promise<DistinctCheckpointProfileScope[]> {
    const db = await this.pool();
    const res = await db.query<{
      profile_id: string;
      profile_hash: string;
      frame_count: string | number;
    }>(
      `SELECT profile_id, profile_hash, COUNT(*)::int AS frame_count
       FROM production_frame_checkpoints
       WHERE run_id = $1 AND scene_id = $2 AND revision_hash = $3
       GROUP BY profile_id, profile_hash
       ORDER BY profile_id ASC, profile_hash ASC`,
      [scope.runId, scope.sceneId, scope.revisionHash],
    );
    return res.rows.map(row => ({
      profileId: row.profile_id,
      profileHash: row.profile_hash,
      frameCount: Number(row.frame_count),
    }));
  }

  async upsertVerifiedFrame(
    frame: DurableFrameCheckpoint,
    policy: 'immutable' | 'allow-replace' = 'immutable',
  ): Promise<{ checkpoint: DurableFrameCheckpoint; deduplicated: boolean }> {
    return withTransactionOnPool(this.injectedPool, async client => {
      const existing = await client.query<{
        sha256: string;
        r2_object_key: string;
        byte_length: string | number;
        width: number;
        height: number;
        wall_duration_ms: number;
        cpu_duration_ms: number;
        rss_mb: number | null;
        worker_id: string;
        attempt: number;
        verified_at: Date | string;
      }>(
        `SELECT sha256, r2_object_key, byte_length, width, height,
                wall_duration_ms, cpu_duration_ms, rss_mb, worker_id, attempt, verified_at
         FROM production_frame_checkpoints
         WHERE run_id = $1 AND scene_id = $2 AND revision_hash = $3 AND profile_hash = $4 AND frame_number = $5
         FOR UPDATE`,
        [frame.runId, frame.sceneId, frame.revisionHash, frame.profileHash, frame.frameNumber],
      );
      const found = existing.rows[0];
      if (found) {
        if (found.sha256 === frame.sha256 && found.r2_object_key === frame.r2ObjectKey) {
          return {
            checkpoint: {
              ...frame,
              byteLength: Number(found.byte_length),
              wallDurationMs: Number(found.wall_duration_ms),
              cpuDurationMs: Number(found.cpu_duration_ms),
              rssMb: found.rss_mb === null || found.rss_mb === undefined ? null : Number(found.rss_mb),
              workerId: found.worker_id,
              attempt: Number(found.attempt),
              verifiedAt: found.verified_at instanceof Date ? found.verified_at.toISOString() : String(found.verified_at),
            },
            deduplicated: true,
          };
        }
        if (policy === 'immutable') {
          throw new Error(`FRAME_CHECKPOINT_IMMUTABLE_CONFLICT: frame ${frame.frameNumber} already verified with sha256=${found.sha256}`);
        }
        await client.query(
          `UPDATE production_frame_checkpoints
           SET sha256 = $1, byte_length = $2, width = $3, height = $4, r2_object_key = $5,
               wall_duration_ms = $6, cpu_duration_ms = $7, rss_mb = $8, worker_id = $9, attempt = $10, verified_at = NOW()
           WHERE run_id = $11 AND scene_id = $12 AND revision_hash = $13 AND profile_hash = $14 AND frame_number = $15`,
          [
            frame.sha256, frame.byteLength, frame.width, frame.height, frame.r2ObjectKey,
            frame.wallDurationMs, frame.cpuDurationMs, frame.rssMb, frame.workerId, frame.attempt,
            frame.runId, frame.sceneId, frame.revisionHash, frame.profileHash, frame.frameNumber,
          ],
        );
        return { checkpoint: frame, deduplicated: false };
      }

      await client.query(
        `INSERT INTO production_frame_checkpoints (
          run_id, scene_id, revision_hash, profile_id, profile_hash, frame_number,
          sha256, byte_length, width, height, r2_object_key,
          wall_duration_ms, cpu_duration_ms, rss_mb, worker_id, attempt, verified_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::timestamptz)`,
        [
          frame.runId, frame.sceneId, frame.revisionHash, frame.profileId, frame.profileHash, frame.frameNumber,
          frame.sha256, frame.byteLength, frame.width, frame.height, frame.r2ObjectKey,
          frame.wallDurationMs, frame.cpuDurationMs, frame.rssMb, frame.workerId, frame.attempt, frame.verifiedAt,
        ],
      );
      return { checkpoint: frame, deduplicated: false };
    });
  }

  async getShotManifest(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
  }): Promise<ShotRenderManifest | null> {
    const db = await this.pool();
    const res = await db.query<{ manifest: ShotRenderManifest }>(
      `SELECT manifest FROM production_shot_manifests
       WHERE run_id = $1 AND scene_id = $2 AND revision_hash = $3 AND profile_hash = $4`,
      [scope.runId, scope.sceneId, scope.revisionHash, scope.profileHash],
    );
    return parsePgJson<ShotRenderManifest>(res.rows[0]?.manifest);
  }

  async saveShotManifest(manifest: ShotRenderManifest): Promise<void> {
    await withTransactionOnPool(this.injectedPool, async client => {
      await client.query(
        `INSERT INTO production_shot_manifests (run_id, scene_id, revision_hash, profile_hash, manifest, updated_at)
         VALUES ($1, $2, $3, $4, $5::jsonb, NOW())
         ON CONFLICT (run_id, scene_id, revision_hash, profile_hash)
         DO UPDATE SET manifest = EXCLUDED.manifest, updated_at = NOW()`,
        [manifest.runId, manifest.sceneId, manifest.revisionHash, manifest.profileHash, JSON.stringify(manifest)],
      );
    });
  }
}

export async function recordPostgresRenderTelemetry(
  runId: string,
  snapshot: SceneRenderTelemetrySnapshot,
  injectedPool?: PostgresPoolLike,
): Promise<void> {
  await withTransactionOnPool(injectedPool, async client => {
    await client.query(
      `INSERT INTO production_render_telemetry (run_id, scene_id, profile_id, profile_hash, snapshot)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [runId, snapshot.sceneId, snapshot.profileId, snapshot.profileHash, JSON.stringify(snapshot)],
    );
  });
}

export async function savePostgresBenchmarkReport(
  report: IsolatedRenderBenchmarkReport,
  userId?: string | null,
  injectedPool?: PostgresPoolLike,
): Promise<void> {
  await withTransactionOnPool(injectedPool, async client => {
    await client.query(
      `INSERT INTO production_benchmarks (benchmark_id, user_id, shot_id, source_revision, source_sha256, report)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       ON CONFLICT (benchmark_id) DO UPDATE SET report = EXCLUDED.report`,
      [report.benchmarkId, userId ?? null, report.shotId, report.sourceRevision, report.sourceSha256, JSON.stringify(report)],
    );
  });
}

export async function listPostgresBenchmarkReports(
  shotId?: string,
  limit = 10,
  injectedPool?: PostgresPoolLike,
): Promise<IsolatedRenderBenchmarkReport[]> {
  if (!injectedPool) await ensurePostgresProductionSchema();
  const db: PostgresPoolLike = injectedPool ?? getPostgresPool();
  const clampedLimit = Math.max(1, Math.min(50, Math.floor(limit)));
  const res = shotId
    ? await db.query<{ report: IsolatedRenderBenchmarkReport }>(
        'SELECT report FROM production_benchmarks WHERE shot_id = $1 ORDER BY created_at DESC LIMIT $2',
        [shotId, clampedLimit],
      )
    : await db.query<{ report: IsolatedRenderBenchmarkReport }>(
        'SELECT report FROM production_benchmarks ORDER BY created_at DESC LIMIT $1',
        [clampedLimit],
      );
  return res.rows
    .map(row => parsePgJson<IsolatedRenderBenchmarkReport>(row.report))
    .filter((item): item is IsolatedRenderBenchmarkReport => item !== null);
}

export async function persistPostgresIrArtifactMetadata(input: {
  artifactId: string;
  runId: string;
  userId: string;
  projectId: string;
  objectKey: string;
  sha256: string;
  byteLength: number;
  contentType: string;
}): Promise<void> {
  await withTransaction(async client => {
    const existing = await client.query<{ sha256: string; object_key: string }>(
      'SELECT sha256, object_key FROM production_artifacts WHERE artifact_id = $1',
      [input.artifactId],
    );
    if (existing.rows[0]) {
      if (existing.rows[0].sha256 !== input.sha256) {
        throw new Error('PRODUCTION_IR_METADATA_CONFLICT');
      }
      return;
    }
    await client.query(
      `INSERT INTO production_artifacts (
        artifact_id, run_id, scene_id, artifact_kind, object_key, sha256,
        byte_length, content_type, state, metadata
      ) VALUES ($1, $2, NULL, 'ir', $3, $4, $5, $6, 'uploaded', $7::jsonb)
      ON CONFLICT (artifact_id) DO NOTHING`,
      [
        input.artifactId,
        input.runId,
        input.objectKey,
        input.sha256,
        input.byteLength,
        input.contentType,
        JSON.stringify({ userId: input.userId, projectId: input.projectId }),
      ],
    );
    const verify = await client.query<{ sha256: string }>(
      'SELECT sha256 FROM production_artifacts WHERE artifact_id = $1',
      [input.artifactId],
    );
    if (!verify.rows[0] || verify.rows[0].sha256 !== input.sha256) {
      throw new Error('PRODUCTION_IR_METADATA_CONFLICT');
    }
  });
}

export async function recordPostgresSceneArtifactIntent(input: {
  runId: string;
  userId: string;
  sceneId: string;
  revisionHash: string;
  objectKey: string;
  sha256: string;
  byteLength: number;
}): Promise<string> {
  const artifactId = createHash('sha256')
    .update(`${input.runId}:${input.sceneId}:${input.revisionHash}:${input.sha256}`)
    .digest('hex');
  await withTransaction(async client => {
    const existing = await client.query<{ sha256: string; object_key: string }>(
      'SELECT sha256, object_key FROM production_artifacts WHERE artifact_id = $1',
      [artifactId],
    );
    if (existing.rows[0]) {
      if (existing.rows[0].sha256 !== input.sha256 || existing.rows[0].object_key !== input.objectKey) {
        throw new Error('PRODUCTION_SCENE_ARTIFACT_CONFLICT');
      }
      return;
    }
    await client.query(
      `INSERT INTO production_artifacts (
        artifact_id, run_id, scene_id, artifact_kind, object_key, sha256,
        byte_length, content_type, state, metadata
      ) VALUES ($1, $2, $3, 'scene', $4, $5, $6, 'video/mp4', 'uploading', $7::jsonb)
      ON CONFLICT (artifact_id) DO NOTHING`,
      [
        artifactId,
        input.runId,
        input.sceneId,
        input.objectKey,
        input.sha256,
        input.byteLength,
        JSON.stringify({ userId: input.userId, revisionHash: input.revisionHash }),
      ],
    );
    const verify = await client.query<{ sha256: string; object_key: string }>(
      'SELECT sha256, object_key FROM production_artifacts WHERE artifact_id = $1',
      [artifactId],
    );
    if (!verify.rows[0] || verify.rows[0].sha256 !== input.sha256 || verify.rows[0].object_key !== input.objectKey) {
      throw new Error('PRODUCTION_SCENE_ARTIFACT_CONFLICT');
    }
  });
  return artifactId;
}

export async function markPostgresSceneArtifactUploaded(input: {
  artifactId: string;
  objectKey: string;
  sha256: string;
}): Promise<void> {
  await withTransaction(async client => {
    const current = await client.query<{ sha256: string; object_key: string; state: string }>(
      'SELECT sha256, object_key, state FROM production_artifacts WHERE artifact_id = $1 FOR UPDATE',
      [input.artifactId],
    );
    if (!current.rows[0] || current.rows[0].sha256 !== input.sha256 || current.rows[0].object_key !== input.objectKey) {
      throw new Error('PRODUCTION_SCENE_ARTIFACT_INTENT_MISSING');
    }
    if (current.rows[0].state !== 'uploaded' && current.rows[0].state !== 'verified') {
      await client.query(
        `UPDATE production_artifacts SET state = 'uploaded', updated_at = NOW() WHERE artifact_id = $1`,
        [input.artifactId],
      );
    }
  });
}

export async function listPostgresSceneArtifactsForReconciliation(limit = 100): Promise<Array<{
  artifactId: string;
  runId: string;
  sceneId: string;
  objectKey: string;
  sha256: string;
  state: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}>> {
  await ensurePostgresProductionSchema();
  const res = await getPostgresPool().query<{
    artifact_id: string;
    run_id: string;
    scene_id: string;
    object_key: string;
    sha256: string;
    state: string;
    metadata: Record<string, unknown> | null;
    created_at: Date | string;
  }>(
    `SELECT artifact_id, run_id, scene_id, object_key, sha256, state, metadata, created_at
     FROM production_artifacts
     WHERE artifact_kind = 'scene' AND state IN ('uploading', 'uploaded')
     ORDER BY created_at ASC
     LIMIT $1`,
    [Math.max(1, Math.min(200, limit))],
  );
  return res.rows.map(row => ({
    artifactId: row.artifact_id,
    runId: row.run_id,
    sceneId: row.scene_id,
    objectKey: row.object_key,
    sha256: row.sha256,
    state: row.state,
    metadata: row.metadata ?? {},
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
  }));
}

export async function markPostgresSceneArtifactOrphanCandidate(artifactId: string, orphanedAtIso: string): Promise<boolean> {
  return withTransaction(async client => {
    const res = await client.query(
      `UPDATE production_artifacts
       SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('reconcileState', 'orphan-candidate', 'orphanedAt', $2::text),
           updated_at = NOW()
       WHERE artifact_id = $1`,
      [artifactId, orphanedAtIso],
    );
    return (res.rowCount ?? 0) === 1;
  });
}

/**
 * Atomic per-user rolling-window rate limit backed by PostgreSQL (`api_rate_limits`).
 * Uses row-level locking (`SELECT ... FOR UPDATE`) inside a transaction so concurrent
 * instances cannot exceed the configured limit.
 */
export async function consumePostgresRateLimit(
  uid: string,
  scope: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<boolean> {
  const rateKey = `${uid}:${scope}`;
  const cutoff = now - windowMs;
  return withTransaction(async client => {
    await client.query(
      `INSERT INTO api_rate_limits (rate_key, timestamps, updated_at_ms)
       VALUES ($1, '[]'::jsonb, $2)
       ON CONFLICT (rate_key) DO NOTHING`,
      [rateKey, now],
    );
    const current = await client.query<{ timestamps: unknown }>(
      'SELECT timestamps FROM api_rate_limits WHERE rate_key = $1 FOR UPDATE',
      [rateKey],
    );
    const raw = Array.isArray(current.rows[0]?.timestamps) ? current.rows[0].timestamps : [];
    const recent = raw
      .map(value => Number(value))
      .filter(ts => Number.isSafeInteger(ts) && ts > cutoff && ts <= now);
    if (recent.length >= limit) {
      await client.query(
        'UPDATE api_rate_limits SET timestamps = $1::jsonb, updated_at_ms = $2 WHERE rate_key = $3',
        [JSON.stringify(recent), now, rateKey],
      );
      return false;
    }
    recent.push(now);
    await client.query(
      'UPDATE api_rate_limits SET timestamps = $1::jsonb, updated_at_ms = $2 WHERE rate_key = $3',
      [JSON.stringify(recent), now, rateKey],
    );
    return true;
  });
}

/**
 * PostgreSQL CAS store for distributed frame-range partitions and single-winner
 * final MP4 assembly leases.
 */
export class PostgresFramePartitionStore implements FramePartitionBackingStore {
  constructor(private readonly injectedPool?: PostgresPoolLike) {}

  private async pool(): Promise<PostgresPoolLike> {
    if (this.injectedPool) return this.injectedPool;
    await ensurePostgresProductionSchema();
    return getPostgresPool();
  }

  private mapPartitionRow(row: Record<string, unknown>): FramePartitionRecord {
    return {
      partitionId: String(row.partition_id),
      runId: String(row.run_id),
      sceneId: String(row.scene_id),
      revisionHash: String(row.revision_hash),
      profileId: String(row.profile_id) as RenderProfileId,
      profileHash: String(row.profile_hash),
      partitionIndex: Number(row.partition_index),
      startFrame: Number(row.start_frame),
      endFrame: Number(row.end_frame),
      expectedFrameCount: Number(row.expected_frame_count),
      verifiedFrameCount: Number(row.verified_frame_count),
      status: String(row.status) as FramePartitionStatus,
      workerId: row.worker_id ? String(row.worker_id) : null,
      leaseExpiresAtMs: row.lease_expires_at_ms === null || row.lease_expires_at_ms === undefined ? null : Number(row.lease_expires_at_ms),
      attempt: Number(row.attempt),
      maxAttempts: Number(row.max_attempts),
      renderFailureCount: Number(row.render_failure_count ?? 0),
      infraInterruptionCount: Number(row.infra_interruption_count ?? 0),
      maxInfraInterruptions: Number(row.max_infra_interruptions ?? 12),
      nextEligibleAtMs: row.next_eligible_at_ms === null || row.next_eligible_at_ms === undefined ? null : Number(row.next_eligible_at_ms),
      ...(row.last_error ? { lastError: String(row.last_error) } : {}),
      version: Number(row.version),
      createdAtMs: Number(row.created_at_ms),
      updatedAtMs: Number(row.updated_at_ms),
    };
  }

  async getPartition(partitionId: string): Promise<FramePartitionRecord | null> {
    const db = await this.pool();
    const res = await db.query('SELECT * FROM production_frame_partitions WHERE partition_id = $1', [partitionId]);
    return res.rows[0] ? this.mapPartitionRow(res.rows[0]) : null;
  }

  async listPartitionsByScope(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
  }): Promise<FramePartitionRecord[]> {
    const db = await this.pool();
    const res = await db.query(
      `SELECT * FROM production_frame_partitions
       WHERE run_id = $1 AND scene_id = $2 AND revision_hash = $3 AND profile_hash = $4
       ORDER BY partition_index ASC`,
      [scope.runId, scope.sceneId, scope.revisionHash, scope.profileHash],
    );
    return res.rows.map(row => this.mapPartitionRow(row));
  }

  async listClaimablePartitions(limit = 50): Promise<FramePartitionRecord[]> {
    const db = await this.pool();
    const res = await db.query(
      `SELECT * FROM production_frame_partitions
       WHERE (status = 'queued' AND (next_eligible_at_ms IS NULL OR next_eligible_at_ms <= $1))
          OR (status = 'leased' AND lease_expires_at_ms <= $1)
       ORDER BY created_at_ms ASC, partition_index ASC
       LIMIT $2`,
      [Date.now(), Math.max(1, Math.min(200, limit))],
    );
    return res.rows.map(row => this.mapPartitionRow(row));
  }

  async savePartition(record: FramePartitionRecord, expectedVersion: number | null): Promise<boolean> {
    return withTransactionOnPool(this.injectedPool, async client => {
      if (expectedVersion === null) {
        const res = await client.query(
          `INSERT INTO production_frame_partitions (
            partition_id, run_id, scene_id, revision_hash, profile_id, profile_hash,
            partition_index, start_frame, end_frame, expected_frame_count, verified_frame_count,
            status, worker_id, lease_expires_at_ms, attempt, max_attempts,
            render_failure_count, infra_interruption_count, max_infra_interruptions,
            next_eligible_at_ms, last_error, version, created_at_ms, updated_at_ms
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,1,$22,$23
          ) ON CONFLICT DO NOTHING`,
          [
            record.partitionId, record.runId, record.sceneId, record.revisionHash, record.profileId, record.profileHash,
            record.partitionIndex, record.startFrame, record.endFrame, record.expectedFrameCount, record.verifiedFrameCount,
            record.status, record.workerId, record.leaseExpiresAtMs, record.attempt, record.maxAttempts,
            record.renderFailureCount, record.infraInterruptionCount, record.maxInfraInterruptions,
            record.nextEligibleAtMs, record.lastError ?? null, record.createdAtMs, record.updatedAtMs,
          ],
        );
        return (res.rowCount ?? 0) === 1;
      }
      const res = await client.query(
        `UPDATE production_frame_partitions SET
          verified_frame_count=$1, status=$2, worker_id=$3, lease_expires_at_ms=$4,
          attempt=$5, render_failure_count=$6, infra_interruption_count=$7,
          next_eligible_at_ms=$8, last_error=$9, updated_at_ms=$10, version=version+1
         WHERE partition_id=$11 AND version=$12`,
        [
          record.verifiedFrameCount, record.status, record.workerId, record.leaseExpiresAtMs,
          record.attempt, record.renderFailureCount, record.infraInterruptionCount,
          record.nextEligibleAtMs, record.lastError ?? null, record.updatedAtMs,
          record.partitionId, expectedVersion,
        ],
      );
      return (res.rowCount ?? 0) === 1;
    });
  }

  async getAssemblyLease(assemblyKey: string): Promise<ShotAssemblyLeaseRecord | null> {
    const db = await this.pool();
    const res = await db.query('SELECT * FROM production_shot_assembly_leases WHERE assembly_key = $1', [assemblyKey]);
    const row = res.rows[0];
    if (!row) return null;
    return {
      assemblyKey: String(row.assembly_key),
      runId: String(row.run_id),
      sceneId: String(row.scene_id),
      revisionHash: String(row.revision_hash),
      profileHash: String(row.profile_hash),
      ownerWorkerId: row.owner_worker_id ? String(row.owner_worker_id) : null,
      leaseExpiresAtMs: row.lease_expires_at_ms === null || row.lease_expires_at_ms === undefined ? null : Number(row.lease_expires_at_ms),
      status: String(row.status) as ShotAssemblyLeaseRecord['status'],
      ...(row.artifact_sha256 ? { artifactSha256: String(row.artifact_sha256) } : {}),
      version: Number(row.version),
      updatedAtMs: Number(row.updated_at_ms),
    };
  }

  async saveAssemblyLease(record: ShotAssemblyLeaseRecord, expectedVersion: number | null): Promise<boolean> {
    return withTransactionOnPool(this.injectedPool, async client => {
      if (expectedVersion === null) {
        const res = await client.query(
          `INSERT INTO production_shot_assembly_leases (
            assembly_key, run_id, scene_id, revision_hash, profile_hash,
            owner_worker_id, lease_expires_at_ms, status, artifact_sha256, version, updated_at_ms
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,1,$10) ON CONFLICT DO NOTHING`,
          [
            record.assemblyKey, record.runId, record.sceneId, record.revisionHash, record.profileHash,
            record.ownerWorkerId, record.leaseExpiresAtMs, record.status, record.artifactSha256 ?? null, record.updatedAtMs,
          ],
        );
        return (res.rowCount ?? 0) === 1;
      }
      const res = await client.query(
        `UPDATE production_shot_assembly_leases SET
          owner_worker_id=$1, lease_expires_at_ms=$2, status=$3, artifact_sha256=$4,
          updated_at_ms=$5, version=version+1
         WHERE assembly_key=$6 AND version=$7`,
        [
          record.ownerWorkerId, record.leaseExpiresAtMs, record.status, record.artifactSha256 ?? null,
          record.updatedAtMs, record.assemblyKey, expectedVersion,
        ],
      );
      return (res.rowCount ?? 0) === 1;
    });
  }
}

export async function upsertPostgresWorkerHeartbeat(
  heartbeat: WorkerHeartbeatRecord,
  injectedPool?: PostgresPoolLike,
): Promise<void> {
  await withTransactionOnPool(injectedPool, async client => {
    await client.query(
      `INSERT INTO production_worker_heartbeats (
        worker_id, host_name, phase, detail, current_job_id, current_task_id, current_scene_id,
        current_attempt, lease_expires_at_ms, render_profile,
        completed_frames, expected_frames, failed_frames, recovered_frames,
        avg_frame_wall_ms, avg_frame_cpu_ms, estimated_remaining_ms,
        cpu_utilization_percent, memory_rss_mb, memory_limit_mb,
        r2_upload_status, checkpoint_status, encoding_status, final_artifact_status,
        hardware_profile, last_error, heartbeat_at_ms, updated_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,
        $11,$12,$13,$14,$15,$16,$17,$18,$19,$20,
        $21,$22,$23,$24,$25::jsonb,$26,$27,NOW()
      )
      ON CONFLICT (worker_id) DO UPDATE SET
        host_name = EXCLUDED.host_name,
        phase = EXCLUDED.phase,
        detail = EXCLUDED.detail,
        current_job_id = EXCLUDED.current_job_id,
        current_task_id = EXCLUDED.current_task_id,
        current_scene_id = EXCLUDED.current_scene_id,
        current_attempt = EXCLUDED.current_attempt,
        lease_expires_at_ms = EXCLUDED.lease_expires_at_ms,
        render_profile = EXCLUDED.render_profile,
        completed_frames = EXCLUDED.completed_frames,
        expected_frames = EXCLUDED.expected_frames,
        failed_frames = EXCLUDED.failed_frames,
        recovered_frames = EXCLUDED.recovered_frames,
        avg_frame_wall_ms = EXCLUDED.avg_frame_wall_ms,
        avg_frame_cpu_ms = EXCLUDED.avg_frame_cpu_ms,
        estimated_remaining_ms = EXCLUDED.estimated_remaining_ms,
        cpu_utilization_percent = EXCLUDED.cpu_utilization_percent,
        memory_rss_mb = EXCLUDED.memory_rss_mb,
        memory_limit_mb = EXCLUDED.memory_limit_mb,
        r2_upload_status = EXCLUDED.r2_upload_status,
        checkpoint_status = EXCLUDED.checkpoint_status,
        encoding_status = EXCLUDED.encoding_status,
        final_artifact_status = EXCLUDED.final_artifact_status,
        hardware_profile = EXCLUDED.hardware_profile,
        last_error = EXCLUDED.last_error,
        heartbeat_at_ms = EXCLUDED.heartbeat_at_ms,
        updated_at = NOW()`,
      [
        heartbeat.workerId,
        heartbeat.hostName,
        heartbeat.phase,
        heartbeat.detail ?? null,
        heartbeat.currentJobId,
        heartbeat.currentTaskId,
        heartbeat.currentSceneId,
        heartbeat.currentAttempt,
        heartbeat.leaseExpiresAtMs,
        heartbeat.renderProfile,
        heartbeat.completedFrames,
        heartbeat.expectedFrames,
        heartbeat.failedFrames,
        heartbeat.recoveredFrames,
        heartbeat.avgFrameWallMs,
        heartbeat.avgFrameCpuMs,
        heartbeat.estimatedRemainingMs,
        heartbeat.cpuUtilizationPercent,
        heartbeat.memoryRssMb,
        heartbeat.memoryLimitMb,
        heartbeat.r2UploadStatus,
        heartbeat.checkpointStatus,
        heartbeat.encodingStatus,
        heartbeat.finalArtifactStatus,
        heartbeat.hardwareProfile ? JSON.stringify(heartbeat.hardwareProfile) : null,
        heartbeat.lastError ? sanitizeProductionFailureMessage(heartbeat.lastError) : null,
        heartbeat.heartbeatAtMs,
      ],
    );
  });
}

export async function listPostgresWorkerHeartbeats(
  options: { jobId?: string; limit?: number } = {},
  injectedPool?: PostgresPoolLike,
): Promise<WorkerHeartbeatRecord[]> {
  if (!injectedPool) await ensurePostgresProductionSchema();
  const db: PostgresPoolLike = injectedPool ?? getPostgresPool();
  const limit = Math.max(1, Math.min(50, Math.floor(options.limit ?? 25)));
  const res = options.jobId
    ? await db.query(
        `SELECT * FROM production_worker_heartbeats
         WHERE current_job_id = $1 OR current_job_id IS NULL
         ORDER BY heartbeat_at_ms DESC LIMIT $2`,
        [options.jobId, limit],
      )
    : await db.query(
        'SELECT * FROM production_worker_heartbeats ORDER BY heartbeat_at_ms DESC LIMIT $1',
        [limit],
      );
  return res.rows.map(row => ({
    workerId: String(row.worker_id),
    hostName: String(row.host_name),
    phase: String(row.phase) as WorkerOperationalPhase,
    detail: row.detail ? String(row.detail) : null,
    currentJobId: row.current_job_id ? String(row.current_job_id) : null,
    currentTaskId: row.current_task_id ? String(row.current_task_id) : null,
    currentSceneId: row.current_scene_id ? String(row.current_scene_id) : null,
    currentAttempt: row.current_attempt === null || row.current_attempt === undefined ? null : Number(row.current_attempt),
    leaseExpiresAtMs: row.lease_expires_at_ms === null || row.lease_expires_at_ms === undefined ? null : Number(row.lease_expires_at_ms),
    renderProfile: row.render_profile ? String(row.render_profile) as RenderProfileId : null,
    completedFrames: Number(row.completed_frames ?? 0),
    expectedFrames: Number(row.expected_frames ?? 0),
    failedFrames: Number(row.failed_frames ?? 0),
    recoveredFrames: Number(row.recovered_frames ?? 0),
    avgFrameWallMs: row.avg_frame_wall_ms === null || row.avg_frame_wall_ms === undefined ? null : Number(row.avg_frame_wall_ms),
    avgFrameCpuMs: row.avg_frame_cpu_ms === null || row.avg_frame_cpu_ms === undefined ? null : Number(row.avg_frame_cpu_ms),
    estimatedRemainingMs: row.estimated_remaining_ms === null || row.estimated_remaining_ms === undefined ? null : Number(row.estimated_remaining_ms),
    cpuUtilizationPercent: row.cpu_utilization_percent === null || row.cpu_utilization_percent === undefined ? null : Number(row.cpu_utilization_percent),
    memoryRssMb: row.memory_rss_mb === null || row.memory_rss_mb === undefined ? null : Number(row.memory_rss_mb),
    memoryLimitMb: row.memory_limit_mb === null || row.memory_limit_mb === undefined ? null : Number(row.memory_limit_mb),
    r2UploadStatus: (row.r2_upload_status ?? 'idle') as WorkerHeartbeatRecord['r2UploadStatus'],
    checkpointStatus: (row.checkpoint_status ?? 'idle') as WorkerHeartbeatRecord['checkpointStatus'],
    encodingStatus: (row.encoding_status ?? 'idle') as WorkerHeartbeatRecord['encodingStatus'],
    finalArtifactStatus: (row.final_artifact_status ?? 'pending') as WorkerHeartbeatRecord['finalArtifactStatus'],
    hardwareProfile: parsePgJson<WorkerHardwareProfile>(row.hardware_profile),
    lastError: row.last_error ? String(row.last_error) : null,
    heartbeatAtMs: Number(row.heartbeat_at_ms),
  }));
}

