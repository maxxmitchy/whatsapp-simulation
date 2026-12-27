import { computeIrSnapshotHash } from './boundedAutoCorrector';
import { ProductionIrSchema, type ProductionIr } from '../../src/lib/motion/engine/productionIr';
import type { QaReviewReport } from './independentQaReviewer';
import { fsGetServerRecord, fsListServerRecordsByInFilter, fsSaveServerRecordCAS } from '../exportFirestoreStore';
import { sanitizeProductionFailureMessage } from './productionObservability';
import { inspectR2Object, readR2Object, uploadR2Object } from '../r2';
import { isR2Configured } from '../exportJobs';
import {
  isPostgresDatabaseConfigured,
  resolveProductionBackends,
  shouldUseFirestoreProductionStore,
} from '../productionReadiness';
import { PostgresProductionCheckpointStore } from '../postgresStore';
import type { RenderFailureClass, RenderProfileId, SceneRenderTelemetrySnapshot } from './renderProfiles';
import type { ShotRenderManifest } from './frameCheckpointStore';

export { PostgresProductionCheckpointStore };

export type ProductionPipelineStage =
  | 'brief-compiled'
  | 'assets-resolved'
  | 'scenes-rendered'
  | 'audio-mixed'
  | 'qa-reviewed'
  | 'awaiting-approval'
  | 'failed'
  | 'approved'
  | 'cancelled';

export interface SceneCheckpoint {
  sceneId: string;
  status: 'pending' | 'completed' | 'invalidated' | 'failed';
  artifactHash?: string;
  artifactUri?: string;
  artifactByteLength?: number;
  updatedAt: string;
}

export interface CheckpointAuditEntry {
  seq: number;
  timestamp: string;
  actor: string;
  event: string;
  stage: ProductionPipelineStage;
  revisionHash: string;
  notes?: string;
}

export interface ProductionFinalArtifact {
  exportId: string;
  objectKey: string;
  storageBackend: 'r2' | 'local';
  sha256: string;
  fileSize: number;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  audioCodec: string | null;
  createdAt: string;
}

export interface ProductionRunRecord {
  runId: string;
  ownerUserId?: string;
  projectId: string;
  stage: ProductionPipelineStage;
  cancelled: boolean;
  revisionHash: string;
  approved: boolean;
  approvedBy?: string;
  approvedAt?: string;
  ir: ProductionIr;
  irObjectKey?: string;
  irStorageSha256?: string;
  sceneCheckpoints: Record<string, SceneCheckpoint>;
  history: CheckpointAuditEntry[];
  qaReport?: QaReviewReport;
  sceneQaReports?: Record<string, QaReviewReport>;
  exportJobId?: string;
  exportLeaseOwner?: string;
  exportLeaseExpiresAtMs?: number;
  finalArtifact?: ProductionFinalArtifact;
  errorMessage?: string;
  renderProfile?: RenderProfileId;
  renderProfileHash?: string;
  frameTelemetry?: Record<string, SceneRenderTelemetrySnapshot>;
  shotManifests?: Record<string, ShotRenderManifest>;
  lastFailureClass?: RenderFailureClass;
}

/** In-memory checkpoint store retained strictly for unit tests and local development. */
export class ProductionCheckpointStore {
  private readonly runs = new Map<string, ProductionRunRecord>();

  private assertMutable(run: ProductionRunRecord, operation: string): void {
    if (run.approved) {
      throw new Error(
        `APPROVED_OUTPUT_IMMUTABLE: Run "${run.runId}" was approved by "${run.approvedBy}" at ${run.approvedAt} and cannot be overwritten by "${operation}". Create a new revision fork instead.`,
      );
    }
  }

  private appendHistory(
    run: ProductionRunRecord,
    actor: string,
    event: string,
    notes?: string,
  ): void {
    run.history.push({
      seq: run.history.length + 1,
      timestamp: new Date().toISOString(),
      actor,
      event,
      stage: run.stage,
      revisionHash: run.revisionHash,
      notes,
    });
  }

