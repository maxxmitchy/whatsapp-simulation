import { gunzipSync, gzipSync } from 'node:zlib';
import type {
  ExportJobRecord,
  ExportUploadRecord,
  PersistentExportRecord,
} from './exportStore';
import { isFirestoreQuotaError, recordFirestoreRead, type FirestoreSubsystem } from './firestoreQuotaGuard';
import { createFirestoreGoogleAuth, resolveFirestoreProjectId } from './productionReadiness';

type FirestoreDoc = {
  name: string;
  fields?: Record<string, { stringValue?: string; integerValue?: string; doubleValue?: string; booleanValue?: boolean; nullValue?: null }>;
  updateTime?: string;
};

function getProjectId(): string {
  const id = resolveFirestoreProjectId();
  if (!id) throw new Error('FIREBASE_NOT_CONFIGURED');
  return id;
}

function getFirestoreBase(): string {
  const base = process.env.FIRESTORE_EMULATOR_HOST
    ? (process.env.FIRESTORE_EMULATOR_HOST.startsWith('http://')
        ? process.env.FIRESTORE_EMULATOR_HOST
        : `http://${process.env.FIRESTORE_EMULATOR_HOST}`)
    : 'https://firestore.googleapis.com';
  return `${base.replace(/\/+$/, '')}/v1/projects/${encodeURIComponent(getProjectId())}/databases/(default)/documents`;
}

async function getAuthHeader(): Promise<string> {
  if (process.env.NODE_ENV === 'production' && process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('FIRESTORE_EMULATOR_FORBIDDEN_IN_PRODUCTION');
  }
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.NODE_ENV !== 'production') {
    return 'Bearer owner';
  }
  const client = await createFirestoreGoogleAuth().getClient();
  const token = await client.getAccessToken();
  if (!token.token) throw new Error('FIRESTORE_SERVICE_IDENTITY_UNAVAILABLE');
  return `Bearer ${token.token}`;
}

