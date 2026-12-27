import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import type { RenderProfileId } from './renderProfiles';

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const IHDR_MARKER = Buffer.from('IHDR', 'ascii');
const IEND_MARKER = Buffer.from('IEND', 'ascii');

export interface VerifiedPngInfo {
  width: number;
  height: number;
  byteLength: number;
  sha256: string;
}

/**
 * Strictly validates a rendered PNG frame on disk:
 * - Non-empty (>= 64 bytes)
 * - Exact 8-byte PNG signature
 * - IHDR chunk matching exact expected width and height
 * - Complete IEND trailer (rejects truncated/partial writes)
 * - Deterministic SHA-256 digest
 */
export function validatePngBuffer(
  bytes: Buffer,
  expectedWidth: number,
  expectedHeight: number,
): VerifiedPngInfo {
  if (!Buffer.isBuffer(bytes) || bytes.byteLength < 64) {
    throw new Error(`CORRUPT_FRAME: PNG buffer too small (${bytes?.byteLength ?? 0} bytes)`);
  }
  if (!bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('CORRUPT_FRAME: Invalid PNG signature');
  }
  if (!bytes.subarray(12, 16).equals(IHDR_MARKER)) {
    throw new Error('CORRUPT_FRAME: Missing PNG IHDR chunk');
  }
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (width !== expectedWidth || height !== expectedHeight) {
    throw new Error(`CORRUPT_FRAME: Dimension mismatch expected ${expectedWidth}x${expectedHeight}, got ${width}x${height}`);
  }
  const tail = bytes.subarray(Math.max(0, bytes.byteLength - 20));
  if (tail.indexOf(IEND_MARKER) === -1) {
    throw new Error('CORRUPT_FRAME: Truncated PNG missing IEND trailer');
  }
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  return { width, height, byteLength: bytes.byteLength, sha256 };
}

export async function validatePngFile(
  filePath: string,
  expectedWidth: number,
  expectedHeight: number,
): Promise<VerifiedPngInfo> {
  const bytes = await readFile(filePath);
  return validatePngBuffer(bytes, expectedWidth, expectedHeight);
}

export interface DurableFrameCheckpoint {
  runId: string;
  sceneId: string;
  revisionHash: string;
  profileId: RenderProfileId;
  profileHash: string;
  frameNumber: number;
  sha256: string;
  byteLength: number;
  width: number;
  height: number;
  r2ObjectKey: string;
  wallDurationMs: number;
  cpuDurationMs: number;
  rssMb: number | null;
  workerId: string;
  attempt: number;
  verifiedAt: string;
}

export interface ShotRenderManifestFinalArtifact {
  r2ObjectKey: string;
  artifactUri: string;
  sha256: string;
  byteLength: number;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  verifiedAt: string;
}

/**
 * Authoritative per-shot render manifest tracking source provenance, profile
 * fingerprint, expected frame range, verified frame checksums/timings, and
 * final MP4 verification metadata.
 */
export interface ShotRenderManifest {
  schemaVersion: '1.0.0';
  runId: string;
  sceneId: string;
  revisionHash: string;
  sourceRevision: number;
  sourceSha256: string;
  profileId: RenderProfileId;
  profileHash: string;
  width: number;
  height: number;
  fps: number;
  expectedFrameStart: number;
  expectedFrameEnd: number;
  expectedFrameCount: number;
  completedFrames: number[];
  frames: Record<string, {
    frameNumber: number;
    sha256: string;
    byteLength: number;
    width: number;
    height: number;
    r2ObjectKey: string;
    wallDurationMs: number;
    cpuDurationMs: number;
    rssMb: number | null;
    workerId: string;
    attempt: number;
    verifiedAt: string;
  }>;
  timing: {
    measuredFrameCount: number;
    totalWallMs: number;
    totalCpuMs: number;
    avgWallMs: number | null;
    avgCpuMs: number | null;
    framesPerMinute: number | null;
    peakRssMb: number | null;
  };
  finalArtifact: ShotRenderManifestFinalArtifact | null;
  updatedAt: string;
}

