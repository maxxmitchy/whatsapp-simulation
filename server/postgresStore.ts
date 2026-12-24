import { Pool, type PoolClient } from 'pg';
import type {
  CasBackingStore,
  DistributedParentJob,
  SceneWorkerTask,
} from './scalability/distributedJobCoordinator';

let sharedPool: Pool | null = null;

export function getPostgresPool(): Pool {
  if (sharedPool) return sharedPool;
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) throw new Error('POSTGRES_DATABASE_URL_REQUIRED');
  sharedPool = new Pool({
    connectionString,
    max: Number.parseInt(process.env.PG_POOL_MAX ?? '8', 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    application_name: 'motion-studio',
    ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: true } : undefined,
  });
  sharedPool.on('error', error => {
    console.error('Unexpected idle PostgreSQL client error.', {
      message: error.message.slice(0, 300),
    });
  });
  return sharedPool;
}

export async function closePostgresPool(): Promise<void> {
  if (!sharedPool) return;
  const pool = sharedPool;
  sharedPool = null;
  await pool.end();
}

async function withTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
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

/**
 * PostgreSQL implementation of the coordinator's versioned CAS contract.
 * Each row is the authoritative aggregate for its parent/task. Updates use a
 * version predicate, so a stale worker cannot overwrite a newer lease owner.
 */
export class PostgresCasStore implements CasBackingStore {
  async createJobWithTasks(job: DistributedParentJob, tasks: SceneWorkerTask[]): Promise<boolean> {
    return withTransaction(async client => {
      const parent = await client.query(
        `INSERT INTO production_jobs
         (job_id,user_id,project_id,idempotency_key,status,scene_ids,task_ids,cancel_requested_at_ms,
          reconciled_output_uris,error_message,version,created_at_ms,updated_at_ms)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9::jsonb,$10,1,$11,$12)
         ON CONFLICT DO NOTHING`,
        [job.jobId,job.userId,job.projectId,job.idempotencyKey,job.status,
         JSON.stringify(job.sceneIds),JSON.stringify(job.taskIds),job.cancelRequestedAtMs,
         JSON.stringify(job.reconciledOutputUris ?? null),job.errorMessage ?? null,job.createdAtMs,job.updatedAtMs],
      );
      if ((parent.rowCount ?? 0) !== 1) return false;
      for (const task of tasks) {
        await client.query(
          `INSERT INTO production_tasks
           (task_id,parent_job_id,user_id,project_id,scene_id,scene_index,status,worker_id,
            lease_expires_at_ms,attempt,max_attempts,progress_percent,output_artifact_uri,
            output_sha256,error_message,attempt_history,version,created_at_ms,updated_at_ms)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,1,$17,$18)`,
          [task.taskId,task.parentJobId,task.userId,task.projectId,task.sceneId,task.sceneIndex,
           task.status,task.workerId,task.leaseExpiresAtMs,task.attempt,task.maxAttempts,
           task.progressPercent,task.outputArtifactUri ?? null,task.outputSha256 ?? null,
           task.errorMessage ?? null,JSON.stringify(task.attemptHistory ?? []),task.createdAtMs,task.updatedAtMs],
        );
      }
      await client.query(
        `INSERT INTO production_events (aggregate_type,aggregate_id,event_type,actor,payload)
         VALUES ('job',$1,'production-job-submitted',$2,$3::jsonb)`,
        [job.jobId,job.userId,JSON.stringify({ taskIds: job.taskIds, sceneIds: job.sceneIds, idempotencyKey: job.idempotencyKey })],
      );
      return true;
    });
  }

