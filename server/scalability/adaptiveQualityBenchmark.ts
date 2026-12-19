import { cpus, freemem, totalmem } from 'node:os';
import { resolveChromiumGpuLaunchConfig } from '../motionChromiumRenderer';

export type RenderQualityTier = 'draft' | 'balanced' | 'high' | 'master';

export interface AdaptiveQualityDecision {
  requestedTier: RenderQualityTier;
  resolvedTier: RenderQualityTier;
  gpuBackend: 'hardware-gpu' | 'swiftshader-software';
  gpuDetectionReason: string;
  downgraded: boolean;
  fallbackReason: string | null;
  settings: {
    resolutionScale: number;
    targetFps: number;
    shadowMapSize: number;
    antialias: boolean;
    postProcessingEnabled: boolean;
    maxConcurrentSceneWorkers: number;
  };
}

/**
 * Transparently selects render quality settings based on hardware GPU availability,
 * system memory, CPU core count, and active queue load. NEVER silently downgrades:
 * every adjustment records an explicit `fallbackReason`.
 */
export function selectAdaptiveRenderQuality(params: {
  requestedTier: RenderQualityTier;
  queueDepth?: number;
  availableMemoryMb?: number;
  cpuCoreCount?: number;
  env?: NodeJS.ProcessEnv;
}): AdaptiveQualityDecision {
  const gpu = resolveChromiumGpuLaunchConfig(params.env);
  const availMemMb = params.availableMemoryMb ?? Math.round(freemem() / (1024 * 1024));
  const cpuCores = params.cpuCoreCount ?? Math.max(1, cpus().length);
  const queueDepth = Math.max(0, params.queueDepth ?? 0);

  let resolvedTier: RenderQualityTier = params.requestedTier;
  const reasons: string[] = [];

  if (gpu.gpuBackend === 'swiftshader-software' && resolvedTier === 'master') {
    resolvedTier = 'high';
    reasons.push('Software WebGL (SwiftShader) active without hardware GPU; capped master -> high for deterministic latency');
  }
  if (availMemMb < 1024 && (resolvedTier === 'master' || resolvedTier === 'high')) {
    resolvedTier = 'balanced';
    reasons.push(`Low available memory (${availMemMb}MB < 1024MB); stepped down to balanced`);
  }
  if (queueDepth >= 12 && resolvedTier === 'high') {
    resolvedTier = 'balanced';
    reasons.push(`High render queue depth (${queueDepth}); stepped down to balanced to protect SLO`);
  }

  const tierMap: Record<RenderQualityTier, AdaptiveQualityDecision['settings']> = {
    draft: {
      resolutionScale: 0.5,
      targetFps: 24,
      shadowMapSize: 512,
      antialias: false,
      postProcessingEnabled: false,
      maxConcurrentSceneWorkers: Math.max(1, Math.min(4, Math.floor(cpuCores / 2))),
    },
    balanced: {
      resolutionScale: 1.0,
      targetFps: 30,
      shadowMapSize: 1024,
      antialias: true,
      postProcessingEnabled: true,
      maxConcurrentSceneWorkers: Math.max(1, Math.min(3, Math.floor(cpuCores / 2))),
    },
    high: {
      resolutionScale: 1.0,
      targetFps: 30,
      shadowMapSize: 2048,
      antialias: true,
      postProcessingEnabled: true,
      maxConcurrentSceneWorkers: Math.max(1, Math.min(2, Math.floor(cpuCores / 2))),
    },
    master: {
      resolutionScale: 1.0,
      targetFps: 60,
      shadowMapSize: 2048,
      antialias: true,
      postProcessingEnabled: true,
      maxConcurrentSceneWorkers: 1,
    },
  };

  return {
    requestedTier: params.requestedTier,
    resolvedTier,
    gpuBackend: gpu.gpuBackend,
    gpuDetectionReason: gpu.reason,
    downgraded: resolvedTier !== params.requestedTier,
    fallbackReason: reasons.length > 0 ? reasons.join('; ') : null,
    settings: tierMap[resolvedTier],
  };
}

/**
 * Bounded WebGL context-loss recovery tracker ensuring browser/headless renderers
 * attempt deterministic context restoration up to a strict cap before failing cleanly.
 */
export class WebglContextLossRecovery {
  private losses = 0;
  private readonly history: Array<{ atMs: number; recovered: boolean; reason: string }> = [];

  constructor(private readonly maxRecoveries = 3) {}

  handleContextLost(reason: string): { shouldRetry: boolean; attempt: number; fallbackToSoftware: boolean } {
    this.losses += 1;
    const shouldRetry = this.losses <= this.maxRecoveries;
    this.history.push({ atMs: Date.now(), recovered: false, reason });
    return {
      shouldRetry,
      attempt: this.losses,
      fallbackToSoftware: this.losses >= 2,
    };
  }

  markRestored(): void {
    const last = this.history[this.history.length - 1];
    if (last) last.recovered = true;
  }

  getSummary(): { lossCount: number; maxRecoveries: number; history: ReadonlyArray<{ atMs: number; recovered: boolean; reason: string }> } {
    return {
      lossCount: this.losses,
      maxRecoveries: this.maxRecoveries,
      history: this.history,
    };
  }
}

export interface ProductionBenchmarkSnapshot {
  capturedAt: string;
  gpuBackend: 'hardware-gpu' | 'swiftshader-software';
  cpuCores: number;
  totalMemoryMb: number;
  rssMemoryMb: number;
  heapUsedMb: number;
  elapsedMs: number;
  cpuUserMs: number;
  cpuSystemMs: number;
  operationsCompleted: number;
  opsPerSecond: number;
  cacheHitRate?: number;
  avgQueueLatencyMs?: number;
  retryRate?: number;
}

/**
 * Executes a real timed workload and records exact throughput, RSS/heap memory,
 * CPU user/system time, GPU backend, cache hit rate, and queue/retry telemetry.
 */
export async function measureProductionBenchmark(
  workload: () => Promise<{
    operationsCompleted: number;
    cacheHitRate?: number;
    avgQueueLatencyMs?: number;
    retryRate?: number;
  }>,
): Promise<ProductionBenchmarkSnapshot> {
  const gpu = resolveChromiumGpuLaunchConfig();
  const cpuStart = process.cpuUsage();
  const t0 = performance.now();

  const result = await workload();

  const elapsedMs = Math.max(0.1, performance.now() - t0);
  const cpuDelta = process.cpuUsage(cpuStart);
  const mem = process.memoryUsage();

  return {
    capturedAt: new Date().toISOString(),
    gpuBackend: gpu.gpuBackend,
    cpuCores: cpus().length,
    totalMemoryMb: Math.round(totalmem() / (1024 * 1024)),
    rssMemoryMb: Number((mem.rss / (1024 * 1024)).toFixed(2)),
    heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(2)),
    elapsedMs: Number(elapsedMs.toFixed(2)),
    cpuUserMs: Number((cpuDelta.user / 1000).toFixed(2)),
    cpuSystemMs: Number((cpuDelta.system / 1000).toFixed(2)),
    operationsCompleted: result.operationsCompleted,
    opsPerSecond: Number(((result.operationsCompleted / elapsedMs) * 1000).toFixed(2)),
    cacheHitRate: result.cacheHitRate,
    avgQueueLatencyMs: result.avgQueueLatencyMs,
    retryRate: result.retryRate,
  };
}
