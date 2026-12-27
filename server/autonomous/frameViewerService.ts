import {
  buildFrameCheckpointR2Key,
  validatePngBuffer,
  type DurableFrameCheckpoint,
  type FrameCheckpointDbAdapter,
} from './frameCheckpointStore';
import {
  isValidRenderProfileId,
  resolveRenderProfile,
  type RenderProfileId,
} from './renderProfiles';

export class FrameViewerError extends Error {
  constructor(
    public readonly code: string,
    public readonly httpStatus: number,
    message: string,
  ) {
    super(message);
    this.name = 'FrameViewerError';
  }
}

export interface ResolvedShotFrameScope {
  profileId: RenderProfileId | null;
  profileHash: string | null;
  recoveredLegacyScope: boolean;
  recoveryReason?: string;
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

export interface VerifiedShotFramesListResult {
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

export interface VerifiedShotFrameBinaryResult {
  checkpoint: DurableFrameCheckpoint;
  profileId: RenderProfileId;
  profileHash: string;
  recoveredLegacyScope: boolean;
  buffer: Buffer;
  mimeType: 'image/png';
}

export type FrameR2Reader = (objectKey: string, maxBytes?: number) => Promise<{ body: Buffer } | null>;

/**
 * Resolves the authoritative (profileId, profileHash) scope for a shot's verified
 * frame checkpoints WITHOUT mutating `production_runs` during read requests.
 *
 * - Normal path: validates `run.renderProfileHash` (and cross-checks canonical hash
 *   against `run.renderProfile` when present).
 * - Safe legacy recovery path (e.g., `djob-afc7e4373e4bcf375bc17699` where
 *   `production_runs.render_profile` and `render_profile_hash` are NULL while
 *   `production_frame_checkpoints` contains verified frames):
 *   Recovers ONLY when `production_frame_checkpoints` for `(runId, sceneId, revisionHash)`
 *   yields EXACTLY ONE distinct `(profile_id, profile_hash)` pair whose `profile_id` is a
 *   valid profile and whose `profile_hash` matches the exact canonical SHA-256 config hash.
 *   Fails closed on ambiguity (>1 pairs) or non-canonical hash mismatch.
 */
export async function resolveAuthorizedShotFrameScope(input: {
  runId: string;
  sceneId: string;
  revisionHash: string;
  runRenderProfile?: RenderProfileId | string | null;
  runRenderProfileHash?: string | null;
  db: FrameCheckpointDbAdapter;
}): Promise<ResolvedShotFrameScope> {
  const runProfileRaw = typeof input.runRenderProfile === 'string' && input.runRenderProfile.trim().length > 0
    ? input.runRenderProfile.trim()
    : null;
  const runHashRaw = typeof input.runRenderProfileHash === 'string' && input.runRenderProfileHash.trim().length > 0
    ? input.runRenderProfileHash.trim()
    : null;

  if (runProfileRaw && !isValidRenderProfileId(runProfileRaw)) {
    throw new FrameViewerError(
      'FRAME_CHECKPOINT_PROFILE_INVALID',
      409,
      `Run "${input.runId}" has unrecognized render profile "${runProfileRaw}".`,
    );
  }
  const validatedRunProfile: RenderProfileId | null = runProfileRaw && isValidRenderProfileId(runProfileRaw)
    ? runProfileRaw
    : null;

  if (runHashRaw) {
    if (!/^[a-f0-9]{64}$/i.test(runHashRaw)) {
      throw new FrameViewerError(
        'FRAME_CHECKPOINT_PROFILE_HASH_INVALID',
        409,
        `Run "${input.runId}" has malformed render_profile_hash.`,
      );
    }
    if (validatedRunProfile) {
      const canonicalHash = resolveRenderProfile(validatedRunProfile).configHash;
      if (canonicalHash !== runHashRaw.toLowerCase()) {
        throw new FrameViewerError(
          'FRAME_CHECKPOINT_PROFILE_HASH_MISMATCH',
          409,
          `Run "${input.runId}" profile "${validatedRunProfile}" does not match canonical hash.`,
        );
      }
    }
    return {
      profileId: validatedRunProfile,
      profileHash: runHashRaw.toLowerCase(),
      recoveredLegacyScope: false,
    };
  }

  // Legacy recovery path: production_runs.render_profile_hash is NULL.
  // Never invent or guess a profile; inspect existing verified checkpoints for this exact (runId, sceneId, revisionHash).
  if (!input.db.listDistinctProfileScopes) {
    if (validatedRunProfile) {
      return {
        profileId: validatedRunProfile,
        profileHash: resolveRenderProfile(validatedRunProfile).configHash,
        recoveredLegacyScope: false,
      };
    }
    return {
      profileId: null,
      profileHash: null,
      recoveredLegacyScope: false,
    };
  }

  const distinctScopes = await input.db.listDistinctProfileScopes({
    runId: input.runId,
    sceneId: input.sceneId,
    revisionHash: input.revisionHash,
  });

  if (distinctScopes.length === 0) {
    if (validatedRunProfile) {
      return {
        profileId: validatedRunProfile,
        profileHash: resolveRenderProfile(validatedRunProfile).configHash,
        recoveredLegacyScope: false,
      };
    }
    return {
      profileId: null,
      profileHash: null,
      recoveredLegacyScope: false,
    };
  }

  if (distinctScopes.length > 1) {
    throw new FrameViewerError(
      'FRAME_CHECKPOINT_PROFILE_AMBIGUOUS',
      409,
      `Shot "${input.sceneId}" in run "${input.runId}" has checkpoints across ${distinctScopes.length} distinct render profiles while run metadata is unset; refusing ambiguous recovery.`,
    );
  }

  const sole = distinctScopes[0];
  if (!isValidRenderProfileId(sole.profileId)) {
    throw new FrameViewerError(
      'FRAME_CHECKPOINT_PROFILE_INVALID',
      409,
      `Legacy checkpoint scope uses unrecognized render profile "${sole.profileId}".`,
    );
  }
  if (validatedRunProfile && validatedRunProfile !== sole.profileId) {
    throw new FrameViewerError(
      'FRAME_CHECKPOINT_PROFILE_CONFLICT',
      409,
      `Run profile "${validatedRunProfile}" conflicts with verified checkpoint profile "${sole.profileId}".`,
    );
  }

  const canonical = resolveRenderProfile(sole.profileId);
  if (sole.profileHash.toLowerCase() !== canonical.configHash.toLowerCase()) {
    throw new FrameViewerError(
      'FRAME_CHECKPOINT_PROFILE_HASH_MISMATCH',
      409,
      `Checkpoint profile hash "${sole.profileHash.slice(0, 16)}" does not match canonical "${sole.profileId}" hash.`,
    );
  }

  return {
    profileId: sole.profileId,
    profileHash: canonical.configHash,
    recoveredLegacyScope: true,
    recoveryReason: `Safely resolved unambiguous legacy profile "${sole.profileId}" (${sole.frameCount} verified frame checkpoint(s)) with canonical SHA-256 verification.`,
  };
}

/**
 * Enforces strict R2 object key confinement so a tampered or cross-tenant key
 * can never be read through the verified frame viewer.
 */
export function assertFrameCheckpointR2KeyConfinement(input: {
  ownerUserId: string;
  runId: string;
  sceneId: string;
  revisionHash: string;
  profileHash: string;
  checkpoint: DurableFrameCheckpoint;
}): void {
  if (!input.checkpoint.r2ObjectKey || input.checkpoint.r2ObjectKey.includes('..') || input.checkpoint.r2ObjectKey.includes('\\')) {
    throw new FrameViewerError(
      'FRAME_R2_PATH_CONFINEMENT_VIOLATION',
      403,
      'Frame checkpoint object key failed path confinement check.',
    );
  }
  const expectedKey = buildFrameCheckpointR2Key({
    userId: input.ownerUserId,
    runId: input.runId,
    revisionHash: input.revisionHash,
    profileHash: input.profileHash,
    sceneId: input.sceneId,
    frameNumber: input.checkpoint.frameNumber,
    sha256: input.checkpoint.sha256,
  });
  if (input.checkpoint.r2ObjectKey !== expectedKey) {
    throw new FrameViewerError(
      'FRAME_R2_PATH_CONFINEMENT_VIOLATION',
      403,
      `Frame ${input.checkpoint.frameNumber} object key does not match canonical owner/run/revision/profile/scene confinement.`,
    );
  }
}

export async function listVerifiedShotFrames(input: {
  jobId: string;
  runId: string;
  ownerUserId: string;
  sceneId: string;
  revisionHash: string;
  runRenderProfile?: RenderProfileId | string | null;
  runRenderProfileHash?: string | null;
  db: FrameCheckpointDbAdapter;
}): Promise<VerifiedShotFramesListResult> {
  const scope = await resolveAuthorizedShotFrameScope({
    runId: input.runId,
    sceneId: input.sceneId,
    revisionHash: input.revisionHash,
    runRenderProfile: input.runRenderProfile,
    runRenderProfileHash: input.runRenderProfileHash,
    db: input.db,
  });

  if (!scope.profileHash) {
    return {
      jobId: input.jobId,
      runId: input.runId,
      sceneId: input.sceneId,
      revisionHash: input.revisionHash,
      profileId: scope.profileId,
      profileHash: null,
      recoveredLegacyScope: false,
      totalVerifiedFrames: 0,
      frames: [],
    };
  }

  const checkpoints = await input.db.listVerifiedFrames({
    runId: input.runId,
    sceneId: input.sceneId,
    revisionHash: input.revisionHash,
    profileHash: scope.profileHash,
  });

  const frames: VerifiedShotFrameSummary[] = checkpoints.map(cp => {
    assertFrameCheckpointR2KeyConfinement({
      ownerUserId: input.ownerUserId,
      runId: input.runId,
      sceneId: input.sceneId,
      revisionHash: input.revisionHash,
      profileHash: scope.profileHash!,
      checkpoint: cp,
    });
    return {
      frameNumber: cp.frameNumber,
      sha256: cp.sha256,
      byteLength: cp.byteLength,
      width: cp.width,
      height: cp.height,
      wallDurationMs: cp.wallDurationMs,
      cpuDurationMs: cp.cpuDurationMs,
      rssMb: cp.rssMb,
      workerId: cp.workerId,
      attempt: cp.attempt,
      verifiedAt: cp.verifiedAt,
      imageUrl: `/api/creative/production/jobs/${encodeURIComponent(input.jobId)}/scenes/${encodeURIComponent(input.sceneId)}/frames/${cp.frameNumber}`,
    };
  });

  return {
    jobId: input.jobId,
    runId: input.runId,
    sceneId: input.sceneId,
    revisionHash: input.revisionHash,
    profileId: scope.profileId ?? checkpoints[0]?.profileId ?? null,
    profileHash: scope.profileHash,
    recoveredLegacyScope: scope.recoveredLegacyScope,
    ...(scope.recoveryReason ? { recoveryReason: scope.recoveryReason } : {}),
    totalVerifiedFrames: frames.length,
    frames,
  };
}

export async function fetchVerifiedShotFramePng(input: {
  jobId: string;
  runId: string;
  ownerUserId: string;
  sceneId: string;
  revisionHash: string;
  frameNumber: number;
  runRenderProfile?: RenderProfileId | string | null;
  runRenderProfileHash?: string | null;
  db: FrameCheckpointDbAdapter;
  readR2Object: FrameR2Reader;
}): Promise<VerifiedShotFrameBinaryResult> {
  if (!Number.isInteger(input.frameNumber) || input.frameNumber < 1 || input.frameNumber > 100_000) {
    throw new FrameViewerError('INVALID_FRAME_NUMBER', 400, 'Frame number must be a positive integer.');
  }

  const scope = await resolveAuthorizedShotFrameScope({
    runId: input.runId,
    sceneId: input.sceneId,
    revisionHash: input.revisionHash,
    runRenderProfile: input.runRenderProfile,
    runRenderProfileHash: input.runRenderProfileHash,
    db: input.db,
  });

  if (!scope.profileHash) {
    throw new FrameViewerError('FRAME_CHECKPOINT_NOT_FOUND', 404, `No verified frame checkpoints exist for shot "${input.sceneId}".`);
  }

  let checkpoint: DurableFrameCheckpoint | null = null;
  if (input.db.getVerifiedFrame) {
    checkpoint = await input.db.getVerifiedFrame({
      runId: input.runId,
      sceneId: input.sceneId,
      revisionHash: input.revisionHash,
      profileHash: scope.profileHash,
      frameNumber: input.frameNumber,
    });
  } else {
    const all = await input.db.listVerifiedFrames({
      runId: input.runId,
      sceneId: input.sceneId,
      revisionHash: input.revisionHash,
      profileHash: scope.profileHash,
    });
    checkpoint = all.find(item => item.frameNumber === input.frameNumber) ?? null;
  }

  if (!checkpoint) {
    throw new FrameViewerError(
      'FRAME_CHECKPOINT_NOT_FOUND',
      404,
      `Verified frame ${input.frameNumber} not found for shot "${input.sceneId}".`,
    );
  }

  assertFrameCheckpointR2KeyConfinement({
    ownerUserId: input.ownerUserId,
    runId: input.runId,
    sceneId: input.sceneId,
    revisionHash: input.revisionHash,
    profileHash: scope.profileHash,
    checkpoint,
  });

  const obj = await input.readR2Object(checkpoint.r2ObjectKey, 64 * 1024 * 1024).catch(() => null);
  if (!obj?.body) {
    throw new FrameViewerError(
      'FRAME_ARTIFACT_MISSING_IN_R2',
      502,
      `Frame ${input.frameNumber} object is missing or unreadable in Cloudflare R2.`,
    );
  }

  let verifiedPng: ReturnType<typeof validatePngBuffer>;
  try {
    verifiedPng = validatePngBuffer(obj.body, checkpoint.width, checkpoint.height);
  } catch (err) {
    throw new FrameViewerError(
      'FRAME_ARTIFACT_INTEGRITY_FAILED',
      502,
      err instanceof Error ? err.message : 'Frame PNG failed signature/IHDR/IEND integrity check.',
    );
  }

  if (verifiedPng.byteLength !== checkpoint.byteLength || verifiedPng.sha256.toLowerCase() !== checkpoint.sha256.toLowerCase()) {
    throw new FrameViewerError(
      'FRAME_ARTIFACT_INTEGRITY_FAILED',
      502,
      `Frame ${input.frameNumber} checksum or size mismatch between R2 object and PostgreSQL checkpoint.`,
    );
  }

  return {
    checkpoint,
    profileId: scope.profileId ?? checkpoint.profileId,
    profileHash: scope.profileHash,
    recoveredLegacyScope: scope.recoveredLegacyScope,
    buffer: obj.body,
    mimeType: 'image/png',
  };
}
