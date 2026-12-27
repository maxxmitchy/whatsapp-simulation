import { createHash } from 'node:crypto';
import type { RenderProfileId } from '../autonomous/renderProfiles';

export type FramePartitionStatus =
  | 'queued'
  | 'leased'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface FramePartitionRecord {
  partitionId: string;
  runId: string;
  sceneId: string;
  revisionHash: string;
  profileId: RenderProfileId;
  profileHash: string;
  partitionIndex: number;
  startFrame: number;
  endFrame: number;
  expectedFrameCount: number;
  verifiedFrameCount: number;
  status: FramePartitionStatus;
  workerId: string | null;
  leaseExpiresAtMs: number | null;
  attempt: number;
  maxAttempts: number;
  renderFailureCount: number;
  infraInterruptionCount: number;
  maxInfraInterruptions: number;
  nextEligibleAtMs: number | null;
  lastError?: string;
  version: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ShotAssemblyLeaseRecord {
  assemblyKey: string;
  runId: string;
  sceneId: string;
  revisionHash: string;
  profileHash: string;
  ownerWorkerId: string | null;
  leaseExpiresAtMs: number | null;
  status: 'idle' | 'assembling' | 'completed';
  artifactSha256?: string;
  version: number;
  updatedAtMs: number;
}

export interface FramePartitionBackingStore {
  getPartition(partitionId: string): Promise<FramePartitionRecord | null>;
  listPartitionsByScope(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
  }): Promise<FramePartitionRecord[]>;
  listClaimablePartitions(limit?: number): Promise<FramePartitionRecord[]>;
  savePartition(record: FramePartitionRecord, expectedVersion: number | null): Promise<boolean>;
  getAssemblyLease(assemblyKey: string): Promise<ShotAssemblyLeaseRecord | null>;
  saveAssemblyLease(record: ShotAssemblyLeaseRecord, expectedVersion: number | null): Promise<boolean>;
}

export interface DisjointFrameRangePlan {
  partitionIndex: number;
  partitionId: string;
  startFrame: number;
  endFrame: number;
  expectedFrameCount: number;
}

/**
 * Splits [startFrame, endFrame] into strictly disjoint, contiguous frame ranges.
 * Verifies every frame appears in exactly one partition with zero overlap and zero gaps.
 */
export function planDisjointFramePartitions(input: {
  runId: string;
  sceneId: string;
  revisionHash: string;
  profileHash: string;
  startFrame: number;
  endFrame: number;
  partitionSize: number;
}): DisjointFrameRangePlan[] {
  const start = Math.trunc(input.startFrame);
  const end = Math.trunc(input.endFrame);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 1 || end < start) {
    throw new Error(`INVALID_FRAME_PARTITION_RANGE: [${input.startFrame}, ${input.endFrame}]`);
  }
  const chunkSize = Math.max(1, Math.min(end - start + 1, Math.trunc(input.partitionSize)));
  const scopePrefix = createHash('sha256')
    .update(`${input.runId}:${input.sceneId}:${input.revisionHash}:${input.profileHash}`)
    .digest('hex')
    .slice(0, 16);

  const partitions: DisjointFrameRangePlan[] = [];
  let cursor = start;
  let index = 0;
  while (cursor <= end) {
    const rangeEnd = Math.min(end, cursor + chunkSize - 1);
    partitions.push({
      partitionIndex: index,
      partitionId: `fpart-${scopePrefix}-${String(index).padStart(3, '0')}-${cursor}-${rangeEnd}`,
      startFrame: cursor,
      endFrame: rangeEnd,
      expectedFrameCount: rangeEnd - cursor + 1,
    });
    cursor = rangeEnd + 1;
    index += 1;
  }

  // Self-check disjointness and exact coverage
  let covered = 0;
  let prevEnd = start - 1;
  for (const part of partitions) {
    if (part.startFrame !== prevEnd + 1) {
      throw new Error('FRAME_PARTITION_COVERAGE_GAP_OR_OVERLAP');
    }
    covered += part.expectedFrameCount;
    prevEnd = part.endFrame;
  }
  if (covered !== end - start + 1 || prevEnd !== end) {
    throw new Error('FRAME_PARTITION_COVERAGE_MISMATCH');
  }
  return partitions;
}

export class InMemoryFramePartitionStore implements FramePartitionBackingStore {
  private readonly partitions = new Map<string, FramePartitionRecord>();
  private readonly assemblies = new Map<string, ShotAssemblyLeaseRecord>();

