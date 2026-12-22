import Database from 'better-sqlite3';
import { GoogleAuth } from 'google-auth-library';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { MotionAiBrief, MotionAiJobSnapshot } from '../src/lib/motion/motionAiTypes';
import { isFirestoreQuotaError, recordFirestoreRead } from './firestoreQuotaGuard';

type StoredMotionAiJob = {
  userId: string; brief: MotionAiBrief; snapshot: MotionAiJobSnapshot;
  workerId: string | null; leaseExpiresAt: string | null; heartbeatAt: string;
  retryCount: number; maxRetries: number; checkpointSceneIndex: number; sceneRetryCounts: Record<string, number>;
  cancelRequestedAt: string | null;
};
type FirestoreDoc = { name: string; updateTime?: string; fields?: Record<string, { stringValue?: string; integerValue?: string }> };
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/datastore'] });
const project = () => process.env.FIREBASE_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT || (() => { throw new Error('FIREBASE_NOT_CONFIGURED'); })();
const base = () => `${process.env.FIRESTORE_EMULATOR_HOST ? `http://${process.env.FIRESTORE_EMULATOR_HOST.replace('https://', '').replace('http://', '')}` : 'https://firestore.googleapis.com'}/v1/projects/${encodeURIComponent(project())}/databases/(default)/documents`;

/**
 * Keep Firestore as the production job store (fail closed in production and
 * whenever a Firestore emulator or explicit firestore backend is configured).
 * Hosted development previews (NODE_ENV=development without emulator) use
 * durable local SQLite with identical ownership, lease, and cancellation rules
 * because preview sandboxes do not hold IAM roles on external Firebase projects.
 */
export function shouldUseFirestoreMotionAiJobStore(): boolean {
  const explicit = process.env.MOTION_AI_JOB_STORE_BACKEND?.trim().toLowerCase();
  if (explicit === 'firestore') return true;
  if (explicit === 'sqlite' || explicit === 'local') return false;
  if (process.env.NODE_ENV === 'production') return true;
  if (process.env.FIRESTORE_EMULATOR_HOST) return true;
  return false;
}

let localDb: Database.Database | null = null;
let localDbPath: string | null = null;

function getLocalDb(): Database.Database {
  const targetPath = process.env.MOTION_AI_JOB_DB_PATH?.trim()
    ? resolve(process.env.MOTION_AI_JOB_DB_PATH.trim())
    : join(tmpdir(), 'conversation-studio-motion-ai-jobs.sqlite');
  if (localDb && localDbPath === targetPath) return localDb;
  if (localDb) {
    try { localDb.close(); } catch { /* ignore */ }
    localDb = null;
  }
  mkdirSync(dirname(targetPath), { recursive: true });
  const db = new Database(targetPath);
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  db.exec(`
    CREATE TABLE IF NOT EXISTS motion_ai_jobs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      status TEXT NOT NULL,
      payload TEXT NOT NULL,
      payload_encoding TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      lease_expires_at TEXT NOT NULL,
      version INTEGER NOT NULL DEFAULT 1
    );
    CREATE INDEX IF NOT EXISTS idx_motion_ai_jobs_user ON motion_ai_jobs(user_id);
  `);
  localDb = db;
  localDbPath = targetPath;
  return db;
}

export function closeLocalMotionAiJobStore(): void {
  if (!localDb) return;
  try { localDb.close(); } catch { /* ignore */ }
  localDb = null;
  localDbPath = null;
}

function encodeCompressedPayload(job: StoredMotionAiJob): string {
  // Job snapshots can contain the storyboard and compiled SVG/project payloads twice.
  // Compress before storing so Firestore's 1 MiB document ceiling does not truncate
  // a valid production checkpoint midway through a multi-scene generation.
  const compressed = gzipSync(Buffer.from(JSON.stringify(job)), { level: 6 }).toString('base64');
  if (Buffer.byteLength(compressed, 'utf8') > 900_000) throw new Error('MOTION_AI_JOB_CHECKPOINT_TOO_LARGE');
  return compressed;
}

