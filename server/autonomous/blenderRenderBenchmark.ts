import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  LAST_BROADCAST_BLEND_BYTE_LENGTH,
  LAST_BROADCAST_BLEND_OBJECT_KEY,
  LAST_BROADCAST_BLEND_SHA256,
  LAST_BROADCAST_SCENE_REVISION,
  LAST_BROADCAST_SHOTS,
} from '../../src/lib/motion/lastBroadcastProduction';
import { downloadR2ObjectToFile, uploadR2Object } from '../r2';
import { isR2Configured } from '../exportJobs';
import {
  computeFilmThroughputProjection,
  probeWorkerHardwareProfile,
  RENDER_PROFILES,
  resolveRenderProfile,
  type FilmThroughputProjection,
  type RenderProfileId,
  type RenderProfileSpec,
  type WorkerHardwareProfile,
} from './renderProfiles';
import { validatePngFile } from './frameCheckpointStore';

export type BenchmarkSamplingMode = 'representative' | 'temporal-sequence' | 'full-shot';

export interface BenchmarkFrameMetric {
  frame: number;
  wallDurationMs: number;
  cpuDurationMs: number;
  validateDurationMs?: number;
  cpuUtilizationPercent: number;
  rssMb: number | null;
  byteLength: number;
  sha256: string;
  width: number;
  height: number;
  isColdStartFrame?: boolean;
}

export interface BenchmarkImageQualityComparison {
  frame: number;
  psnrDb: number | null;
  psnrYDb?: number | null;
  psnrUDb?: number | null;
  psnrVDb?: number | null;
  ssim: number | null;
  edgeSsim?: number | null;
  identicalBytes: boolean;
  baselineSha256: string;
  candidateSha256: string;
  method: 'ffmpeg-psnr-ssim' | 'byte-hash-only';
}

export interface TemporalFlickerComparison {
  pairCount: number;
  framePairs: Array<{
    fromFrame: number;
    toFrame: number;
    baselineInterFrameSsim: number | null;
    candidateInterFrameSsim: number | null;
    temporalDeltaDrift: number | null;
  }>;
  maxTemporalDrift: number | null;
  avgTemporalDrift: number | null;
  flickerWarning: boolean;
}

export interface QualityScreeningAssessment {
  provisionalThresholds: { minPsnrDb: number; minSsim: number; maxTemporalDrift: number };
  initialScreenPassed: boolean;
  humanReviewRequired: true;
  reasons: string[];
}

export interface BenchmarkProfileResult {
  profileId: RenderProfileId;
  profileHash: string;
  width: number;
  height: number;
  eeveeSamples: number | null;
  compositingEnabled: boolean;
  sceneProfileBefore: Record<string, unknown> | null;
  sceneProfileAfter: Record<string, unknown> | null;
  frames: BenchmarkFrameMetric[];
  coldStartFrameWallMs: number | null;
  warmAvgWallMs: number | null;
  avgWallMs: number;
  minWallMs: number;
  maxWallMs: number;
  p95WallMs: number;
  avgCpuMs: number;
  framesPerMinute: number;
  peakRssMb: number | null;
  avgCpuUtilizationPercent: number;
  estimatedFullShotWallMs: number;
  estimatedFullShotRangeMs: {
    optimisticMs: number;
    expectedMs: number;
    p95WorstCaseMs: number;
  };
  qualityVsBaseline: BenchmarkImageQualityComparison[] | null;
  temporalConsistency: TemporalFlickerComparison | null;
  qualityScreening: QualityScreeningAssessment | null;
  avgPsnrDb: number | null;
  avgSsim: number | null;
  avgEdgeSsim: number | null;
  speedupFactorVsBaseline: number | null;
  filmProjection: FilmThroughputProjection;
}

export interface IsolatedRenderBenchmarkReport {
  schemaVersion: '1.1.0';
  benchmarkId: string;
  createdAt: string;
  shotId: string;
  camera: string;
  samplingMode: BenchmarkSamplingMode;
  shotFrameCount: number;
  sampledFrames: number[];
  sourceRevision: number;
  sourceSha256: string;
  baselineProfileId: RenderProfileId;
  hardware: WorkerHardwareProfile;
  profiles: BenchmarkProfileResult[];
  isolated: true;
  mutatedProductionState: false;
  r2ReportKey: string | null;
}