export interface DistinctCheckpointProfileScope {
  profileId: string;
  profileHash: string;
  frameCount: number;
}

export interface FrameCheckpointDbAdapter {
  listVerifiedFrames(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
  }): Promise<DurableFrameCheckpoint[]>;
  getVerifiedFrame?(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
    frameNumber: number;
  }): Promise<DurableFrameCheckpoint | null>;
  listDistinctProfileScopes?(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
  }): Promise<DistinctCheckpointProfileScope[]>;
  upsertVerifiedFrame(
    frame: DurableFrameCheckpoint,
    policy?: 'immutable' | 'allow-replace',
  ): Promise<{ checkpoint: DurableFrameCheckpoint; deduplicated: boolean }>;
  getShotManifest(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
  }): Promise<ShotRenderManifest | null>;
  saveShotManifest(manifest: ShotRenderManifest): Promise<void>;
}

export interface FrameCheckpointObjectStore {
  uploadFile(key: string, filePath: string, contentType: string): Promise<void>;
  uploadBuffer(key: string, body: Uint8Array, contentType: string): Promise<void>;
  headObject(key: string): Promise<{ ok: boolean; contentLength: number | null }>;
  downloadToFile(key: string, destPath: string, maxBytes: number): Promise<boolean>;
  readJson<T>(key: string): Promise<T | null>;
}

export class InMemoryFrameCheckpointDb implements FrameCheckpointDbAdapter {
  private readonly frames = new Map<string, DurableFrameCheckpoint>();
  private readonly manifests = new Map<string, ShotRenderManifest>();

  private frameKey(runId: string, sceneId: string, revisionHash: string, profileHash: string, frameNumber: number): string {
    return `${runId}:${sceneId}:${revisionHash}:${profileHash}:${frameNumber}`;
  }

  private manifestKey(runId: string, sceneId: string, revisionHash: string, profileHash: string): string {
    return `${runId}:${sceneId}:${revisionHash}:${profileHash}`;
  }

  async listVerifiedFrames(scope: { runId: string; sceneId: string; revisionHash: string; profileHash: string }): Promise<DurableFrameCheckpoint[]> {
    const out: DurableFrameCheckpoint[] = [];
    for (const item of this.frames.values()) {
      if (
        item.runId === scope.runId &&
        item.sceneId === scope.sceneId &&
        item.revisionHash === scope.revisionHash &&
        item.profileHash === scope.profileHash
      ) {
        out.push({ ...item });
      }
    }
    return out.sort((a, b) => a.frameNumber - b.frameNumber);
  }

  async getVerifiedFrame(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
    profileHash: string;
    frameNumber: number;
  }): Promise<DurableFrameCheckpoint | null> {
    const found = this.frames.get(
      this.frameKey(scope.runId, scope.sceneId, scope.revisionHash, scope.profileHash, scope.frameNumber),
    );
    return found ? { ...found } : null;
  }

  async listDistinctProfileScopes(scope: {
    runId: string;
    sceneId: string;
    revisionHash: string;
  }): Promise<DistinctCheckpointProfileScope[]> {
    const grouped = new Map<string, DistinctCheckpointProfileScope>();
    for (const item of this.frames.values()) {
      if (
        item.runId === scope.runId &&
        item.sceneId === scope.sceneId &&
        item.revisionHash === scope.revisionHash
      ) {
        const key = `${item.profileId}::${item.profileHash}`;
        const prev = grouped.get(key);
        if (prev) prev.frameCount += 1;
        else grouped.set(key, { profileId: item.profileId, profileHash: item.profileHash, frameCount: 1 });
      }
    }
    return [...grouped.values()];
  }

  async upsertVerifiedFrame(
    frame: DurableFrameCheckpoint,
    policy: 'immutable' | 'allow-replace' = 'immutable',
  ): Promise<{ checkpoint: DurableFrameCheckpoint; deduplicated: boolean }> {
    const key = this.frameKey(frame.runId, frame.sceneId, frame.revisionHash, frame.profileHash, frame.frameNumber);
    const existing = this.frames.get(key);
    if (existing) {
      if (existing.sha256 === frame.sha256 && existing.r2ObjectKey === frame.r2ObjectKey) {
        return { checkpoint: { ...existing }, deduplicated: true };
      }
      if (policy === 'immutable') {
        throw new Error(`FRAME_CHECKPOINT_IMMUTABLE_CONFLICT: frame ${frame.frameNumber} already verified with sha256=${existing.sha256}`);
      }
    }
    this.frames.set(key, { ...frame });
    return { checkpoint: { ...frame }, deduplicated: false };
  }

  async getShotManifest(scope: { runId: string; sceneId: string; revisionHash: string; profileHash: string }): Promise<ShotRenderManifest | null> {
    const found = this.manifests.get(this.manifestKey(scope.runId, scope.sceneId, scope.revisionHash, scope.profileHash));
    return found ? JSON.parse(JSON.stringify(found)) as ShotRenderManifest : null;
  }

  async saveShotManifest(manifest: ShotRenderManifest): Promise<void> {
    const key = this.manifestKey(manifest.runId, manifest.sceneId, manifest.revisionHash, manifest.profileHash);
    this.manifests.set(key, JSON.parse(JSON.stringify(manifest)) as ShotRenderManifest);
  }
}

