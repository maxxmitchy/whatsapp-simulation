import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, mkdtemp, open, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import type { Readable } from 'node:stream';
import {
  getExportUploadById,
  resolveLocalExportDataDir,
  storeFindExportUploadByIdempotency,
  storeGetExportUploadById,
  storeListExpiredExportUploads,
  storeUpsertExportUpload,
  type ExportStudioType,
  type ExportUploadPart,
  type ExportUploadRecord,
} from './exportStore';
import {
  createBackgroundExportJobFromFile,
  createBackgroundExportJobFromR2Source,
  isR2Configured,
  sanitizeIdSegment,
} from './exportJobs';
import {
  abortR2MultipartUpload,
  completeR2MultipartUpload,
  createR2MultipartUpload,
  deleteR2Object,
  readR2ByteRange,
  uploadR2MultipartPart,
} from './r2';
import { isWebmPayload, MAX_WEBM_EXPORT_BYTES, type Mp4BitrateMbps } from './videoExport';

// 5 MiB default chunk size satisfies S3/R2 multipart minimum part size for non-final parts
// while staying mobile-friendly and bounded in Node memory.
export const DEFAULT_EXPORT_UPLOAD_CHUNK_BYTES = 5 * 1024 * 1024;
export const MAX_EXPORT_UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024;
const UPLOAD_SESSION_TTL_MS = 60 * 60_000;

export interface CreateExportUploadInput {
  userId: string;
  projectId: string;
  projectTitle: string;
  studio: ExportStudioType;
  bitrateMbps: Mp4BitrateMbps;
  totalBytes: number;
  expectedDurationSec?: number | null;
  idempotencyKey?: string | null;
  chunkSize?: number;
}

export function sanitizeUploadForClient(record: ExportUploadRecord) {
  return {
    uploadId: record.uploadId,
    projectId: record.projectId,
    projectTitle: record.projectTitle,
    studio: record.studio,
    bitrateMbps: record.bitrateMbps,
    totalBytes: record.totalBytes,
    receivedBytes: record.receivedBytes,
    chunkSize: record.chunkSize,
    storageBackend: record.storageBackend ?? 'local',
    status: record.status,
    jobId: record.jobId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    expiresAt: record.expiresAt,
  };
}

