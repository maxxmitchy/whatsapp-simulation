import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { hostname, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDefaultShadow, type MotionLayer, type MotionProject } from '../../src/lib/motion/motionTypes';
import { productionIrToMotionProject, ProductionIrSchema, type ProductionIr } from '../../src/lib/motion/engine/productionIr';
import { cancelExportJob, createMotionRenderExportJob, getAuthorizedJobAsync, isR2Configured, resolveAuthorizedExportDownload } from '../exportJobs';
import { fsGetServerRecord, fsListServerRecordsByInFilter, fsSaveServerRecordCAS } from '../exportFirestoreStore';
import { getSubsystemCooldownRemainingMs, recordFirestoreFailure, recordFirestoreSuccess } from '../firestoreQuotaGuard';
import {
  isPostgresDatabaseConfigured,
  shouldUsePostgresArtifactStore,
  shouldUsePostgresProductionStore,
} from '../productionReadiness';
import {
  listPostgresSceneArtifactsForReconciliation,
  markPostgresSceneArtifactOrphanCandidate,
  markPostgresSceneArtifactUploaded,
  persistPostgresIrArtifactMetadata,
  recordPostgresRenderTelemetry,
  recordPostgresSceneArtifactIntent,
  PostgresFrameCheckpointDb,
} from '../postgresStore';
import { downloadR2ObjectToFile, inspectR2Object, uploadR2File, uploadR2Object } from '../r2';
import { renderMotionProjectOnServer } from '../motionServerRenderer';
import { readHostedBlenderShotMetadata, renderHostedBlenderSceneShot } from './hostedBlenderSceneRenderer';
import { reviewProductionIr, reviewRenderedMediaFile, type QaReviewReport } from './independentQaReviewer';
import { runBoundedAutoCorrection, computeIrSnapshotHash } from './boundedAutoCorrector';
import {
  assertProfileAllowedForProductionJob,
  classifyRenderFailure,
  resolveRenderProfile,
  type RenderFailureClass,
  type RenderProfileId,
  type SceneRenderTelemetrySnapshot,
} from './renderProfiles';
import type { ShotRenderManifest } from './frameCheckpointStore';
import { resolveAuthorizedShotFrameScope } from './frameViewerService';
import {
  createProductionCheckpointStore,
  type ProductionRunRecord,
  type ProductionFinalArtifact,
  type CheckpointAuditEntry,
} from './productionCheckpointStore';
import { DistributedProductionCoordinator, type DistributedParentJob, type SceneWorkerTask } from '../scalability/distributedJobCoordinator';
import type { Mp4BitrateMbps } from '../videoExport';

export type Awaitable<T> = T | Promise<T>;
export interface ProductionCheckpointRepository {
  getRun(runId: string): Awaitable<ProductionRunRecord | null>;
  createRun(
    runId: string,
    ir: ProductionIr,
    actor?: string,
    ownerUserId?: string,
    options?: { renderProfile?: RenderProfileId; renderProfileHash?: string },
  ): Awaitable<ProductionRunRecord>;
  saveStageCheckpoint(runId: string, stage: 'brief-compiled' | 'assets-resolved' | 'scenes-rendered' | 'audio-mixed' | 'qa-reviewed' | 'awaiting-approval' | 'failed', updatedIr: ProductionIr, actor?: string, notes?: string): Awaitable<ProductionRunRecord>;
  markSceneCompleted(runId: string, sceneId: string, artifactHash: string, actor?: string, artifactUri?: string, artifactByteLength?: number): Awaitable<ProductionRunRecord>;
  saveQaReport(runId: string, report: QaReviewReport, actor?: string): Awaitable<ProductionRunRecord>;
  saveSceneQaReport(runId: string, sceneId: string, report: QaReviewReport, actor?: string): Awaitable<ProductionRunRecord>;
  claimFinalExport(runId: string, workerId: string, leaseDurationMs?: number): Awaitable<boolean>;
  renewFinalExportLease(runId: string, workerId: string, leaseDurationMs?: number): Awaitable<boolean>;
  releaseFinalExportLease(runId: string, workerId: string): Awaitable<boolean>;
  attachExportJob(runId: string, exportJobId: string, actor?: string, workerId?: string): Awaitable<ProductionRunRecord>;
  recordFinalArtifact(runId: string, artifact: ProductionFinalArtifact, actor?: string): Awaitable<ProductionRunRecord>;
  failRun(runId: string, message: string, actor?: string): Awaitable<ProductionRunRecord>;
  cancelRun(runId: string, actor?: string, reason?: string): Awaitable<ProductionRunRecord>;
  approveRun(runId: string, reviewerId: string, notes?: string): Awaitable<ProductionRunRecord>;
  listRunsPendingFinalExport(): Awaitable<ProductionRunRecord[]>;
  saveRenderProfile?(runId: string, profileId: RenderProfileId, profileHash: string, actor?: string): Awaitable<ProductionRunRecord>;
  saveSceneTelemetry?(runId: string, sceneId: string, telemetry: SceneRenderTelemetrySnapshot, manifest?: ShotRenderManifest): Awaitable<ProductionRunRecord>;
  recordFailureClass?(runId: string, failureClass: RenderFailureClass, summary: string, actor?: string): Awaitable<ProductionRunRecord>;
}

interface RenderedSceneArtifact {
  filePath: string;
  cleanup: () => Promise<void>;
  manifest?: ShotRenderManifest;
  telemetry?: SceneRenderTelemetrySnapshot;
}

interface PersistedArtifact {
  artifactUri: string;
  objectKey: string;
  sha256: string;
  byteLength: number;
  storageBackend: 'r2' | 'local';
}

interface ExportJobView {
  jobId: string;
  status: 'queued' | 'rendering' | 'converting' | 'validating' | 'saving' | 'completed' | 'failed' | 'cancelled';
  exportId: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
}

export interface ProductionOrchestratorDependencies {
  renderScene?: (input: {
    ir: ProductionIr;
    sceneId: string;
    userId: string;
    runId?: string;
    revisionHash?: string;
    workerId?: string;
    attempt?: number;
    renderProfile?: RenderProfileId;
    isCancelled: () => boolean;
    isShuttingDown?: () => boolean;
    onProgress: (percent: number) => void;
    onPhaseChange?: (phase: 'reconciling' | 'rendering' | 'uploading' | 'encoding', detail?: string) => void;
    onTelemetry?: (snapshot: SceneRenderTelemetrySnapshot, manifest: ShotRenderManifest) => void | Promise<void>;
  }) => Promise<RenderedSceneArtifact>;
  reviewScene?: (filePath: string, ir: ProductionIr, sceneId: string) => Promise<QaReviewReport>;
  persistIrSnapshot?: (input: { runId: string; userId: string; ir: ProductionIr; revisionHash: string }) => Promise<PersistedArtifact>;
  persistSceneArtifact?: (input: { runId: string; userId: string; sceneId: string; revisionHash: string; filePath: string }) => Promise<PersistedArtifact>;
  submitFinalExport?: (input: { userId: string; project: MotionProject; idempotencyKey: string; bitrateMbps: Mp4BitrateMbps }) => Promise<{ jobId: string }>;
  getExportJob?: (userId: string, jobId: string) => Promise<ExportJobView | null>;
  getExportArtifact?: (userId: string, exportId: string) => Promise<Awaitable<Awaited<ReturnType<typeof resolveAuthorizedExportDownload>>>>;
  downloadFinalArtifact?: (objectKey: string, destination: string, maxBytes: number) => Promise<boolean>;
  reviewFinalArtifact?: (filePath: string, project: MotionProject) => Promise<QaReviewReport>;
  r2Configured?: () => boolean;
  now?: () => number;
}

function isTerminalFinalizationError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /^(?:PRODUCTION_SCENE_QA_INCOMPLETE|PRODUCTION_FINAL_IR_QA_FAILED|FINAL_AUDIO_AWARE_EXPORT_(?:FAILED|CANCELLED)|FINAL_EXPORT_WORKER_VALIDATION_FAILED|FINAL_EXPORT_R2_STORAGE_REQUIRED|FINAL_EXPORT_CHECKSUM_MISMATCH|FINAL_EXPORT_SIZE_MISMATCH|PRODUCTION_SCENE_RECONCILIATION_MISMATCH|FINAL_MEDIA_QA_FAILED)(?::|$)/.test(message);
}

function safeSegment(value: string, fallback = 'item'): string {
  const safe = value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 90);
  return safe || fallback;
}

async function hashFile(filePath: string): Promise<{ sha256: string; byteLength: number }> {
  const hash = createHash('sha256');
  let byteLength = 0;
  await new Promise<void>((resolvePromise, reject) => {
    const stream = createReadStream(filePath);
    stream.on('data', chunk => { byteLength += Buffer.byteLength(chunk); hash.update(chunk); });
    stream.once('error', reject);
    stream.once('end', resolvePromise);
  });
  return { sha256: hash.digest('hex'), byteLength };
}

