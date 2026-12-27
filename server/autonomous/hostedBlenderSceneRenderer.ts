import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import type { ProductionIr } from '../../src/lib/motion/engine/productionIr';
import { downloadR2ObjectToFile, inspectR2Object, readR2Object, uploadR2File, uploadR2Object } from '../r2';
import { isR2Configured } from '../exportJobs';
import { isPostgresDatabaseConfigured, shouldUsePostgresProductionStore } from '../productionReadiness';
import { PostgresFrameCheckpointDb } from '../postgresStore';
import {
  assertProfileAllowedForProductionJob,
  buildSceneTelemetrySnapshot,
  classifyRenderFailure,
  computeAdaptivePerFrameStallThresholdMs,
  probeWorkerHardwareProfile,
  resolveEffectiveShotTimeoutMs,
  resolveRenderProfile,
  type FrameTelemetrySample,
  type RenderFailureClass,
  type RenderProfileId,
  type SceneRenderTelemetrySnapshot,
} from './renderProfiles';
import {
  FrameCheckpointManager,
  InMemoryFrameCheckpointDb,
  validatePngFile,
  type FrameCheckpointObjectStore,
  type FrameCheckpointScope,
  type ShotRenderManifest,
} from './frameCheckpointStore';
import {
  LAST_BROADCAST_BLEND_BYTE_LENGTH,
  LAST_BROADCAST_BLEND_OBJECT_KEY,
  LAST_BROADCAST_BLEND_SHA256,
  LAST_BROADCAST_BLENDER_VERSION,
  LAST_BROADCAST_HOSTED_SCENE_ID,
  LAST_BROADCAST_SCENE_REVISION,
  LAST_BROADCAST_SHOTS,
  type LastBroadcastBlenderInspectionManifest,
  type LastBroadcastInspectedShot,
  type LastBroadcastSourceStatus,
} from '../../src/lib/motion/lastBroadcastProduction';

export const LAST_BROADCAST_BLEND_SOURCE = {
  projectId: LAST_BROADCAST_HOSTED_SCENE_ID,
  revision: LAST_BROADCAST_SCENE_REVISION,
  blenderVersion: LAST_BROADCAST_BLENDER_VERSION,
  objectKey: LAST_BROADCAST_BLEND_OBJECT_KEY,
  sha256: LAST_BROADCAST_BLEND_SHA256,
  byteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH,
} as const;

export const LAST_BROADCAST_INSPECTION_R2_PREFIX = 'production-sources/the-last-broadcast/revision-10/inspection';
export const LAST_BROADCAST_INSPECTION_MANIFEST_KEY = `${LAST_BROADCAST_INSPECTION_R2_PREFIX}/manifest.json`;

export interface HostedBlenderShotMetadata {
  version: 1;
  shotId: string;
  index: number;
  camera: string;
  startFrame: number;
  endFrame: number;
  fps: number;
  hostedSceneProjectId: string;
  hostedSceneRevision: number;
  hostedSceneObjectKey: string;
  hostedSceneSha256: string;
  hostedSceneByteLength: number;
}

function getInspectionCacheDir(): string {
  const configured = process.env.LAST_BROADCAST_CACHE_DIR?.trim();
  return configured ? resolve(configured) : join(tmpdir(), 'last-broadcast-inspection-cache');
}

function getInspectScriptPath(): string {
  return resolve(process.cwd(), 'scripts', 'inspect-last-broadcast-blend.py');
}

function probeBinaryVersion(binary: string, args: string[]): Promise<{ available: boolean; version: string | null }> {
  return new Promise(resolvePromise => {
    const child = spawn(binary, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    let stdout = '';
    let settled = false;
    const finish = (available: boolean, version: string | null) => {
      if (settled) return;
      settled = true;
      resolvePromise({ available, version });
    };
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish(false, null);
    }, 30_000);
    timer.unref?.();
    child.stdout?.on('data', chunk => {
      stdout += chunk.toString('utf8');
    });
    child.once('error', () => {
      clearTimeout(timer);
      finish(false, null);
    });
    child.once('close', code => {
      clearTimeout(timer);
      const firstLine = stdout.split(/\r?\n/).find(line => line.trim().length > 0)?.trim() ?? null;
      finish(code === 0, code === 0 ? firstLine : null);
    });
  });
}

export async function getLastBroadcastRuntimeCapabilities(): Promise<{
  r2Configured: boolean;
  blenderAvailable: boolean;
  blenderVersion: string | null;
  ffmpegAvailable: boolean;
  geminiRequired: false;
}> {
  const [blenderProbe, ffmpegProbe] = await Promise.all([
    probeBinaryVersion(process.env.BLENDER_BINARY || 'blender', ['--version']),
    probeBinaryVersion(process.env.FFMPEG_BINARY || 'ffmpeg', ['-version']),
  ]);
  return {
    r2Configured: isR2Configured(),
    blenderAvailable: blenderProbe.available,
    blenderVersion: blenderProbe.version,
    ffmpegAvailable: ffmpegProbe.available,
    geminiRequired: false,
  };
}