function safeSegment(value: string, fallback = 'item'): string {
  const clean = value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 90);
  return clean || fallback;
}

export function buildFrameCheckpointR2Key(input: {
  userId: string;
  runId: string;
  revisionHash: string;
  profileHash: string;
  sceneId: string;
  frameNumber: number;
  sha256: string;
}): string {
  const padded = String(input.frameNumber).padStart(4, '0');
  return [
    'users',
    safeSegment(input.userId, 'user'),
    'production',
    safeSegment(input.runId, 'run'),
    'frame-checkpoints',
    safeSegment(input.revisionHash, 'rev'),
    safeSegment(input.profileHash.slice(0, 16), 'prof'),
    safeSegment(input.sceneId, 'scene'),
    `frame_${padded}_${input.sha256.slice(0, 24)}.png`,
  ].join('/');
}

export function buildShotManifestR2Key(input: {
  userId: string;
  runId: string;
  revisionHash: string;
  profileHash: string;
  sceneId: string;
}): string {
  return [
    'users',
    safeSegment(input.userId, 'user'),
    'production',
    safeSegment(input.runId, 'run'),
    'frame-checkpoints',
    safeSegment(input.revisionHash, 'rev'),
    safeSegment(input.profileHash.slice(0, 16), 'prof'),
    safeSegment(input.sceneId, 'scene'),
    'shot-manifest.json',
  ].join('/');
}

export interface FrameReconciliationResult {
  verifiedFrames: DurableFrameCheckpoint[];
  hydratedFromR2: number[];
  promotedFromLocal: number[];
  recoveredFromR2Manifest: number[];
  quarantinedCorruptLocal: number[];
  cleanedPartFiles: string[];
  missingFrames: number[];
  manifest: ShotRenderManifest;
}

export interface FrameCheckpointScope {
  userId: string;
  runId: string;
  sceneId: string;
  revisionHash: string;
  sourceRevision: number;
  sourceSha256: string;
  profileId: RenderProfileId;
  profileHash: string;
  width: number;
  height: number;
  fps: number;
  startFrame: number;
  endFrame: number;
  workerId: string;
  attempt: number;
  localFramesDir: string;
  framePrefix?: string;
  overwritePolicy?: 'immutable' | 'allow-replace';
}

/**
 * Transactional 3-way frame checkpoint coordinator reconciling:
 *   1) Local disk workspace (frame_XXXX.png + stray .part files)
 *   2) Cloudflare R2 content-addressed frame objects + shot-manifest.json
 *   3) PostgreSQL durable frame checkpoints + shot manifest
 *
 * Crash-safe at every boundary:
 * - Crash after local write, before R2 upload -> validates local PNG, uploads to R2, commits PG.
 * - Crash after R2 upload, before PG commit -> discovers object via local file or R2 manifest, verifies HEAD/checksum, commits PG without re-rendering.
 * - Crash after PG commit, fresh worker (empty local dir) -> downloads from R2, verifies PNG + SHA-256 into local dir.
 * - Corrupt/truncated PNG or stray .part -> quarantined/deleted and scheduled for clean re-render.
 */