async function defaultPersistIrSnapshot(input: { runId: string; userId: string; ir: ProductionIr; revisionHash: string }): Promise<PersistedArtifact> {
  if (!isR2Configured()) throw new Error('PRODUCTION_IR_R2_STORAGE_REQUIRED');
  const bytes = Buffer.from(JSON.stringify(input.ir), 'utf8');
  const objectKey = `users/${safeSegment(input.userId, 'user')}/production/${safeSegment(input.runId)}/ir/${input.revisionHash}.json`;
  await uploadR2Object(objectKey, bytes, 'application/json');
  const head = await inspectR2Object(objectKey);
  if (!head.ok || Number(head.headers.get('content-length') ?? 0) !== bytes.length) throw new Error('PRODUCTION_IR_R2_VERIFICATION_FAILED');
  const metadata = {
    runId: input.runId, userId: input.userId, projectId: input.ir.projectId,
    objectKey, sha256: input.revisionHash, byteLength: bytes.length,
    contentType: 'application/json', createdAt: new Date().toISOString(),
  };
  const docId = `${safeSegment(input.runId)}-${input.revisionHash.slice(0, 24)}`;
  if (shouldUsePostgresArtifactStore()) {
    await persistPostgresIrArtifactMetadata({
      artifactId: docId,
      runId: input.runId,
      userId: input.userId,
      projectId: input.ir.projectId,
      objectKey,
      sha256: input.revisionHash,
      byteLength: bytes.length,
      contentType: 'application/json',
    });
    return { artifactUri: `r2://${objectKey}`, objectKey, sha256: input.revisionHash, byteLength: bytes.length, storageBackend: 'r2' };
  }
  const existing = await fsGetServerRecord<typeof metadata>('serverProductionIrArtifacts', docId);
  if (existing && existing.value.sha256 !== input.revisionHash) throw new Error('PRODUCTION_IR_METADATA_CONFLICT');
  if (!existing && !await fsSaveServerRecordCAS('serverProductionIrArtifacts', docId, metadata, null)) {
    const winner = await fsGetServerRecord<typeof metadata>('serverProductionIrArtifacts', docId);
    if (!winner || winner.value.sha256 !== input.revisionHash) throw new Error('PRODUCTION_IR_METADATA_CONFLICT');
  }
  return { artifactUri: `r2://${objectKey}`, objectKey, sha256: input.revisionHash, byteLength: bytes.length, storageBackend: 'r2' };
}

async function defaultPersistSceneArtifact(input: { runId: string; userId: string; sceneId: string; revisionHash: string; filePath: string }): Promise<PersistedArtifact> {
  if (!isR2Configured()) throw new Error('PRODUCTION_SCENE_R2_STORAGE_REQUIRED');
  const { sha256, byteLength } = await hashFile(input.filePath);
  // Content-address the immutable object so a crash/retry with different encoded bytes never
  // overwrites a scene artifact that another worker may already have checkpointed.
  const objectKey = `users/${safeSegment(input.userId, 'user')}/production/${safeSegment(input.runId)}/scenes/${input.revisionHash}/${safeSegment(input.sceneId)}/${sha256}.mp4`;
  if (shouldUsePostgresArtifactStore()) {
    const artifactId = await recordPostgresSceneArtifactIntent({
      runId: input.runId,
      userId: input.userId,
      sceneId: input.sceneId,
      revisionHash: input.revisionHash,
      objectKey,
      sha256,
      byteLength,
    });
    await uploadR2File(objectKey, input.filePath, 'video/mp4');
    const head = await inspectR2Object(objectKey);
    if (!head.ok || Number(head.headers.get('content-length') ?? 0) !== byteLength) throw new Error('PRODUCTION_SCENE_R2_VERIFICATION_FAILED');
    await markPostgresSceneArtifactUploaded({ artifactId, objectKey, sha256 });
    return { artifactUri: `r2://${objectKey}`, objectKey, sha256, byteLength, storageBackend: 'r2' };
  }
  const now = new Date().toISOString();
  const docId = createHash('sha256').update(`${input.runId}:${input.sceneId}:${input.revisionHash}:${sha256}`).digest('hex');
  const existing = await fsGetServerRecord<Record<string, unknown>>('serverProductionSceneArtifacts', docId);
  if (existing && (existing.value.sha256 !== sha256 || existing.value.objectKey !== objectKey)) {
    throw new Error('PRODUCTION_SCENE_ARTIFACT_CONFLICT');
  }
  if (!existing) {
    const intent = {
      runId: input.runId, userId: input.userId, sceneId: input.sceneId,
      objectKey, sha256, byteLength, contentType: 'video/mp4', revisionHash: input.revisionHash,
      state: 'uploading' as const, createdAt: now, updatedAt: now,
    };
    if (!await fsSaveServerRecordCAS('serverProductionSceneArtifacts', docId, intent, null)) {
      const winner = await fsGetServerRecord<Record<string, unknown>>('serverProductionSceneArtifacts', docId);
      if (!winner || winner.value.sha256 !== sha256 || winner.value.objectKey !== objectKey) {
        throw new Error('PRODUCTION_SCENE_ARTIFACT_CONFLICT');
      }
    }
  }
  // The durable intent is written before upload. A worker crash after R2 accepts the
  // bytes can therefore be reconciled without guessing object keys from bucket contents.
  await uploadR2File(objectKey, input.filePath, 'video/mp4');
  const head = await inspectR2Object(objectKey);
  if (!head.ok || Number(head.headers.get('content-length') ?? 0) !== byteLength) throw new Error('PRODUCTION_SCENE_R2_VERIFICATION_FAILED');
  const current = await fsGetServerRecord<Record<string, unknown>>('serverProductionSceneArtifacts', docId);
  if (!current || current.value.sha256 !== sha256 || current.value.objectKey !== objectKey) {
    throw new Error('PRODUCTION_SCENE_ARTIFACT_INTENT_MISSING');
  }
  if (current.value.state !== 'uploaded') {
    const persisted = { ...current.value, state: 'uploaded', updatedAt: new Date().toISOString() };
    if (!await fsSaveServerRecordCAS('serverProductionSceneArtifacts', docId, persisted, current.updateTime)) {
      const winner = await fsGetServerRecord<Record<string, unknown>>('serverProductionSceneArtifacts', docId);
      if (!winner || winner.value.sha256 !== sha256 || winner.value.objectKey !== objectKey || winner.value.state !== 'uploaded') {
        throw new Error('PRODUCTION_SCENE_ARTIFACT_METADATA_CONFLICT');
      }
    }
  }
  return { artifactUri: `r2://${objectKey}`, objectKey, sha256, byteLength, storageBackend: 'r2' };
}

async function defaultRenderScene(input: {
  ir: ProductionIr;
  sceneId: string;
  userId: string;
  runId?: string;
  revisionHash?: string;
  workerId?: string;
  attempt?: number;
  renderProfile?: RenderProfileId;
  isCancelled: () => boolean;
  isShuttingDown?: () => boolean;
  onProgress: (percent: number) => void;
  onPhaseChange?: (phase: 'reconciling' | 'rendering' | 'uploading' | 'encoding', detail?: string) => void;
  onTelemetry?: (snapshot: SceneRenderTelemetrySnapshot, manifest: ShotRenderManifest) => void | Promise<void>;
}): Promise<RenderedSceneArtifact> {
  const fullProject = productionIrToMotionProject(input.ir);
  const scene = fullProject.scenes.find(item => item.id === input.sceneId);
  if (!scene) throw new Error(`PRODUCTION_SCENE_NOT_FOUND: ${input.sceneId}`);
  if (readHostedBlenderShotMetadata(scene.notes)) {
    return renderHostedBlenderSceneShot({
      ir: input.ir,
      sceneId: input.sceneId,
      userId: input.userId,
      runId: input.runId,
      revisionHash: input.revisionHash,
      workerId: input.workerId,
      attempt: input.attempt,
      renderProfile: input.renderProfile,
      isCancelled: input.isCancelled,
      isShuttingDown: input.isShuttingDown,
      onProgress: input.onProgress,
      onPhaseChange: input.onPhaseChange,
      onTelemetry: input.onTelemetry,
    });
  }
  const project: MotionProject = {
    ...fullProject,
    id: `${fullProject.id}-${scene.id}`,
    title: `${fullProject.title} — ${scene.name}`,
    scenes: [scene],
    // Scene workers produce visual scene artifacts. The complete original audio timeline
    // is retained in IR and is rendered once by the final audio-aware export worker.
    audioTracks: [],
  };
  const tempDir = await mkdtemp(join(tmpdir(), 'production-scene-'));
  const outputPath = join(tempDir, 'scene.mp4');
  try {
    await renderMotionProjectOnServer({
      project, userId: input.userId, tempDir, outputPath,
      bitrateMbps: 8, r2Configured: isR2Configured(),
      isCancelled: input.isCancelled,
      onProgress: progress => input.onProgress(progress.percent),
    });
    return { filePath: outputPath, cleanup: () => rm(tempDir, { recursive: true, force: true }) };
  } catch (error) {
    await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  }
}

