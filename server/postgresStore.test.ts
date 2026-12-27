import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  parsePgBoolean,
  parsePgJson,
  PostgresCasStore,
  PostgresProductionCheckpointStore,
  type PostgresPoolLike,
  type PostgresQueryClient,
  type PostgresQueryResult,
} from './postgresStore';
import {
  createProductionCheckpointStore,
  ProductionCheckpointStore,
} from './autonomous/productionCheckpointStore';
import {
  createDefaultCasStore,
  DistributedProductionCoordinator,
} from './scalability/distributedJobCoordinator';
import { ProductionOrchestrator } from './autonomous/productionOrchestrator';
import {
  resolveProductionBackends,
  shouldUseFirestoreProductionStore,
  shouldUsePostgresArtifactStore,
  shouldUsePostgresProductionStore,
} from './productionReadiness';
import {
  applyLastBroadcastShotManifest,
  createLastBroadcastMotionProject,
  LAST_BROADCAST_BLEND_SHA256,
  LAST_BROADCAST_SHOTS,
} from '../src/lib/motion/lastBroadcastProduction';
import { motionProjectToProductionIr, type ProductionIr } from '../src/lib/motion/engine/productionIr';
import { computeIrSnapshotHash } from './autonomous/boundedAutoCorrector';
import { readHostedBlenderShotMetadata } from './autonomous/hostedBlenderSceneRenderer';

const ENV_KEYS = [
  'NODE_ENV',
  'DATABASE_URL',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_SERVICE_ACCOUNT_JSON',
  'GOOGLE_CLOUD_PROJECT',
  'PRODUCTION_COORDINATOR_BACKEND',
  'PRODUCTION_CHECKPOINT_BACKEND',
  'PRODUCTION_ARTIFACT_BACKEND',
  'EXPORT_STORE_BACKEND',
] as const;

function snapshotEnv(): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const key of ENV_KEYS) out[key] = process.env[key];
  return out;
}