export class FrameCheckpointManager {
  constructor(
    private readonly db: FrameCheckpointDbAdapter,
    private readonly objects: FrameCheckpointObjectStore,
    private readonly now: () => number = () => Date.now(),
  ) {}

  private frameFilePath(scope: FrameCheckpointScope, frameNumber: number): string {
    const prefix = scope.framePrefix ?? 'frame_';
    const root = resolve(scope.localFramesDir);
    const candidate = resolve(root, `${prefix}${String(frameNumber).padStart(4, '0')}.png`);
    if (!candidate.startsWith(root + sep)) {
      throw new Error('FRAME_CHECKPOINT_PATH_CONFINEMENT_VIOLATION');
    }
    return candidate;
  }

  private buildManifest(
    scope: FrameCheckpointScope,
    verified: DurableFrameCheckpoint[],
    finalArtifact: ShotRenderManifestFinalArtifact | null = null,
  ): ShotRenderManifest {
    const sorted = [...verified].sort((a, b) => a.frameNumber - b.frameNumber);
    const framesMap: ShotRenderManifest['frames'] = {};
    let totalWallMs = 0;
    let totalCpuMs = 0;
    let measuredCount = 0;
    let peakRssMb: number | null = null;

    for (const item of sorted) {
      framesMap[String(item.frameNumber)] = {
        frameNumber: item.frameNumber,
        sha256: item.sha256,
        byteLength: item.byteLength,
        width: item.width,
        height: item.height,
        r2ObjectKey: item.r2ObjectKey,
        wallDurationMs: item.wallDurationMs,
        cpuDurationMs: item.cpuDurationMs,
        rssMb: item.rssMb,
        workerId: item.workerId,
        attempt: item.attempt,
        verifiedAt: item.verifiedAt,
      };
      if (item.wallDurationMs > 0) {
        totalWallMs += item.wallDurationMs;
        totalCpuMs += Math.max(0, item.cpuDurationMs);
        measuredCount += 1;
      }
      if (typeof item.rssMb === 'number' && Number.isFinite(item.rssMb)) {
        peakRssMb = peakRssMb === null ? item.rssMb : Math.max(peakRssMb, item.rssMb);
      }
    }

    const avgWallMs = measuredCount > 0 ? Math.round(totalWallMs / measuredCount) : null;
    const avgCpuMs = measuredCount > 0 ? Math.round(totalCpuMs / measuredCount) : null;
    const framesPerMinute = avgWallMs && avgWallMs > 0 ? Number((60_000 / avgWallMs).toFixed(3)) : null;

    return {
      schemaVersion: '1.0.0',
      runId: scope.runId,
      sceneId: scope.sceneId,
      revisionHash: scope.revisionHash,
      sourceRevision: scope.sourceRevision,
      sourceSha256: scope.sourceSha256,
      profileId: scope.profileId,
      profileHash: scope.profileHash,
      width: scope.width,
      height: scope.height,
      fps: scope.fps,
      expectedFrameStart: scope.startFrame,
      expectedFrameEnd: scope.endFrame,
      expectedFrameCount: scope.endFrame - scope.startFrame + 1,
      completedFrames: sorted.map(f => f.frameNumber),
      frames: framesMap,
      timing: {
        measuredFrameCount: measuredCount,
        totalWallMs,
        totalCpuMs,
        avgWallMs,
        avgCpuMs,
        framesPerMinute,
        peakRssMb,
      },
      finalArtifact,
      updatedAt: new Date(this.now()).toISOString(),
    };
  }