async function defaultReviewScene(
  filePath: string,
  ir: ProductionIr,
  sceneId: string,
  renderProfile?: RenderProfileId,
): Promise<QaReviewReport> {
  const scene = ir.scenes.find(item => item.id === sceneId);
  if (!scene) throw new Error(`PRODUCTION_SCENE_NOT_FOUND: ${sceneId}`);
  const profile = resolveRenderProfile(renderProfile);
  const durationSec = scene.durationMs / 1000;
  return reviewRenderedMediaFile(filePath, {
    projectId: `${ir.projectId}:${sceneId}`,
    width: renderProfile ? profile.width : ir.renderSettings.width,
    height: renderProfile ? profile.height : ir.renderSettings.height,
    minDurationSec: Math.max(0.4, durationSec * 0.88),
    maxDurationSec: durationSec + 0.75,
    requireAudio: false,
    maxAllowedBlackSpanSec: scene.modality === 'audio-led' ? durationSec + 0.5 : Math.min(1.5, Math.max(0.45, durationSec * 0.2)),
  });
}

export function buildProductionFinalExportProject(run: ProductionRunRecord): MotionProject {
  const project = productionIrToMotionProject(run.ir);
  const shots = run.ir.scenes.map(scene => ({ scene, shot: readHostedBlenderShotMetadata(scene.notes, scene.id) }));
  if (shots.every(item => item.shot === null)) return project;
  if (shots.some(item => item.shot === null)) throw new Error('BLENDER_FINAL_SEQUENCE_MIXED_RENDER_SOURCES');
  if (shots.some((item, index) => item.shot?.index !== index + 1)) throw new Error('BLENDER_FINAL_SEQUENCE_SHOT_ORDER_MISMATCH');
  const generatedAssets: MotionProject['assets'] = [];
  const scenes = project.scenes.map(scene => {
    const item = shots.find(candidate => candidate.scene.id === scene.id);
    if (!item?.shot) throw new Error('BLENDER_FINAL_SEQUENCE_SCENE_MISSING: ' + scene.id);
    const checkpoint = run.sceneCheckpoints[scene.id];
    if (!checkpoint?.artifactUri) throw new Error('BLENDER_FINAL_SEQUENCE_ARTIFACT_MISSING: ' + scene.id);
    if (!checkpoint.artifactHash || !Number.isSafeInteger(checkpoint.artifactByteLength) || (checkpoint.artifactByteLength ?? 0) <= 0) throw new Error('BLENDER_FINAL_SEQUENCE_ARTIFACT_METADATA_INCOMPLETE: ' + scene.id);
    if (!checkpoint.artifactUri.startsWith('r2://')) throw new Error('BLENDER_FINAL_SEQUENCE_REQUIRES_R2_ARTIFACTS');
    const objectKey = checkpoint.artifactUri.slice('r2://'.length);
    const ownerPrefix = 'users/' + safeSegment(run.ownerUserId ?? '', 'user') + '/production/' + safeSegment(run.runId) + '/scenes/' + run.revisionHash + '/' + safeSegment(scene.id) + '/';
    if (!objectKey.startsWith(ownerPrefix) || !objectKey.endsWith('/' + checkpoint.artifactHash + '.mp4') || objectKey.includes('..')) throw new Error('BLENDER_FINAL_SEQUENCE_ARTIFACT_OWNERSHIP_MISMATCH: ' + scene.id);
    const assetId = 'blender-render-' + scene.id;
    generatedAssets.push({ id: assetId, name: 'Blender render — ' + scene.name, kind: 'video', mimeType: 'video/mp4', size: checkpoint.artifactByteLength!, objectKey, durationSec: scene.durationMs / 1000, createdAt: checkpoint.updatedAt });
    // A hosted Blender project can legitimately have no native Motion Studio layers.
    // Build a schema-complete video layer instead of borrowing a layer from an unrelated template.
    const layer: MotionLayer = {
      id: 'blender-video-' + scene.id,
      name: 'Rendered shot — ' + scene.name,
      kind: 'video',
      x: 0, y: 0, width: project.width, height: project.height,
      scaleX: 1, scaleY: 1, rotation: 0, opacity: 1,
      anchorX: 0.5, anchorY: 0.5, zIndex: 0,
      color: '#ffffff', backgroundColor: 'transparent', borderColor: 'transparent',
      borderWidth: 0, borderRadius: 0, shadow: createDefaultShadow(false), blur: 0,
      mask: 'none', clipOverflow: false, visible: true, locked: true,
      startMs: 0, endMs: scene.durationMs, tracks: [],
      mediaConfig: { assetId, fit: 'cover', muted: true, loop: false, trimStartMs: 0, trimEndMs: scene.durationMs },
    };
    return { ...scene, layers: [layer] };
  });
  return { ...project, assets: [...project.assets, ...generatedAssets], scenes };
}
async function defaultSubmitFinalExport(input: { userId: string; project: MotionProject; idempotencyKey: string; bitrateMbps: Mp4BitrateMbps }): Promise<{ jobId: string }> {
  const job = await createMotionRenderExportJob(input);
  return { jobId: job.jobId };
}

export class ProductionOrchestrator {
  constructor(
    private readonly coordinator: DistributedProductionCoordinator,
    private readonly checkpoints: ProductionCheckpointRepository,
    private readonly dependencies: ProductionOrchestratorDependencies = {},
  ) {}

  private readonly now = () => this.dependencies.now?.() ?? Date.now();
  private readonly r2Configured = () => this.dependencies.r2Configured?.() ?? isR2Configured();

  async submitProductionJob(input: {
    userId: string;
    ir: unknown;
    idempotencyKey: string;
    maxAttemptsPerScene?: number;
    renderProfile?: RenderProfileId;
  }): Promise<{
    job: DistributedParentJob;
    tasks: SceneWorkerTask[];
    deduplicated: boolean;
    run: Pick<ProductionRunRecord, 'runId' | 'revisionHash' | 'stage' | 'renderProfile' | 'renderProfileHash'>;
    preflightQa: QaReviewReport;
  }> {
    const parsed = ProductionIrSchema.safeParse(input.ir);
    if (!parsed.success) throw new Error(`INVALID_PRODUCTION_IR: ${parsed.error.issues[0]?.message ?? 'Invalid Production IR.'}`);
    if (!input.userId.trim() || !input.idempotencyKey.trim()) throw new Error('PRODUCTION_JOB_IDENTITY_REQUIRED');

    const profile = resolveRenderProfile(input.renderProfile);
    assertProfileAllowedForProductionJob(profile);

    let ir = parsed.data;
    let preflightQa = reviewProductionIr(ir);
    if (!preflightQa.passed) {
      const corrected = runBoundedAutoCorrection(ir);
      if (!corrected.finalReport.passed) {
        throw new Error(`PRODUCTION_IR_QA_FAILED: ${corrected.finalReport.issues.map(issue => issue.code).join(', ')}`);
      }
      ir = corrected.finalIr;
      preflightQa = corrected.finalReport;
    }

    const queued = await this.coordinator.submitProductionJob({
      userId: input.userId, ir, idempotencyKey: input.idempotencyKey,
      maxAttemptsPerScene: input.maxAttemptsPerScene,
    });
    let run = await this.checkpoints.getRun(queued.job.jobId);
    if (!run) {
      try {
        run = await this.checkpoints.createRun(queued.job.jobId, ir, input.userId, input.userId, {
          renderProfile: profile.id,
          renderProfileHash: profile.configHash,
        });
      } catch (error) {
        run = await this.checkpoints.getRun(queued.job.jobId);
        if (!run) {
          await this.coordinator.cancelParentJob(queued.job.jobId).catch(() => undefined);
          throw error;
        }
      }
    }
    if (run.ownerUserId && run.ownerUserId !== input.userId) throw new Error('PRODUCTION_JOB_OWNER_MISMATCH');
    if (run.revisionHash !== computeIrSnapshotHash(ir)) throw new Error('PRODUCTION_IDEMPOTENCY_CONTENT_CONFLICT');
    if (run.renderProfile && run.renderProfile !== profile.id) {
      throw new Error('PRODUCTION_IDEMPOTENCY_CONTENT_CONFLICT');
    }

    try {
      if (!this.r2Configured() && !(this.dependencies.persistIrSnapshot && this.dependencies.persistSceneArtifact)) throw new Error('PRODUCTION_R2_STORAGE_REQUIRED');
      if (this.dependencies.persistIrSnapshot) await this.dependencies.persistIrSnapshot({ runId: run.runId, userId: input.userId, ir, revisionHash: run.revisionHash });
      else if (this.r2Configured()) await defaultPersistIrSnapshot({ runId: run.runId, userId: input.userId, ir, revisionHash: run.revisionHash });
      if (this.checkpoints.saveRenderProfile) {
        await this.checkpoints.saveRenderProfile(run.runId, profile.id, profile.configHash, input.userId);
      }
      await this.checkpoints.saveStageCheckpoint(run.runId, 'assets-resolved', ir, input.userId, `Complete validated Production IR persisted (profile=${profile.id}) before scene workers are released.`);
      await this.checkpoints.saveQaReport(run.runId, preflightQa, 'preflight-qa');
    } catch (error) {
      await this.coordinator.cancelParentJob(run.runId).catch(() => undefined);
      await Promise.resolve(this.checkpoints.failRun(run.runId, error instanceof Error ? error.message : String(error))).catch(() => undefined);
      throw error;
    }

    const current = await this.checkpoints.getRun(run.runId);
    return {
      ...queued,
      run: {
        runId: run.runId,
        revisionHash: current?.revisionHash ?? run.revisionHash,
        stage: current?.stage ?? run.stage,
        renderProfile: current?.renderProfile ?? profile.id,
        renderProfileHash: current?.renderProfileHash ?? profile.configHash,
      },
      preflightQa,
    };
  }

