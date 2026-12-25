import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { cpus, freemem, totalmem } from 'node:os';
import { z } from 'zod';

export const RENDER_PROFILE_IDS = ['production', 'balanced', 'preview', 'benchmark'] as const;
export type RenderProfileId = (typeof RENDER_PROFILE_IDS)[number];

export const RenderProfileIdSchema = z.enum(RENDER_PROFILE_IDS);

export interface EeveeOptimizationPolicy {
  /** Maximum temporal anti-aliasing render samples. null preserves exact .blend setting. */
  eeveeSamples: number | null;
  /** Keep scene compositor enabled (color grading, glare, tone curve). */
  preserveCompositing: boolean;
  /** Keep full camera framing, animation timing, lighting intent, and character rigs. */
  preserveCameraAndGrading: true;
  /** Optional shadow pool memory cap in MB (Eevee Next shadow_pool_size) to prevent CPU llvmpipe thrashing. */
  shadowPoolSizeMb: number | null;
  /** Optional shadow resolution scale (1.0 = untouched, 0.5 = half shadow map resolution while preserving soft shadows). */
  shadowResolutionScale: number;
  /** Optional volumetric tile size in px (null = untouched, e.g. 8 or 16 reduces CPU volumetric raymarching cost). */
  volumetricTileSize: number | null;
  /** Optional volumetric samples cap (null = untouched). */
  volumetricSamples: number | null;
  /** Disable raytracing/SSGI only when explicitly configured on non-production profiles; null keeps scene setting. */
  useRaytracing: boolean | null;
  /** Intermediate PNG zlib compression level (0-100 in Blender; 15 is default, 1 is dramatically faster on CPU with lossless RGB). */
  pngCompression: number;
  /** Skip render-hidden objects and viewport-only modifiers cleanly without altering visible output. */
  pruneHiddenRenderOverhead: boolean;
}

export interface RenderProfileTimeoutPolicy {
  /** Default overall shot wall-clock budget in ms (overrideable via env). */
  defaultShotTimeoutMs: number;
  /** Minimum per-frame stall timeout in ms before classifying a frame as stalled (never cuts off a legitimate slow frame). */
  minPerFrameStallTimeoutMs: number;
  /** Safety multiplier applied to observed moving-average wall-clock frame duration when computing adaptive stall threshold. */
  adaptiveStallMultiplier: number;
  /** Maximum per-frame stall timeout cap in ms. */
  maxPerFrameStallTimeoutMs: number;
  /** Graceful SIGTERM wait window in ms before escalating to SIGKILL. */
  gracefulTerminationMs: number;
}

export interface RenderProfileSpec {
  id: RenderProfileId;
  label: string;
  description: string;
  width: number;
  height: number;
  resolutionPercentage: number;
  fps: 24;
  eligibleForFinalProduction: boolean;
  eligibleForProductionTaskCompletion: boolean;
  eevee: EeveeOptimizationPolicy;
  timeouts: RenderProfileTimeoutPolicy;
  /** Deterministic SHA-256 fingerprint of canonical render settings so incompatible frames never mix on resume. */
  configHash: string;
}

interface RawRenderProfileSpec extends Omit<RenderProfileSpec, 'configHash'> {}