  createRun(
    runId: string,
    ir: ProductionIr,
    actor = 'system',
    ownerUserId?: string,
    options?: { renderProfile?: RenderProfileId; renderProfileHash?: string },
  ): ProductionRunRecord {
    const now = new Date().toISOString();
    const clonedIr = JSON.parse(JSON.stringify(ir)) as ProductionIr;
    const revisionHash = computeIrSnapshotHash(clonedIr);
    const sceneCheckpoints: Record<string, SceneCheckpoint> = {};
    for (const scene of clonedIr.scenes) {
      sceneCheckpoints[scene.id] = { sceneId: scene.id, status: 'pending', updatedAt: now };
    }
    const record: ProductionRunRecord = {
      runId,
      ...(ownerUserId ? { ownerUserId } : {}),
      projectId: clonedIr.projectId,
      stage: 'brief-compiled',
      cancelled: false,
      revisionHash,
      approved: false,
      ...(options?.renderProfile ? { renderProfile: options.renderProfile } : {}),
      ...(options?.renderProfileHash ? { renderProfileHash: options.renderProfileHash } : {}),
      ir: clonedIr,
      sceneCheckpoints,
      history: [],
    };
    this.appendHistory(record, actor, 'run-created', `Initialized with ${clonedIr.scenes.length} scene(s).`);
    this.runs.set(runId, record);
    return this.getRun(runId)!;
  }

  getRun(runId: string): ProductionRunRecord | null {
    const found = this.runs.get(runId);
    return found ? (JSON.parse(JSON.stringify(found)) as ProductionRunRecord) : null;
  }

