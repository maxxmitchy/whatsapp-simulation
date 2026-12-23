import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { hostname, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { MotionProject } from '../src/lib/motion/motionTypes';
import { getProjectDurationMs } from '../src/lib/motion/motionTimeline';
import {
  createR2PresignedUrl,
  deleteR2Object,
  downloadR2ObjectToFile,
  inspectR2Object,
  uploadR2File,
  uploadR2Object,
} from './r2';
import { dispatchExportJobTask } from './cloudTasks';
import { acquireFfmpegSlot } from './ffmpegConcurrency';
import {
  assessMotionProjectLimits,
  detectFeaturesRequiringChromium,
  detectUnresolvableBlobAssets,
  MotionExportValidationError,
} from './motionLimits';
import { isMotionChromiumAvailable } from './motionChromiumRenderer';
import { renderMotionProjectOnServer } from './motionServerRenderer';
import { buildFfmpegMp4Args, isWebmPayload, MAX_WEBM_EXPORT_BYTES, type Mp4BitrateMbps } from './videoExport';
import {
  getExportJobById,
  listUserExportJobs,
  listUserPersistentExports,
  markStaleJobsInterrupted,
  resolveLocalExportDataDir,
  storeClaimNextQueuedJob,
  storeDeletePersistentExportRecord,
  storeFindExportJobByIdempotency,
  storeGetExportJobById,
  storeGetPersistentExportById,
  storeInsertPersistentExport,
  storeListUserExportJobs,
  storeListUserPersistentExports,
  storeRequestExportJobCancellation,
  storeUpsertExportJob,
  type ExportJobRecord,
  type ExportStudioType,
  type Mp4ValidationReport,
  type PersistentExportRecord,
} from './exportStore';

export interface FfmpegProgressSample {
  outTimeSec: number;
  frame: number | null;
  fps: number | null;
  speedRatio: number | null;
  progress: 'continue' | 'end' | null;
}

export interface CreateExportJobInput {
  userId: string;
  projectId: string;
  projectTitle: string;
  studio: ExportStudioType;
  webmBuffer: Buffer;
  bitrateMbps: Mp4BitrateMbps;
  expectedDurationSec?: number | null;
  idempotencyKey?: string | null;
}

export interface CreateExportJobFromFileInput {
  userId: string;
  projectId: string;
  projectTitle: string;
  studio: ExportStudioType;
  tempDir: string;
  sourcePath: string;
  bitrateMbps: Mp4BitrateMbps;
  expectedDurationSec?: number | null;
  idempotencyKey?: string | null;
}

export interface CreateExportJobFromR2SourceInput {
  userId: string;
  projectId: string;
  projectTitle: string;
  studio: ExportStudioType;
  sourceObjectKey: string;
  bitrateMbps: Mp4BitrateMbps;
  expectedDurationSec?: number | null;
  idempotencyKey?: string | null;
}

export interface CreateMotionRenderExportJobInput {
  userId: string;
  project: MotionProject;
  bitrateMbps: Mp4BitrateMbps;
  idempotencyKey?: string | null;
}

export interface ValidateMp4Options {
  expectNonSilentAudio?: boolean;
  expectedWidth?: number;
  expectedHeight?: number;
}

const DEFAULT_WORKER_ID = `${hostname()}-${process.pid}-${randomUUID().slice(0, 8)}`;
const DEFAULT_LEASE_DURATION_MS = 60_000;
const LEASE_RENEW_INTERVAL_MS = 10_000;

const jobEvents = new EventEmitter();
jobEvents.setMaxListeners(100);

const activeChildren = new Map<string, ChildProcess>();
const cancelledJobIds = new Set<string>();
let pumpActive = false;
let pollTimer: NodeJS.Timeout | null = null;
let autoWorkerPausedForTest = false;

export function getWorkerInstanceId(): string {
  return DEFAULT_WORKER_ID;
}

export function setAutoWorkerPausedForTest(paused: boolean): void {
  autoWorkerPausedForTest = paused;
}

export function sanitizeIdSegment(raw: string, fallback = 'project'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  return cleaned || fallback;
}

export function buildExportObjectKey(
  userId: string,
  projectId: string,
  exportId: string,
  file: 'video.mp4' | 'thumb.jpg' = 'video.mp4',
): string {
  return `users/${sanitizeIdSegment(userId, 'user')}/simulations/${sanitizeIdSegment(projectId, 'project')}/exports/${sanitizeIdSegment(exportId, 'export')}/${file}`;
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_BUCKET_NAME?.trim() &&
      process.env.R2_ACCESS_KEY_ID?.trim() &&
      process.env.R2_SECRET_ACCESS_KEY?.trim() &&
      (process.env.R2_S3_ENDPOINT?.trim() || process.env.R2_ACCOUNT_ID?.trim()),
  );
}

async function computeFileSha256(filePath: string): Promise<string> {
  return await new Promise<string>((resolvePromise, reject) => {
    const hash = createHash('sha256');
    const rs = createReadStream(filePath);
    rs.on('error', reject);
    rs.on('data', chunk => hash.update(chunk));
    rs.on('end', () => resolvePromise(hash.digest('hex')));
  });
}

export function parseFfmpegProgressBlock(lines: string[]): FfmpegProgressSample | null {
  let outTimeUs: number | null = null;
  let frame: number | null = null;
  let fps: number | null = null;
  let speedRatio: number | null = null;
  let progress: 'continue' | 'end' | null = null;

  for (const rawLine of lines) {
    const idx = rawLine.indexOf('=');
    if (idx <= 0) continue;
    const key = rawLine.slice(0, idx).trim();
    const value = rawLine.slice(idx + 1).trim();

    if (key === 'out_time_us' || key === 'out_time_ms') {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) outTimeUs = n;
    } else if (key === 'frame') {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) frame = n;
    } else if (key === 'fps') {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) fps = n;
    } else if (key === 'speed') {
      const match = value.match(/([0-9]+(?:\.[0-9]+)?)x/i);
      if (match) {
        const n = Number(match[1]);
        if (Number.isFinite(n) && n > 0) speedRatio = n;
      }
    } else if (key === 'progress') {
      if (value === 'continue' || value === 'end') progress = value;
    }
  }

  if (outTimeUs === null && progress === null) return null;
  return {
    outTimeSec: outTimeUs !== null ? outTimeUs / 1_000_000 : 0,
    frame,
    fps,
    speedRatio,
    progress,
  };
}

export function computeMeasuredEtaSeconds(params: {
  processedSec: number;
  totalDurationSec: number | null;
  speedRatio: number | null;
  elapsedMs: number;
}): number | null {
  const { processedSec, totalDurationSec, speedRatio, elapsedMs } = params;
  if (!totalDurationSec || totalDurationSec <= 0) return null;
  const remainingMediaSec = Math.max(0, totalDurationSec - processedSec);
  if (remainingMediaSec <= 0.05) return 0;

  if (speedRatio && speedRatio >= 0.02 && processedSec >= 0.35) {
    return Math.ceil(remainingMediaSec / speedRatio);
  }
  const fraction = processedSec / totalDurationSec;
  if (fraction >= 0.05 && elapsedMs >= 1200) {
    const totalEstimatedMs = elapsedMs / fraction;
    return Math.max(1, Math.ceil((totalEstimatedMs - elapsedMs) / 1000));
  }
  return null;
}

