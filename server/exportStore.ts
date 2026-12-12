import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  fsClaimNextQueuedJob,
  fsDeletePersistentExportRecord,
  fsFindExportJobByIdempotency,
  fsFindExportUploadByIdempotency,
  fsGetExportJobById,
  fsGetExportUploadById,
  fsGetPersistentExportById,
  fsInsertExportUpload,
  fsInsertPersistentExport,
  fsListExpiredExportUploads,
  fsListUserExportJobs,
  fsListUserPersistentExports,
  fsRequestExportJobCancellation,
  fsUpsertExportJob,
  shouldUseFirestoreExportStore,
} from './exportFirestoreStore';

export type ExportStudioType = 'whatsapp' | 'gmail' | 'chrome' | 'motion';

export type ExportJobStatus =
  | 'queued'
  | 'rendering'
  | 'converting'
  | 'validating'
  | 'saving'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type ExportJobType = 'webm-transcode' | 'motion-render';

export interface Mp4ValidationReport {
  valid: boolean;
  container: string;
  videoCodec: string;
  audioCodec: string | null;
  width: number;
  height: number;
  fps: number;
  pixelFormat: string;
  durationSec: number;
  bitrateBps: number;
  sampleRate: number | null;
  channels: number | null;
  fullDecodeOk: boolean;
  audioMaxVolumeDb?: number | null;
  audioHasAudibleContent?: boolean;
  frameChecks: Array<{
    label: string;
    timestampSec: number;
    meanLuminance: number;
    stdDev: number;
    isNearBlack: boolean;
  }>;
  motionDetected: boolean;
  warnings: string[];
}

export interface PersistentExportRecord {
  exportId: string;
  userId: string;
  projectId: string;
  projectTitle: string;
  studio: ExportStudioType;
  objectKey: string;
  thumbnailKey: string | null;
  storageBackend: 'r2' | 'local';
  localFilePath: string | null;
  localThumbPath: string | null;
  fileSize: number;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  codec: string;
  audioCodec: string | null;
  pixelFormat: string;
  bitrateBps: number;
  checksumSha256: string;
  validationStatus: 'passed' | 'failed';
  validationJson: string;
  createdAt: string;
}

export interface ExportJobRecord {
  jobId: string;
  userId: string;
  projectId: string;
  projectTitle: string;
  studio: ExportStudioType;
  jobType?: ExportJobType;
  exportId: string | null;
  idempotencyKey: string | null;
  status: ExportJobStatus;
  stageLabel: string;
  progressPercent: number | null;
  processedSec: number;
  totalDurationSec: number | null;
  speedRatio: number | null;
  etaSeconds: number | null;
  elapsedMs: number;
  bitrateMbps: number;
  retryCount: number;
  maxRetries?: number;
  workerId?: string | null;
  leaseExpiresAt?: string | null;
  cancelRequestedAt?: string | null;
  sourceObjectKey?: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  diagnosticsJson: string | null;
  tempDir: string | null;
  sourcePath: string | null;
  motionProjectPath?: string | null;
  outputPath: string | null;
  thumbPath: string | null;
  fileSize: number | null;
  startedAt: string;
  updatedAt: string;
  heartbeatAt: string;
  completedAt: string | null;
}

export interface ExportUploadPart {
  partNumber: number;
  eTag: string;
  size: number;
}