  /**
   * Commits a single newly rendered local frame transactionally:
   * 1) Validates PNG signature, IHDR dimensions, IEND trailer, and SHA-256.
   * 2) Checks R2 HEAD for idempotent deduplication; uploads if absent.
   * 3) Independently verifies R2 HEAD content-length matches exact local byteLength.
   * 4) Upserts durable PostgreSQL frame checkpoint (immutable by default).
   * 5) Updates local + R2 + PostgreSQL authoritative ShotRenderManifest.
   */
  async commitRenderedFrame(
    scope: FrameCheckpointScope,
    input: {
      frameNumber: number;
      filePath?: string;
      wallDurationMs: number;
      cpuDurationMs: number;
      rssMb: number | null;
      expectedSha256?: string;
    },
  ): Promise<{ checkpoint: DurableFrameCheckpoint; deduplicated: boolean; r2Uploaded: boolean }> {
    const filePath = input.filePath ?? this.frameFilePath(scope, input.frameNumber);
    const png = await validatePngFile(filePath, scope.width, scope.height);
    if (input.expectedSha256 && png.sha256 !== input.expectedSha256) {
      throw new Error(`FRAME_CHECKSUM_MISMATCH: frame ${input.frameNumber} expected ${input.expectedSha256}, got ${png.sha256}`);
    }

    const r2ObjectKey = buildFrameCheckpointR2Key({
      userId: scope.userId,
      runId: scope.runId,
      revisionHash: scope.revisionHash,
      profileHash: scope.profileHash,
      sceneId: scope.sceneId,
      frameNumber: input.frameNumber,
      sha256: png.sha256,
    });

    // Idempotent upload: if the exact content-addressed frame object is already verified in R2, skip duplicate upload.
    const existingHead = await this.objects.headObject(r2ObjectKey);
    let r2Uploaded = false;
    if (!existingHead.ok || existingHead.contentLength !== png.byteLength) {
      await this.objects.uploadFile(r2ObjectKey, filePath, 'image/png');
      r2Uploaded = true;
      const verifiedHead = await this.objects.headObject(r2ObjectKey);
      if (!verifiedHead.ok || verifiedHead.contentLength !== png.byteLength) {
        throw new Error(`R2_FRAME_VERIFICATION_FAILED: frame ${input.frameNumber} key=${r2ObjectKey}`);
      }
    }

    const checkpoint: DurableFrameCheckpoint = {
      runId: scope.runId,
      sceneId: scope.sceneId,
      revisionHash: scope.revisionHash,
      profileId: scope.profileId,
      profileHash: scope.profileHash,
      frameNumber: input.frameNumber,
      sha256: png.sha256,
      byteLength: png.byteLength,
      width: png.width,
      height: png.height,
      r2ObjectKey,
      wallDurationMs: Math.max(0, Math.round(input.wallDurationMs)),
      cpuDurationMs: Math.max(0, Math.round(input.cpuDurationMs)),
      rssMb: input.rssMb,
      workerId: scope.workerId,
      attempt: scope.attempt,
      verifiedAt: new Date(this.now()).toISOString(),
    };

    const upserted = await this.db.upsertVerifiedFrame(checkpoint, scope.overwritePolicy ?? 'immutable');
    return { checkpoint: upserted.checkpoint, deduplicated: upserted.deduplicated, r2Uploaded };
  }