function runCommandCapture(
  binary: string,
  args: string[],
  timeoutMs: number,
): Promise<{ code: number | null; stdout: Buffer; stderr: string }> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const stdoutChunks: Buffer[] = [];
    let stderr = '';
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error(`${binary.toUpperCase()}_TIMEOUT`));
    }, timeoutMs);

    child.stdout?.on('data', chunk => {
      stdoutChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    child.stderr?.on('data', chunk => {
      stderr = (stderr + String(chunk)).slice(-6_000);
    });
    child.once('error', error => {
      clearTimeout(timeout);
      if ('code' in error && error.code === 'ENOENT') {
        reject(new Error(`${binary.toUpperCase()}_NOT_INSTALLED`));
      } else {
        reject(error);
      }
    });
    child.once('close', code => {
      clearTimeout(timeout);
      resolvePromise({ code, stdout: Buffer.concat(stdoutChunks), stderr });
    });
  });
}

async function probeMediaDurationSec(filePath: string): Promise<number | null> {
  const ffprobe = process.env.FFPROBE_PATH ?? 'ffprobe';
  try {
    const res = await runCommandCapture(
      ffprobe,
      ['-v', 'error', '-show_entries', 'format=duration:stream=duration', '-of', 'json', filePath],
      15_000,
    );
    if (res.code !== 0) return null;
    const parsed = JSON.parse(res.stdout.toString('utf8')) as {
      format?: { duration?: string };
      streams?: Array<{ duration?: string }>;
    };
    const candidates = [
      Number(parsed.format?.duration),
      ...(parsed.streams ?? []).map(s => Number(s.duration)),
    ].filter(n => Number.isFinite(n) && n > 0 && n < 7200);
    return candidates.length ? Math.max(...candidates) : null;
  } catch {
    return null;
  }
}

function parseFrameRate(raw?: string): number {
  if (!raw) return 0;
  const parts = raw.split('/');
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      return Math.round((num / den) * 100) / 100;
    }
  }
  const n = Number(raw);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Measures peak audio volume (dB) via FFmpeg `volumedetect` to distinguish real
 * audible audio tracks from silent `anullsrc` placeholders.
 */
async function measureAudioMaxVolumeDb(outputPath: string): Promise<number | null> {
  const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
  try {
    const res = await runCommandCapture(
      ffmpeg,
      ['-hide_banner', '-i', outputPath, '-af', 'volumedetect', '-vn', '-sn', '-dn', '-f', 'null', '-'],
      25_000,
    );
    const match = res.stderr.match(/max_volume:\s*(-?[0-9]+(?:\.[0-9]+)?)\s*dB/i);
    if (!match) return null;
    const db = Number(match[1]);
    return Number.isFinite(db) ? db : null;
  } catch {
    return null;
  }
}

/**
 * Thoroughly validates an exported MP4:
 * 1. FFprobe container, H.264 video, AAC audio (if present), resolution, FPS, pixel format, duration, bitrate.
 * 2. Full-file decode verification (`ffmpeg -v error -i <mp4> -f null -`).
 * 3. Representative frame inspection (first, early, middle, late, final) computing luminance & inter-frame motion.
 * 4. Audio peak volume inspection (`volumedetect`), failing explicitly when non-silent audio was expected but output is silent.
 */