export interface ExportUploadRecord {
  uploadId: string;
  userId: string;
  idempotencyKey: string | null;
  studio: ExportStudioType;
  projectId: string;
  projectTitle: string;
  bitrateMbps: number;
  expectedDurationSec: number | null;
  totalBytes: number;
  receivedBytes: number;
  chunkSize: number;
  storageBackend?: 'r2' | 'local';
  objectKey?: string | null;
  r2UploadId?: string | null;
  r2PartsJson?: string | null;
  tempDir: string;
  filePath: string;
  status: 'uploading' | 'completed' | 'aborted';
  jobId: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

let dbInstance: Database.Database | null = null;
let dbPathUsed = '';

function ensureColumn(db: Database.Database, table: string, column: string, definition: string): void {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some(c => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function resolveLocalExportDataDir(): string {
  if (process.env.EXPORT_DATA_DIR) {
    return resolve(process.env.EXPORT_DATA_DIR);
  }
  if (process.env.EXPORT_STORE_DB_PATH && process.env.EXPORT_STORE_DB_PATH !== ':memory:') {
    return resolve(dirname(process.env.EXPORT_STORE_DB_PATH), 'exports');
  }
  return resolve(process.cwd(), '.data', 'exports');
}

export function getExportDb(customPath?: string): Database.Database {
  const targetPath =
    customPath ||
    process.env.EXPORT_STORE_DB_PATH ||
    resolve(process.cwd(), '.data', 'conversation-studio-exports.sqlite');

  if (dbInstance && dbPathUsed === targetPath) return dbInstance;
  if (dbInstance) {
    try { dbInstance.close(); } catch { /* ignore */ }
  }

  if (targetPath !== ':memory:') {
    mkdirSync(dirname(targetPath), { recursive: true });
  }
  const db = new Database(targetPath);
  db.pragma('journal_mode = WAL');
  db.pragma('busy_timeout = 5000');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS export_jobs (
      jobId TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      projectId TEXT NOT NULL,
      projectTitle TEXT NOT NULL,
      studio TEXT NOT NULL,
      jobType TEXT NOT NULL DEFAULT 'webm-transcode',
      exportId TEXT,
      idempotencyKey TEXT,
      status TEXT NOT NULL,
      stageLabel TEXT NOT NULL,
      progressPercent REAL,
      processedSec REAL NOT NULL DEFAULT 0,
      totalDurationSec REAL,
      speedRatio REAL,
      etaSeconds REAL,
      elapsedMs INTEGER NOT NULL DEFAULT 0,
      bitrateMbps INTEGER NOT NULL DEFAULT 12,
      retryCount INTEGER NOT NULL DEFAULT 0,
      maxRetries INTEGER NOT NULL DEFAULT 3,
      workerId TEXT,
      leaseExpiresAt TEXT,
      cancelRequestedAt TEXT,
      sourceObjectKey TEXT,
      errorCode TEXT,
      errorMessage TEXT,
      diagnosticsJson TEXT,
      tempDir TEXT,
      sourcePath TEXT,
      motionProjectPath TEXT,
      outputPath TEXT,
      thumbPath TEXT,
      fileSize INTEGER,
      startedAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      heartbeatAt TEXT NOT NULL,
      completedAt TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_export_jobs_user ON export_jobs(userId, startedAt DESC);
    CREATE INDEX IF NOT EXISTS idx_export_jobs_idem ON export_jobs(userId, idempotencyKey);
    CREATE INDEX IF NOT EXISTS idx_export_jobs_queue ON export_jobs(status, leaseExpiresAt, startedAt);

    CREATE TABLE IF NOT EXISTS export_uploads (
      uploadId TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      idempotencyKey TEXT,
      studio TEXT NOT NULL,
      projectId TEXT NOT NULL,
      projectTitle TEXT NOT NULL,
      bitrateMbps INTEGER NOT NULL DEFAULT 12,
      expectedDurationSec REAL,
      totalBytes INTEGER NOT NULL,
      receivedBytes INTEGER NOT NULL DEFAULT 0,
      chunkSize INTEGER NOT NULL,
      storageBackend TEXT NOT NULL DEFAULT 'local',
      objectKey TEXT,
      r2UploadId TEXT,
      r2PartsJson TEXT,
      tempDir TEXT NOT NULL,
      filePath TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'uploading',
      jobId TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      expiresAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_export_uploads_user ON export_uploads(userId, createdAt DESC);
    CREATE INDEX IF NOT EXISTS idx_export_uploads_idem ON export_uploads(userId, idempotencyKey);

    CREATE TABLE IF NOT EXISTS persistent_exports (
      exportId TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      projectId TEXT NOT NULL,
      projectTitle TEXT NOT NULL,
      studio TEXT NOT NULL,
      objectKey TEXT NOT NULL,
      thumbnailKey TEXT,
      storageBackend TEXT NOT NULL,
      localFilePath TEXT,
      localThumbPath TEXT,
      fileSize INTEGER NOT NULL,
      durationSec REAL NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      fps REAL NOT NULL,
      codec TEXT NOT NULL,
      audioCodec TEXT,
      pixelFormat TEXT NOT NULL,
      bitrateBps INTEGER NOT NULL,
      checksumSha256 TEXT NOT NULL,
      validationStatus TEXT NOT NULL,
      validationJson TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_persistent_exports_user ON persistent_exports(userId, createdAt DESC);
  `);

  // Safe migrations for pre-existing local SQLite databases
  ensureColumn(db, 'export_jobs', 'jobType', "TEXT NOT NULL DEFAULT 'webm-transcode'");
  ensureColumn(db, 'export_jobs', 'motionProjectPath', 'TEXT');
  ensureColumn(db, 'export_jobs', 'maxRetries', 'INTEGER NOT NULL DEFAULT 3');
  ensureColumn(db, 'export_jobs', 'workerId', 'TEXT');
  ensureColumn(db, 'export_jobs', 'leaseExpiresAt', 'TEXT');
  ensureColumn(db, 'export_jobs', 'cancelRequestedAt', 'TEXT');
  ensureColumn(db, 'export_jobs', 'sourceObjectKey', 'TEXT');

  ensureColumn(db, 'export_uploads', 'storageBackend', "TEXT NOT NULL DEFAULT 'local'");
  ensureColumn(db, 'export_uploads', 'objectKey', 'TEXT');
  ensureColumn(db, 'export_uploads', 'r2UploadId', 'TEXT');
  ensureColumn(db, 'export_uploads', 'r2PartsJson', 'TEXT');

  dbInstance = db;
  dbPathUsed = targetPath;
  return db;
}

export function upsertExportJob(job: ExportJobRecord): void {
  const db = getExportDb();
  const row = {
    ...job,
    jobType: job.jobType ?? 'webm-transcode',
    motionProjectPath: job.motionProjectPath ?? null,
    maxRetries: job.maxRetries ?? 3,
    workerId: job.workerId ?? null,
    leaseExpiresAt: job.leaseExpiresAt ?? null,
    cancelRequestedAt: job.cancelRequestedAt ?? null,
    sourceObjectKey: job.sourceObjectKey ?? null,
  };
  const stmt = db.prepare(`
    INSERT INTO export_jobs (
      jobId, userId, projectId, projectTitle, studio, jobType, exportId, idempotencyKey,
      status, stageLabel, progressPercent, processedSec, totalDurationSec,
      speedRatio, etaSeconds, elapsedMs, bitrateMbps, retryCount, maxRetries,
      workerId, leaseExpiresAt, cancelRequestedAt, sourceObjectKey,
      errorCode, errorMessage, diagnosticsJson, tempDir, sourcePath, motionProjectPath, outputPath,
      thumbPath, fileSize, startedAt, updatedAt, heartbeatAt, completedAt
    ) VALUES (
      @jobId, @userId, @projectId, @projectTitle, @studio, @jobType, @exportId, @idempotencyKey,
      @status, @stageLabel, @progressPercent, @processedSec, @totalDurationSec,
      @speedRatio, @etaSeconds, @elapsedMs, @bitrateMbps, @retryCount, @maxRetries,
      @workerId, @leaseExpiresAt, @cancelRequestedAt, @sourceObjectKey,
      @errorCode, @errorMessage, @diagnosticsJson, @tempDir, @sourcePath, @motionProjectPath, @outputPath,
      @thumbPath, @fileSize, @startedAt, @updatedAt, @heartbeatAt, @completedAt
    )
    ON CONFLICT(jobId) DO UPDATE SET
      jobType = excluded.jobType,
      exportId = excluded.exportId,
      status = excluded.status,
      stageLabel = excluded.stageLabel,
      progressPercent = excluded.progressPercent,
      processedSec = excluded.processedSec,
      totalDurationSec = excluded.totalDurationSec,
      speedRatio = excluded.speedRatio,
      etaSeconds = excluded.etaSeconds,
      elapsedMs = excluded.elapsedMs,
      retryCount = excluded.retryCount,
      maxRetries = excluded.maxRetries,
      workerId = excluded.workerId,
      leaseExpiresAt = excluded.leaseExpiresAt,
      cancelRequestedAt = excluded.cancelRequestedAt,
      sourceObjectKey = excluded.sourceObjectKey,
      errorCode = excluded.errorCode,
      errorMessage = excluded.errorMessage,
      diagnosticsJson = excluded.diagnosticsJson,
      tempDir = excluded.tempDir,
      sourcePath = excluded.sourcePath,
      motionProjectPath = excluded.motionProjectPath,
      outputPath = excluded.outputPath,
      thumbPath = excluded.thumbPath,
      fileSize = excluded.fileSize,
      updatedAt = excluded.updatedAt,
      heartbeatAt = excluded.heartbeatAt,
      completedAt = excluded.completedAt
  `);
  stmt.run(row);
}

export function getExportJobById(jobId: string): ExportJobRecord | null {
  const db = getExportDb();
  const row = db.prepare('SELECT * FROM export_jobs WHERE jobId = ?').get(jobId) as ExportJobRecord | undefined;
  return row ?? null;
}

export function findExportJobByIdempotency(userId: string, idempotencyKey: string): ExportJobRecord | null {
  const db = getExportDb();
  const row = db
    .prepare(
      `SELECT * FROM export_jobs
       WHERE userId = ? AND idempotencyKey = ? AND status NOT IN ('failed', 'cancelled')
       ORDER BY startedAt DESC LIMIT 1`,
    )
    .get(userId, idempotencyKey) as ExportJobRecord | undefined;
  return row ?? null;
}

export function listUserExportJobs(userId: string, limit = 25): ExportJobRecord[] {
  const db = getExportDb();
  return db
    .prepare('SELECT * FROM export_jobs WHERE userId = ? ORDER BY startedAt DESC LIMIT ?')
    .all(userId, limit) as ExportJobRecord[];
}

/**
 * Atomic SQLite distributed lease claim (mirrors Firestore CAS semantics for local/multi-worker tests).
 */
export function claimNextQueuedJobSqlite(workerId: string, leaseDurationMs: number, preferredJobId?: string): ExportJobRecord | null {
  const db = getExportDb();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const leaseExpiresAt = new Date(nowMs + leaseDurationMs).toISOString();

  const tx = db.transaction((): ExportJobRecord | null => {
    const query = preferredJobId
      ? db.prepare(
          `SELECT * FROM export_jobs
           WHERE jobId = ? AND cancelRequestedAt IS NULL
             AND (
               (status = 'queued' AND (leaseExpiresAt IS NULL OR leaseExpiresAt <= ?))
               OR (status IN ('rendering', 'converting', 'validating', 'saving') AND leaseExpiresAt IS NOT NULL AND leaseExpiresAt <= ?)
             )
           LIMIT 1`,
        ).get(preferredJobId, nowIso, nowIso) as ExportJobRecord | undefined
      : db.prepare(
          `SELECT * FROM export_jobs
           WHERE cancelRequestedAt IS NULL
             AND (
               (status = 'queued' AND (leaseExpiresAt IS NULL OR leaseExpiresAt <= ?))
               OR (status IN ('rendering', 'converting', 'validating', 'saving') AND leaseExpiresAt IS NOT NULL AND leaseExpiresAt <= ?)
             )
           ORDER BY startedAt ASC
           LIMIT 1`,
        ).get(nowIso, nowIso) as ExportJobRecord | undefined;

    if (!query) return null;

    const isReclaim = query.status !== 'queued';
    const maxRetries = query.maxRetries ?? 3;
    if (isReclaim && query.retryCount >= maxRetries) {
      db.prepare(
        `UPDATE export_jobs
         SET status = 'failed',
             stageLabel = 'Interrupted after retries — retry available',
             errorCode = 'WORKER_STALLED',
             errorMessage = 'The export worker stopped responding after multiple attempts. Click Retry to try again.',
             workerId = NULL,
             leaseExpiresAt = NULL,
             updatedAt = ?
         WHERE jobId = ?`,
      ).run(nowIso, query.jobId);
      return null;
    }

    const nextStatus: ExportJobStatus = query.jobType === 'motion-render' ? 'rendering' : 'converting';
    const nextRetry = isReclaim ? query.retryCount + 1 : query.retryCount;
    const nextStage = isReclaim ? 'Recovering export on worker…' : 'Claimed by export worker…';

    db.prepare(
      `UPDATE export_jobs
       SET status = ?,
           stageLabel = ?,
           workerId = ?,
           leaseExpiresAt = ?,
           retryCount = ?,
           updatedAt = ?,
           heartbeatAt = ?
       WHERE jobId = ?`,
    ).run(nextStatus, nextStage, workerId, leaseExpiresAt, nextRetry, nowIso, nowIso, query.jobId);

    return {
      ...query,
      status: nextStatus,
      stageLabel: nextStage,
      workerId,
      leaseExpiresAt,
      retryCount: nextRetry,
      updatedAt: nowIso,
      heartbeatAt: nowIso,
    };
  });

  return tx();
}

export function requestExportJobCancellationSqlite(userId: string, jobId: string): ExportJobRecord | null {
  const db = getExportDb();
  const existing = getExportJobById(jobId);
  if (!existing || existing.userId !== userId) return null;
  if (['completed', 'failed', 'cancelled'].includes(existing.status)) return existing;
  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE export_jobs
     SET cancelRequestedAt = ?, status = 'cancelled', stageLabel = 'Export cancelled',
         etaSeconds = NULL, errorCode = 'EXPORT_CANCELLED', errorMessage = 'Cancelled by user.',
         leaseExpiresAt = NULL, completedAt = ?, updatedAt = ?
     WHERE jobId = ? AND userId = ?`,
  ).run(nowIso, nowIso, nowIso, jobId, userId);
  return getExportJobById(jobId);
}

export function insertExportUpload(record: ExportUploadRecord): void {
  const db = getExportDb();
  const row = {
    ...record,
    storageBackend: record.storageBackend ?? 'local',
    objectKey: record.objectKey ?? null,
    r2UploadId: record.r2UploadId ?? null,
    r2PartsJson: record.r2PartsJson ?? null,
  };
  db.prepare(`
    INSERT INTO export_uploads (
      uploadId, userId, idempotencyKey, studio, projectId, projectTitle, bitrateMbps,
      expectedDurationSec, totalBytes, receivedBytes, chunkSize,
      storageBackend, objectKey, r2UploadId, r2PartsJson,
      tempDir, filePath, status, jobId, createdAt, updatedAt, expiresAt
    ) VALUES (
      @uploadId, @userId, @idempotencyKey, @studio, @projectId, @projectTitle, @bitrateMbps,
      @expectedDurationSec, @totalBytes, @receivedBytes, @chunkSize,
      @storageBackend, @objectKey, @r2UploadId, @r2PartsJson,
      @tempDir, @filePath, @status, @jobId, @createdAt, @updatedAt, @expiresAt
    )
    ON CONFLICT(uploadId) DO UPDATE SET
      receivedBytes = excluded.receivedBytes,
      r2PartsJson = excluded.r2PartsJson,
      status = excluded.status,
      jobId = excluded.jobId,
      updatedAt = excluded.updatedAt
  `).run(row);
}

export function getExportUploadById(uploadId: string): ExportUploadRecord | null {
  const db = getExportDb();
  const row = db
    .prepare('SELECT * FROM export_uploads WHERE uploadId = ?')
    .get(uploadId) as ExportUploadRecord | undefined;
  return row ?? null;
}

export function findExportUploadByIdempotency(userId: string, idempotencyKey: string): ExportUploadRecord | null {
  const db = getExportDb();
  const row = db
    .prepare(
      `SELECT * FROM export_uploads
       WHERE userId = ? AND idempotencyKey = ? AND status != 'aborted'
       ORDER BY createdAt DESC LIMIT 1`,
    )
    .get(userId, idempotencyKey) as ExportUploadRecord | undefined;
  return row ?? null;
}

export function updateExportUploadProgress(uploadId: string, receivedBytes: number, updatedAt: string, r2PartsJson?: string | null): void {
  const db = getExportDb();
  if (r2PartsJson !== undefined) {
    db.prepare('UPDATE export_uploads SET receivedBytes = ?, r2PartsJson = ?, updatedAt = ? WHERE uploadId = ?')
      .run(receivedBytes, r2PartsJson, updatedAt, uploadId);
  } else {
    db.prepare('UPDATE export_uploads SET receivedBytes = ?, updatedAt = ? WHERE uploadId = ?')
      .run(receivedBytes, updatedAt, uploadId);
  }
}

export function markExportUploadCompleted(uploadId: string, jobId: string, updatedAt: string): void {
  const db = getExportDb();
  db.prepare("UPDATE export_uploads SET status = 'completed', jobId = ?, updatedAt = ? WHERE uploadId = ?")
    .run(jobId, updatedAt, uploadId);
}

export function markExportUploadAborted(uploadId: string, updatedAt: string): void {
  const db = getExportDb();
  db.prepare("UPDATE export_uploads SET status = 'aborted', updatedAt = ? WHERE uploadId = ?")
    .run(updatedAt, uploadId);
}

export function listExpiredExportUploads(nowIso: string): ExportUploadRecord[] {
  const db = getExportDb();
  return db
    .prepare("SELECT * FROM export_uploads WHERE status = 'uploading' AND expiresAt < ?")
    .all(nowIso) as ExportUploadRecord[];
}

export function insertPersistentExport(record: PersistentExportRecord): void {
  const db = getExportDb();
  db.prepare(`
    INSERT OR REPLACE INTO persistent_exports (
      exportId, userId, projectId, projectTitle, studio, objectKey, thumbnailKey,
      storageBackend, localFilePath, localThumbPath, fileSize, durationSec,
      width, height, fps, codec, audioCodec, pixelFormat, bitrateBps,
      checksumSha256, validationStatus, validationJson, createdAt
    ) VALUES (
      @exportId, @userId, @projectId, @projectTitle, @studio, @objectKey, @thumbnailKey,
      @storageBackend, @localFilePath, @localThumbPath, @fileSize, @durationSec,
      @width, @height, @fps, @codec, @audioCodec, @pixelFormat, @bitrateBps,
      @checksumSha256, @validationStatus, @validationJson, @createdAt
    )
  `).run(record);
}

export function listUserPersistentExports(userId: string, limit = 100): PersistentExportRecord[] {
  const db = getExportDb();
  return db
    .prepare('SELECT * FROM persistent_exports WHERE userId = ? ORDER BY createdAt DESC LIMIT ?')
    .all(userId, limit) as PersistentExportRecord[];
}

export function getPersistentExportById(exportId: string): PersistentExportRecord | null {
  const db = getExportDb();
  const row = db
    .prepare('SELECT * FROM persistent_exports WHERE exportId = ?')
    .get(exportId) as PersistentExportRecord | undefined;
  return row ?? null;
}

export function deletePersistentExportRecord(userId: string, exportId: string): boolean {
  const db = getExportDb();
  const res = db
    .prepare('DELETE FROM persistent_exports WHERE userId = ? AND exportId = ?')
    .run(userId, exportId);
  return res.changes > 0;
}

export function markStaleJobsInterrupted(staleMs = 5 * 60_000): number {
  const db = getExportDb();
  const cutoff = new Date(Date.now() - staleMs).toISOString();
  const now = new Date().toISOString();
  const res = db
    .prepare(
      `UPDATE export_jobs
       SET status = 'failed',
           stageLabel = 'Interrupted — retry available',
           errorCode = 'WORKER_STALLED',
           errorMessage = 'The export worker stopped reporting heartbeats. Click Retry to resume.',
           workerId = NULL,
           leaseExpiresAt = NULL,
           updatedAt = ?
       WHERE status IN ('queued', 'rendering', 'converting', 'validating', 'saving') AND heartbeatAt < ?`,
    )
    .run(now, cutoff);
  return res.changes;
}

// ============================================================================
// Unified Durable Storage Facade (Firestore in Cloud Run/Prod, SQLite in Dev/Test)
// ============================================================================

export function getActiveExportStoreBackend(): 'firestore' | 'sqlite' {
  return shouldUseFirestoreExportStore() ? 'firestore' : 'sqlite';
}

export async function storeUpsertExportJob(job: ExportJobRecord): Promise<void> {
  if (shouldUseFirestoreExportStore()) {
    await fsUpsertExportJob(job);
    return;
  }
  upsertExportJob(job);
}

export async function storeGetExportJobById(jobId: string): Promise<ExportJobRecord | null> {
  if (shouldUseFirestoreExportStore()) {
    return fsGetExportJobById(jobId);
  }
  return getExportJobById(jobId);
}

export async function storeFindExportJobByIdempotency(userId: string, idempotencyKey: string): Promise<ExportJobRecord | null> {
  if (shouldUseFirestoreExportStore()) {
    return fsFindExportJobByIdempotency(userId, idempotencyKey);
  }
  return findExportJobByIdempotency(userId, idempotencyKey);
}

export async function storeListUserExportJobs(userId: string, limit = 25): Promise<ExportJobRecord[]> {
  if (shouldUseFirestoreExportStore()) {
    return fsListUserExportJobs(userId, limit);
  }
  return listUserExportJobs(userId, limit);
}

export async function storeClaimNextQueuedJob(
  workerId: string,
  leaseDurationMs: number,
  preferredJobId?: string,
): Promise<ExportJobRecord | null> {
  if (shouldUseFirestoreExportStore()) {
    return fsClaimNextQueuedJob(workerId, leaseDurationMs);
  }
  return claimNextQueuedJobSqlite(workerId, leaseDurationMs, preferredJobId);
}

export async function storeRequestExportJobCancellation(userId: string, jobId: string): Promise<ExportJobRecord | null> {
  if (shouldUseFirestoreExportStore()) {
    return fsRequestExportJobCancellation(userId, jobId);
  }
  return requestExportJobCancellationSqlite(userId, jobId);
}

export async function storeUpsertExportUpload(record: ExportUploadRecord): Promise<void> {
  if (shouldUseFirestoreExportStore()) {
    await fsInsertExportUpload(record);
    return;
  }
  insertExportUpload(record);
}

export async function storeGetExportUploadById(uploadId: string): Promise<ExportUploadRecord | null> {
  if (shouldUseFirestoreExportStore()) {
    return fsGetExportUploadById(uploadId);
  }
  return getExportUploadById(uploadId);
}

export async function storeFindExportUploadByIdempotency(userId: string, idempotencyKey: string): Promise<ExportUploadRecord | null> {
  if (shouldUseFirestoreExportStore()) {
    return fsFindExportUploadByIdempotency(userId, idempotencyKey);
  }
  return findExportUploadByIdempotency(userId, idempotencyKey);
}

export async function storeListExpiredExportUploads(nowIso: string): Promise<ExportUploadRecord[]> {
  if (shouldUseFirestoreExportStore()) {
    return fsListExpiredExportUploads(nowIso);
  }
  return listExpiredExportUploads(nowIso);
}

export async function storeInsertPersistentExport(record: PersistentExportRecord): Promise<void> {
  if (shouldUseFirestoreExportStore()) {
    await fsInsertPersistentExport(record);
    return;
  }
  insertPersistentExport(record);
}

export async function storeListUserPersistentExports(userId: string, limit = 100): Promise<PersistentExportRecord[]> {
  if (shouldUseFirestoreExportStore()) {
    return fsListUserPersistentExports(userId, limit);
  }
  return listUserPersistentExports(userId, limit);
}

export async function storeGetPersistentExportById(exportId: string): Promise<PersistentExportRecord | null> {
  if (shouldUseFirestoreExportStore()) {
    return fsGetPersistentExportById(exportId);
  }
  return getPersistentExportById(exportId);
}

export async function storeDeletePersistentExportRecord(userId: string, exportId: string): Promise<boolean> {
  if (shouldUseFirestoreExportStore()) {
    return fsDeletePersistentExportRecord(userId, exportId);
  }
  return deletePersistentExportRecord(userId, exportId);
}