function parseUploadParts(raw: string | null | undefined): ExportUploadPart[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function cleanupExpiredExportUploads(): Promise<number> {
  const nowIso = new Date().toISOString();
  const expired = await storeListExpiredExportUploads(nowIso);
  for (const item of expired) {
    await storeUpsertExportUpload({ ...item, status: 'aborted', updatedAt: nowIso });
    if (item.storageBackend === 'r2' && item.objectKey && item.r2UploadId) {
      await abortR2MultipartUpload(item.objectKey, item.r2UploadId).catch(() => undefined);
    } else if (item.tempDir) {
      await rm(item.tempDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
  return expired.length;
}

function assertPathInsideDir(filePath: string, baseDir: string): void {
  const resolvedBase = resolve(baseDir);
  const resolvedFile = resolve(filePath);
  if (!resolvedFile.startsWith(resolvedBase + sep)) {
    throw new Error('INVALID_UPLOAD_PATH');
  }
}

async function readStreamBoundedBuffer(stream: Readable, maxBytes: number): Promise<Buffer> {
  return await new Promise<Buffer>((resolvePromise, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;
    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      reject(err);
    };
    stream.on('error', fail);
    stream.on('aborted', () => fail(new Error('UPLOAD_CHUNK_ABORTED')));
    stream.on('data', (chunk: Buffer) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > maxBytes) {
        stream.destroy();
        fail(new Error('UPLOAD_CHUNK_TOO_LARGE'));
        return;
      }
      chunks.push(buf);
    });
    stream.on('end', () => {
      if (settled) return;
      settled = true;
      resolvePromise(Buffer.concat(chunks));
    });
  });
}

export async function createExportUploadSession(input: CreateExportUploadInput): Promise<ExportUploadRecord> {
  if (!Number.isInteger(input.totalBytes) || input.totalBytes <= 0) {
    throw new Error('INVALID_UPLOAD_SIZE');
  }
  if (input.totalBytes > MAX_WEBM_EXPORT_BYTES) {
    throw new Error('VIDEO_EXPORT_TOO_LARGE');
  }

  void cleanupExpiredExportUploads().catch(() => undefined);

  if (input.idempotencyKey) {
    const existing = await storeFindExportUploadByIdempotency(input.userId, input.idempotencyKey);
    if (existing) return existing;
  }

  const uploadId = randomUUID();
  const safeUser = sanitizeIdSegment(input.userId, 'user');
  const safeProject = sanitizeIdSegment(input.projectId, 'project');
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const useR2 = isR2Configured();

  // For R2 multipart uploads, enforce at least 5 MiB chunks for files > 5 MiB
  const requestedChunkSize = input.chunkSize ?? DEFAULT_EXPORT_UPLOAD_CHUNK_BYTES;
  const minChunk = useR2 && input.totalBytes > DEFAULT_EXPORT_UPLOAD_CHUNK_BYTES
    ? DEFAULT_EXPORT_UPLOAD_CHUNK_BYTES
    : 256 * 1024;
  const chunkSize = Math.min(MAX_EXPORT_UPLOAD_CHUNK_BYTES, Math.max(minChunk, requestedChunkSize));

  let storageBackend: 'r2' | 'local' = 'local';
  let objectKey: string | null = null;
  let r2UploadId: string | null = null;
  let tempDir = '';
  let filePath = '';

  if (useR2) {
    storageBackend = 'r2';
    objectKey = `users/${safeUser}/tmp/uploads/${uploadId}/source.webm`;
    r2UploadId = await createR2MultipartUpload(objectKey, 'video/webm');
  } else {
    const uploadsBase = join(resolveLocalExportDataDir(), '_uploads');
    await mkdir(uploadsBase, { recursive: true });
    tempDir = await mkdtemp(join(uploadsBase, 'session-'));
    filePath = join(tempDir, 'source.webm');
    assertPathInsideDir(filePath, tempDir);
    const fh = await open(filePath, 'w');
    await fh.close();
  }

  const record: ExportUploadRecord = {
    uploadId,
    userId: input.userId,
    idempotencyKey: input.idempotencyKey ?? null,
    studio: input.studio,
    projectId: safeProject,
    projectTitle: input.projectTitle.trim().slice(0, 120) || 'Untitled Project',
    bitrateMbps: input.bitrateMbps,
    expectedDurationSec:
      input.expectedDurationSec && input.expectedDurationSec > 0 && input.expectedDurationSec <= 3600
        ? input.expectedDurationSec
        : null,
    totalBytes: input.totalBytes,
    receivedBytes: 0,
    chunkSize,
    storageBackend,
    objectKey,
    r2UploadId,
    r2PartsJson: useR2 ? '[]' : null,
    tempDir,
    filePath,
    status: 'uploading',
    jobId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    expiresAt: new Date(nowMs + UPLOAD_SESSION_TTL_MS).toISOString(),
  };

  await storeUpsertExportUpload(record);
  return record;
}

export function getAuthorizedExportUpload(userId: string, uploadId: string): ExportUploadRecord | null {
  const record = getExportUploadById(uploadId);
  if (!record || record.userId !== userId) return null;
  return record;
}

export async function getAuthorizedExportUploadAsync(userId: string, uploadId: string): Promise<ExportUploadRecord | null> {
  const record = await storeGetExportUploadById(uploadId);
  if (!record || record.userId !== userId) return null;
  return record;
}

/**
 * Streams a single upload chunk into durable R2 multipart storage (Cloud Run / multi-instance)
 * or local positioned disk storage (offline dev / unit tests).
 */
export async function appendExportUploadChunkFromStream(params: {
  userId: string;
  uploadId: string;
  offset: number;
  stream: Readable;
}): Promise<ExportUploadRecord> {
  const record = await storeGetExportUploadById(params.uploadId);
  if (!record || record.userId !== params.userId) {
    throw new Error('UPLOAD_NOT_FOUND');
  }
  if (record.status !== 'uploading') {
    throw new Error('UPLOAD_NOT_ACTIVE');
  }
  if (!Number.isInteger(params.offset) || params.offset !== record.receivedBytes) {
    throw new Error(`UPLOAD_OFFSET_MISMATCH:${record.receivedBytes}`);
  }

  const remaining = record.totalBytes - record.receivedBytes;
  const maxAllowedForChunk = Math.min(MAX_EXPORT_UPLOAD_CHUNK_BYTES, remaining);

  if (record.storageBackend === 'r2' && record.objectKey && record.r2UploadId) {
    const buf = await readStreamBoundedBuffer(params.stream, maxAllowedForChunk);
    if (buf.length <= 0) throw new Error('EMPTY_UPLOAD_CHUNK');
    // Validate EBML header on very first chunk so invalid uploads fail fast
    if (params.offset === 0 && (buf.length < 4 || !isWebmPayload(buf.subarray(0, 16)))) {
      throw new Error('INVALID_WEBM_PAYLOAD');
    }

    const parts = parseUploadParts(record.r2PartsJson);
    const nextPartNumber = parts.length + 1;
    const isFinalChunk = params.offset + buf.length >= record.totalBytes;
    if (!isFinalChunk && buf.length < DEFAULT_EXPORT_UPLOAD_CHUNK_BYTES) {
      throw new Error('UPLOAD_CHUNK_TOO_SMALL_FOR_MULTIPART');
    }

    const uploadedPart = await uploadR2MultipartPart(record.objectKey, record.r2UploadId, nextPartNumber, buf);
    const nextParts: ExportUploadPart[] = [...parts, { ...uploadedPart, size: buf.length }];
    const nextReceived = record.receivedBytes + buf.length;
    const nowIso = new Date().toISOString();
    const updated: ExportUploadRecord = {
      ...record,
      receivedBytes: nextReceived,
      r2PartsJson: JSON.stringify(nextParts),
      updatedAt: nowIso,
    };
    await storeUpsertExportUpload(updated);
    return updated;
  }

  assertPathInsideDir(record.filePath, record.tempDir);
  let bytesWritten = 0;

  await new Promise<void>((resolvePromise, reject) => {
    const ws = createWriteStream(record.filePath, {
      flags: 'r+',
      start: params.offset,
    });

    let settled = false;
    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      params.stream.unpipe?.(ws);
      ws.destroy();
      reject(err);
    };

    ws.on('error', err => fail(err));
    params.stream.on('error', err => fail(err));
    params.stream.on('aborted', () => fail(new Error('UPLOAD_CHUNK_ABORTED')));

    params.stream.on('data', (chunk: Buffer) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      bytesWritten += buf.length;
      if (bytesWritten > maxAllowedForChunk) {
        fail(new Error('UPLOAD_CHUNK_TOO_LARGE'));
        return;
      }
      if (!ws.write(buf)) {
        params.stream.pause();
        ws.once('drain', () => params.stream.resume());
      }
    });

    params.stream.on('end', () => {
      if (settled) return;
      ws.end(() => {
        if (!settled) {
          settled = true;
          resolvePromise();
        }
      });
    });
  });

  if (bytesWritten <= 0) {
    throw new Error('EMPTY_UPLOAD_CHUNK');
  }

  const nextReceived = record.receivedBytes + bytesWritten;
  const nowIso = new Date().toISOString();
  const updated: ExportUploadRecord = {
    ...record,
    receivedBytes: nextReceived,
    updatedAt: nowIso,
  };
  await storeUpsertExportUpload(updated);
  return updated;
}

