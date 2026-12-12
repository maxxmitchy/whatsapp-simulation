import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { MotionProject } from '../src/lib/motion/motionTypes';
import { getProjectDurationMs } from '../src/lib/motion/motionTimeline';
import { createR2PresignedUrl, deleteR2Object, inspectR2Object, uploadR2File, uploadR2Object } from './r2';
import { renderMotionProjectOnServer } from './motionServerRenderer';
import { buildFfmpegMp4Args, isWebmPayload, MAX_WEBM_EXPORT_BYTES, type Mp4BitrateMbps } from './videoExport';
import {
  deletePersistentExportRecord,
  findExportJobByIdempotency,
  getExportJobById,
  getPersistentExportById,
  insertPersistentExport,
  listUserExportJobs,
  listUserPersistentExports,
  markStaleJobsInterrupted,
  upsertExportJob,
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

export interface CreateMotionRenderExportJobInput {
  userId: string;
  project: MotionProject;
  bitrateMbps: Mp4BitrateMbps;
  idempotencyKey?: string | null;
}

const jobEvents = new EventEmitter();
jobEvents.setMaxListeners(100);

const activeChildren = new Map<string, ChildProcess>();
const cancelledJobIds = new Set<string>();
const pendingQueue: string[] = [];
let workerBusy = false;

export function sanitizeIdSegment(raw: string, fallback = 'project'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  return cleaned || fallback;
}

export function buildExportObjectKey(userId: string, projectId: string, exportId: string, file: 'video.mp4' | 'thumb.jpg' = 'video.mp4'): string {
  return `users/${sanitizeIdSegment(userId, 'user')}/simulations/${sanitizeIdSegment(projectId, 'project')}/exports/${sanitizeIdSegment(exportId, 'export')}/${file}`;
}

export function isR2Configured(): boolean {
  return Boolean(
    process.env.R2_BUCKET_NAME &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      (process.env.R2_S3_ENDPOINT || process.env.R2_ACCOUNT_ID),
  );
}

/**
 * Computes SHA-256 of a file using streaming disk reads so large MP4s never spike Node RAM.
 */
async function computeFileSha256(filePath: string): Promise<string> {
  return await new Promise<string>((resolvePromise, reject) => {
    const hash = createHash('sha256');
    const rs = createReadStream(filePath);
    rs.on('error', reject);
    rs.on('data', chunk => hash.update(chunk));
    rs.on('end', () => resolvePromise(hash.digest('hex')));
  });
}

/**
 * Parses a block of `key=value` lines emitted by `ffmpeg -progress pipe:1 -stats_period 0.5`.
 */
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
      if (Number.isFinite(n) && n >= 0) {
        outTimeUs = n;
      }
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

/**
 * Computes real ETA in seconds strictly from measured speed or elapsed progress.
 * Returns null ("Calculating estimated time…") whenever insufficient data exists.
 */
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
 * Thoroughly validates an exported MP4:
 * 1. FFprobe container, H.264 video, AAC audio (if present), resolution, FPS, pixel format, duration, bitrate.
 * 2. Full-file decode verification (`ffmpeg -v error -i <mp4> -f null -`).
 * 3. Representative frame inspection (first, early, middle, late, final) computing luminance & inter-frame motion.
 */
export async function validateExportedMp4(outputPath: string): Promise<Mp4ValidationReport> {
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

function emitJobUpdate(job: ExportJobRecord): void {
  upsertExportJob(job);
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

function enqueueJob(jobId: string): void {
  if (!pendingQueue.includes(jobId)) {
    pendingQueue.push(jobId);
  }
  void pumpQueue();
}

async function pumpQueue(): Promise<void> {
  if (workerBusy) return;
  const nextJobId = pendingQueue.shift();
  if (!nextJobId) return;
  workerBusy = true;
  try {
    await executeExportJob(nextJobId);
  } finally {
    workerBusy = false;
    if (pendingQueue.length > 0) {
      void pumpQueue();
    }
  }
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

async function executeExportJob(jobId: string): Promise<void> {
  const job = getExportJobById(jobId);
  if (!job || job.status === 'cancelled' || cancelledJobIds.has(jobId)) return;

  const startedMs = Date.parse(job.startedAt) || Date.now();
  const touch = (patch: Partial<ExportJobRecord>) => {
    const now = new Date().toISOString();
    Object.assign(job, patch, {
      elapsedMs: Date.now() - startedMs,
      updatedAt: now,
      heartbeatAt: now,
    });
    emitJobUpdate(job);
  };

  const heartbeat = setInterval(() => {
    const now = new Date().toISOString();
    job.elapsedMs = Date.now() - startedMs;
    job.heartbeatAt = now;
    job.updatedAt = now;
    emitJobUpdate(job);
  }, 1500);

  let keepTempForRetry = false;
  try {
    if (!job.outputPath || !job.tempDir) {
      throw new Error('EXPORT_TEMP_MISSING');
    }

    let outputExists = false;
    try {
      const st = await stat(job.outputPath);
      outputExists = st.size > 0;
    } catch {
      outputExists = false;
    }

    if (!outputExists) {
      if (job.jobType === 'motion-render') {
        if (!job.motionProjectPath) throw new Error('EXPORT_TEMP_MISSING');
        const rawJson = await readFile(job.motionProjectPath, 'utf8');
        const motionProject = JSON.parse(rawJson) as MotionProject;
        const totalDurationSec = Math.max(0.5, getProjectDurationMs(motionProject) / 1000);

        touch({
          status: 'rendering',
          stageLabel: `Rendering Motion Studio frames on server (${motionProject.width}×${motionProject.height} @ ${motionProject.fps}fps)`,
          progressPercent: 0,
          totalDurationSec,
          errorCode: null,
          errorMessage: null,
        });

        await renderMotionProjectOnServer({
          project: motionProject,
          userId: job.userId,
          tempDir: job.tempDir,
          outputPath: job.outputPath,
          bitrateMbps: job.bitrateMbps as Mp4BitrateMbps,
          r2Configured: isR2Configured(),
          isCancelled: () => cancelledJobIds.has(jobId),
          onSpawnChild: child => {
            if (child) activeChildren.set(jobId, child);
            else activeChildren.delete(jobId);
          },
          onProgress: p => {
            touch({
              status: p.stage === 'rendering' ? 'rendering' : 'converting',
              stageLabel: p.stage === 'rendering'
                ? `Rendering frame ${p.framesCompleted}/${p.totalFrames} on server (${motionProject.width}×${motionProject.height})`
                : `Encoding H.264/AAC MP4 (${job.bitrateMbps} Mbps)`,
              progressPercent: p.percent,
              processedSec: Math.round(((p.framesCompleted / Math.max(1, p.totalFrames)) * totalDurationSec) * 100) / 100,
              speedRatio: p.fpsMeasured ? Math.round((p.fpsMeasured / Math.max(1, motionProject.fps)) * 100) / 100 : null,
              etaSeconds: p.etaSeconds,
            });
          },
        });
      } else {
        if (!job.sourcePath) throw new Error('EXPORT_TEMP_MISSING');
        let totalDurationSec = job.totalDurationSec;
        if (!totalDurationSec) {
          totalDurationSec = await probeMediaDurationSec(job.sourcePath);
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
          job.sourcePath,
          job.outputPath,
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
    }

    if (cancelledJobIds.has(jobId)) throw new Error('EXPORT_CANCELLED');

    // Step 2: Validate MP4 (FFprobe + full decode + representative frames)
    touch({
      status: 'validating',
      stageLabel: 'Validating MP4 streams & frames',
      progressPercent: 100,
      etaSeconds: null,
    });

    const validation = await validateExportedMp4(job.outputPath);
    const mp4Stat = await stat(job.outputPath);
    // Streaming SHA-256 — never loads full MP4 into Node RAM
    const checksumSha256 = await computeFileSha256(job.outputPath);

    const thumbPath = job.thumbPath ?? join(job.tempDir, 'thumb.jpg');
    const hasThumb = await extractThumbnailJpeg(job.outputPath, thumbPath, validation.durationSec);
    const thumbBytes = hasThumb ? await readFile(thumbPath).catch(() => null) : null;

    if (cancelledJobIds.has(jobId)) throw new Error('EXPORT_CANCELLED');

    // Step 3 & 4: Stream validated MP4 to Cloudflare R2 (or private local vault when R2 env vars are absent)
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
      keepTempForRetry = true;
      await uploadR2File(objectKey, job.outputPath, 'video/mp4');
      const head = await inspectR2Object(objectKey);
      const uploadedLen = Number(head.headers.get('content-length') ?? 0);
      if (!head.ok || uploadedLen !== mp4Stat.size) {
        throw new Error('R2_UPLOAD_VERIFICATION_FAILED');
      }
      if (thumbnailKey && thumbBytes) {
        await uploadR2Object(thumbnailKey, thumbBytes, 'image/jpeg').catch(() => undefined);
      }
      storageBackend = 'r2';
      keepTempForRetry = false;
    } else {
      const vaultDir = resolve(process.cwd(), '.data', 'exports', sanitizeIdSegment(job.userId, 'user'), exportId);
      await mkdir(vaultDir, { recursive: true });
      localFilePath = join(vaultDir, 'video.mp4');
      await copyFile(job.outputPath, localFilePath);
      if (thumbBytes) {
        localThumbPath = join(vaultDir, 'thumb.jpg');
        await writeFile(localThumbPath, thumbBytes);
      }
      storageBackend = 'local';
    }

    // Step 5: Persist export metadata record ONLY after validation + storage confirmation succeed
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
    insertPersistentExport(exportRecord);

    touch({
      status: 'completed',
      exportId,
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
    if (message === 'EXPORT_CANCELLED' || cancelledJobIds.has(jobId)) {
      touch({
        status: 'cancelled',
        stageLabel: 'Export cancelled',
        etaSeconds: null,
        errorCode: 'EXPORT_CANCELLED',
        errorMessage: 'Export was cancelled.',
      });
    } else {
      const code = message.split(':')[0] || 'EXPORT_FAILED';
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
    cancelledJobIds.delete(jobId);
    const finalStatus = job.status as string;
    if (!keepTempForRetry && job.tempDir && (finalStatus === 'completed' || finalStatus === 'cancelled')) {
      await rm(job.tempDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

export async function createBackgroundExportJobFromFile(input: CreateExportJobFromFileInput): Promise<ExportJobRecord> {
  markStaleJobsInterrupted();

  if (input.idempotencyKey) {
    const existing = findExportJobByIdempotency(input.userId, input.idempotencyKey);
    if (existing) {
      await rm(input.tempDir, { recursive: true, force: true }).catch(() => undefined);
      return existing;
    }
  }

  const jobId = randomUUID();
  const outputPath = join(input.tempDir, 'export.mp4');
  const thumbPath = join(input.tempDir, 'thumb.jpg');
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
    errorCode: null,
    errorMessage: null,
    diagnosticsJson: null,
    tempDir: input.tempDir,
    sourcePath: input.sourcePath,
    motionProjectPath: null,
    outputPath,
    thumbPath,
    fileSize: null,
    startedAt: now,
    updatedAt: now,
    heartbeatAt: now,
    completedAt: null,
  };

  emitJobUpdate(job);
  enqueueJob(jobId);
  return job;
}

export async function createBackgroundExportJob(input: CreateExportJobInput): Promise<ExportJobRecord> {
  if (!isWebmPayload(input.webmBuffer)) {
    throw new Error('INVALID_WEBM_PAYLOAD');
  }
  if (input.webmBuffer.length > MAX_WEBM_EXPORT_BYTES) {
    throw new Error('VIDEO_EXPORT_TOO_LARGE');
  }

  const tempDir = await mkdtemp(join(tmpdir(), 'conversation-studio-job-'));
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
 * Queues a true server-side Motion Studio render job (zero browser WebGL/MediaRecorder load on mobile).
 */
export async function createMotionRenderExportJob(input: CreateMotionRenderExportJobInput): Promise<ExportJobRecord> {
  markStaleJobsInterrupted();

  if (input.idempotencyKey) {
    const existing = findExportJobByIdempotency(input.userId, input.idempotencyKey);
    if (existing) return existing;
  }

  const jobId = randomUUID();
  const tempDir = await mkdtemp(join(tmpdir(), 'conversation-studio-motion-'));
  const motionProjectPath = join(tempDir, 'project.json');
  const outputPath = join(tempDir, 'export.mp4');
  const thumbPath = join(tempDir, 'thumb.jpg');
  await writeFile(motionProjectPath, JSON.stringify(input.project), 'utf8');

  const durationSec = Math.max(0.5, getProjectDurationMs(input.project) / 1000);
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
    stageLabel: `Queued for server render (${input.project.width}×${input.project.height} @ ${input.project.fps}fps)`,
    progressPercent: 0,
    processedSec: 0,
    totalDurationSec: Math.round(durationSec * 100) / 100,
    speedRatio: null,
    etaSeconds: null,
    elapsedMs: 0,
    bitrateMbps: input.bitrateMbps,
    retryCount: 0,
    errorCode: null,
    errorMessage: null,
    diagnosticsJson: null,
    tempDir,
    sourcePath: null,
    motionProjectPath,
    outputPath,
    thumbPath,
    fileSize: null,
    startedAt: now,
    updatedAt: now,
    heartbeatAt: now,
    completedAt: null,
  };

  emitJobUpdate(job);
  enqueueJob(jobId);
  return job;
}

export async function cancelExportJob(userId: string, jobId: string): Promise<ExportJobRecord | null> {
  const job = getExportJobById(jobId);
  if (!job || job.userId !== userId) return null;
  if (job.status === 'completed' || job.status === 'cancelled') return job;

  cancelledJobIds.add(jobId);
  const queueIdx = pendingQueue.indexOf(jobId);
  if (queueIdx >= 0) pendingQueue.splice(queueIdx, 1);

  const child = activeChildren.get(jobId);
  if (child) {
    child.kill('SIGTERM');
    setTimeout(() => {
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
    }, 1500);
  }

  const now = new Date().toISOString();
  job.status = 'cancelled';
  job.stageLabel = 'Export cancelled';
  job.etaSeconds = null;
  job.errorCode = 'EXPORT_CANCELLED';
  job.errorMessage = 'Cancelled by user.';
  job.updatedAt = now;
  job.heartbeatAt = now;
  emitJobUpdate(job);

  if (job.tempDir && !child) {
    await rm(job.tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
  return job;
}

export async function retryExportJob(userId: string, jobId: string): Promise<ExportJobRecord | null> {
  const job = getExportJobById(jobId);
  if (!job || job.userId !== userId) return null;
  if (job.status !== 'failed') return job;

  const sourceToVerify = job.jobType === 'motion-render' ? job.motionProjectPath : job.sourcePath;
  if (!sourceToVerify) throw new Error('RETRY_SOURCE_EXPIRED');

  try {
    await stat(sourceToVerify);
  } catch {
    throw new Error('RETRY_SOURCE_EXPIRED');
  }

  const now = new Date().toISOString();
  job.status = 'queued';
  job.stageLabel = 'Queued for retry';
  job.retryCount += 1;
  job.errorCode = null;
  job.errorMessage = null;
  job.updatedAt = now;
  job.heartbeatAt = now;
  emitJobUpdate(job);
  enqueueJob(jobId);
  return job;
}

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
  return listUserPersistentExports(userId).map(item => ({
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
  }));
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
  const record = getPersistentExportById(exportId);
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
  const record = getPersistentExportById(exportId);
  if (!record || record.userId !== userId) return false;

  if (record.storageBackend === 'r2') {
    const res = await deleteR2Object(record.objectKey);
    if (!res.ok && res.status !== 404) throw new Error('R2_EXPORT_DELETE_FAILED');
    if (record.thumbnailKey) {
      await deleteR2Object(record.thumbnailKey).catch(() => undefined);
    }
  } else if (record.localFilePath) {
    const vaultDir = resolve(process.cwd(), '.data', 'exports', sanitizeIdSegment(userId, 'user'), sanitizeIdSegment(exportId, 'export'));
    await rm(vaultDir, { recursive: true, force: true }).catch(() => undefined);
  }

  return deletePersistentExportRecord(userId, exportId);
}