export async function validateExportedMp4(
  outputPath: string,
  options: ValidateMp4Options = {},
): Promise<Mp4ValidationReport> {
  const ffprobe = process.env.FFPROBE_PATH ?? 'ffprobe';
  const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
  const warnings: string[] = [];

  const probeRes = await runCommandCapture(
    ffprobe,
    ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', outputPath],
    20_000,
  );
  if (probeRes.code !== 0) {
    throw new Error(`MP4_VALIDATION_FAILED: ffprobe failed (${probeRes.stderr.slice(-400)})`);
  }

  const parsed = JSON.parse(probeRes.stdout.toString('utf8')) as {
    format?: { format_name?: string; duration?: string; bit_rate?: string };
    streams?: Array<{
      codec_type?: string;
      codec_name?: string;
      width?: number;
      height?: number;
      pix_fmt?: string;
      avg_frame_rate?: string;
      r_frame_rate?: string;
      sample_rate?: string;
      channels?: number;
    }>;
  };

  const streams = parsed.streams ?? [];
  const video = streams.find(s => s.codec_type === 'video');
  const audio = streams.find(s => s.codec_type === 'audio');
  const formatNames = (parsed.format?.format_name ?? '').split(',');
  const durationSec = Number(parsed.format?.duration ?? 0);
  const bitrateBps = Number(parsed.format?.bit_rate ?? 0);

  if (!video || video.codec_name !== 'h264' || !video.width || !video.height) {
    throw new Error('MP4_VALIDATION_FAILED: Missing valid H.264 video stream.');
  }
  if (options.expectedWidth && video.width !== options.expectedWidth) {
    throw new Error(`MP4_VALIDATION_FAILED: Width mismatch (got ${video.width}, expected ${options.expectedWidth}).`);
  }
  if (options.expectedHeight && video.height !== options.expectedHeight) {
    throw new Error(`MP4_VALIDATION_FAILED: Height mismatch (got ${video.height}, expected ${options.expectedHeight}).`);
  }
  if (!formatNames.some(n => n === 'mp4' || n === 'mov')) {
    throw new Error(`MP4_VALIDATION_FAILED: Unsupported container (${parsed.format?.format_name}).`);
  }
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    throw new Error('MP4_VALIDATION_FAILED: Output MP4 has zero or invalid duration.');
  }
  if (audio && audio.codec_name !== 'aac') {
    throw new Error(`MP4_VALIDATION_FAILED: Audio stream is ${audio.codec_name}, expected AAC.`);
  }
  if (video.pix_fmt !== 'yuv420p') {
    warnings.push(`Non-standard pixel format detected: ${video.pix_fmt ?? 'unknown'}.`);
  }

  const decodeRes = await runCommandCapture(
    ffmpeg,
    ['-hide_banner', '-v', 'error', '-i', outputPath, '-f', 'null', '-'],
    60_000,
  );
  const fullDecodeOk = decodeRes.code === 0 && decodeRes.stderr.trim().length === 0;
  if (!fullDecodeOk) {
    throw new Error(`MP4_DECODE_FAILED: ${decodeRes.stderr.slice(-500) || 'FFmpeg reported decode errors.'}`);
  }

  const audioMaxVolumeDb = audio ? await measureAudioMaxVolumeDb(outputPath) : null;
  const audioHasAudibleContent = audioMaxVolumeDb !== null && audioMaxVolumeDb > -65;
  if (options.expectNonSilentAudio && (!audio || !audioHasAudibleContent)) {
    throw new Error(
      `MP4_VALIDATION_FAILED: Expected audible audio track but output audio is silent (${audioMaxVolumeDb ?? 'none'} dB).`,
    );
  }

  const sampleSpecs = [
    { label: 'first', frac: 0.02 },
    { label: 'early', frac: 0.2 },
    { label: 'middle', frac: 0.5 },
    { label: 'late', frac: 0.8 },
    { label: 'final', frac: 0.96 },
  ];
  const frameChecks: Mp4ValidationReport['frameChecks'] = [];
  const frameBuffers: Buffer[] = [];

  for (const spec of sampleSpecs) {
    const ts = Math.max(0, Math.min(Math.max(0, durationSec - 0.04), durationSec * spec.frac));
    try {
      const frameRes = await runCommandCapture(
        ffmpeg,
        [
          '-hide_banner', '-v', 'error',
          '-ss', ts.toFixed(3),
          '-i', outputPath,
          '-frames:v', '1',
          '-vf', 'scale=64:36',
          '-f', 'rawvideo',
          '-pix_fmt', 'rgb24',
          'pipe:1',
        ],
        10_000,
      );
      if (frameRes.code === 0 && frameRes.stdout.length >= 64 * 36 * 3) {
        const buf = frameRes.stdout.subarray(0, 64 * 36 * 3);
        frameBuffers.push(buf);
        let sum = 0;
        let sumSq = 0;
        const pixels = 64 * 36;
        for (let i = 0; i < buf.length; i += 3) {
          const lum = 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
          sum += lum;
          sumSq += lum * lum;
        }
        const mean = sum / pixels;
        const variance = Math.max(0, sumSq / pixels - mean * mean);
        const stdDev = Math.sqrt(variance);
        frameChecks.push({
          label: spec.label,
          timestampSec: Math.round(ts * 100) / 100,
          meanLuminance: Math.round(mean * 10) / 10,
          stdDev: Math.round(stdDev * 10) / 10,
          isNearBlack: mean < 3.5 && stdDev < 2.5,
        });
      }
    } catch {
      // Non-fatal frame probe hiccup
    }
  }

  let motionDetected = false;
  if (frameBuffers.length >= 2) {
    for (let i = 1; i < frameBuffers.length; i += 1) {
      const a = frameBuffers[i - 1];
      const b = frameBuffers[i];
      let diffSum = 0;
      for (let j = 0; j < a.length; j += 3) {
        diffSum += Math.abs(a[j] - b[j]) + Math.abs(a[j + 1] - b[j + 1]) + Math.abs(a[j + 2] - b[j + 2]);
      }
      const meanDiff = diffSum / a.length;
      if (meanDiff > 1.2) {
        motionDetected = true;
        break;
      }
    }
  }

  const allBlack = frameChecks.length >= 3 && frameChecks.every(f => f.isNearBlack);
  if (allBlack) {
    throw new Error('MP4_VALIDATION_FAILED: All inspected video frames are blank/black.');
  }
  if (!motionDetected && durationSec >= 1.5 && frameChecks.length >= 3) {
    warnings.push('Low visual difference detected across sampled frames.');
  }

  const fps = parseFrameRate(video.avg_frame_rate) || parseFrameRate(video.r_frame_rate) || 30;

  return {
    valid: true,
    container: parsed.format?.format_name ?? 'mp4',
    videoCodec: video.codec_name,
    audioCodec: audio?.codec_name ?? null,
    width: video.width,
    height: video.height,
    fps,
    pixelFormat: video.pix_fmt ?? 'yuv420p',
    durationSec: Math.round(durationSec * 100) / 100,
    bitrateBps: Number.isFinite(bitrateBps) ? Math.round(bitrateBps) : 0,
    sampleRate: audio?.sample_rate ? Number(audio.sample_rate) : null,
    channels: audio?.channels ?? null,
    fullDecodeOk,
    audioMaxVolumeDb,
    audioHasAudibleContent,
    frameChecks,
    motionDetected,
    warnings,
  };
}

async function extractThumbnailJpeg(mp4Path: string, thumbPath: string, durationSec: number): Promise<boolean> {
  const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
  const ts = Math.max(0, Math.min(Math.max(0, durationSec - 0.1), durationSec * 0.25));
  try {
    const res = await runCommandCapture(
      ffmpeg,
      [
        '-hide_banner', '-v', 'error',
        '-ss', ts.toFixed(2),
        '-i', mp4Path,
        '-frames:v', '1',
        '-vf', 'scale=640:-2',
        '-q:v', '4',
        '-y',
        thumbPath,
      ],
      15_000,
    );
    return res.code === 0;
  } catch {
    return false;
  }
}

async function emitJobUpdate(job: ExportJobRecord): Promise<void> {
  await storeUpsertExportJob(job);
  jobEvents.emit(`job:${job.jobId}`, sanitizeJobForClient(job));
}

export function sanitizeJobForClient(job: ExportJobRecord) {
  return {
    jobId: job.jobId,
    projectId: job.projectId,
    projectTitle: job.projectTitle,
    studio: job.studio,
    jobType: job.jobType ?? 'webm-transcode',
    exportId: job.exportId,
    status: job.status,
    stageLabel: job.stageLabel,
    progressPercent: job.progressPercent,
    processedSec: job.processedSec,
    totalDurationSec: job.totalDurationSec,
    speedRatio: job.speedRatio,
    etaSeconds: job.etaSeconds,
    elapsedMs: job.elapsedMs,
    bitrateMbps: job.bitrateMbps,
    retryCount: job.retryCount,
    errorCode: job.errorCode,
    errorMessage: job.errorMessage,
    fileSize: job.fileSize,
    startedAt: job.startedAt,
    updatedAt: job.updatedAt,
    heartbeatAt: job.heartbeatAt,
    completedAt: job.completedAt,
    validation: job.diagnosticsJson ? safeJsonParse(job.diagnosticsJson) : null,
  };
}

function safeJsonParse(raw: string): unknown {
  try { return JSON.parse(raw); } catch { return null; }
}

export function subscribeToExportJob(
  jobId: string,
  listener: (payload: ReturnType<typeof sanitizeJobForClient>) => void,
): () => void {
  const channel = `job:${jobId}`;
  jobEvents.on(channel, listener);
  return () => { jobEvents.off(channel, listener); };
}

let cachedLegacyFfmpeg: boolean | null = null;
async function isLegacyFfmpeg(binary: string): Promise<boolean> {
  if (cachedLegacyFfmpeg !== null) return cachedLegacyFfmpeg;
  try {
    const res = await runCommandCapture(binary, ['-version'], 3_000);
    const match = res.stdout.toString('utf8').match(/ffmpeg version\s+(?:n)?(\d+)\.(\d+)/i);
    if (!match) {
      cachedLegacyFfmpeg = false;
      return false;
    }
    const major = Number.parseInt(match[1], 10);
    const minor = Number.parseInt(match[2], 10);
    cachedLegacyFfmpeg = major < 5 || (major === 5 && minor < 1);
    return cachedLegacyFfmpeg;
  } catch {
    cachedLegacyFfmpeg = false;
    return false;
  }
}