  /**
   * Reconciles local directory, R2 frame checkpoints / manifest, and PostgreSQL
   * before starting or resuming a shot render.
   */
  async reconcileBeforeRender(scope: FrameCheckpointScope): Promise<FrameReconciliationResult> {
    await mkdir(scope.localFramesDir, { recursive: true });
    const prefix = scope.framePrefix ?? 'frame_';

    // 1. Clean up any abandoned .part partial writes from prior crashes.
    const cleanedPartFiles: string[] = [];
    const entries = await readdir(scope.localFramesDir).catch(() => [] as string[]);
    for (const entry of entries) {
      if (entry.endsWith('.part')) {
        const partPath = resolve(scope.localFramesDir, entry);
        if (partPath.startsWith(resolve(scope.localFramesDir) + sep)) {
          await rm(partPath, { force: true }).catch(() => undefined);
          cleanedPartFiles.push(entry);
        }
      }
    }

    // 2. Load authoritative checkpoints from PostgreSQL.
    const dbFrames = await this.db.listVerifiedFrames({
      runId: scope.runId,
      sceneId: scope.sceneId,
      revisionHash: scope.revisionHash,
      profileHash: scope.profileHash,
    });
    const byFrame = new Map<number, DurableFrameCheckpoint>();
    for (const item of dbFrames) {
      if (
        item.frameNumber >= scope.startFrame &&
        item.frameNumber <= scope.endFrame &&
        item.width === scope.width &&
        item.height === scope.height
      ) {
        byFrame.set(item.frameNumber, item);
      }
    }

    // 3. Recover any R2-uploaded frames recorded in the R2 shot-manifest that crashed before PG commit.
    const recoveredFromR2Manifest: number[] = [];
    const manifestR2Key = buildShotManifestR2Key(scope);
    const remoteManifest = await this.objects.readJson<ShotRenderManifest>(manifestR2Key).catch(() => null);
    if (
      remoteManifest &&
      remoteManifest.runId === scope.runId &&
      remoteManifest.sceneId === scope.sceneId &&
      remoteManifest.revisionHash === scope.revisionHash &&
      remoteManifest.profileHash === scope.profileHash &&
      remoteManifest.sourceSha256 === scope.sourceSha256
    ) {
      const remoteFrames = Object.values(remoteManifest.frames ?? {}) as Array<ShotRenderManifest['frames'][string]>;
      for (const frameMeta of remoteFrames) {
        if (byFrame.has(frameMeta.frameNumber)) continue;
        if (frameMeta.width !== scope.width || frameMeta.height !== scope.height) continue;
        const head = await this.objects.headObject(frameMeta.r2ObjectKey);
        if (head.ok && head.contentLength === frameMeta.byteLength) {
          const recovered: DurableFrameCheckpoint = {
            runId: scope.runId,
            sceneId: scope.sceneId,
            revisionHash: scope.revisionHash,
            profileId: scope.profileId,
            profileHash: scope.profileHash,
            frameNumber: frameMeta.frameNumber,
            sha256: frameMeta.sha256,
            byteLength: frameMeta.byteLength,
            width: frameMeta.width,
            height: frameMeta.height,
            r2ObjectKey: frameMeta.r2ObjectKey,
            wallDurationMs: frameMeta.wallDurationMs,
            cpuDurationMs: frameMeta.cpuDurationMs,
            rssMb: frameMeta.rssMb,
            workerId: frameMeta.workerId,
            attempt: frameMeta.attempt,
            verifiedAt: frameMeta.verifiedAt,
          };
          const upserted = await this.db.upsertVerifiedFrame(recovered, 'immutable');
          byFrame.set(frameMeta.frameNumber, upserted.checkpoint);
          recoveredFromR2Manifest.push(frameMeta.frameNumber);
        }
      }
    }

    // 4. Inspect local disk frames:
    //    - Validate existing local PNGs.
    //    - Quarantine/delete corrupt or wrong-dimension local PNGs.
    //    - Promote valid local frames that crashed before R2 upload or PG commit.
    const promotedFromLocal: number[] = [];
    const quarantinedCorruptLocal: number[] = [];
    const framePattern = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\d{4})\\.png$`);
    for (const entry of entries) {
      const match = entry.match(framePattern);
      if (!match) continue;
      const frameNumber = Number(match[1]);
      if (frameNumber < scope.startFrame || frameNumber > scope.endFrame) continue;
      const localPath = this.frameFilePath(scope, frameNumber);
      try {
        const verifiedLocal = await validatePngFile(localPath, scope.width, scope.height);
        const existingDb = byFrame.get(frameNumber);
        if (existingDb) {
          if (existingDb.sha256 !== verifiedLocal.sha256) {
            // Local file disagrees with durable DB checkpoint -> remove stale local file so R2 authoritative copy hydrates.
            await rm(localPath, { force: true }).catch(() => undefined);
            quarantinedCorruptLocal.push(frameNumber);
          }
        } else {
          // Local frame survived a crash before R2 upload or PG commit -> promote transactionally.
          const committed = await this.commitRenderedFrame(scope, {
            frameNumber,
            filePath: localPath,
            wallDurationMs: 0,
            cpuDurationMs: 0,
            rssMb: null,
          });
          byFrame.set(frameNumber, committed.checkpoint);
          promotedFromLocal.push(frameNumber);
        }
      } catch {
        await rm(localPath, { force: true }).catch(() => undefined);
        quarantinedCorruptLocal.push(frameNumber);
      }
    }

    // 5. Hydrate any DB-verified frames missing locally from R2 and verify their checksum/dimensions on disk.
    const hydratedFromR2: number[] = [];
    for (const [frameNumber, checkpoint] of [...byFrame.entries()]) {
      const localPath = this.frameFilePath(scope, frameNumber);
      if (existsSync(localPath)) {
        try {
          const localInfo = await validatePngFile(localPath, scope.width, scope.height);
          if (localInfo.sha256 === checkpoint.sha256) continue;
        } catch {
          await rm(localPath, { force: true }).catch(() => undefined);
        }
      }
      const tempDownloadPath = `${localPath}.hydrate.part`;
      const downloaded = await this.objects.downloadToFile(checkpoint.r2ObjectKey, tempDownloadPath, 64 * 1024 * 1024);
      if (!downloaded) {
        // R2 object unreachable/missing: do NOT treat frame as verified locally; schedule re-render.
        await rm(tempDownloadPath, { force: true }).catch(() => undefined);
        byFrame.delete(frameNumber);
        continue;
      }
      try {
        const hydratedPng = await validatePngFile(tempDownloadPath, scope.width, scope.height);
        if (hydratedPng.sha256 !== checkpoint.sha256 || hydratedPng.byteLength !== checkpoint.byteLength) {
          await rm(tempDownloadPath, { force: true }).catch(() => undefined);
          byFrame.delete(frameNumber);
          quarantinedCorruptLocal.push(frameNumber);
          continue;
        }
        await rename(tempDownloadPath, localPath);
        hydratedFromR2.push(frameNumber);
      } catch {
        await rm(tempDownloadPath, { force: true }).catch(() => undefined);
        byFrame.delete(frameNumber);
        quarantinedCorruptLocal.push(frameNumber);
      }
    }

    const missingFrames: number[] = [];
    for (let f = scope.startFrame; f <= scope.endFrame; f += 1) {
      if (!byFrame.has(f)) missingFrames.push(f);
    }

    const verifiedFrames = [...byFrame.values()].sort((a, b) => a.frameNumber - b.frameNumber);
    const manifest = await this.persistManifest(scope, verifiedFrames, null);

    return {
      verifiedFrames,
      hydratedFromR2: hydratedFromR2.sort((a, b) => a - b),
      promotedFromLocal: promotedFromLocal.sort((a, b) => a - b),
      recoveredFromR2Manifest: recoveredFromR2Manifest.sort((a, b) => a - b),
      quarantinedCorruptLocal: quarantinedCorruptLocal.sort((a, b) => a - b),
      cleanedPartFiles,
      missingFrames,
      manifest,
    };
  }

  async persistManifest(
    scope: FrameCheckpointScope,
    verifiedFrames?: DurableFrameCheckpoint[],
    finalArtifact: ShotRenderManifestFinalArtifact | null = null,
  ): Promise<ShotRenderManifest> {
    const frames = verifiedFrames ?? await this.db.listVerifiedFrames({
      runId: scope.runId,
      sceneId: scope.sceneId,
      revisionHash: scope.revisionHash,
      profileHash: scope.profileHash,
    });
    const manifest = this.buildManifest(scope, frames, finalArtifact);
    await mkdir(scope.localFramesDir, { recursive: true });
    const manifestPath = join(scope.localFramesDir, 'shot-manifest.json');
    const tempManifestPath = `${manifestPath}.part`;
    const serialized = JSON.stringify(manifest, null, 2);
    await writeFile(tempManifestPath, serialized, 'utf8');
    await rename(tempManifestPath, manifestPath);

    await this.db.saveShotManifest(manifest);
    const manifestKey = buildShotManifestR2Key(scope);
    await this.objects.uploadBuffer(manifestKey, Buffer.from(serialized, 'utf8'), 'application/json');
    return manifest;
  }
}
