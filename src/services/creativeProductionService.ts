import { apiUrl } from './apiUrl';

function authHeaders(token: string): Record<string, string> {
  const endpoint = apiUrl('/api/creative/providers');
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Firebase-Id-Token': token };
  if (!endpoint.startsWith('/') && !/^https?:\/\/[^/]*\.run\.app(\/|$)/i.test(endpoint)) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

import type {
  LastBroadcastBlenderInspectionManifest,
  LastBroadcastSourceStatus,
} from '../lib/motion/lastBroadcastProduction';

export type CreativeProductionApiError = Error & {
  code?: string;
  status?: number;
  subsystem?: string;
  retryAfterSec?: number;
  missing?: string[];
};

async function parse<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({})) as {
    error?: string;
    message?: string;
    subsystem?: string;
    retryAfterSec?: number;
    missing?: string[];
  };
  if (!response.ok) {
    const error = new Error(payload.message ?? payload.error ?? `Creative production request failed (${response.status}).`) as CreativeProductionApiError;
    error.code = payload.error;
    error.status = response.status;
    error.subsystem = payload.subsystem;
    error.retryAfterSec = payload.retryAfterSec;
    error.missing = payload.missing;
    throw error;
  }
  return payload as T;
}

export interface CreativeProviderStatus {
  primaryProvider: 'gemini';
  tts: Array<{ provider: string; displayName: string; configured: boolean; models: string[]; defaultModel: string }>;
  generative: Array<{ provider: string; displayName: string; configured: boolean; supportedModalities: string[]; models: string[]; defaultModel: string }>;
}

export async function getCreativeProviderStatus(token: string): Promise<CreativeProviderStatus> {
  return parse(await fetch(apiUrl('/api/creative/providers'), { headers: authHeaders(token) }));
}

export async function synthesizeCreativeSpeech(
  request: { text: string; provider?: 'gemini' | 'openai' | 'google-cloud' | 'elevenlabs'; model?: string; voice?: string; languageCode?: string; speakingRate?: number; stylePrompt?: string },
  token: string,
): Promise<{ provider: string; model: string; voice: string; languageCode: string; durationMs: number; normalizedMimeType: 'audio/wav'; media: { id: string; mimeType: string; byteLength: number; sha256: string }; downloadUrl: string; wordTimings: Array<{ word: string; startMs: number; endMs: number }>; visemeCues: Array<{ timeMs: number; durationMs: number; viseme: string; intensity: number }> }> {
  return parse(await fetch(apiUrl('/api/creative/tts/synthesize'), { method: 'POST', headers: authHeaders(token), body: JSON.stringify(request) }));
}

export async function generateCreativeMedia(
  request: { modality: 'image' | 'video' | 'image-to-video'; prompt: string; negativePrompt?: string; aspectRatio?: '16:9' | '9:16' | '1:1' | '4:5' | '4:3' | '3:4'; resolution?: '720p' | '1080p'; durationSec?: number; qualityTier?: 'draft' | 'balanced' | 'high' | 'master'; motionInstruction?: string; referenceImages?: Array<{ role: 'character' | 'style' | 'start-frame' | 'end-frame'; mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; base64Data: string }>; preferredProvider?: 'gemini-image' | 'gemini-video' | 'openai-image' | 'runway-video'; modelOverride?: string },
  token: string,
): Promise<{ provider: string; model: string; modality: string; mimeType: string; sha256: string; byteLength: number; latencyMs: number; attemptedProviders: string[]; media: { id: string; mimeType: string; byteLength: number; sha256: string }; downloadUrl: string }> {
  return parse(await fetch(apiUrl('/api/creative/media/generate'), { method: 'POST', headers: authHeaders(token), body: JSON.stringify(request) }));
}

export interface DistributedProductionJob {
  jobId: string;
  userId: string;
  projectId: string;
  idempotencyKey: string;
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  sceneIds: string[];
  taskIds: string[];
  createdAtMs: number;
  updatedAtMs: number;
  version: number;
}

export type RenderProfileId = 'production' | 'balanced' | 'accelerated' | 'preview' | 'benchmark';

export type BenchmarkSamplingMode = 'representative' | 'temporal-sequence' | 'full-shot';