export function selectRepresentativeFramesForShot(
  shotId: string,
  mode: BenchmarkSamplingMode = 'representative',
): {
  shotId: string;
  camera: string;
  startFrame: number;
  endFrame: number;
  frameCount: number;
  sampledFrames: number[];
} {
  const shot = LAST_BROADCAST_SHOTS.find(item => item.id === shotId);
  if (!shot) {
    throw new Error(`BENCHMARK_SHOT_NOT_FOUND: ${shotId}`);
  }
  const midFrame = Math.floor((shot.startFrame + shot.endFrame) / 2);
  let sampledFrames: number[];
  if (mode === 'full-shot') {
    sampledFrames = [];
    for (let f = shot.startFrame; f <= shot.endFrame; f += 1) sampledFrames.push(f);
  } else if (mode === 'temporal-sequence') {
    // Three 3-frame consecutive bursts (start, middle, end) to evaluate temporal flicker & motion continuity.
    const raw = [
      shot.startFrame,
      Math.min(shot.endFrame, shot.startFrame + 1),
      Math.min(shot.endFrame, shot.startFrame + 2),
      Math.max(shot.startFrame, midFrame - 1),
      midFrame,
      Math.min(shot.endFrame, midFrame + 1),
      Math.max(shot.startFrame, shot.endFrame - 2),
      Math.max(shot.startFrame, shot.endFrame - 1),
      shot.endFrame,
    ];
    sampledFrames = Array.from(new Set(raw)).sort((a, b) => a - b);
  } else {
    // For Shot 01 (1..432): exact opening (1), middle (216), late (432) frames.
    sampledFrames = [shot.startFrame, midFrame, shot.endFrame];
  }
  return {
    shotId: shot.id,
    camera: shot.camera,
    startFrame: shot.startFrame,
    endFrame: shot.endFrame,
    frameCount: shot.endFrame - shot.startFrame + 1,
    sampledFrames,
  };
}

async function runFfmpegSsimBetweenImages(
  firstPngPath: string,
  secondPngPath: string,
  ffmpegBinary = process.env.FFMPEG_BINARY || 'ffmpeg',
  edgeMode = false,
): Promise<number | null> {
  return await new Promise<number | null>(resolvePromise => {
    const filter = edgeMode
      ? '[1:v][0:v]scale2ref=flags=bicubic[cand][base];[cand]edgedetect=low=0.08:high=0.2[ce];[base]edgedetect=low=0.08:high=0.2[be];[ce][be]ssim'
      : '[1:v][0:v]scale2ref=flags=bicubic[cand][base];[cand][base]ssim';
    const child = spawn(
      ffmpegBinary,
      ['-hide_banner', '-i', firstPngPath, '-i', secondPngPath, '-lavfi', filter, '-f', 'null', '-'],
      { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
    );
    let stderr = '';
    child.stderr?.on('data', chunk => {
      stderr += chunk.toString('utf8');
    });
    const timer = setTimeout(() => child.kill('SIGKILL'), 25_000);
    timer.unref?.();
    child.once('error', () => {
      clearTimeout(timer);
      resolvePromise(null);
    });
    child.once('close', code => {
      clearTimeout(timer);
      if (code !== 0) {
        resolvePromise(null);
        return;
      }
      const match = stderr.match(/SSIM[^\n]*All:([0-9.]+)/i);
      const val = match ? Number(Number(match[1]).toFixed(5)) : null;
      resolvePromise(val !== null && Number.isFinite(val) ? val : null);
    });
  });
}

/**
 * Compares two rendered PNG frames objectively using FFmpeg's libavfilter PSNR (Y/U/V + average),
 * SSIM, and high-frequency edge SSIM (structural/edge detail preservation).
 */
export async function compareRenderedFramesQuality(
  baselinePngPath: string,
  candidatePngPath: string,
  frame: number,
  ffmpegBinary = process.env.FFMPEG_BINARY || 'ffmpeg',
): Promise<BenchmarkImageQualityComparison> {
  const [baseBytes, candBytes] = await Promise.all([
    readFile(baselinePngPath),
    readFile(candidatePngPath),
  ]);
  const baselineSha256 = createHash('sha256').update(baseBytes).digest('hex');
  const candidateSha256 = createHash('sha256').update(candBytes).digest('hex');
  if (baselineSha256 === candidateSha256) {
    return {
      frame,
      psnrDb: 100,
      psnrYDb: 100,
      psnrUDb: 100,
      psnrVDb: 100,
      ssim: 1,
      edgeSsim: 1,
      identicalBytes: true,
      baselineSha256,
      candidateSha256,
      method: 'ffmpeg-psnr-ssim',
    };
  }

  const baseMetrics = await new Promise<BenchmarkImageQualityComparison>(resolvePromise => {
    const filter = '[1:v][0:v]scale2ref=flags=bicubic[cand][base];[cand]split[c1][c2];[base]split[b1][b2];[c1][b1]psnr;[c2][b2]ssim';
    const child = spawn(
      ffmpegBinary,
      [
        '-hide_banner',
        '-i', baselinePngPath,
        '-i', candidatePngPath,
        '-lavfi', filter,
        '-f', 'null',
        '-',
      ],
      { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
    );
    let stderr = '';
    child.stderr?.on('data', chunk => {
      stderr += chunk.toString('utf8');
    });
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
    }, 30_000);
    timer.unref?.();
    child.once('error', () => {
      clearTimeout(timer);
      resolvePromise({
        frame,
        psnrDb: null,
        ssim: null,
        identicalBytes: false,
        baselineSha256,
        candidateSha256,
        method: 'byte-hash-only',
      });
    });
    child.once('close', code => {
      clearTimeout(timer);
      if (code !== 0) {
        resolvePromise({
          frame,
          psnrDb: null,
          ssim: null,
          identicalBytes: false,
          baselineSha256,
          candidateSha256,
          method: 'byte-hash-only',
        });
        return;
      }
      const parseChannel = (key: string): number | null => {
        if (new RegExp(`PSNR[^\\n]*${key}:inf`, 'i').test(stderr)) return 100;
        const m = stderr.match(new RegExp(`PSNR[^\\n]*${key}:([0-9.]+)`, 'i'));
        if (!m) return null;
        const parsed = Number(Number(m[1]).toFixed(2));
        return Number.isFinite(parsed) ? parsed : null;
      };
      const psnrDb = parseChannel('average');
      const psnrYDb = parseChannel('y');
      const psnrUDb = parseChannel('u');
      const psnrVDb = parseChannel('v');
      const ssimMatch = stderr.match(/SSIM[^\n]*All:([0-9.]+)/i);
      const ssim = ssimMatch ? Number(Number(ssimMatch[1]).toFixed(5)) : null;
      resolvePromise({
        frame,
        psnrDb,
        psnrYDb,
        psnrUDb,
        psnrVDb,
        ssim: ssim !== null && Number.isFinite(ssim) ? ssim : null,
        identicalBytes: false,
        baselineSha256,
        candidateSha256,
        method: psnrDb !== null || ssim !== null ? 'ffmpeg-psnr-ssim' : 'byte-hash-only',
      });
    });
  });

  if (baseMetrics.method === 'ffmpeg-psnr-ssim') {
    const edgeSsim = await runFfmpegSsimBetweenImages(baselinePngPath, candidatePngPath, ffmpegBinary, true);
    return { ...baseMetrics, edgeSsim };
  }
  return baseMetrics;
}