async function runFfmpegWithProgress(
  job: ExportJobRecord,
  inputPath: string,
  outputPath: string,
  bitrateMbps: Mp4BitrateMbps,
  onProgressSample: (sample: FfmpegProgressSample) => void,
): Promise<void> {
  const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
  const useLegacyVsync = await isLegacyFfmpeg(ffmpeg);
  const baseArgs = buildFfmpegMp4Args(inputPath, outputPath, bitrateMbps, { useLegacyVsync });
  const args = [
    ...baseArgs.slice(0, -1),
    '-progress', 'pipe:1',
    ...(useLegacyVsync ? [] : ['-stats_period', '0.5']),
    baseArgs[baseArgs.length - 1],
  ];

  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(ffmpeg, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    activeChildren.set(job.jobId, child);
    let stdoutBuffer = '';
    let stderr = '';
    const timeout = setTimeout(() => {
      child.kill('SIGKILL');
      reject(new Error('FFMPEG_TIMEOUT'));
    }, 15 * 60_000);

    child.stdout?.on('data', chunk => {
      stdoutBuffer += String(chunk);
      const lines = stdoutBuffer.split(/\r?\n/);
      stdoutBuffer = lines.pop() ?? '';
      let block: string[] = [];
      for (const line of lines) {
        block.push(line);
        if (line.startsWith('progress=')) {
          const parsed = parseFfmpegProgressBlock(block);
          if (parsed) onProgressSample(parsed);
          block = [];
        }
      }
    });
    child.stderr?.on('data', chunk => {
      stderr = (stderr + String(chunk)).slice(-6_000);
    });
    child.once('error', error => {
      clearTimeout(timeout);
      activeChildren.delete(job.jobId);
      if ('code' in error && error.code === 'ENOENT') reject(new Error('FFMPEG_NOT_INSTALLED'));
      else reject(error);
    });
    child.once('close', code => {
      clearTimeout(timeout);
      activeChildren.delete(job.jobId);
      if (cancelledJobIds.has(job.jobId)) {
        reject(new Error('EXPORT_CANCELLED'));
        return;
      }
      if (code === 0) resolvePromise();
      else reject(new Error(`FFMPEG_CONVERSION_FAILED: ${stderr.slice(-1_200)}`));
    });
  });
}

function killActiveChild(jobId: string): void {
  const child = activeChildren.get(jobId);
  if (!child) return;
  try { child.kill('SIGTERM'); } catch { /* ignore */ }
  setTimeout(() => {
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
  }, 1200);
}

/**
 * Executes a claimed export job on any Cloud Run or local worker instance.
 * Hydrates source payloads from durable R2 object keys when running on a new/different
 * instance, renews the distributed lease periodically, and polls for cross-instance cancellation.
 */
