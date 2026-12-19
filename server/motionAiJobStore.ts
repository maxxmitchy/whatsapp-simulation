import { GoogleAuth } from 'google-auth-library';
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
  // Job snapshots can contain the storyboard and compiled SVG/project payloads twice.
  // Compress before storing so Firestore's 1 MiB document ceiling does not truncate
  // a valid production checkpoint midway through a multi-scene generation.
  const compressed = gzipSync(Buffer.from(JSON.stringify(job)), { level: 6 }).toString('base64');
  if (Buffer.byteLength(compressed, 'utf8') > 900_000) throw new Error('MOTION_AI_JOB_CHECKPOINT_TOO_LARGE');
  return { fields: { payload: { stringValue: compressed }, payloadEncoding: { stringValue: 'gzip-base64' }, userId: { stringValue: job.userId }, status: { stringValue: job.snapshot.status }, updatedAt: { stringValue: job.snapshot.updatedAt }, leaseExpiresAt: { stringValue: job.leaseExpiresAt || '' } } };
}
function decode(doc: FirestoreDoc | null): { job: StoredMotionAiJob; updateTime?: string } | null {
  const raw = doc?.fields?.payload?.stringValue; if (!raw) return null;
  try {
    const json = doc?.fields?.payloadEncoding?.stringValue === 'gzip-base64'
      ? gunzipSync(Buffer.from(raw, 'base64')).toString('utf8')
      : raw; // Read legacy uncompressed jobs while they age out naturally.
    return { job: JSON.parse(json) as StoredMotionAiJob, updateTime: doc?.updateTime };
  } catch { return null; }
}
async function get(path: string) { try { return decode(await request<FirestoreDoc>(path)); } catch (e) { if ((e as {status?:number}).status === 404) return null; throw e; } }
async function write(path: string, job: StoredMotionAiJob, updateTime?: string) { const query = updateTime ? `?currentDocument.updateTime=${encodeURIComponent(updateTime)}` : '?'; return request<FirestoreDoc>(path + query, { method: 'PATCH', body: JSON.stringify(encode(job)) }); }
export async function createDurableMotionAiJob(job: StoredMotionAiJob): Promise<void> {
  const docPath = serverPath(job.snapshot.id);
  const create = async (path: string) => request<FirestoreDoc>(path.replace(/\/[^/]+$/, '') + `?documentId=${encodeURIComponent(job.snapshot.id)}`, { method: 'POST', body: JSON.stringify(encode(job)) });
  await create(docPath);
  try { await create(userPath(job.userId, job.snapshot.id)); } catch { await request(userPath(job.userId, job.snapshot.id), { method: 'PATCH', body: JSON.stringify(encode(job)) }).catch(() => undefined); }
}
export async function getDurableMotionAiJob(userId: string, id: string) { const found = await get(serverPath(id)); return found?.job.userId === userId ? found.job : null; }
export async function updateDurableMotionAiJob(job: StoredMotionAiJob): Promise<void> {
  const found = await get(serverPath(job.snapshot.id)); if (!found || found.job.userId !== job.userId) throw new Error('MOTION_AI_JOB_NOT_FOUND');
  const safeUpdate = found.job.cancelRequestedAt ? { ...job, cancelRequestedAt: found.job.cancelRequestedAt, snapshot: { ...job.snapshot, status: 'cancelled' as const, stepLabel: 'Cancelled by user', updatedAt: new Date().toISOString() } } : job;
  await write(serverPath(job.snapshot.id), safeUpdate, found.updateTime);
  await request(userPath(job.userId, job.snapshot.id), { method: 'PATCH', body: JSON.stringify(encode(safeUpdate)) }).catch(() => undefined);
}
export async function claimDurableMotionAiJob(userId: string, id: string, workerId: string, leaseMs: number): Promise<StoredMotionAiJob | null> {
  const found = await get(serverPath(id)); if (!found || found.job.userId !== userId) return null;
  const now = Date.now(); if (found.job.cancelRequestedAt || (found.job.leaseExpiresAt && Date.parse(found.job.leaseExpiresAt) > now && found.job.workerId !== workerId)) return null;
  const claimed = { ...found.job, workerId, leaseExpiresAt: new Date(now + leaseMs).toISOString(), heartbeatAt: new Date(now).toISOString() };
  try { await write(serverPath(id), claimed, found.updateTime); return claimed; } catch (e) { if ([400,409,412].includes((e as {status?:number}).status || 0)) return null; throw e; }
}
export type { StoredMotionAiJob };