function computeProfileConfigHash(spec: RawRenderProfileSpec): string {
  const canonical = {
    schemaVersion: 1,
    id: spec.id,
    width: spec.width,
    height: spec.height,
    resolutionPercentage: spec.resolutionPercentage,
    fps: spec.fps,
    eligibleForFinalProduction: spec.eligibleForFinalProduction,
    eligibleForProductionTaskCompletion: spec.eligibleForProductionTaskCompletion,
    eevee: spec.eevee,
  };
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

function defineProfile(raw: RawRenderProfileSpec): RenderProfileSpec {
  return Object.freeze({
    ...raw,
    eevee: Object.freeze({ ...raw.eevee }),
    timeouts: Object.freeze({ ...raw.timeouts }),
    configHash: computeProfileConfigHash(raw),
  });
}

export const RENDER_PROFILES: Readonly<Record<RenderProfileId, RenderProfileSpec>> = Object.freeze({
  production: defineProfile({
    id: 'production',
    label: 'Production (Default)',
    description: 'Full approved 1920x1080 @ 24 FPS quality with original Eevee temporal sampling, shadows, lighting, and color grading.',
    width: 1920,
    height: 1080,
    resolutionPercentage: 100,
    fps: 24,
    eligibleForFinalProduction: true,
    eligibleForProductionTaskCompletion: true,
    eevee: {
      eeveeSamples: null, // Preserve exact .blend temporal sample setting (e.g. 64)
      preserveCompositing: true,
      preserveCameraAndGrading: true,
      shadowPoolSizeMb: null,
      shadowResolutionScale: 1.0,
      volumetricTileSize: null,
      volumetricSamples: null,
      useRaytracing: null,
      pngCompression: 1, // Lossless RGB PNG with minimal CPU zlib overhead before H.264 encode
      pruneHiddenRenderOverhead: false,
    },
    timeouts: {
      defaultShotTimeoutMs: 4 * 60 * 60 * 1000,
      minPerFrameStallTimeoutMs: 30 * 60 * 1000,
      adaptiveStallMultiplier: 3.5,
      maxPerFrameStallTimeoutMs: 90 * 60 * 1000,
      gracefulTerminationMs: 12_000,
    },
  }),
  balanced: defineProfile({
    id: 'balanced',
    label: 'Balanced CPU (Opt-In)',
    description: 'Retains 1920x1080 @ 24 FPS, camera framing, lighting intent, and compositing/grading while tuning Eevee temporal samples, shadow resolution, and volumetric density for CPU workers.',
    width: 1920,
    height: 1080,
    resolutionPercentage: 100,
    fps: 24,
    eligibleForFinalProduction: true,
    eligibleForProductionTaskCompletion: true,
    eevee: {
      eeveeSamples: 16,
      preserveCompositing: true,
      preserveCameraAndGrading: true,
      shadowPoolSizeMb: 256,
      shadowResolutionScale: 0.5,
      volumetricTileSize: 8,
      volumetricSamples: 32,
      useRaytracing: false,
      pngCompression: 1,
      pruneHiddenRenderOverhead: true,
    },
    timeouts: {
      defaultShotTimeoutMs: 3 * 60 * 60 * 1000,
      minPerFrameStallTimeoutMs: 20 * 60 * 1000,
      adaptiveStallMultiplier: 3.5,
      maxPerFrameStallTimeoutMs: 60 * 60 * 1000,
      gracefulTerminationMs: 12_000,
    },
  }),
  preview: defineProfile({
    id: 'preview',
    label: 'Preview (Validation Only)',
    description: 'Rapid 960x540 @ 24 FPS validation render with low Eevee sampling. Never accepted as a final production artifact or Shot 01 approval.',
    width: 960,
    height: 540,
    resolutionPercentage: 100,
    fps: 24,
    eligibleForFinalProduction: false,
    eligibleForProductionTaskCompletion: true,
    eevee: {
      eeveeSamples: 8,
      preserveCompositing: true,
      preserveCameraAndGrading: true,
      shadowPoolSizeMb: 128,
      shadowResolutionScale: 0.5,
      volumetricTileSize: 16,
      volumetricSamples: 16,
      useRaytracing: false,
      pngCompression: 1,
      pruneHiddenRenderOverhead: true,
    },
    timeouts: {
      defaultShotTimeoutMs: 60 * 60 * 1000,
      minPerFrameStallTimeoutMs: 10 * 60 * 1000,
      adaptiveStallMultiplier: 3.5,
      maxPerFrameStallTimeoutMs: 30 * 60 * 1000,
      gracefulTerminationMs: 8_000,
    },
  }),
  benchmark: defineProfile({
    id: 'benchmark',
    label: 'Benchmark (Isolated Only)',
    description: 'Isolated multi-frame performance and quality measurement profile. Never claims or completes production tasks.',
    width: 1920,
    height: 1080,
    resolutionPercentage: 100,
    fps: 24,
    eligibleForFinalProduction: false,
    eligibleForProductionTaskCompletion: false,
    eevee: {
      eeveeSamples: null,
      preserveCompositing: true,
      preserveCameraAndGrading: true,
      shadowPoolSizeMb: null,
      shadowResolutionScale: 1.0,
      volumetricTileSize: null,
      volumetricSamples: null,
      useRaytracing: null,
      pngCompression: 1,
      pruneHiddenRenderOverhead: false,
    },
    timeouts: {
      defaultShotTimeoutMs: 90 * 60 * 1000,
      minPerFrameStallTimeoutMs: 25 * 60 * 1000,
      adaptiveStallMultiplier: 3.5,
      maxPerFrameStallTimeoutMs: 60 * 60 * 1000,
      gracefulTerminationMs: 10_000,
    },
  }),
});

export const DEFAULT_PRODUCTION_RENDER_PROFILE: RenderProfileId = 'production';

export function resolveRenderProfile(input?: string | null): RenderProfileSpec {
  if (input === undefined || input === null || input === '') {
    return RENDER_PROFILES[DEFAULT_PRODUCTION_RENDER_PROFILE];
  }
  const normalized = input.trim().toLowerCase();
  const parsed = RenderProfileIdSchema.safeParse(normalized);
  if (!parsed.success) {
    throw new Error(`INVALID_RENDER_PROFILE: "${input}" (expected one of: ${RENDER_PROFILE_IDS.join(', ')})`);
  }
  return RENDER_PROFILES[parsed.data];
}

export function listRenderProfiles(): RenderProfileSpec[] {
  return RENDER_PROFILE_IDS.map(id => RENDER_PROFILES[id]);
}

export function assertProfileAllowedForProductionJob(profile: RenderProfileSpec): void {
  if (!profile.eligibleForProductionTaskCompletion || profile.id === 'benchmark') {
    throw new Error(`RENDER_PROFILE_NOT_ALLOWED_FOR_PRODUCTION_JOB: ${profile.id}`);
  }
}

export function resolveEffectiveShotTimeoutMs(profile: RenderProfileSpec, env: NodeJS.ProcessEnv = process.env): number {
  const configured = Number(env.BLENDER_SHOT_TIMEOUT_MS);
  if (Number.isFinite(configured) && configured >= 30_000) {
    return Math.round(configured);
  }
  return profile.timeouts.defaultShotTimeoutMs;
}

export function computeAdaptivePerFrameStallThresholdMs(input: {
  profile: RenderProfileSpec;
  observedFrameWallDurationsMs: number[];
  env?: NodeJS.ProcessEnv;
}): number {
  const env = input.env ?? process.env;
  const explicitOverride = Number(env.BLENDER_PER_FRAME_STALL_TIMEOUT_MS);
  const minThreshold = Number.isFinite(explicitOverride) && explicitOverride >= 5_000
    ? Math.round(explicitOverride)
    : input.profile.timeouts.minPerFrameStallTimeoutMs;

  const validDurations = input.observedFrameWallDurationsMs.filter(d => Number.isFinite(d) && d > 0);
  if (validDurations.length === 0) {
    return minThreshold;
  }

  // Use recent moving average AND worst recent observed frame so a slow complex frame is never falsely classified as stalled.
  const recent = validDurations.slice(-8);
  const avgMs = recent.reduce((sum, d) => sum + d, 0) / recent.length;
  const maxMs = Math.max(...recent);
  const adaptiveFromAvg = Math.round(avgMs * input.profile.timeouts.adaptiveStallMultiplier);
  const adaptiveFromPeak = Math.round(maxMs * 2.25);
  const safetyBufferMs = 60_000;
  const computed = Math.max(minThreshold, adaptiveFromAvg + safetyBufferMs, adaptiveFromPeak + safetyBufferMs);
  return Math.min(input.profile.timeouts.maxPerFrameStallTimeoutMs, computed);
}

export type RenderFailureClass =
  | 'TIMEOUT_PROGRESS_MADE'
  | 'TIMEOUT_NO_PROGRESS'
  | 'FRAME_STALLED'
  | 'OOM_PRESSURE'
  | 'CORRUPT_FRAME'
  | 'CANCELLED'
  | 'CONFIG_INCOMPATIBLE'
  | 'TRANSIENT_STORAGE'
  | 'RENDER_PROCESS_ERROR';

export interface ClassifiedRenderFailure {
  failureClass: RenderFailureClass;
  retryable: boolean;
  preserveCheckpoints: boolean;
  summary: string;
}

export function classifyRenderFailure(input: {
  errorMessage: string;
  framesCompletedInAttempt: number;
  totalVerifiedFrames: number;
  exitSignal?: NodeJS.Signals | null;
}): ClassifiedRenderFailure {
  const msg = input.errorMessage;
  if (/PRODUCTION_RUN_CANCELLED|PRODUCTION_WORKER_LEASE_LOST/i.test(msg)) {
    return {
      failureClass: 'CANCELLED',
      retryable: false,
      preserveCheckpoints: true,
      summary: 'Render stopped due to cancellation or lease loss; verified frame checkpoints preserved.',
    };
  }
  if (/BLENDER_CAMERA_NOT_FOUND|BLENDER_SHOT_METADATA|BLENDER_SHOT_RENDER_CONTRACT_MISMATCH|BLENDER_SOURCE_CHECKSUM_MISMATCH|INVALID_RENDER_PROFILE|PRODUCTION_RUN_NOT_RENDERABLE/i.test(msg)) {
    return {
      failureClass: 'CONFIG_INCOMPATIBLE',
      retryable: false,
      preserveCheckpoints: true,
      summary: 'Non-retryable configuration or source contract error; halts blind retry loops.',
    };
  }
  if (/BLENDER_FRAME_STALLED/i.test(msg)) {
    return {
      failureClass: 'FRAME_STALLED',
      retryable: input.framesCompletedInAttempt > 0,
      preserveCheckpoints: true,
      summary: input.framesCompletedInAttempt > 0
        ? `Frame stall detected after ${input.framesCompletedInAttempt} completed frame(s); resumable from verified checkpoints.`
        : 'Frame stalled with zero completed frames; inspect render profile or scene bottleneck before retrying.',
    };
  }
  if (/BLENDER_RENDER_TIMEOUT/i.test(msg)) {
    if (input.framesCompletedInAttempt > 0) {
      return {
        failureClass: 'TIMEOUT_PROGRESS_MADE',
        retryable: true,
        preserveCheckpoints: true,
        summary: `Shot budget reached after completing ${input.framesCompletedInAttempt} frame(s) (${input.totalVerifiedFrames} total verified). Next attempt resumes from verified checkpoints.`,
      };
    }
    return {
      failureClass: 'TIMEOUT_NO_PROGRESS',
      retryable: false,
      preserveCheckpoints: true,
      summary: 'Shot budget expired with zero frames completed in this attempt; refusing blind identical retry.',
    };
  }
  if (/SIGKILL|ENOMEM|Cannot allocate memory|OOM|137/i.test(msg) || input.exitSignal === 'SIGKILL') {
    return {
      failureClass: 'OOM_PRESSURE',
      retryable: input.framesCompletedInAttempt > 0,
      preserveCheckpoints: true,
      summary: 'Worker process terminated under memory pressure; verify memory ceiling and concurrency=1.',
    };
  }
  if (/CORRUPT_FRAME|PNG_VALIDATION_FAILED|FRAME_CHECKSUM_MISMATCH/i.test(msg)) {
    return {
      failureClass: 'CORRUPT_FRAME',
      retryable: true,
      preserveCheckpoints: true,
      summary: 'Corrupt or truncated frame output was rejected before checkpoint commit; frame will be re-rendered cleanly.',
    };
  }
  if (/R2_|ECONNRESET|ETIMEDOUT|503|502|504/i.test(msg)) {
    return {
      failureClass: 'TRANSIENT_STORAGE',
      retryable: true,
      preserveCheckpoints: true,
      summary: 'Transient storage or network error; verified checkpoints retained for retry.',
    };
  }
  return {
    failureClass: 'RENDER_PROCESS_ERROR',
    retryable: true,
    preserveCheckpoints: true,
    summary: 'Blender render process exited unexpectedly; verified checkpoints retained.',
  };
}

export interface FrameTelemetrySample {
  frame: number;
  startedAtMs: number;
  finishedAtMs: number;
  wallDurationMs: number;
  cpuDurationMs: number;
  cpuUtilizationPercent: number;
  rssMb: number | null;
  engine: string;
  width: number;
  height: number;
  eeveeSamples: number | null;
  compositingEnabled: boolean;
  resumedFromCheckpoint: boolean;
}

export interface SceneRenderTelemetrySnapshot {
  sceneId: string;
  profileId: RenderProfileId;
  profileHash: string;
  expectedFrames: number;
  verifiedFrames: number;
  renderedInCurrentAttempt: number;
  resumedFrames: number;
  progressPercent: number;
  lastFrameNumber: number | null;
  lastFrameWallMs: number | null;
  lastFrameCpuMs: number | null;
  avgFrameWallMs: number | null;
  avgFrameCpuMs: number | null;
  framesPerMinute: number | null;
  estimatedRemainingMs: number | null;
  peakRssMb: number | null;
  lastCpuUtilizationPercent: number | null;
  engine: string | null;
  resolution: string;
  eeveeSamples: number | null;
  compositingEnabled: boolean | null;
  sceneProfile?: Record<string, unknown> | null;
  updatedAt: string;
}

export function buildSceneTelemetrySnapshot(input: {
  sceneId: string;
  profile: RenderProfileSpec;
  expectedFrames: number;
  verifiedFrames: number;
  resumedFrames: number;
  samples: FrameTelemetrySample[];
  sceneProfile?: Record<string, unknown> | null;
  now?: () => number;
}): SceneRenderTelemetrySnapshot {
  const renderedSamples = input.samples.filter(sample => !sample.resumedFromCheckpoint);
  const last = renderedSamples.at(-1) ?? input.samples.at(-1) ?? null;
  const avgWall = renderedSamples.length > 0
    ? Math.round(renderedSamples.reduce((sum, item) => sum + item.wallDurationMs, 0) / renderedSamples.length)
    : null;
  const avgCpu = renderedSamples.length > 0
    ? Math.round(renderedSamples.reduce((sum, item) => sum + item.cpuDurationMs, 0) / renderedSamples.length)
    : null;
  const framesPerMinute = avgWall && avgWall > 0
    ? Number((60_000 / avgWall).toFixed(3))
    : null;
  const remainingFrames = Math.max(0, input.expectedFrames - input.verifiedFrames);
  const estimatedRemainingMs = avgWall !== null
    ? Math.round(remainingFrames * avgWall)
    : null;
  const rssSamples = input.samples.map(s => s.rssMb).filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);
  const peakRssMb = rssSamples.length > 0 ? Math.max(...rssSamples) : null;
  const clampedVerified = Math.max(0, Math.min(input.expectedFrames, input.verifiedFrames));
  // Progress strictly represents actual verified rendered frames (capped at 94% until H.264 encode + QA completes).
  const progressPercent = input.expectedFrames > 0
    ? Math.min(94, Math.floor((clampedVerified / input.expectedFrames) * 94))
    : 0;

  return {
    sceneId: input.sceneId,
    profileId: input.profile.id,
    profileHash: input.profile.configHash,
    expectedFrames: input.expectedFrames,
    verifiedFrames: clampedVerified,
    renderedInCurrentAttempt: renderedSamples.length,
    resumedFrames: input.resumedFrames,
    progressPercent,
    lastFrameNumber: last?.frame ?? null,
    lastFrameWallMs: last?.wallDurationMs ?? null,
    lastFrameCpuMs: last?.cpuDurationMs ?? null,
    avgFrameWallMs: avgWall,
    avgFrameCpuMs: avgCpu,
    framesPerMinute,
    estimatedRemainingMs,
    peakRssMb,
    lastCpuUtilizationPercent: last?.cpuUtilizationPercent ?? null,
    engine: last?.engine ?? null,
    resolution: `${input.profile.width}x${input.profile.height}`,
    eeveeSamples: last?.eeveeSamples ?? input.profile.eevee.eeveeSamples,
    compositingEnabled: last?.compositingEnabled ?? input.profile.eevee.preserveCompositing,
    ...(input.sceneProfile ? { sceneProfile: input.sceneProfile } : {}),
    updatedAt: new Date((input.now ?? Date.now)()).toISOString(),
  };
}