export interface RenderProfileDescriptor {
  id: RenderProfileId;
  label: string;
  description: string;
  width: number;
  height: number;
  resolutionPercentage: number;
  fps: 24;
  eligibleForFinalProduction: boolean;
  eligibleForProductionTaskCompletion: boolean;
  eevee: {
    eeveeSamples: number | null;
    preserveCompositing: boolean;
    preserveCameraAndGrading: true;
    shadowPoolSizeMb: number | null;
    shadowResolutionScale: number;
    shadowRayCount?: number | null;
    shadowStepCount?: number | null;
    volumetricTileSize: number | null;
    volumetricSamples: number | null;
    useVolumetricShadows?: boolean | null;
    usePersistentData?: boolean;
    useRaytracing: boolean | null;
    pngCompression: number;
    pruneHiddenRenderOverhead: boolean;
  };
  gpuBackendPolicy?: 'cpu-only' | 'auto-verified';
  configHash: string;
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
  updatedAt: string;
}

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
}

export interface TemporalFlickerComparison {
  pairCount: number;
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

export interface BenchmarkProfileSummary {
  profileId: RenderProfileId;
  profileHash: string;
  width: number;
  height: number;
  eeveeSamples: number | null;
  compositingEnabled: boolean;
  avgWallMs: number;
  avgCpuMs: number;
  p95WallMs?: number;
  framesPerMinute: number;
  peakRssMb: number | null;
  avgCpuUtilizationPercent: number;
  estimatedFullShotWallMs: number;
  avgPsnrDb: number | null;
  avgSsim: number | null;
  avgEdgeSsim?: number | null;
  temporalConsistency?: TemporalFlickerComparison | null;
  qualityScreening?: QualityScreeningAssessment | null;
  speedupFactorVsBaseline: number | null;
  filmProjection?: FilmThroughputProjection;
}

export interface IsolatedRenderBenchmarkReport {
  schemaVersion: '1.0.0' | '1.1.0';
  benchmarkId: string;
  createdAt: string;
  shotId: string;
  camera: string;
  samplingMode?: BenchmarkSamplingMode;
  shotFrameCount: number;
  sampledFrames: number[];
  sourceRevision: number;
  sourceSha256: string;
  baselineProfileId: RenderProfileId;
  hardware: {
    effectiveCpuCores: number;
    effectiveMemoryMb: number;
    executionMode: 'cpu-only' | 'gpu-assisted';
    gpuVerifiedByBlender?: boolean;
    recommendedBlenderThreads: number;
    recommendedLlvmpipeThreads: number;
    maxSafeConcurrency: number;
  };
  profiles: BenchmarkProfileSummary[];
  isolated: true;
  mutatedProductionState: false;
  r2ReportKey: string | null;
}

export async function submitCreativeProductionJob(
  payload: { ir: unknown; idempotencyKey: string; maxAttemptsPerScene?: number; renderProfile?: RenderProfileId },
  token: string,
): Promise<{ job: DistributedProductionJob; tasks: unknown[]; deduplicated: boolean }> {
  return parse(await fetch(apiUrl('/api/creative/production/jobs'), {
    method: 'POST', headers: authHeaders(token), body: JSON.stringify(payload),
  }));
}

export interface CreativeProductionAttempt {
  attempt: number;
  workerId: string;
  status: 'running' | 'completed' | 'failed' | 'lease-expired' | 'interrupted' | 'cancelled';
  startedAtMs: number;
  finishedAtMs?: number;
  progressPercent: number;
  errorMessage?: string;
}

export interface CreativeProductionTask {
  taskId: string;
  sceneId: string;
  sceneIndex: number;
  status: 'queued' | 'leased' | 'completed' | 'failed' | 'cancelled';
  attempt: number;
  maxAttempts: number;
  renderFailureCount?: number;
  infraInterruptionCount?: number;
  maxInfraInterruptions?: number;
  nextEligibleAtMs?: number | null;
  lastFailureClass?: string | null;
  progressPercent: number;
  errorMessage?: string;
  attemptHistory?: CreativeProductionAttempt[];
}

export interface CreativeProductionJobStatus {
  job: DistributedProductionJob & { errorMessage?: string };
  progress: { status: string; totalScenes: number; completedScenes: number; failedScenes: number; cancelledScenes: number; overallProgressPercent: number; orderedOutputUris: string[] };
  tasks: CreativeProductionTask[];
  run: {
    stage: string;
    errorMessage?: string;
    renderProfile?: RenderProfileId;
    renderProfileHash?: string;
    frameTelemetry?: Record<string, SceneRenderTelemetrySnapshot>;
    lastFailureClass?: string;
    historyCount: number;
    recentHistory: Array<{ seq: number; timestamp: string; actor: string; event: string; stage: string; notes?: string }>;
    exportJobId?: string;
    finalDownloadUrl?: string | null;
    finalArtifact?: { exportId: string; sha256: string; durationSec: number; width: number; height: number };
    approved?: boolean;
    sceneQaReports?: Record<string, { passed: boolean; score: number; reviewedAt: string; issues: Array<{ id: string; severity: 'error' | 'warning'; code: string; message: string; recommendedAction: string }> }>;
  };
  exportJob: { jobId: string; status: string; exportId: string | null; errorCode?: string | null; errorMessage?: string | null } | null;
}

export async function listCreativeProductionJobs(token: string, limit = 10): Promise<{ jobs: CreativeProductionJobStatus[] }> {
  return parse(await fetch(apiUrl(`/api/creative/production/jobs?limit=${Math.max(1, Math.min(20, Math.floor(limit)))}`), {
    headers: authHeaders(token),
  }));
}

export async function getCreativeProductionJob(jobId: string, token: string): Promise<CreativeProductionJobStatus> {
  return parse(await fetch(apiUrl(`/api/creative/production/jobs/${encodeURIComponent(jobId)}`), {
    headers: authHeaders(token),
  }));
}

export async function cancelCreativeProductionJob(jobId: string, token: string): Promise<{ job: DistributedProductionJob }> {
  return parse(await fetch(apiUrl(`/api/creative/production/jobs/${encodeURIComponent(jobId)}/cancel`), {
    method: 'POST', headers: authHeaders(token),
  }));
}


export async function approveCreativeProductionJob(jobId: string, token: string, notes?: string): Promise<{ run: { runId: string; stage: string; approved: boolean; approvedBy?: string; approvedAt?: string } }> {
  return parse(await fetch(apiUrl(`/api/creative/production/jobs/${encodeURIComponent(jobId)}/approve`), {
    method: 'POST', headers: authHeaders(token), body: JSON.stringify({ notes }),
  }));
}

/** Zero-Firestore, zero-Gemini read of the pinned Rev 10 Blender source status and any verified inspection manifest. */
export async function getLastBroadcastSourceStatus(): Promise<LastBroadcastSourceStatus> {
  return parse(await fetch(apiUrl('/api/creative/production/last-broadcast/source')));
}

/** Triggers server-side verification & Blender 5.2.5 inspection when R2 and Blender are configured. */
export async function inspectLastBroadcastBlenderSource(token: string): Promise<{ manifest: LastBroadcastBlenderInspectionManifest }> {
  return parse(await fetch(apiUrl('/api/creative/production/last-broadcast/inspect'), {
    method: 'POST',
    headers: authHeaders(token),
  }));
}

/** Zero-DB read of canonical render profiles and their deterministic config hashes. */
export async function getProductionRenderProfiles(): Promise<{
  defaultProfile: RenderProfileId;
  profiles: RenderProfileDescriptor[];
}> {
  return parse(await fetch(apiUrl('/api/creative/production/render-profiles')));
}

/** Reads persisted isolated render benchmark reports from PostgreSQL. */
export async function listLastBroadcastBenchmarks(
  token: string,
  shotId?: string,
  limit = 10,
): Promise<{ benchmarks: IsolatedRenderBenchmarkReport[]; postgresConfigured: boolean }> {
  const qs = new URLSearchParams({ limit: String(limit) });
  if (shotId) qs.set('shotId', shotId);
  return parse(await fetch(apiUrl(`/api/creative/production/last-broadcast/benchmarks?${qs.toString()}`), {
    headers: authHeaders(token),
  }));
}

/** Triggers an isolated multi-frame benchmark without touching active production jobs. */
export async function runLastBroadcastBenchmark(
  token: string,
  payload: {
    shotId?: string;
    profiles?: Array<'production' | 'balanced' | 'accelerated' | 'preview'>;
    samplingMode?: BenchmarkSamplingMode;
    uploadToR2?: boolean;
  } = {},
): Promise<{ report: IsolatedRenderBenchmarkReport }> {
  return parse(await fetch(apiUrl('/api/creative/production/last-broadcast/benchmarks'), {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  }));
}

export interface VerifiedShotFrameSummary {
  frameNumber: number;
  sha256: string;
  byteLength: number;
  width: number;
  height: number;
  wallDurationMs: number;
  cpuDurationMs: number;
  rssMb: number | null;
  workerId: string;
  attempt: number;
  verifiedAt: string;
  imageUrl: string;
}

export interface VerifiedShotFramesListResponse {
  jobId: string;
  runId: string;
  sceneId: string;
  revisionHash: string;
  profileId: RenderProfileId | null;
  profileHash: string | null;
  recoveredLegacyScope: boolean;
  recoveryReason?: string;
  totalVerifiedFrames: number;
  frames: VerifiedShotFrameSummary[];
}

export async function listVerifiedShotFrames(
  jobId: string,
  sceneId: string,
  token: string,
): Promise<VerifiedShotFramesListResponse> {
  return parse(await fetch(
    apiUrl(`/api/creative/production/jobs/${encodeURIComponent(jobId)}/scenes/${encodeURIComponent(sceneId)}/frames`),
    { headers: authHeaders(token) },
  ));
}

/**
 * Fetches an authenticated, SHA-256 and PNG-verified frame binary as an object URL.
 * Callers MUST revoke `objectUrl` via `URL.revokeObjectURL` when switching frames or unmounting.
 */
export async function fetchVerifiedShotFrameBlobUrl(
  imageUrl: string,
  token: string,
): Promise<{ objectUrl: string; sha256: string | null; profileId: string | null }> {
  const endpoint = apiUrl(imageUrl);
  const headers: Record<string, string> = { 'X-Firebase-Id-Token': token };
  if (!endpoint.startsWith('/') && !/^https?:\/\/[^/]*\.run\.app(\/|$)/i.test(endpoint)) {
    headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch(endpoint, { headers });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: string; message?: string };
    const err = new Error(payload.message ?? payload.error ?? `Unable to load verified frame (${response.status}).`) as CreativeProductionApiError;
    err.status = response.status;
    err.code = payload.error;
    throw err;
  }
  const blob = await response.blob();
  return {
    objectUrl: URL.createObjectURL(blob),
    sha256: response.headers.get('X-Frame-Sha256'),
    profileId: response.headers.get('X-Frame-Profile'),
  };
}

