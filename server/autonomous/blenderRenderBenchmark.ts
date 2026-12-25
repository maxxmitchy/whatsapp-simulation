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
  probeWorkerHardwareProfile,
  RENDER_PROFILES,
  resolveRenderProfile,
  type RenderProfileId,
  type RenderProfileSpec,
  type WorkerHardwareProfile,
} from './renderProfiles';
import { validatePngFile } from './frameCheckpointStore';

export interface BenchmarkFrameMetric {
  frame: number;
  wallDurationMs: number;
  cpuDurationMs: number;
  cpuUtilizationPercent: number;
  rssMb: number | null;
  byteLength: number;
  sha256: string;
  width: number;
  height: number;
}

export interface BenchmarkImageQualityComparison {
  frame: number;
  psnrDb: number | null;
  ssim: number | null;
  identicalBytes: boolean;
  baselineSha256: string;
  candidateSha256: string;
  method: 'ffmpeg-psnr-ssim' | 'byte-hash-only';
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
  avgWallMs: number;
  avgCpuMs: number;
  framesPerMinute: number;
  peakRssMb: number | null;
  avgCpuUtilizationPercent: number;
  estimatedFullShotWallMs: number;
  qualityVsBaseline: BenchmarkImageQualityComparison[] | null;
  avgPsnrDb: number | null;
  avgSsim: number | null;
  speedupFactorVsBaseline: number | null;
}