export interface WorkerHardwareProfile {
  cpuCores: number;
  cgroupCpuQuotaCores: number | null;
  effectiveCpuCores: number;
  totalMemoryMb: number;
  cgroupMemoryLimitMb: number | null;
  effectiveMemoryMb: number;
  freeMemoryMb: number;
  gpuDevicesDetected: string[];
  executionMode: 'cpu-only' | 'gpu-assisted';
  recommendedBlenderThreads: number;
  recommendedLlvmpipeThreads: number;
  maxSafeConcurrency: number;
}

function readCgroupCpuCores(): number | null {
  try {
    // cgroup v2: /sys/fs/cgroup/cpu.max -> "<quota> <period>"
    const raw = readFileSync('/sys/fs/cgroup/cpu.max', 'utf8').trim();
    const [quotaStr, periodStr] = raw.split(/\s+/);
    if (quotaStr && quotaStr !== 'max' && periodStr) {
      const quota = Number(quotaStr);
      const period = Number(periodStr);
      if (Number.isFinite(quota) && Number.isFinite(period) && quota > 0 && period > 0) {
        return Math.max(1, Math.round((quota / period) * 100) / 100);
      }
    }
  } catch {
    // Fall through to cgroup v1 or host CPU count.
  }
  try {
    const quota = Number(readFileSync('/sys/fs/cgroup/cpu/cpu.cfs_quota_us', 'utf8').trim());
    const period = Number(readFileSync('/sys/fs/cgroup/cpu/cpu.cfs_period_us', 'utf8').trim());
    if (Number.isFinite(quota) && Number.isFinite(period) && quota > 0 && period > 0) {
      return Math.max(1, Math.round((quota / period) * 100) / 100);
    }
  } catch {
    // Not in a cgroup-throttled Linux container.
  }
  return null;
}