  async listJobStatuses(userId: string, limit = 25): Promise<NonNullable<Awaited<ReturnType<ProductionOrchestrator['getJobStatus']>>>[]> {
    const jobs = await this.coordinator.listAuthorizedParentJobs(userId, limit);
    const statuses = await Promise.all(jobs.map(job => this.getJobStatus(job.jobId, userId)));
    return statuses.filter((status): status is NonNullable<typeof status> => status !== null);
  }

  async getJobStatus(jobId: string, userId: string): Promise<{
    job: DistributedParentJob;
    progress: Awaited<ReturnType<DistributedProductionCoordinator['reconcileParentJob']>>;
    tasks: SceneWorkerTask[];
    run: Omit<ProductionRunRecord, 'ir' | 'history'> & { historyCount: number; recentHistory: CheckpointAuditEntry[]; finalDownloadUrl?: string | null };
    exportJob: ExportJobView | null;
  } | null> {
    const authorized = await this.coordinator.getAuthorizedParentJob(jobId, userId);
    if (!authorized) return null;
    const [progress, tasks, run] = await Promise.all([
      this.coordinator.reconcileParentJob(jobId),
      this.coordinator.getTasksForParent(jobId),
      this.checkpoints.getRun(jobId),
    ]);
    if (!run || (run.ownerUserId && run.ownerUserId !== userId)) return null;
    // Reconciliation may have advanced the parent to completed/failed/cancelled.
    // Re-read it so the API never returns a stale parent status beside fresh progress.
    const job = await this.coordinator.getAuthorizedParentJob(jobId, userId);
    if (!job) return null;
    const exportJob = run.exportJobId ? await (this.dependencies.getExportJob ?? getAuthorizedJobAsync)(userId, run.exportJobId) as ExportJobView | null : null;
    let finalDownloadUrl: string | null | undefined;
    if (run.finalArtifact) {
      const resolved = await (this.dependencies.getExportArtifact ?? resolveAuthorizedExportDownload)(userId, run.finalArtifact.exportId);
      finalDownloadUrl = resolved?.downloadUrl ?? null;
    }
    const { ir: _ir, history, ...safeRun } = run;
    return { job, progress, tasks, run: { ...safeRun, historyCount: history.length, recentHistory: history.slice(-100), finalDownloadUrl }, exportJob };
  }

  async approveProductionJob(jobId: string, userId: string, notes?: string): Promise<Pick<ProductionRunRecord, 'runId' | 'stage' | 'approved' | 'approvedBy' | 'approvedAt' | 'finalArtifact'>> {
    const job = await this.coordinator.getAuthorizedParentJob(jobId, userId);
    if (!job) throw new Error('PRODUCTION_JOB_NOT_FOUND');
    const run = await this.checkpoints.getRun(jobId);
    if (!run || (run.ownerUserId && run.ownerUserId !== userId)) throw new Error('PRODUCTION_JOB_NOT_FOUND');
    const profile = resolveRenderProfile(run.renderProfile);
    if (!profile.eligibleForFinalProduction) {
      throw new Error(`PREVIEW_PROFILE_NOT_APPROVABLE: Render profile "${profile.id}" is for validation only and cannot be approved as a final production artifact.`);
    }
    if (!run.finalArtifact || run.stage !== 'awaiting-approval' || !run.qaReport?.passed) throw new Error('PRODUCTION_ARTIFACT_NOT_READY_FOR_APPROVAL');
    const approved = await this.checkpoints.approveRun(jobId, userId, notes);
    return { runId: approved.runId, stage: approved.stage, approved: approved.approved, approvedBy: approved.approvedBy, approvedAt: approved.approvedAt, finalArtifact: approved.finalArtifact };
  }

  async retryFailedSingleSceneJob(jobId: string, userId: string, sceneId: string): Promise<{ job: DistributedParentJob; tasks: SceneWorkerTask[]; run: Pick<ProductionRunRecord, 'runId' | 'stage' | 'revisionHash'>; recovery?: { mode: 'verified-frame-resume'; verifiedFrameCount: number; expectedFrameCount: number; firstFrameToRender: number; profileId: RenderProfileId } } | null> {
    const job = await this.coordinator.getAuthorizedParentJob(jobId, userId);
    if (!job || job.status !== 'failed' || job.sceneIds.length !== 1 || job.sceneIds[0] !== sceneId) return null;
    const run = await this.checkpoints.getRun(jobId);
    if (!run || run.cancelled || run.approved || !['assets-resolved', 'failed'].includes(run.stage) || (run.ownerUserId && run.ownerUserId !== userId) || run.projectId !== job.projectId || !Array.isArray(run.ir?.scenes)) return null;
    const scene = run.ir.scenes.find(item => item.id === sceneId);
    if (!scene) return null;

    let recovery: { revisionHash: string; profileId: string; profileHash: string; expectedFrameCount: number; verifiedFrameCount: number } | undefined;
    if (run.stage === 'failed') {
      // A failed run is recoverable only for this explicit stalled-render case.
      // Verify the exact revision/profile/frame sequence and every R2 object before
      // atomically reopening the original run and task.
      if (run.lastFailureClass !== 'FRAME_STALLED' || !isPostgresDatabaseConfigured() || !this.r2Configured()) return null;
      const scope = await resolveAuthorizedShotFrameScope({
        runId: run.runId,
        sceneId,
        revisionHash: run.revisionHash,
        runRenderProfile: run.renderProfile,
        runRenderProfileHash: run.renderProfileHash,
        db: new PostgresFrameCheckpointDb(),
      });
      if (scope.profileId !== 'production' || !scope.profileHash) return null;
      const expectedFrameCount = Math.round((scene.durationMs / 1000) * run.ir.renderSettings.fps);
      if (!Number.isSafeInteger(expectedFrameCount) || expectedFrameCount < 1) return null;
      const checkpoints = await new PostgresFrameCheckpointDb().listVerifiedFrames({
        runId: run.runId, sceneId, revisionHash: run.revisionHash, profileHash: scope.profileHash,
      });
      if (checkpoints.length === 0 || checkpoints.length >= expectedFrameCount) return null;
      for (let index = 0; index < checkpoints.length; index += 1) {
        const checkpoint = checkpoints[index];
        if (checkpoint.frameNumber !== index + 1 || checkpoint.profileId !== scope.profileId ||
            checkpoint.profileHash !== scope.profileHash || !/^[a-f0-9]{64}$/i.test(checkpoint.sha256) ||
            !checkpoint.r2ObjectKey || !Number.isSafeInteger(checkpoint.byteLength) || checkpoint.byteLength <= 0) return null;
        const head = await inspectR2Object(checkpoint.r2ObjectKey);
        if (!head.ok || Number(head.headers.get('content-length') ?? 0) !== checkpoint.byteLength) {
          throw new Error(`PRODUCTION_RECOVERY_R2_CHECK_FAILED: frame ${checkpoint.frameNumber}`);
        }
      }
      recovery = {
        revisionHash: run.revisionHash,
        profileId: scope.profileId,
        profileHash: scope.profileHash,
        expectedFrameCount,
        verifiedFrameCount: checkpoints.length,
      };
    }

    if (!(await this.coordinator.retryFailedSingleSceneJob(jobId, userId, sceneId, recovery))) return null;
    const refreshed = await this.coordinator.getAuthorizedParentJob(jobId, userId);
    const tasks = await this.coordinator.getTasksForParent(jobId);
    const refreshedRun = await this.checkpoints.getRun(jobId);
    if (!refreshed || tasks.length !== 1 || tasks[0].sceneId !== sceneId || tasks[0].status !== 'queued' ||
        !refreshedRun || refreshedRun.stage !== 'assets-resolved') throw new Error('PRODUCTION_RETRY_POSTCONDITION_FAILED');
    return {
      job: refreshed, tasks,
      run: { runId: refreshedRun.runId, stage: refreshedRun.stage, revisionHash: refreshedRun.revisionHash },
      ...(recovery ? { recovery: {
        mode: 'verified-frame-resume' as const,
        verifiedFrameCount: recovery.verifiedFrameCount,
        expectedFrameCount: recovery.expectedFrameCount,
        firstFrameToRender: recovery.verifiedFrameCount + 1,
        profileId: recovery.profileId as RenderProfileId,
      } } : {}),
    };
  }

