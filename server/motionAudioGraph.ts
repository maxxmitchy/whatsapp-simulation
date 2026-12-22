import { spawn } from 'node:child_process';
import { existsSync, realpathSync, statSync } from 'node:fs';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { getSceneTimeRanges } from '../src/lib/motion/motionTimeline';
import type { MotionAudioTrack, MotionLayer, MotionProject } from '../src/lib/motion/motionTypes';
import { MotionExportValidationError } from './motionLimits';
import { GENERATED_AUDIO_URL_PREFIX, resolveGeneratedMotionAudioPath } from './motionVoiceoverEngine';
import { downloadR2ObjectToFile } from './r2';

export interface ResolvedMediaFile {
  filePath: string;
  mimeType: string;
}

export interface ResolvedAudioTrackInput {
  track: MotionAudioTrack;
  filePath: string;
}

export interface ResolvedVideoAudioInput {
  layer: MotionLayer;
  sceneStartMs: number;
  sceneDurationMs: number;
  filePath: string;
}

export interface ResolvedMotionMediaBundle {
  /** Maps objectKey, assetId, and layer.id -> local downloaded/decoded media file */
  mediaFilesByKey: Map<string, ResolvedMediaFile>;
  /** All unique local files by short safe ID for HTTP bridge serving */
  mediaFilesById: Map<string, ResolvedMediaFile>;
  /** Maps lookup key (objectKey/assetId/layerId) -> short safe ID */
  keyToFileId: Map<string, string>;
  /** All unmuted project audio tracks */
  audioTrackInputs: ResolvedAudioTrackInput[];
  /** All unmuted video layers whose video file actually contains an audio stream */
  videoAudioInputs: ResolvedVideoAudioInput[];
}

const MAX_ASSET_BYTES = 25 * 1024 * 1024;
const MAX_VIDEO_ASSET_BYTES = 1024 * 1024 * 1024;

export function isOwnedUserR2Key(userId: string, objectKey: string): boolean {
  const safeUser = userId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeUser) return false;
  return objectKey.startsWith(`users/${safeUser}/`) && !objectKey.includes('..');
}

function guessMimeFromExt(keyOrName: string, fallback: string): string {
  const ext = keyOrName.split('.').pop()?.toLowerCase() ?? '';
  const map: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    svg: 'image/svg+xml',
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    ogv: 'video/ogg',
    wav: 'audio/wav',
    mp3: 'audio/mpeg',
    ogg: 'audio/ogg',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
  };
  return map[ext] ?? fallback;
}

function extForMime(mimeType: string): string {
  const map: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
    'image/svg+xml': 'svg',
    'video/mp4': 'mp4',
    'video/webm': 'webm',
    'video/quicktime': 'mov',
    'video/ogg': 'ogv',
    'audio/wav': 'wav',
    'audio/mpeg': 'mp3',
    'audio/ogg': 'ogg',
    'audio/mp4': 'm4a',
    'audio/aac': 'aac',
    'audio/webm': 'webm',
  };
  return map[mimeType.toLowerCase()] ?? 'bin';
}

function decodeDataUrl(dataUrl: string): { mimeType: string; buffer: Buffer } | null {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 5 || !dataUrl.slice(0, 5).toLowerCase().startsWith('data:')) return null;
  const header = dataUrl.slice(5, commaIdx);
  const payload = dataUrl.slice(commaIdx + 1);
  const parts = header.split(';').map(part => part.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  const mimeType = parts[0].toLowerCase();
  if (!/^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(mimeType)) return null;
  const isBase64 = parts.slice(1).some(part => part.toLowerCase() === 'base64');
  let buffer: Buffer;
  try {
    buffer = isBase64 ? Buffer.from(payload, 'base64') : Buffer.from(decodeURIComponent(payload), 'utf8');
  } catch {
    return null;
  }
  if (buffer.length === 0 || buffer.length > MAX_ASSET_BYTES) return null;
  return { mimeType, buffer };
}

/**
 * Checks whether a local video file contains at least one audio stream via ffprobe.
 */