function readCgroupMemoryLimitMb(): number | null {
  const candidates = [
    '/sys/fs/cgroup/memory.max',
    '/sys/fs/cgroup/memory/memory.limit_in_bytes',
  ];
  const hostBytes = totalmem();
  for (const path of candidates) {
    try {
      const raw = readFileSync(path, 'utf8').trim();
      if (!raw || raw === 'max') continue;
      const bytes = Number(raw);
      if (Number.isFinite(bytes) && bytes > 64 * 1024 * 1024 && bytes < hostBytes * 1.1) {
        return Math.round(bytes / (1024 * 1024));
      }
    } catch {
      // Ignore unavailable cgroup file.
    }
  }
  return null;
}

function detectGpuDevices(env: NodeJS.ProcessEnv): string[] {
  const devices: string[] = [];
  if (env.NVIDIA_VISIBLE_DEVICES && env.NVIDIA_VISIBLE_DEVICES !== 'none' && env.NVIDIA_VISIBLE_DEVICES !== 'void') {
    devices.push(`nvidia:${env.NVIDIA_VISIBLE_DEVICES}`);
  }
  if (env.CUDA_VISIBLE_DEVICES && env.CUDA_VISIBLE_DEVICES !== '-1') {
    devices.push(`cuda:${env.CUDA_VISIBLE_DEVICES}`);
  }
  if (env.ROCR_VISIBLE_DEVICES) {
    devices.push(`hip:${env.ROCR_VISIBLE_DEVICES}`);
  }
  return devices;
}