export interface IsolatedRenderBenchmarkReport {
  schemaVersion: '1.0.0';
  benchmarkId: string;
  createdAt: string;
  shotId: string;
  camera: string;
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

export function selectRepresentativeFramesForShot(shotId: string): {
  shotId: string;
  camera: string;
  startFrame: number;
  endFrame: number;
  frameCount: number;
  sampledFrames: [number, number, number];
} {
  const shot = LAST_BROADCAST_SHOTS.find(item => item.id === shotId);
  if (!shot) {
    throw new Error(`BENCHMARK_SHOT_NOT_FOUND: ${shotId}`);
  }
  const midFrame = Math.floor((shot.startFrame + shot.endFrame) / 2);
  // For Shot 01 (1..432): Math.floor(433/2) === 216 -> exact opening (1), middle (216), late (432) frames!
  return {
    shotId: shot.id,
    camera: shot.camera,
    startFrame: shot.startFrame,
    endFrame: shot.endFrame,
    frameCount: shot.endFrame - shot.startFrame + 1,
    sampledFrames: [shot.startFrame, midFrame, shot.endFrame],
  };
}

/**
 * Compares two rendered PNG frames objectively using FFmpeg's libavfilter PSNR and SSIM
 * (rescaling candidate to baseline dimensions only when comparing preview vs production).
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
      ssim: 1,
      identicalBytes: true,
      baselineSha256,
      candidateSha256,
      method: 'ffmpeg-psnr-ssim',
    };
  }

  return await new Promise<BenchmarkImageQualityComparison>(resolvePromise => {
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
      const psnrInf = /PSNR[^\n]*average:inf/i.test(stderr);
      const psnrMatch = stderr.match(/PSNR[^\n]*average:([0-9.]+)/i);
      const ssimMatch = stderr.match(/SSIM[^\n]*All:([0-9.]+)/i);
      const psnrDb = psnrInf ? 100 : (psnrMatch ? Number(Number(psnrMatch[1]).toFixed(2)) : null);
      const ssim = ssimMatch ? Number(Number(ssimMatch[1]).toFixed(5)) : null;
      resolvePromise({
        frame,
        psnrDb: psnrDb !== null && Number.isFinite(psnrDb) ? psnrDb : null,
        ssim: ssim !== null && Number.isFinite(ssim) ? ssim : null,
        identicalBytes: false,
        baselineSha256,
        candidateSha256,
        method: psnrDb !== null || ssim !== null ? 'ffmpeg-psnr-ssim' : 'byte-hash-only',
      });
    });
  });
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
              cpuUtilizationPercent: payload.cpuUtilizationPercent,
              rssMb: payload.rssMb ?? null,
              byteLength: payload.byteLength,
              sha256: payload.sha256,
              width: payload.width,
              height: payload.height,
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

/**
 * Executes a strictly isolated multi-frame benchmark on a read-only copy of the
 * pinned Revision 10 `.blend` source. Never claims or mutates any production job,
 * task, checkpoint, or final R2 artifact prefix.
 */
export async function runIsolatedBlenderRenderBenchmark(options: {
  shotId?: string;
  profiles?: RenderProfileId[];
  localBlendPath?: string;
  uploadReportToR2?: boolean;
  renderer?: BenchmarkFrameRenderer;
  compareQuality?: typeof compareRenderedFramesQuality;
  hardwareOverride?: WorkerHardwareProfile;
} = {}): Promise<IsolatedRenderBenchmarkReport> {
  const shot = selectRepresentativeFramesForShot(options.shotId ?? LAST_BROADCAST_SHOTS[0].id);
  const profileIds: RenderProfileId[] = Array.from(
    new Set<RenderProfileId>(options.profiles?.length ? options.profiles : ['production', 'balanced']),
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
      // Deterministic test fixture path without requiring a 17MB local blend file.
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
      const avgWallMs = Math.max(
        1,
        Math.round(entry.frames.reduce((sum, item) => sum + item.wallDurationMs, 0) / entry.frames.length),
      );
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
      let avgPsnrDb: number | null = null;
      let avgSsim: number | null = null;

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
        avgPsnrDb = psnrs.length > 0 ? Number((psnrs.reduce((s, v) => s + v, 0) / psnrs.length).toFixed(2)) : null;
        avgSsim = ssims.length > 0 ? Number((ssims.reduce((s, v) => s + v, 0) / ssims.length).toFixed(5)) : null;
      }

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
        avgWallMs,
        avgCpuMs,
        framesPerMinute,
        peakRssMb,
        avgCpuUtilizationPercent,
        estimatedFullShotWallMs: Math.round(avgWallMs * shot.frameCount),
        qualityVsBaseline,
        avgPsnrDb,
        avgSsim,
        speedupFactorVsBaseline: profileId === 'production'
          ? 1
          : Number((baselineAvgWallMs / avgWallMs).toFixed(2)),
      });
    }

    const benchmarkId = `bench-${Date.now()}-${randomUUID().slice(0, 8)}`;
    let r2ReportKey: string | null = null;
    const report: IsolatedRenderBenchmarkReport = {
      schemaVersion: '1.0.0',
      benchmarkId,
      createdAt: new Date().toISOString(),
      shotId: shot.shotId,
      camera: shot.camera,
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
      // Strictly separate non-production benchmark prefix; never touches final production artifacts.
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
  const base = report.profiles.find(p => p.profileId === report.baselineProfileId) ?? report.profiles[0];
  const opt = report.profiles.find(p => p.profileId === 'balanced') ?? report.profiles[1] ?? base;
  const fmtDuration = (ms: number) => {
    const mins = ms / 60_000;
    return mins >= 60 ? `${(mins / 60).toFixed(2)} hr` : `${mins.toFixed(1)} min`;
  };
  return [
    `# Isolated Render Benchmark — ${report.shotId} (Frames ${report.sampledFrames.join(', ')})`,
    '',
    '| Metric | Existing (`production`) | Optimized (`' + opt.profileId + '`) |',
    '|---|---|---|',
    `| Average wall-clock frame time | ${(base.avgWallMs / 1000).toFixed(2)}s | ${(opt.avgWallMs / 1000).toFixed(2)}s |`,
    `| Average CPU frame time | ${(base.avgCpuMs / 1000).toFixed(2)}s | ${(opt.avgCpuMs / 1000).toFixed(2)}s |`,
    `| Frames per minute | ${base.framesPerMinute.toFixed(3)} | ${opt.framesPerMinute.toFixed(3)} |`,
    `| Peak RSS memory | ${base.peakRssMb !== null ? `${base.peakRssMb} MiB` : 'n/a'} | ${opt.peakRssMb !== null ? `${opt.peakRssMb} MiB` : 'n/a'} |`,
    `| CPU utilization | ${base.avgCpuUtilizationPercent}% | ${opt.avgCpuUtilizationPercent}% |`,
    `| Image quality vs baseline | Baseline (100%) | ${opt.avgPsnrDb !== null ? `PSNR ${opt.avgPsnrDb} dB` : 'n/a'} / ${opt.avgSsim !== null ? `SSIM ${opt.avgSsim}` : 'n/a'} |`,
    `| Estimated ${report.shotId} duration (${report.shotFrameCount}f) | ${fmtDuration(base.estimatedFullShotWallMs)} | ${fmtDuration(opt.estimatedFullShotWallMs)} |`,
  ].join('\n');
}

export { RENDER_PROFILES };