  saveStageCheckpoint(
    runId: string,
    stage: Exclude<ProductionPipelineStage, 'approved' | 'cancelled'>,
    updatedIr: ProductionIr,
    actor = 'pipeline',
    notes?: string,
  ): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, `saveStageCheckpoint(${stage})`);
    if (run.cancelled) {
      throw new Error(`RUN_CANCELLED: Cannot advance cancelled run "${runId}" without resuming first.`);
    }

    run.ir = JSON.parse(JSON.stringify(updatedIr)) as ProductionIr;
    run.revisionHash = computeIrSnapshotHash(run.ir);
    run.stage = stage;
    this.appendHistory(run, actor, `checkpoint:${stage}`, notes);
    return this.getRun(runId)!;
  }

  markSceneCompleted(runId: string, sceneId: string, artifactHash: string, actor = 'worker', artifactUri?: string, artifactByteLength?: number): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, `markSceneCompleted(${sceneId})`);
    if (run.cancelled) throw new Error('RUN_CANCELLED');
    const existing = run.sceneCheckpoints[sceneId];
    if (!existing) throw new Error(`SCENE_NOT_FOUND: ${sceneId}`);
    if (existing.status === 'completed') {
      const sameArtifact = existing.artifactHash === artifactHash &&
        (existing.artifactUri ?? '') === (artifactUri ?? '') &&
        (existing.artifactByteLength ?? null) === (Number.isSafeInteger(artifactByteLength) && artifactByteLength! > 0 ? artifactByteLength : null);
      if (sameArtifact) return this.getRun(runId)!;
      throw new Error(`SCENE_ARTIFACT_ALREADY_CHECKPOINTED: ${sceneId}`);
    }
    run.sceneCheckpoints[sceneId] = {
      sceneId,
      status: 'completed',
      artifactHash,
      ...(artifactUri ? { artifactUri } : {}),
      ...(Number.isSafeInteger(artifactByteLength) && artifactByteLength! > 0 ? { artifactByteLength } : {}),
      updatedAt: new Date().toISOString(),
    };
    this.appendHistory(run, actor, `scene-completed:${sceneId}`, `artifactHash=${artifactHash}`);
    return this.getRun(runId)!;
  }

  /**
   * Invalidates ONLY specific scenes for partial rerendering while keeping completed sibling scenes intact.
   */
  requestPartialSceneRerender(runId: string, sceneIds: string[], reason: string, actor = 'reviewer'): string[] {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'requestPartialSceneRerender');
    const now = new Date().toISOString();
    const invalidated: string[] = [];
    for (const id of sceneIds) {
      if (run.sceneCheckpoints[id]) {
        run.sceneCheckpoints[id] = { sceneId: id, status: 'invalidated', updatedAt: now };
        invalidated.push(id);
      }
    }
    run.stage = 'assets-resolved';
    this.appendHistory(run, actor, 'partial-rerender-requested', `${reason} (scenes: ${invalidated.join(', ')})`);
    return invalidated;
  }

  getScenesPendingRender(runId: string): string[] {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    return Object.values(run.sceneCheckpoints)
      .filter(sc => sc.status !== 'completed')
      .map(sc => sc.sceneId);
  }

  saveSceneQaReport(runId: string, sceneId: string, report: QaReviewReport, actor = 'scene-qa-worker'): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'saveSceneQaReport');
    if (run.cancelled) throw new Error('RUN_CANCELLED');
    if (!run.sceneCheckpoints[sceneId]) throw new Error(`SCENE_NOT_FOUND: ${sceneId}`);
    run.sceneQaReports ??= {};
    run.sceneQaReports[sceneId] = JSON.parse(JSON.stringify(report)) as QaReviewReport;
    this.appendHistory(run, actor, `scene-qa-reviewed:${sceneId}`, `passed=${report.passed}; score=${report.score}; issues=${report.issues.length}`);
    return this.getRun(runId)!;
  }

  saveQaReport(runId: string, report: QaReviewReport, actor = 'independent-qa'): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'saveQaReport');
    if (run.cancelled) throw new Error('RUN_CANCELLED');
    run.qaReport = JSON.parse(JSON.stringify(report)) as QaReviewReport;
    this.appendHistory(run, actor, 'independent-qa-reviewed', `passed=${report.passed}; score=${report.score}; issues=${report.issues.length}`);
    return this.getRun(runId)!;
  }

  saveRenderProfile(runId: string, profileId: RenderProfileId, profileHash: string, actor = 'orchestrator'): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'saveRenderProfile');
    if (run.renderProfile && (run.renderProfile !== profileId || (run.renderProfileHash && run.renderProfileHash !== profileHash))) {
      throw new Error(`RENDER_PROFILE_IMMUTABLE_CONFLICT: run ${runId} already locked to ${run.renderProfile}`);
    }
    run.renderProfile = profileId;
    run.renderProfileHash = profileHash;
    this.appendHistory(run, actor, 'render-profile-locked', `profile=${profileId}; hash=${profileHash.slice(0, 16)}`);
    return this.getRun(runId)!;
  }

  saveSceneTelemetry(runId: string, sceneId: string, telemetry: SceneRenderTelemetrySnapshot, manifest?: ShotRenderManifest): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    if (run.approved) return this.getRun(runId)!;
    run.frameTelemetry ??= {};
    run.frameTelemetry[sceneId] = JSON.parse(JSON.stringify(telemetry)) as SceneRenderTelemetrySnapshot;
    if (manifest) {
      run.shotManifests ??= {};
      run.shotManifests[sceneId] = JSON.parse(JSON.stringify(manifest)) as ShotRenderManifest;
    }
    return this.getRun(runId)!;
  }

  recordFailureClass(runId: string, failureClass: RenderFailureClass): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    run.lastFailureClass = failureClass;
    return this.getRun(runId)!;
  }

  claimFinalExport(runId: string, workerId: string, leaseDurationMs = 120_000): boolean {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'claimFinalExport');
    const now = Date.now();
    if (run.cancelled || run.stage === 'failed' || run.exportJobId || run.finalArtifact) return false;
    if (run.exportLeaseOwner && (run.exportLeaseExpiresAtMs ?? 0) > now && run.exportLeaseOwner !== workerId) return false;
    run.exportLeaseOwner = workerId;
    run.exportLeaseExpiresAtMs = now + Math.max(15_000, leaseDurationMs);
    this.appendHistory(run, workerId, 'final-export-lease-claimed', `expiresAtMs=${run.exportLeaseExpiresAtMs}`);
    return true;
  }

  renewFinalExportLease(runId: string, workerId: string, leaseDurationMs = 120_000): boolean {
    const run = this.runs.get(runId);
    if (!run || run.cancelled || run.stage === 'failed' || run.exportLeaseOwner !== workerId || (run.exportLeaseExpiresAtMs ?? 0) <= Date.now() || run.exportJobId) return false;
    run.exportLeaseExpiresAtMs = Date.now() + Math.max(15_000, leaseDurationMs);
    return true;
  }

  releaseFinalExportLease(runId: string, workerId: string): boolean {
    const run = this.runs.get(runId);
    if (!run || run.exportLeaseOwner !== workerId || run.exportJobId) return false;
    delete run.exportLeaseOwner;
    delete run.exportLeaseExpiresAtMs;
    this.appendHistory(run, workerId, 'final-export-lease-released');
    return true;
  }

  attachExportJob(runId: string, exportJobId: string, actor = 'production-orchestrator', workerId?: string): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'attachExportJob');
    if (run.cancelled || run.stage === 'failed') throw new Error('RUN_NOT_ACTIVE');
    if (run.exportJobId && run.exportJobId !== exportJobId) throw new Error('FINAL_EXPORT_JOB_ALREADY_ATTACHED');
    if (run.exportLeaseOwner && run.exportLeaseOwner !== workerId) throw new Error('FINAL_EXPORT_LEASE_NOT_OWNED');
    run.exportJobId = exportJobId;
    delete run.exportLeaseOwner; delete run.exportLeaseExpiresAtMs;
    run.stage = 'qa-reviewed';
    this.appendHistory(run, actor, 'final-audio-aware-export-queued', `exportJobId=${exportJobId}`);
    return this.getRun(runId)!;
  }

  recordFinalArtifact(runId: string, artifact: ProductionFinalArtifact, actor = 'export-worker'): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'recordFinalArtifact');
    if (run.cancelled || run.stage === 'failed') throw new Error('RUN_NOT_ACTIVE');
    if (run.finalArtifact) {
      if (run.finalArtifact.exportId === artifact.exportId && run.finalArtifact.sha256 === artifact.sha256) return this.getRun(runId)!;
      throw new Error('FINAL_ARTIFACT_ALREADY_RECORDED');
    }
    if (!run.qaReport?.passed) throw new Error('FINAL_ARTIFACT_REQUIRES_PASSED_QA');
    run.finalArtifact = JSON.parse(JSON.stringify(artifact)) as ProductionFinalArtifact;
    run.stage = 'awaiting-approval';
    this.appendHistory(run, actor, 'final-r2-artifact-persisted', `exportId=${artifact.exportId}; sha256=${artifact.sha256}`);
    return this.getRun(runId)!;
  }

  failRun(runId: string, message: string, actor = 'production-orchestrator'): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
    if (run.cancelled) throw new Error('RUN_CANCELLED');
    run.stage = 'failed';
    run.errorMessage = sanitizeProductionFailureMessage(message);
    this.appendHistory(run, actor, 'run-failed', run.errorMessage);
    return this.getRun(runId)!;
  }

  listRunsPendingFinalExport(): ProductionRunRecord[] {
    return [...this.runs.values()]
      .filter(run => !run.finalArtifact && !run.cancelled && run.stage !== 'failed' && Object.values(run.sceneCheckpoints).length > 0 && Object.values(run.sceneCheckpoints).every(scene => scene.status === 'completed'))
      .map(run => JSON.parse(JSON.stringify(run)) as ProductionRunRecord);
  }

  cancelRun(runId: string, actor = 'user', reason = 'User requested cancellation'): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'cancelRun');
    run.cancelled = true;
    run.stage = 'cancelled';
    delete run.exportLeaseOwner; delete run.exportLeaseExpiresAtMs;
    this.appendHistory(run, actor, 'run-cancelled', reason);
    return this.getRun(runId)!;
  }

  resumeRun(runId: string, actor = 'user'): { run: ProductionRunRecord; pendingSceneIds: string[] } {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'resumeRun');
    run.cancelled = false;
    const pendingSceneIds = Object.values(run.sceneCheckpoints)
      .filter(sc => sc.status !== 'completed')
      .map(sc => sc.sceneId);
    run.stage = pendingSceneIds.length > 0 ? 'assets-resolved' : 'scenes-rendered';
    this.appendHistory(run, actor, 'run-resumed', `Pending scenes: ${pendingSceneIds.length}`);
    return { run: this.getRun(runId)!, pendingSceneIds };
  }

  /**
   * Human approval permanently locks this revision against silent automated overwrites.
   */
  approveRun(runId: string, reviewerId: string, notes?: string): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'approveRun');
    if (!run.finalArtifact || run.stage !== 'awaiting-approval' || !run.qaReport?.passed) throw new Error('PRODUCTION_ARTIFACT_NOT_READY_FOR_APPROVAL');
    const now = new Date().toISOString();
    run.approved = true;
    run.approvedBy = reviewerId;
    run.approvedAt = now;
    run.stage = 'approved';
    run.ir.approvalState = {
      status: 'approved',
      approvedBy: reviewerId,
      approvedAt: now,
      lockedRevisionHash: run.revisionHash,
    };
    this.appendHistory(run, reviewerId, 'human-approved', notes ?? 'Revision approved and locked.');
    return this.getRun(runId)!;
  }

  rejectRunWithFeedback(runId: string, reviewerId: string, feedback: string, sceneIdsToRerender?: string[]): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'rejectRunWithFeedback');
    run.ir.approvalState = { status: 'rejected' };
    if (sceneIdsToRerender?.length) {
      for (const id of sceneIdsToRerender) {
        if (run.sceneCheckpoints[id]) {
          run.sceneCheckpoints[id] = {
            sceneId: id,
            status: 'invalidated',
            updatedAt: new Date().toISOString(),
          };
        }
      }
    }
    run.stage = 'assets-resolved';
    this.appendHistory(run, reviewerId, 'human-rejected', feedback);
    return this.getRun(runId)!;
  }

  /**
   * Explicitly forks an approved run into a new editable draft revision while preserving
   * the approved run and its audit history untouched.
   */
  forkApprovedRun(approvedRunId: string, newRunId: string, actor: string): ProductionRunRecord {
    const source = this.runs.get(approvedRunId);
    if (!source) throw new Error(`RUN_NOT_FOUND: ${approvedRunId}`);
    const forkedIr = JSON.parse(JSON.stringify(source.ir)) as ProductionIr;
    forkedIr.approvalState = { status: 'draft' };
    const created = this.createRun(newRunId, forkedIr, actor);
    const live = this.runs.get(newRunId)!;
    this.appendHistory(live, actor, 'forked-from-approved', `Forked from approved run "${approvedRunId}" (${source.revisionHash})`);
    return this.getRun(created.runId)!;
  }
}