async function fsRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const auth = await getAuthHeader();
  const response = await fetch(getFirestoreBase() + path, {
    ...init,
    signal: init.signal ?? AbortSignal.timeout(15_000),
    headers: {
      Authorization: auth,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { error?: { message?: string; status?: string } };
    const err = new Error(body.error?.message ?? `Firestore export store error (${response.status})`) as Error & {
      status?: number;
      code?: string;
      isQuotaError?: boolean;
    };
    err.status = response.status;
    err.code = body.error?.status;
    err.isQuotaError = response.status === 429 || body.error?.status === 'RESOURCE_EXHAUSTED' || isFirestoreQuotaError(err);
    throw err;
  }
  if (response.status === 204 || init.method === 'DELETE') return null as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

const FIRESTORE_COMPRESS_THRESHOLD_BYTES = 96 * 1024;
const FIRESTORE_SAFE_DOC_MAX_BYTES = 950 * 1024;

export function encodeFirestoreSafeRecord(record: Record<string, unknown>): {
  fields: Record<string, unknown>;
  encoding: 'json' | 'gzip+base64';
  encodedBytes: number;
} {
  const json = JSON.stringify(record);
  const rawBytes = Buffer.byteLength(json, 'utf8');
  const fields: Record<string, unknown> = {};
  let encoding: 'json' | 'gzip+base64' = 'json';
  let encodedBytes = rawBytes;

  if (rawBytes > FIRESTORE_COMPRESS_THRESHOLD_BYTES) {
    const compressedBase64 = gzipSync(Buffer.from(json, 'utf8'), { level: 6 }).toString('base64');
    const compressedBytes = Buffer.byteLength(compressedBase64, 'utf8');
    if (compressedBytes > FIRESTORE_SAFE_DOC_MAX_BYTES) {
      throw new Error(
        `FIRESTORE_DOCUMENT_TOO_LARGE: compressed payload (${compressedBytes} bytes) exceeds safe Firestore limit (${FIRESTORE_SAFE_DOC_MAX_BYTES} bytes).`,
      );
    }
    fields.payloadEncoding = { stringValue: 'gzip+base64' };
    fields.payloadGzipBase64 = { stringValue: compressedBase64 };
    encoding = 'gzip+base64';
    encodedBytes = compressedBytes;
  } else {
    fields.payloadEncoding = { stringValue: 'json' };
    fields.payloadJson = { stringValue: json };
  }

  for (const key of [
    'userId',
    'ownerUserId',
    'parentJobId',
    'projectId',
    'sceneId',
    'status',
    'stage',
    'state',
    'idempotencyKey',
    'workerId',
    'leaseExpiresAt',
    'updatedAt',
    'startedAt',
    'createdAt',
    'expiresAt',
    'cancelRequestedAt',
  ]) {
    const val = record[key];
    if (typeof val === 'string') {
      fields[key] = { stringValue: val };
    } else if (val === null || val === undefined) {
      fields[key] = { nullValue: null };
    }
  }
  return { fields, encoding, encodedBytes };
}

function encodeJsonRecord(record: Record<string, unknown>) {
  const { fields } = encodeFirestoreSafeRecord(record);
  return { fields };
}

export function decodeFirestoreSafeRecord<T>(doc: FirestoreDoc | null): T | null {
  const encoding = doc?.fields?.payloadEncoding?.stringValue;
  if (encoding === 'gzip+base64') {
    const b64 = doc?.fields?.payloadGzipBase64?.stringValue;
    if (!b64) return null;
    try {
      const json = gunzipSync(Buffer.from(b64, 'base64')).toString('utf8');
      return JSON.parse(json) as T;
    } catch {
      return null;
    }
  }
  const raw = doc?.fields?.payloadJson?.stringValue;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function decodeJsonRecord<T>(doc: FirestoreDoc | null): T | null {
  return decodeFirestoreSafeRecord<T>(doc);
}

export function shouldUseFirestoreExportStore(): boolean {
  // The PostgreSQL production pipeline owns durable production metadata. Keep
  // the legacy export-history store local in this mode so unrelated Firestore
  // quotas cannot break Motion Studio's production panel or history requests.
  const postgresProductionSelected =
    process.env.PRODUCTION_COORDINATOR_BACKEND?.trim().toLowerCase() === 'postgres'
    && process.env.PRODUCTION_CHECKPOINT_BACKEND?.trim().toLowerCase() === 'postgres';
  if (postgresProductionSelected) return false;

  const explicit = process.env.EXPORT_STORE_BACKEND?.trim().toLowerCase();
  if (explicit === 'firestore') return true;
  if (explicit === 'sqlite') return false;
  const hasProject = Boolean(resolveFirestoreProjectId());
  if (!hasProject) return false;
  if (process.env.NODE_ENV === 'test') {
    return Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.USE_FIRESTORE_EXPORT_STORE_IN_TEST === 'true');
  }
  // K_SERVICE is also present in hosted development/app-preview containers.
  // Use Firestore automatically only for an explicitly production runtime;
  // deployments that intentionally need Firestore elsewhere can set
  // EXPORT_STORE_BACKEND=firestore.
  return process.env.NODE_ENV === 'production';
}

async function putDocument(collectionPath: string, docId: string, body: Record<string, unknown>, updateTimePrecondition?: string): Promise<void> {
  const docPath = `${collectionPath}/${encodeURIComponent(docId)}`;
  const query = updateTimePrecondition
    ? `?currentDocument.updateTime=${encodeURIComponent(updateTimePrecondition)}`
    : '';
  await fsRequest(docPath + query, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

async function getDocument(docPath: string): Promise<FirestoreDoc | null> {
  try {
    return await fsRequest<FirestoreDoc>(docPath);
  } catch (err) {
    if ((err as { status?: number })?.status === 404) return null;
    throw err;
  }
}

function normalizeFirestoreCollectionPath(collectionPath: string): string {
  const trimmed = collectionPath.trim();
  if (!trimmed || trimmed === '/') throw new Error('FIRESTORE_COLLECTION_PATH_INVALID');
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

async function listCollectionDocs(
  collectionPath: string,
  pageSize = 50,
  maxDocs = 200,
  subsystem: FirestoreSubsystem = 'unknown',
): Promise<FirestoreDoc[]> {
  const documents: FirestoreDoc[] = [];
  let pageToken: string | undefined;
  const boundedMax = Math.max(1, Math.min(2000, Math.floor(maxDocs)));
  const boundedPageSize = Math.max(1, Math.min(boundedMax, Math.min(200, Math.floor(pageSize))));
  try {
    do {
      const remaining = boundedMax - documents.length;
      if (remaining <= 0) break;
      const query = new URLSearchParams({ pageSize: String(Math.min(boundedPageSize, remaining)) });
      if (pageToken) query.set('pageToken', pageToken);
      const result = await fsRequest<{ documents?: FirestoreDoc[]; nextPageToken?: string }>(`${collectionPath}?${query.toString()}`);
      const batch = result.documents ?? [];
      recordFirestoreRead(subsystem, Math.max(1, batch.length));
      documents.push(...batch);
      pageToken = result.nextPageToken;
    } while (pageToken && documents.length < boundedMax);
    return documents;
  } catch (err) {
    if ((err as { status?: number })?.status === 404) return [];
    throw err;
  }
}

/** Server-only generic record access for production pipeline metadata. */
export async function fsGetServerRecord<T>(collectionPath: string, docId: string): Promise<{ value: T; updateTime: string } | null> {
  const normalizedCollectionPath = normalizeFirestoreCollectionPath(collectionPath);
  const doc = await getDocument(`${normalizedCollectionPath}/${encodeURIComponent(docId)}`);
  const value = decodeFirestoreSafeRecord<T>(doc);
  return value && doc?.updateTime ? { value, updateTime: doc.updateTime } : null;
}

/** Firestore compare-and-swap using a read-write transaction and an atomic commit.
 * The transactional read validates the exact document version before the write;
 * expectedUpdateTime=null means create-only. Collection paths are normalized here
 * so callers cannot accidentally concatenate the document name without a slash.
 */
export async function fsSaveServerRecordCAS(
  collectionPath: string,
  docId: string,
  record: Record<string, unknown>,
  expectedUpdateTime: string | null,
): Promise<boolean> {
  const encoded = encodeJsonRecord(record);
  const normalizedCollectionPath = normalizeFirestoreCollectionPath(collectionPath);
  const docPath = `${normalizedCollectionPath}/${encodeURIComponent(docId)}`;
  const databasePath = `projects/${encodeURIComponent(getProjectId())}/databases/(default)`;
  let transaction: string | undefined;
  try {
    // Use a real Firestore read-write transaction rather than a standalone
    // REST precondition. This gives the emulator and production the same
    // atomic read-version check, including create-only writes.
    const begun = await fsRequest<{ transaction: string }>(':beginTransaction', {
      method: 'POST',
      body: JSON.stringify({ options: { readWrite: {} } }),
    });
    transaction = begun.transaction;

    // Read through runQuery inside the transaction. Firestore's emulator
    // can leave document GET requests carrying a transaction token pending;
    // runQuery is the supported transactional read path for both runtimes.
    const collectionSegments = normalizedCollectionPath.split('/').filter(Boolean);
    const collectionId = collectionSegments.at(-1);
    if (!collectionId) throw new Error('FIRESTORE_COLLECTION_PATH_INVALID');
    const parentPath = collectionSegments.length > 1
      ? `/${collectionSegments.slice(0, -1).join('/')}`
      : '';
    const documentName = `${databasePath}/documents${docPath}`;
    const queryResult = await fsRequest<Array<{ document?: FirestoreDoc }>>(
      `${parentPath}:runQuery`,
      {
        method: 'POST',
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId }],
            where: {
              fieldFilter: {
                field: { fieldPath: '__name__' },
                op: 'EQUAL',
                value: { referenceValue: documentName },
              },
            },
            limit: 1,
          },
          transaction,
        }),
      },
    );
    const current = queryResult.find(item => item.document)?.document ?? null;
    const actualUpdateTime = current?.updateTime ?? null;
    if (actualUpdateTime !== expectedUpdateTime) {
      await fsRequest(':rollback', {
        method: 'POST',
        body: JSON.stringify({ transaction }),
      }).catch(() => undefined);
      transaction = undefined;
      return false;
    }

    await fsRequest(':commit', {
      method: 'POST',
      body: JSON.stringify({
        transaction,
        writes: [{ update: { name: documentName, fields: encoded.fields } }],
      }),
    });
    transaction = undefined;
    return true;
  } catch (error) {
    if (transaction) {
      await fsRequest(':rollback', {
        method: 'POST',
        body: JSON.stringify({ transaction }),
      }).catch(() => undefined);
    }
    const status = (error as { status?: number }).status;
    const code = (error as { code?: string }).code;
    if (status === 409 || status === 412 || code === 'ABORTED') return false;
    throw error;
  }
}