  async cancelProductionJob(jobId: string, userId: string): Promise<DistributedParentJob | null> {
    const job = await this.coordinator.getAuthorizedParentJob(jobId, userId);
    if (!job) return null;
    const run = await this.checkpoints.getRun(jobId);
    if (run?.finalArtifact) throw new Error('PRODUCTION_ARTIFACT_ALREADY_FINALIZED');
    if (run?.exportJobId) await cancelExportJob(userId, run.exportJobId).catch(() => null);
    await this.checkpoints.cancelRun(jobId, userId, 'User requested production cancellation');
    return await this.coordinator.cancelParentJob(jobId);
  }

  async processNextScene(
    workerId = `${hostname()}-${process.pid}-${randomUUID().slice(0, 8)}`,
    options?: {
      isShuttingDown?: () => boolean;
      onWorkerState?: (state: {
        phase: 'reconciling' | 'rendering' | 'uploading' | 'encoding' | 'recovering' | 'failed' | 'waiting';
        task?: SceneWorkerTask | null;
        renderProfile?: RenderProfileId | null;
        telemetry?: SceneRenderTelemetrySnapshot | null;
        r2UploadStatus?: 'idle' | 'ok' | 'error';
        checkpointStatus?: 'idle' | 'ok' | 'error';
        encodingStatus?: 'idle' | 'running' | 'ok' | 'error';
        finalArtifactStatus?: 'pending' | 'verified' | 'error';
        detail?: string;
        error?: string | null;
      }) => void;
    },
  ): Promise<boolean> {
    if (options?.isShuttingDown?.()) return false;
    const task = await this.coordinator.claimNextTask(workerId, 120_000);
    if (!task) return false;
    let leaseOwned = true;
    let runCancelled = false;
    let cancelCheckBusy = false;
    let progressPercent = task.progressPercent ?? 0;
    let renewalBusy = false;
    const cancelCheckTimer = setInterval(() => {
      if (cancelCheckBusy || runCancelled) return;
      cancelCheckBusy = true;
      void Promise.resolve(this.checkpoints.getRun(task.parentJobId)).then(current => { if (!current || current.cancelled || current.stage === 'cancelled') runCancelled = true; }).catch(() => undefined).finally(() => { cancelCheckBusy = false; });
    }, 8_000);
    cancelCheckTimer.unref?.();
    const renewTimer = setInterval(() => {
      if (renewalBusy || !leaseOwned || options?.isShuttingDown?.()) return;
      renewalBusy = true;
      void this.coordinator.renewTaskLease(task.taskId, workerId, 120_000, progressPercent)
        .then(ok => { if (!ok) leaseOwned = false; })
        .catch(() => { leaseOwned = false; })
        .finally(() => { renewalBusy = false; });
    }, 10_000);
    renewTimer.unref?.();
    let rendered: RenderedSceneArtifact | null = null;
    let lastVerifiedFrames = 0;
    let lastRenderedInAttempt = 0;
    let activeProfileId: RenderProfileId = 'production';
    let lastTelemetry: SceneRenderTelemetrySnapshot | null = null;
    try {
      const run = await this.checkpoints.getRun(task.parentJobId);
      if (!run) throw new Error(`PRODUCTION_RUN_NOT_RENDERABLE: checkpoint_run_missing (${task.parentJobId})`);
      if (run.cancelled) throw new Error(`PRODUCTION_RUN_NOT_RENDERABLE: run_cancelled (${task.parentJobId})`);
      if (run.stage === 'failed') throw new Error(`PRODUCTION_RUN_NOT_RENDERABLE: run_stage_failed (${task.parentJobId})`);
      if (run.approved) throw new Error(`PRODUCTION_RUN_NOT_RENDERABLE: run_already_approved (${task.parentJobId})`);
      if (run.ownerUserId && run.ownerUserId !== task.userId) throw new Error(`PRODUCTION_RUN_NOT_RENDERABLE: run_owner_mismatch (${task.parentJobId})`);
      if (run.projectId !== task.projectId) throw new Error(`PRODUCTION_RUN_NOT_RENDERABLE: run_project_mismatch (${task.parentJobId})`);
      if (!run.ir || !Array.isArray(run.ir.scenes)) throw new Error(`PRODUCTION_RUN_NOT_RENDERABLE: run_ir_missing (${task.parentJobId})`);
      const scene = run.ir.scenes.find(item => item.id === task.sceneId);
      if (!scene) throw new Error(`PRODUCTION_SCENE_NOT_FOUND: ${task.sceneId}`);
      const prior = run.sceneCheckpoints[scene.id];
      if (prior?.status === 'completed' && prior.artifactHash && prior.artifactUri) {
        const completed = await this.coordinator.completeTask(task.taskId, workerId, { artifactUri: prior.artifactUri, sha256: prior.artifactHash });
        if (!completed) throw new Error('PRODUCTION_TASK_COMPLETION_LEASE_LOST');
        return true;
      }

      const profile = resolveRenderProfile(run.renderProfile);
      activeProfileId = profile.id;
      // Ensure profile metadata is durably recorded on the run before any frame checkpoints are written.
      if ((!run.renderProfile || !run.renderProfileHash) && this.checkpoints.saveRenderProfile) {
        await Promise.resolve(this.checkpoints.saveRenderProfile(run.runId, profile.id, profile.configHash, workerId)).catch(() => undefined);
      }

      options?.onWorkerState?.({
        phase: (task.infraInterruptionCount ?? 0) > 0 ? 'recovering' : 'reconciling',
        task,
        renderProfile: profile.id,
        r2UploadStatus: 'idle',
        checkpointStatus: 'ok',
        encodingStatus: 'idle',
        finalArtifactStatus: 'pending',
        error: null,
      });

      let lastTelemetryPersistAt = 0;

      const render = this.dependencies.renderScene ?? defaultRenderScene;
      rendered = await render({
        ir: run.ir,
        sceneId: scene.id,
        userId: task.userId,
        runId: run.runId,
        revisionHash: run.revisionHash,
        workerId,
        attempt: task.attempt,
        renderProfile: profile.id,
        isCancelled: () => !leaseOwned || runCancelled,
        isShuttingDown: options?.isShuttingDown,
        onProgress: percent => { progressPercent = Math.max(0, Math.min(95, Math.round(percent))); },
        onPhaseChange: (phase, detail) => {
          options?.onWorkerState?.({
            phase,
            task,
            renderProfile: profile.id,
            telemetry: lastTelemetry,
            r2UploadStatus: phase === 'uploading' ? 'ok' : undefined,
            checkpointStatus: 'ok',
            encodingStatus: phase === 'encoding' ? 'running' : undefined,
            detail,
          });
        },
        onTelemetry: async (snapshot, manifest) => {
          lastTelemetry = snapshot;
          lastVerifiedFrames = snapshot.verifiedFrames;
          lastRenderedInAttempt = snapshot.renderedInCurrentAttempt;
          options?.onWorkerState?.({
            phase: 'rendering',
            task,
            renderProfile: profile.id,
            telemetry: snapshot,
            r2UploadStatus: 'ok',
            checkpointStatus: 'ok',
          });
          const nowMs = this.now();
          const shouldPersist =
            lastTelemetryPersistAt === 0 ||
            nowMs - lastTelemetryPersistAt >= 2_000 ||
            snapshot.verifiedFrames >= snapshot.expectedFrames;
          if (shouldPersist) {
            lastTelemetryPersistAt = nowMs;
            if (this.checkpoints.saveSceneTelemetry) {
              await Promise.resolve().then(() => this.checkpoints.saveSceneTelemetry!(run.runId, scene.id, snapshot, manifest)).catch(() => undefined);
            }
          }
          if (shouldUsePostgresProductionStore() && isPostgresDatabaseConfigured() && snapshot.lastFrameNumber !== null) {
            await recordPostgresRenderTelemetry(run.runId, snapshot).catch(() => undefined);
          }
        },
      });
      if (!leaseOwned) throw new Error('PRODUCTION_WORKER_LEASE_LOST');
      if (rendered.telemetry && this.checkpoints.saveSceneTelemetry) {
        lastTelemetry = rendered.telemetry;
        await Promise.resolve().then(() => this.checkpoints.saveSceneTelemetry!(run.runId, scene.id, rendered!.telemetry!, rendered!.manifest)).catch(() => undefined);
      }

      options?.onWorkerState?.({
        phase: 'encoding',
        task,
        renderProfile: profile.id,
        telemetry: lastTelemetry,
        encodingStatus: 'ok',
        detail: 'Running independent scene media QA',
      });
      const review = this.dependencies.reviewScene
        ? await this.dependencies.reviewScene(rendered.filePath, run.ir, scene.id)
        : await defaultReviewScene(rendered.filePath, run.ir, scene.id, profile.id);
      await this.checkpoints.saveSceneQaReport(run.runId, scene.id, review, workerId);
      if (!review.passed) throw new Error(`SCENE_MEDIA_QA_FAILED: ${review.issues.map(issue => issue.code).join(', ')}`);

      options?.onWorkerState?.({
        phase: 'uploading',
        task,
        renderProfile: profile.id,
        telemetry: lastTelemetry,
        encodingStatus: 'ok',
        detail: 'Uploading final scene MP4 to R2',
      });
      const persisted = this.dependencies.persistSceneArtifact
        ? await this.dependencies.persistSceneArtifact({ runId: run.runId, userId: task.userId, sceneId: scene.id, revisionHash: run.revisionHash, filePath: rendered.filePath })
        : await defaultPersistSceneArtifact({ runId: run.runId, userId: task.userId, sceneId: scene.id, revisionHash: run.revisionHash, filePath: rendered.filePath });
      if (!leaseOwned) throw new Error('PRODUCTION_WORKER_LEASE_LOST');
      if (!persisted.artifactUri?.trim() || !/^[a-f0-9]{64}$/i.test(persisted.sha256) ||
          !Number.isSafeInteger(persisted.byteLength) || persisted.byteLength <= 0) {
        throw new Error('PRODUCTION_SCENE_ARTIFACT_METADATA_INVALID');
      }
      await this.checkpoints.markSceneCompleted(run.runId, scene.id, persisted.sha256, workerId, persisted.artifactUri, persisted.byteLength);
      const completed = await this.coordinator.completeTask(task.taskId, workerId, { artifactUri: persisted.artifactUri, sha256: persisted.sha256 });
      if (!completed) throw new Error('PRODUCTION_TASK_COMPLETION_LEASE_LOST');
      options?.onWorkerState?.({
        phase: 'waiting',
        task: null,
        renderProfile: profile.id,
        telemetry: lastTelemetry,
        r2UploadStatus: 'ok',
        checkpointStatus: 'ok',
        encodingStatus: 'ok',
        finalArtifactStatus: 'verified',
        error: null,
      });
      return true;
    } catch (error) {
      const err = error as Error & {
        framesCompletedInAttempt?: number;
        totalVerifiedFrames?: number;
        exitSignal?: NodeJS.Signals | null;
      };
      const message = error instanceof Error ? error.message : String(error);
      const classified = classifyRenderFailure({
        errorMessage: message,
        framesCompletedInAttempt: typeof err.framesCompletedInAttempt === 'number' ? err.framesCompletedInAttempt : lastRenderedInAttempt,
        totalVerifiedFrames: typeof err.totalVerifiedFrames === 'number' ? err.totalVerifiedFrames : lastVerifiedFrames,
        exitSignal: err.exitSignal ?? null,
      });
      if (this.checkpoints.recordFailureClass) {
        await Promise.resolve()
          .then(() => this.checkpoints.recordFailureClass!(task.parentJobId, classified.failureClass, classified.summary, workerId))
          .catch(() => undefined);
      }

      const isGracefulShutdown = Boolean(options?.isShuttingDown?.()) || classified.failureClass === 'WORKER_SHUTDOWN';
      if (isGracefulShutdown) {
        await this.coordinator.releaseTaskForShutdown(task.taskId, workerId, message).catch(() => false);
      } else {
        await this.coordinator.failTask(
          task.taskId,
          workerId,
          message,
          {
            forceTerminal: !classified.retryable,
            consumesRenderAttemptBudget: classified.consumesRenderAttemptBudget,
            backoffMs: classified.category === 'infrastructure' ? classified.backoffBaseMs : 0,
            failureClass: classified.failureClass,
            failureCategory: classified.category,
            preserveProgress: lastVerifiedFrames > 0,
          },
        ).catch(() => false);
      }

      options?.onWorkerState?.({
        phase: isGracefulShutdown ? 'waiting' : 'failed',
        task: null,
        renderProfile: activeProfileId,
        telemetry: lastTelemetry,
        r2UploadStatus: classified.failureClass === 'TRANSIENT_STORAGE' || /R2_/i.test(message) ? 'error' : undefined,
        checkpointStatus: classified.failureClass === 'POSTGRES_UNAVAILABLE' || classified.failureClass === 'CHECKPOINT_INTEGRITY_FAILURE' ? 'error' : undefined,
        encodingStatus: /FFMPEG|ENCODE/i.test(message) ? 'error' : undefined,
        error: message,
      });

      const progress = await this.coordinator.reconcileParentJob(task.parentJobId).catch(() => null);
      if (progress?.status === 'failed') await Promise.resolve().then(() => this.checkpoints.failRun(task.parentJobId, message)).catch(() => undefined);
      return true;
    } finally {
      clearInterval(renewTimer);
      clearInterval(cancelCheckTimer);
      await rendered?.cleanup().catch(() => undefined);
    }
  }