async function executeClaimedExportJob(job: ExportJobRecord, workerId: string): Promise<void> {
  if (job.status === 'cancelled' || job.cancelRequestedAt || cancelledJobIds.has(job.jobId)) {
    return;
  }

  const startedMs = Date.parse(job.startedAt) || Date.now();
  let writeChain = Promise.resolve();
  const touch = (patch: Partial<ExportJobRecord>) => {
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    Object.assign(job, patch, {
      elapsedMs: nowMs - startedMs,
      updatedAt: now,
      heartbeatAt: now,
      leaseExpiresAt: ['completed', 'failed', 'cancelled'].includes(String(patch.status ?? job.status))
        ? null
        : new Date(nowMs + DEFAULT_LEASE_DURATION_MS).toISOString(),
    });
    const snapshot = { ...job };
    writeChain = writeChain.then(() => emitJobUpdate(snapshot)).catch(() => undefined);
  };

  // Lease renewal + cross-instance cancellation check
  const heartbeat = setInterval(() => {
    void (async () => {
      const latest = await storeGetExportJobById(job.jobId).catch(() => null);
      if (latest?.cancelRequestedAt || latest?.status === 'cancelled') {
        cancelledJobIds.add(job.jobId);
        killActiveChild(job.jobId);
        return;
      }
      touch({});
    })();
  }, LEASE_RENEW_INTERVAL_MS);

  const releaseSlot = await acquireFfmpegSlot();
  let runWorkDir: string | null = null;
  let shouldDeleteTempDir = true;

  try {
    // Prepare an isolated working directory on THIS worker instance
    runWorkDir = await mkdtemp(join(tmpdir(), 'conversation-studio-run-'));
    const outputPath = join(runWorkDir, 'export.mp4');
    const thumbPath = join(runWorkDir, 'thumb.jpg');

    let expectNonSilentAudio = false;
    let expectedWidth: number | undefined;
    let expectedHeight: number | undefined;

    if (job.jobType === 'motion-render') {
      let motionJsonPath = job.motionProjectPath ?? null;
      let hasLocalJson = false;
      if (motionJsonPath) {
        hasLocalJson = await stat(motionJsonPath).then(s => s.size > 0).catch(() => false);
      }
      if (!hasLocalJson && job.sourceObjectKey && isR2Configured()) {
        motionJsonPath = join(runWorkDir, 'project.json');
        const ok = await downloadR2ObjectToFile(job.sourceObjectKey, motionJsonPath, 8 * 1024 * 1024);
        if (!ok) throw new Error('EXPORT_SOURCE_DOWNLOAD_FAILED');
      } else if (!hasLocalJson) {
        throw new Error('EXPORT_TEMP_MISSING');
      }

      const rawJson = await readFile(motionJsonPath!, 'utf8');
      const motionProject = JSON.parse(rawJson) as MotionProject;
      const limits = assessMotionProjectLimits(motionProject);
      expectNonSilentAudio = limits.expectsAudibleAudio;
      expectedWidth = limits.width;
      expectedHeight = limits.height;
      const totalDurationSec = Math.max(0.5, limits.durationMs / 1000);

      touch({
        status: 'rendering',
        stageLabel: `Rendering Motion Studio frames on server (${limits.width}×${limits.height} @ ${limits.fps}fps)`,
        progressPercent: 0,
        totalDurationSec,
        errorCode: null,
        errorMessage: null,
      });

      await renderMotionProjectOnServer({
        project: motionProject,
        userId: job.userId,
        tempDir: runWorkDir,
        outputPath,
        bitrateMbps: job.bitrateMbps as Mp4BitrateMbps,
        r2Configured: isR2Configured(),
        isCancelled: () => cancelledJobIds.has(job.jobId),
        onSpawnChild: child => {
          if (child) activeChildren.set(job.jobId, child);
          else activeChildren.delete(job.jobId);
        },
        onProgress: p => {
          touch({
            status: p.stage === 'rendering' ? 'rendering' : 'converting',
            stageLabel: p.stage === 'rendering'
              ? `Rendering frame ${p.framesCompleted}/${p.totalFrames} on server (${limits.width}×${limits.height})`
              : `Encoding H.264/AAC MP4 (${job.bitrateMbps} Mbps)`,
            progressPercent: p.percent,
            processedSec: Math.round(((p.framesCompleted / Math.max(1, p.totalFrames)) * totalDurationSec) * 100) / 100,
            speedRatio: p.fpsMeasured ? Math.round((p.fpsMeasured / Math.max(1, limits.fps)) * 100) / 100 : null,
            etaSeconds: p.etaSeconds,
          });
        },
      });
    } else {
      let localSourcePath = job.sourcePath ?? null;
      let hasLocalSource = false;
      if (localSourcePath) {
        hasLocalSource = await stat(localSourcePath).then(s => s.size > 0).catch(() => false);
      }
      if (!hasLocalSource && job.sourceObjectKey && isR2Configured()) {
        localSourcePath = join(runWorkDir, 'source.webm');
        const ok = await downloadR2ObjectToFile(job.sourceObjectKey, localSourcePath, MAX_WEBM_EXPORT_BYTES);
        if (!ok) throw new Error('EXPORT_SOURCE_DOWNLOAD_FAILED');
      } else if (!hasLocalSource) {
        throw new Error('EXPORT_TEMP_MISSING');
      }

      let totalDurationSec = job.totalDurationSec;
      if (!totalDurationSec) {
        totalDurationSec = await probeMediaDurationSec(localSourcePath!);
      }

      touch({
        status: 'converting',
        stageLabel: 'Converting WebM to MP4 (H.264 / AAC)',
        progressPercent: totalDurationSec ? 0 : null,
        totalDurationSec,
        errorCode: null,
        errorMessage: null,
      });

      const convertStart = Date.now();
      await runFfmpegWithProgress(
        job,
        localSourcePath!,
        outputPath,
        job.bitrateMbps as Mp4BitrateMbps,
        sample => {
          const pct = totalDurationSec && totalDurationSec > 0
            ? Math.min(99, Math.max(0, Math.round((sample.outTimeSec / totalDurationSec) * 100)))
            : null;
          const eta = computeMeasuredEtaSeconds({
            processedSec: sample.outTimeSec,
            totalDurationSec,
            speedRatio: sample.speedRatio,
            elapsedMs: Date.now() - convertStart,
          });
          touch({
            status: 'converting',
            stageLabel: 'Converting WebM to MP4 (H.264 / AAC)',
            processedSec: Math.round(sample.outTimeSec * 100) / 100,
            progressPercent: sample.progress === 'end' ? 100 : pct,
            speedRatio: sample.speedRatio,
            etaSeconds: sample.progress === 'end' ? 0 : eta,
          });
        },
      );
    }

    // Check cancellation before validation & storage
    const preValState = await storeGetExportJobById(job.jobId).catch(() => null);
    if (cancelledJobIds.has(job.jobId) || preValState?.cancelRequestedAt) {
      throw new Error('EXPORT_CANCELLED');
    }

    touch({
      status: 'validating',
      stageLabel: 'Validating MP4 streams, audio & frames',
      progressPercent: 100,
      etaSeconds: null,
    });

    const validation = await validateExportedMp4(outputPath, {
      expectNonSilentAudio,
      expectedWidth,
      expectedHeight,
    });
    const mp4Stat = await stat(outputPath);
    const checksumSha256 = await computeFileSha256(outputPath);

    const hasThumb = await extractThumbnailJpeg(outputPath, thumbPath, validation.durationSec);
    const thumbBytes = hasThumb ? await readFile(thumbPath).catch(() => null) : null;

    const preSaveState = await storeGetExportJobById(job.jobId).catch(() => null);
    if (cancelledJobIds.has(job.jobId) || preSaveState?.cancelRequestedAt) {
      throw new Error('EXPORT_CANCELLED');
    }

    const exportId = job.exportId ?? randomUUID();
    const objectKey = buildExportObjectKey(job.userId, job.projectId, exportId, 'video.mp4');
    const thumbnailKey = thumbBytes ? buildExportObjectKey(job.userId, job.projectId, exportId, 'thumb.jpg') : null;

    touch({
      status: 'saving',
      exportId,
      stageLabel: isR2Configured() ? 'Saving validated MP4 to Cloudflare R2' : 'Saving validated MP4 to export library',
      fileSize: mp4Stat.size,
      diagnosticsJson: JSON.stringify(validation),
    });

    let storageBackend: 'r2' | 'local' = 'local';
    let localFilePath: string | null = null;
    let localThumbPath: string | null = null;

    if (isR2Configured()) {
      await uploadR2File(objectKey, outputPath, 'video/mp4');
      const head = await inspectR2Object(objectKey);
      const uploadedLen = Number(head.headers.get('content-length') ?? 0);
      if (!head.ok || uploadedLen !== mp4Stat.size) {
        throw new Error('R2_UPLOAD_VERIFICATION_FAILED');
      }
      if (thumbnailKey && thumbBytes) {
        await uploadR2Object(thumbnailKey, thumbBytes, 'image/jpeg').catch(() => undefined);
      }
      storageBackend = 'r2';
    } else {
      const vaultDir = resolve(resolveLocalExportDataDir(), sanitizeIdSegment(job.userId, 'user'), exportId);
      await mkdir(vaultDir, { recursive: true });
      localFilePath = join(vaultDir, 'video.mp4');
      await copyFile(outputPath, localFilePath);
      if (thumbBytes) {
        localThumbPath = join(vaultDir, 'thumb.jpg');
        await writeFile(localThumbPath, thumbBytes);
      }
      storageBackend = 'local';
    }

    const createdAt = new Date().toISOString();
    const exportRecord: PersistentExportRecord = {
      exportId,
      userId: job.userId,
      projectId: job.projectId,
      projectTitle: job.projectTitle,
      studio: job.studio,
      objectKey,
      thumbnailKey,
      storageBackend,
      localFilePath,
      localThumbPath,
      fileSize: mp4Stat.size,
      durationSec: validation.durationSec,
      width: validation.width,
      height: validation.height,
      fps: validation.fps,
      codec: validation.videoCodec,
      audioCodec: validation.audioCodec,
      pixelFormat: validation.pixelFormat,
      bitrateBps: validation.bitrateBps,
      checksumSha256,
      validationStatus: 'passed',
      validationJson: JSON.stringify(validation),
      createdAt,
    };
    await storeInsertPersistentExport(exportRecord);

    // Clean up ephemeral source object in R2 after export succeeds
    if (job.sourceObjectKey && isR2Configured()) {
      await deleteR2Object(job.sourceObjectKey).catch(() => undefined);
    }

    touch({
      status: 'completed',
      exportId,
      workerId,
      stageLabel: 'Ready for download',
      progressPercent: 100,
      etaSeconds: 0,
      fileSize: mp4Stat.size,
      totalDurationSec: validation.durationSec,
      processedSec: validation.durationSec,
      completedAt: createdAt,
      errorCode: null,
      errorMessage: null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown export failure';
    const isCancel = message === 'EXPORT_CANCELLED' || cancelledJobIds.has(job.jobId);
    if (isCancel) {
      if (job.sourceObjectKey && isR2Configured()) {
        await deleteR2Object(job.sourceObjectKey).catch(() => undefined);
      }
      touch({
        status: 'cancelled',
        stageLabel: 'Export cancelled',
        etaSeconds: null,
        errorCode: 'EXPORT_CANCELLED',
        errorMessage: 'Export was cancelled.',
        completedAt: new Date().toISOString(),
      });
    } else {
      // Preserve local source tempDir ONLY when retry is possible and source is not in R2
      shouldDeleteTempDir = Boolean(job.sourceObjectKey && isR2Configured());
      const code = (error as { code?: string })?.code ?? (message.split(':')[0] || 'EXPORT_FAILED');
      touch({
        status: 'failed',
        stageLabel: 'Export failed',
        etaSeconds: null,
        errorCode: code.slice(0, 64),
        errorMessage: message.slice(0, 400),
      });
    }
  } finally {
    clearInterval(heartbeat);
    await writeChain;
    releaseSlot();
    cancelledJobIds.delete(job.jobId);
    if (runWorkDir) {
      await rm(runWorkDir, { recursive: true, force: true }).catch(() => undefined);
    }
    if (shouldDeleteTempDir && job.tempDir) {
      await rm(job.tempDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

/**
 * Claims and executes the next available queued or expired-lease export job.
 * Can be invoked by the local background pump, by the Cloud Tasks push endpoint
 * (`POST /api/internal/export-jobs/process`), or directly in multi-instance recovery tests.
 */
export async function processNextClaimedExportJob(options?: {
  workerId?: string;
  preferredJobId?: string;
  leaseDurationMs?: number;
}): Promise<{ processed: boolean; jobId: string | null }> {
  const workerId = options?.workerId ?? DEFAULT_WORKER_ID;
  const leaseDurationMs = options?.leaseDurationMs ?? DEFAULT_LEASE_DURATION_MS;
  const claimed = await storeClaimNextQueuedJob(workerId, leaseDurationMs, options?.preferredJobId);
  if (!claimed) return { processed: false, jobId: null };
  await executeClaimedExportJob(claimed, workerId);
  return { processed: true, jobId: claimed.jobId };
}

let workerConsecutiveErrors = 0;
let workerNextRetryAtMs = 0;
let workerIdleStreak = 0;
let exportWorkerLoopRunning = false;
let exportWorkerBaseIntervalMs = 15_000;

function scheduleExportWorkerTick(delayMs: number): void {
  if (!exportWorkerLoopRunning) return;
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  pollTimer = setTimeout(() => {
    pollTimer = null;
    triggerLocalWorkerPump();
  }, Math.max(2_000, Math.round(delayMs)));
  pollTimer.unref?.();
}

function triggerLocalWorkerPump(): void {
  if (autoWorkerPausedForTest) return;
  if (pumpActive) return;
  if (workerNextRetryAtMs > Date.now()) {
    if (exportWorkerLoopRunning) scheduleExportWorkerTick(workerNextRetryAtMs - Date.now() + 500);
    return;
  }
  pumpActive = true;
  void (async () => {
    const {
      getSubsystemCooldownRemainingMs,
      recordFirestoreFailure,
      recordFirestoreSuccess,
    } = await import('./firestoreQuotaGuard');

    const cooldownMs = getSubsystemCooldownRemainingMs('export-worker');
    if (cooldownMs > 0) {
      workerNextRetryAtMs = Date.now() + cooldownMs;
      pumpActive = false;
      if (exportWorkerLoopRunning) scheduleExportWorkerTick(cooldownMs + 500);
      return;
    }

    let processedAny = false;
    try {
      while (!autoWorkerPausedForTest) {
        const res = await processNextClaimedExportJob();
        workerConsecutiveErrors = 0;
        workerNextRetryAtMs = 0;
        recordFirestoreSuccess('export-worker');
        if (!res.processed) break;
        processedAny = true;
      }
      if (processedAny) {
        workerIdleStreak = 0;
      } else {
        workerIdleStreak = Math.min(workerIdleStreak + 1, 5);
      }
      if (exportWorkerLoopRunning) {
        const nextDelay = processedAny
          ? exportWorkerBaseIntervalMs
          : Math.min(180_000, exportWorkerBaseIntervalMs * Math.pow(2, Math.min(workerIdleStreak, 3)));
        scheduleExportWorkerTick(nextDelay);
      }
    } catch (error) {
      const failure = recordFirestoreFailure('export-worker', error);
      workerConsecutiveErrors = failure.attempt;
      workerNextRetryAtMs = failure.nextAllowedAtMs;
      console.warn('Background export worker poll failed; backing off.', {
        subsystem: 'export-worker',
        isQuota: failure.isQuota,
        attempt: failure.attempt,
        backoffMs: failure.backoffMs,
        error: error instanceof Error ? error.message.slice(0, 300) : String(error),
      });
      if (exportWorkerLoopRunning) {
        scheduleExportWorkerTick(failure.backoffMs);
      }
    } finally {
      pumpActive = false;
    }
  })();
}

/**
 * Starts adaptive durable-queue polling so jobs created on another Cloud Run
 * instance or orphaned after a container crash/restart are automatically recovered
 * without burning Firestore quota when idle or rate-limited.
 */
export function startExportWorkerLoop(intervalMs = Number(process.env.EXPORT_WORKER_POLL_MS ?? 15_000)): void {
  if (exportWorkerLoopRunning) return;
  exportWorkerLoopRunning = true;
  exportWorkerBaseIntervalMs = Math.max(5_000, intervalMs);
  workerIdleStreak = 0;
  // Defer initial poll slightly so server listen/health checks are never slowed by startup I/O.
  scheduleExportWorkerTick(3_000);
}

export function stopExportWorkerLoop(): void {
  exportWorkerLoopRunning = false;
  if (pollTimer) {
    clearTimeout(pollTimer);
    pollTimer = null;
  }
  workerConsecutiveErrors = 0;
  workerNextRetryAtMs = 0;
  workerIdleStreak = 0;
}

async function dispatchJobExecution(jobId: string): Promise<void> {
  try {
    const dispatched = await dispatchExportJobTask(jobId);
    if (dispatched.dispatched) return;
  } catch (err) {
    console.warn('Cloud Tasks dispatch failed; falling back to local durable worker.', {
      jobId,
      error: err instanceof Error ? err.message.slice(0, 300) : String(err),
    });
  }
  triggerLocalWorkerPump();
}

export async function createBackgroundExportJobFromR2Source(
  input: CreateExportJobFromR2SourceInput,
): Promise<ExportJobRecord> {
  if (input.idempotencyKey) {
    const existing = await storeFindExportJobByIdempotency(input.userId, input.idempotencyKey);
    if (existing) return existing;
  }

  const jobId = randomUUID();
  const now = new Date().toISOString();
  const job: ExportJobRecord = {
    jobId,
    userId: input.userId,
    projectId: sanitizeIdSegment(input.projectId, 'project'),
    projectTitle: input.projectTitle.trim().slice(0, 120) || 'Untitled Project',
    studio: input.studio,
    jobType: 'webm-transcode',
    exportId: null,
    idempotencyKey: input.idempotencyKey ?? null,
    status: 'queued',
    stageLabel: 'Queued for MP4 conversion',
    progressPercent: 0,
    processedSec: 0,
    totalDurationSec: input.expectedDurationSec && input.expectedDurationSec > 0 ? input.expectedDurationSec : null,
    speedRatio: null,
    etaSeconds: null,
    elapsedMs: 0,
    bitrateMbps: input.bitrateMbps,
    retryCount: 0,
    maxRetries: 3,
    workerId: null,
    leaseExpiresAt: null,
    cancelRequestedAt: null,
    sourceObjectKey: input.sourceObjectKey,
    errorCode: null,
    errorMessage: null,
    diagnosticsJson: null,
    tempDir: null,
    sourcePath: null,
    motionProjectPath: null,
    outputPath: null,
    thumbPath: null,
    fileSize: null,
    startedAt: now,
    updatedAt: now,
    heartbeatAt: now,
    completedAt: null,
  };

  await emitJobUpdate(job);
  await dispatchJobExecution(jobId);
  return job;
}

export async function createBackgroundExportJobFromFile(input: CreateExportJobFromFileInput): Promise<ExportJobRecord> {
  if (input.idempotencyKey) {
    const existing = await storeFindExportJobByIdempotency(input.userId, input.idempotencyKey);
    if (existing) {
      await rm(input.tempDir, { recursive: true, force: true }).catch(() => undefined);
      return existing;
    }
  }

  const jobId = randomUUID();
  const now = new Date().toISOString();
  let sourceObjectKey: string | null = null;
  let localTempDir: string | null = input.tempDir;
  let localSourcePath: string | null = input.sourcePath;

  // Persist source durably to R2 when configured so ANY Cloud Run instance can process/retry it
  if (isR2Configured()) {
    sourceObjectKey = `users/${sanitizeIdSegment(input.userId, 'user')}/tmp/jobs/${jobId}/source.webm`;
    await uploadR2File(sourceObjectKey, input.sourcePath, 'video/webm');
    await rm(input.tempDir, { recursive: true, force: true }).catch(() => undefined);
    localTempDir = null;
    localSourcePath = null;
  }

  const job: ExportJobRecord = {
    jobId,
    userId: input.userId,
    projectId: sanitizeIdSegment(input.projectId, 'project'),
    projectTitle: input.projectTitle.trim().slice(0, 120) || 'Untitled Project',
    studio: input.studio,
    jobType: 'webm-transcode',
    exportId: null,
    idempotencyKey: input.idempotencyKey ?? null,
    status: 'queued',
    stageLabel: 'Queued for MP4 conversion',
    progressPercent: 0,
    processedSec: 0,
    totalDurationSec: input.expectedDurationSec && input.expectedDurationSec > 0 ? input.expectedDurationSec : null,
    speedRatio: null,
    etaSeconds: null,
    elapsedMs: 0,
    bitrateMbps: input.bitrateMbps,
    retryCount: 0,
    maxRetries: 3,
    workerId: null,
    leaseExpiresAt: null,
    cancelRequestedAt: null,
    sourceObjectKey,
    errorCode: null,
    errorMessage: null,
    diagnosticsJson: null,
    tempDir: localTempDir,
    sourcePath: localSourcePath,
    motionProjectPath: null,
    outputPath: null,
    thumbPath: null,
    fileSize: null,
    startedAt: now,
    updatedAt: now,
    heartbeatAt: now,
    completedAt: null,
  };

  await emitJobUpdate(job);
  await dispatchJobExecution(jobId);
  return job;
}

export async function createBackgroundExportJob(input: CreateExportJobInput): Promise<ExportJobRecord> {
  if (!isWebmPayload(input.webmBuffer)) {
    throw new Error('INVALID_WEBM_PAYLOAD');
  }
  if (input.webmBuffer.length > MAX_WEBM_EXPORT_BYTES) {
    throw new Error('VIDEO_EXPORT_TOO_LARGE');
  }

  const jobsBase = join(resolveLocalExportDataDir(), '_sources');
  await mkdir(jobsBase, { recursive: true });
  const tempDir = await mkdtemp(join(jobsBase, 'job-'));
  const sourcePath = join(tempDir, 'source.webm');
  await writeFile(sourcePath, input.webmBuffer);

  return await createBackgroundExportJobFromFile({
    userId: input.userId,
    projectId: input.projectId,
    projectTitle: input.projectTitle,
    studio: input.studio,
    tempDir,
    sourcePath,
    bitrateMbps: input.bitrateMbps,
    expectedDurationSec: input.expectedDurationSec,
    idempotencyKey: input.idempotencyKey,
  });
}

/**
 * Queues a durable server-side Motion Studio render job.
 * Enforces resource limits & checks for unresolvable local blob assets upfront before queuing.
 */
export async function createMotionRenderExportJob(input: CreateMotionRenderExportJobInput): Promise<ExportJobRecord> {
  const limits = assessMotionProjectLimits(input.project);
  const blobIssues = detectUnresolvableBlobAssets(input.project);
  if (blobIssues.length > 0) {
    throw new MotionExportValidationError(
      'UNSYNCED_MEDIA_ASSETS',
      'Some media files are only stored locally in your browser and have not been uploaded to cloud storage yet.',
      422,
      blobIssues,
    );
  }
  const chromiumAvailable = await isMotionChromiumAvailable();
  if (!chromiumAvailable) {
    const chromiumReasons = detectFeaturesRequiringChromium(input.project);
    if (chromiumReasons.length > 0) {
      throw new MotionExportValidationError(
        'UNSUPPORTED_SERVER_RENDER_FEATURES',
        'This project uses 3D, video, or compositing features that require the Chromium WebGL renderer, which is currently unavailable on this server.',
        422,
        chromiumReasons,
      );
    }
  }

  if (input.idempotencyKey) {
    const existing = await storeFindExportJobByIdempotency(input.userId, input.idempotencyKey);
    if (existing) return existing;
  }

  const jobId = randomUUID();
  const payloadBytes = Buffer.from(JSON.stringify(input.project), 'utf8');
  let sourceObjectKey: string | null = null;
  let localTempDir: string | null = null;
  let motionProjectPath: string | null = null;

  if (isR2Configured()) {
    sourceObjectKey = `users/${sanitizeIdSegment(input.userId, 'user')}/tmp/motion-jobs/${jobId}/project.json`;
    await uploadR2Object(sourceObjectKey, payloadBytes, 'application/json');
  } else {
    const jobsBase = join(resolveLocalExportDataDir(), '_motion');
    await mkdir(jobsBase, { recursive: true });
    localTempDir = await mkdtemp(join(jobsBase, 'motion-'));
    motionProjectPath = join(localTempDir, 'project.json');
    await writeFile(motionProjectPath, payloadBytes);
  }

  const durationSec = Math.max(0.5, limits.durationMs / 1000);
  const now = new Date().toISOString();
  const job: ExportJobRecord = {
    jobId,
    userId: input.userId,
    projectId: sanitizeIdSegment(input.project.id, 'motion-project'),
    projectTitle: input.project.title.trim().slice(0, 120) || 'Untitled Motion Video',
    studio: 'motion',
    jobType: 'motion-render',
    exportId: null,
    idempotencyKey: input.idempotencyKey ?? null,
    status: 'queued',
    stageLabel: `Queued for server render (${limits.width}×${limits.height} @ ${limits.fps}fps)`,
    progressPercent: 0,
    processedSec: 0,
    totalDurationSec: Math.round(durationSec * 100) / 100,
    speedRatio: null,
    etaSeconds: null,
    elapsedMs: 0,
    bitrateMbps: input.bitrateMbps,
    retryCount: 0,
    maxRetries: 3,
    workerId: null,
    leaseExpiresAt: null,
    cancelRequestedAt: null,
    sourceObjectKey,
    errorCode: null,
    errorMessage: null,
    diagnosticsJson: null,
    tempDir: localTempDir,
    sourcePath: null,
    motionProjectPath,
    outputPath: null,
    thumbPath: null,
    fileSize: null,
    startedAt: now,
    updatedAt: now,
    heartbeatAt: now,
    completedAt: null,
  };

  await emitJobUpdate(job);
  await dispatchJobExecution(jobId);
  return job;
}

export async function cancelExportJob(userId: string, jobId: string): Promise<ExportJobRecord | null> {
  const updated = await storeRequestExportJobCancellation(userId, jobId);
  if (!updated) return null;

  cancelledJobIds.add(jobId);
  killActiveChild(jobId);

  if (updated.status === 'cancelled') {
    if (updated.tempDir) {
      await rm(updated.tempDir, { recursive: true, force: true }).catch(() => undefined);
    }
    if (updated.sourceObjectKey && isR2Configured()) {
      await deleteR2Object(updated.sourceObjectKey).catch(() => undefined);
    }
    jobEvents.emit(`job:${jobId}`, sanitizeJobForClient(updated));
  }
  return updated;
}

export async function retryExportJob(userId: string, jobId: string): Promise<ExportJobRecord | null> {
  const job = await storeGetExportJobById(jobId);
  if (!job || job.userId !== userId) return null;
  if (job.status !== 'failed') return job;

  let hasSource = false;
  if (job.sourceObjectKey && isR2Configured()) {
    const head = await inspectR2Object(job.sourceObjectKey).catch(() => null);
    hasSource = Boolean(head?.ok);
  }
  if (!hasSource) {
    const sourceToVerify = job.jobType === 'motion-render' ? job.motionProjectPath : job.sourcePath;
    if (sourceToVerify) {
      hasSource = await stat(sourceToVerify).then(s => s.size > 0).catch(() => false);
    }
  }
  if (!hasSource) throw new Error('RETRY_SOURCE_EXPIRED');

  const now = new Date().toISOString();
  const retried: ExportJobRecord = {
    ...job,
    status: 'queued',
    stageLabel: 'Queued for retry',
    retryCount: job.retryCount + 1,
    workerId: null,
    leaseExpiresAt: null,
    cancelRequestedAt: null,
    errorCode: null,
    errorMessage: null,
    updatedAt: now,
    heartbeatAt: now,
  };
  await emitJobUpdate(retried);
  await dispatchJobExecution(jobId);
  return retried;
}

// Synchronous wrappers retained for existing local unit tests
export function getAuthorizedJob(userId: string, jobId: string) {
  markStaleJobsInterrupted();
  const job = getExportJobById(jobId);
  if (!job || job.userId !== userId) return null;
  return sanitizeJobForClient(job);
}

export function listAuthorizedJobs(userId: string) {
  markStaleJobsInterrupted();
  return listUserExportJobs(userId).map(sanitizeJobForClient);
}

export function listAuthorizedExports(userId: string) {
  return listUserPersistentExports(userId).map(formatExportSummary);
}

// Durable async accessors used by HTTP endpoints (Firestore on Cloud Run / SQLite in Dev)
export async function getAuthorizedJobAsync(userId: string, jobId: string) {
  const job = await storeGetExportJobById(jobId);
  if (!job || job.userId !== userId) return null;
  return sanitizeJobForClient(job);
}

export async function listAuthorizedJobsAsync(userId: string) {
  const jobs = await storeListUserExportJobs(userId);
  return jobs.map(sanitizeJobForClient);
}

export async function listAuthorizedExportsAsync(userId: string) {
  const items = await storeListUserPersistentExports(userId);
  return items.map(formatExportSummary);
}

function formatExportSummary(item: PersistentExportRecord) {
  return {
    exportId: item.exportId,
    projectId: item.projectId,
    projectTitle: item.projectTitle,
    studio: item.studio,
    objectKey: item.objectKey,
    storageBackend: item.storageBackend,
    fileSize: item.fileSize,
    durationSec: item.durationSec,
    width: item.width,
    height: item.height,
    fps: item.fps,
    codec: item.codec,
    audioCodec: item.audioCodec,
    pixelFormat: item.pixelFormat,
    bitrateBps: item.bitrateBps,
    checksumSha256: item.checksumSha256,
    validationStatus: item.validationStatus,
    hasThumbnail: Boolean(item.thumbnailKey || item.localThumbPath),
    createdAt: item.createdAt,
  };
}

export async function resolveAuthorizedExportDownload(
  userId: string,
  exportId: string,
): Promise<{
  record: PersistentExportRecord;
  downloadUrl: string | null;
  thumbnailUrl: string | null;
  localFilePath: string | null;
} | null> {
  const record = await storeGetPersistentExportById(exportId);
  if (!record || record.userId !== userId) return null;

  const safeFilename = `${record.projectTitle.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60) || 'export'}.mp4`;

  if (record.storageBackend === 'r2') {
    const downloadUrl = await createR2PresignedUrl('GET', record.objectKey, 900, {
      downloadFilename: safeFilename,
    });
    const thumbnailUrl = record.thumbnailKey
      ? await createR2PresignedUrl('GET', record.thumbnailKey, 900).catch(() => null)
      : null;
    return { record, downloadUrl, thumbnailUrl, localFilePath: null };
  }

  return {
    record,
    downloadUrl: `/api/exports/${encodeURIComponent(record.exportId)}/file`,
    thumbnailUrl: record.localThumbPath ? `/api/exports/${encodeURIComponent(record.exportId)}/thumbnail` : null,
    localFilePath: record.localFilePath,
  };
}

export async function deleteAuthorizedExport(userId: string, exportId: string): Promise<boolean> {
  const record = await storeGetPersistentExportById(exportId);
  if (!record || record.userId !== userId) return false;

  if (record.storageBackend === 'r2') {
    const res = await deleteR2Object(record.objectKey);
    if (!res.ok && res.status !== 404) throw new Error('R2_EXPORT_DELETE_FAILED');
    if (record.thumbnailKey) {
      await deleteR2Object(record.thumbnailKey).catch(() => undefined);
    }
  } else {
    const vaultDir = resolve(resolveLocalExportDataDir(), sanitizeIdSegment(userId, 'user'), sanitizeIdSegment(exportId, 'export'));
    await rm(vaultDir, { recursive: true, force: true }).catch(() => undefined);
  }

  return storeDeletePersistentExportRecord(userId, exportId);
}