function decodeCompressedPayload(raw: string, encoding?: string): StoredMotionAiJob | null {
  try {
    const json = encoding === 'gzip-base64'
      ? gunzipSync(Buffer.from(raw, 'base64')).toString('utf8')
      : raw; // Read legacy uncompressed jobs while they age out naturally.
    return JSON.parse(json) as StoredMotionAiJob;
  } catch {
    return null;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (process.env.NODE_ENV === 'production' && process.env.FIRESTORE_EMULATOR_HOST) throw new Error('FIRESTORE_EMULATOR_FORBIDDEN_IN_PRODUCTION');
  let bearer = 'owner';
  if (!process.env.FIRESTORE_EMULATOR_HOST) { const client = await auth.getClient(); const token = await client.getAccessToken(); if (!token.token) throw new Error('FIRESTORE_SERVICE_IDENTITY_UNAVAILABLE'); bearer = token.token; }
  const response = await fetch(base() + path, { ...init, headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json', ...init.headers } });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: { message?: string; status?: string } };
    const error = new Error(body.error?.message || `Firestore request failed (${response.status})`) as Error & {
      status?: number;
      code?: string;
      isQuotaError?: boolean;
    };
    error.status = response.status;
    error.code = body.error?.status;
    error.isQuotaError = response.status === 429 || body.error?.status === 'RESOURCE_EXHAUSTED' || isFirestoreQuotaError(error);
    throw error;
  }
  if (response.status === 204) return null as T;
  const text = await response.text(); return (text ? JSON.parse(text) : null) as T;
}
const serverPath = (id: string) => `/serverMotionAiJobs/${encodeURIComponent(id)}`;
const userPath = (uid: string, id: string) => `/users/${encodeURIComponent(uid)}/motionAiJobs/${encodeURIComponent(id)}`;
function encode(job: StoredMotionAiJob) {
  const compressed = encodeCompressedPayload(job);
  return { fields: { payload: { stringValue: compressed }, payloadEncoding: { stringValue: 'gzip-base64' }, userId: { stringValue: job.userId }, status: { stringValue: job.snapshot.status }, updatedAt: { stringValue: job.snapshot.updatedAt }, leaseExpiresAt: { stringValue: job.leaseExpiresAt || '' } } };
}
function decode(doc: FirestoreDoc | null): { job: StoredMotionAiJob; updateTime?: string } | null {
  const raw = doc?.fields?.payload?.stringValue; if (!raw) return null;
  const parsed = decodeCompressedPayload(raw, doc?.fields?.payloadEncoding?.stringValue);
  return parsed ? { job: parsed, updateTime: doc?.updateTime } : null;
}
async function get(path: string) { try { return decode(await request<FirestoreDoc>(path)); } catch (e) { if ((e as {status?:number}).status === 404) return null; throw e; } }
async function write(path: string, job: StoredMotionAiJob, updateTime?: string) { const query = updateTime ? `?currentDocument.updateTime=${encodeURIComponent(updateTime)}` : '?'; return request<FirestoreDoc>(path + query, { method: 'PATCH', body: JSON.stringify(encode(job)) }); }

type LocalJobRow = {
  id: string;
  user_id: string;
  payload: string;
  payload_encoding: string;
  version: number;
};

export async function createDurableMotionAiJob(job: StoredMotionAiJob): Promise<void> {
  if (!shouldUseFirestoreMotionAiJobStore()) {
    const db = getLocalDb();
    const payload = encodeCompressedPayload(job);
    db.prepare(`
      INSERT INTO motion_ai_jobs (id, user_id, status, payload, payload_encoding, updated_at, lease_expires_at, version)
      VALUES (?, ?, ?, ?, 'gzip-base64', ?, ?, 1)
    `).run(job.snapshot.id, job.userId, job.snapshot.status, payload, job.snapshot.updatedAt, job.leaseExpiresAt || '');
    return;
  }
  const docPath = serverPath(job.snapshot.id);
  const create = async (path: string) => request<FirestoreDoc>(path.replace(/\/[^/]+$/, '') + `?documentId=${encodeURIComponent(job.snapshot.id)}`, { method: 'POST', body: JSON.stringify(encode(job)) });
  await create(docPath);
  try { await create(userPath(job.userId, job.snapshot.id)); } catch { await request(userPath(job.userId, job.snapshot.id), { method: 'PATCH', body: JSON.stringify(encode(job)) }).catch(() => undefined); }
}

export async function getDurableMotionAiJob(userId: string, id: string): Promise<StoredMotionAiJob | null> {
  if (!shouldUseFirestoreMotionAiJobStore()) {
    const db = getLocalDb();
    const row = db.prepare('SELECT id, user_id, payload, payload_encoding, version FROM motion_ai_jobs WHERE id = ?').get(id) as LocalJobRow | undefined;
    if (!row || row.user_id !== userId) return null;
    const job = decodeCompressedPayload(row.payload, row.payload_encoding);
    return job?.userId === userId ? job : null;
  }
  const found = await get(serverPath(id)); return found?.job.userId === userId ? found.job : null;
}

function assertActiveLease(existing: StoredMotionAiJob, job: StoredMotionAiJob): void {
  if (!job.workerId || existing.workerId !== job.workerId) throw new Error('MOTION_AI_JOB_LEASE_LOST');
  if (!existing.leaseExpiresAt || Date.parse(existing.leaseExpiresAt) <= Date.now()) throw new Error('MOTION_AI_JOB_LEASE_LOST');
  if (existing.cancelRequestedAt && job.cancelRequestedAt !== existing.cancelRequestedAt) throw new Error('MOTION_AI_JOB_CANCELLED');
}

export async function updateDurableMotionAiJob(job: StoredMotionAiJob): Promise<void> {
  if (!shouldUseFirestoreMotionAiJobStore()) {
    const db = getLocalDb();
    const runUpdate = db.transaction(() => {
      const row = db.prepare('SELECT id, user_id, payload, payload_encoding, version FROM motion_ai_jobs WHERE id = ?').get(job.snapshot.id) as LocalJobRow | undefined;
      if (!row || row.user_id !== job.userId) throw new Error('MOTION_AI_JOB_NOT_FOUND');
      const existing = decodeCompressedPayload(row.payload, row.payload_encoding);
      if (!existing || existing.userId !== job.userId) throw new Error('MOTION_AI_JOB_NOT_FOUND');
      assertActiveLease(existing, job);
      const payload = encodeCompressedPayload(job);
      const result = db.prepare(`
        UPDATE motion_ai_jobs
        SET status = ?, payload = ?, payload_encoding = 'gzip-base64', updated_at = ?, lease_expires_at = ?, version = version + 1
        WHERE id = ? AND version = ?
      `).run(job.snapshot.status, payload, job.snapshot.updatedAt, job.leaseExpiresAt || '', job.snapshot.id, row.version);
      if (result.changes !== 1) throw new Error('MOTION_AI_JOB_CHECKPOINT_CONFLICT');
    });
    runUpdate();
    return;
  }
  let saved = false;
  for (let attempt = 0; attempt < 3 && !saved; attempt += 1) {
    const found = await get(serverPath(job.snapshot.id));
    if (!found || found.job.userId !== job.userId) throw new Error('MOTION_AI_JOB_NOT_FOUND');
    assertActiveLease(found.job, job);
    try {
      await write(serverPath(job.snapshot.id), job, found.updateTime);
      saved = true;
    } catch (error) {
      if ((error as { status?: number }).status === 412 && attempt < 2) continue;
      if ((error as { status?: number }).status === 412) throw new Error('MOTION_AI_JOB_CHECKPOINT_CONFLICT');
      throw error;
    }
  }
  if (!saved) throw new Error('MOTION_AI_JOB_CHECKPOINT_CONFLICT');
  await request(userPath(job.userId, job.snapshot.id), { method: 'PATCH', body: JSON.stringify(encode(job)) }).catch(() => undefined);
}

/** User cancellation is a separate compare-and-set operation that immediately revokes the worker lease. */
export async function requestCancelDurableMotionAiJob(userId: string, id: string): Promise<StoredMotionAiJob | null> {
  const now = new Date().toISOString();
  const isTerminal = (status: MotionAiJobSnapshot['status']) => ['completed', 'failed', 'cancelled'].includes(status);
  if (!shouldUseFirestoreMotionAiJobStore()) {
    const db = getLocalDb();
    return db.transaction((): StoredMotionAiJob | null => {
      const row = db.prepare('SELECT id, user_id, payload, payload_encoding, version FROM motion_ai_jobs WHERE id = ?').get(id) as LocalJobRow | undefined;
      if (!row || row.user_id !== userId) return null;
      const existing = decodeCompressedPayload(row.payload, row.payload_encoding);
      if (!existing || existing.userId !== userId) return null;
      if (isTerminal(existing.snapshot.status)) return existing;
      const cancelled: StoredMotionAiJob = {
        ...existing, cancelRequestedAt: now, workerId: null, leaseExpiresAt: null,
        snapshot: { ...existing.snapshot, status: 'cancelled', stepLabel: 'Cancelled by user', updatedAt: now },
      };
      const result = db.prepare(`
        UPDATE motion_ai_jobs SET status = ?, payload = ?, payload_encoding = 'gzip-base64', updated_at = ?, lease_expires_at = '', version = version + 1
        WHERE id = ? AND version = ?
      `).run(cancelled.snapshot.status, encodeCompressedPayload(cancelled), now, id, row.version);
      return result.changes === 1 ? cancelled : null;
    }).immediate();
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const found = await get(serverPath(id));
    if (!found || found.job.userId !== userId) return null;
    if (isTerminal(found.job.snapshot.status)) return found.job;
    const cancelled: StoredMotionAiJob = {
      ...found.job, cancelRequestedAt: now, workerId: null, leaseExpiresAt: null,
      snapshot: { ...found.job.snapshot, status: 'cancelled', stepLabel: 'Cancelled by user', updatedAt: now },
    };
    try {
      await write(serverPath(id), cancelled, found.updateTime);
      await request(userPath(userId, id), { method: 'PATCH', body: JSON.stringify(encode(cancelled)) }).catch(() => undefined);
      return cancelled;
    } catch (error) {
      if ([400, 409, 412].includes((error as { status?: number }).status || 0) && attempt < 2) continue;
      if ([400, 409, 412].includes((error as { status?: number }).status || 0)) return null;
      throw error;
    }
  }
  return null;
}

/** Release a completed worker's lease without changing its terminal snapshot. */
export async function releaseDurableMotionAiJobLease(userId: string, id: string, workerId: string): Promise<void> {
  if (!shouldUseFirestoreMotionAiJobStore()) {
    const db = getLocalDb();
    db.transaction(() => {
      const row = db.prepare('SELECT id, user_id, payload, payload_encoding, version FROM motion_ai_jobs WHERE id = ?').get(id) as LocalJobRow | undefined;
      if (!row || row.user_id !== userId) return;
      const existing = decodeCompressedPayload(row.payload, row.payload_encoding);
      if (!existing || existing.userId !== userId || existing.workerId !== workerId) return;
      const released = { ...existing, workerId: null, leaseExpiresAt: null, heartbeatAt: new Date().toISOString() };
      db.prepare(`UPDATE motion_ai_jobs SET payload = ?, payload_encoding = 'gzip-base64', lease_expires_at = '', version = version + 1 WHERE id = ? AND user_id = ? AND version = ?`)
        .run(encodeCompressedPayload(released), id, userId, row.version);
    }).immediate();
    return;
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = await get(serverPath(id));
    if (!current || current.job.userId !== userId || current.job.workerId !== workerId) return;
    const released = { ...current.job, workerId: null, leaseExpiresAt: null, heartbeatAt: new Date().toISOString() };
    try {
      await write(serverPath(id), released, current.updateTime);
      await request(userPath(userId, id), { method: 'PATCH', body: JSON.stringify(encode(released)) }).catch(() => undefined);
      return;
    } catch (error) {
      if ((error as { status?: number }).status === 412 && attempt < 2) continue;
      throw error;
    }
  }
}

export async function listRecoverableDurableMotionAiJobs(limit = 20): Promise<StoredMotionAiJob[]> {
  const now = Date.now();
  const boundedLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const isRecoverable = (job: StoredMotionAiJob) =>
    !job.cancelRequestedAt &&
    !['completed', 'failed', 'cancelled'].includes(job.snapshot.status) &&
    job.retryCount < job.maxRetries &&
    (!job.leaseExpiresAt || Date.parse(job.leaseExpiresAt) <= now);

  if (!shouldUseFirestoreMotionAiJobStore()) {
    const db = getLocalDb();
    const rows = db.prepare(`
      SELECT id, user_id, payload, payload_encoding, version
      FROM motion_ai_jobs
      WHERE lease_expires_at = '' OR lease_expires_at <= ?
      ORDER BY updated_at ASC
      LIMIT ?
    `).all(new Date(now).toISOString(), boundedLimit) as LocalJobRow[];
    return rows
      .map(row => decodeCompressedPayload(row.payload, row.payload_encoding))
      .filter((job): job is StoredMotionAiJob => Boolean(job && isRecoverable(job)));
  }

  const activeStatuses = ['queued', 'storyboarding', 'compiling', 'rendering'];
  const rows = await request<Array<{ document?: FirestoreDoc }>>(':runQuery', {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'serverMotionAiJobs' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'status' },
            op: 'IN',
            value: { arrayValue: { values: activeStatuses.map(stringValue => ({ stringValue })) } },
          },
        },
        limit: boundedLimit,
      },
    }),
  });
  const docs = rows.map(row => row.document).filter((doc): doc is FirestoreDoc => Boolean(doc));
  recordFirestoreRead('motion-ai-recovery', Math.max(1, docs.length));
  const jobs: StoredMotionAiJob[] = [];
  for (const doc of docs) {
    const decoded = decode(doc)?.job;
    if (decoded && isRecoverable(decoded)) jobs.push(decoded);
  }
  return jobs
    .sort((a, b) => a.snapshot.updatedAt.localeCompare(b.snapshot.updatedAt))
    .slice(0, boundedLimit);
}