export async function verifyHostedBlenderSourceInR2(): Promise<{
  verified: boolean;
  objectKey: string;
  expectedByteLength: number;
  actualByteLength: number | null;
  expectedSha256: string;
  actualSha256: string | null;
  reason?: string;
}> {
  if (!isR2Configured()) {
    return {
      verified: false,
      objectKey: LAST_BROADCAST_BLEND_SOURCE.objectKey,
      expectedByteLength: LAST_BROADCAST_BLEND_SOURCE.byteLength,
      actualByteLength: null,
      expectedSha256: LAST_BROADCAST_BLEND_SOURCE.sha256,
      actualSha256: null,
      reason: 'R2_NOT_CONFIGURED',
    };
  }
  const head = await inspectR2Object(LAST_BROADCAST_BLEND_SOURCE.objectKey);
  if (!head.ok) {
    return {
      verified: false,
      objectKey: LAST_BROADCAST_BLEND_SOURCE.objectKey,
      expectedByteLength: LAST_BROADCAST_BLEND_SOURCE.byteLength,
      actualByteLength: null,
      expectedSha256: LAST_BROADCAST_BLEND_SOURCE.sha256,
      actualSha256: null,
      reason: 'R2_OBJECT_NOT_FOUND',
    };
  }
  const tempDir = await mkdtemp(join(tmpdir(), 'last-broadcast-verify-'));
  const blendPath = join(tempDir, 'scene.blend');
  try {
    const downloaded = await downloadR2ObjectToFile(LAST_BROADCAST_BLEND_SOURCE.objectKey, blendPath, 64 * 1024 * 1024);
    if (!downloaded) {
      return {
        verified: false,
        objectKey: LAST_BROADCAST_BLEND_SOURCE.objectKey,
        expectedByteLength: LAST_BROADCAST_BLEND_SOURCE.byteLength,
        actualByteLength: null,
        expectedSha256: LAST_BROADCAST_BLEND_SOURCE.sha256,
        actualSha256: null,
        reason: 'R2_DOWNLOAD_FAILED',
      };
    }
    const bytes = await readFile(blendPath);
    const actualSha256 = createHash('sha256').update(bytes).digest('hex');
    const verified =
      bytes.byteLength === LAST_BROADCAST_BLEND_SOURCE.byteLength &&
      actualSha256 === LAST_BROADCAST_BLEND_SOURCE.sha256;
    return {
      verified,
      objectKey: LAST_BROADCAST_BLEND_SOURCE.objectKey,
      expectedByteLength: LAST_BROADCAST_BLEND_SOURCE.byteLength,
      actualByteLength: bytes.byteLength,
      expectedSha256: LAST_BROADCAST_BLEND_SOURCE.sha256,
      actualSha256,
      reason: verified ? undefined : 'BLENDER_SOURCE_CHECKSUM_MISMATCH',
    };
  } finally {
    await rm(tempDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

export function validateInspectionManifest(raw: unknown): LastBroadcastBlenderInspectionManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<LastBroadcastBlenderInspectionManifest>;
  if (candidate.schemaVersion !== '1.0.0') return null;
  if (
    !candidate.source ||
    candidate.source.verified !== true ||
    candidate.source.projectId !== LAST_BROADCAST_BLEND_SOURCE.projectId ||
    candidate.source.revision !== LAST_BROADCAST_BLEND_SOURCE.revision ||
    candidate.source.objectKey !== LAST_BROADCAST_BLEND_SOURCE.objectKey ||
    candidate.source.sha256 !== LAST_BROADCAST_BLEND_SOURCE.sha256 ||
    candidate.source.byteLength !== LAST_BROADCAST_BLEND_SOURCE.byteLength
  ) return null;
  if (!candidate.renderSettings || candidate.renderSettings.resolutionX !== 1920 ||
      candidate.renderSettings.resolutionY !== 1080 || candidate.renderSettings.fps !== 24 ||
      candidate.renderSettings.frameStart !== 1 || candidate.renderSettings.frameEnd !== 4320) return null;
  if (candidate.all12CamerasPresent !== true || candidate.all6CanonicalRigsPresent !== true) return null;
  if (!Array.isArray(candidate.armatures) || !['ARM_NNAMDI', 'ARM_ADAEZE', 'ARM_KENE', 'ARM_NNEKA', 'ARM_CHIKA', 'ARM_MAMA_UGO']
    .every(name => candidate.armatures!.some(rig => rig.name === name && rig.canonical === true && rig.boneCount > 0))) return null;
  if (!Array.isArray(candidate.shots) || candidate.shots.length !== LAST_BROADCAST_SHOTS.length) return null;
  for (let i = 0; i < LAST_BROADCAST_SHOTS.length; i += 1) {
    const canonical = LAST_BROADCAST_SHOTS[i];
    const shot = candidate.shots[i];
    if (!shot || shot.shotId !== canonical.id || shot.camera !== canonical.camera ||
        shot.cameraFound !== true || shot.startFrame !== canonical.startFrame || shot.endFrame !== canonical.endFrame ||
        shot.frameCount !== canonical.endFrame - canonical.startFrame + 1 ||
        !Number.isFinite(shot.focalLengthMm) || !Number.isFinite(shot.previewFrame) ||
        !shot.previewFileName || !/^[a-f0-9]{64}$/i.test(shot.previewSha256 ?? '') ||
        !Number.isFinite(shot.previewByteLength) || (shot.previewByteLength ?? 0) <= 512 ||
        !shot.previewRenderEngine || !shot.previewUrl) return null;
  }
  return candidate as LastBroadcastBlenderInspectionManifest;
}

export async function readCachedLastBroadcastInspection(): Promise<{
  manifest: LastBroadcastBlenderInspectionManifest | null;
  source: 'local-cache' | 'r2' | 'none';
}> {
  const cacheDir = getInspectionCacheDir();
  const localManifestPath = join(cacheDir, 'manifest.json');
  if (existsSync(localManifestPath)) {
    try {
      const raw = JSON.parse(await readFile(localManifestPath, 'utf8'));
      const valid = validateInspectionManifest(raw);
      if (valid) return { manifest: valid, source: 'local-cache' };
    } catch {
      // Ignore corrupt cache and fall through to R2.
    }
  }

  if (isR2Configured()) {
    try {
      const r2Object = await readR2Object(LAST_BROADCAST_INSPECTION_MANIFEST_KEY);
      if (r2Object?.body) {
        const raw = JSON.parse(r2Object.body.toString('utf8'));
        const valid = validateInspectionManifest(raw);
        if (valid) {
          await mkdir(cacheDir, { recursive: true }).catch(() => undefined);
          await writeFile(localManifestPath, JSON.stringify(valid, null, 2), 'utf8').catch(() => undefined);
          return { manifest: valid, source: 'r2' };
        }
      }
    } catch {
      // Non-fatal: manifest has not been generated yet.
    }
  }

  return { manifest: null, source: 'none' };
}

export async function getLastBroadcastSourceStatus(): Promise<LastBroadcastSourceStatus> {
  const [runtime, cached] = await Promise.all([
    getLastBroadcastRuntimeCapabilities(),
    readCachedLastBroadcastInspection(),
  ]);
  return {
    source: { ...LAST_BROADCAST_BLEND_SOURCE },
    runtime,
    inspection: cached.manifest,
    inspectionSource: cached.source,
  };
}

export async function resolveLastBroadcastPreviewBuffer(shotId: string): Promise<{ buffer: Buffer; mimeType: 'image/png' } | null> {
  const canonical = LAST_BROADCAST_SHOTS.find(shot => shot.id === shotId);
  if (!canonical) return null;

  const cacheRoot = resolve(getInspectionCacheDir(), 'previews');
  const localPath = resolve(cacheRoot, `${canonical.id}.png`);
  if (!localPath.startsWith(cacheRoot + sep)) return null;

  if (existsSync(localPath)) {
    const buffer = await readFile(localPath).catch(() => null);
    if (buffer && buffer.byteLength > 512) {
      return { buffer, mimeType: 'image/png' };
    }
  }

  if (isR2Configured()) {
    const key = `${LAST_BROADCAST_INSPECTION_R2_PREFIX}/previews/${canonical.id}.png`;
    const r2Obj = await readR2Object(key).catch(() => null);
    if (r2Obj?.body && r2Obj.body.byteLength > 512) {
      await mkdir(cacheRoot, { recursive: true }).catch(() => undefined);
      await writeFile(localPath, r2Obj.body).catch(() => undefined);
      return { buffer: r2Obj.body, mimeType: 'image/png' };
    }
  }

  return null;
}

/**
 * Inspects the pinned Revision 10 .blend file using headless Blender 5.2.5+,
 * verifies its exact byte length and SHA-256 checksum, extracts all 12 shot
 * camera transforms/rig/material/lighting/environment metadata, optionally
 * renders representative 960x540 PNG previews, and persists them to local cache
 * and R2 (when configured). Zero Gemini API dependency.
 */
export async function inspectHostedBlenderScene(options: {
  localBlendPath?: string; renderPreviews?: boolean; uploadToR2?: boolean;
  previewWidth?: number; previewHeight?: number; blenderBinary?: string;
} = {}): Promise<LastBroadcastBlenderInspectionManifest> {
  const blenderBinary = options.blenderBinary || process.env.BLENDER_BINARY || 'blender';
  const scriptPath = getInspectScriptPath();
  if (!existsSync(scriptPath)) throw new Error(`BLENDER_INSPECT_SCRIPT_MISSING: ${scriptPath}`);
  // Stable work directory preserves completed previews after timeout/restart.
  const cacheDir = getInspectionCacheDir();
  const workDir = join(cacheDir, 'working');
  const blendPath = options.localBlendPath ? resolve(options.localBlendPath) : join(workDir, 'scene.blend');
  const manifestOutPath = join(workDir, 'manifest.json');
  const previewsDir = join(workDir, 'previews');
  await mkdir(previewsDir, { recursive: true });
  if (!options.localBlendPath) {
    if (!isR2Configured()) throw new Error('BLENDER_SOURCE_R2_NOT_CONFIGURED');
    if (!existsSync(blendPath)) {
      const downloaded = await downloadR2ObjectToFile(LAST_BROADCAST_BLEND_SOURCE.objectKey, blendPath, 64 * 1024 * 1024);
      if (!downloaded) throw new Error('BLENDER_SOURCE_R2_DOWNLOAD_FAILED');
    }
  }
  const bytes = await readFile(blendPath);
  const digest = createHash('sha256').update(bytes).digest('hex');
  if (digest !== LAST_BROADCAST_BLEND_SOURCE.sha256 || bytes.byteLength !== LAST_BROADCAST_BLEND_SOURCE.byteLength) throw new Error(`BLENDER_SOURCE_CHECKSUM_MISMATCH: expected ${LAST_BROADCAST_BLEND_SOURCE.sha256} (${LAST_BROADCAST_BLEND_SOURCE.byteLength}B), got ${digest} (${bytes.byteLength}B)`);
  const blenderArgs = ['-b', blendPath, '--python', scriptPath, '--', '--manifest-out', manifestOutPath, '--previews-dir', previewsDir, '--preview-width', String(options.previewWidth ?? 960), '--preview-height', String(options.previewHeight ?? 540), '--source-sha256', digest];
  if (options.renderPreviews !== false) blenderArgs.push('--render-previews');
  const timeoutMs = Math.max(60_000, Number(process.env.BLENDER_INSPECTION_TIMEOUT_MS) || 90 * 60 * 1000);
  console.log(`[last-broadcast] inspection timeout=${Math.round(timeoutMs / 60000)}m; resumable workspace=${workDir}`);
  const exit = await new Promise<{ code: number | null; signal: NodeJS.Signals | null; output: string }>((resolvePromise, reject) => {
    const child = spawn(blenderBinary, blenderArgs, { cwd: workDir, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, OMP_NUM_THREADS: process.env.BLENDER_THREADS || '4', PYTHONUNBUFFERED: '1' } });
    let output = '';
    const stream = (chunk: Buffer) => { const value = chunk.toString('utf8'); output = (output + value).slice(-24000); for (const line of value.split(/\r?\n/).filter(Boolean)) console.log(`[blender] ${line}`); };
    child.stdout?.on('data', stream); child.stderr?.on('data', stream);
    const timeout = setTimeout(() => { child.kill('SIGKILL'); reject(new Error(`BLENDER_INSPECTION_TIMEOUT after ${Math.round(timeoutMs / 60000)}m; previews retained at ${previewsDir}`)); }, timeoutMs);
    timeout.unref?.();
    child.once('error', err => { clearTimeout(timeout); reject(err); });
    child.once('close', (code, signal) => { clearTimeout(timeout); resolvePromise({ code, signal, output }); });
  });
  if (exit.code !== 0) throw new Error(`BLENDER_INSPECTION_FAILED: exit=${exit.code ?? exit.signal}; previews retained at ${previewsDir}; ${exit.output.slice(-1500)}`);
  const rawReport = JSON.parse(await readFile(manifestOutPath, 'utf8')) as Omit<LastBroadcastBlenderInspectionManifest, 'source'>;
  const cachePreviewsDir = join(cacheDir, 'previews'); await mkdir(cachePreviewsDir, { recursive: true });
  const enrichedShots: LastBroadcastInspectedShot[] = [];
  for (const shot of rawReport.shots) {
    let previewR2Key: string | null = null; let previewUrl: string | null = null;
    if (shot.previewFileName && shot.previewSha256) {
      const renderedPath = join(previewsDir, shot.previewFileName);
      if (existsSync(renderedPath)) {
        const pngBuffer = await readFile(renderedPath); const previewDigest = createHash('sha256').update(pngBuffer).digest('hex');
        if (pngBuffer.byteLength !== shot.previewByteLength || previewDigest !== shot.previewSha256) throw new Error(`BLENDER_PREVIEW_CHECKSUM_MISMATCH: ${shot.shotId}`);
        await writeFile(join(cachePreviewsDir, `${shot.shotId}.png`), pngBuffer);
        previewUrl = `/api/creative/production/last-broadcast/previews/${encodeURIComponent(shot.shotId)}`;
        if (options.uploadToR2 !== false && isR2Configured()) { previewR2Key = `${LAST_BROADCAST_INSPECTION_R2_PREFIX}/previews/${shot.shotId}.png`; await uploadR2Object(previewR2Key, pngBuffer, 'image/png'); }
      }
    }
    enrichedShots.push({ ...shot, previewR2Key, previewUrl });
  }
  const manifest: LastBroadcastBlenderInspectionManifest = { ...rawReport, source: { projectId: LAST_BROADCAST_BLEND_SOURCE.projectId, revision: LAST_BROADCAST_BLEND_SOURCE.revision, objectKey: LAST_BROADCAST_BLEND_SOURCE.objectKey, sha256: digest, byteLength: bytes.byteLength, verified: true }, shots: enrichedShots };
  const validated = validateInspectionManifest(manifest); if (!validated) throw new Error('BLENDER_INSPECTION_MANIFEST_INVALID');
  const serialized = JSON.stringify(validated, null, 2); await writeFile(join(cacheDir, 'manifest.json'), serialized, 'utf8');
  if (options.uploadToR2 !== false && isR2Configured()) await uploadR2Object(LAST_BROADCAST_INSPECTION_MANIFEST_KEY, Buffer.from(serialized, 'utf8'), 'application/json');
  console.log(`[last-broadcast] Inspection complete: ${validated.shots.filter(shot => Boolean(shot.previewSha256)).length}/12 previews verified.`);
  return validated;
}
export function readHostedBlenderShotMetadata(notes: string | undefined, expectedSceneId?: string): HostedBlenderShotMetadata | null {
  if (!notes) return null;
  const match = notes.match(/\[motion-studio-shot:v1\]\s*(\{[^\n]+\})/);
  if (!match) return null;
  let value: unknown;
  try { value = JSON.parse(match[1]); } catch { throw new Error('BLENDER_SHOT_METADATA_INVALID_JSON'); }
  if (!value || typeof value !== 'object') throw new Error('BLENDER_SHOT_METADATA_INVALID');
  const shot = value as Record<string, unknown>;
  const canonical = LAST_BROADCAST_SHOTS.find(item => item.id === shot.shotId);
  const valid = shot.version === 1 && canonical !== undefined &&
    (expectedSceneId === undefined || expectedSceneId === canonical.id) &&
    shot.index === canonical.index && shot.camera === canonical.camera &&
    shot.startFrame === canonical.startFrame && shot.endFrame === canonical.endFrame && shot.fps === 24 &&
    shot.hostedSceneProjectId === LAST_BROADCAST_BLEND_SOURCE.projectId &&
    shot.hostedSceneRevision === LAST_BROADCAST_BLEND_SOURCE.revision &&
    shot.hostedSceneObjectKey === LAST_BROADCAST_BLEND_SOURCE.objectKey &&
    shot.hostedSceneSha256 === LAST_BROADCAST_BLEND_SOURCE.sha256 &&
    shot.hostedSceneByteLength === LAST_BROADCAST_BLEND_SOURCE.byteLength;
  if (!valid) throw new Error('BLENDER_SHOT_METADATA_SOURCE_MISMATCH');
  return shot as unknown as HostedBlenderShotMetadata;
}

function safeWorkspaceSegment(value: string, fallback = 'default'): string {
  const clean = value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return clean || fallback;
}

function getPersistentFrameCacheRoot(override?: string): string {
  if (override?.trim()) return resolve(override.trim());
  const configured = process.env.LAST_BROADCAST_FRAME_CACHE_DIR?.trim();
  return configured ? resolve(configured) : join(tmpdir(), 'last-broadcast-frame-cache');
}

function getRenderShotScriptPath(): string {
  return resolve(process.cwd(), 'scripts', 'render-last-broadcast-shot.py');
}

export function createR2FrameCheckpointObjectStore(): FrameCheckpointObjectStore {
  return {
    async uploadFile(key: string, filePath: string, contentType: string): Promise<void> {
      await uploadR2File(key, filePath, contentType);
    },
    async uploadBuffer(key: string, body: Uint8Array, contentType: string): Promise<void> {
      await uploadR2Object(key, Buffer.from(body), contentType);
    },
    async headObject(key: string): Promise<{ ok: boolean; contentLength: number | null }> {
      const head = await inspectR2Object(key);
      if (!head.ok) return { ok: false, contentLength: null };
      const lengthHeader = Number(head.headers.get('content-length') ?? NaN);
      return { ok: true, contentLength: Number.isFinite(lengthHeader) ? lengthHeader : null };
    },
    async downloadToFile(key: string, destPath: string, maxBytes: number): Promise<boolean> {
      return downloadR2ObjectToFile(key, destPath, maxBytes);
    },
    async readJson<T>(key: string): Promise<T | null> {
      const obj = await readR2Object(key);
      if (!obj?.body) return null;
      try {
        return JSON.parse(obj.body.toString('utf8')) as T;
      } catch {
        return null;
      }
    },
  };
}

function createLocalFallbackObjectStore(mirrorDir: string): FrameCheckpointObjectStore {
  const resolveMirrorPath = (key: string): string => {
    const safeKey = key.replace(/[^a-zA-Z0-9._/-]/g, '_');
    const root = resolve(mirrorDir);
    const full = resolve(root, safeKey);
    if (!full.startsWith(root + sep)) throw new Error('FRAME_MIRROR_PATH_CONFINEMENT_VIOLATION');
    return full;
  };
  return {
    async uploadFile(key: string, filePath: string): Promise<void> {
      const target = resolveMirrorPath(key);
      await mkdir(resolve(target, '..'), { recursive: true });
      const data = await readFile(filePath);
      await writeFile(`${target}.part`, data);
      await rename(`${target}.part`, target);
    },
    async uploadBuffer(key: string, body: Uint8Array): Promise<void> {
      const target = resolveMirrorPath(key);
      await mkdir(resolve(target, '..'), { recursive: true });
      await writeFile(`${target}.part`, body);
      await rename(`${target}.part`, target);
    },
    async headObject(key: string): Promise<{ ok: boolean; contentLength: number | null }> {
      const target = resolveMirrorPath(key);
      if (!existsSync(target)) return { ok: false, contentLength: null };
      const data = await readFile(target).catch(() => null);
      return data ? { ok: true, contentLength: data.byteLength } : { ok: false, contentLength: null };
    },
    async downloadToFile(key: string, destPath: string, maxBytes: number): Promise<boolean> {
      const target = resolveMirrorPath(key);
      if (!existsSync(target)) return false;
      const data = await readFile(target).catch(() => null);
      if (!data || data.byteLength > maxBytes) return false;
      await writeFile(destPath, data);
      return true;
    },
    async readJson<T>(key: string): Promise<T | null> {
      const target = resolveMirrorPath(key);
      if (!existsSync(target)) return null;
      try {
        return JSON.parse(await readFile(target, 'utf8')) as T;
      } catch {
        return null;
      }
    },
  };
}

function createDefaultFrameCheckpointManager(fallbackMirrorDir: string): FrameCheckpointManager {
  const db = shouldUsePostgresProductionStore() && isPostgresDatabaseConfigured()
    ? new PostgresFrameCheckpointDb()
    : new InMemoryFrameCheckpointDb();
  const objects = isR2Configured()
    ? createR2FrameCheckpointObjectStore()
    : createLocalFallbackObjectStore(fallbackMirrorDir);
  return new FrameCheckpointManager(db, objects);
}

export interface RenderHostedBlenderSceneShotInput {
  ir: ProductionIr;
  sceneId: string;
  isCancelled: () => boolean;
  /** Distinguishes graceful worker drain (SIGTERM/SIGINT) from explicit owner cancellation. */
  isShuttingDown?: () => boolean;
  onProgress: (percent: number) => void;
  onPhaseChange?: (phase: 'reconciling' | 'rendering' | 'uploading' | 'encoding', detail?: string) => void;
  runId?: string;
  userId?: string;
  revisionHash?: string;
  workerId?: string;
  attempt?: number;
  renderProfile?: RenderProfileId;
  /** Optional disjoint sub-range for distributed multi-worker frame partitioning. */
  frameRangeOverride?: { startFrame: number; endFrame: number };
  onTelemetry?: (snapshot: SceneRenderTelemetrySnapshot, manifest: ShotRenderManifest) => void | Promise<void>;
  frameCheckpointManager?: FrameCheckpointManager;
  persistentCacheDir?: string;
  localBlendPath?: string;
  blenderBinary?: string;
  ffmpegBinary?: string;
}

export interface HostedBlenderRenderError extends Error {
  failureClass?: RenderFailureClass;
  framesCompletedInAttempt?: number;
  totalVerifiedFrames?: number;
  exitSignal?: NodeJS.Signals | null;
}

function withRenderFailureMetadata(
  message: string,
  meta: {
    framesCompletedInAttempt: number;
    totalVerifiedFrames: number;
    exitSignal?: NodeJS.Signals | null;
  },
): HostedBlenderRenderError {
  const classified = classifyRenderFailure({
    errorMessage: message,
    framesCompletedInAttempt: meta.framesCompletedInAttempt,
    totalVerifiedFrames: meta.totalVerifiedFrames,
    exitSignal: meta.exitSignal ?? null,
  });
  const err = new Error(message) as HostedBlenderRenderError;
  err.failureClass = classified.failureClass;
  err.framesCompletedInAttempt = meta.framesCompletedInAttempt;
  err.totalVerifiedFrames = meta.totalVerifiedFrames;
  err.exitSignal = meta.exitSignal ?? null;
  return err;
}

function sendGracefulStop(child: ReturnType<typeof spawn> | null, graceMs: number): void {
  if (!child || child.exitCode !== null) return;
  try {
    child.kill('SIGTERM');
  } catch {
    return;
  }
  const escalate = setTimeout(() => {
    if (child.exitCode === null) {
      try {
        child.kill('SIGKILL');
      } catch {
        // Process already exited.
      }
    }
  }, Math.max(1_000, graceMs));
  escalate.unref?.();
}

export async function renderHostedBlenderSceneShot(input: RenderHostedBlenderSceneShotInput): Promise<{
  filePath: string;
  cleanup: () => Promise<void>;
  manifest: ShotRenderManifest;
  telemetry: SceneRenderTelemetrySnapshot;
}> {
  const scene = input.ir.scenes.find(item => item.id === input.sceneId);
  if (!scene) throw new Error('PRODUCTION_SCENE_NOT_FOUND: ' + input.sceneId);
  const shot = readHostedBlenderShotMetadata(scene.notes, scene.id);
  if (!shot) throw new Error('BLENDER_SHOT_METADATA_REQUIRED');
  const expectedDurationMs = Math.round(((shot.endFrame - shot.startFrame + 1) / shot.fps) * 1000);
  if (
    input.ir.projectId !== 'the-last-broadcast' ||
    input.ir.renderSettings.width !== 1920 ||
    input.ir.renderSettings.height !== 1080 ||
    input.ir.renderSettings.fps !== 24 ||
    scene.durationMs !== expectedDurationMs
  ) {
    throw new Error('BLENDER_SHOT_RENDER_CONTRACT_MISMATCH');
  }

  const profile = resolveRenderProfile(input.renderProfile);
  assertProfileAllowedForProductionJob(profile);

  const scriptPath = getRenderShotScriptPath();
  if (!existsSync(scriptPath)) {
    throw new Error(`BLENDER_RENDER_SCRIPT_MISSING: ${scriptPath}`);
  }

  const runId = input.runId?.trim() || `ephemeral-${shot.shotId}`;
  const userId = input.userId?.trim() || 'worker';
  const revisionHash = input.revisionHash?.trim() || shot.hostedSceneSha256;
  const workerId = input.workerId?.trim() || 'blender-worker';
  const attempt = Math.max(1, input.attempt ?? 1);
  const effectiveStartFrame = input.frameRangeOverride
    ? Math.max(shot.startFrame, Math.min(shot.endFrame, Math.trunc(input.frameRangeOverride.startFrame)))
    : shot.startFrame;
  const effectiveEndFrame = input.frameRangeOverride
    ? Math.max(effectiveStartFrame, Math.min(shot.endFrame, Math.trunc(input.frameRangeOverride.endFrame)))
    : shot.endFrame;
  const expectedFrameCount = effectiveEndFrame - effectiveStartFrame + 1;

  // Deterministic resumable workspace keyed by run, revision, profile config hash, and shot.
  // Verified frames in this workspace survive timeouts and crashes instead of being wiped!
  const cacheRoot = getPersistentFrameCacheRoot(input.persistentCacheDir);
  const shotWorkspaceDir = join(
    cacheRoot,
    safeWorkspaceSegment(runId, 'run'),
    safeWorkspaceSegment(revisionHash.slice(0, 16), 'rev'),
    safeWorkspaceSegment(profile.configHash.slice(0, 16), 'prof'),
    safeWorkspaceSegment(shot.shotId, 'shot'),
  );
  const framesDir = join(shotWorkspaceDir, 'frames');
  const encodeDir = await mkdtemp(join(tmpdir(), 'last-broadcast-encode-'));
  const outputPath = join(encodeDir, `${shot.shotId}.mp4`);
  const mirrorDir = join(shotWorkspaceDir, 'local-mirror');
  const sharedBlendPath = input.localBlendPath
    ? resolve(input.localBlendPath)
    : join(cacheRoot, `source-rev-${shot.hostedSceneRevision}.blend`);

  await mkdir(framesDir, { recursive: true });

  const checkpointManager = input.frameCheckpointManager ?? createDefaultFrameCheckpointManager(mirrorDir);
  const scope: FrameCheckpointScope = {
    userId,
    runId,
    sceneId: shot.shotId,
    revisionHash,
    sourceRevision: shot.hostedSceneRevision,
    sourceSha256: shot.hostedSceneSha256,
    profileId: profile.id,
    profileHash: profile.configHash,
    width: profile.width,
    height: profile.height,
    fps: shot.fps,
    startFrame: effectiveStartFrame,
    endFrame: effectiveEndFrame,
    workerId,
    attempt,
    localFramesDir: framesDir,
    framePrefix: 'frame_',
  };

  let child: ReturnType<typeof spawn> | null = null;
  let cancelTimer: ReturnType<typeof setInterval> | null = null;
  let stallWatchdog: ReturnType<typeof setInterval> | null = null;
  let renderTimeout: ReturnType<typeof setTimeout> | null = null;
  let renderTimedOut = false;
  let frameStalled = false;
  let stallMessage = '';
  let encodeTimedOut = false;
  let framesCompletedInAttempt = 0;
  let totalVerifiedFrames = 0;
  let sceneProfileMetadata: Record<string, unknown> | null = null;
  const telemetrySamples: FrameTelemetrySample[] = [];
  const observedFrameWallDurationsMs: number[] = [];

  try {
    if (input.isShuttingDown?.()) {
      throw withRenderFailureMetadata('PRODUCTION_WORKER_SHUTTING_DOWN', { framesCompletedInAttempt: 0, totalVerifiedFrames: 0 });
    }
    if (input.isCancelled()) {
      throw withRenderFailureMetadata('PRODUCTION_RUN_CANCELLED', { framesCompletedInAttempt: 0, totalVerifiedFrames: 0 });
    }

    input.onPhaseChange?.('reconciling', `Reconciling frames ${effectiveStartFrame}-${effectiveEndFrame}`);

    // 1. Ensure pinned scene.blend exists locally and matches exact Revision 10 SHA-256 + byte length.
    let needBlendDownload = !existsSync(sharedBlendPath);
    if (!needBlendDownload) {
      const existingBytes = await readFile(sharedBlendPath).catch(() => null);
      if (
        !existingBytes ||
        existingBytes.byteLength !== shot.hostedSceneByteLength ||
        createHash('sha256').update(existingBytes).digest('hex') !== shot.hostedSceneSha256
      ) {
        if (input.localBlendPath) {
          throw withRenderFailureMetadata('BLENDER_SOURCE_CHECKSUM_MISMATCH', { framesCompletedInAttempt: 0, totalVerifiedFrames: 0 });
        }
        needBlendDownload = true;
      }
    }
    if (needBlendDownload) {
      const tempBlendPath = `${sharedBlendPath}.${process.pid}.${Date.now()}.part`;
      const downloaded = await downloadR2ObjectToFile(shot.hostedSceneObjectKey, tempBlendPath, 64 * 1024 * 1024);
      if (!downloaded) {
        await rm(tempBlendPath, { force: true }).catch(() => undefined);
        throw withRenderFailureMetadata('BLENDER_SOURCE_R2_DOWNLOAD_FAILED', { framesCompletedInAttempt: 0, totalVerifiedFrames: 0 });
      }
      const bytes = await readFile(tempBlendPath);
      const digest = createHash('sha256').update(bytes).digest('hex');
      if (digest !== shot.hostedSceneSha256 || bytes.byteLength !== shot.hostedSceneByteLength) {
        await rm(tempBlendPath, { force: true }).catch(() => undefined);
        throw withRenderFailureMetadata('BLENDER_SOURCE_CHECKSUM_MISMATCH', { framesCompletedInAttempt: 0, totalVerifiedFrames: 0 });
      }
      await rename(tempBlendPath, sharedBlendPath);
    }

    // 2. Transactional 3-way reconciliation before invoking Blender (local <-> R2 <-> PostgreSQL).
    const reconciliation = await checkpointManager.reconcileBeforeRender(scope);
    const verifiedFrameNumbers = new Set<number>(reconciliation.verifiedFrames.map(item => item.frameNumber));
    const resumedFrameCount = verifiedFrameNumbers.size;
    totalVerifiedFrames = verifiedFrameNumbers.size;

    for (const resumed of reconciliation.verifiedFrames) {
      if (resumed.wallDurationMs > 0) {
        observedFrameWallDurationsMs.push(resumed.wallDurationMs);
      }
      telemetrySamples.push({
        frame: resumed.frameNumber,
        startedAtMs: Date.parse(resumed.verifiedAt) || Date.now(),
        finishedAtMs: Date.parse(resumed.verifiedAt) || Date.now(),
        wallDurationMs: resumed.wallDurationMs,
        cpuDurationMs: resumed.cpuDurationMs,
        cpuUtilizationPercent: resumed.wallDurationMs > 0
          ? Number(((resumed.cpuDurationMs / resumed.wallDurationMs) * 100).toFixed(2))
          : 0,
        rssMb: resumed.rssMb,
        engine: 'BLENDER_EEVEE_NEXT',
        width: resumed.width,
        height: resumed.height,
        eeveeSamples: profile.eevee.eeveeSamples,
        compositingEnabled: profile.eevee.preserveCompositing,
        resumedFromCheckpoint: true,
      });
    }

    let latestManifest = reconciliation.manifest;
    let latestTelemetry = buildSceneTelemetrySnapshot({
      sceneId: shot.shotId,
      profile,
      expectedFrames: expectedFrameCount,
      verifiedFrames: totalVerifiedFrames,
      resumedFrames: resumedFrameCount,
      samples: telemetrySamples,
      sceneProfile: sceneProfileMetadata,
    });
    input.onProgress(latestTelemetry.progressPercent);
    await input.onTelemetry?.(latestTelemetry, latestManifest);

    // 3. Render only missing frames with profiled per-frame Blender script & adaptive stall watchdog.
    if (reconciliation.missingFrames.length > 0) {
      if (input.isShuttingDown?.()) {
        throw withRenderFailureMetadata('PRODUCTION_WORKER_SHUTTING_DOWN', { framesCompletedInAttempt, totalVerifiedFrames });
      }
      if (input.isCancelled()) {
        throw withRenderFailureMetadata('PRODUCTION_RUN_CANCELLED', { framesCompletedInAttempt, totalVerifiedFrames });
      }
      input.onPhaseChange?.('rendering', `Rendering ${reconciliation.missingFrames.length} missing frame(s) [${effectiveStartFrame}-${effectiveEndFrame}]`);

      const skipFramesPath = join(shotWorkspaceDir, `skip-frames-attempt-${attempt}.json`);
      await writeFile(skipFramesPath, JSON.stringify([...verifiedFrameNumbers].sort((a, b) => a - b)), 'utf8');

      const hardware = probeWorkerHardwareProfile();
      const blenderBinary = input.blenderBinary || process.env.BLENDER_BINARY || 'blender';
      const blenderArgs = [
        '-b',
        sharedBlendPath,
        '--python',
        scriptPath,
        '--',
        '--camera',
        shot.camera,
        '--start-frame',
        String(effectiveStartFrame),
        '--end-frame',
        String(effectiveEndFrame),
        '--output-dir',
        framesDir,
        '--frame-prefix',
        'frame_',
        '--skip-frames-file',
        skipFramesPath,
        '--profile-json',
        JSON.stringify(profile),
      ];

      child = spawn(blenderBinary, blenderArgs, {
        cwd: shotWorkspaceDir,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        env: {
          ...process.env,
          OMP_NUM_THREADS: String(hardware.recommendedBlenderThreads),
          LP_NUM_THREADS: String(hardware.recommendedLlvmpipeThreads),
          PYTHONUNBUFFERED: '1',
        },
      });

      let outputTail = '';
      let lineBuffer = '';
      let currentFrameStartedAtMs = Date.now();
      let activeFrameNumber: number | null = reconciliation.missingFrames[0] ?? null;
      let commitChain: Promise<void> = Promise.resolve();
      let commitError: Error | null = null;

      const handleBlenderLine = (line: string) => {
        if (line.startsWith('MOTION_STUDIO_SCENE_PROFILE:')) {
          try {
            const payload = JSON.parse(line.slice('MOTION_STUDIO_SCENE_PROFILE:'.length)) as Record<string, unknown>;
            sceneProfileMetadata = payload;
          } catch {
            // Ignore malformed telemetry line
          }
          return;
        }
        if (line.startsWith('MOTION_STUDIO_FRAME_START:')) {
          try {
            const payload = JSON.parse(line.slice('MOTION_STUDIO_FRAME_START:'.length)) as { frame?: number };
            if (typeof payload.frame === 'number') {
              activeFrameNumber = payload.frame;
              currentFrameStartedAtMs = Date.now();
            }
          } catch {
            // Ignore malformed telemetry line
          }
          return;
        }
        if (line.startsWith('MOTION_STUDIO_FRAME_DONE:')) {
          let payload: {
            frame: number;
            fileName: string;
            wallDurationMs: number;
            cpuDurationMs: number;
            cpuUtilizationPercent: number;
            rssMb: number | null;
            sha256: string;
            byteLength: number;
            width: number;
            height: number;
            engine: string;
            eeveeSamples: number | null;
            compositingEnabled: boolean;
          };
          try {
            payload = JSON.parse(line.slice('MOTION_STUDIO_FRAME_DONE:'.length));
          } catch {
            return;
          }
          currentFrameStartedAtMs = Date.now();
          commitChain = commitChain.then(async () => {
            if (commitError) return;
            try {
              input.onPhaseChange?.('uploading', `Verifying & uploading frame ${payload.frame}`);
              const framePath = join(framesDir, payload.fileName);
              await checkpointManager.commitRenderedFrame(scope, {
                frameNumber: payload.frame,
                filePath: framePath,
                wallDurationMs: payload.wallDurationMs,
                cpuDurationMs: payload.cpuDurationMs,
                rssMb: payload.rssMb,
                expectedSha256: payload.sha256,
              });
              if (!verifiedFrameNumbers.has(payload.frame)) {
                verifiedFrameNumbers.add(payload.frame);
                framesCompletedInAttempt += 1;
                totalVerifiedFrames = verifiedFrameNumbers.size;
              }
              if (payload.wallDurationMs > 0) {
                observedFrameWallDurationsMs.push(payload.wallDurationMs);
              }
              telemetrySamples.push({
                frame: payload.frame,
                startedAtMs: Math.max(0, Date.now() - payload.wallDurationMs),
                finishedAtMs: Date.now(),
                wallDurationMs: payload.wallDurationMs,
                cpuDurationMs: payload.cpuDurationMs,
                cpuUtilizationPercent: payload.cpuUtilizationPercent,
                rssMb: payload.rssMb,
                engine: payload.engine,
                width: payload.width,
                height: payload.height,
                eeveeSamples: payload.eeveeSamples,
                compositingEnabled: payload.compositingEnabled,
                resumedFromCheckpoint: false,
              });

              latestManifest = await checkpointManager.persistManifest(scope, undefined, null);
              latestTelemetry = buildSceneTelemetrySnapshot({
                sceneId: shot.shotId,
                profile,
                expectedFrames: expectedFrameCount,
                verifiedFrames: totalVerifiedFrames,
                resumedFrames: resumedFrameCount,
                samples: telemetrySamples,
                sceneProfile: sceneProfileMetadata,
              });
              input.onProgress(latestTelemetry.progressPercent);
              await input.onTelemetry?.(latestTelemetry, latestManifest);
              input.onPhaseChange?.('rendering', `Frame ${payload.frame} checkpointed (${totalVerifiedFrames}/${expectedFrameCount})`);
            } catch (err) {
              commitError = err instanceof Error ? err : new Error(String(err));
              sendGracefulStop(child, profile.timeouts.gracefulTerminationMs);
            }
          });
        }
      };

      const consume = (chunk: Buffer) => {
        const value = chunk.toString('utf8');
        outputTail = (outputTail + value).slice(-12_000);
        lineBuffer += value;
        const lines = lineBuffer.split(/\r?\n/);
        lineBuffer = lines.pop() ?? '';
        for (const line of lines) {
          handleBlenderLine(line);
        }
      };

      child.stdout?.on('data', consume);
      child.stderr?.on('data', consume);

      let cancellationSent = false;
      let shutdownSent = false;
      cancelTimer = setInterval(() => {
        if (cancellationSent || shutdownSent) return;
        if (input.isShuttingDown?.()) {
          shutdownSent = true;
          sendGracefulStop(child, profile.timeouts.gracefulTerminationMs);
          return;
        }
        if (input.isCancelled()) {
          cancellationSent = true;
          sendGracefulStop(child, profile.timeouts.gracefulTerminationMs);
        }
      }, 750);
      cancelTimer.unref?.();

      // Adaptive per-frame stall detector with safety margin so legitimate slow frames are never cut off.
      stallWatchdog = setInterval(() => {
        if (frameStalled || renderTimedOut || cancellationSent || shutdownSent) return;
        const elapsedMs = Date.now() - currentFrameStartedAtMs;
        const thresholdMs = computeAdaptivePerFrameStallThresholdMs({
          profile,
          observedFrameWallDurationsMs,
        });
        if (elapsedMs > thresholdMs) {
          frameStalled = true;
          stallMessage = `BLENDER_FRAME_STALLED: frame=${activeFrameNumber ?? 'unknown'} exceeded adaptive stall limit (${Math.round(thresholdMs / 1000)}s, elapsed=${Math.round(elapsedMs / 1000)}s); verifiedFrames=${totalVerifiedFrames}/${expectedFrameCount}`;
          sendGracefulStop(child, profile.timeouts.gracefulTerminationMs);
        }
      }, 5_000);
      stallWatchdog.unref?.();

      const effectiveShotTimeoutMs = resolveEffectiveShotTimeoutMs(profile);
      renderTimeout = setTimeout(() => {
        renderTimedOut = true;
        sendGracefulStop(child, profile.timeouts.gracefulTerminationMs);
      }, effectiveShotTimeoutMs);
      renderTimeout.unref?.();

      const exit = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolvePromise, reject) => {
        child!.once('error', reject);
        child!.once('close', (code, signal) => resolvePromise({ code, signal }));
      });

      if (lineBuffer.trim()) {
        handleBlenderLine(lineBuffer.trim());
        lineBuffer = '';
      }
      await commitChain;

      if (cancelTimer) { clearInterval(cancelTimer); cancelTimer = null; }
      if (stallWatchdog) { clearInterval(stallWatchdog); stallWatchdog = null; }
      if (renderTimeout) { clearTimeout(renderTimeout); renderTimeout = null; }

      // Always flush the latest manifest on exit so R2 & PostgreSQL stay synchronized before throwing.
      latestManifest = await checkpointManager.persistManifest(scope, undefined, null).catch(() => latestManifest);

      if (commitError) {
        throw withRenderFailureMetadata(commitError.message, {
          framesCompletedInAttempt,
          totalVerifiedFrames,
          exitSignal: exit.signal,
        });
      }
      if (shutdownSent || input.isShuttingDown?.()) {
        throw withRenderFailureMetadata('PRODUCTION_WORKER_SHUTTING_DOWN', {
          framesCompletedInAttempt,
          totalVerifiedFrames,
          exitSignal: exit.signal,
        });
      }
      if (cancellationSent || input.isCancelled()) {
        throw withRenderFailureMetadata('PRODUCTION_RUN_CANCELLED', {
          framesCompletedInAttempt,
          totalVerifiedFrames,
          exitSignal: exit.signal,
        });
      }
      if (frameStalled) {
        throw withRenderFailureMetadata(stallMessage, {
          framesCompletedInAttempt,
          totalVerifiedFrames,
          exitSignal: exit.signal,
        });
      }
      if (renderTimedOut) {
        throw withRenderFailureMetadata(
          `BLENDER_RENDER_TIMEOUT: exceeded ${Math.round(effectiveShotTimeoutMs / 60_000)} minute shot budget (completed ${framesCompletedInAttempt} frame(s) this attempt, ${totalVerifiedFrames}/${expectedFrameCount} total verified)`,
          { framesCompletedInAttempt, totalVerifiedFrames, exitSignal: exit.signal },
        );
      }
      if (exit.code !== 0) {
        throw withRenderFailureMetadata(
          `BLENDER_RENDER_FAILED: exit=${exit.code ?? exit.signal}; ${outputTail.slice(-1500)}`,
          { framesCompletedInAttempt, totalVerifiedFrames, exitSignal: exit.signal },
        );
      }
    }

    // 4. Verify complete contiguous PNG frame sequence before H.264 encode.
    for (let frameNum = effectiveStartFrame; frameNum <= effectiveEndFrame; frameNum += 1) {
      const framePath = join(framesDir, `frame_${String(frameNum).padStart(4, '0')}.png`);
      if (!existsSync(framePath)) {
        throw withRenderFailureMetadata(`CORRUPT_FRAME: Missing frame ${frameNum} before FFmpeg encode`, {
          framesCompletedInAttempt,
          totalVerifiedFrames,
        });
      }
      await validatePngFile(framePath, profile.width, profile.height);
    }

    if (input.isShuttingDown?.()) {
      throw withRenderFailureMetadata('PRODUCTION_WORKER_SHUTTING_DOWN', { framesCompletedInAttempt, totalVerifiedFrames });
    }
    if (input.isCancelled()) {
      throw withRenderFailureMetadata('PRODUCTION_RUN_CANCELLED', { framesCompletedInAttempt, totalVerifiedFrames });
    }

    // 5. Encode verified frames into H.264 MP4 with monotonic progress (95%).
    input.onPhaseChange?.('encoding', `Encoding ${expectedFrameCount} verified frames to H.264 MP4`);
    input.onProgress(95);
    const ffmpegBinary = input.ffmpegBinary || process.env.FFMPEG_BINARY || 'ffmpeg';
    child = spawn(
      ffmpegBinary,
      [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-framerate',
        String(shot.fps),
        '-start_number',
        String(shot.startFrame),
        '-i',
        join(framesDir, 'frame_%04d.png'),
        '-frames:v',
        String(expectedFrameCount),
        '-c:v',
        'libx264',
        '-preset',
        process.env.BLENDER_FFMPEG_PRESET || 'medium',
        '-crf',
        process.env.BLENDER_FFMPEG_CRF || '18',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        outputPath,
      ],
      { cwd: encodeDir, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true },
    );

    let encodeOutputTail = '';
    const consumeEncode = (chunk: Buffer) => {
      encodeOutputTail = (encodeOutputTail + chunk.toString('utf8')).slice(-8_000);
    };
    child.stdout?.on('data', consumeEncode);
    child.stderr?.on('data', consumeEncode);

    let encodeCancelled = false;
    cancelTimer = setInterval(() => {
      if (!input.isCancelled() || encodeCancelled) return;
      encodeCancelled = true;
      sendGracefulStop(child, 5_000);
    }, 750);
    cancelTimer.unref?.();

    renderTimeout = setTimeout(() => {
      encodeTimedOut = true;
      sendGracefulStop(child, 5_000);
    }, 15 * 60 * 1000);
    renderTimeout.unref?.();

    const encoded = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolvePromise, reject) => {
      child!.once('error', reject);
      child!.once('close', (code, signal) => resolvePromise({ code, signal }));
    });

    if (encodeCancelled || input.isCancelled()) {
      throw withRenderFailureMetadata('PRODUCTION_RUN_CANCELLED', { framesCompletedInAttempt, totalVerifiedFrames, exitSignal: encoded.signal });
    }
    if (encodeTimedOut) {
      throw withRenderFailureMetadata('BLENDER_FFMPEG_ENCODE_TIMEOUT: exceeded 15 minute encode limit', { framesCompletedInAttempt, totalVerifiedFrames, exitSignal: encoded.signal });
    }
    if (encoded.code !== 0) {
      throw withRenderFailureMetadata(`BLENDER_FFMPEG_ENCODE_FAILED: exit=${encoded.code ?? encoded.signal}; ${encodeOutputTail.slice(-1500)}`, { framesCompletedInAttempt, totalVerifiedFrames, exitSignal: encoded.signal });
    }

    const output = await readFile(outputPath).catch(() => null);
    if (!output || output.byteLength < 1024) {
      throw withRenderFailureMetadata('BLENDER_RENDER_OUTPUT_MISSING_OR_EMPTY', { framesCompletedInAttempt, totalVerifiedFrames });
    }
    const outputSha256 = createHash('sha256').update(output).digest('hex');

    if (input.isCancelled()) {
      throw withRenderFailureMetadata('PRODUCTION_RUN_CANCELLED', { framesCompletedInAttempt, totalVerifiedFrames });
    }

    latestManifest = await checkpointManager.persistManifest(scope, undefined, {
      r2ObjectKey: `users/${safeWorkspaceSegment(userId, 'user')}/production/${safeWorkspaceSegment(runId, 'run')}/scenes/${revisionHash}/${safeWorkspaceSegment(shot.shotId, 'shot')}/${outputSha256}.mp4`,
      artifactUri: `local://${outputPath}`,
      sha256: outputSha256,
      byteLength: output.byteLength,
      width: profile.width,
      height: profile.height,
      fps: shot.fps,
      durationSec: expectedFrameCount / shot.fps,
      verifiedAt: new Date().toISOString(),
    });
    latestTelemetry = buildSceneTelemetrySnapshot({
      sceneId: shot.shotId,
      profile,
      expectedFrames: expectedFrameCount,
      verifiedFrames: expectedFrameCount,
      resumedFrames: resumedFrameCount,
      samples: telemetrySamples,
      sceneProfile: sceneProfileMetadata,
    });
    input.onProgress(95);
    await input.onTelemetry?.(latestTelemetry, latestManifest);

    return {
      filePath: outputPath,
      manifest: latestManifest,
      telemetry: latestTelemetry,
      cleanup: async () => {
        await rm(encodeDir, { recursive: true, force: true }).catch(() => undefined);
        if (process.env.LAST_BROADCAST_PURGE_LOCAL_FRAMES_ON_COMPLETE === 'true') {
          await rm(shotWorkspaceDir, { recursive: true, force: true }).catch(() => undefined);
        }
      },
    };
  } catch (error) {
    sendGracefulStop(child, 3_000);
    // Deliberately retain verified frame cache in shotWorkspaceDir so the next attempt resumes!
    // Only clean up the ephemeral MP4 encode directory.
    await rm(encodeDir, { recursive: true, force: true }).catch(() => undefined);
    throw error;
  } finally {
    if (cancelTimer) clearInterval(cancelTimer);
    if (stallWatchdog) clearInterval(stallWatchdog);
    if (renderTimeout) clearTimeout(renderTimeout);
  }
}