function restoreEnv(saved: Record<string, string | undefined>): void {
  for (const key of ENV_KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
}

function createShot01AcceptanceIr(): ProductionIr {
  const project = createLastBroadcastMotionProject();
  const fullIr = applyLastBroadcastShotManifest(motionProjectToProductionIr(project, {
    genre: 'historical cinematic drama',
    targetAudience: 'general audience',
    visualStyle: 'cinematic historical reconstruction',
    preferredModalities: ['native-3d', 'mixed-media'],
  }));
  return {
    ...fullIr,
    scenes: [fullIr.scenes[0]],
    audioTracks: [],
  };
}

/**
 * Deterministic SQL-level PostgreSQL pool harness for production_jobs,
 * production_tasks, and production_runs. Preserves exact SQL column shapes,
 * optimistic version CAS predicates, and INNER JOIN claimable task checks.
 */
class InMemorySqlPostgresPool implements PostgresPoolLike {
  readonly jobs = new Map<string, Record<string, unknown>>();
  readonly tasks = new Map<string, Record<string, unknown>>();
  readonly runs = new Map<string, Record<string, unknown>>();
  stringifyJsonbRows = false;
  stringBooleans = false;

  private maybeEncodeJson(value: unknown): unknown {
    if (value === null || value === undefined) return null;
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    return this.stringifyJsonbRows ? JSON.stringify(parsed) : parsed;
  }

  private maybeEncodeBool(value: boolean): unknown {
    if (!this.stringBooleans) return value;
    return value ? 't' : 'f';
  }

  async query<T = Record<string, unknown>>(text: string, values: unknown[] = []): Promise<PostgresQueryResult<T>> {
    const sql = text.replace(/\s+/g, ' ').trim();
    if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') {
      return { rows: [], rowCount: 0 };
    }

    // production_jobs
    if (sql.includes('FROM production_jobs j WHERE job_id = $1')) {
      const row = this.jobs.get(String(values[0]));
      if (!row) return { rows: [], rowCount: 0 };
      const record = {
        jobId: row.job_id,
        userId: row.user_id,
        projectId: row.project_id,
        idempotencyKey: row.idempotency_key,
        status: row.status,
        sceneIds: row.scene_ids,
        taskIds: row.task_ids,
        cancelRequestedAtMs: row.cancel_requested_at_ms,
        reconciledOutputUris: row.reconciled_output_uris,
        errorMessage: row.error_message,
        version: row.version,
        createdAtMs: row.created_at_ms,
        updatedAtMs: row.updated_at_ms,
      };
      return { rows: [{ record } as T], rowCount: 1 };
    }
    if (sql.startsWith('INSERT INTO production_jobs')) {
      const jobId = String(values[0]);
      if (this.jobs.has(jobId)) return { rows: [], rowCount: 0 };
      this.jobs.set(jobId, {
        job_id: jobId,
        user_id: values[1],
        project_id: values[2],
        idempotency_key: values[3],
        status: values[4],
        scene_ids: JSON.parse(String(values[5])),
        task_ids: JSON.parse(String(values[6])),
        cancel_requested_at_ms: values[7],
        reconciled_output_uris: JSON.parse(String(values[8])),
        error_message: values[9],
        version: 1,
        created_at_ms: values[10],
        updated_at_ms: values[11],
      });
      return { rows: [], rowCount: 1 };
    }
    if (sql.startsWith('UPDATE production_jobs SET')) {
      const jobId = String(values[7]);
      const expectedVersion = Number(values[8]);
      const row = this.jobs.get(jobId);
      if (!row || Number(row.version) !== expectedVersion) return { rows: [], rowCount: 0 };
      Object.assign(row, {
        status: values[0],
        scene_ids: JSON.parse(String(values[1])),
        task_ids: JSON.parse(String(values[2])),
        cancel_requested_at_ms: values[3],
        reconciled_output_uris: JSON.parse(String(values[4])),
        error_message: values[5],
        updated_at_ms: values[6],
        version: expectedVersion + 1,
      });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes('SELECT job_id FROM production_jobs WHERE user_id=$1')) {
      const userId = String(values[0]);
      const limit = Number(values[1]);
      const rows = [...this.jobs.values()]
        .filter(row => row.user_id === userId)
        .sort((a, b) => Number(b.updated_at_ms) - Number(a.updated_at_ms))
        .slice(0, limit)
        .map(row => ({ job_id: row.job_id } as T));
      return { rows, rowCount: rows.length };
    }

    // production_tasks
    if (sql.includes('FROM production_tasks WHERE task_id=$1')) {
      const row = this.tasks.get(String(values[0]));
      if (!row) return { rows: [], rowCount: 0 };
      const record = {
        taskId: row.task_id,
        parentJobId: row.parent_job_id,
        userId: row.user_id,
        projectId: row.project_id,
        sceneId: row.scene_id,
        sceneIndex: row.scene_index,
        status: row.status,
        workerId: row.worker_id,
        leaseExpiresAtMs: row.lease_expires_at_ms,
        attempt: row.attempt,
        maxAttempts: row.max_attempts,
        renderFailureCount: row.render_failure_count ?? 0,
        infraInterruptionCount: row.infra_interruption_count ?? 0,
        maxInfraInterruptions: row.max_infra_interruptions ?? 12,
        nextEligibleAtMs: row.next_eligible_at_ms ?? null,
        lastFailureClass: row.last_failure_class ?? null,
        progressPercent: row.progress_percent,
        outputArtifactUri: row.output_artifact_uri,
        outputSha256: row.output_sha256,
        errorMessage: row.error_message,
        attemptHistory: row.attempt_history,
        version: row.version,
        createdAtMs: row.created_at_ms,
        updatedAtMs: row.updated_at_ms,
      };
      return { rows: [{ record } as T], rowCount: 1 };
    }
    if (sql.startsWith('INSERT INTO production_tasks')) {
      const taskId = String(values[0]);
      if (this.tasks.has(taskId)) return { rows: [], rowCount: 0 };
      this.tasks.set(taskId, {
        task_id: taskId,
        parent_job_id: values[1],
        user_id: values[2],
        project_id: values[3],
        scene_id: values[4],
        scene_index: values[5],
        status: values[6],
        worker_id: values[7],
        lease_expires_at_ms: values[8],
        attempt: values[9],
        max_attempts: values[10],
        progress_percent: values[11],
        output_artifact_uri: values[12],
        output_sha256: values[13],
        error_message: values[14],
        attempt_history: JSON.parse(String(values[15])),
        version: 1,
        created_at_ms: values[16],
        updated_at_ms: values[17],
        render_failure_count: values[18] ?? 0,
        infra_interruption_count: values[19] ?? 0,
        max_infra_interruptions: values[20] ?? 12,
        next_eligible_at_ms: values[21] ?? null,
        last_failure_class: values[22] ?? null,
      });
      return { rows: [], rowCount: 1 };
    }
    if (sql.startsWith('UPDATE production_tasks SET')) {
      const taskId = String(values[16]);
      const expectedVersion = Number(values[17]);
      const row = this.tasks.get(taskId);
      if (!row || Number(row.version) !== expectedVersion) return { rows: [], rowCount: 0 };
      Object.assign(row, {
        status: values[0],
        worker_id: values[1],
        lease_expires_at_ms: values[2],
        attempt: values[3],
        max_attempts: values[4],
        progress_percent: values[5],
        output_artifact_uri: values[6],
        output_sha256: values[7],
        error_message: values[8],
        attempt_history: JSON.parse(String(values[9])),
        updated_at_ms: values[10],
        render_failure_count: values[11] ?? 0,
        infra_interruption_count: values[12] ?? 0,
        max_infra_interruptions: values[13] ?? 12,
        next_eligible_at_ms: values[14] ?? null,
        last_failure_class: values[15] ?? null,
        version: expectedVersion + 1,
      });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes('SELECT task_id FROM production_tasks WHERE parent_job_id=$1')) {
      const parentJobId = String(values[0]);
      const rows = [...this.tasks.values()]
        .filter(row => row.parent_job_id === parentJobId)
        .sort((a, b) => Number(a.scene_index) - Number(b.scene_index))
        .map(row => ({ task_id: row.task_id } as T));
      return { rows, rowCount: rows.length };
    }
    if (sql.includes('SELECT t.task_id FROM production_tasks t INNER JOIN production_jobs j')) {
      const nowMs = Number(values[0]);
      const limit = Number(values[1]);
      const rows = [...this.tasks.values()]
        .filter(t => {
          const j = this.jobs.get(String(t.parent_job_id));
          const r = this.runs.get(String(t.parent_job_id));
          if (!j || !r) return false;
          const claimableStatus = t.status === 'queued' || (t.status === 'leased' && Number(t.lease_expires_at_ms) <= nowMs);
          return claimableStatus
            && (j.status === 'queued' || j.status === 'running')
            && j.cancel_requested_at_ms === null
            && j.project_id === t.project_id
            && r.project_id === t.project_id
            && (r.owner_user_id === null || r.owner_user_id === t.user_id)
            && r.stage === 'assets-resolved'
            && !parsePgBoolean(r.cancelled)
            && !parsePgBoolean(r.approved);
        })
        .sort((a, b) => Number(a.created_at_ms) - Number(b.created_at_ms) || Number(a.scene_index) - Number(b.scene_index))
        .slice(0, limit)
        .map(row => ({ task_id: row.task_id } as T));
      return { rows, rowCount: rows.length };
    }

    // production_runs
    if (sql === 'SELECT * FROM production_runs WHERE run_id = $1') {
      const row = this.runs.get(String(values[0]));
      if (!row) return { rows: [], rowCount: 0 };
      const encoded = {
        ...row,
        cancelled: this.maybeEncodeBool(Boolean(row.cancelled)),
        approved: this.maybeEncodeBool(Boolean(row.approved)),
        ir: this.maybeEncodeJson(row.ir),
        scene_checkpoints: this.maybeEncodeJson(row.scene_checkpoints),
        history: this.maybeEncodeJson(row.history),
        qa_report: this.maybeEncodeJson(row.qa_report),
        scene_qa_reports: this.maybeEncodeJson(row.scene_qa_reports),
        final_artifact: this.maybeEncodeJson(row.final_artifact),
        frame_telemetry: this.maybeEncodeJson(row.frame_telemetry ?? null),
        shot_manifests: this.maybeEncodeJson(row.shot_manifests ?? null),
      };
      return { rows: [encoded as T], rowCount: 1 };
    }
    if (sql.startsWith('INSERT INTO production_runs')) {
      const runId = String(values[0]);
      if (this.runs.has(runId)) return { rows: [], rowCount: 0 };
      this.runs.set(runId, {
        run_id: runId,
        owner_user_id: values[1],
        project_id: values[2],
        stage: values[3],
        cancelled: Boolean(values[4]),
        revision_hash: values[5],
        approved: Boolean(values[6]),
        approved_by: values[7],
        approved_at: values[8],
        ir: values[9] ? JSON.parse(String(values[9])) : null,
        ir_object_key: values[10],
        ir_storage_sha256: values[11],
        scene_checkpoints: JSON.parse(String(values[12])),
        history: JSON.parse(String(values[13])),
        qa_report: values[14] ? JSON.parse(String(values[14])) : null,
        scene_qa_reports: values[15] ? JSON.parse(String(values[15])) : null,
        export_job_id: values[16],
        export_lease_owner: values[17],
        export_lease_expires_at_ms: values[18],
        final_artifact: values[19] ? JSON.parse(String(values[19])) : null,
        error_message: values[20],
        render_profile: values[21] ?? null,
        render_profile_hash: values[22] ?? null,
        frame_telemetry: null,
        shot_manifests: null,
        last_failure_class: null,
        version: 1,
      });
      return { rows: [], rowCount: 1 };
    }
    if (sql.startsWith('UPDATE production_runs SET')) {
      const runId = String(values[23]);
      const expectedVersion = Number(values[24]);
      const row = this.runs.get(runId);
      if (!row || Number(row.version) !== expectedVersion) return { rows: [], rowCount: 0 };
      Object.assign(row, {
        stage: values[0],
        cancelled: Boolean(values[1]),
        revision_hash: values[2],
        approved: Boolean(values[3]),
        approved_by: values[4],
        approved_at: values[5],
        ir: values[6] ? JSON.parse(String(values[6])) : null,
        ir_object_key: values[7],
        ir_storage_sha256: values[8],
        scene_checkpoints: JSON.parse(String(values[9])),
        history: JSON.parse(String(values[10])),
        qa_report: values[11] ? JSON.parse(String(values[11])) : null,
        scene_qa_reports: values[12] ? JSON.parse(String(values[12])) : null,
        export_job_id: values[13],
        export_lease_owner: values[14],
        export_lease_expires_at_ms: values[15],
        final_artifact: values[16] ? JSON.parse(String(values[16])) : null,
        error_message: values[17],
        render_profile: values[18] ?? null,
        render_profile_hash: values[19] ?? null,
        frame_telemetry: values[20] ? JSON.parse(String(values[20])) : null,
        shot_manifests: values[21] ? JSON.parse(String(values[21])) : null,
        last_failure_class: values[22] ?? null,
        version: expectedVersion + 1,
      });
      return { rows: [], rowCount: 1 };
    }

    throw new Error(`UNHANDLED_TEST_SQL: ${sql}`);
  }

  async connect(): Promise<PostgresQueryClient> {
    return {
      query: <T = Record<string, unknown>>(text: string, values?: unknown[]) => this.query<T>(text, values),
      release: () => undefined,
    };
  }
}