export async function fsListServerRecords<T>(collectionPath: string, limit = 100): Promise<T[]> {
  const boundedLimit = Math.max(1, Math.min(500, Math.floor(limit)));
  const docs = await listCollectionDocs(
    normalizeFirestoreCollectionPath(collectionPath),
    Math.min(100, boundedLimit),
    boundedLimit,
    'production-checkpoints',
  );
  return docs.map(doc => decodeFirestoreSafeRecord<T>(doc)).filter((value): value is T => value !== null);
}

/** Query server records by an indexed top-level identity field instead of scanning the collection. */
export async function fsListServerRecordsByStringField<T>(
  collectionPath: string,
  fieldPath: string,
  value: string,
  limit = 25,
  subsystem: FirestoreSubsystem = 'production-history',
): Promise<T[]> {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(fieldPath)) throw new Error('FIRESTORE_QUERY_FIELD_INVALID');
  const normalized = normalizeFirestoreCollectionPath(collectionPath);
  const segments = normalized.split('/').filter(Boolean);
  const collectionId = segments.at(-1);
  if (!collectionId) throw new Error('FIRESTORE_COLLECTION_PATH_INVALID');
  const parentPath = segments.length > 1 ? '/' + segments.slice(0, -1).join('/') : '';
  const boundedLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const rows = await fsRequest<Array<{ document?: FirestoreDoc }>>(parentPath + ':runQuery', {
    method: 'POST',
    body: JSON.stringify({ structuredQuery: { from: [{ collectionId }], where: { fieldFilter: { field: { fieldPath }, op: 'EQUAL', value: { stringValue: value } } }, limit: boundedLimit } }),
  });
  recordFirestoreRead(subsystem, Math.max(1, rows.filter(r => r.document).length));
  return rows.map(row => decodeFirestoreSafeRecord<T>(row.document ?? null)).filter((item): item is T => item !== null);
}