export type WorkerOperationalPhase =
  | 'waiting'
  | 'reconciling'
  | 'rendering'
  | 'uploading'
  | 'encoding'
  | 'recovering'
  | 'draining'
  | 'failed'
  | 'offline';

export type WorkerHealthStatus = 'healthy' | 'degraded' | 'stalled' | 'offline' | 'draining';

export interface WorkerHeartbeatRecord {
  workerId: string;
  hostName: string;
  phase: WorkerOperationalPhase;
  detail?: string | null;
  currentJobId: string | null;
  currentTaskId: string | null;
  currentSceneId: string | null;
  currentAttempt: number | null;
  leaseExpiresAtMs: number | null;
  renderProfile: RenderProfileId | null;
  completedFrames: number;
  expectedFrames: number;
  failedFrames: number;
  recoveredFrames: number;
  avgFrameWallMs: number | null;
  avgFrameCpuMs: number | null;
  estimatedRemainingMs: number | null;
  cpuUtilizationPercent: number | null;
  memoryRssMb: number | null;
  memoryLimitMb: number | null;
  r2UploadStatus: 'idle' | 'ok' | 'error';
  checkpointStatus: 'idle' | 'ok' | 'error';
  encodingStatus: 'idle' | 'running' | 'ok' | 'error';
  finalArtifactStatus: 'pending' | 'verified' | 'error';
  lastError: string | null;
  heartbeatAtMs: number;
}