  async getPartition(partitionId: string): Promise<FramePartitionRecord | null> {
    const found = this.partitions.get(partitionId);
    return found ? { ...found } : null;
  }

  async listPartitionsByScope(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
  }): Promise<FramePartitionRecord[]> {
    const out: FramePartitionRecord[] = [];
    for (const part of this.partitions.values()) {
      if (
        part.runId === scope.runId &&
        part.sceneId === scope.sceneId &&
        part.revisionHash === scope.revisionHash &&
        part.profileHash === scope.profileHash
      ) {
        out.push({ ...part });
      }
    }
    return out.sort((a, b) => a.partitionIndex - b.partitionIndex);
  }

  async listClaimablePartitions(limit = 50): Promise<FramePartitionRecord[]> {
    const out: FramePartitionRecord[] = [];
    for (const part of this.partitions.values()) {
      if (part.status === 'queued' || part.status === 'leased') {
        out.push({ ...part });
      }
    }
    return out
      .sort((a, b) => a.createdAtMs - b.createdAtMs || a.partitionIndex - b.partitionIndex)
      .slice(0, Math.max(1, limit));
  }

  async savePartition(record: FramePartitionRecord, expectedVersion: number | null): Promise<boolean> {
    const existing = this.partitions.get(record.partitionId);
    if (expectedVersion === null) {
      if (existing) return false;
    } else if (!existing || existing.version !== expectedVersion) {
      return false;
    }
    this.partitions.set(record.partitionId, { ...record, version: (expectedVersion ?? 0) + 1 });
    return true;
  }

  async getAssemblyLease(assemblyKey: string): Promise<ShotAssemblyLeaseRecord | null> {
    const found = this.assemblies.get(assemblyKey);
    return found ? { ...found } : null;
  }

  async saveAssemblyLease(record: ShotAssemblyLeaseRecord, expectedVersion: number | null): Promise<boolean> {
    const existing = this.assemblies.get(record.assemblyKey);
    if (expectedVersion === null) {
      if (existing) return false;
    } else if (!existing || existing.version !== expectedVersion) {
      return false;
    }
    this.assemblies.set(record.assemblyKey, { ...record, version: (expectedVersion ?? 0) + 1 });
    return true;
  }
}

export interface ShotPartitionProgressSummary {
  totalPartitions: number;
  queuedPartitions: number;
  leasedPartitions: number;
  completedPartitions: number;
  failedPartitions: number;
  totalExpectedFrames: number;
  totalVerifiedFrames: number;
  readyForFinalAssembly: boolean;
}

/**
 * Multi-worker frame-range partition coordinator:
 * - Splits any shot into disjoint frame partitions (e.g., 48 frames per partition)
 * - Atomic CAS lease claiming with stale-lease recovery
 * - Per-frame fencing check preventing two workers from committing the same frame concurrently
 * - Infrastructure interruptions (shutdown / expired lease) separated from render failures
 * - Single-winner CAS final MP4 assembly claim gated on 100% partition completion
 */
export class DistributedFramePartitionCoordinator {
  constructor(
    private readonly store: FramePartitionBackingStore = new InMemoryFramePartitionStore(),
    private readonly clock: () => number = () => Date.now(),
  ) {}