  async reconcileSceneArtifactJournal(options: { orphanAfterMs?: number; gcAfterMs?: number; now?: () => number } = {}): Promise<SceneArtifactReconciliationReport> {
    return reconcileProductionSceneArtifactJournal(this.checkpoints, this.coordinator, options);
  }

  async finalizeReadyRuns(workerId = `${hostname()}-${process.pid}-${randomUUID().slice(0, 8)}-finalize`): Promise<void> {
    const runs = await this.checkpoints.listRunsPendingFinalExport();
    for (const run of runs) {
      if (!run.ownerUserId || run.cancelled || run.stage === 'failed' || run.finalArtifact) continue;
      const progress = await this.coordinator.reconcileParentJob(run.runId);
      if (progress.status === 'failed') {
        await Promise.resolve().then(() => this.checkpoints.failRun(run.runId, 'One or more durable scene worker tasks failed.')).catch(() => undefined);
        continue;
      }
      if (progress.status !== 'completed' || progress.completedScenes !== run.ir.scenes.length || progress.orderedOutputUris.length !== run.ir.scenes.length) continue;
      const finalize = run.exportJobId ? () => this.pollFinalExport(run) : () => this.queueFinalExport(run, workerId);
      await finalize().catch(async error => {
        const message = error instanceof Error ? error.message : String(error);
        if (isTerminalFinalizationError(error)) {
          await Promise.resolve(this.checkpoints.failRun(run.runId, message)).catch(() => undefined);
          await this.coordinator.markParentFailed(run.runId, message).catch(() => undefined);
        } else {
          // Firestore/R2/export metadata can be briefly unavailable. Keep the durable run
          // recoverable; the next worker tick retries the idempotent export submission/read.
          console.warn('Production finalization deferred for retry.', { runId: run.runId, error: message.slice(0, 300) });
        }
      });
    }
  }