/** Query server records with a single-field IN filter (uses automatic single-field indexes, avoiding collection scans). */
export async function fsListServerRecordsWithDocByInFilter<T>(
  collectionPath: string,
  fieldPath: string,
  values: string[],
  limit = 25,
  subsystem: FirestoreSubsystem = 'production-worker',
): Promise<Array<{ doc: FirestoreDoc; value: T }>> {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(fieldPath)) throw new Error('FIRESTORE_QUERY_FIELD_INVALID');
  const uniqueValues = Array.from(new Set(values.filter(v => typeof v === 'string' && v.length > 0))).slice(0, 10);
  if (uniqueValues.length === 0) return [];
  const normalized = normalizeFirestoreCollectionPath(collectionPath);
  const segments = normalized.split('/').filter(Boolean);
  const collectionId = segments.at(-1);
  if (!collectionId) throw new Error('FIRESTORE_COLLECTION_PATH_INVALID');
  const parentPath = segments.length > 1 ? '/' + segments.slice(0, -1).join('/') : '';
  const boundedLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const rows = await fsRequest<Array<{ document?: FirestoreDoc }>>(parentPath + ':runQuery', {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: {
          fieldFilter: {
            field: { fieldPath },
            op: 'IN',
            value: { arrayValue: { values: uniqueValues.map(stringValue => ({ stringValue })) } },
          },
        },
        limit: boundedLimit,
      },
    }),
  });
  const docs = rows.map(row => row.document).filter((doc): doc is FirestoreDoc => Boolean(doc));
  recordFirestoreRead(subsystem, Math.max(1, docs.length));
  const out: Array<{ doc: FirestoreDoc; value: T }> = [];
  for (const doc of docs) {
    const decoded = decodeFirestoreSafeRecord<T>(doc);
    if (decoded !== null) out.push({ doc, value: decoded });
  }
  return out;
}

export async function fsListServerRecordsByInFilter<T>(
  collectionPath: string,
  fieldPath: string,
  values: string[],
  limit = 25,
  subsystem: FirestoreSubsystem = 'production-worker',
): Promise<T[]> {
  const matched = await fsListServerRecordsWithDocByInFilter<T>(collectionPath, fieldPath, values, limit, subsystem);
  return matched.map(entry => entry.value);
}

export async function fsUpsertExportJob(job: ExportJobRecord): Promise<void> {
  const body = encodeJsonRecord(job as unknown as Record<string, unknown>);
  // Dual-write: user-scoped collection (matches firestore.rules) + server-only queue index
  await Promise.all([
    putDocument(`/users/${encodeURIComponent(job.userId)}/exportJobs`, job.jobId, body),
    putDocument('/serverExportJobs', job.jobId, body),
  ]);
}