export async function verifyWebmMagicHeaderOnDisk(filePath: string): Promise<boolean> {
  const fh = await open(filePath, 'r');
  try {
    const header = Buffer.alloc(16);
    const { bytesRead } = await fh.read(header, 0, 16, 0);
    if (bytesRead < 4) return false;
    return isWebmPayload(header.subarray(0, bytesRead));
  } finally {
    await fh.close();
  }
}

export async function completeExportUploadSession(userId: string, uploadId: string) {
  const record = await storeGetExportUploadById(uploadId);
  if (!record || record.userId !== userId) {
    throw new Error('UPLOAD_NOT_FOUND');
  }
  if (record.status === 'completed' && record.jobId) {
    return { record, alreadyCompletedJobId: record.jobId };
  }
  if (record.status !== 'uploading') {
    throw new Error('UPLOAD_NOT_ACTIVE');
  }
  if (record.receivedBytes !== record.totalBytes) {
    throw new Error(`UPLOAD_INCOMPLETE:${record.receivedBytes}/${record.totalBytes}`);
  }

  if (record.storageBackend === 'r2' && record.objectKey && record.r2UploadId) {
    const parts = parseUploadParts(record.r2PartsJson);
    if (parts.length === 0) throw new Error('UPLOAD_INCOMPLETE:0');
    await completeR2MultipartUpload(record.objectKey, record.r2UploadId, parts);
    const header = await readR2ByteRange(record.objectKey, 0, 15);
    if (header.length < 4 || !isWebmPayload(header)) {
      await deleteR2Object(record.objectKey).catch(() => undefined);
      await storeUpsertExportUpload({ ...record, status: 'aborted', updatedAt: new Date().toISOString() });
      throw new Error('INVALID_WEBM_PAYLOAD');
    }

    const job = await createBackgroundExportJobFromR2Source({
      userId: record.userId,
      projectId: record.projectId,
      projectTitle: record.projectTitle,
      studio: record.studio,
      sourceObjectKey: record.objectKey,
      bitrateMbps: record.bitrateMbps as Mp4BitrateMbps,
      expectedDurationSec: record.expectedDurationSec,
      idempotencyKey: record.idempotencyKey,
    });
    const nowIso = new Date().toISOString();
    const completedRecord: ExportUploadRecord = { ...record, status: 'completed', jobId: job.jobId, updatedAt: nowIso };
    await storeUpsertExportUpload(completedRecord);
    return { record: completedRecord, job };
  }

  assertPathInsideDir(record.filePath, record.tempDir);
  const fileStat = await stat(record.filePath);
  if (fileStat.size !== record.totalBytes || fileStat.size > MAX_WEBM_EXPORT_BYTES) {
    throw new Error('UPLOAD_SIZE_MISMATCH');
  }
  const validWebm = await verifyWebmMagicHeaderOnDisk(record.filePath);
  if (!validWebm) {
    await rm(record.tempDir, { recursive: true, force: true }).catch(() => undefined);
    await storeUpsertExportUpload({ ...record, status: 'aborted', updatedAt: new Date().toISOString() });
    throw new Error('INVALID_WEBM_PAYLOAD');
  }

  const job = await createBackgroundExportJobFromFile({
    userId: record.userId,
    projectId: record.projectId,
    projectTitle: record.projectTitle,
    studio: record.studio,
    tempDir: record.tempDir,
    sourcePath: record.filePath,
    bitrateMbps: record.bitrateMbps as Mp4BitrateMbps,
    expectedDurationSec: record.expectedDurationSec,
    idempotencyKey: record.idempotencyKey,
  });

  const nowIso = new Date().toISOString();
  const completedRecord: ExportUploadRecord = { ...record, status: 'completed', jobId: job.jobId, updatedAt: nowIso };
  await storeUpsertExportUpload(completedRecord);
  return { record: completedRecord, job };
}