  static buildAssemblyKey(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
  }): string {
    return `assembly-${createHash('sha256')
      .update(`${scope.runId}:${scope.sceneId}:${scope.revisionHash}:${scope.profileHash}`)
      .digest('hex')
      .slice(0, 24)}`;
  }

  async initializeShotPartitions(input: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileId: RenderProfileId;
    profileHash: string;
    startFrame: number;
    endFrame: number;
    partitionSize: number;
    maxAttempts?: number;
    maxInfraInterruptions?: number;
  }): Promise<FramePartitionRecord[]> {
    const existing = await this.store.listPartitionsByScope(input);
    if (existing.length > 0) {
      return existing;
    }
    const plan = planDisjointFramePartitions(input);
    const now = this.clock();
    const maxAttempts = Math.max(1, Math.min(5, input.maxAttempts ?? 3));
    const maxInfraInterruptions = Math.max(1, Math.min(50, input.maxInfraInterruptions ?? 12));

    for (const part of plan) {
      const record: FramePartitionRecord = {
        partitionId: part.partitionId,
        runId: input.runId,
        sceneId: input.sceneId,
        revisionHash: input.revisionHash,
        profileId: input.profileId,
        profileHash: input.profileHash,
        partitionIndex: part.partitionIndex,
        startFrame: part.startFrame,
        endFrame: part.endFrame,
        expectedFrameCount: part.expectedFrameCount,
        verifiedFrameCount: 0,
        status: 'queued',
        workerId: null,
        leaseExpiresAtMs: null,
        attempt: 0,
        maxAttempts,
        renderFailureCount: 0,
        infraInterruptionCount: 0,
        maxInfraInterruptions,
        nextEligibleAtMs: null,
        version: 0,
        createdAtMs: now,
        updatedAtMs: now,
      };
      await this.store.savePartition(record, null);
    }
    return this.store.listPartitionsByScope(input);
  }

  async claimNextPartition(
    workerId: string,
    leaseDurationMs = 120_000,
    scopeFilter?: { runId: string; sceneId: string; revisionHash: string; profileHash: string },
  ): Promise<FramePartitionRecord | null> {
    const now = this.clock();
    const candidates = scopeFilter
      ? await this.store.listPartitionsByScope(scopeFilter)
      : await this.store.listClaimablePartitions(50);

    for (const candidate of candidates) {
      const isQueued = candidate.status === 'queued';
      const isStaleLease =
        candidate.status === 'leased' &&
        candidate.leaseExpiresAtMs !== null &&
        candidate.leaseExpiresAtMs <= now;
      if (!isQueued && !isStaleLease) continue;
      if (isQueued && candidate.nextEligibleAtMs !== null && candidate.nextEligibleAtMs > now) continue;

      const nextInfraCount = isStaleLease ? candidate.infraInterruptionCount + 1 : candidate.infraInterruptionCount;
      if (nextInfraCount > candidate.maxInfraInterruptions) {
        await this.store.savePartition(
          {
            ...candidate,
            status: 'failed',
            workerId: null,
            leaseExpiresAtMs: null,
            infraInterruptionCount: nextInfraCount,
            lastError: `Exceeded maxInfraInterruptions (${candidate.maxInfraInterruptions}) after repeated worker lease expirations.`,
            updatedAtMs: now,
          },
          candidate.version,
        );
        continue;
      }

      if (candidate.renderFailureCount >= candidate.maxAttempts) {
        await this.store.savePartition(
          {
            ...candidate,
            status: 'failed',
            workerId: null,
            leaseExpiresAtMs: null,
            lastError: `Exceeded maxAttempts (${candidate.maxAttempts}) due to render failures.`,
            updatedAtMs: now,
          },
          candidate.version,
        );
        continue;
      }

      const claimed: FramePartitionRecord = {
        ...candidate,
        status: 'leased',
        workerId,
        leaseExpiresAtMs: now + Math.max(5_000, leaseDurationMs),
        attempt: candidate.attempt + 1,
        infraInterruptionCount: nextInfraCount,
        nextEligibleAtMs: null,
        updatedAtMs: now,
      };
      const won = await this.store.savePartition(claimed, candidate.version);
      if (won) {
        return this.store.getPartition(candidate.partitionId);
      }
    }
    return null;
  }

  async renewPartitionLease(
    partitionId: string,
    workerId: string,
    leaseDurationMs = 120_000,
    verifiedFrameCount?: number,
  ): Promise<boolean> {
    const part = await this.store.getPartition(partitionId);
    const now = this.clock();
    if (!part || part.status !== 'leased' || part.workerId !== workerId) return false;
    if (part.leaseExpiresAtMs !== null && part.leaseExpiresAtMs <= now) return false;
    return this.store.savePartition(
      {
        ...part,
        leaseExpiresAtMs: now + Math.max(5_000, leaseDurationMs),
        verifiedFrameCount: typeof verifiedFrameCount === 'number'
          ? Math.max(part.verifiedFrameCount, Math.min(part.expectedFrameCount, Math.trunc(verifiedFrameCount)))
          : part.verifiedFrameCount,
        updatedAtMs: now,
      },
      part.version,
    );
  }

  /**
   * Strict per-frame fencing check before committing a rendered PNG into R2 / PostgreSQL.
   * Ensures two workers can never commit the same frame concurrently and rejects stale leases.
   */
  async assertFrameCommitOwnership(
    partitionId: string,
    workerId: string,
    frameNumber: number,
  ): Promise<FramePartitionRecord> {
    const part = await this.store.getPartition(partitionId);
    const now = this.clock();
    if (!part) throw new Error(`FRAME_PARTITION_NOT_FOUND: ${partitionId}`);
    if (part.status !== 'leased' || part.workerId !== workerId) {
      throw new Error(`FRAME_PARTITION_LEASE_NOT_OWNED: ${partitionId} owned by ${part.workerId ?? 'none'}, caller=${workerId}`);
    }
    if (part.leaseExpiresAtMs !== null && part.leaseExpiresAtMs <= now) {
      throw new Error(`FRAME_PARTITION_LEASE_EXPIRED: ${partitionId}`);
    }
    if (frameNumber < part.startFrame || frameNumber > part.endFrame) {
      throw new Error(`FRAME_PARTITION_RANGE_VIOLATION: frame ${frameNumber} outside [${part.startFrame}, ${part.endFrame}]`);
    }
    return part;
  }

  async completePartition(
    partitionId: string,
    workerId: string,
    verifiedFrameCount: number,
  ): Promise<boolean> {
    const part = await this.store.getPartition(partitionId);
    const now = this.clock();
    if (!part || part.status !== 'leased' || part.workerId !== workerId) return false;
    if (part.leaseExpiresAtMs !== null && part.leaseExpiresAtMs <= now) return false;
    if (verifiedFrameCount !== part.expectedFrameCount) {
      throw new Error(
        `FRAME_PARTITION_INCOMPLETE: expected ${part.expectedFrameCount} verified frames for [${part.startFrame}-${part.endFrame}], got ${verifiedFrameCount}`,
      );
    }
    return this.store.savePartition(
      {
        ...part,
        status: 'completed',
        verifiedFrameCount,
        leaseExpiresAtMs: null,
        updatedAtMs: now,
      },
      part.version,
    );
  }

  /**
   * Graceful worker shutdown release: returns partition to `queued` without burning
   * the genuine render failure budget and preserves verified frame progress.
   */
  async releasePartitionForShutdown(
    partitionId: string,
    workerId: string,
    verifiedFrameCount?: number,
    reason = 'Worker graceful shutdown release',
  ): Promise<boolean> {
    const part = await this.store.getPartition(partitionId);
    const now = this.clock();
    if (!part || part.status !== 'leased' || part.workerId !== workerId) return false;
    if (part.leaseExpiresAtMs !== null && part.leaseExpiresAtMs <= now) return false;
    const nextInfra = part.infraInterruptionCount + 1;
    const terminal = nextInfra > part.maxInfraInterruptions;
    return this.store.savePartition(
      {
        ...part,
        status: terminal ? 'failed' : 'queued',
        workerId: null,
        leaseExpiresAtMs: null,
        verifiedFrameCount: typeof verifiedFrameCount === 'number'
          ? Math.max(part.verifiedFrameCount, Math.min(part.expectedFrameCount, Math.trunc(verifiedFrameCount)))
          : part.verifiedFrameCount,
        infraInterruptionCount: nextInfra,
        nextEligibleAtMs: null,
        lastError: reason,
        updatedAtMs: now,
      },
      part.version,
    );
  }

  async failPartition(
    partitionId: string,
    workerId: string,
    errorMessage: string,
    options?: {
      consumesRenderAttemptBudget?: boolean;
      backoffMs?: number;
      forceTerminal?: boolean;
      verifiedFrameCount?: number;
    },
  ): Promise<boolean> {
    const part = await this.store.getPartition(partitionId);
    const now = this.clock();
    if (!part || part.status !== 'leased' || part.workerId !== workerId) return false;
    if (part.leaseExpiresAtMs !== null && part.leaseExpiresAtMs <= now) return false;

    const consumesRender = options?.consumesRenderAttemptBudget ?? true;
    const nextRenderFailures = consumesRender ? part.renderFailureCount + 1 : part.renderFailureCount;
    const nextInfra = consumesRender ? part.infraInterruptionCount : part.infraInterruptionCount + 1;
    const terminal =
      Boolean(options?.forceTerminal) ||
      nextRenderFailures >= part.maxAttempts ||
      nextInfra > part.maxInfraInterruptions;
    const backoffMs = Math.max(0, Math.min(5 * 60_000, Math.round(options?.backoffMs ?? 0)));

    return this.store.savePartition(
      {
        ...part,
        status: terminal ? 'failed' : 'queued',
        workerId: null,
        leaseExpiresAtMs: null,
        verifiedFrameCount: typeof options?.verifiedFrameCount === 'number'
          ? Math.max(part.verifiedFrameCount, Math.min(part.expectedFrameCount, Math.trunc(options.verifiedFrameCount)))
          : part.verifiedFrameCount,
        renderFailureCount: nextRenderFailures,
        infraInterruptionCount: nextInfra,
        nextEligibleAtMs: !terminal && backoffMs > 0 ? now + backoffMs : null,
        lastError: errorMessage.slice(0, 500),
        updatedAtMs: now,
      },
      part.version,
    );
  }

  async getShotPartitionSummary(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
  }): Promise<ShotPartitionProgressSummary> {
    const partitions = await this.store.listPartitionsByScope(scope);
    const queuedPartitions = partitions.filter(p => p.status === 'queued').length;
    const leasedPartitions = partitions.filter(p => p.status === 'leased').length;
    const completedPartitions = partitions.filter(p => p.status === 'completed').length;
    const failedPartitions = partitions.filter(p => p.status === 'failed').length;
    const totalExpectedFrames = partitions.reduce((sum, p) => sum + p.expectedFrameCount, 0);
    const totalVerifiedFrames = partitions.reduce((sum, p) => sum + p.verifiedFrameCount, 0);
    return {
      totalPartitions: partitions.length,
      queuedPartitions,
      leasedPartitions,
      completedPartitions,
      failedPartitions,
      totalExpectedFrames,
      totalVerifiedFrames,
      readyForFinalAssembly:
        partitions.length > 0 &&
        completedPartitions === partitions.length &&
        failedPartitions === 0 &&
        totalVerifiedFrames === totalExpectedFrames,
    };
  }

  /**
   * Single-winner CAS gate ensuring final MP4 assembly starts ONLY when every frame
   * partition in the shot is verified complete and at most one worker encodes the shot.
   */
  async tryClaimFinalAssembly(
    scope: { runId: string; sceneId: string; revisionHash: string; profileHash: string },
    workerId: string,
    leaseDurationMs = 300_000,
  ): Promise<boolean> {
    const summary = await this.getShotPartitionSummary(scope);
    if (!summary.readyForFinalAssembly) return false;

    const assemblyKey = DistributedFramePartitionCoordinator.buildAssemblyKey(scope);
    const now = this.clock();
    const existing = await this.store.getAssemblyLease(assemblyKey);
    if (!existing) {
      return this.store.saveAssemblyLease(
        {
          assemblyKey,
          runId: scope.runId,
          sceneId: scope.sceneId,
          revisionHash: scope.revisionHash,
          profileHash: scope.profileHash,
          ownerWorkerId: workerId,
          leaseExpiresAtMs: now + Math.max(30_000, leaseDurationMs),
          status: 'assembling',
          version: 0,
          updatedAtMs: now,
        },
        null,
      );
    }
    if (existing.status === 'completed') return false;
    const activeByOther =
      existing.status === 'assembling' &&
      existing.ownerWorkerId !== workerId &&
      existing.leaseExpiresAtMs !== null &&
      existing.leaseExpiresAtMs > now;
    if (activeByOther) return false;

    return this.store.saveAssemblyLease(
      {
        ...existing,
        ownerWorkerId: workerId,
        leaseExpiresAtMs: now + Math.max(30_000, leaseDurationMs),
        status: 'assembling',
        updatedAtMs: now,
      },
      existing.version,
    );
  }

  async completeFinalAssembly(
    scope: { runId: string; sceneId: string; revisionHash: string; profileHash: string },
    workerId: string,
    artifactSha256: string,
  ): Promise<boolean> {
    if (!/^[a-f0-9]{64}$/i.test(artifactSha256)) {
      throw new Error('FRAME_ASSEMBLY_ARTIFACT_SHA256_INVALID');
    }
    const assemblyKey = DistributedFramePartitionCoordinator.buildAssemblyKey(scope);
    const existing = await this.store.getAssemblyLease(assemblyKey);
    const now = this.clock();
    if (!existing || existing.status !== 'assembling' || existing.ownerWorkerId !== workerId) return false;
    if (existing.leaseExpiresAtMs !== null && existing.leaseExpiresAtMs <= now) return false;

    return this.store.saveAssemblyLease(
      {
        ...existing,
        status: 'completed',
        leaseExpiresAtMs: null,
        artifactSha256,
        updatedAtMs: now,
      },
      existing.version,
    );
  }
}