/** Firestore-backed checkpoint repository for deployed workers; Firestore remains authoritative. */
export class FirestoreProductionCheckpointStore {
  private readonly collection = '/serverProductionCheckpoints';
  private readonly inlineIrLimitBytes = 600 * 1024;

  private async hydrateRun(stored: ProductionRunRecord): Promise<ProductionRunRecord> {
    if (stored.ir) return stored;
    if (!stored.irObjectKey || !stored.irStorageSha256) throw new Error('PRODUCTION_IR_CHECKPOINT_MISSING');
    const result = await readR2Object(stored.irObjectKey, 25 * 1024 * 1024);
    const ir = ProductionIrSchema.parse(JSON.parse(result.body.toString('utf8')));
    const hash = computeIrSnapshotHash(ir);
    if (hash !== stored.irStorageSha256) throw new Error('PRODUCTION_IR_CHECKPOINT_INTEGRITY_FAILED');
    return { ...stored, ir };
  }

  private async storeRun(run: ProductionRunRecord): Promise<Record<string, unknown>> {
    const bytes = Buffer.from(JSON.stringify(run.ir), 'utf8');
    if (bytes.length <= this.inlineIrLimitBytes) {
      const { irObjectKey: _irObjectKey, irStorageSha256: _irStorageSha256, ...inline } = run;
      return inline as unknown as Record<string, unknown>;
    }
    if (!isR2Configured()) throw new Error('PRODUCTION_IR_TOO_LARGE_REQUIRES_R2');
    const sha256 = computeIrSnapshotHash(run.ir);
    const owner = (run.ownerUserId ?? 'system').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'system';
    const runId = run.runId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'run';
    const objectKey = `users/${owner}/production/${runId}/checkpoint-ir/${sha256}.json`;
    await uploadR2Object(objectKey, bytes, 'application/json');
    const head = await inspectR2Object(objectKey);
    if (!head.ok || Number(head.headers.get('content-length') ?? 0) !== bytes.length) throw new Error('PRODUCTION_IR_CHECKPOINT_R2_VERIFICATION_FAILED');
    const { ir: _ir, ...metadata } = run;
    return { ...metadata, irObjectKey: objectKey, irStorageSha256: sha256 } as unknown as Record<string, unknown>;
  }

