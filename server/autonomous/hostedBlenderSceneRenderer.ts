import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ProductionIr } from '../../src/lib/motion/engine/productionIr';
import { downloadR2ObjectToFile } from '../r2';
import { LAST_BROADCAST_BLEND_BYTE_LENGTH, LAST_BROADCAST_BLEND_OBJECT_KEY, LAST_BROADCAST_BLEND_SHA256, LAST_BROADCAST_HOSTED_SCENE_ID, LAST_BROADCAST_SCENE_REVISION, LAST_BROADCAST_SHOTS } from '../../src/lib/motion/lastBroadcastProduction';

export const LAST_BROADCAST_BLEND_SOURCE = { projectId: LAST_BROADCAST_HOSTED_SCENE_ID, revision: LAST_BROADCAST_SCENE_REVISION, objectKey: LAST_BROADCAST_BLEND_OBJECT_KEY, sha256: LAST_BROADCAST_BLEND_SHA256, byteLength: LAST_BROADCAST_BLEND_BYTE_LENGTH } as const;
export interface HostedBlenderShotMetadata { version: 1; shotId: string; index: number; camera: string; startFrame: number; endFrame: number; fps: number; hostedSceneProjectId: string; hostedSceneRevision: number; hostedSceneObjectKey: string; hostedSceneSha256: string; hostedSceneByteLength: number; }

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
    const exit = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => { child!.once('error', reject); child!.once('close', (code, signal) => resolve({ code, signal })); });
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
    const encoded = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => { child!.once('error', reject); child!.once('close', (code, signal) => resolve({ code, signal })); });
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