export async function abortExportUploadSession(userId: string, uploadId: string): Promise<boolean> {
  const record = await storeGetExportUploadById(uploadId);
  if (!record || record.userId !== userId) return false;
  if (record.status === 'completed') return false;
  await storeUpsertExportUpload({ ...record, status: 'aborted', updatedAt: new Date().toISOString() });
  if (record.storageBackend === 'r2' && record.objectKey && record.r2UploadId) {
    await abortR2MultipartUpload(record.objectKey, record.r2UploadId).catch(() => undefined);
  } else if (record.tempDir) {
    await rm(record.tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
  return true;
}

/**
 * Streams a single-request WebM upload directly to disk with strict byte cap & WebM header check.
 */
export async function streamRequestWebmToTempFile(
  stream: Readable,
  maxBytes = MAX_WEBM_EXPORT_BYTES,
): Promise<{ tempDir: string; sourcePath: string; totalBytes: number }> {
  const tempDir = await mkdtemp(join(tmpdir(), 'conversation-studio-job-'));
  const sourcePath = join(tempDir, 'source.webm');
  let totalBytes = 0;

  try {
    await new Promise<void>((resolvePromise, reject) => {
      const ws = createWriteStream(sourcePath);
      let settled = false;
      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        ws.destroy();
        reject(err);
      };

      ws.on('error', fail);
      stream.on('error', fail);
      stream.on('aborted', () => fail(new Error('UPLOAD_ABORTED')));
      stream.on('data', (chunk: Buffer) => {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        totalBytes += buf.length;
        if (totalBytes > maxBytes) {
          fail(new Error('VIDEO_EXPORT_TOO_LARGE'));
          return;
        }
        if (!ws.write(buf)) {
          stream.pause();
          ws.once('drain', () => stream.resume());
        }
      });
      stream.on('end', () => {
        if (settled) return;
        ws.end(() => {
          if (!settled) {
            settled = true;
            resolvePromise();
          }
        });
      });
    });

    if (totalBytes < 4 || !(await verifyWebmMagicHeaderOnDisk(sourcePath))) {
      throw new Error('INVALID_WEBM_PAYLOAD');
    }
    return { tempDir, sourcePath, totalBytes };
  } catch (err) {
    await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
    throw err;
  }
}
