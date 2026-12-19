import { computeIrSnapshotHash } from './boundedAutoCorrector';
import type { ProductionIr } from '../../src/lib/motion/engine/productionIr';
import { fsGetServerRecord, fsSaveServerRecordCAS } from '../exportFirestoreStore';

export type ProductionPipelineStage =
  | 'brief-compiled'
  | 'assets-resolved'
  | 'scenes-rendered'
  | 'audio-mixed'
  | 'qa-reviewed'
  | 'awaiting-approval'
  | 'approved'
  | 'cancelled';

export interface SceneCheckpoint {
  sceneId: string;
  status: 'pending' | 'completed' | 'invalidated' | 'failed';
  artifactHash?: string;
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

export interface ProductionRunRecord {
  runId: string;
  projectId: string;
  stage: ProductionPipelineStage;
  cancelled: boolean;
  revisionHash: string;
  approved: boolean;
  approvedBy?: string;
  approvedAt?: string;
  ir: ProductionIr;
  sceneCheckpoints: Record<string, SceneCheckpoint>;
  history: CheckpointAuditEntry[];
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

  createRun(runId: string, ir: ProductionIr, actor = 'system'): ProductionRunRecord {
    const now = new Date().toISOString();
    const clonedIr = JSON.parse(JSON.stringify(ir)) as ProductionIr;
    const revisionHash = computeIrSnapshotHash(clonedIr);
    const sceneCheckpoints: Record<string, SceneCheckpoint> = {};
    for (const scene of clonedIr.scenes) {
      sceneCheckpoints[scene.id] = { sceneId: scene.id, status: 'pending', updatedAt: now };
    }
    const record: ProductionRunRecord = {
      runId,
      projectId: clonedIr.projectId,
      stage: 'brief-compiled',
      cancelled: false,
      revisionHash,
      approved: false,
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

  markSceneCompleted(runId: string, sceneId: string, artifactHash: string, actor = 'worker'): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, `markSceneCompleted(${sceneId})`);
    run.sceneCheckpoints[sceneId] = {
      sceneId,
      status: 'completed',
      artifactHash,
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

  cancelRun(runId: string, actor = 'user', reason = 'User requested cancellation'): ProductionRunRecord {
    const run = this.runs.get(runId);
    if (!run) throw new Error(`RUN_NOT_FOUND: ${runId}`);
    this.assertMutable(run, 'cancelRun');
    run.cancelled = true;
    run.stage = 'cancelled';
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
  private readonly collection = 'serverProductionCheckpoints';
  async getRun(runId: string): Promise<ProductionRunRecord | null> {
    return (await fsGetServerRecord<ProductionRunRecord>(this.collection, runId))?.value ?? null;
  }
  async createRun(runId: string, ir: ProductionIr, actor = 'system'): Promise<ProductionRunRecord> {
    const now = new Date().toISOString();
    const clonedIr = JSON.parse(JSON.stringify(ir)) as ProductionIr;
    const revisionHash = computeIrSnapshotHash(clonedIr);
    const sceneCheckpoints: Record<string, SceneCheckpoint> = {};
    for (const scene of clonedIr.scenes) sceneCheckpoints[scene.id] = { sceneId: scene.id, status: 'pending', updatedAt: now };
    const run: ProductionRunRecord = {
      runId, projectId: clonedIr.projectId, stage: 'brief-compiled', cancelled: false,
      revisionHash, approved: false, ir: clonedIr, sceneCheckpoints,
      history: [{ seq: 1, timestamp: now, actor, event: 'run-created', stage: 'brief-compiled', revisionHash, notes: `Initialized with ${clonedIr.scenes.length} scene(s).` }],
    };
    if (!await fsSaveServerRecordCAS(this.collection, runId, run as unknown as Record<string, unknown>, null)) throw new Error(`RUN_ALREADY_EXISTS: ${runId}`);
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
  async markSceneCompleted(runId: string, sceneId: string, artifactHash: string, actor = 'worker'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      if (!run.sceneCheckpoints[sceneId]) throw new Error(`SCENE_NOT_FOUND: ${sceneId}`);
      run.sceneCheckpoints[sceneId] = { sceneId, status: 'completed', artifactHash, updatedAt: new Date().toISOString() };
      return this.audit(run, actor, `scene-completed:${sceneId}`);
    });
  }
  async cancelRun(runId: string, actor = 'user', reason = 'User requested cancellation'): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.approved) throw new Error('APPROVED_OUTPUT_IMMUTABLE');
      run.cancelled = true; run.stage = 'cancelled';
      return this.audit(run, actor, 'run-cancelled', reason);
    });
  }
  async approveRun(runId: string, reviewerId: string, notes?: string): Promise<ProductionRunRecord> {
    return this.mutate(runId, run => {
      if (run.cancelled) throw new Error('RUN_CANCELLED');
      if (Object.values(run.sceneCheckpoints).some(scene => scene.status !== 'completed')) throw new Error('SCENES_NOT_COMPLETE');
      run.approved = true; run.stage = 'approved'; run.approvedBy = reviewerId; run.approvedAt = new Date().toISOString();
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
      const next = update(JSON.parse(JSON.stringify(current.value)) as ProductionRunRecord);
      if (await fsSaveServerRecordCAS(this.collection, runId, next as unknown as Record<string, unknown>, current.updateTime)) return next;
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
  | FirestoreProductionCheckpointStore {
  const explicit = process.env.PRODUCTION_CHECKPOINT_BACKEND?.trim().toLowerCase();
  if (explicit === 'memory') {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('IN_MEMORY_PRODUCTION_CHECKPOINTS_FORBIDDEN');
    }
    return new ProductionCheckpointStore();
  }
  if (explicit === 'firestore' || process.env.NODE_ENV === 'production') {
    return new FirestoreProductionCheckpointStore();
  }
  if (process.env.NODE_ENV === 'test') return new ProductionCheckpointStore();
  throw new Error('FIRESTORE_PRODUCTION_CHECKPOINT_REQUIRED');
}