test('fail-closed backend resolution enforces consistent PostgreSQL across coordinator, checkpoints, and artifacts and rejects split-brain configs', () => {
  const saved = snapshotEnv();
  try {
    for (const key of ENV_KEYS) delete process.env[key];
    process.env.NODE_ENV = 'production';
    process.env.DATABASE_URL = 'postgresql://motion_studio:secret@127.0.0.1:5433/motion_studio';
    process.env.PRODUCTION_COORDINATOR_BACKEND = 'postgres';
    process.env.PRODUCTION_CHECKPOINT_BACKEND = 'postgres';
    process.env.PRODUCTION_ARTIFACT_BACKEND = 'postgres';

    const resolved = resolveProductionBackends();
    assert.deepEqual(resolved, {
      coordinator: 'postgres',
      checkpoints: 'postgres',
      artifacts: 'postgres',
    });
    assert.equal(shouldUsePostgresProductionStore(), true);
    assert.equal(shouldUsePostgresArtifactStore(), true);
    assert.equal(shouldUseFirestoreProductionStore(), false);
    assert.ok(createDefaultCasStore() instanceof PostgresCasStore);
    assert.ok(createProductionCheckpointStore() instanceof PostgresProductionCheckpointStore);

    // Split-brain configuration (coordinator=postgres, checkpoints=firestore) MUST fail closed
    process.env.PRODUCTION_CHECKPOINT_BACKEND = 'firestore';
    assert.throws(() => resolveProductionBackends(), /PRODUCTION_BACKEND_SPLIT_BRAIN/);
    assert.throws(() => createProductionCheckpointStore(), /PRODUCTION_BACKEND_SPLIT_BRAIN/);
    assert.throws(() => createDefaultCasStore(), /PRODUCTION_BACKEND_SPLIT_BRAIN/);

    // Unrecognized explicit value MUST fail closed instead of silently falling back to Firestore
    process.env.PRODUCTION_COORDINATOR_BACKEND = 'postgres';
    process.env.PRODUCTION_CHECKPOINT_BACKEND = 'postgresql';
    assert.throws(() => resolveProductionBackends(), /UNSUPPORTED_PRODUCTION_CHECKPOINT_BACKEND/);

    // Missing DATABASE_URL with explicit postgres backend MUST fail closed
    process.env.PRODUCTION_CHECKPOINT_BACKEND = 'postgres';
    delete process.env.DATABASE_URL;
    assert.throws(() => createProductionCheckpointStore(), /POSTGRES_DATABASE_URL_REQUIRED/);
    assert.throws(() => createDefaultCasStore(), /POSTGRES_DATABASE_URL_REQUIRED/);
  } finally {
    restoreEnv(saved);
  }
});