/**
 * Evaluates temporal consistency across consecutive frame pairs (t -> t+1) by comparing
 * inter-frame structural similarity in the candidate vs baseline. Large drift signals
 * temporal flicker, unstable shadows, or TAA shimmering that single-frame PSNR misses.
 */
export async function evaluateTemporalConsistency(
  baselineFrames: Array<{ frame: number; filePath: string }>,
  candidateFrames: Array<{ frame: number; filePath: string }>,
  ffmpegBinary = process.env.FFMPEG_BINARY || 'ffmpeg',
): Promise<TemporalFlickerComparison> {
  const baseByFrame = new Map(baselineFrames.map(f => [f.frame, f.filePath]));
  const candByFrame = new Map(candidateFrames.map(f => [f.frame, f.filePath]));
  const sortedFrames = [...baseByFrame.keys()].filter(f => candByFrame.has(f)).sort((a, b) => a - b);

  const pairs: TemporalFlickerComparison['framePairs'] = [];
  for (let i = 1; i < sortedFrames.length; i += 1) {
    const prev = sortedFrames[i - 1];
    const curr = sortedFrames[i];
    if (curr !== prev + 1) continue; // Only evaluate strictly consecutive frames.
    const [baseInter, candInter] = await Promise.all([
      runFfmpegSsimBetweenImages(baseByFrame.get(prev)!, baseByFrame.get(curr)!, ffmpegBinary, false),
      runFfmpegSsimBetweenImages(candByFrame.get(prev)!, candByFrame.get(curr)!, ffmpegBinary, false),
    ]);
    const drift = baseInter !== null && candInter !== null
      ? Number(Math.abs(baseInter - candInter).toFixed(5))
      : null;
    pairs.push({
      fromFrame: prev,
      toFrame: curr,
      baselineInterFrameSsim: baseInter,
      candidateInterFrameSsim: candInter,
      temporalDeltaDrift: drift,
    });
  }

  const drifts = pairs.map(p => p.temporalDeltaDrift).filter((v): v is number => v !== null);
  const maxTemporalDrift = drifts.length > 0 ? Math.max(...drifts) : null;
  const avgTemporalDrift = drifts.length > 0
    ? Number((drifts.reduce((s, v) => s + v, 0) / drifts.length).toFixed(5))
    : null;
  return {
    pairCount: pairs.length,
    framePairs: pairs,
    maxTemporalDrift,
    avgTemporalDrift,
    flickerWarning: maxTemporalDrift !== null && maxTemporalDrift > 0.015,
  };
}