export interface EvaluatedWorkerHealth {
  worker: WorkerHeartbeatRecord;
  healthStatus: WorkerHealthStatus;
  healthy: boolean;
  reasons: string[];
  heartbeatAgeMs: number;
  leaseRemainingMs: number | null;
  memoryUsagePercent: number | null;
}

export interface ProductionJobObservabilitySnapshot {
  observedAt: string;
  jobId: string;
  jobStatus: DistributedProductionJob['status'];
  runStage: string;
  renderProfile: RenderProfileId | null;
  renderProfileHash: string | null;
  lastFailureClass: string | null;
  overallHealth: 'healthy' | 'degraded' | 'stalled' | 'offline' | 'idle';
  healthReasons: string[];
  workers: EvaluatedWorkerHealth[];
  tasks: Array<{
    taskId: string;
    sceneId: string;
    status: CreativeProductionTask['status'];
    workerId: string | null;
    attempt: number;
    maxAttempts: number;
    renderFailureCount: number;
    infraInterruptionCount: number;
    maxInfraInterruptions: number;
    leaseExpiresAtMs: number | null;
    leaseRemainingMs: number | null;
    nextEligibleAtMs: number | null;
    progressPercent: number;
    lastFailureClass: string | null;
    errorMessage: string | null;
    telemetry: SceneRenderTelemetrySnapshot | null;
  }>;
}