test('incident regression (djob-c5e9dc6c6300f91524f3a44d): split-brain checkpoint backend reproduces exact 3-attempt PRODUCTION_RUN_NOT_RENDERABLE failure while Postgres run stays assets-resolved/pending', async () => {
  const pool = new InMemorySqlPostgresPool();
  const ir = createShot01AcceptanceIr();
  const runId = 'djob-c5e9dc6c6300f91524f3a44d';
  const taskId = `${runId}-sc-0-01_CITY_DAWN`;
  const now = Date.now();
  const revisionHash = computeIrSnapshotHash(ir);

  // Seed the exact verified PostgreSQL state from the incident
  pool.jobs.set(runId, {
    job_id: runId,
    user_id: 'owner-last-broadcast',
    project_id: ir.projectId,
    idempotency_key: 'shot01-acceptance-incident',
    status: 'queued',
    scene_ids: ['01_CITY_DAWN'],
    task_ids: [taskId],
    cancel_requested_at_ms: null,
    reconciled_output_uris: null,
    error_message: null,
    version: 1,
    created_at_ms: now,
    updated_at_ms: now,
  });
  pool.tasks.set(taskId, {
    task_id: taskId,
    parent_job_id: runId,
    user_id: 'owner-last-broadcast',
    project_id: ir.projectId,
    scene_id: '01_CITY_DAWN',
    scene_index: 0,
    status: 'queued',
    worker_id: null,
    lease_expires_at_ms: null,
    attempt: 0,
    max_attempts: 3,
    progress_percent: 0,
    output_artifact_uri: null,
    output_sha256: null,
    error_message: null,
    attempt_history: [],
    version: 1,
    created_at_ms: now,
    updated_at_ms: now,
  });
  pool.runs.set(runId, {
    run_id: runId,
    owner_user_id: 'owner-last-broadcast',
    project_id: ir.projectId,
    stage: 'assets-resolved',
    cancelled: false,
    revision_hash: revisionHash,
    approved: false,
    approved_by: null,
    approved_at: null,
    ir,
    ir_object_key: null,
    ir_storage_sha256: null,
    scene_checkpoints: {
      '01_CITY_DAWN': { sceneId: '01_CITY_DAWN', status: 'pending', updatedAt: new Date(now).toISOString() },
    },
    history: [],
    qa_report: null,
    scene_qa_reports: null,
    export_job_id: null,
    export_lease_owner: null,
    export_lease_expires_at_ms: null,
    final_artifact: null,
    error_message: null,
    version: 2,
  });

  // 1) Simulate commit 18ad94e split-brain: coordinator uses Postgres while checkpoints uses an empty mismatched store
  // With CONFIG_INCOMPATIBLE classification, the repaired orchestrator fails fast on attempt 1 rather than looping identical retries!
  const pgCoordinator = new DistributedProductionCoordinator(new PostgresCasStore(pool));
  const emptyMismatchedCheckpoints = new ProductionCheckpointStore();
  const brokenOrchestrator = new ProductionOrchestrator(pgCoordinator, emptyMismatchedCheckpoints);

  assert.equal(await brokenOrchestrator.processNextScene('worker-stale-18ad94e-1'), true);
  assert.equal(await brokenOrchestrator.processNextScene('worker-stale-18ad94e-2'), false);

  const failedTask = await new PostgresCasStore(pool).getTask(taskId);
  assert.equal(failedTask?.status, 'failed');
  assert.equal(failedTask?.attempt, 1);
  assert.match(failedTask?.errorMessage ?? '', /PRODUCTION_RUN_NOT_RENDERABLE: checkpoint_run_missing/);
  assert.equal(failedTask?.outputArtifactUri, undefined);

  // Real PostgreSQL run was untouched because the split-brain worker wrote failRun to the wrong store
  const untouchedPgRun = await new PostgresProductionCheckpointStore(pool).getRun(runId);
  assert.equal(untouchedPgRun?.stage, 'assets-resolved');
  assert.equal(untouchedPgRun?.cancelled, false);
  assert.equal(untouchedPgRun?.sceneCheckpoints['01_CITY_DAWN']?.status, 'pending');
});