export function assessProfileQualityScreening(input: {
  avgPsnrDb: number | null;
  avgSsim: number | null;
  temporal: TemporalFlickerComparison | null;
  minPsnrDb?: number;
  minSsim?: number;
  maxTemporalDrift?: number;
}): QualityScreeningAssessment {
  const minPsnrDb = input.minPsnrDb ?? 35;
  const minSsim = input.minSsim ?? 0.98;
  const maxTemporalDrift = input.maxTemporalDrift ?? 0.015;
  const reasons: string[] = [];

  if (input.avgPsnrDb === null || input.avgPsnrDb < minPsnrDb) {
    reasons.push(`PSNR ${input.avgPsnrDb ?? 'n/a'} dB is below initial screening floor (${minPsnrDb} dB).`);
  }
  if (input.avgSsim === null || input.avgSsim < minSsim) {
    reasons.push(`SSIM ${input.avgSsim ?? 'n/a'} is below initial screening floor (${minSsim}).`);
  }
  if (input.temporal && input.temporal.pairCount > 0 && input.temporal.maxTemporalDrift !== null && input.temporal.maxTemporalDrift > maxTemporalDrift) {
    reasons.push(`Temporal inter-frame SSIM drift ${input.temporal.maxTemporalDrift} exceeds ${maxTemporalDrift}; inspect for shadow/TAA flicker.`);
  }
  if (!input.temporal || input.temporal.pairCount === 0) {
    reasons.push('Consecutive-frame temporal evaluation not yet run; complete-sequence temporal check and human visual review are required before production approval.');
  }

  const initialScreenPassed =
    input.avgPsnrDb !== null &&
    input.avgPsnrDb >= minPsnrDb &&
    input.avgSsim !== null &&
    input.avgSsim >= minSsim &&
    !(input.temporal?.flickerWarning);

  return {
    provisionalThresholds: { minPsnrDb, minSsim, maxTemporalDrift },
    initialScreenPassed,
    humanReviewRequired: true,
    reasons,
  };
}

export interface BenchmarkFrameRenderer {
  (input: {
    blendCopyPath: string;
    camera: string;
    startFrame: number;
    endFrame: number;
    frames: number[];
    profile: RenderProfileSpec;
    outputDir: string;
    hardware: WorkerHardwareProfile;
  }): Promise<{
    frames: Array<BenchmarkFrameMetric & { filePath: string }>;
    sceneProfileBefore: Record<string, unknown> | null;
    sceneProfileAfter: Record<string, unknown> | null;
  }>;
}

