import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  buildExportObjectKey,
  cancelExportJob,
  computeMeasuredEtaSeconds,
  createBackgroundExportJob,
  deleteAuthorizedExport,
  getAuthorizedJob,
  listAuthorizedExports,
  parseFfmpegProgressBlock,
  resolveAuthorizedExportDownload,
  subscribeToExportJob,
  validateExportedMp4,
} from './exportJobs';
import { getExportDb } from './exportStore';

test('PostgreSQL production persistence isolates legacy export history from Firestore quotas', () => {
  const keys = [
    'PRODUCTION_COORDINATOR_BACKEND',
    'PRODUCTION_CHECKPOINT_BACKEND',
    'EXPORT_STORE_BACKEND',
    'NODE_ENV',
    'FIREBASE_PROJECT_ID',
  ] as const;
  const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  try {
    process.env.PRODUCTION_COORDINATOR_BACKEND = 'postgres';
    process.env.PRODUCTION_CHECKPOINT_BACKEND = 'postgres';
    process.env.EXPORT_STORE_BACKEND = 'firestore';
    process.env.NODE_ENV = 'production';
    process.env.FIREBASE_PROJECT_ID = 'test-project';

    assert.equal(shouldUseFirestoreExportStore(), false);
  } finally {
    for (const key of keys) {
      const value = saved[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

import { shouldUseFirestoreExportStore } from './exportFirestoreStore';

async function generateTestWebm(outputPath: string, durationSec = 2): Promise<Buffer> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      'ffmpeg',
      [
        '-y',
        '-f', 'lavfi',
        '-i', `testsrc2=size=1280x720:rate=30:duration=${durationSec}`,
        '-f', 'lavfi',
        '-i', `sine=frequency=440:sample_rate=48000:duration=${durationSec}`,
        '-c:v', 'libvpx',
        '-b:v', '1500k',
        '-c:a', 'libopus',
        '-shortest',
        outputPath,
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] },
    );
    let stderr = '';
    child.stderr?.on('data', chunk => { stderr += String(chunk); });
    child.once('error', reject);
    child.once('close', code => {
      if (code === 0) resolve();
      else reject(new Error(`Test WebM generation failed (${code}): ${stderr.slice(-400)}`));
    });
  });
  return readFile(outputPath);
}

test('parseFfmpegProgressBlock parses real FFmpeg progress pipe output', () => {
  const sample = parseFfmpegProgressBlock([
    'frame=45',
    'fps=29.8',
    'out_time_us=1500000',
    'speed=1.25x',
    'progress=continue',
  ]);
  assert.ok(sample);
  assert.equal(sample.frame, 45);
  assert.equal(sample.fps, 29.8);
  assert.equal(sample.outTimeSec, 1.5);
  assert.equal(sample.speedRatio, 1.25);
  assert.equal(sample.progress, 'continue');
});

test('computeMeasuredEtaSeconds returns null when insufficient data and accurate ETA once measured', () => {
  assert.equal(
    computeMeasuredEtaSeconds({ processedSec: 0.1, totalDurationSec: 16, speedRatio: null, elapsedMs: 300 }),
    null,
  );
  assert.equal(
    computeMeasuredEtaSeconds({ processedSec: 4, totalDurationSec: 16, speedRatio: 2.0, elapsedMs: 2000 }),
    6,
  );
  assert.equal(
    computeMeasuredEtaSeconds({ processedSec: 16, totalDurationSec: 16, speedRatio: 1.5, elapsedMs: 10000 }),
    0,
  );
});

test('buildExportObjectKey enforces strict owner-scoped R2 key format', () => {
  const key = buildExportObjectKey('user_123', 'proj-abc', 'exp-999', 'video.mp4');
  assert.equal(key, 'users/user_123/simulations/proj-abc/exports/exp-999/video.mp4');
});