export async function fsGetExportJobById(jobId: string): Promise<ExportJobRecord | null> {
  const doc = await getDocument(`/serverExportJobs/${encodeURIComponent(jobId)}`);
  recordFirestoreRead('export-history', 1);
  return decodeJsonRecord<ExportJobRecord>(doc);
}

export async function fsListUserExportJobs(userId: string, limit = 25): Promise<ExportJobRecord[]> {
  const boundedLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const docs = await listCollectionDocs(
    `/users/${encodeURIComponent(userId)}/exportJobs`,
    boundedLimit,
    boundedLimit,
    'export-history',
  );
  return docs
    .map(doc => decodeJsonRecord<ExportJobRecord>(doc))
    .filter((item): item is ExportJobRecord => Boolean(item && item.userId === userId))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, boundedLimit);
}

export async function fsFindExportJobByIdempotency(userId: string, idempotencyKey: string): Promise<ExportJobRecord | null> {
  const matches = await fsListServerRecordsByStringField<ExportJobRecord>(
    `/users/${encodeURIComponent(userId)}/exportJobs`,
    'idempotencyKey',
    idempotencyKey,
    10,
    'export-history',
  );
  return matches.find(j => j.userId === userId && j.idempotencyKey === idempotencyKey && j.status !== 'failed' && j.status !== 'cancelled') ?? null;
}

/**
 * Atomic compare-and-swap distributed job claim using Firestore `currentDocument.updateTime`.
 * Uses an indexed status IN query so completed/failed/cancelled history is never scanned.
 */
export async function fsClaimNextQueuedJob(workerId: string, leaseDurationMs: number): Promise<ExportJobRecord | null> {
  const activeEntries = await fsListServerRecordsWithDocByInFilter<ExportJobRecord>(
    '/serverExportJobs',
    'status',
    ['queued', 'rendering', 'converting', 'validating', 'saving'],
    25,
    'export-worker',
  );
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const leaseExpiresAt = new Date(nowMs + leaseDurationMs).toISOString();

  const candidates = activeEntries
    .map(({ doc, value }) => ({ doc, job: value }))
    .filter((item): item is { doc: FirestoreDoc; job: ExportJobRecord } => {
      if (!item.job) return false;
      if (item.job.cancelRequestedAt) return false;
      if (item.job.status === 'queued') {
        return !item.job.leaseExpiresAt || Date.parse(item.job.leaseExpiresAt) <= nowMs;
      }
      // Also reclaim active jobs whose lease expired (worker crashed/restarted)
      if (['rendering', 'converting', 'validating', 'saving'].includes(item.job.status)) {
        const leaseExpiry = item.job.leaseExpiresAt ? Date.parse(item.job.leaseExpiresAt) : Date.parse(item.job.heartbeatAt) + leaseDurationMs;
        return Number.isFinite(leaseExpiry) && leaseExpiry <= nowMs;
      }
      return false;
    })
    .sort((a, b) => a.job.startedAt.localeCompare(b.job.startedAt));

  for (const { doc, job } of candidates) {
    const isReclaim = job.status !== 'queued';
    const maxRetries = job.maxRetries ?? 3;
    if (isReclaim && job.retryCount >= maxRetries) {
      const failed: ExportJobRecord = {
        ...job,
        status: 'failed',
        stageLabel: 'Interrupted after retries — retry available',
        errorCode: 'WORKER_STALLED',
        errorMessage: 'The export worker stopped responding after multiple attempts. Click Retry to try again.',
        workerId: null,
        leaseExpiresAt: null,
        updatedAt: nowIso,
      };
      await putDocument('/serverExportJobs', job.jobId, encodeJsonRecord(failed as unknown as Record<string, unknown>), doc.updateTime).catch(() => undefined);
      await putDocument(`/users/${encodeURIComponent(job.userId)}/exportJobs`, job.jobId, encodeJsonRecord(failed as unknown as Record<string, unknown>)).catch(() => undefined);
      continue;
    }

    const claimed: ExportJobRecord = {
      ...job,
      status: job.jobType === 'motion-render' ? 'rendering' : 'converting',
      stageLabel: isReclaim ? 'Recovering export on worker…' : 'Claimed by export worker…',
      workerId,
      leaseExpiresAt,
      retryCount: isReclaim ? job.retryCount + 1 : job.retryCount,
      updatedAt: nowIso,
      heartbeatAt: nowIso,
    };

    try {
      await putDocument('/serverExportJobs', job.jobId, encodeJsonRecord(claimed as unknown as Record<string, unknown>), doc.updateTime);
      await putDocument(`/users/${encodeURIComponent(job.userId)}/exportJobs`, job.jobId, encodeJsonRecord(claimed as unknown as Record<string, unknown>)).catch(() => undefined);
      return claimed;
    } catch (err) {
      // 409 / 412 precondition failed means another instance claimed it first — try next candidate
      const status = (err as { status?: number })?.status;
      if (status === 409 || status === 412 || status === 400) continue;
      throw err;
    }
  }

  return null;
}