async function defaultBlenderBenchmarkFrameRenderer(input: {
  blendCopyPath: string;
  camera: string;
  startFrame: number;
  endFrame: number;
  frames: number[];
  profile: RenderProfileSpec;
  outputDir: string;
  hardware: WorkerHardwareProfile;
}): Promise<{
  frames: Array<BenchmarkFrameMetric & { filePath: string }>;
  sceneProfileBefore: Record<string, unknown> | null;
  sceneProfileAfter: Record<string, unknown> | null;
}> {
  const scriptPath = resolve(process.cwd(), 'scripts', 'render-last-broadcast-shot.py');
  if (!existsSync(scriptPath)) {
    throw new Error(`BLENDER_RENDER_SCRIPT_MISSING: ${scriptPath}`);
  }
  const blenderBinary = process.env.BLENDER_BINARY || 'blender';
  await mkdir(input.outputDir, { recursive: true });

  const args = [
    '-b',
    input.blendCopyPath,
    '--python',
    scriptPath,
    '--',
    '--camera',
    input.camera,
    '--start-frame',
    String(input.startFrame),
    '--end-frame',
    String(input.endFrame),
    '--frames',
    input.frames.join(','),
    '--output-dir',
    input.outputDir,
    '--frame-prefix',
    'bench_',
    '--profile-json',
    JSON.stringify(input.profile),
  ];

  let sceneProfileBefore: Record<string, unknown> | null = null;
  let sceneProfileAfter: Record<string, unknown> | null = null;
  const parsedFrames: Array<BenchmarkFrameMetric & { filePath: string }> = [];
  let outputTail = '';
  let lineBuffer = '';

  const exit = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolvePromise, reject) => {
    const child = spawn(blenderBinary, args, {
      cwd: input.outputDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      env: {
        ...process.env,
        OMP_NUM_THREADS: String(input.hardware.recommendedBlenderThreads),
        LP_NUM_THREADS: String(input.hardware.recommendedLlvmpipeThreads),
        PYTHONUNBUFFERED: '1',
      },
    });
    const handleText = (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      outputTail = (outputTail + text).slice(-12_000);
      lineBuffer += text;
      const lines = lineBuffer.split(/\r?\n/);
      lineBuffer = lines.pop() ?? '';
      for (const line of lines) {
        if (line.startsWith('MOTION_STUDIO_SCENE_PROFILE:')) {
          try {
            const payload = JSON.parse(line.slice('MOTION_STUDIO_SCENE_PROFILE:'.length)) as {
              before?: Record<string, unknown>;
              after?: Record<string, unknown>;
            };
            sceneProfileBefore = payload.before ?? null;
            sceneProfileAfter = payload.after ?? null;
          } catch {
            // Ignore malformed debug line
          }
        } else if (line.startsWith('MOTION_STUDIO_FRAME_DONE:')) {
          try {
            const payload = JSON.parse(line.slice('MOTION_STUDIO_FRAME_DONE:'.length)) as BenchmarkFrameMetric & { fileName: string };
            parsedFrames.push({
              frame: payload.frame,
              wallDurationMs: payload.wallDurationMs,
              cpuDurationMs: payload.cpuDurationMs,
              validateDurationMs: payload.validateDurationMs,
              cpuUtilizationPercent: payload.cpuUtilizationPercent,
              rssMb: payload.rssMb ?? null,
              byteLength: payload.byteLength,
              sha256: payload.sha256,
              width: payload.width,
              height: payload.height,
              isColdStartFrame: payload.isColdStartFrame,
              filePath: join(input.outputDir, payload.fileName),
            });
          } catch {
            // Ignore malformed debug line
          }
        }
      }
    };
    child.stdout?.on('data', handleText);
    child.stderr?.on('data', handleText);
    const timeoutMs = input.profile.timeouts.defaultShotTimeoutMs;
    const timer = setTimeout(() => {
      child.kill('SIGTERM');
      setTimeout(() => {
        if (child.exitCode === null) child.kill('SIGKILL');
      }, input.profile.timeouts.gracefulTerminationMs).unref?.();
    }, timeoutMs);
    timer.unref?.();
    child.once('error', err => {
      clearTimeout(timer);
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'ENOENT') {
        reject(new Error(`BLENDER_BENCHMARK_BINARY_MISSING: "${blenderBinary}" not found on this host`));
        return;
      }
      reject(err);
    });
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      resolvePromise({ code, signal });
    });
  });

  if (exit.code !== 0) {
    throw new Error(`BLENDER_BENCHMARK_FAILED: exit=${exit.code ?? exit.signal}; ${outputTail.slice(-1000)}`);
  }

  for (const frame of parsedFrames) {
    const verified = await validatePngFile(frame.filePath, input.profile.width, input.profile.height);
    if (verified.sha256 !== frame.sha256) {
      throw new Error(`BENCHMARK_FRAME_CHECKSUM_MISMATCH: frame ${frame.frame}`);
    }
  }

  return { frames: parsedFrames, sceneProfileBefore, sceneProfileAfter };
}

function computePercentile(sortedValues: number[], p: number): number {
  if (sortedValues.length === 0) return 0;
  const idx = Math.min(sortedValues.length - 1, Math.max(0, Math.ceil((p / 100) * sortedValues.length) - 1));
  return sortedValues[idx];
}

/**
 * Executes a strictly isolated multi-frame benchmark on a read-only copy of the
 * pinned Revision 10 `.blend` source. Never claims or mutates any production job,
 * task, checkpoint, or final R2 artifact prefix.
 */
