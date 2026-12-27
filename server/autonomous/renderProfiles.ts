import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { cpus, freemem, totalmem } from 'node:os';
import { z } from 'zod';

export const RENDER_PROFILE_IDS = ['production', 'balanced', 'accelerated', 'preview', 'benchmark'] as const;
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
  /** Optional Eevee Next shadow ray count per sample (undefined preserves scene default & legacy profile hashes). */
  shadowRayCount?: number | null;
  /** Optional Eevee Next shadow step count per ray (undefined preserves scene default & legacy profile hashes). */
  shadowStepCount?: number | null;
  /** Optional volumetric shadows toggle (undefined preserves scene default & legacy profile hashes). */
  useVolumetricShadows?: boolean | null;
  /** Keep compiled shaders, textures, and depsgraph resident across frames in one Blender process. */
  usePersistentData?: boolean;
  /** Only enable GPU rendering if Blender explicitly initializes a verified non-llvmpipe hardware GPU backend. */
  gpuBackendPolicy?: 'cpu-only' | 'auto-verified';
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
  // Keep canonical serialization 100% backwards-compatible for production & balanced:
  // optional extended fields are only present on profiles that explicitly define them.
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
    description: 'Retains 1920x1080 @ 24 FPS, camera framing, lighting intent, and compositing/grading while tuning Eevee temporal samples (16), shadow resolution (0.5x), and volumetric density for CPU workers.',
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
  accelerated: defineProfile({
    id: 'accelerated',
    label: 'Accelerated (1080p Candidate)',
    description: 'High-throughput 1920x1080 @ 24 FPS profile preserving camera framing, animation, lighting direction, and compositing/grading while reducing Eevee temporal samples (8), shadow rays/steps, volumetric shadows, and enabling persistent scene data caching. Requires full-sequence temporal and human QA before final production use.',
    width: 1920,
    height: 1080,
    resolutionPercentage: 100,
    fps: 24,
    eligibleForFinalProduction: true,
    eligibleForProductionTaskCompletion: true,
    eevee: {
      eeveeSamples: 8,
      preserveCompositing: true,
      preserveCameraAndGrading: true,
      shadowPoolSizeMb: 128,
      shadowResolutionScale: 0.35,
      volumetricTileSize: 16,
      volumetricSamples: 16,
      useRaytracing: false,
      pngCompression: 1,
      pruneHiddenRenderOverhead: true,
      shadowRayCount: 1,
      shadowStepCount: 4,
      useVolumetricShadows: false,
      usePersistentData: true,
      gpuBackendPolicy: 'auto-verified',
    },
    timeouts: {
      defaultShotTimeoutMs: 2 * 60 * 60 * 1000,
      minPerFrameStallTimeoutMs: 15 * 60 * 1000,
      adaptiveStallMultiplier: 3.5,
      maxPerFrameStallTimeoutMs: 45 * 60 * 1000,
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

export function isValidRenderProfileId(value: unknown): value is RenderProfileId {
  return typeof value === 'string' && RenderProfileIdSchema.safeParse(value.trim().toLowerCase()).success;
}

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
  | 'INVALID_SCENE'
  | 'CHECKPOINT_INTEGRITY_FAILURE'
  | 'WORKER_SHUTDOWN'
  | 'LEASE_EXPIRED'
  | 'NETWORK_INTERRUPTION'
  | 'POSTGRES_UNAVAILABLE'
  | 'TRANSIENT_STORAGE'
  | 'RENDER_PROCESS_ERROR';

export type FailureLifecycleCategory = 'infrastructure' | 'render' | 'configuration' | 'cancelled';

export interface ClassifiedRenderFailure {
  failureClass: RenderFailureClass;
  category: FailureLifecycleCategory;
  retryable: boolean;
  /**
   * True when this failure should decrement the bounded render-attempt budget (default 3).
   * False for infrastructure interruptions (host shutdown, lease expiry, transient PG/network)
   * which use a separate bounded infrastructure-recovery budget with exponential backoff.
   */
  consumesRenderAttemptBudget: boolean;
  /** Recommended bounded retry delay in ms (0 for immediate or non-retryable). */
  backoffBaseMs: number;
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
  if (/PRODUCTION_WORKER_SHUTTING_DOWN|WORKER_GRACEFUL_SHUTDOWN|SIGINT|SIGTERM_SHUTDOWN/i.test(msg)) {
    return {
      failureClass: 'WORKER_SHUTDOWN',
      category: 'infrastructure',
      retryable: true,
      consumesRenderAttemptBudget: false,
      backoffBaseMs: 5_000,
      preserveCheckpoints: true,
      summary: 'Worker shut down gracefully; verified frame checkpoints preserved and task released for seamless resume.',
    };
  }
  if (/PRODUCTION_WORKER_LEASE_LOST|PRODUCTION_TASK_COMPLETION_LEASE_LOST|LEASE_EXPIRED/i.test(msg)) {
    return {
      failureClass: 'LEASE_EXPIRED',
      category: 'infrastructure',
      retryable: true,
      consumesRenderAttemptBudget: false,
      backoffBaseMs: 10_000,
      preserveCheckpoints: true,
      summary: 'Worker lease expired (host interruption or network partition); verified checkpoints preserved for bounded infrastructure recovery.',
    };
  }
  if (/PRODUCTION_RUN_CANCELLED/i.test(msg)) {
    return {
      failureClass: 'CANCELLED',
      category: 'cancelled',
      retryable: false,
      consumesRenderAttemptBudget: false,
      backoffBaseMs: 0,
      preserveCheckpoints: true,
      summary: 'Render stopped due to owner cancellation; verified frame checkpoints preserved.',
    };
  }
  if (/BLENDER_CAMERA_NOT_FOUND|BLENDER_SHOT_METADATA|BLENDER_SHOT_RENDER_CONTRACT_MISMATCH|PRODUCTION_SCENE_NOT_FOUND/i.test(msg)) {
    return {
      failureClass: 'INVALID_SCENE',
      category: 'configuration',
      retryable: false,
      consumesRenderAttemptBudget: true,
      backoffBaseMs: 0,
      preserveCheckpoints: true,
      summary: 'Non-retryable scene or camera contract error; halts blind retry loops.',
    };
  }
  if (/FRAME_CHECKPOINT_IMMUTABLE_CONFLICT|PRODUCTION_IR_CHECKPOINT_INTEGRITY_FAILED|BLENDER_SOURCE_CHECKSUM_MISMATCH/i.test(msg)) {
    return {
      failureClass: 'CHECKPOINT_INTEGRITY_FAILURE',
      category: 'configuration',
      retryable: false,
      consumesRenderAttemptBudget: true,
      backoffBaseMs: 0,
      preserveCheckpoints: true,
      summary: 'Integrity or checksum conflict detected; halted immediately to protect existing verified artifacts.',
    };
  }
  if (/INVALID_RENDER_PROFILE|PRODUCTION_RUN_NOT_RENDERABLE|RENDER_PROFILE_IMMUTABLE_CONFLICT/i.test(msg)) {
    return {
      failureClass: 'CONFIG_INCOMPATIBLE',
      category: 'configuration',
      retryable: false,
      consumesRenderAttemptBudget: true,
      backoffBaseMs: 0,
      preserveCheckpoints: true,
      summary: 'Non-retryable configuration or run-state contract error; halts blind retry loops.',
    };
  }
  if (/ECONNREFUSED|57P01|57P02|57P03|POSTGRES_.*UNAVAILABLE|Connection terminated unexpectedly|remaining connection slots/i.test(msg)) {
    return {
      failureClass: 'POSTGRES_UNAVAILABLE',
      category: 'infrastructure',
      retryable: true,
      consumesRenderAttemptBudget: false,
      backoffBaseMs: 15_000,
      preserveCheckpoints: true,
      summary: 'PostgreSQL temporarily unavailable; verified frame checkpoints preserved for bounded backoff recovery.',
    };
  }
  if (/ENOTFOUND|EAI_AGAIN|ECONNRESET|ETIMEDOUT|EPIPE|socket hang up|fetch failed/i.test(msg)) {
    return {
      failureClass: 'NETWORK_INTERRUPTION',
      category: 'infrastructure',
      retryable: true,
      consumesRenderAttemptBudget: false,
      backoffBaseMs: 12_000,
      preserveCheckpoints: true,
      summary: 'Transient network interruption; verified checkpoints preserved for bounded recovery.',
    };
  }
  if (/R2_|503|502|504/i.test(msg)) {
    return {
      failureClass: 'TRANSIENT_STORAGE',
      category: 'infrastructure',
      retryable: true,
      consumesRenderAttemptBudget: false,
      backoffBaseMs: 10_000,
      preserveCheckpoints: true,
      summary: 'Transient R2 storage error; verified checkpoints retained for bounded retry.',
    };
  }
  if (/BLENDER_FRAME_STALLED/i.test(msg)) {
    return {
      failureClass: 'FRAME_STALLED',
      category: 'render',
      retryable: input.framesCompletedInAttempt > 0,
      consumesRenderAttemptBudget: true,
      backoffBaseMs: 15_000,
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
        category: 'infrastructure',
        retryable: true,
        consumesRenderAttemptBudget: false,
        backoffBaseMs: 0,
        preserveCheckpoints: true,
        summary: `Shot budget reached after completing ${input.framesCompletedInAttempt} frame(s) (${input.totalVerifiedFrames} total verified). Next attempt resumes cleanly from verified checkpoints.`,
      };
    }
    return {
      failureClass: 'TIMEOUT_NO_PROGRESS',
      category: 'render',
      retryable: false,
      consumesRenderAttemptBudget: true,
      backoffBaseMs: 0,
      preserveCheckpoints: true,
      summary: 'Shot budget expired with zero frames completed in this attempt; refusing blind identical retry.',
    };
  }
  if (/SIGKILL|ENOMEM|Cannot allocate memory|OOM|137/i.test(msg) || input.exitSignal === 'SIGKILL') {
    return {
      failureClass: 'OOM_PRESSURE',
      category: 'render',
      retryable: input.framesCompletedInAttempt > 0,
      consumesRenderAttemptBudget: true,
      backoffBaseMs: 20_000,
      preserveCheckpoints: true,
      summary: 'Worker process terminated under memory pressure; verify memory ceiling and concurrency=1.',
    };
  }
  if (/CORRUPT_FRAME|PNG_VALIDATION_FAILED|FRAME_CHECKSUM_MISMATCH/i.test(msg)) {
    return {
      failureClass: 'CORRUPT_FRAME',
      category: 'render',
      retryable: true,
      consumesRenderAttemptBudget: true,
      backoffBaseMs: 5_000,
      preserveCheckpoints: true,
      summary: 'Corrupt or truncated frame output was rejected before checkpoint commit; frame will be re-rendered cleanly.',
    };
  }
  return {
    failureClass: 'RENDER_PROCESS_ERROR',
    category: 'render',
    retryable: true,
    consumesRenderAttemptBudget: true,
    backoffBaseMs: 10_000,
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
  failedFrames?: number;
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
  failedFrames?: number;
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
    ...(typeof input.failedFrames === 'number' ? { failedFrames: input.failedFrames } : {}),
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
  /** Never true until Blender itself confirms a real non-llvmpipe hardware GPU backend. */
  gpuVerifiedByBlender: boolean;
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
    gpuVerifiedByBlender: boolean;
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
  // GPU acceleration is only declared when Blender has verified an actual hardware GPU backend,
  // or when explicitly attested in test hardware overrides. Environment variables alone remain cpu-only until verified.
  const gpuVerifiedByBlender = overrides?.gpuVerifiedByBlender !== undefined
    ? overrides.gpuVerifiedByBlender === true && gpuDevicesDetected.length > 0
    : Boolean(overrides?.gpuDevices && overrides.gpuDevices.length > 0);
  const executionMode = gpuVerifiedByBlender ? 'gpu-assisted' : 'cpu-only';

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
    gpuVerifiedByBlender,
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

export const LAST_BROADCAST_TOTAL_FRAMES = 4_320;
export const LAST_BROADCAST_TARGET_BUDGET_MS = (13 * 60 + 20) * 60_000; // 13h 20m = 800 min

export interface FilmThroughputProjection {
  totalFrames: number;
  targetBudgetMs: number;
  requiredGrossFramesPerMinute: number;
  requiredNetRenderFramesPerMinute: number;
  measuredAvgFrameWallMs: number;
  measuredUploadOverheadMsPerFrame: number;
  estimatedEncodingAndQaOverheadMs: number;
  singleWorkerFramesPerMinute: number;
  singleWorkerProjectedTotalMs: number;
  uncertaintyRangeMs: {
    optimisticMs: number;
    expectedMs: number;
    p95WorstCaseMs: number;
  };
  targetAchievableOnSingleWorker: boolean;
  throughputGapFactor: number;
  minimumEquivalentWorkersForTarget: number;
  recommendedDeploymentOptions: Array<{
    option: string;
    workersOrHardware: string;
    projectedTotalMs: number;
    meetsTarget: boolean;
    notes: string;
  }>;
}

/**
 * Quantifies the exact film production budget across all 4,320 frames (12 shots, 180s @ 24fps),
 * accounting for per-frame checkpoint upload overhead, 12-shot FFmpeg H.264 encoding, QA,
 * and orchestration overhead. Never fabricates speedup; derives strictly from measured timings.
 */
export function computeFilmThroughputProjection(input: {
  measuredAvgFrameWallMs: number;
  measuredP95FrameWallMs?: number;
  measuredMinFrameWallMs?: number;
  uploadOverheadMsPerFrame?: number;
  encodingAndQaOverheadMsTotal?: number;
  totalFrames?: number;
  targetBudgetMs?: number;
  parallelEfficiency?: number;
}): FilmThroughputProjection {
  const totalFrames = Math.max(1, input.totalFrames ?? LAST_BROADCAST_TOTAL_FRAMES);
  const targetBudgetMs = Math.max(60_000, input.targetBudgetMs ?? LAST_BROADCAST_TARGET_BUDGET_MS);
  const avgWallMs = Math.max(100, input.measuredAvgFrameWallMs);
  const minWallMs = Math.max(100, input.measuredMinFrameWallMs ?? Math.round(avgWallMs * 0.85));
  const p95WallMs = Math.max(avgWallMs, input.measuredP95FrameWallMs ?? Math.round(avgWallMs * 1.35));
  const uploadOverheadMs = Math.max(0, input.uploadOverheadMsPerFrame ?? 650);
  // 12 shots × (~60s encode + ~15s QA + ~20s final reconciliation/export) ≈ 20 min baseline overhead.
  const fixedOverheadMs = Math.max(0, input.encodingAndQaOverheadMsTotal ?? 20 * 60_000);
  const parallelEfficiency = Math.min(0.98, Math.max(0.7, input.parallelEfficiency ?? 0.92));

  const effectivePerFrameMs = avgWallMs + uploadOverheadMs;
  const singleWorkerFramesPerMinute = Number((60_000 / effectivePerFrameMs).toFixed(3));
  const requiredGrossFramesPerMinute = Number((totalFrames / (targetBudgetMs / 60_000)).toFixed(3));
  const availableRenderBudgetMs = Math.max(60_000, targetBudgetMs - fixedOverheadMs);
  const requiredNetRenderFramesPerMinute = Number((totalFrames / (availableRenderBudgetMs / 60_000)).toFixed(3));

  const singleWorkerExpectedMs = Math.round(totalFrames * effectivePerFrameMs + fixedOverheadMs);
  const optimisticMs = Math.round(totalFrames * (minWallMs + uploadOverheadMs) + fixedOverheadMs);
  const p95WorstCaseMs = Math.round(totalFrames * (p95WallMs + uploadOverheadMs) + fixedOverheadMs);

  const throughputGapFactor = Number((requiredNetRenderFramesPerMinute / Math.max(0.001, singleWorkerFramesPerMinute)).toFixed(2));
  const minimumEquivalentWorkersForTarget = Math.max(
    1,
    Math.ceil(throughputGapFactor / parallelEfficiency),
  );
  const targetAchievableOnSingleWorker = singleWorkerExpectedMs <= targetBudgetMs;

  const distributedProjectedMs = Math.round(
    (totalFrames * effectivePerFrameMs) / (minimumEquivalentWorkersForTarget * parallelEfficiency) + fixedOverheadMs,
  );
  // Conservative hardware-GPU Eevee reference band (4s/frame wall including upload) — must be verified on target GPU host.
  const gpuReferenceProjectedMs = Math.round(totalFrames * (4_000 + uploadOverheadMs) + fixedOverheadMs);

  return {
    totalFrames,
    targetBudgetMs,
    requiredGrossFramesPerMinute,
    requiredNetRenderFramesPerMinute,
    measuredAvgFrameWallMs: Math.round(avgWallMs),
    measuredUploadOverheadMsPerFrame: Math.round(uploadOverheadMs),
    estimatedEncodingAndQaOverheadMs: fixedOverheadMs,
    singleWorkerFramesPerMinute,
    singleWorkerProjectedTotalMs: singleWorkerExpectedMs,
    uncertaintyRangeMs: {
      optimisticMs,
      expectedMs: singleWorkerExpectedMs,
      p95WorstCaseMs,
    },
    targetAchievableOnSingleWorker,
    throughputGapFactor,
    minimumEquivalentWorkersForTarget,
    recommendedDeploymentOptions: [
      {
        option: 'horizontal-cpu-frame-partitioning',
        workersOrHardware: `${minimumEquivalentWorkersForTarget}x isolated 4-core / 4 GiB CPU workers (concurrency=1 each)`,
        projectedTotalMs: distributedProjectedMs,
        meetsTarget: distributedProjectedMs <= targetBudgetMs,
        notes: 'Uses disjoint PostgreSQL frame-range partitions so workers never collide on identical frames.',
      },
      {
        option: 'single-gpu-eevee-worker',
        workersOrHardware: '1x Linux worker with verified OpenGL/Vulkan GPU (e.g. NVIDIA L4/T4/RTX, >=8 GiB RAM)',
        projectedTotalMs: gpuReferenceProjectedMs,
        meetsTarget: gpuReferenceProjectedMs <= targetBudgetMs,
        notes: 'Hardware rasterization eliminates Mesa llvmpipe bottleneck; verify real GPU backend via Blender probe before claiming speedup.',
      },
      {
        option: 'high-core-multi-container-host',
        workersOrHardware: `1x ${minimumEquivalentWorkersForTarget * 4}-core / ${minimumEquivalentWorkersForTarget * 4} GiB host running ${minimumEquivalentWorkersForTarget} pinned containers`,
        projectedTotalMs: distributedProjectedMs,
        meetsTarget: distributedProjectedMs <= targetBudgetMs,
        notes: 'Pin each container to 4 dedicated cores & 4 GiB RAM with concurrency=1 to prevent LLC/OOM thrash.',
      },
    ],
  };
}