  async getRun(runId: string): Promise<ProductionRunRecord | null> {
    const stored = (await fsGetServerRecord<ProductionRunRecord>(this.collection, runId))?.value ?? null;
    return stored ? await this.hydrateRun(stored) : null;
  }
  async createRun(
    runId: string,
    ir: ProductionIr,
    actor = 'system',
    ownerUserId?: string,
    options?: { renderProfile?: RenderProfileId; renderProfileHash?: string },
  ): Promise<ProductionRunRecord> {
    const now = new Date().toISOString();
    const clonedIr = JSON.parse(JSON.stringify(ir)) as ProductionIr;
    const revisionHash = computeIrSnapshotHash(clonedIr);
    const sceneCheckpoints: Record<string, SceneCheckpoint> = {};
    for (const scene of clonedIr.scenes) sceneCheckpoints[scene.id] = { sceneId: scene.id, status: 'pending', updatedAt: now };
    const run: ProductionRunRecord = {
      runId, ...(ownerUserId ? { ownerUserId } : {}), projectId: clonedIr.projectId, stage: 'brief-compiled', cancelled: false,
      revisionHash, approved: false,
      ...(options?.renderProfile ? { renderProfile: options.renderProfile } : {}),
      ...(options?.renderProfileHash ? { renderProfileHash: options.renderProfileHash } : {}),
      ir: clonedIr, sceneCheckpoints,
      history: [{ seq: 1, timestamp: now, actor, event: 'run-created', stage: 'brief-compiled', revisionHash, notes: `Initialized with ${clonedIr.scenes.length} scene(s).` }],
    };
    const stored = await this.storeRun(run);
    if (!await fsSaveServerRecordCAS(this.collection, runId, stored, null)) throw new Error(`RUN_ALREADY_EXISTS: ${runId}`);
    return run;
  }
  async saveStageCheckpoint(runId: string, stage: Exclude<ProductionPipelineStage, 'approved' | 'cancelled'>, updatedIr: ProductionIr, actor = 'pipeline', notes?: string): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      run.ir = JSON.parse(JSON.stringify(updatedIr)) as ProductionIr;
      run.revisionHash = computeIrSnapshotHash(run.ir);
      run.stage = stage;
      return this.audit(run, actor, `checkpoint:${stage}`, notes);
    });
  }
  async markSceneCompleted(runId: string, sceneId: string, artifactHash: string, actor = 'worker', artifactUri?: string, artifactByteLength?: number): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      const existing = run.sceneCheckpoints[sceneId];
      if (!existing) throw new Error(`SCENE_NOT_FOUND: ${sceneId}`);
      if (existing.status === 'completed') {
        const sameArtifact = existing.artifactHash === artifactHash &&
          (existing.artifactUri ?? '') === (artifactUri ?? '') &&
          (existing.artifactByteLength ?? null) === (Number.isSafeInteger(artifactByteLength) && artifactByteLength! > 0 ? artifactByteLength : null);
        if (sameArtifact) return run;
        throw new Error(`SCENE_ARTIFACT_ALREADY_CHECKPOINTED: ${sceneId}`);
      }
      run.sceneCheckpoints[sceneId] = { sceneId, status: 'completed', artifactHash, ...(artifactUri ? { artifactUri } : {}), ...(Number.isSafeInteger(artifactByteLength) && artifactByteLength! > 0 ? { artifactByteLength } : {}), updatedAt: new Date().toISOString() };
      const checkpoints = Object.values(run.sceneCheckpoints);
      if (checkpoints.length > 0 && checkpoints.every(scene => scene.status === 'completed')) {
        run.stage = 'scenes-rendered';
      }
      return this.audit(run, actor, `scene-completed:${sceneId}`);
    });
  }
  async saveSceneQaReport(runId: string, sceneId: string, report: QaReviewReport, actor = 'scene-qa-worker'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      if (!run.sceneCheckpoints[sceneId]) throw new Error(`SCENE_NOT_FOUND: ${sceneId}`);
      run.sceneQaReports ??= {};
      run.sceneQaReports[sceneId] = JSON.parse(JSON.stringify(report)) as QaReviewReport;
      return this.audit(run, actor, `scene-qa-reviewed:${sceneId}`, `passed=${report.passed}; score=${report.score}; issues=${report.issues.length}`);
    });
  }
  async saveQaReport(runId: string, report: QaReviewReport, actor = 'independent-qa'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      run.qaReport = JSON.parse(JSON.stringify(report)) as QaReviewReport;
      return this.audit(run, actor, 'independent-qa-reviewed', `passed=${report.passed}; score=${report.score}; issues=${report.issues.length}`);
    });
  }
  async saveRenderProfile(runId: string, profileId: RenderProfileId, profileHash: string, actor = 'orchestrator'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.renderProfile && (run.renderProfile !== profileId || (run.renderProfileHash && run.renderProfileHash !== profileHash))) {
        throw new Error(`RENDER_PROFILE_IMMUTABLE_CONFLICT: run ${runId} already locked to ${run.renderProfile}`);
      }
      run.renderProfile = profileId;
      run.renderProfileHash = profileHash;
      return this.audit(run, actor, 'render-profile-locked', `profile=${profileId}; hash=${profileHash.slice(0, 16)}`);
    });
  }
  async saveSceneTelemetry(runId: string, sceneId: string, telemetry: SceneRenderTelemetrySnapshot, manifest?: ShotRenderManifest): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) return run;
      run.frameTelemetry ??= {};
      run.frameTelemetry[sceneId] = JSON.parse(JSON.stringify(telemetry)) as SceneRenderTelemetrySnapshot;
      if (manifest) {
        run.shotManifests ??= {};
        run.shotManifests[sceneId] = JSON.parse(JSON.stringify(manifest)) as ShotRenderManifest;
      }
      return run;
    });
  }
  async recordFailureClass(runId: string, failureClass: RenderFailureClass): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) return run;
      run.lastFailureClass = failureClass;
      return run;
    });
  }
  async claimFinalExport(runId: string, workerId: string, leaseDurationMs = 120_000): Promise<boolean> {
    let claimed = false;
    await this.mutate(runId, run => {
      claimed = false; // A failed CAS attempt must not leak a provisional claim into a retry.
      const now = Date.now();
      if (run.approved || run.cancelled || run.stage === 'failed' || run.exportJobId || run.finalArtifact) return run;
      if (run.exportLeaseOwner && (run.exportLeaseExpiresAtMs ?? 0) > now && run.exportLeaseOwner !== workerId) return run;
      run.exportLeaseOwner = workerId;
      run.exportLeaseExpiresAtMs = now + Math.max(15_000, leaseDurationMs);
      claimed = true;
      return this.audit(run, workerId, 'final-export-lease-claimed', `expiresAtMs=${run.exportLeaseExpiresAtMs}`);
    });
    return claimed;
  }
  async renewFinalExportLease(runId: string, workerId: string, leaseDurationMs = 120_000): Promise<boolean> {
    let renewed = false;
    await this.mutate(runId, run => {
      renewed = false; // Only the final CAS-winning mutation counts as a successful renewal.
      const now = Date.now();
      if (run.exportLeaseOwner !== workerId || (run.exportLeaseExpiresAtMs ?? 0) <= now || run.exportJobId || run.finalArtifact || run.cancelled || run.stage === 'failed') return run;
      run.exportLeaseExpiresAtMs = now + Math.max(15_000, leaseDurationMs);
      renewed = true;
      return run;
    });
    return renewed;
  }
  async releaseFinalExportLease(runId: string, workerId: string): Promise<boolean> {
    let released = false;
    await this.mutate(runId, run => {
      released = false; // A failed CAS attempt must not report a release that never committed.
      if (run.exportLeaseOwner !== workerId || run.exportJobId || run.cancelled || run.stage === 'failed') return run;
      delete run.exportLeaseOwner; delete run.exportLeaseExpiresAtMs;
      released = true;
      return this.audit(run, workerId, 'final-export-lease-released');
    });
    return released;
  }
  async attachExportJob(runId: string, exportJobId: string, actor = 'production-orchestrator', workerId?: string): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled || run.stage === 'failed') throw new Error('RUN_NOT_ACTIVE');
      if (run.exportJobId && run.exportJobId !== exportJobId) throw new Error('FINAL_EXPORT_JOB_ALREADY_ATTACHED');
      if (run.exportLeaseOwner && run.exportLeaseOwner !== workerId) throw new Error('FINAL_EXPORT_LEASE_NOT_OWNED');
      run.exportJobId = exportJobId; delete run.exportLeaseOwner; delete run.exportLeaseExpiresAtMs; run.stage = 'qa-reviewed';
      return this.audit(run, actor, 'final-audio-aware-export-queued', `exportJobId=${exportJobId}`);
    });
  }
  async recordFinalArtifact(runId: string, artifact: ProductionFinalArtifact, actor = 'export-worker'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled || run.stage === 'failed') throw new Error('RUN_NOT_ACTIVE');
      if (run.finalArtifact) {
        if (run.finalArtifact.exportId === artifact.exportId && run.finalArtifact.sha256 === artifact.sha256) return run;
        throw new Error('FINAL_ARTIFACT_ALREADY_RECORDED');
      }
      if (!run.qaReport?.passed) throw new Error('FINAL_ARTIFACT_REQUIRES_PASSED_QA');
      run.finalArtifact = JSON.parse(JSON.stringify(artifact)) as ProductionFinalArtifact;
      run.stage = 'awaiting-approval';
      return this.audit(run, actor, 'final-r2-artifact-persisted', `exportId=${artifact.exportId}; sha256=${artifact.sha256}`);
    });
  }
  async failRun(runId: string, message: string, actor = 'production-orchestrator'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      run.stage = 'failed'; run.errorMessage = sanitizeProductionFailureMessage(message);
      return this.audit(run, actor, 'run-failed', run.errorMessage);
    });
  }
  async requestPartialSceneRerender(runId: string, sceneIds: string[], reason: string, actor = 'reviewer'): Promise<string[]> {
    let invalidated: string[] = [];
    await this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      const now = new Date().toISOString(); invalidated = [];
      for (const id of sceneIds) if (run.sceneCheckpoints[id]) { run.sceneCheckpoints[id] = { sceneId: id, status: 'invalidated', updatedAt: now }; invalidated.push(id); }
      run.stage = 'assets-resolved';
      return this.audit(run, actor, 'partial-rerender-requested', `${reason} (scenes: ${invalidated.join(', ')})`);
    });
    return invalidated;
  }
  async getScenesPendingRender(runId: string): Promise<string[]> {
    const run = await this.getRun(runId); if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    return Object.values(run.sceneCheckpoints).filter(scene => scene.status !== 'completed').map(scene => scene.sceneId);
  }
  async listRunsPendingFinalExport(): Promise<ProductionRunRecord[]> {
    const stored = await fsListServerRecordsByInFilter<ProductionRunRecord>(
      this.collection,
      'stage',
      ['assets-resolved', 'scenes-rendered', 'audio-mixed', 'qa-reviewed'],
      25,
      'production-checkpoints',
    );
    const candidates = stored.filter(run => !run.finalArtifact && !run.cancelled && run.stage !== 'failed' && Object.values(run.sceneCheckpoints).length > 0 && Object.values(run.sceneCheckpoints).every(scene => scene.status === 'completed'));
    return await Promise.all(candidates.map(run => this.hydrateRun(run)));
  }

  async cancelRun(runId: string, actor = 'user', reason = 'User requested cancellation'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      run.cancelled = true; run.stage = 'cancelled';
      delete run.exportLeaseOwner; delete run.exportLeaseExpiresAtMs;
      return this.audit(run, actor, 'run-cancelled', reason);
    });
  }
  async approveRun(runId: string, reviewerId: string, notes?: string): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      if (!run.finalArtifact || run.stage !== 'awaiting-approval' || !run.qaReport?.passed) throw new Error('PRODUCTION_ARTIFACT_NOT_READY_FOR_APPROVAL');
      if (Object.values(run.sceneCheckpoints).some(scene => scene.status !== 'completed')) throw new Error('SCENES_NOT_COMPLETE');
      run.approved = true; run.stage = 'approved'; run.approvedBy = reviewerId; run.approvedAt = new Date().toISOString();
      run.ir.approvalState = { status: 'approved', approvedBy: reviewerId, approvedAt: run.approvedAt, lockedRevisionHash: run.revisionHash };
      return this.audit(run, reviewerId, 'run-approved', notes);
    });
  }
  private audit(run: ProductionRunRecord, actor: string, event: string, notes?: string): ProductionRunRecord {
    run.history.push({ seq: run.history.length + 1, timestamp: new Date().toISOString(), actor, event, stage: run.stage, revisionHash: run.revisionHash, notes });
    return run;
  }
  private async mutate(runId: string, update: (run: ProductionRunRecord) => ProductionRunRecord): Promise<ProductionRunRecord> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const current = await fsGetServerRecord<ProductionRunRecord>(this.collection, runId);
      if (!current) throw new Error(`RUN_NOT_FOUND: ${runId}`);
      const hydrated = await this.hydrateRun(current.value);
      const next = update(JSON.parse(JSON.stringify(hydrated)) as ProductionRunRecord);
      const stored = await this.storeRun(next);
      if (await fsSaveServerRecordCAS(this.collection, runId, stored, current.updateTime)) return next;
    }
    throw new Error('CHECKPOINT_CONCURRENT_MODIFICATION');
  }
}


/**
 * Selects durable checkpoint persistence for deployed runtimes.
 * The in-memory class remains available for deterministic unit tests, but is never
 * selected implicitly by production code.
 */
export function createProductionCheckpointStore():
  | ProductionCheckpointStore
  | FirestoreProductionCheckpointStore
  | PostgresProductionCheckpointStore {
  const resolved = resolveProductionBackends();
  if (resolved.checkpoints === 'postgres') {
    if (!isPostgresDatabaseConfigured()) {
      throw new Error('POSTGRES_DATABASE_URL_REQUIRED');
    }
    return new PostgresProductionCheckpointStore();
  }
  if (resolved.checkpoints === 'firestore' || shouldUseFirestoreProductionStore()) {
    return new FirestoreProductionCheckpointStore();
  }
  if (process.env.PRODUCTION_CHECKPOINT_BACKEND?.trim().toLowerCase() === 'memory') {
    return new ProductionCheckpointStore();
  }
  if (process.env.NODE_ENV === 'test') return new ProductionCheckpointStore();
  throw new Error('FIRESTORE_PRODUCTION_CHECKPOINT_REQUIRED');
}