export async function runIsolatedBlenderRenderBenchmark(options: {
  shotId?: string;
  profiles?: RenderProfileId[];
  samplingMode?: BenchmarkSamplingMode;
  localBlendPath?: string;
  uploadReportToR2?: boolean;
  renderer?: BenchmarkFrameRenderer;
  compareQuality?: typeof compareRenderedFramesQuality;
  evaluateTemporal?: typeof evaluateTemporalConsistency;
  hardwareOverride?: WorkerHardwareProfile;
} = {}): Promise<IsolatedRenderBenchmarkReport> {
  const samplingMode: BenchmarkSamplingMode = options.samplingMode ?? 'representative';
  const shot = selectRepresentativeFramesForShot(options.shotId ?? LAST_BROADCAST_SHOTS[0].id, samplingMode);
  const profileIds: RenderProfileId[] = Array.from(
    new Set<RenderProfileId>(options.profiles?.length ? options.profiles : ['production', 'balanced', 'accelerated']),
  ).filter(id => id !== 'benchmark');
  if (!profileIds.includes('production')) {
    profileIds.unshift('production');
  }

  const hardware = options.hardwareOverride ?? probeWorkerHardwareProfile();
  const tempRoot = await mkdtemp(join(tmpdir(), 'last-broadcast-isolated-benchmark-'));
  const blendCopyPath = join(tempRoot, 'scene-copy.blend');

  try {
    let sourceSha256: string = LAST_BROADCAST_BLEND_SHA256;
    if (options.renderer) {
      sourceSha256 = LAST_BROADCAST_BLEND_SHA256;
    } else if (options.localBlendPath) {
      await copyFile(resolve(options.localBlendPath), blendCopyPath);
      const bytes = await readFile(blendCopyPath);
      const digest = createHash('sha256').update(bytes).digest('hex');
      if (digest !== LAST_BROADCAST_BLEND_SHA256 || bytes.byteLength !== LAST_BROADCAST_BLEND_BYTE_LENGTH) {
        throw new Error(`BLENDER_SOURCE_CHECKSUM_MISMATCH: expected ${LAST_BROADCAST_BLEND_SHA256} (${LAST_BROADCAST_BLEND_BYTE_LENGTH}B), got ${digest} (${bytes.byteLength}B)`);
      }
      sourceSha256 = digest;
    } else {
      if (!isR2Configured()) throw new Error('BLENDER_BENCHMARK_SOURCE_R2_NOT_CONFIGURED');
      const ok = await downloadR2ObjectToFile(LAST_BROADCAST_BLEND_OBJECT_KEY, blendCopyPath, 64 * 1024 * 1024);
      if (!ok) throw new Error('BLENDER_BENCHMARK_SOURCE_DOWNLOAD_FAILED');
      const bytes = await readFile(blendCopyPath);
      const digest = createHash('sha256').update(bytes).digest('hex');
      if (digest !== LAST_BROADCAST_BLEND_SHA256 || bytes.byteLength !== LAST_BROADCAST_BLEND_BYTE_LENGTH) {
        throw new Error(`BLENDER_SOURCE_CHECKSUM_MISMATCH: expected ${LAST_BROADCAST_BLEND_SHA256}, got ${digest}`);
      }
      sourceSha256 = digest;
    }

    const renderFrames = options.renderer ?? defaultBlenderBenchmarkFrameRenderer;
    const compareQuality = options.compareQuality ?? compareRenderedFramesQuality;
    const evalTemporal = options.evaluateTemporal ?? evaluateTemporalConsistency;
    const renderedByProfile = new Map<RenderProfileId, {
      profile: RenderProfileSpec;
      frames: Array<BenchmarkFrameMetric & { filePath: string }>;
      sceneProfileBefore: Record<string, unknown> | null;
      sceneProfileAfter: Record<string, unknown> | null;
    }>();

    for (const profileId of profileIds) {
      const profile = resolveRenderProfile(profileId);
      const profileDir = join(tempRoot, `profile-${profile.id}`);
      const rendered = await renderFrames({
        blendCopyPath,
        camera: shot.camera,
        startFrame: shot.startFrame,
        endFrame: shot.endFrame,
        frames: [...shot.sampledFrames],
        profile,
        outputDir: profileDir,
        hardware,
      });
      if (rendered.frames.length !== shot.sampledFrames.length) {
        throw new Error(`BENCHMARK_INCOMPLETE_FRAMES: profile=${profile.id} expected ${shot.sampledFrames.length}, got ${rendered.frames.length}`);
      }
      renderedByProfile.set(profile.id, {
        profile,
        frames: rendered.frames,
        sceneProfileBefore: rendered.sceneProfileBefore,
        sceneProfileAfter: rendered.sceneProfileAfter,
      });
    }

    const baseline = renderedByProfile.get('production')!;
    const baselineAvgWallMs = Math.max(
      1,
      Math.round(baseline.frames.reduce((sum, item) => sum + item.wallDurationMs, 0) / baseline.frames.length),
    );

    const profileResults: BenchmarkProfileResult[] = [];
    for (const profileId of profileIds) {
      const entry = renderedByProfile.get(profileId)!;
      const wallValues = entry.frames.map(f => f.wallDurationMs).sort((a, b) => a - b);
      const avgWallMs = Math.max(
        1,
        Math.round(entry.frames.reduce((sum, item) => sum + item.wallDurationMs, 0) / entry.frames.length),
      );
      const minWallMs = wallValues[0] ?? avgWallMs;
      const maxWallMs = wallValues[wallValues.length - 1] ?? avgWallMs;
      const p95WallMs = computePercentile(wallValues, 95) || maxWallMs;
      const coldStartFrame = entry.frames.find(f => f.isColdStartFrame) ?? entry.frames[0] ?? null;
      const warmFrames = entry.frames.filter(f => f !== coldStartFrame);
      const coldStartFrameWallMs = coldStartFrame ? coldStartFrame.wallDurationMs : null;
      const warmAvgWallMs = warmFrames.length > 0
        ? Math.round(warmFrames.reduce((sum, f) => sum + f.wallDurationMs, 0) / warmFrames.length)
        : null;
      const avgCpuMs = Math.max(
        0,
        Math.round(entry.frames.reduce((sum, item) => sum + item.cpuDurationMs, 0) / entry.frames.length),
      );
      const framesPerMinute = Number((60_000 / avgWallMs).toFixed(3));
      const rssValues = entry.frames.map(f => f.rssMb).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
      const peakRssMb = rssValues.length > 0 ? Math.max(...rssValues) : null;
      const avgCpuUtilizationPercent = Number(
        (entry.frames.reduce((sum, item) => sum + item.cpuUtilizationPercent, 0) / entry.frames.length).toFixed(2),
      );

      let qualityVsBaseline: BenchmarkImageQualityComparison[] | null = null;
      let temporalConsistency: TemporalFlickerComparison | null = null;
      let qualityScreening: QualityScreeningAssessment | null = null;
      let avgPsnrDb: number | null = null;
      let avgSsim: number | null = null;
      let avgEdgeSsim: number | null = null;

      if (profileId !== 'production') {
        const comparisons: BenchmarkImageQualityComparison[] = [];
        for (const frameNum of shot.sampledFrames) {
          const baseFrame = baseline.frames.find(f => f.frame === frameNum);
          const candFrame = entry.frames.find(f => f.frame === frameNum);
          if (baseFrame && candFrame) {
            comparisons.push(await compareQuality(baseFrame.filePath, candFrame.filePath, frameNum));
          }
        }
        qualityVsBaseline = comparisons;
        const psnrs = comparisons.map(c => c.psnrDb).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
        const ssims = comparisons.map(c => c.ssim).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
        const edgeSsims = comparisons.map(c => c.edgeSsim).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
        avgPsnrDb = psnrs.length > 0 ? Number((psnrs.reduce((s, v) => s + v, 0) / psnrs.length).toFixed(2)) : null;
        avgSsim = ssims.length > 0 ? Number((ssims.reduce((s, v) => s + v, 0) / ssims.length).toFixed(5)) : null;
        avgEdgeSsim = edgeSsims.length > 0 ? Number((edgeSsims.reduce((s, v) => s + v, 0) / edgeSsims.length).toFixed(5)) : null;

        temporalConsistency = await evalTemporal(
          baseline.frames.map(f => ({ frame: f.frame, filePath: f.filePath })),
          entry.frames.map(f => ({ frame: f.frame, filePath: f.filePath })),
        );
        qualityScreening = assessProfileQualityScreening({
          avgPsnrDb,
          avgSsim,
          temporal: temporalConsistency,
        });
      }

      const estimatedFullShotWallMs = Math.round(avgWallMs * shot.frameCount);
      const filmProjection = computeFilmThroughputProjection({
        measuredAvgFrameWallMs: warmAvgWallMs ?? avgWallMs,
        measuredMinFrameWallMs: minWallMs,
        measuredP95FrameWallMs: p95WallMs,
      });

      profileResults.push({
        profileId: entry.profile.id,
        profileHash: entry.profile.configHash,
        width: entry.profile.width,
        height: entry.profile.height,
        eeveeSamples: (entry.sceneProfileAfter?.eeveeSamples as number | null | undefined) ?? entry.profile.eevee.eeveeSamples,
        compositingEnabled: Boolean(entry.sceneProfileAfter?.compositingEnabled ?? entry.profile.eevee.preserveCompositing),
        sceneProfileBefore: entry.sceneProfileBefore,
        sceneProfileAfter: entry.sceneProfileAfter,
        frames: entry.frames.map(({ filePath: _fp, ...metric }) => metric),
        coldStartFrameWallMs,
        warmAvgWallMs,
        avgWallMs,
        minWallMs,
        maxWallMs,
        p95WallMs,
        avgCpuMs,
        framesPerMinute,
        peakRssMb,
        avgCpuUtilizationPercent,
        estimatedFullShotWallMs,
        estimatedFullShotRangeMs: {
          optimisticMs: Math.round(minWallMs * shot.frameCount),
          expectedMs: estimatedFullShotWallMs,
          p95WorstCaseMs: Math.round(p95WallMs * shot.frameCount),
        },
        qualityVsBaseline,
        temporalConsistency,
        qualityScreening,
        avgPsnrDb,
        avgSsim,
        avgEdgeSsim,
        speedupFactorVsBaseline: profileId === 'production'
          ? 1
          : Number((baselineAvgWallMs / avgWallMs).toFixed(2)),
        filmProjection,
      });
    }

    const benchmarkId = `bench-${Date.now()}-${randomUUID().slice(0, 8)}`;
    let r2ReportKey: string | null = null;
    const report: IsolatedRenderBenchmarkReport = {
      schemaVersion: '1.1.0',
      benchmarkId,
      createdAt: new Date().toISOString(),
      shotId: shot.shotId,
      camera: shot.camera,
      samplingMode,
      shotFrameCount: shot.frameCount,
      sampledFrames: [...shot.sampledFrames],
      sourceRevision: LAST_BROADCAST_SCENE_REVISION,
      sourceSha256,
      baselineProfileId: 'production',
      hardware,
      profiles: profileResults,
      isolated: true,
      mutatedProductionState: false,
      r2ReportKey: null,
    };

    if (options.uploadReportToR2 && isR2Configured()) {
      const key = `benchmarks/the-last-broadcast/revision-${LAST_BROADCAST_SCENE_REVISION}/${shot.shotId}/${benchmarkId}.json`;
      await uploadR2Object(key, Buffer.from(JSON.stringify({ ...report, r2ReportKey: key }, null, 2), 'utf8'), 'application/json');
      r2ReportKey = key;
      report.r2ReportKey = r2ReportKey;
    }

    return report;
  } finally {
    await rm(tempRoot, { recursive: true, force: true }).catch(() => undefined);
  }
}