export function probeWorkerHardwareProfile(
  overrides?: Partial<{
    hostCpuCores: number;
    cgroupCpuQuotaCores: number | null;
    hostTotalMemoryMb: number;
    cgroupMemoryLimitMb: number | null;
    freeMemoryMb: number;
    gpuDevices: string[];
  }>,
  env: NodeJS.ProcessEnv = process.env,
): WorkerHardwareProfile {
  const hostCpuCores = Math.max(1, overrides?.hostCpuCores ?? cpus().length);
  const cgroupCpuQuotaCores = overrides?.cgroupCpuQuotaCores !== undefined
    ? overrides.cgroupCpuQuotaCores
    : readCgroupCpuCores();
  const effectiveCpuCores = Math.max(1, Math.floor(cgroupCpuQuotaCores ? Math.min(hostCpuCores, cgroupCpuQuotaCores) : hostCpuCores));

  const hostTotalMemoryMb = Math.max(256, overrides?.hostTotalMemoryMb ?? Math.round(totalmem() / (1024 * 1024)));
  const cgroupMemoryLimitMb = overrides?.cgroupMemoryLimitMb !== undefined
    ? overrides.cgroupMemoryLimitMb
    : readCgroupMemoryLimitMb();
  const effectiveMemoryMb = cgroupMemoryLimitMb ? Math.min(hostTotalMemoryMb, cgroupMemoryLimitMb) : hostTotalMemoryMb;
  const freeMemoryMb = Math.min(
    effectiveMemoryMb,
    Math.max(0, overrides?.freeMemoryMb ?? Math.round(freemem() / (1024 * 1024))),
  );

  const gpuDevicesDetected = overrides?.gpuDevices ?? detectGpuDevices(env);
  const executionMode = gpuDevicesDetected.length > 0 ? 'gpu-assisted' : 'cpu-only';

  // Each Blender + Mesa llvmpipe process needs ~1.8-2.4 GiB headroom for a 726-object 1080p Eevee scene.
  // On 3.8 GiB / 4-core CPU containers, concurrency MUST remain 1 to avoid OOM kills and LLC/thread thrash.
  const memoryBoundConcurrency = Math.max(1, Math.floor((effectiveMemoryMb - 1_024) / 2_800));
  const cpuBoundConcurrency = executionMode === 'gpu-assisted'
    ? Math.max(1, gpuDevicesDetected.length)
    : Math.max(1, Math.floor(effectiveCpuCores / 4));
  const maxSafeConcurrency = Math.max(1, Math.min(4, memoryBoundConcurrency, cpuBoundConcurrency));

  const explicitThreads = Number(env.BLENDER_THREADS);
  const recommendedBlenderThreads = Number.isFinite(explicitThreads) && explicitThreads >= 1
    ? Math.min(effectiveCpuCores, Math.round(explicitThreads))
    : Math.max(1, Math.floor(effectiveCpuCores / maxSafeConcurrency));

  const explicitLpThreads = Number(env.LP_NUM_THREADS);
  const recommendedLlvmpipeThreads = Number.isFinite(explicitLpThreads) && explicitLpThreads >= 1
    ? Math.min(effectiveCpuCores, Math.round(explicitLpThreads))
    : recommendedBlenderThreads;

  return {
    cpuCores: hostCpuCores,
    cgroupCpuQuotaCores,
    effectiveCpuCores,
    totalMemoryMb: hostTotalMemoryMb,
    cgroupMemoryLimitMb,
    effectiveMemoryMb,
    freeMemoryMb,
    gpuDevicesDetected,
    executionMode,
    recommendedBlenderThreads,
    recommendedLlvmpipeThreads,
    maxSafeConcurrency,
  };
}

export function resolveSafeWorkerConcurrency(
  requestedConcurrency: number,
  hardware: WorkerHardwareProfile,
): { concurrency: number; clamped: boolean; reason?: string } {
  const normalized = Number.isFinite(requestedConcurrency) && requestedConcurrency >= 1
    ? Math.floor(requestedConcurrency)
    : 1;
  if (normalized > hardware.maxSafeConcurrency) {
    return {
      concurrency: hardware.maxSafeConcurrency,
      clamped: true,
      reason: `Clamped requested concurrency ${normalized} to ${hardware.maxSafeConcurrency} for ${hardware.executionMode} worker (${hardware.effectiveCpuCores} CPU cores, ${hardware.effectiveMemoryMb} MiB RAM).`,
    };
  }
  return { concurrency: normalized, clamped: false };
}