  private async queueFinalExport(run: ProductionRunRecord, workerId: string): Promise<void> {
    const reconciled = await this.coordinator.reconcileParentJob(run.runId);
    const tasks = await this.coordinator.getTasksForParent(run.runId);
    if (reconciled.status !== 'completed' || reconciled.completedScenes !== run.ir.scenes.length || tasks.length !== run.ir.scenes.length) {
      throw new Error('PRODUCTION_SCENE_RECONCILIATION_INCOMPLETE');
    }
    for (const task of tasks) {
      const checkpoint = run.sceneCheckpoints[task.sceneId];
      if (task.status !== 'completed' || !checkpoint || checkpoint.status !== 'completed' ||
          !task.outputArtifactUri || task.outputArtifactUri !== checkpoint.artifactUri ||
          !task.outputSha256 || task.outputSha256 !== checkpoint.artifactHash) {
        throw new Error(`PRODUCTION_SCENE_RECONCILIATION_MISMATCH: ${task.sceneId}`);
      }
    }
    const sceneIds = Object.keys(run.sceneCheckpoints);
    if (sceneIds.length !== run.ir.scenes.length || sceneIds.some(id => run.sceneCheckpoints[id]?.status !== 'completed' || !run.sceneCheckpoints[id]?.artifactUri)) {
      throw new Error('PRODUCTION_SCENE_RECONCILIATION_INCOMPLETE');
    }
    const failedSceneQa = run.ir.scenes.filter(scene => !run.sceneQaReports?.[scene.id]?.passed);
    if (failedSceneQa.length > 0) throw new Error(`PRODUCTION_SCENE_QA_INCOMPLETE: ${failedSceneQa.map(scene => scene.id).join(', ')}`);

    const irReport = reviewProductionIr(run.ir);
    await this.checkpoints.saveQaReport(run.runId, irReport, 'independent-qa-reviewer');
    if (!irReport.passed) throw new Error(`PRODUCTION_FINAL_IR_QA_FAILED: ${irReport.issues.map(issue => issue.code).join(', ')}`);
    await this.checkpoints.saveStageCheckpoint(run.runId, 'scenes-rendered', run.ir, 'production-orchestrator', `Reconciled ${sceneIds.length} durable scene artifacts.`);
    await this.checkpoints.saveStageCheckpoint(run.runId, 'qa-reviewed', run.ir, 'independent-qa-reviewer', `Independent QA passed with score ${irReport.score}.`);

    const claimed = await this.checkpoints.claimFinalExport(run.runId, workerId, 120_000);
    if (!claimed) return;
    let attached = false;
    let renewing = false;
    let leaseOwned = true;
    let submittedExportJobId: string | null = null;
    const heartbeat = setInterval(() => {
      if (renewing || !leaseOwned) return;
      renewing = true;
      void Promise.resolve(this.checkpoints.renewFinalExportLease(run.runId, workerId, 120_000))
        .then(ok => { if (!ok) leaseOwned = false; })
        .catch(() => { leaseOwned = false; })
        .finally(() => { renewing = false; });
    }, 30_000);
    heartbeat.unref?.();
    try {
      const project = buildProductionFinalExportProject(run);
      const submit = this.dependencies.submitFinalExport ?? defaultSubmitFinalExport;
      const exportJob = await submit({
        userId: run.ownerUserId!, project,
        idempotencyKey: `production:${run.runId}:final-audio-aware-export`,
        bitrateMbps: 12,
      });
      submittedExportJobId = exportJob.jobId;
      if (!leaseOwned) throw new Error('FINAL_EXPORT_LEASE_LOST');
      await this.checkpoints.attachExportJob(run.runId, exportJob.jobId, 'production-orchestrator', workerId);
      attached = true;
    } catch (error) {
      const latest = await Promise.resolve(this.checkpoints.getRun(run.runId)).catch(() => null);
      if ((latest?.cancelled || latest?.stage === 'failed') && submittedExportJobId) {
        await cancelExportJob(run.ownerUserId!, submittedExportJobId).catch(() => null);
      }
      throw error;
    } finally {
      clearInterval(heartbeat);
      if (!attached) await Promise.resolve(this.checkpoints.releaseFinalExportLease(run.runId, workerId)).catch(() => false);
    }
  }

