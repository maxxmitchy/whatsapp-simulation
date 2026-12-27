/**
 * Strictly read-only production recovery assessment tool for "The Last Broadcast".
 * Inspects PostgreSQL jobs, tasks, runs, frame checkpoints, manifests, and R2 object
 * availability WITHOUT mutating any database row, lease, retry counter, or R2 object.
 *
 * Usage:
 *   npm run assess:last-broadcast
 *   npm run assess:last-broadcast -- --job djob-afc7e4373e4bcf375bc17699 --verify-r2
 *
 * When DATABASE_URL is absent, the script falls back to the local PostgreSQL
 * Compose defaults (127.0.0.1:5433). POSTGRES_USER, POSTGRES_PASSWORD,
 * POSTGRES_DB, and POSTGRES_PORT from .env override those defaults.
 * Set DATABASE_URL explicitly for any non-local database.
 */
import 'dotenv/config';
import { closePostgresPool, getPostgresPool } from '../server/postgresStore';
import { inspectR2Object } from '../server/r2';
import { isR2Configured } from '../server/exportJobs';
import { resolveRenderProfile } from '../server/autonomous/renderProfiles';

function readArg(...flags: string[]): string | undefined {
  for (const flag of flags) {
    const idx = process.argv.indexOf(flag);
    if (idx !== -1 && idx + 1 < process.argv.length) return process.argv[idx + 1];
  }
  return undefined;
}

/**
 * Match docker-compose.postgres.yml's published host endpoint and defaults.
 * This fallback is intentionally local-only; remote production databases must
 * provide DATABASE_URL explicitly. Credentials are never logged.
 */
function resolveAssessmentDatabaseUrl(): { url: string; source: 'DATABASE_URL' | 'local-compose-defaults' } {
  const configuredUrl = process.env.DATABASE_URL?.trim();
  if (configuredUrl) return { url: configuredUrl, source: 'DATABASE_URL' };

  const host = process.env.POSTGRES_HOST?.trim() || '127.0.0.1';
  const port = Number(process.env.POSTGRES_PORT ?? 5433);
  const user = process.env.POSTGRES_USER?.trim() || 'motion_studio';
  const password = process.env.POSTGRES_PASSWORD ?? 'local_motion_studio_change_me';
  const database = process.env.POSTGRES_DB?.trim() || 'motion_studio';

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('ASSESSMENT_POSTGRES_PORT_INVALID');
  }
  if (!user || !password || !database || /[\\/]/.test(database)) {
    throw new Error('ASSESSMENT_LOCAL_POSTGRES_CONFIGURATION_INVALID');
  }

  const url = new URL('postgresql://localhost');
  url.hostname = host;
  url.port = String(port);
  url.username = user;
  url.password = password;
  url.pathname = `/${encodeURIComponent(database)}`;
  return { url: url.toString(), source: 'local-compose-defaults' };
}