export async function fsRequestExportJobCancellation(userId: string, jobId: string): Promise<ExportJobRecord | null> {
  const existing = await fsGetExportJobById(jobId);
  if (!existing || existing.userId !== userId) return null;
  if (['completed', 'failed', 'cancelled'].includes(existing.status)) return existing;
  const nowIso = new Date().toISOString();
  const updated: ExportJobRecord = {
    ...existing,
    cancelRequestedAt: nowIso,
    status: 'cancelled',
    stageLabel: 'Export cancelled',
    etaSeconds: null,
    errorCode: 'EXPORT_CANCELLED',
    errorMessage: 'Cancelled by user.',
    leaseExpiresAt: null,
    completedAt: nowIso,
    updatedAt: nowIso,
  };
  await fsUpsertExportJob(updated);
  return updated;
}

export async function fsInsertExportUpload(record: ExportUploadRecord): Promise<void> {
  await putDocument('/serverExportUploads', record.uploadId, encodeJsonRecord(record as unknown as Record<string, unknown>));
}

export async function fsGetExportUploadById(uploadId: string): Promise<ExportUploadRecord | null> {
  const doc = await getDocument(`/serverExportUploads/${encodeURIComponent(uploadId)}`);
  return decodeJsonRecord<ExportUploadRecord>(doc);
}

export async function fsFindExportUploadByIdempotency(userId: string, idempotencyKey: string): Promise<ExportUploadRecord | null> {
  const matches = await fsListServerRecordsByStringField<ExportUploadRecord>(
    '/serverExportUploads',
    'idempotencyKey',
    idempotencyKey,
    10,
    'export-uploads',
  );
  const filtered = matches
    .filter(u => u.userId === userId && u.idempotencyKey === idempotencyKey && u.status !== 'aborted')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return filtered[0] ?? null;
}

export async function fsListExpiredExportUploads(nowIso: string): Promise<ExportUploadRecord[]> {
  const uploading = await fsListServerRecordsByStringField<ExportUploadRecord>(
    '/serverExportUploads',
    'status',
    'uploading',
    50,
    'export-uploads',
  );
  return uploading.filter(u => u.status === 'uploading' && u.expiresAt < nowIso);
}

export async function fsInsertPersistentExport(record: PersistentExportRecord): Promise<void> {
  const body = encodeJsonRecord(record as unknown as Record<string, unknown>);
  await Promise.all([
    putDocument(`/users/${encodeURIComponent(record.userId)}/exports`, record.exportId, body),
    putDocument('/serverPersistentExports', record.exportId, body),
  ]);
}

export async function fsListUserPersistentExports(userId: string, limit = 100): Promise<PersistentExportRecord[]> {
  const boundedLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const docs = await listCollectionDocs(
    `/users/${encodeURIComponent(userId)}/exports`,
    boundedLimit,
    boundedLimit,
    'export-history',
  );
  return docs
    .map(doc => decodeJsonRecord<PersistentExportRecord>(doc))
    .filter((item): item is PersistentExportRecord => Boolean(item && item.userId === userId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, boundedLimit);
}

export async function fsGetPersistentExportById(exportId: string): Promise<PersistentExportRecord | null> {
  const doc = await getDocument(`/serverPersistentExports/${encodeURIComponent(exportId)}`);
  return decodeJsonRecord<PersistentExportRecord>(doc);
}

export async function fsDeletePersistentExportRecord(userId: string, exportId: string): Promise<boolean> {
  const existing = await fsGetPersistentExportById(exportId);
  if (!existing || existing.userId !== userId) return false;
  await Promise.all([
    fsRequest(`/users/${encodeURIComponent(userId)}/exports/${encodeURIComponent(exportId)}`, { method: 'DELETE' }).catch(() => undefined),
    fsRequest(`/serverPersistentExports/${encodeURIComponent(exportId)}`, { method: 'DELETE' }).catch(() => undefined),
  ]);
  return true;
}