export async function claimDurableMotionAiJob(userId: string, id: string, workerId: string, leaseMs: number): Promise<StoredMotionAiJob | null> {
  if (!shouldUseFirestoreMotionAiJobStore()) {
    const db = getLocalDb();
    const runClaim = db.transaction((): StoredMotionAiJob | null => {
      const row = db.prepare('SELECT id, user_id, payload, payload_encoding, version FROM motion_ai_jobs WHERE id = ?').get(id) as LocalJobRow | undefined;
      if (!row || row.user_id !== userId) return null;
      const existing = decodeCompressedPayload(row.payload, row.payload_encoding);
      if (!existing || existing.userId !== userId) return null;
      const now = Date.now();
      if (existing.cancelRequestedAt || (existing.leaseExpiresAt && Date.parse(existing.leaseExpiresAt) > now && existing.workerId !== workerId)) {
        return null;
      }
      const claimed: StoredMotionAiJob = {
        ...existing,
        workerId,
        leaseExpiresAt: new Date(now + leaseMs).toISOString(),
        heartbeatAt: new Date(now).toISOString(),
      };
      const payload = encodeCompressedPayload(claimed);
      const result = db.prepare(`
        UPDATE motion_ai_jobs
        SET status = ?, payload = ?, payload_encoding = 'gzip-base64', updated_at = ?, lease_expires_at = ?, version = version + 1
        WHERE id = ? AND version = ?
      `).run(claimed.snapshot.status, payload, claimed.snapshot.updatedAt, claimed.leaseExpiresAt || '', id, row.version);
      return result.changes === 1 ? claimed : null;
    });
    return runClaim.immediate();
  }
  const found = await get(serverPath(id)); if (!found || found.job.userId !== userId) return null;
  const now = Date.now(); if (found.job.cancelRequestedAt || (found.job.leaseExpiresAt && Date.parse(found.job.leaseExpiresAt) > now && found.job.workerId !== workerId)) return null;
  const claimed = { ...found.job, workerId, leaseExpiresAt: new Date(now + leaseMs).toISOString(), heartbeatAt: new Date(now).toISOString() };
  try { await write(serverPath(id), claimed, found.updateTime); return claimed; } catch (e) { if ([400,409,412].includes((e as {status?:number}).status || 0)) return null; throw e; }
}
export type { StoredMotionAiJob };