export function formatBenchmarkComparisonMarkdown(report: IsolatedRenderBenchmarkReport): string {
  const fmtDuration = (ms: number) => {
    const mins = ms / 60_000;
    return mins >= 60 ? `${(mins / 60).toFixed(2)} hr` : `${mins.toFixed(1)} min`;
  };
  const headers = ['Metric', ...report.profiles.map(p => `\`${p.profileId}\``)];
  const rows: string[][] = [
    ['Avg wall / frame', ...report.profiles.map(p => `${(p.avgWallMs / 1000).toFixed(2)}s`)],
    ['Warm avg / frame', ...report.profiles.map(p => p.warmAvgWallMs ? `${(p.warmAvgWallMs / 1000).toFixed(2)}s` : 'n/a')],
    ['Worst (p95) / frame', ...report.profiles.map(p => `${(p.p95WallMs / 1000).toFixed(2)}s`)],
    ['Avg CPU / frame', ...report.profiles.map(p => `${(p.avgCpuMs / 1000).toFixed(2)}s`)],
    ['Frames / minute', ...report.profiles.map(p => p.framesPerMinute.toFixed(3))],
    ['Speedup vs production', ...report.profiles.map(p => p.speedupFactorVsBaseline ? `${p.speedupFactorVsBaseline}x` : '1x')],
    ['Peak RSS memory', ...report.profiles.map(p => p.peakRssMb !== null ? `${p.peakRssMb} MiB` : 'n/a')],
    ['PSNR / SSIM vs prod', ...report.profiles.map(p => p.profileId === report.baselineProfileId ? 'Baseline' : `${p.avgPsnrDb ?? 'n/a'} dB / ${p.avgSsim ?? 'n/a'}`)],
    ['Edge SSIM', ...report.profiles.map(p => p.profileId === report.baselineProfileId ? 'Baseline' : `${p.avgEdgeSsim ?? 'n/a'}`)],
    ['Temporal drift max', ...report.profiles.map(p => p.temporalConsistency?.maxTemporalDrift !== null && p.temporalConsistency?.maxTemporalDrift !== undefined ? String(p.temporalConsistency.maxTemporalDrift) : 'n/a')],
    [`Est. ${report.shotId} (${report.shotFrameCount}f)`, ...report.profiles.map(p => `${fmtDuration(p.estimatedFullShotWallMs)} (${fmtDuration(p.estimatedFullShotRangeMs.optimisticMs)}–${fmtDuration(p.estimatedFullShotRangeMs.p95WorstCaseMs)})`)],
    ['Projected 4,320f (1 worker)', ...report.profiles.map(p => fmtDuration(p.filmProjection.singleWorkerProjectedTotalMs))],
    ['Min workers for <=13h20', ...report.profiles.map(p => `${p.filmProjection.minimumEquivalentWorkersForTarget}x`)],
  ];

  return [
    `# Isolated Render Benchmark — ${report.shotId} (${report.samplingMode}, ${report.sampledFrames.length} frames)`,
    '',
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map(r => `| ${r.join(' | ')} |`),
  ].join('\n');
}

export { RENDER_PROFILES };