test('background MP4 export job converts WebM, validates streams & frames, enforces ownership, downloads, and explicitly deletes', async () => {
  const sandbox = await mkdtemp(join(tmpdir(), 'export-jobs-test-'));
  const prevDb = process.env.EXPORT_STORE_DB_PATH;
  const prevR2Bucket = process.env.R2_BUCKET_NAME;
  process.env.EXPORT_STORE_DB_PATH = join(sandbox, 'exports.sqlite');
  delete process.env.R2_BUCKET_NAME;
  getExportDb(process.env.EXPORT_STORE_DB_PATH);

  try {
    const webmPath = join(sandbox, 'input.webm');
    const webmBuffer = await generateTestWebm(webmPath, 2);

    const observedStatuses: string[] = [];
    const job = await createBackgroundExportJob({
      userId: 'owner-user-1',
      projectId: 'motion-geo-1',
      projectTitle: 'Geographic Explainer Test',
      studio: 'motion',
      webmBuffer,
      bitrateMbps: 12,
      expectedDurationSec: 2,
      idempotencyKey: 'idem-key-geo-1',
    });

    // Idempotency check: duplicate submit with same key returns same jobId
    const duplicate = await createBackgroundExportJob({
      userId: 'owner-user-1',
      projectId: 'motion-geo-1',
      projectTitle: 'Geographic Explainer Test',
      studio: 'motion',
      webmBuffer,
      bitrateMbps: 12,
      expectedDurationSec: 2,
      idempotencyKey: 'idem-key-geo-1',
    });
    assert.equal(duplicate.jobId, job.jobId);

    // Wait for completion via subscription
    const finalJob = await new Promise<ReturnType<typeof getAuthorizedJob>>((resolve, reject) => {
      const timeout = setTimeout(() => {
        unsubscribe();
        reject(new Error('Timed out waiting for background export job completion.'));
      }, 60_000);

      const unsubscribe = subscribeToExportJob(job.jobId, update => {
        if (!observedStatuses.includes(update.status)) {
          observedStatuses.push(update.status);
        }
        if (update.status === 'completed' || update.status === 'failed' || update.status === 'cancelled') {
          clearTimeout(timeout);
          unsubscribe();
          resolve(update);
        }
      });

      const current = getAuthorizedJob('owner-user-1', job.jobId);
      if (current && ['completed', 'failed', 'cancelled'].includes(current.status)) {
        clearTimeout(timeout);
        unsubscribe();
        resolve(current);
      }
    });

    assert.ok(finalJob);
    assert.equal(finalJob.status, 'completed', `Job failed with: ${finalJob.errorMessage}`);
    assert.ok(finalJob.exportId);
    assert.ok(observedStatuses.includes('completed'));

    // Ownership isolation: another user cannot read job, download export, or delete export
    assert.equal(getAuthorizedJob('other-user-2', job.jobId), null);
    assert.equal(await resolveAuthorizedExportDownload('other-user-2', finalJob.exportId), null);
    assert.equal(await deleteAuthorizedExport('other-user-2', finalJob.exportId), false);

    // Owner lists persistent exports and verifies metadata
    const exportsList = listAuthorizedExports('owner-user-1');
    assert.equal(exportsList.length, 1);
    const saved = exportsList[0];
    assert.equal(saved.exportId, finalJob.exportId);
    assert.equal(saved.studio, 'motion');
    assert.equal(saved.width, 1280);
    assert.equal(saved.height, 720);
    assert.equal(saved.codec, 'h264');
    assert.equal(saved.pixelFormat, 'yuv420p');
    assert.equal(saved.validationStatus, 'passed');
    assert.equal(saved.objectKey, `users/owner-user-1/simulations/motion-geo-1/exports/${saved.exportId}/video.mp4`);

    // Owner resolves download and re-validates persisted MP4 directly
    const resolved = await resolveAuthorizedExportDownload('owner-user-1', saved.exportId);
    assert.ok(resolved?.localFilePath);
    const fileStats = await stat(resolved.localFilePath);
    assert.ok(fileStats.size > 10_000);

    const validation = await validateExportedMp4(resolved.localFilePath);
    assert.equal(validation.valid, true);
    assert.equal(validation.videoCodec, 'h264');
    assert.equal(validation.audioCodec, 'aac');
    assert.equal(validation.pixelFormat, 'yuv420p');
    assert.equal(validation.width, 1280);
    assert.equal(validation.height, 720);
    assert.equal(validation.fullDecodeOk, true);
    assert.equal(validation.frameChecks.length, 5);
    assert.equal(validation.motionDetected, true);

    // Explicit deletion removes record and file
    const deleted = await deleteAuthorizedExport('owner-user-1', saved.exportId);
    assert.equal(deleted, true);
    assert.equal(listAuthorizedExports('owner-user-1').length, 0);
  } finally {
    if (prevDb === undefined) delete process.env.EXPORT_STORE_DB_PATH;
    else process.env.EXPORT_STORE_DB_PATH = prevDb;
    if (prevR2Bucket !== undefined) process.env.R2_BUCKET_NAME = prevR2Bucket;
    await rm(sandbox, { recursive: true, force: true }).catch(() => undefined);
  }
});

