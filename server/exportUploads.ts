import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdtemp, open, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import type { Readable } from 'node:stream';
import {
  findExportUploadByIdempotency,
  getExportUploadById,
  insertExportUpload,
  listExpiredExportUploads,
  markExportUploadAborted,
  markExportUploadCompleted,
  updateExportUploadProgress,
  type ExportStudioType,
  type ExportUploadRecord,
} from './exportStore';
import { createBackgroundExportJobFromFile, sanitizeIdSegment } from './exportJobs';
import { isWebmPayload, MAX_WEBM_EXPORT_BYTES, type Mp4BitrateMbps } from './videoExport';

export const DEFAULT_EXPORT_UPLOAD_CHUNK_BYTES = 4 * 1024 * 1024; // 4 MB chunks — safe for mobile Safari/Chrome
export const MAX_EXPORT_UPLOAD_CHUNK_BYTES = 8 * 1024 * 1024; // 8 MB hard ceiling per PATCH request
const UPLOAD_SESSION_TTL_MS = 60 * 60_000; // 1 hour to resume interrupted mobile uploads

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
    status: record.status,
    jobId: record.jobId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    expiresAt: record.expiresAt,
  };
}

export async function cleanupExpiredExportUploads(): Promise<number> {
  const nowIso = new Date().toISOString();
  const expired = listExpiredExportUploads(nowIso);
  for (const item of expired) {
    markExportUploadAborted(item.uploadId, nowIso);
    await rm(item.tempDir, { recursive: true, force: true }).catch(() => undefined);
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

export async function createExportUploadSession(input: CreateExportUploadInput): Promise<ExportUploadRecord> {
  if (!Number.isInteger(input.totalBytes) || input.totalBytes <= 0) {
    throw new Error('INVALID_UPLOAD_SIZE');
  }
  if (input.totalBytes > MAX_WEBM_EXPORT_BYTES) {
    throw new Error('VIDEO_EXPORT_TOO_LARGE');
  }

  void cleanupExpiredExportUploads().catch(() => undefined);

  if (input.idempotencyKey) {
    const existing = findExportUploadByIdempotency(input.userId, input.idempotencyKey);
    if (existing) return existing;
  }

  const uploadId = randomUUID();
  const tempDir = await mkdtemp(join(tmpdir(), 'conversation-studio-upload-'));
  const filePath = join(tempDir, 'source.webm');
  assertPathInsideDir(filePath, tempDir);

  // Create empty disk file so subsequent r+ positioned writes work reliably
  const fh = await open(filePath, 'w');
  await fh.close();

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const chunkSize = Math.min(
    MAX_EXPORT_UPLOAD_CHUNK_BYTES,
    Math.max(256 * 1024, input.chunkSize ?? DEFAULT_EXPORT_UPLOAD_CHUNK_BYTES),
  );

  const record: ExportUploadRecord = {
    uploadId,
    userId: input.userId,
    idempotencyKey: input.idempotencyKey ?? null,
    studio: input.studio,
    projectId: sanitizeIdSegment(input.projectId, 'project'),
    projectTitle: input.projectTitle.trim().slice(0, 120) || 'Untitled Project',
    bitrateMbps: input.bitrateMbps,
    expectedDurationSec:
      input.expectedDurationSec && input.expectedDurationSec > 0 && input.expectedDurationSec <= 3600
        ? input.expectedDurationSec
        : null,
    totalBytes: input.totalBytes,
    receivedBytes: 0,
    chunkSize,
    tempDir,
    filePath,
    status: 'uploading',
    jobId: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    expiresAt: new Date(nowMs + UPLOAD_SESSION_TTL_MS).toISOString(),
  };

  insertExportUpload(record);
  return record;
}

export function getAuthorizedExportUpload(userId: string, uploadId: string): ExportUploadRecord | null {
  const record = getExportUploadById(uploadId);
  if (!record || record.userId !== userId) return null;
  return record;
}

/**
 * Streams a single upload chunk directly from the HTTP request stream to disk at the exact byte offset.
 * Never buffers the full video file in Node.js memory.
 */
export async function appendExportUploadChunkFromStream(params: {
  userId: string;
  uploadId: string;
  offset: number;
  stream: Readable;
}): Promise<ExportUploadRecord> {
  const record = getExportUploadById(params.uploadId);
  if (!record || record.userId !== params.userId) {
    throw new Error('UPLOAD_NOT_FOUND');
  }
  if (record.status !== 'uploading') {
    throw new Error('UPLOAD_NOT_ACTIVE');
  }
  if (!Number.isInteger(params.offset) || params.offset !== record.receivedBytes) {
    const err = new Error(`UPLOAD_OFFSET_MISMATCH:${record.receivedBytes}`);
    throw err;
  }
  assertPathInsideDir(record.filePath, record.tempDir);

  const remaining = record.totalBytes - record.receivedBytes;
  const maxAllowedForChunk = Math.min(MAX_EXPORT_UPLOAD_CHUNK_BYTES, remaining);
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
  updateExportUploadProgress(record.uploadId, nextReceived, nowIso);
  return {
    ...record,
    receivedBytes: nextReceived,
    updatedAt: nowIso,
  };
}

/**
 * Verifies WebM magic header from the first 4 bytes on disk without loading the file into RAM.
 */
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
  const record = getExportUploadById(uploadId);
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
  assertPathInsideDir(record.filePath, record.tempDir);

  const fileStat = await stat(record.filePath);
  if (fileStat.size !== record.totalBytes || fileStat.size > MAX_WEBM_EXPORT_BYTES) {
    throw new Error('UPLOAD_SIZE_MISMATCH');
  }
  const validWebm = await verifyWebmMagicHeaderOnDisk(record.filePath);
  if (!validWebm) {
    await rm(record.tempDir, { recursive: true, force: true }).catch(() => undefined);
    markExportUploadAborted(record.uploadId, new Date().toISOString());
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
  markExportUploadCompleted(record.uploadId, job.jobId, nowIso);
  return { record: { ...record, status: 'completed' as const, jobId: job.jobId, updatedAt: nowIso }, job };
}

export async function abortExportUploadSession(userId: string, uploadId: string): Promise<boolean> {
  const record = getExportUploadById(uploadId);
  if (!record || record.userId !== userId) return false;
  if (record.status === 'completed') return false;
  markExportUploadAborted(record.uploadId, new Date().toISOString());
  await rm(record.tempDir, { recursive: true, force: true }).catch(() => undefined);
  return true;
}

/**
 * Streams an entire single-request WebM upload directly to disk with strict byte cap & WebM header check.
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
