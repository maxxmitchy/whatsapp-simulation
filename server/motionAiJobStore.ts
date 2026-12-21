import Database from 'better-sqlite3';
import { GoogleAuth } from 'google-auth-library';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import type { MotionAiBrief, MotionAiJobSnapshot } from '../src/lib/motion/motionAiTypes';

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
  if (!response.ok) { const body = await response.json().catch(() => ({})) as { error?: { message?: string } }; const error = new Error(body.error?.message || `Firestore request failed (${response.status})`); Object.assign(error, { status: response.status }); throw error; }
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

export async function updateDurableMotionAiJob(job: StoredMotionAiJob): Promise<void> {
  if (!shouldUseFirestoreMotionAiJobStore()) {
    const db = getLocalDb();
    const runUpdate = db.transaction(() => {
      const row = db.prepare('SELECT id, user_id, payload, payload_encoding, version FROM motion_ai_jobs WHERE id = ?').get(job.snapshot.id) as LocalJobRow | undefined;
      if (!row || row.user_id !== job.userId) throw new Error('MOTION_AI_JOB_NOT_FOUND');
      const existing = decodeCompressedPayload(row.payload, row.payload_encoding);
      if (!existing || existing.userId !== job.userId) throw new Error('MOTION_AI_JOB_NOT_FOUND');
      const safeUpdate = existing.cancelRequestedAt
        ? { ...job, cancelRequestedAt: existing.cancelRequestedAt, snapshot: { ...job.snapshot, status: 'cancelled' as const, stepLabel: 'Cancelled by user', updatedAt: new Date().toISOString() } }
        : job;
      const payload = encodeCompressedPayload(safeUpdate);
      db.prepare(`
        UPDATE motion_ai_jobs
        SET status = ?, payload = ?, payload_encoding = 'gzip-base64', updated_at = ?, lease_expires_at = ?, version = version + 1
        WHERE id = ? AND version = ?
      `).run(safeUpdate.snapshot.status, payload, safeUpdate.snapshot.updatedAt, safeUpdate.leaseExpiresAt || '', job.snapshot.id, row.version);
    });
    runUpdate();
    return;
  }
  const found = await get(serverPath(job.snapshot.id)); if (!found || found.job.userId !== job.userId) throw new Error('MOTION_AI_JOB_NOT_FOUND');
  const safeUpdate = found.job.cancelRequestedAt ? { ...job, cancelRequestedAt: found.job.cancelRequestedAt, snapshot: { ...job.snapshot, status: 'cancelled' as const, stepLabel: 'Cancelled by user', updatedAt: new Date().toISOString() } } : job;
  await write(serverPath(job.snapshot.id), safeUpdate, found.updateTime);
  await request(userPath(job.userId, job.snapshot.id), { method: 'PATCH', body: JSON.stringify(encode(safeUpdate)) }).catch(() => undefined);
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
