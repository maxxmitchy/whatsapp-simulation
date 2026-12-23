import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import type { ProductionIr } from '../../src/lib/motion/engine/productionIr';
import { downloadR2ObjectToFile, inspectR2Object, readR2Object, uploadR2Object } from '../r2';
import { isR2Configured } from '../exportJobs';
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

export async function renderHostedBlenderSceneShot(input: { ir: ProductionIr; sceneId: string; isCancelled: () => boolean; onProgress: (percent: number) => void; }): Promise<{ filePath: string; cleanup: () => Promise<void> }> {
  const scene = input.ir.scenes.find(item => item.id === input.sceneId);
  if (!scene) throw new Error('PRODUCTION_SCENE_NOT_FOUND: ' + input.sceneId);
  const shot = readHostedBlenderShotMetadata(scene.notes, scene.id);
  if (!shot) throw new Error('BLENDER_SHOT_METADATA_REQUIRED');
  const expectedDurationMs = Math.round(((shot.endFrame - shot.startFrame + 1) / shot.fps) * 1000);
  if (input.ir.projectId !== 'the-last-broadcast' || input.ir.renderSettings.width !== 1920 || input.ir.renderSettings.height !== 1080 || input.ir.renderSettings.fps !== 24 || scene.durationMs !== expectedDurationMs) {
    throw new Error('BLENDER_SHOT_RENDER_CONTRACT_MISMATCH');
  }
  const sourceKey = shot.hostedSceneObjectKey;
  const expectedHash = shot.hostedSceneSha256;
  const tempDir = await mkdtemp(join(tmpdir(), 'last-broadcast-blender-'));
  const blendPath = join(tempDir, 'source.blend');
  const outputPath = join(tempDir, shot.shotId + '.mp4');
  const framePrefix = join(tempDir, 'frame_');
  const scriptPath = join(tempDir, 'render-shot.py');
  let child: ReturnType<typeof spawn> | null = null;
  let cancelTimer: ReturnType<typeof setInterval> | null = null;
  let renderTimeout: ReturnType<typeof setTimeout> | null = null;
  let renderTimedOut = false;
  let encodeTimedOut = false;
  try {
    if (input.isCancelled()) throw new Error('PRODUCTION_RUN_CANCELLED');
    const downloaded = await downloadR2ObjectToFile(sourceKey, blendPath, 64 * 1024 * 1024);
    if (!downloaded) throw new Error('BLENDER_SOURCE_R2_DOWNLOAD_FAILED');
    const bytes = await readFile(blendPath);
    const digest = createHash('sha256').update(bytes).digest('hex');
    if (digest !== expectedHash || bytes.byteLength !== shot.hostedSceneByteLength) throw new Error('BLENDER_SOURCE_CHECKSUM_MISMATCH');
    const py = [
      'import bpy',
      'from bpy.app.handlers import persistent',
      'scene = bpy.context.scene',
      'camera = bpy.data.objects.get(' + JSON.stringify(shot.camera) + ')',
      "if camera is None or camera.type != 'CAMERA': raise RuntimeError('BLENDER_CAMERA_NOT_FOUND')",
      'scene.camera = camera',
      'scene.frame_start = ' + shot.startFrame,
      'scene.frame_end = ' + shot.endFrame,
      'scene.frame_set(scene.frame_start)',
      'scene.render.resolution_x = ' + input.ir.renderSettings.width,
      'scene.render.resolution_y = ' + input.ir.renderSettings.height,
      'scene.render.resolution_percentage = 100',
      'scene.render.fps = 24',
      "scene.render.image_settings.file_format = 'PNG'",
      "scene.render.image_settings.color_mode = 'RGB'",
      'scene.render.filepath = ' + JSON.stringify(framePrefix),
      '@persistent',
      'def motion_progress(scene, depsgraph=None): print("MOTION_STUDIO_FRAME:" + str(scene.frame_current), flush=True)',
      'bpy.app.handlers.render_post.append(motion_progress)',
      'bpy.ops.render.render(animation=True)'
    ].join('\n');
    await writeFile(scriptPath, py, 'utf8');
    if (input.isCancelled()) throw new Error('PRODUCTION_RUN_CANCELLED');
    child = spawn(process.env.BLENDER_BINARY || 'blender', ['-b', blendPath, '--python', scriptPath], { cwd: tempDir, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, OMP_NUM_THREADS: process.env.BLENDER_THREADS || '4' } });
    let outputTail = '';
    const consume = (chunk: Buffer) => { const value = chunk.toString('utf8'); outputTail = (outputTail + value).slice(-10000); for (const line of value.split(/\r?\n/)) { const found = line.match(/MOTION_STUDIO_FRAME:(\d+)/); if (found) input.onProgress(Math.min(94, Math.round(((Number(found[1]) - shot.startFrame + 1) / (shot.endFrame - shot.startFrame + 1)) * 94))); } };
    child.stdout?.on('data', consume); child.stderr?.on('data', consume);
    let cancellationSent = false;
    cancelTimer = setInterval(() => { if (!input.isCancelled() || cancellationSent) return; cancellationSent = true; child?.kill('SIGTERM'); setTimeout(() => { if (child && child.exitCode === null) child.kill('SIGKILL'); }, 5000).unref?.(); }, 750);
    cancelTimer.unref?.();
    renderTimeout = setTimeout(() => { renderTimedOut = true; child?.kill('SIGKILL'); }, 60 * 60 * 1000);
    renderTimeout.unref?.();
    const exit = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolvePromise, reject) => { child!.once('error', reject); child!.once('close', (code, signal) => resolvePromise({ code, signal })); });
    if (cancellationSent || input.isCancelled()) throw new Error('PRODUCTION_RUN_CANCELLED');
    if (renderTimedOut) throw new Error('BLENDER_RENDER_TIMEOUT: exceeded 60 minute shot render limit');
    if (exit.code !== 0) throw new Error('BLENDER_RENDER_FAILED: exit=' + (exit.code ?? exit.signal) + '; ' + outputTail.slice(-1500));
    if (input.isCancelled()) throw new Error('PRODUCTION_RUN_CANCELLED');
    // Frame callbacks may already have advanced to 94%; keep progress monotonic during encoding.
    input.onProgress(95);
    child = spawn(process.env.FFMPEG_BINARY || 'ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-framerate', String(shot.fps), '-start_number', String(shot.startFrame), '-i', framePrefix + '%04d.png', '-frames:v', String(shot.endFrame - shot.startFrame + 1), '-c:v', 'libx264', '-preset', process.env.BLENDER_FFMPEG_PRESET || 'medium', '-crf', process.env.BLENDER_FFMPEG_CRF || '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outputPath], { cwd: tempDir, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    outputTail = '';
    child.stdout?.on('data', consume); child.stderr?.on('data', consume);
    let encodeCancelled = false;
    if (cancelTimer) clearInterval(cancelTimer);
    cancelTimer = setInterval(() => { if (!input.isCancelled() || encodeCancelled) return; encodeCancelled = true; child?.kill('SIGTERM'); setTimeout(() => { if (child && child.exitCode === null) child.kill('SIGKILL'); }, 5000).unref?.(); }, 750);
    cancelTimer.unref?.();
    if (renderTimeout) clearTimeout(renderTimeout);
    renderTimeout = setTimeout(() => { encodeTimedOut = true; child?.kill('SIGKILL'); }, 15 * 60 * 1000);
    renderTimeout.unref?.();
    const encoded = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolvePromise, reject) => { child!.once('error', reject); child!.once('close', (code, signal) => resolvePromise({ code, signal })); });
    if (encodeCancelled || input.isCancelled()) throw new Error('PRODUCTION_RUN_CANCELLED');
    if (encodeTimedOut) throw new Error('BLENDER_FFMPEG_ENCODE_TIMEOUT: exceeded 15 minute encode limit');
    if (encoded.code !== 0) throw new Error('BLENDER_FFMPEG_ENCODE_FAILED: exit=' + (encoded.code ?? encoded.signal) + '; ' + outputTail.slice(-1500));
    const output = await readFile(outputPath).catch(() => null);
    if (!output || output.byteLength < 1024) throw new Error('BLENDER_RENDER_OUTPUT_MISSING_OR_EMPTY');
    if (input.isCancelled()) throw new Error('PRODUCTION_RUN_CANCELLED');
    input.onProgress(95);
    return { filePath: outputPath, cleanup: () => rm(tempDir, { recursive: true, force: true }) };
  } catch (error) { child?.kill('SIGKILL'); await rm(tempDir, { recursive: true, force: true }).catch(() => undefined); throw error; }
  finally { if (cancelTimer) clearInterval(cancelTimer); if (renderTimeout) clearTimeout(renderTimeout); }
}