async function main() {
  const jobIdArg = readArg('--job', '--job-id');
  const verifyR2 = process.argv.includes('--verify-r2') || process.argv.includes('--check-r2');

  const database = resolveAssessmentDatabaseUrl();
  process.env.DATABASE_URL = database.url;
  console.log(`[assess] PostgreSQL connection source: ${database.source}; target=${process.env.POSTGRES_HOST?.trim() || '127.0.0.1'}:${process.env.POSTGRES_PORT ?? '5433'}/${process.env.POSTGRES_DB?.trim() || 'motion_studio'}`);

  const pool = getPostgresPool();
  try {
    const jobsRes = jobIdArg
      ? await pool.query('SELECT * FROM production_jobs WHERE job_id = $1', [jobIdArg])
      : await pool.query("SELECT * FROM production_jobs WHERE project_id = 'the-last-broadcast' ORDER BY updated_at_ms DESC LIMIT 5");

    if (jobsRes.rows.length === 0) {
      console.log('[assess] No matching production_jobs rows found.');
      return;
    }

    for (const job of jobsRes.rows) {
      const jobId = String(job.job_id);
      const [tasksRes, runRes, cpRes] = await Promise.all([
        pool.query('SELECT * FROM production_tasks WHERE parent_job_id = $1 ORDER BY scene_index ASC', [jobId]),
        pool.query('SELECT run_id, stage, cancelled, approved, revision_hash, render_profile, render_profile_hash, last_failure_class, error_message, updated_at FROM production_runs WHERE run_id = $1', [jobId]),
        pool.query(
          `SELECT scene_id, revision_hash, profile_id, profile_hash,
                  COUNT(*)::int AS verified_frames,
                  MIN(frame_number) AS min_frame,
                  MAX(frame_number) AS max_frame,
                  ROUND(AVG(wall_duration_ms))::int AS avg_wall_ms,
                  MAX(rss_mb) AS peak_rss_mb
           FROM production_frame_checkpoints
           WHERE run_id = $1
           GROUP BY scene_id, revision_hash, profile_id, profile_hash
           ORDER BY scene_id ASC`,
          [jobId],
        ),
      ]);

      const run = runRes.rows[0] ?? null;
      console.log('============================================================');
      console.log(`Job ID:         ${jobId}`);
      console.log(`Job Status:     ${job.status} (scenes: ${JSON.stringify(job.scene_ids)})`);
      console.log(`Run Stage:      ${run?.stage ?? 'MISSING'} | cancelled=${run?.cancelled} | approved=${run?.approved}`);
      console.log(`Revision Hash:  ${run?.revision_hash ?? 'n/a'}`);
      console.log(`Run Profile:    ${run?.render_profile ?? 'NULL'} | hash=${run?.render_profile_hash ?? 'NULL'}`);
      console.log(`Last Failure:   ${run?.last_failure_class ?? 'none'}`);

      for (const task of tasksRes.rows) {
        const leaseExpired = task.lease_expires_at_ms !== null && Number(task.lease_expires_at_ms) <= Date.now();
        console.log(
          `  Task ${task.scene_id}: status=${task.status} attempt=${task.attempt}/${task.max_attempts} worker=${task.worker_id ?? 'none'} leaseExpired=${leaseExpired} progress=${task.progress_percent}%`,
        );
      }

      if (cpRes.rows.length === 0) {
        console.log('  Frame Checkpoints: 0 verified frames recorded in PostgreSQL.');
      } else {
        for (const group of cpRes.rows) {
          let canonicalMatch = false;
          try {
            canonicalMatch = resolveRenderProfile(String(group.profile_id)).configHash === String(group.profile_hash);
          } catch {
            canonicalMatch = false;
          }
          console.log(
            `  Checkpoints [${group.scene_id}]: ${group.verified_frames} verified frames (range ${group.min_frame}..${group.max_frame}) | profile=${group.profile_id} (${String(group.profile_hash).slice(0, 12)}…, canonical=${canonicalMatch}) | avgWall=${group.avg_wall_ms}ms | peakRss=${group.peak_rss_mb ?? 'n/a'} MiB`,
          );
        }
      }

      if (verifyR2) {
        if (!isR2Configured()) {
          console.log('  R2 Verification: Skipped (R2 credentials not set in environment).');
        } else {
          const sampleRes = await pool.query<{ frame_number: number; r2_object_key: string; byte_length: string }>(
            'SELECT frame_number, r2_object_key, byte_length FROM production_frame_checkpoints WHERE run_id = $1 ORDER BY frame_number ASC',
            [jobId],
          );
          let okCount = 0;
          let missingCount = 0;
          for (const row of sampleRes.rows) {
            const head = await inspectR2Object(row.r2_object_key);
            const len = Number(head.headers.get('content-length') ?? 0);
            if (head.ok && len === Number(row.byte_length)) okCount += 1;
            else missingCount += 1;
          }
          console.log(`  R2 Verification: ${okCount}/${sampleRes.rows.length} frame objects verified (missing/mismatch: ${missingCount}).`);
        }
      }
    }
  } finally {
    await closePostgresPool();
  }
}

main().catch(err => {
  console.error('[assess] Failed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