test('cancelExportJob cleanly cancels an active job and rejects invalid WebM payloads', async () => {
  await assert.rejects(
    () => createBackgroundExportJob({
      userId: 'owner-user-1',
      projectId: 'bad',
      projectTitle: 'Bad',
      studio: 'motion',
      webmBuffer: Buffer.from('not-a-webm'),
      bitrateMbps: 12,
    }),
    /INVALID_WEBM_PAYLOAD/,
  );

  const sandbox = await mkdtemp(join(tmpdir(), 'export-cancel-test-'));
  const prevDb = process.env.EXPORT_STORE_DB_PATH;
  const prevR2Bucket = process.env.R2_BUCKET_NAME;
  process.env.EXPORT_STORE_DB_PATH = join(sandbox, 'exports.sqlite');
  delete process.env.R2_BUCKET_NAME;
  getExportDb(process.env.EXPORT_STORE_DB_PATH);

  try {
    const webmBuffer = await generateTestWebm(join(sandbox, 'cancel.webm'), 3);
    const job = await createBackgroundExportJob({
      userId: 'owner-cancel',
      projectId: 'proj-cancel',
      projectTitle: 'Cancel Me',
      studio: 'motion',
      webmBuffer,
      bitrateMbps: 12,
      expectedDurationSec: 3,
    });
    const cancelled = await cancelExportJob('owner-cancel', job.jobId);
    assert.ok(cancelled);
    assert.equal(cancelled.status, 'cancelled');
  } finally {
    if (prevDb === undefined) delete process.env.EXPORT_STORE_DB_PATH;
    else process.env.EXPORT_STORE_DB_PATH = prevDb;
    if (prevR2Bucket !== undefined) process.env.R2_BUCKET_NAME = prevR2Bucket;
    await rm(sandbox, { recursive: true, force: true }).catch(() => undefined);
  }
});