  private async pollFinalExport(run: ProductionRunRecord): Promise<void> {
    if (!run.ownerUserId || !run.exportJobId) return;
    const job = await (this.dependencies.getExportJob ?? getAuthorizedJobAsync)(run.ownerUserId, run.exportJobId) as ExportJobView | null;
    if (!job) return; // Eventual Firestore read visibility; retry on the next worker tick.
    if (job.status === 'failed' || job.status === 'cancelled') {
      throw new Error(`FINAL_AUDIO_AWARE_EXPORT_${job.status.toUpperCase()}: ${job.errorCode ?? job.errorMessage ?? job.jobId}`);
    }
    if (job.status !== 'completed' || !job.exportId) return;

    const resolved = await (this.dependencies.getExportArtifact ?? resolveAuthorizedExportDownload)(run.ownerUserId, job.exportId);
    if (!resolved) throw new Error('FINAL_EXPORT_METADATA_NOT_FOUND');
    const record = resolved.record;
    if (record.validationStatus !== 'passed' || !/^[a-f0-9]{64}$/i.test(record.checksumSha256)) throw new Error('FINAL_EXPORT_WORKER_VALIDATION_FAILED');
    if (process.env.NODE_ENV === 'production' && record.storageBackend !== 'r2') throw new Error('FINAL_EXPORT_R2_STORAGE_REQUIRED');

    const tempDir = await mkdtemp(join(tmpdir(), 'production-final-qa-'));
    const filePath = record.storageBackend === 'r2' ? join(tempDir, 'final.mp4') : record.localFilePath;
    try {
      if (record.storageBackend === 'r2') {
        const downloaded = await (this.dependencies.downloadFinalArtifact ?? downloadR2ObjectToFile)(record.objectKey, filePath!, 1024 * 1024 * 1024);
        if (!downloaded) throw new Error('FINAL_EXPORT_QA_DOWNLOAD_FAILED');
      }
      if (!filePath) throw new Error('FINAL_EXPORT_FILE_MISSING');
      const verifiedFile = await hashFile(filePath);
      if (verifiedFile.sha256.toLowerCase() !== record.checksumSha256.toLowerCase()) throw new Error('FINAL_EXPORT_CHECKSUM_MISMATCH');
      if (record.fileSize > 0 && verifiedFile.byteLength !== record.fileSize) throw new Error('FINAL_EXPORT_SIZE_MISMATCH');
      const project = productionIrToMotionProject(run.ir);
      const mediaQa = await (this.dependencies.reviewFinalArtifact ?? ((path, projectInput) => reviewRenderedMediaFile(path, {
        projectId: projectInput.id,
        width: projectInput.width,
        height: projectInput.height,
        minDurationSec: Math.max(0.5, projectInput.scenes.reduce((sum, scene) => sum + scene.durationMs, 0) / 1000 * 0.9),
        requireAudio: projectInput.audioTracks.some(track => !track.muted && track.volume > 0),
        maxAllowedBlackSpanSec: 0.75,
      })))(filePath, project);
      const previousQa = run.qaReport ?? reviewProductionIr(run.ir);
      const combinedQa: QaReviewReport = {
        reviewedAt: new Date().toISOString(), projectId: run.projectId,
        passed: previousQa.passed && mediaQa.passed,
        score: Math.min(previousQa.score, mediaQa.score),
        issues: [...previousQa.issues, ...mediaQa.issues],
        ...(mediaQa.mediaProbe ? { mediaProbe: mediaQa.mediaProbe } : {}),
      };
      await this.checkpoints.saveQaReport(run.runId, combinedQa, 'independent-final-media-qa');
      if (!combinedQa.passed) throw new Error(`FINAL_MEDIA_QA_FAILED: ${combinedQa.issues.map(issue => issue.code).join(', ')}`);

      const artifact: ProductionFinalArtifact = {
        exportId: record.exportId,
        objectKey: record.objectKey,
        storageBackend: record.storageBackend,
        sha256: record.checksumSha256,
        fileSize: record.fileSize,
        durationSec: record.durationSec,
        width: record.width,
        height: record.height,
        fps: record.fps,
        audioCodec: record.audioCodec,
        createdAt: record.createdAt,
      };
      await this.checkpoints.recordFinalArtifact(run.runId, artifact, 'audio-aware-export-worker');
    } finally {
      await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }
}

export interface SceneArtifactReconciliationReport {
  inspected: number;
  linked: number;
  pending: number;
  missing: number;
  orphanCandidates: number;
}

/**
 * Reconciles the durable pre-upload journal against checkpoint authority and worker tasks.
 * This is deliberately non-destructive: orphan candidates are tagged for a later,
 * separately approved retention/GC pass; worker polling never deletes R2 objects.
 */
export async function reconcileProductionSceneArtifactJournal(
  checkpoints: ProductionCheckpointRepository,
  coordinator: DistributedProductionCoordinator,
  options: { orphanAfterMs?: number; now?: () => number } = {},
): Promise<SceneArtifactReconciliationReport> {
  const now = (options.now ?? Date.now)();
  const orphanAfterMs = Math.max(60 * 60 * 1000, options.orphanAfterMs ?? 24 * 60 * 60 * 1000);
  if (shouldUsePostgresArtifactStore()) {
    const pgRecords = await listPostgresSceneArtifactsForReconciliation(100);
    const report: SceneArtifactReconciliationReport = { inspected: pgRecords.length, linked: 0, pending: 0, missing: 0, orphanCandidates: 0 };
    for (const metadata of pgRecords) {
      if (metadata.metadata.reconcileState === 'deleted') continue;
      const run = await Promise.resolve(checkpoints.getRun(metadata.runId)).catch(() => null);
      if (!run) { report.pending += 1; continue; }
      const checkpoint = run.sceneCheckpoints[metadata.sceneId];
      const uri = `r2://${metadata.objectKey}`;
      if (checkpoint?.status === 'completed' && checkpoint.artifactHash === metadata.sha256 && checkpoint.artifactUri === uri) {
        report.linked += 1; continue;
      }
      const tasks = await coordinator.getTasksForParent(metadata.runId).catch(() => []);
      const task = tasks.find(item => item.sceneId === metadata.sceneId);
      if (task && (task.status === 'queued' || task.status === 'leased')) { report.pending += 1; continue; }
      const createdAt = Date.parse(metadata.createdAt);
      if (!Number.isFinite(createdAt) || now - createdAt < orphanAfterMs) { report.pending += 1; continue; }
      const head = await inspectR2Object(metadata.objectKey);
      if (!head.ok) { report.missing += 1; continue; }
      if (metadata.metadata.reconcileState !== 'orphan-candidate') {
        const updated = await markPostgresSceneArtifactOrphanCandidate(metadata.artifactId, new Date(now).toISOString());
        if (!updated) { report.pending += 1; continue; }
      }
      report.orphanCandidates += 1;
    }
    return report;
  }
  const records = await fsListServerRecordsByInFilter<Record<string, unknown>>(
    'serverProductionSceneArtifacts',
    'state',
    ['written', 'orphan-candidate'],
    100,
    'production-checkpoints',
  );
  const report: SceneArtifactReconciliationReport = { inspected: records.length, linked: 0, pending: 0, missing: 0, orphanCandidates: 0 };

  for (const record of records) {
    const metadata = record as Record<string, unknown> & {
      runId?: string; sceneId?: string; sha256?: string; objectKey?: string;
      state?: string; createdAt?: string; artifactUri?: string;
    };
    if (metadata.state === 'deleted') continue;
    if (!metadata.runId || !metadata.sceneId || !metadata.sha256 || !metadata.objectKey) {
      report.pending += 1;
      continue;
    }
    const run = await Promise.resolve(checkpoints.getRun(metadata.runId)).catch(() => null);
    if (!run) {
      report.pending += 1; // Never infer orphanhood while checkpoint storage is unavailable.
      continue;
    }
    const checkpoint = run.sceneCheckpoints[metadata.sceneId];
    const uri = `r2://${metadata.objectKey}`;
    if (checkpoint?.status === 'completed' && checkpoint.artifactHash === metadata.sha256 &&
        checkpoint.artifactUri === uri) {
      report.linked += 1;
      continue;
    }

    const tasks = await coordinator.getTasksForParent(metadata.runId).catch(() => []);
    const task = tasks.find(item => item.sceneId === metadata.sceneId);
    if (task && (task.status === 'queued' || task.status === 'leased')) {
      report.pending += 1;
      continue;
    }

    const createdAt = Date.parse(String(metadata.createdAt ?? ''));
    if (!Number.isFinite(createdAt) || now - createdAt < orphanAfterMs) {
      report.pending += 1;
      continue;
    }

    const head = await inspectR2Object(metadata.objectKey);
    if (!head.ok) {
      report.missing += 1;
      continue;
    }

    const docId = createHash('sha256').update(`${metadata.runId}:${metadata.sceneId}:${String(metadata.revisionHash ?? '')}:${metadata.sha256}`).digest('hex');
    const current = await fsGetServerRecord<Record<string, unknown>>('serverProductionSceneArtifacts', docId);
    if (!current || current.value.sha256 !== metadata.sha256 || current.value.objectKey !== metadata.objectKey) {
      report.pending += 1;
      continue;
    }
    if (current.value.state !== 'orphan-candidate' && current.value.state !== 'deleted') {
      const updated = {
        ...current.value,
        state: 'orphan-candidate',
        orphanedAt: new Date(now).toISOString(),
        updatedAt: new Date(now).toISOString(),
      };
      if (!await fsSaveServerRecordCAS('serverProductionSceneArtifacts', docId, updated, current.updateTime)) {
        report.pending += 1;
        continue;
      }
    }
    if (current.value.state === 'deleted') continue;
    report.orphanCandidates += 1;

    // Deletion is intentionally not automatic: the checkpoint and journal live in
    // separate Firestore documents, so a cross-document race-free GC needs a claim
    // protocol before physical deletion can be enabled.

  }
  return report;
}

export function createProductionOrchestrator(coordinator: DistributedProductionCoordinator): ProductionOrchestrator {
  return new ProductionOrchestrator(coordinator, createProductionCheckpointStore());
}

export function startProductionWorkerLoop(
  orchestrator: ProductionOrchestrator,
  options: {
    intervalMs?: number;
    concurrency?: number;
    workerId?: string;
    onWorkerState?: Parameters<ProductionOrchestrator['processNextScene']>[1] extends { onWorkerState?: infer F } ? F : never;
  } = {},
): { stop: () => void; drain: (timeoutMs?: number) => Promise<void>; tick: () => Promise<void> } {
  const intervalMs = Math.max(2_000, options.intervalMs ?? Number(process.env.PRODUCTION_WORKER_POLL_MS ?? 5_000));
  const maxIdleIntervalMs = Math.max(intervalMs * 6, 60_000);
  const concurrency = Math.max(1, Math.min(8, options.concurrency ?? Number(process.env.PRODUCTION_SCENE_WORKER_CONCURRENCY ?? 2)));
  const workerId = options.workerId ?? `${hostname()}-${process.pid}-${randomUUID().slice(0, 8)}`;
  let active = false;
  let stopped = false;
  let idleStreak = 0;
  let timer: NodeJS.Timeout | null = null;
  let lastJournalReconcileAt = 0;
  let activeTickPromise: Promise<void> | null = null;

  const scheduleNext = (delayMs: number) => {
    if (stopped) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void runScheduledTick();
    }, Math.max(1_000, Math.round(delayMs)));
    timer.unref?.();
  };

  const tick = async () => {
    if (active || stopped) return;
    const cooldownMs = getSubsystemCooldownRemainingMs('production-worker');
    if (cooldownMs > 0) return;
    active = true;
    const run = (async () => {
      try {
        const results = await Promise.all(
          Array.from({ length: concurrency }, (_, index) =>
            orchestrator.processNextScene(`${workerId}-${index}`, {
              isShuttingDown: () => stopped,
              onWorkerState: options.onWorkerState,
            }),
          ),
        );
        const processedAny = results.some(Boolean);
        if (!stopped) {
          await orchestrator.finalizeReadyRuns(`${workerId}-finalize`);
        }
        recordFirestoreSuccess('production-worker');
        if (processedAny) {
          idleStreak = 0;
        } else {
          idleStreak = Math.min(idleStreak + 1, 5);
        }
        const now = Date.now();
        if (!stopped && now - lastJournalReconcileAt >= 15 * 60 * 1000) {
          lastJournalReconcileAt = now;
          try {
            const report = await orchestrator.reconcileSceneArtifactJournal();
            if (report.orphanCandidates || report.missing) {
              console.info('Production scene artifact journal reconciled.', report);
            }
          } catch (error) {
            recordFirestoreFailure('production-checkpoints', error);
            console.warn('Production scene artifact journal reconciliation deferred.', {
              subsystem: 'production-checkpoints',
              error: error instanceof Error ? error.message.slice(0, 300) : String(error),
            });
          }
        }
      } catch (error) {
        const failure = recordFirestoreFailure('production-worker', error);
        console.warn('Production worker poll failed; backing off.', {
          subsystem: 'production-worker',
          isQuota: failure.isQuota,
          attempt: failure.attempt,
          backoffMs: failure.backoffMs,
          error: error instanceof Error ? error.message.slice(0, 400) : String(error),
        });
      } finally {
        active = false;
        activeTickPromise = null;
      }
    })();
    activeTickPromise = run;
    await run;
  };

  const runScheduledTick = async () => {
    if (stopped) return;
    const cooldownMs = getSubsystemCooldownRemainingMs('production-worker');
    if (cooldownMs > 0) {
      scheduleNext(cooldownMs + 1_000);
      return;
    }
    await tick();
    if (stopped) return;
    const afterCooldownMs = getSubsystemCooldownRemainingMs('production-worker');
    if (afterCooldownMs > 0) {
      scheduleNext(afterCooldownMs + 1_000);
      return;
    }
    const nextIdleDelay = idleStreak === 0
      ? intervalMs
      : Math.min(maxIdleIntervalMs, intervalMs * Math.pow(2, Math.min(idleStreak, 3)));
    scheduleNext(nextIdleDelay);
  };

  scheduleNext(2_000);
  const stop = () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    timer = null;
  };
  const drain = async (timeoutMs = 15_000) => {
    stop();
    if (!activeTickPromise) return;
    await Promise.race([
      activeTickPromise.catch(() => undefined),
      new Promise<void>(resolve => {
        const t = setTimeout(resolve, Math.max(500, timeoutMs));
        t.unref?.();
      }),
    ]);
  };
  return { stop, drain, tick };
}