export async function getProductionJobObservability(
  jobId: string,
  token: string,
): Promise<ProductionJobObservabilitySnapshot> {
  return parse(await fetch(
    apiUrl(`/api/creative/production/jobs/${encodeURIComponent(jobId)}/observability`),
    { headers: authHeaders(token) },
  ));
}

export interface FirestoreDiagnosticsSnapshot {
  anyCoolingDown: boolean;
  totalQuotaHits: number;
  subsystems: Array<{
    subsystem: string;
    consecutiveErrors: number;
    quotaHits: number;
    totalErrors: number;
    readCount: number;
    coolingDown: boolean;
    cooldownRemainingMs: number;
    nextAllowedAt: string | null;
    lastErrorAt: string | null;
    lastErrorMessage: string | null;
    lastErrorCode: string | null;
  }>;
}

export async function getFirestoreDiagnostics(token: string): Promise<FirestoreDiagnosticsSnapshot> {
  return parse(await fetch(apiUrl('/api/system/firestore-diagnostics'), {
    headers: authHeaders(token),
  }));
}

export interface ProductionReadinessStatus {
  ready: boolean;
  nodeEnv: string;
  database?: {
    backend: 'postgres' | 'firestore' | 'memory' | 'unconfigured';
    configured: boolean;
    source: 'database-url' | 'postgres' | 'emulator' | 'service-account-json' | 'credentials-file' | 'cloud-run-adc' | 'missing';
    missingEnvVars: string[];
  };
  firestore: {
    configured: boolean;
    backend: 'postgres' | 'firestore' | 'memory' | 'unconfigured';
    projectIdConfigured: boolean;
    credentialsSource: 'postgres' | 'emulator' | 'service-account-json' | 'credentials-file' | 'cloud-run-adc' | 'missing';
    missingEnvVars: string[];
  };
  r2: {
    configured: boolean;
    bucketConfigured: boolean;
    accountOrEndpointConfigured: boolean;
    accessKeyConfigured: boolean;
    secretKeyConfigured: boolean;
    missingEnvVars: string[];
  };
  runtime?: {
    r2Configured: boolean;
    blenderAvailable: boolean;
    blenderVersion: string | null;
    ffmpegAvailable: boolean;
    geminiRequired: false;
  };
  geminiRequired: false;
  missing: string[];
  summary: string;
}

export interface ProductionConnectivityVerificationResult {
  ok: boolean;
  checkedAt: string;
  readiness: ProductionReadinessStatus;
  database?: {
    backend: 'postgres' | 'firestore' | 'memory' | 'unconfigured';
    ok: boolean;
    detail: string;
  };
  firestore: { ok: boolean; detail: string };
  r2: {
    ok: boolean;
    sourceObjectKey: string;
    sourcePresent: boolean;
    contentLength: number | null;
    expectedByteLength: number;
    detail: string;
  };
}

/** Zero-Firestore, zero-Gemini preflight check of Firestore checkpoint and Cloudflare R2 readiness. */
export async function getProductionReadiness(): Promise<ProductionReadinessStatus> {
  return parse(await fetch(apiUrl('/api/creative/production/readiness')));
}

/** Runs an explicit live non-destructive connectivity check against Firestore and Cloudflare R2. */
export async function verifyProductionReadiness(token: string): Promise<ProductionConnectivityVerificationResult> {
  const response = await fetch(apiUrl('/api/creative/production/readiness/verify'), {
    method: 'POST',
    headers: authHeaders(token),
  });
  const payload = await response.json().catch(() => null) as ProductionConnectivityVerificationResult | { error?: string; message?: string } | null;
  if (payload && 'firestore' in payload && 'r2' in payload) {
    return payload;
  }
  const err = new Error(
    (payload && 'message' in payload && payload.message)
      || (payload && 'error' in payload && payload.error)
      || `Connectivity check failed (${response.status}).`,
  ) as CreativeProductionApiError;
  err.status = response.status;
  throw err;
}