  async getParentJob(jobId: string): Promise<DistributedParentJob | null> {
    const result = await getPostgresPool().query<{ record: DistributedParentJob }>(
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
    return result.rows[0]?.record ?? null;
  }

  async findParentByIdempotencyKey(userId: string, idempotencyKey: string): Promise<DistributedParentJob | null> {
    const result = await getPostgresPool().query<{ job_id: string }>(
      'SELECT job_id FROM production_jobs WHERE user_id = $1 AND idempotency_key = $2 LIMIT 1',
      [userId, idempotencyKey],
    );
    return result.rows[0] ? this.getParentJob(result.rows[0].job_id) : null;
  }

  async saveParentJob(job: DistributedParentJob, expectedVersion: number | null): Promise<boolean> {
    return withTransaction(async client => {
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
    const result = await getPostgresPool().query<{ record: SceneWorkerTask }>(
      `SELECT jsonb_build_object(
        'taskId',task_id,'parentJobId',parent_job_id,'userId',user_id,'projectId',project_id,
        'sceneId',scene_id,'sceneIndex',scene_index,'status',status,'workerId',worker_id,
        'leaseExpiresAtMs',lease_expires_at_ms,'attempt',attempt,'maxAttempts',max_attempts,
        'progressPercent',progress_percent,'outputArtifactUri',output_artifact_uri,
        'outputSha256',output_sha256,'errorMessage',error_message,'attemptHistory',attempt_history,
        'version',version,'createdAtMs',created_at_ms,'updatedAtMs',updated_at_ms
      ) AS record FROM production_tasks WHERE task_id=$1`,
      [taskId],
    );
    return result.rows[0]?.record ?? null;
  }

  async listTasksByParent(parentJobId: string): Promise<SceneWorkerTask[]> {
    const result = await getPostgresPool().query<{ task_id: string }>(
      'SELECT task_id FROM production_tasks WHERE parent_job_id=$1 ORDER BY scene_index',
      [parentJobId],
    );
    const tasks = await Promise.all(result.rows.map(row => this.getTask(row.task_id)));
    return tasks.filter((task): task is SceneWorkerTask => task !== null);
  }

  async listClaimableTasks(limit = 25): Promise<SceneWorkerTask[]> {
    const result = await getPostgresPool().query<{ task_id: string }>(
      `SELECT task_id FROM production_tasks
       WHERE status='queued' OR (status='leased' AND lease_expires_at_ms <= $1)
       ORDER BY created_at_ms, scene_index LIMIT $2`,
      [Date.now(), Math.max(1, Math.min(100, limit))],
    );
    const tasks = await Promise.all(result.rows.map(row => this.getTask(row.task_id)));
    return tasks.filter((task): task is SceneWorkerTask => task !== null);
  }

  async listAllTasks(): Promise<SceneWorkerTask[]> {
    const result = await getPostgresPool().query<{ task_id: string }>(
      'SELECT task_id FROM production_tasks ORDER BY created_at_ms, scene_index',
    );
    const tasks = await Promise.all(result.rows.map(row => this.getTask(row.task_id)));
    return tasks.filter((task): task is SceneWorkerTask => task !== null);
  }

  async listParentJobsForUser(userId: string, limit = 25): Promise<DistributedParentJob[]> {
    const result = await getPostgresPool().query<{ job_id: string }>(
      'SELECT job_id FROM production_jobs WHERE user_id=$1 ORDER BY updated_at_ms DESC LIMIT $2',
      [userId, Math.max(1, Math.min(100, limit))],
    );
    const jobs = await Promise.all(result.rows.map(row => this.getParentJob(row.job_id)));
    return jobs.filter((job): job is DistributedParentJob => job !== null);
  }

  async saveTask(task: SceneWorkerTask, expectedVersion: number | null): Promise<boolean> {
    return withTransaction(async client => {
      if (expectedVersion === null) {
        const result = await client.query(
          `INSERT INTO production_tasks
           (task_id,parent_job_id,user_id,project_id,scene_id,scene_index,status,worker_id,
            lease_expires_at_ms,attempt,max_attempts,progress_percent,output_artifact_uri,
            output_sha256,error_message,attempt_history,version,created_at_ms,updated_at_ms)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb,1,$17,$18)
           ON CONFLICT DO NOTHING`,
          [task.taskId,task.parentJobId,task.userId,task.projectId,task.sceneId,task.sceneIndex,
           task.status,task.workerId,task.leaseExpiresAtMs,task.attempt,task.maxAttempts,
           task.progressPercent,task.outputArtifactUri ?? null,task.outputSha256 ?? null,
           task.errorMessage ?? null,JSON.stringify(task.attemptHistory ?? []),task.createdAtMs,task.updatedAtMs],
        );
        return (result.rowCount ?? 0) === 1;
      }
      const result = await client.query(
        `UPDATE production_tasks SET status=$1,worker_id=$2,lease_expires_at_ms=$3,
         attempt=$4,max_attempts=$5,progress_percent=$6,output_artifact_uri=$7,
         output_sha256=$8,error_message=$9,attempt_history=$10::jsonb,updated_at_ms=$11,
         version=version+1 WHERE task_id=$12 AND version=$13`,
        [task.status,task.workerId,task.leaseExpiresAtMs,task.attempt,task.maxAttempts,
         task.progressPercent,task.outputArtifactUri ?? null,task.outputSha256 ?? null,
         task.errorMessage ?? null,JSON.stringify(task.attemptHistory ?? []),task.updatedAtMs,
         task.taskId,expectedVersion],
      );
      return (result.rowCount ?? 0) === 1;
    });
  }
}