test('resumable chunked streaming upload recovers from mid-upload drop, preserves exact quality, and isolates owners', async () => {
  const { Readable } = await import('node:stream');
  const {
    abortExportUploadSession,
    appendExportUploadChunkFromStream,
    completeExportUploadSession,
    createExportUploadSession,
    getAuthorizedExportUpload,
    streamRequestWebmToTempFile,
  } = await import('./exportUploads');

  const sandbox = await mkdtemp(join(tmpdir(), 'export-chunked-test-'));
  const prevDb = process.env.EXPORT_STORE_DB_PATH;
  const prevR2Bucket = process.env.R2_BUCKET_NAME;
  process.env.EXPORT_STORE_DB_PATH = join(sandbox, 'exports.sqlite');
  delete process.env.R2_BUCKET_NAME;
  getExportDb(process.env.EXPORT_STORE_DB_PATH);

  try {
    const webmBuffer = await generateTestWebm(join(sandbox, 'chunked.webm'), 2);
    const totalBytes = webmBuffer.length;
    const part1End = Math.floor(totalBytes * 0.35);
    const part2End = Math.floor(totalBytes * 0.72);
    const chunk1 = webmBuffer.subarray(0, part1End);
    const chunk2 = webmBuffer.subarray(part1End, part2End);
    const chunk3 = webmBuffer.subarray(part2End);

    // 1. Create resumable upload session
    const session = await createExportUploadSession({
      userId: 'mobile-user-1',
      projectId: 'wa-mobile-1',
      projectTitle: 'Mobile Resumable Export',
      studio: 'whatsapp',
      bitrateMbps: 12,
      totalBytes,
      expectedDurationSec: 2,
      idempotencyKey: 'idem-resumable-1',
    });

    // Owner isolation on upload session
    assert.equal(getAuthorizedExportUpload('intruder-user-2', session.uploadId), null);
    assert.equal(await abortExportUploadSession('intruder-user-2', session.uploadId), false);

    // 2. Upload chunk 1
    const after1 = await appendExportUploadChunkFromStream({
      userId: 'mobile-user-1',
      uploadId: session.uploadId,
      offset: 0,
      stream: Readable.from([chunk1]),
    });
    assert.equal(after1.receivedBytes, chunk1.length);

    // 3. Simulate client retrying chunk 1 with stale offset 0 after mobile network hiccup -> server rejects with exact offset
    await assert.rejects(
      () =>
        appendExportUploadChunkFromStream({
          userId: 'mobile-user-1',
          uploadId: session.uploadId,
          offset: 0,
          stream: Readable.from([chunk1]),
        }),
      new RegExp(`UPLOAD_OFFSET_MISMATCH:${chunk1.length}`),
    );

    // 4. Client queries server offset and resumes seamlessly with chunks 2 & 3
    const recovered = getAuthorizedExportUpload('mobile-user-1', session.uploadId);
    assert.ok(recovered);
    assert.equal(recovered.receivedBytes, chunk1.length);

    const after2 = await appendExportUploadChunkFromStream({
      userId: 'mobile-user-1',
      uploadId: session.uploadId,
      offset: recovered.receivedBytes,
      stream: Readable.from([chunk2]),
    });
    assert.equal(after2.receivedBytes, chunk1.length + chunk2.length);

    const after3 = await appendExportUploadChunkFromStream({
      userId: 'mobile-user-1',
      uploadId: session.uploadId,
      offset: after2.receivedBytes,
      stream: Readable.from([chunk3]),
    });
    assert.equal(after3.receivedBytes, totalBytes);

    // 5. Finalize upload into background MP4 conversion job
    const completed = await completeExportUploadSession('mobile-user-1', session.uploadId);
    assert.ok(completed.job);
    const jobId = completed.job.jobId;

    const finalJob = await new Promise<ReturnType<typeof getAuthorizedJob>>((resolve, reject) => {
      const timeout = setTimeout(() => {
        unsubscribe();
        reject(new Error('Timed out waiting for chunked export job completion.'));
      }, 60_000);
      const unsubscribe = subscribeToExportJob(jobId, update => {
        if (update.status === 'completed' || update.status === 'failed' || update.status === 'cancelled') {
          clearTimeout(timeout);
          unsubscribe();
          resolve(update);
        }
      });
      const cur = getAuthorizedJob('mobile-user-1', jobId);
      if (cur && ['completed', 'failed', 'cancelled'].includes(cur.status)) {
        clearTimeout(timeout);
        unsubscribe();
        resolve(cur);
      }
    });

    assert.ok(finalJob);
    assert.equal(finalJob.status, 'completed', `Chunked upload job failed: ${finalJob.errorMessage}`);
    assert.ok(finalJob.exportId);

    const resolved = await resolveAuthorizedExportDownload('mobile-user-1', finalJob.exportId);
    assert.ok(resolved?.localFilePath);
    const validation = await validateExportedMp4(resolved.localFilePath);
    assert.equal(validation.valid, true);
    assert.equal(validation.width, 1280);
    assert.equal(validation.height, 720);
    assert.equal(validation.videoCodec, 'h264');
    assert.equal(validation.audioCodec, 'aac');

    // 6. Verify single-request streaming helper validates WebM header and rejects invalid streams
    const streamed = await streamRequestWebmToTempFile(Readable.from([chunk1, chunk2, chunk3]));
    assert.equal(streamed.totalBytes, totalBytes);
    await rm(streamed.tempDir, { recursive: true, force: true });

    await assert.rejects(
      () => streamRequestWebmToTempFile(Readable.from([Buffer.from('not-a-webm-payload')])),
      /INVALID_WEBM_PAYLOAD/,
    );
  } finally {
    if (prevDb === undefined) delete process.env.EXPORT_STORE_DB_PATH;
    else process.env.EXPORT_STORE_DB_PATH = prevDb;
    if (prevR2Bucket !== undefined) process.env.R2_BUCKET_NAME = prevR2Bucket;
    await rm(sandbox, { recursive: true, force: true }).catch(() => undefined);
  }
});