export async function mediaFileHasAudioStream(filePath: string): Promise<boolean> {
  const ffprobe = process.env.FFPROBE_PATH ?? 'ffprobe';
  return await new Promise<boolean>(resolve => {
    const child = spawn(
      ffprobe,
      [
        '-v', 'error',
        '-select_streams', 'a',
        '-show_entries', 'stream=codec_type',
        '-of', 'csv=p=0',
        filePath,
      ],
      { stdio: ['ignore', 'pipe', 'ignore'] },
    );
    let out = '';
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      resolve(false);
    }, 10_000);
    child.stdout?.on('data', chunk => { out += String(chunk); });
    child.once('error', () => {
      clearTimeout(timer);
      resolve(false);
    });
    child.once('close', code => {
      clearTimeout(timer);
      resolve(code === 0 && out.trim().includes('audio'));
    });
  });
}

/**
 * Resolves and downloads every image, SVG, video, and audio asset referenced by a MotionProject
 * into `tempDir/media/`. Enforces strict user ownership (`users/${userId}/`), 25 MB streaming caps,
 * and FAILS EXPLICITLY (422) if any required media asset cannot be retrieved (never silently degrades).
 */
export async function resolveMotionMediaBundle(params: {
  project: MotionProject;
  userId: string;
  tempDir: string;
  r2Configured: boolean;
}): Promise<ResolvedMotionMediaBundle> {
  const { project, userId, tempDir, r2Configured } = params;
  const mediaDir = join(tempDir, 'media');
  await mkdir(mediaDir, { recursive: true });

  const mediaFilesByKey = new Map<string, ResolvedMediaFile>();
  const mediaFilesById = new Map<string, ResolvedMediaFile>();
  const keyToFileId = new Map<string, string>();
  const audioTrackInputs: ResolvedAudioTrackInput[] = [];
  const videoAudioInputs: ResolvedVideoAudioInput[] = [];

  const assetById = new Map(project.assets.map(a => [a.id, a]));
  const downloadedBySourceId = new Map<string, { fileId: string; file: ResolvedMediaFile }>();
  let fileCounter = 0;

  const ensureDownloaded = async (opts: {
    label: string;
    objectKey?: string;
    dataUrl?: string;
    localPath?: string;
    fallbackMime: string;
    lookupKeys: Array<string | undefined>;
    maxBytes?: number;
  }): Promise<ResolvedMediaFile> => {
    const sourceKey = opts.objectKey
      ? `r2:${opts.objectKey}`
      : opts.dataUrl
        ? `data:${opts.dataUrl.slice(0, 64)}:${opts.dataUrl.length}`
        : opts.localPath
          ? `public:${opts.localPath}`
          : '';
    if (sourceKey && downloadedBySourceId.has(sourceKey)) {
      const cached = downloadedBySourceId.get(sourceKey)!;
      for (const k of opts.lookupKeys) {
        if (k) {
          mediaFilesByKey.set(k, cached.file);
          keyToFileId.set(k, cached.fileId);
        }
      }
      return cached.file;
    }

    fileCounter += 1;
    const fileId = `m_${fileCounter}`;

    if (opts.objectKey) {
      if (!isOwnedUserR2Key(userId, opts.objectKey)) {
        throw new MotionExportValidationError(
          'MOTION_ASSET_FORBIDDEN',
          `Asset "${opts.label}" does not belong to the authenticated user.`,
          403,
        );
      }
      if (!r2Configured) {
        throw new MotionExportValidationError(
          'MOTION_R2_UNAVAILABLE',
          `Asset "${opts.label}" is stored in Cloudflare R2, but R2 storage is not configured on this render worker.`,
          503,
        );
      }
      const mimeType = guessMimeFromExt(opts.objectKey, opts.fallbackMime);
      const destPath = join(mediaDir, `${fileId}.${extForMime(mimeType)}`);
      const ok = await downloadR2ObjectToFile(opts.objectKey, destPath, opts.maxBytes ?? MAX_ASSET_BYTES);
      if (!ok) {
        throw new MotionExportValidationError(
          'MOTION_MEDIA_ASSET_UNAVAILABLE',
          `Required media asset "${opts.label}" could not be downloaded from Cloudflare R2. Re-upload the file and retry export.`,
          422,
        );
      }
      const resolved: ResolvedMediaFile = { filePath: destPath, mimeType };
      downloadedBySourceId.set(sourceKey, { fileId, file: resolved });
      mediaFilesById.set(fileId, resolved);
      for (const k of opts.lookupKeys) {
        if (k) {
          mediaFilesByKey.set(k, resolved);
          keyToFileId.set(k, fileId);
        }
      }
      return resolved;
    }

    if (opts.localPath) {
      const localPath = opts.localPath;
      let decodedLocalPath: string;
      try {
        decodedLocalPath = decodeURIComponent(localPath);
      } catch {
        throw new MotionExportValidationError('MOTION_MEDIA_ASSET_UNAVAILABLE', `Media asset "${opts.label}" has an invalid local path.`, 422);
      }
      let resolvedSourcePath: string;
      let sourcePath: string;
      if (decodedLocalPath.startsWith(GENERATED_AUDIO_URL_PREFIX)) {
        const fileName = decodedLocalPath.slice(GENERATED_AUDIO_URL_PREFIX.length);
        const audioPath = resolveGeneratedMotionAudioPath(fileName);
        if (!audioPath) {
          throw new MotionExportValidationError(
            'MOTION_MEDIA_ASSET_UNAVAILABLE',
            `Generated voiceover/score asset "${opts.label}" is no longer cached on the render worker. Regenerate voiceover and retry export.`,
            422,
          );
        }
        sourcePath = audioPath;
        resolvedSourcePath = audioPath;
      } else {
        if (!decodedLocalPath.startsWith('/assets/motion/showcases/') || decodedLocalPath.includes('\\') || decodedLocalPath.includes('\0') || decodedLocalPath.split('/').includes('..')) {
          throw new MotionExportValidationError(
            'MOTION_MEDIA_ASSET_UNAVAILABLE',
            `Media asset "${opts.label}" is not an approved bundled showcase asset.`,
            422,
          );
        }
        const publicRoot = resolve(process.cwd(), 'public');
        const showcaseRoot = resolve(publicRoot, 'assets/motion/showcases');
        sourcePath = resolve(publicRoot, `.${decodedLocalPath}`);
        if (!sourcePath.startsWith(`${showcaseRoot}${sep}`) || !existsSync(sourcePath) || !statSync(sourcePath).isFile()) {
          throw new MotionExportValidationError(
            'MOTION_MEDIA_ASSET_UNAVAILABLE',
            `Bundled showcase asset "${opts.label}" could not be found.`,
            422,
          );
        }
        resolvedSourcePath = realpathSync(sourcePath);
        if (!resolvedSourcePath.startsWith(`${showcaseRoot}${sep}`)) {
          throw new MotionExportValidationError(
            'MOTION_MEDIA_ASSET_UNAVAILABLE',
            `Bundled showcase asset "${opts.label}" resolves outside the approved asset directory.`,
            422,
          );
        }
      }
      const size = statSync(resolvedSourcePath).size;
      if (size <= 0 || size > MAX_ASSET_BYTES) {
        throw new MotionExportValidationError(
          'MOTION_INVALID_INLINE_ASSET',
          `Bundled showcase asset "${opts.label}" is empty or exceeds the 25 MB limit.`,
          422,
        );
      }
      const mimeType = guessMimeFromExt(sourcePath, opts.fallbackMime);
      const destPath = join(mediaDir, `${fileId}.${extname(sourcePath).slice(1) || extForMime(mimeType)}`);
      await copyFile(resolvedSourcePath, destPath);
      const resolved: ResolvedMediaFile = { filePath: destPath, mimeType };
      downloadedBySourceId.set(sourceKey, { fileId, file: resolved });
      mediaFilesById.set(fileId, resolved);
      for (const k of opts.lookupKeys) {
        if (k) {
          mediaFilesByKey.set(k, resolved);
          keyToFileId.set(k, fileId);
        }
      }
      return resolved;
    }

    if (opts.dataUrl && opts.dataUrl.startsWith('data:')) {
      const decoded = decodeDataUrl(opts.dataUrl);
      if (!decoded) {
        throw new MotionExportValidationError(
          'MOTION_INVALID_INLINE_ASSET',
          `Inline media asset "${opts.label}" is malformed or exceeds 25 MB.`,
          422,
        );
      }
      const destPath = join(mediaDir, `${fileId}.${extForMime(decoded.mimeType)}`);
      await writeFile(destPath, decoded.buffer);
      const resolved: ResolvedMediaFile = { filePath: destPath, mimeType: decoded.mimeType };
      downloadedBySourceId.set(sourceKey, { fileId, file: resolved });
      mediaFilesById.set(fileId, resolved);
      for (const k of opts.lookupKeys) {
        if (k) {
          mediaFilesByKey.set(k, resolved);
          keyToFileId.set(k, fileId);
        }
      }
      return resolved;
    }

    throw new MotionExportValidationError(
      'MOTION_MEDIA_ASSET_UNAVAILABLE',
      `Media asset "${opts.label}" is local-only and has not been synced to Cloudflare R2. Sign in and re-upload it before exporting.`,
      422,
    );
  };

  const sceneRanges = getSceneTimeRanges(project);

  for (let sceneIdx = 0; sceneIdx < project.scenes.length; sceneIdx += 1) {
    const scene = project.scenes[sceneIdx];
    const sceneRange = sceneRanges[sceneIdx];
    for (const layer of scene.layers) {
      if (!layer.visible) continue;

      if (layer.kind === 'image' || layer.kind === 'svg') {
        const linked = layer.mediaConfig?.assetId ? assetById.get(layer.mediaConfig.assetId) : undefined;
        const inlineSvg = layer.kind === 'svg' ? (layer.svgConfig?.svgMarkup || linked?.svgMarkup) : undefined;
        const objectKey = layer.mediaConfig?.objectKey || linked?.objectKey;
        const dataUrl =
          layer.mediaConfig?.src?.startsWith('data:')
            ? layer.mediaConfig.src
            : linked?.dataUrl?.startsWith('data:')
              ? linked.dataUrl
              : inlineSvg
                ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(inlineSvg)}`
                : undefined;
        const candidateLocalPath = layer.mediaConfig?.src || linked?.localUrl;
        const localPath = layer.kind === 'image' && candidateLocalPath?.startsWith('/assets/motion/showcases/')
          ? candidateLocalPath
          : undefined;

        await ensureDownloaded({
          label: layer.name,
          objectKey,
          dataUrl,
          localPath,
          fallbackMime: layer.kind === 'svg' ? 'image/svg+xml' : 'image/png',
          lookupKeys: [objectKey, layer.mediaConfig?.assetId, layer.id, layer.mediaConfig?.src, localPath],
        });
      } else if (layer.kind === 'video') {
        const linked = layer.mediaConfig?.assetId ? assetById.get(layer.mediaConfig.assetId) : undefined;
        const objectKey = layer.mediaConfig?.objectKey || linked?.objectKey;
        const dataUrl =
          layer.mediaConfig?.src?.startsWith('data:')
            ? layer.mediaConfig.src
            : linked?.dataUrl?.startsWith('data:')
              ? linked.dataUrl
              : undefined;

        const file = await ensureDownloaded({
          label: layer.name,
          objectKey,
          dataUrl,
          fallbackMime: linked?.mimeType || 'video/mp4',
          maxBytes: MAX_VIDEO_ASSET_BYTES,
          lookupKeys: [objectKey, layer.mediaConfig?.assetId, layer.id, layer.mediaConfig?.src],
        });

        const isMuted = Boolean(layer.mediaConfig?.muted ?? false);
        const volume = layer.mediaConfig?.volume ?? 1;
        if (!isMuted && volume > 0.01) {
          const hasAudio = await mediaFileHasAudioStream(file.filePath);
          if (hasAudio) {
            videoAudioInputs.push({
              layer,
              sceneStartMs: sceneRange?.startMs ?? 0,
              sceneDurationMs: scene.durationMs,
              filePath: file.filePath,
            });
          }
        }
      }
    }
  }

  const audioBuses = project.audioBuses ?? [];
  const hasSoloBus = audioBuses.some(bus => bus.solo && !bus.muted);
  const busById = new Map(audioBuses.map(bus => [bus.id, bus]));
  const masterBus = audioBuses.find(bus => bus.role === 'master');
  const masterGain = masterBus?.muted ? 0 : Math.pow(10, (masterBus?.gainDb ?? 0) / 20);
  const isTrackAudible = (track: MotionAudioTrack) => {
    if (track.muted || track.volume <= 0.001 || masterGain <= 0) return false;
    const bus = track.busId ? busById.get(track.busId) : undefined;
    if (bus?.muted || (hasSoloBus && !bus?.solo)) return false;
    return true;
  };
  const resolveTrack = async (track: MotionAudioTrack, label: string) => {
    if (!isTrackAudible(track)) return;
    const linked = track.assetId ? assetById.get(track.assetId) : undefined;
    const objectKey = track.objectKey || linked?.objectKey;
    const dataUrl =
      track.src?.startsWith('data:')
        ? track.src
        : linked?.dataUrl?.startsWith('data:')
          ? linked.dataUrl
          : undefined;
    const candidateLocal = track.src || linked?.localUrl;
    const localPath = candidateLocal?.startsWith(GENERATED_AUDIO_URL_PREFIX) ? candidateLocal : undefined;
    const file = await ensureDownloaded({
      label,
      objectKey,
      dataUrl,
      localPath,
      fallbackMime: linked?.mimeType || 'audio/wav',
      lookupKeys: [objectKey, track.assetId, track.id, localPath],
    });
    audioTrackInputs.push({ track, filePath: file.filePath });
  };

  const tracksWithTimelineClips = new Set((project.audioClips ?? []).map(clip => clip.trackId).filter((id): id is string => Boolean(id)));
  for (const track of project.audioTracks) {
    // Once a legacy source track has explicit clip instances, its timeline range is
    // no longer implicitly mixed as a second, duplicate playback instance.
    if (!tracksWithTimelineClips.has(track.id)) await resolveTrack(track, track.name);
  }

  // Clips are non-destructive timeline instances. A clip can reuse a track's source
  // or address an asset directly, without duplicating the underlying media file.
  for (const clip of project.audioClips ?? []) {
    const sourceTrack = clip.trackId ? project.audioTracks.find(track => track.id === clip.trackId) : undefined;
    const assetId = clip.assetId || sourceTrack?.assetId;
    if (!assetId && !sourceTrack?.objectKey && !sourceTrack?.src) continue;
    const bus = clip.busId ? busById.get(clip.busId) : sourceTrack?.busId ? busById.get(sourceTrack.busId) : undefined;
    const syncSceneIndex = clip.syncSceneId ? project.scenes.findIndex(scene => scene.id === clip.syncSceneId) : -1;
    const clipStartMs = syncSceneIndex >= 0
      ? (sceneRanges[syncSceneIndex]?.startMs ?? clip.startMs) + (clip.syncOffsetMs ?? 0)
      : clip.startMs;
    const track: MotionAudioTrack = {
      ...(sourceTrack ?? {
        id: clip.id,
        name: clip.id,
        startMs: clip.startMs,
        durationMs: clip.durationMs,
        volume: 1,
        muted: false,
      }),
      id: `clip:${clip.id}`,
      name: sourceTrack?.name ?? clip.id,
      assetId,
      startMs: clipStartMs,
      durationMs: clip.durationMs,
      trimStartMs: clip.trimStartMs ?? sourceTrack?.trimStartMs,
      trimEndMs: clip.trimEndMs ?? sourceTrack?.trimEndMs,
      volume: (sourceTrack?.volume ?? 1) * Math.pow(10, (clip.gainDb ?? sourceTrack?.gainDb ?? 0) / 20),
      gainDb: clip.gainDb ?? sourceTrack?.gainDb,
      pan: clip.pan ?? sourceTrack?.pan,
      playbackRate: clip.playbackRate ?? sourceTrack?.playbackRate,
      busId: clip.busId ?? sourceTrack?.busId,
      muted: sourceTrack?.muted ?? false,
    };
    if (bus?.muted || (hasSoloBus && !bus?.solo)) continue;
    if (bus?.gainDb) track.volume *= Math.pow(10, bus.gainDb / 20);
    track.volume *= masterGain;
    await resolveTrack(track, track.name);
  }

  // Apply bus gain to legacy tracks too; clips already receive it above.
  for (const input of audioTrackInputs) {
    if (input.track.id.startsWith('clip:')) continue;
    const bus = input.track.busId ? busById.get(input.track.busId) : undefined;
    if (input.track.gainDb) input.track.volume *= Math.pow(10, input.track.gainDb / 20);
    if (bus?.gainDb) input.track.volume *= Math.pow(10, bus.gainDb / 20);
    input.track.volume *= masterGain;
  }

  return {
    mediaFilesByKey,
    mediaFilesById,
    keyToFileId,
    audioTrackInputs,
    videoAudioInputs,
  };
}

/**
 * Builds chained FFmpeg `atempo` filters for arbitrary playback speeds (0.25x..4.0x),
 * since a single `atempo` filter only supports [0.5, 2.0].
 */
export function buildAtempoFilters(playbackRate: number): string[] {
  const clamped = Math.max(0.25, Math.min(4.0, playbackRate));
  if (Math.abs(clamped - 1) < 0.005) return [];
  const filters: string[] = [];
  let remaining = clamped;
  while (remaining > 2.0) {
    filters.push('atempo=2.0');
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    filters.push('atempo=0.5');
    remaining /= 0.5;
  }
  filters.push(`atempo=${remaining.toFixed(4)}`);
  return filters;
}

export function buildStereoPanFilter(pan = 0): string | null {
  const clamped = Math.max(-1, Math.min(1, Number.isFinite(pan) ? pan : 0));
  if (Math.abs(clamped) < 0.01) return null;
  const angle = ((clamped + 1) * Math.PI) / 4;
  const leftGain = Math.cos(angle);
  const rightGain = Math.sin(angle);
  return `pan=stereo|c0=${leftGain.toFixed(4)}*c0|c1=${rightGain.toFixed(4)}*c1`;
}

export function buildVoiceoverDuckingFilter(
  track: MotionAudioTrack,
  allAudioInputs: ResolvedAudioTrackInput[],
  defaultDuckMultiplier = 0.35,
): string | null {
  if (track.ducking?.enabled === false) return null;
  const shouldDuck =
    track.duckingDb !== undefined ||
    track.ducking?.enabled === true ||
    track.role === 'music' ||
    track.bus === 'music' ||
    track.role === 'ambience' ||
    track.bus === 'ambience';
  if (!shouldDuck) return null;

  const voiceWindows = allAudioInputs
    .map(item => item.track)
    .filter(other => other.id !== track.id && !other.muted && other.volume > 0 && (other.role === 'voiceover' || other.bus === 'voiceover'))
    .map(other => ({
      startSec: Math.max(0, other.startMs / 1000),
      endSec: Math.max(0, (other.startMs + other.durationMs) / 1000),
    }))
    .filter(w => w.endSec > w.startSec);

  if (voiceWindows.length === 0) return null;
  const targetGain = Math.max(0.05, Math.min(1, track.duckingDb !== undefined
    ? Math.pow(10, Math.max(-36, Math.min(0, track.duckingDb)) / 20)
    : track.ducking?.targetGain ?? defaultDuckMultiplier));
  const trackOffsetSec = Math.max(0, track.startMs / 1000);
  const condition = voiceWindows
    .map(w => `between(t+${trackOffsetSec.toFixed(3)}\\,${w.startSec.toFixed(3)}\\,${w.endSec.toFixed(3)})`)
    .join('+');
  return `volume='if(gt(${condition},0),${targetGain.toFixed(3)},1.000)':eval=frame`;
}

/**
 * Builds complete FFmpeg input flags and `-filter_complex` audio mixing graph combining:
 * - Base silent stereo clock (`[1:a]`, `anullsrc`) so output always has valid AAC audio matching total duration.
 * - All unmuted `project.audioTracks` (supporting `startMs`, `durationMs`, `trimStartMs`, `trimEndMs`, `playbackRate`, `loop`, `volume`, `pan`, `fadeInMs`, `fadeOutMs`, and automatic voiceover ducking).
 * - All unmuted `video` layers that have embedded audio (supporting `sceneStartMs + layer.startMs`, `trimStartMs`, `trimEndMs`, `playbackRate`, `loop`, `volume`).
 */
export function buildMotionFfmpegAudioArgs(params: {
  totalDurationSec: number;
  audioTrackInputs: ResolvedAudioTrackInput[];
  videoAudioInputs: ResolvedVideoAudioInput[];
}): { inputArgs: string[]; filterAndMapArgs: string[] } {
  const { totalDurationSec, audioTrackInputs, videoAudioInputs } = params;
  const inputArgs: string[] = [
    '-f', 'lavfi',
    '-t', totalDurationSec.toFixed(3),
    '-i', 'anullsrc=r=48000:cl=stereo',
  ];

  const totalAudioSources = audioTrackInputs.length + videoAudioInputs.length;
  if (totalAudioSources === 0) {
    return {
      inputArgs,
      filterAndMapArgs: ['-map', '0:v:0', '-map', '1:a:0'],
    };
  }

  const filterChains: string[] = ['[1:a]volume=0.0[a0]'];
  const mixLabels: string[] = ['[a0]'];
  let nextInputIdx = 2;

  for (let i = 0; i < audioTrackInputs.length; i += 1) {
    const { track, filePath } = audioTrackInputs[i];
    const inputIdx = nextInputIdx;
    nextInputIdx += 1;

    const trimStartSec = Math.max(0, (track.trimStartMs ?? 0) / 1000);
    const trimEndSec = track.trimEndMs && track.trimEndMs > (track.trimStartMs ?? 0) ? track.trimEndMs / 1000 : null;
    const trackDurSec = Math.max(0.1, track.durationMs / 1000);
    const playbackRate = Math.max(0.25, Math.min(4.0, track.playbackRate ?? 1));
    const sourceDurNeeded = trackDurSec * playbackRate;
    const delayMs = Math.max(0, Math.round(track.startMs));
    const vol = Math.max(0, Math.min(1.5, track.volume));
    const fadeInSec = Math.max(0, Math.min(trackDurSec * 0.5, (track.fadeInMs ?? 0) / 1000));
    const fadeOutSec = Math.max(0, Math.min(trackDurSec * 0.5, (track.fadeOutMs ?? 0) / 1000));
    const shouldLoop = Boolean(track.loop);

    if (shouldLoop && !trimEndSec) {
      inputArgs.push('-stream_loop', '-1');
    }
    inputArgs.push('-i', filePath);

    const chain: string[] = ['aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo'];
    if (shouldLoop && trimEndSec) {
      const segDur = Math.max(0.05, trimEndSec - trimStartSec);
      const segSamples = Math.max(2400, Math.round(segDur * 48000));
      chain.push(`atrim=start=${trimStartSec.toFixed(3)}:end=${trimEndSec.toFixed(3)}`);
      chain.push('asetpts=PTS-STARTPTS');
      chain.push(`aloop=loop=-1:size=${segSamples}`);
      chain.push(`atrim=duration=${sourceDurNeeded.toFixed(3)}`);
    } else if (trimEndSec && !shouldLoop) {
      const effectiveDur = Math.min(sourceDurNeeded, Math.max(0.05, trimEndSec - trimStartSec));
      chain.push(`atrim=start=${trimStartSec.toFixed(3)}:duration=${effectiveDur.toFixed(3)}`);
    } else {
      chain.push(`atrim=start=${trimStartSec.toFixed(3)}:duration=${sourceDurNeeded.toFixed(3)}`);
    }
    chain.push('asetpts=PTS-STARTPTS');
    const tempoFilters = buildAtempoFilters(playbackRate);
    if (tempoFilters.length > 0) {
      chain.push(...tempoFilters);
      chain.push(`atrim=duration=${trackDurSec.toFixed(3)}`);
      chain.push('asetpts=PTS-STARTPTS');
    }
    chain.push(`volume=${vol.toFixed(3)}`);
    const panFilter = buildStereoPanFilter(track.pan);
    if (panFilter) chain.push(panFilter);
    if (fadeInSec > 0.02) chain.push(`afade=t=in:st=0:d=${fadeInSec.toFixed(3)}`);
    if (fadeOutSec > 0.02) chain.push(`afade=t=out:st=${Math.max(0, trackDurSec - fadeOutSec).toFixed(3)}:d=${fadeOutSec.toFixed(3)}`);
    if (delayMs > 0) chain.push(`adelay=${delayMs}|${delayMs}`);
    const duckingFilter = buildVoiceoverDuckingFilter(track, audioTrackInputs);
    if (duckingFilter) chain.push(duckingFilter);

    const label = `[at${i}]`;
    filterChains.push(`[${inputIdx}:a]${chain.join(',')}${label}`);
    mixLabels.push(label);
  }

  for (let i = 0; i < videoAudioInputs.length; i += 1) {
    const { layer, sceneStartMs, sceneDurationMs, filePath } = videoAudioInputs[i];
    const inputIdx = nextInputIdx;
    nextInputIdx += 1;

    const cfg = layer.mediaConfig;
    const layerStartInScene = Math.max(0, layer.startMs);
    const layerEndInScene = Math.min(sceneDurationMs, Math.max(layerStartInScene + 100, layer.endMs));
    const layerDurSec = Math.max(0.1, (layerEndInScene - layerStartInScene) / 1000);
    const delayMs = Math.max(0, Math.round(sceneStartMs + layerStartInScene));
    const trimStartSec = Math.max(0, (cfg?.trimStartMs ?? 0) / 1000);
    const trimEndSec = cfg?.trimEndMs && cfg.trimEndMs > (cfg?.trimStartMs ?? 0) ? cfg.trimEndMs / 1000 : null;
    const playbackRate = Math.max(0.25, Math.min(4.0, cfg?.playbackRate ?? 1));
    const vol = Math.max(0, Math.min(1.5, cfg?.volume ?? 1));
    const shouldLoop = Boolean(cfg?.loop ?? true);

    if (shouldLoop && !trimEndSec) {
      inputArgs.push('-stream_loop', '-1');
    }
    inputArgs.push('-i', filePath);

    const chain: string[] = ['aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo'];
    const sourceDurNeeded = layerDurSec * playbackRate;
    if (shouldLoop && trimEndSec) {
      const segDur = Math.max(0.05, trimEndSec - trimStartSec);
      const segSamples = Math.max(2400, Math.round(segDur * 48000));
      chain.push(`atrim=start=${trimStartSec.toFixed(3)}:end=${trimEndSec.toFixed(3)}`);
      chain.push('asetpts=PTS-STARTPTS');
      chain.push(`aloop=loop=-1:size=${segSamples}`);
      chain.push(`atrim=duration=${sourceDurNeeded.toFixed(3)}`);
    } else if (trimEndSec && !shouldLoop) {
      const effectiveSrcDur = Math.min(sourceDurNeeded, Math.max(0.05, trimEndSec - trimStartSec));
      chain.push(`atrim=start=${trimStartSec.toFixed(3)}:duration=${effectiveSrcDur.toFixed(3)}`);
    } else {
      chain.push(`atrim=start=${trimStartSec.toFixed(3)}:duration=${sourceDurNeeded.toFixed(3)}`);
    }
    chain.push('asetpts=PTS-STARTPTS');
    chain.push(...buildAtempoFilters(playbackRate));
    chain.push(`atrim=duration=${layerDurSec.toFixed(3)}`);
    chain.push('asetpts=PTS-STARTPTS');
    chain.push(`volume=${vol.toFixed(3)}`);
    if (delayMs > 0) chain.push(`adelay=${delayMs}|${delayMs}`);

    const label = `[va${i}]`;
    filterChains.push(`[${inputIdx}:a]${chain.join(',')}${label}`);
    mixLabels.push(label);
  }

  filterChains.push(
    `${mixLabels.join('')}amix=inputs=${mixLabels.length}:duration=first:dropout_transition=0:normalize=0,alimiter=limit=0.95:attack=5:release=50[aout]`,
  );

  return {
    inputArgs,
    filterAndMapArgs: ['-filter_complex', filterChains.join(';'), '-map', '0:v:0', '-map', '[aout]'],
  };
}