test('repaired PostgreSQL worker retrieves exact inline-IR run (including stringified JSONB & pg boolean formats), renders Shot 01 only, verifies QA/checksum, and checkpoints completion without queueing shots 02-12', async () => {
  assert.equal(parsePgBoolean('f'), false);
  assert.equal(parsePgBoolean('false'), false);
  assert.equal(parsePgBoolean(false), false);
  assert.equal(parsePgBoolean('t'), true);
  assert.equal(parsePgBoolean('true'), true);
  assert.equal(parsePgBoolean(true), true);
  assert.deepEqual(parsePgJson<{ ok: boolean }>('{"ok":true}'), { ok: true });

  const pool = new InMemorySqlPostgresPool();
  // Exercise worst-case driver representation: stringified JSONB columns + 'f'/'t' booleans
  pool.stringifyJsonbRows = true;
  pool.stringBooleans = true;

  const casStore = new PostgresCasStore(pool);
  const coordinator = new DistributedProductionCoordinator(casStore);
  const checkpoints = new PostgresProductionCheckpointStore(pool);
  const ir = createShot01AcceptanceIr();
  const runId = 'djob-c5e9dc6c6300f91524f3a44d';
  const taskId = `${runId}-sc-0-01_CITY_DAWN`;
  const now = Date.now();
  const revisionHash = computeIrSnapshotHash(ir);

  pool.jobs.set(runId, {
    job_id: runId,
    user_id: 'owner-last-broadcast',
    project_id: ir.projectId,
    idempotency_key: 'shot01-acceptance-repaired',
    status: 'queued',
    scene_ids: ['01_CITY_DAWN'],
    task_ids: [taskId],
    cancel_requested_at_ms: null,
    reconciled_output_uris: null,
    error_message: null,
    version: 1,
    created_at_ms: now,
    updated_at_ms: now,
  });
  pool.tasks.set(taskId, {
    task_id: taskId,
    parent_job_id: runId,
    user_id: 'owner-last-broadcast',
    project_id: ir.projectId,
    scene_id: '01_CITY_DAWN',
    scene_index: 0,
    status: 'queued',
    worker_id: null,
    lease_expires_at_ms: null,
    attempt: 0,
    max_attempts: 3,
    progress_percent: 0,
    output_artifact_uri: null,
    output_sha256: null,
    error_message: null,
    attempt_history: [],
    version: 1,
    created_at_ms: now,
    updated_at_ms: now,
  });
  pool.runs.set(runId, {
    run_id: runId,
    owner_user_id: 'owner-last-broadcast',
    project_id: ir.projectId,
    stage: 'assets-resolved',
    cancelled: false,
    revision_hash: revisionHash,
    approved: false,
    approved_by: null,
    approved_at: null,
    ir,
    ir_object_key: null,
    ir_storage_sha256: null,
    scene_checkpoints: {
      '01_CITY_DAWN': { sceneId: '01_CITY_DAWN', status: 'pending', updatedAt: new Date(now).toISOString() },
    },
    history: [],
    qa_report: null,
    scene_qa_reports: null,
    export_job_id: null,
    export_lease_owner: null,
    export_lease_expires_at_ms: null,
    final_artifact: null,
    error_message: null,
    version: 2,
  });

  // Verify direct retrieval through PostgresProductionCheckpointStore.getRun() + hydrateRun()
  const hydrated = await checkpoints.getRun(runId);
  assert.ok(hydrated);
  assert.equal(hydrated.runId, runId);
  assert.equal(hydrated.stage, 'assets-resolved');
  assert.equal(hydrated.cancelled, false);
  assert.equal(hydrated.approved, false);
  assert.equal(hydrated.ir.scenes.length, 1);
  assert.equal(hydrated.ir.scenes[0].id, '01_CITY_DAWN');
  assert.equal(hydrated.sceneCheckpoints['01_CITY_DAWN']?.status, 'pending');

  const tempDir = await mkdtemp(join(tmpdir(), 'pg-shot01-repair-'));
  const fakeMp4Path = join(tempDir, '01_CITY_DAWN.mp4');
  const payload = Buffer.from('verified-shot01-blender-render-mp4-bytes-' + LAST_BROADCAST_BLEND_SHA256);
  const expectedSha256 = createHash('sha256').update(payload).digest('hex');
  await writeFile(fakeMp4Path, payload);

  const renderedScenes: string[] = [];
  const reviewedScenes: string[] = [];
  const uploadedArtifacts: Array<{ objectKey: string; sha256: string; byteLength: number }> = [];

  try {
    const orchestrator = new ProductionOrchestrator(coordinator, checkpoints, {
      r2Configured: () => true,
      renderScene: async ({ ir: renderIr, sceneId, onProgress }) => {
        renderedScenes.push(sceneId);
        const scene = renderIr.scenes.find(s => s.id === sceneId);
        const meta = readHostedBlenderShotMetadata(scene?.notes, sceneId);
        assert.ok(meta);
        assert.equal(meta.camera, LAST_BROADCAST_SHOTS[0].camera);
        assert.equal(meta.startFrame, 1);
        assert.equal(meta.endFrame, 432);
        assert.equal(meta.hostedSceneSha256, LAST_BROADCAST_BLEND_SHA256);
        onProgress(95);
        return { filePath: fakeMp4Path, cleanup: async () => undefined };
      },
      reviewScene: async (_filePath, _renderIr, sceneId) => {
        reviewedScenes.push(sceneId);
        return {
          projectId: `${ir.projectId}:${sceneId}`,
          reviewedAt: new Date().toISOString(),
          passed: true,
          score: 98,
          issues: [],
          metrics: { sceneCount: 1, totalDurationSec: 18, averageLayersPerScene: 1 },
        };
      },
      persistSceneArtifact: async ({ runId: rId, userId, sceneId, revisionHash: rev }) => {
        const objectKey = `users/${userId}/production/${rId}/scenes/${rev}/${sceneId}/${expectedSha256}.mp4`;
        uploadedArtifacts.push({ objectKey, sha256: expectedSha256, byteLength: payload.byteLength });
        return {
          artifactUri: `r2://${objectKey}`,
          objectKey,
          sha256: expectedSha256,
          byteLength: payload.byteLength,
          storageBackend: 'r2',
        };
      },
    });

    const processed = await orchestrator.processNextScene('last-broadcast-blender-worker-0');
    assert.equal(processed, true);

    // No second task exists (shots 02-12 remain completely unqueued)
    const processedSecond = await orchestrator.processNextScene('last-broadcast-blender-worker-0');
    assert.equal(processedSecond, false);

    assert.deepEqual(renderedScenes, ['01_CITY_DAWN']);
    assert.deepEqual(reviewedScenes, ['01_CITY_DAWN']);
    assert.equal(uploadedArtifacts.length, 1);
    assert.equal(uploadedArtifacts[0].sha256, expectedSha256);

    const updatedRun = await checkpoints.getRun(runId);
    assert.equal(updatedRun?.stage, 'scenes-rendered');
    assert.equal(updatedRun?.sceneCheckpoints['01_CITY_DAWN']?.status, 'completed');
    assert.equal(updatedRun?.sceneCheckpoints['01_CITY_DAWN']?.artifactHash, expectedSha256);
    assert.equal(updatedRun?.sceneCheckpoints['01_CITY_DAWN']?.artifactByteLength, payload.byteLength);
    assert.equal(updatedRun?.sceneQaReports?.['01_CITY_DAWN']?.passed, true);

    const completedTask = await casStore.getTask(taskId);
    assert.equal(completedTask?.status, 'completed');
    assert.equal(completedTask?.outputSha256, expectedSha256);
    assert.equal(completedTask?.progressPercent, 100);

    const parentJob = await casStore.getParentJob(runId);
    assert.equal(parentJob?.status, 'completed');
    assert.deepEqual(parentJob?.sceneIds, ['01_CITY_DAWN']);
    assert.equal(pool.tasks.size, 1);
  } finally {
    await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
});
