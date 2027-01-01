import { renderMotionFrameToCanvas } from './motionCanvasEngine';
import {
  MotionThreeRenderer,
  type MotionThreeEnvironmentPreparationResult,
} from './motionThreeRenderer';
import {
  computeVideoLayerTimeSec,
  evaluateMotionProjectAtTime,
  getProjectDurationMs,
} from './motionTimeline';
import type { MotionAudioTrack, MotionLayer, MotionProject } from './motionTypes';
import { collectMotionProjectAssetCredits, type MotionAssetCredit } from './motionAssetAttribution';
import type { MotionLocalReviewPreviewSession } from './motionReviewPreview';
import type { ExportVideoBitrateMbps } from '../exportCanvas';

export interface MotionExportProgress {
  stage: 'preparing' | 'rendering' | 'mixing-audio' | 'encoding';
  framesCompleted: number;
  totalFrames: number;
  percent: number;
  elapsedMs: number;
  etaSeconds: number | null;
  fpsMeasured: number | null;
}

export interface MotionWebmExportOptions {
  bitrateMbps: ExportVideoBitrateMbps;
  imageCache?: Map<string, HTMLImageElement>;
  videoCache?: Map<string, HTMLVideoElement>;
  resolvedAssetUrls?: Record<string, string>;
  threeRenderer?: MotionThreeRenderer | null;
  /**
   * Optional non-production local review-preview token forwarded when creating an owned
   * Three.js renderer. Always ignored/rejected in production builds.
   */
  localReviewPreview?: MotionLocalReviewPreviewSession | null;
  /** When true, any HDRI review rejection or load failure aborts export instead of falling back to procedural PMREM. */
  strictHdri?: boolean;
  /** Upper bound (ms) for decoding each inline SVG layer before warning and continuing. Defaults to 10_000 ms. */
  svgDecodeTimeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (progress: MotionExportProgress) => void;
  onAttributionCredits?: (credits: MotionAssetCredit[]) => void;
}

export interface MotionWebmExportResult {
  blob: Blob;
  durationSec: number;
  totalFrames: number;
  mimeType: string;
  hasAudio: boolean;
  warnings: string[];
  hdriLoadedSlugs: string[];
  hdriFallbackUsed: boolean;
  hdriWarnings: string[];
}

export interface MotionExportThreePreparer {
  isAvailable(): boolean;
  prepareEnvironmentAssets(
    layers: readonly MotionLayer[],
    appOrigin?: string,
    options?: { signal?: AbortSignal },
  ): Promise<MotionThreeEnvironmentPreparationResult>;
  prepareGltfAssets(
    layers: readonly MotionLayer[],
    appOrigin?: string,
    options?: { signal?: AbortSignal },
  ): Promise<{ loaded: number; errors: string[] }>;
  getGltfLoadErrors(): string[];
  dispose(): void;
}

export interface MotionExportPreparationResult {
  workingImageCache: Map<string, HTMLImageElement>;
  warnings: string[];
  hdriLoadedSlugs: string[];
  hdriFallbackUsed: boolean;
  hdriWarnings: string[];
}

const DEFAULT_SVG_DECODE_TIMEOUT_MS = 10_000;

export function decodeInlineSvgWithBounds(
  svgMarkup: string,
  layerName: string,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<HTMLImageElement> {
  const timeoutMs = Number.isFinite(options.timeoutMs) && (options.timeoutMs ?? 0) > 0
    ? Math.min(30_000, Math.floor(options.timeoutMs!))
    : DEFAULT_SVG_DECODE_TIMEOUT_MS;

  if (options.signal?.aborted) {
    const abortErr = new Error('Motion export aborted.');
    abortErr.name = 'AbortError';
    return Promise.reject(abortErr);
  }

  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    let settled = false;

    const cleanup = () => {
      globalThis.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      options.signal?.removeEventListener('abort', onAbort);
    };

    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      img.src = '';
      const abortErr = new Error('Motion export aborted.');
      abortErr.name = 'AbortError';
      reject(abortErr);
    };

    const timer = globalThis.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      img.src = '';
      reject(new Error(`Timed out decoding inline SVG layer "${layerName}" after ${timeoutMs}ms.`));
    }, timeoutMs);

    options.signal?.addEventListener('abort', onAbort, { once: true });

    img.onload = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(img);
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Failed to decode inline SVG layer "${layerName}".`));
    };

    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
  });
}

/**
 * Prepares inline SVG layers, HDRI environments, and GLTF assets inside a protected,
 * abort-aware lifecycle. Surfaces every HDRI review rejection or load failure honestly
 * (never silently claiming HDRI success when procedural PMREM fallback was used) and
 * ensures callers can dispose owned WebGL renderers cleanly on any failure or abort.
 */
export async function prepareMotionExportResources(
  project: MotionProject,
  options: {
    threeRenderer: MotionExportThreePreparer | null;
    needsThree: boolean;
    imageCache?: Map<string, HTMLImageElement>;
    strictHdri?: boolean;
    svgDecodeTimeoutMs?: number;
    appOrigin?: string;
    signal?: AbortSignal;
    decodeSvgImage?: (
      svgMarkup: string,
      layerName: string,
      decodeOptions: { timeoutMs?: number; signal?: AbortSignal },
    ) => Promise<HTMLImageElement>;
  },
): Promise<MotionExportPreparationResult> {
  const warnings: string[] = [];
  const hdriWarnings: string[] = [];
  let hdriLoadedSlugs: string[] = [];
  let hdriFallbackUsed = false;

  const checkAbort = () => {
    if (options.signal?.aborted) {
      const abortErr = new Error('Motion export aborted.');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
  };

  checkAbort();

  const workingImageCache = new Map(options.imageCache ?? []);
  const decodeSvg = options.decodeSvgImage ?? decodeInlineSvgWithBounds;

  for (const scene of project.scenes) {
    for (const layer of scene.layers) {
      if (!layer.visible || layer.kind !== 'svg' || !layer.svgConfig?.svgMarkup) continue;
      if (workingImageCache.has(layer.id)) continue;
      checkAbort();
      try {
        const decoded = await decodeSvg(layer.svgConfig.svgMarkup, layer.name, {
          timeoutMs: options.svgDecodeTimeoutMs,
          signal: options.signal,
        });
        checkAbort();
        workingImageCache.set(layer.id, decoded);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') throw err;
        const message = err instanceof Error ? err.message : `Failed to decode SVG layer "${layer.name}".`;
        warnings.push(`SVG layer notice: ${message}`);
      }
    }
  }

  checkAbort();
  const { needsThree, threeRenderer } = options;
  assertMotionWebmRendererAvailability(needsThree, Boolean(threeRenderer?.isAvailable()));

  if (threeRenderer) {
    const threeLayers = project.scenes.flatMap(scene =>
      scene.layers.filter(layer => layer.visible && (layer.kind === 'map-3d' || layer.kind === 'object-3d')),
    );
    const appOrigin = options.appOrigin ?? (typeof window !== 'undefined' ? window.location.origin : '');

    const envPrep = await threeRenderer.prepareEnvironmentAssets(threeLayers, appOrigin, {
      signal: options.signal,
    });
    checkAbort();

    hdriLoadedSlugs = [...envPrep.slugs];
    hdriFallbackUsed = envPrep.fallbackUsed || envPrep.fallbackSlugs.length > 0;

    if (envPrep.errors.length > 0) {
      for (const message of envPrep.errors) {
        hdriWarnings.push(message);
        warnings.push(`HDRI environment notice: ${message}`);
      }
    } else if (hdriFallbackUsed) {
      const fallbackMsg = `HDRI environment fallback used (${envPrep.fallbackSlugs.join(', ')}); rendered with procedural studio PMREM.`;
      hdriWarnings.push(fallbackMsg);
      warnings.push(`HDRI environment notice: ${fallbackMsg}`);
    }

    if (options.strictHdri && (envPrep.errors.length > 0 || hdriFallbackUsed)) {
      throw new Error(`Strict HDRI export failed: ${hdriWarnings.join(' ')}`);
    }

    const gltfLayers = threeLayers.filter(layer => layer.kind === 'object-3d' && layer.threeConfig?.gltfAsset);
    const gltfPreparation = await options.threeRenderer.prepareGltfAssets(gltfLayers, appOrigin, {
      signal: options.signal,
    });
    checkAbort();

    const gltfWarnings = [...new Set([...gltfPreparation.errors, ...options.threeRenderer.getGltfLoadErrors()])];
    warnings.push(...gltfWarnings.map(message => `3D model notice: ${message}`));
  }

  return {
    workingImageCache,
    warnings,
    hdriLoadedSlugs,
    hdriFallbackUsed,
    hdriWarnings,
  };
}

/**
 * Runs an export callback with an optional owned Three.js renderer, guaranteeing
 * disposal whenever preparation or execution fails or is aborted.
 */
export async function withManagedMotionExportThreeRenderer<T>(
  options: {
    needsThree: boolean;
    providedRenderer?: MotionExportThreePreparer | null;
    createRenderer: () => MotionExportThreePreparer;
  },
  run: (renderer: MotionExportThreePreparer | null) => Promise<T>,
): Promise<T> {
  const ownsThree = !options.providedRenderer && options.needsThree;
  const renderer = options.providedRenderer ?? (ownsThree ? options.createRenderer() : null);
  try {
    return await run(renderer);
  } finally {
    if (ownsThree) {
      renderer?.dispose();
    }
  }
}

export interface OfflineAudioTrackPlan {
  trackId: string;
  name: string;
  role: MotionAudioTrack['role'];
  sourceUrl: string | null;
  startSec: number;
  durationSec: number;
  trimStartSec: number;
  trimEndSec: number | null;
  loop: boolean;
  volume: number;
  fadeInSec: number;
  fadeOutSec: number;
  duckWindows: Array<{ startSec: number; endSec: number }>;
}

/**
 * Pure deterministic planner for offline multi-track audio mixing.
 * Resolves track URLs, trims, fades, loop bounds, and automatic voiceover ducking windows.
 */
export function computeOfflineAudioMixPlan(
  project: MotionProject,
  totalDurationSec: number,
  resolvedAssetUrls: Record<string, string> = {},
): OfflineAudioTrackPlan[] {
  const assetById = new Map(project.assets.map(a => [a.id, a]));
  const voiceoverWindows = project.audioTracks
    .filter(t => !t.muted && t.volume > 0.005 && t.role === 'voiceover' && t.durationMs > 0)
    .map(t => ({
      startSec: Math.max(0, Math.min(totalDurationSec, t.startMs / 1000)),
      endSec: Math.max(0, Math.min(totalDurationSec, (t.startMs + t.durationMs) / 1000)),
    }))
    .filter(w => w.endSec > w.startSec)
    .sort((a, b) => a.startSec - b.startSec);

  const plans: OfflineAudioTrackPlan[] = [];
  for (const track of project.audioTracks) {
    if (track.muted || track.volume <= 0.005) continue;
    const startSec = Math.max(0, track.startMs / 1000);
    if (startSec >= totalDurationSec) continue;
    const durationSec = Math.max(0.05, Math.min(totalDurationSec - startSec, track.durationMs / 1000));
    const trimStartSec = Math.max(0, (track.trimStartMs ?? 0) / 1000);
    const trimEndSec =
      track.trimEndMs && track.trimEndMs > (track.trimStartMs ?? 0)
        ? track.trimEndMs / 1000
        : null;
    const fadeInSec = Math.max(0, Math.min(durationSec * 0.5, (track.fadeInMs ?? 0) / 1000));
    const fadeOutSec = Math.max(0, Math.min(durationSec * 0.5, (track.fadeOutMs ?? 0) / 1000));

    const linkedAsset = track.assetId ? assetById.get(track.assetId) : undefined;
    const objectKey = track.objectKey || linkedAsset?.objectKey;
    const sourceUrl =
      (objectKey ? resolvedAssetUrls[objectKey] : undefined) ||
      track.src ||
      linkedAsset?.localUrl ||
      linkedAsset?.dataUrl ||
      null;

    // Music beds automatically duck during active voiceover windows
    const duckWindows =
      track.role === 'music'
        ? voiceoverWindows
            .map(w => ({
              startSec: Math.max(startSec, w.startSec),
              endSec: Math.min(startSec + durationSec, w.endSec),
            }))
            .filter(w => w.endSec > w.startSec)
        : [];

    plans.push({
      trackId: track.id,
      name: track.name,
      role: track.role,
      sourceUrl,
      startSec,
      durationSec,
      trimStartSec,
      trimEndSec,
      loop: Boolean(track.loop),
      volume: Math.max(0, Math.min(1.5, track.volume)),
      fadeInSec,
      fadeOutSec,
      duckWindows,
    });
  }
  return plans;
}

function projectNeedsThree(project: MotionProject): boolean {
  return project.scenes.some(scene =>
    scene.layers.some(layer => layer.visible && (layer.kind === 'map-3d' || layer.kind === 'object-3d')),
  );
}

/**
 * Enforces the WebM audio contract: a project with active audio tracks must never
 * produce a successful video-only file. Projects with no active audio may export silently.
 */
export function assertMotionWebmAudioTrackIntegrity(expectedTrackCount: number, hasAudioTrack: boolean): void {
  if (expectedTrackCount > 0 && !hasAudioTrack) {
    throw new Error('WebM export was stopped because this project has active audio tracks but the output contains no audio track. Use the server MP4 export or resolve the audio issue before retrying.');
  }
}

/**
 * Browser WebM must not encode placeholder 3D frames when WebGL is unavailable.
 * Preview may show labelled fallbacks, but export requires the native renderer.
 */
export function assertMotionWebmRendererAvailability(requiresThree: boolean, webglAvailable: boolean): void {
  if (requiresThree && !webglAvailable) {
    throw new Error('WEBGL_UNAVAILABLE_ON_BROWSER_EXPORT: This project contains visible 3D layers, but WebGL is unavailable. Use the server MP4 export or enable a supported WebGL renderer before exporting.');
  }
}

/**
 * Browser WebM currently mixes project audio tracks but cannot reliably demux audio
 * embedded in video files. Reject potentially audible video layers instead of
 * silently exporting without their sound. Server MP4 probes each file and mixes
 * embedded audio when present, so it remains the supported route for these projects.
 */
export function assertMotionWebmEmbeddedVideoAudioSupport(project: MotionProject): void {
  const candidates = project.scenes.flatMap(scene => scene.layers).filter(layer =>
    layer.visible &&
    layer.kind === 'video' &&
    layer.mediaConfig?.muted !== true &&
    (layer.mediaConfig?.volume ?? 1) > 0.01,
  );
  if (candidates.length > 0) {
    const names = candidates.slice(0, 3).map(layer => `"${layer.name}"`).join(', ');
    const suffix = candidates.length > 3 ? ` and ${candidates.length - 3} more` : '';
    throw new Error(
      `Cannot export this project as browser WebM: ${names}${suffix} ${candidates.length === 1 ? 'may contain' : 'may contain'} embedded audio, which this export path cannot preserve yet. Use server MP4 export, or explicitly mute those video layers.`,
    );
  }
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw new DOMException('Export cancelled by user.', 'AbortError');
  }
}

async function seekVideoForOfflineExport(video: HTMLVideoElement, targetSec: number): Promise<void> {
  if (video.readyState < 2) return;
  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : targetSec + 1;
  const clamped = Math.max(0, Math.min(Math.max(0, duration - 0.004), targetSec));
  if (Math.abs(video.currentTime - clamped) <= 0.01) return;

  await new Promise<void>(resolve => {
    const timer = window.setTimeout(() => {
      cleanup();
      resolve();
    }, 1200);
    const done = () => {
      cleanup();
      resolve();
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('seeked', done);
      video.removeEventListener('error', done);
    };
    video.addEventListener('seeked', done);
    video.addEventListener('error', done);
    try {
      video.currentTime = clamped;
    } catch {
      cleanup();
      resolve();
    }
  });
}

/**
 * Renders all unmuted project audio tracks into a single stereo 48kHz AudioBuffer
 * using OfflineAudioContext with fades, trims, looping, voiceover ducking, and limiting.
 */
async function renderOfflineMixedAudioBuffer(
  project: MotionProject,
  totalDurationSec: number,
  resolvedAssetUrls: Record<string, string>,
  signal?: AbortSignal,
): Promise<{ buffer: AudioBuffer | null; warnings: string[]; expectedTrackCount: number }> {
  const warnings: string[] = [];
  const plans = computeOfflineAudioMixPlan(project, totalDurationSec, resolvedAssetUrls);
  if (plans.length === 0) {
    return { buffer: null, warnings, expectedTrackCount: 0 };
  }

  const OfflineCtx =
    typeof OfflineAudioContext !== 'undefined'
      ? OfflineAudioContext
      : (globalThis as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;

  if (!OfflineCtx) {
    throw new Error('Cannot export this project as WebM with audio: OfflineAudioContext is unavailable. Use the server MP4 export instead.');
  }

  const sampleRate = 48000;
  const totalSamples = Math.max(1, Math.ceil(totalDurationSec * sampleRate));
  const offlineCtx = new OfflineCtx(2, totalSamples, sampleRate);

  // Master compressor to prevent clipping when multiple tracks overlap
  const compressor = offlineCtx.createDynamicsCompressor();
  compressor.threshold.setValueAtTime(-12, 0);
  compressor.knee.setValueAtTime(10, 0);
  compressor.ratio.setValueAtTime(4, 0);
  compressor.attack.setValueAtTime(0.003, 0);
  compressor.release.setValueAtTime(0.15, 0);
  compressor.connect(offlineCtx.destination);

  let decodedCount = 0;

  for (const plan of plans) {
    throwIfAborted(signal);
    if (!plan.sourceUrl) {
      throw new Error(`Cannot export this project as WebM: audio track "${plan.name}" has no readable source. Re-link the audio or use the server MP4 export.`);
    }

    try {
      const response = await fetch(plan.sourceUrl, { signal });
      if (!response.ok) {
        throw new Error(`Cannot export this project as WebM: audio track "${plan.name}" could not be loaded (HTTP ${response.status}).`);
      }
      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        throw new Error(`Cannot export this project as WebM: audio track "${plan.name}" was not found at ${plan.sourceUrl}.`);
      }
      const arrayBuf = await response.arrayBuffer();
      throwIfAborted(signal);
      const decoded = await offlineCtx.decodeAudioData(arrayBuf.slice(0));

      const source = offlineCtx.createBufferSource();
      source.buffer = decoded;

      const safeTrimStart = Math.min(Math.max(0, plan.trimStartSec), Math.max(0, decoded.duration - 0.02));
      const safeTrimEnd =
        plan.trimEndSec !== null
          ? Math.min(decoded.duration, Math.max(safeTrimStart + 0.05, plan.trimEndSec))
          : decoded.duration;
      const clipSpan = Math.max(0.05, safeTrimEnd - safeTrimStart);

      if (plan.loop) {
        source.loop = true;
        source.loopStart = safeTrimStart;
        source.loopEnd = safeTrimEnd;
      }

      // Envelope gain node (volume + fadeIn + fadeOut)
      const envGain = offlineCtx.createGain();
      const t0 = plan.startSec;
      const tEnd = Math.min(totalDurationSec, t0 + plan.durationSec);
      const effectiveDur = Math.max(0.05, tEnd - t0);

      if (plan.fadeInSec > 0.01) {
        envGain.gain.setValueAtTime(0.0001, t0);
        envGain.gain.linearRampToValueAtTime(plan.volume, Math.min(tEnd, t0 + plan.fadeInSec));
      } else {
        envGain.gain.setValueAtTime(plan.volume, t0);
      }

      if (plan.fadeOutSec > 0.01) {
        const fadeOutStart = Math.max(t0 + plan.fadeInSec, tEnd - plan.fadeOutSec);
        envGain.gain.setValueAtTime(plan.volume, fadeOutStart);
        envGain.gain.linearRampToValueAtTime(0.0001, tEnd);
      }

      // Separate ducking gain node so music smoothly ducks during voiceover without colliding with fade ramps
      const duckGain = offlineCtx.createGain();
      duckGain.gain.setValueAtTime(1.0, 0);
      for (const win of plan.duckWindows) {
        const rampDownStart = Math.max(t0, win.startSec - 0.08);
        const rampDownEnd = Math.min(win.endSec, win.startSec + 0.08);
        const rampUpStart = Math.max(rampDownEnd, win.endSec - 0.05);
        const rampUpEnd = Math.min(tEnd, win.endSec + 0.16);
        duckGain.gain.setValueAtTime(1.0, rampDownStart);
        duckGain.gain.linearRampToValueAtTime(0.35, rampDownEnd);
        duckGain.gain.setValueAtTime(0.35, rampUpStart);
        duckGain.gain.linearRampToValueAtTime(1.0, rampUpEnd);
      }

      source.connect(envGain);
      envGain.connect(duckGain);
      duckGain.connect(compressor);

      const playDur = plan.loop ? effectiveDur : Math.min(effectiveDur, clipSpan);
      source.start(t0, safeTrimStart, playDur);
      decodedCount += 1;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      if (err instanceof Error && err.message.startsWith('Cannot export this project as WebM:')) throw err;
      const detail = err instanceof Error ? ` ${err.message}` : '';
      throw new Error(`Cannot export this project as WebM: audio track "${plan.name}" could not be decoded.${detail}`);
    }
  }

  if (decodedCount !== plans.length) {
    throw new Error(`Cannot export this project as WebM: mixed ${decodedCount} of ${plans.length} active audio tracks.`);
  }

  throwIfAborted(signal);
  const rendered = await offlineCtx.startRendering();

  // Soft-clip safety limiter across all channels to prevent any peak > 0.98
  for (let ch = 0; ch < rendered.numberOfChannels; ch += 1) {
    const data = rendered.getChannelData(ch);
    for (let i = 0; i < data.length; i += 1) {
      const s = data[i];
      if (s > 0.98 || s < -0.98) {
        data[i] = Math.tanh(s) * 0.98;
      }
    }
  }

  return { buffer: rendered, warnings, expectedTrackCount: plans.length };
}

export type MotionLocalVideoFormat = 'mp4' | 'webm';

export interface MotionLocalVideoExportOptions extends MotionWebmExportOptions {
  /** Target container format: 'mp4' (H.264/AAC) or 'webm' (VP8/VP9/Opus). Defaults to 'webm'. */
  container?: MotionLocalVideoFormat;
}

export interface MotionFrameImageExportOptions {
  format?: 'webp' | 'png';
  quality?: number;
  imageCache?: Map<string, HTMLImageElement>;
  videoCache?: Map<string, HTMLVideoElement>;
  threeRenderer?: MotionThreeRenderer | null;
  localReviewPreview?: MotionLocalReviewPreviewSession | null;
  signal?: AbortSignal;
}

function yieldToBrowserFrame(): Promise<void> {
  return new Promise(resolve => {
    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      window.setTimeout(resolve, 4);
    } else {
      setTimeout(resolve, 4);
    }
  });
}

/**
 * Exports a single Motion Studio frame at `timeMs` as a crisp WebP or PNG image Blob.
 */
export async function exportMotionFrameImageBlob(
  project: MotionProject,
  timeMs: number,
  options: MotionFrameImageExportOptions = {},
): Promise<{ blob: Blob; mimeType: string; extension: 'webp' | 'png' }> {
  const format = options.format ?? 'webp';
  const quality = options.quality ?? 0.94;
  throwIfAborted(options.signal);

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(320, Math.floor(project.width / 2) * 2);
  canvas.height = Math.max(320, Math.floor(project.height / 2) * 2);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for frame export.');
  }

  const needsThree = projectNeedsThree(project);
  const ownsThree = !options.threeRenderer && needsThree;
  const threeRenderer = options.threeRenderer ?? (ownsThree
    ? new MotionThreeRenderer({
        qualityProfile: 'production',
        localReviewPreview: options.localReviewPreview,
      })
    : null);

  try {
    const prepared = await prepareMotionExportResources(project, {
      threeRenderer,
      needsThree,
      imageCache: options.imageCache,
      signal: options.signal,
    });

    renderMotionFrameToCanvas(ctx, project, timeMs, {
      threeRenderer,
      imageCache: prepared.workingImageCache,
      videoCache: options.videoCache,
      showSelectionOverlay: false,
    });

    const preferredMime = format === 'webp' ? 'image/webp' : 'image/png';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        result => {
          if (result && result.size > 0) {
            resolve(result);
            return;
          }
          // Fallback to PNG if a browser lacks image/webp canvas encoding
          canvas.toBlob(
            fallback => {
              if (fallback && fallback.size > 0) resolve(fallback);
              else reject(new Error('Could not encode the current Motion Studio frame.'));
            },
            'image/png',
          );
        },
        preferredMime,
        quality,
      );
    });

    const actualExt: 'webp' | 'png' = blob.type === 'image/webp' ? 'webp' : 'png';
    return { blob, mimeType: blob.type || preferredMime, extension: actualExt };
  } finally {
    if (ownsThree) threeRenderer?.dispose();
  }
}

/**
 * Fast, non-blocking local browser Motion Studio video export (MP4 or WebM) using
 * WebCodecs + Mediabunny with explicit project-time timestamps, offline multi-track audio
 * mixing, and periodic event-loop yields so the editor UI and Cancel stay responsive.
 */
export async function recordMotionProjectLocalVideo(
  project: MotionProject,
  options: MotionLocalVideoExportOptions,
): Promise<MotionWebmExportResult> {
  const container: MotionLocalVideoFormat = options.container ?? 'webm';
  const formatLabel = container === 'mp4' ? 'MP4' : 'WebM';

  if (typeof VideoEncoder === 'undefined') {
    throw new Error(`This browser does not support WebCodecs video encoding. Use the server MP4 export instead.`);
  }

  throwIfAborted(options.signal);
  assertMotionWebmEmbeddedVideoAudioSupport(project);

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }

  // Keep the encoder out of the initial Motion Studio bundle; load it only on export.
  const {
    AudioBufferSource,
    BufferTarget,
    CanvasSource,
    Mp4OutputFormat,
    Output,
    Quality,
    WebMOutputFormat,
    getFirstEncodableAudioCodec,
    getFirstEncodableVideoCodec,
  } = await import('mediabunny');

  options.onAttributionCredits?.(collectMotionProjectAssetCredits(project));

  const startedAt = performance.now();
  const totalDurationMs = Math.max(500, getProjectDurationMs(project));
  const fps = project.fps;
  if (!Number.isFinite(fps) || fps <= 0) {
    throw new Error('The project frame rate is invalid.');
  }

  const totalFrames = Math.max(2, Math.ceil((totalDurationMs / 1000) * fps));
  const frameDurationSec = 1 / fps;
  const durationSec = totalFrames * frameDurationSec;

  options.onProgress?.({
    stage: 'preparing',
    framesCompleted: 0,
    totalFrames,
    percent: 0,
    elapsedMs: 0,
    etaSeconds: null,
    fpsMeasured: null,
  });

  const width = Math.max(320, Math.floor(project.width / 2) * 2);
  const height = Math.max(320, Math.floor(project.height / 2) * 2);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context for Motion Studio export.');
  }

  const format = container === 'mp4'
    ? new Mp4OutputFormat({ fastStart: 'in-memory' })
    : new WebMOutputFormat();
  const quality = new Quality({ bitrate: options.bitrateMbps * 1_000_000 });

  // Prefer hardware/fast codecs first (avc for MP4; vp8 before software-heavy vp9 for WebM)
  const rawSupportedVideoCodecs = format.getSupportedVideoCodecs();
  const preferredVideoCodecs = container === 'mp4'
    ? [...rawSupportedVideoCodecs].sort((a, b) => (a === 'avc' ? -1 : b === 'avc' ? 1 : 0))
    : [...rawSupportedVideoCodecs].sort((a, b) => (a === 'vp8' ? -1 : b === 'vp8' ? 1 : 0));

  const codec = await getFirstEncodableVideoCodec(preferredVideoCodecs, {
    width,
    height,
    frameRate: fps,
    quality,
  });

  if (!codec) {
    throw new Error(
      `This browser or device cannot encode a compatible ${formatLabel} video at ${width}×${height} @ ${fps}fps. Try ${container === 'mp4' ? 'WebM or ' : ''}the server MP4 export instead.`,
    );
  }

  // Mix multi-track audio offline before opening muxer tracks
  options.onProgress?.({
    stage: 'mixing-audio',
    framesCompleted: 0,
    totalFrames,
    percent: 2,
    elapsedMs: Math.round(performance.now() - startedAt),
    etaSeconds: null,
    fpsMeasured: null,
  });

  const { buffer: mixedAudioBuffer, warnings, expectedTrackCount } = await renderOfflineMixedAudioBuffer(
    project,
    durationSec,
    options.resolvedAssetUrls ?? {},
    options.signal,
  );

  throwIfAborted(options.signal);

  let audioCodec: Awaited<ReturnType<typeof getFirstEncodableAudioCodec>> = null;
  if (mixedAudioBuffer && typeof AudioEncoder !== 'undefined') {
    const audioQuality = new Quality({ bitrate: 160_000 });
    audioCodec = await getFirstEncodableAudioCodec(format.getSupportedAudioCodecs(), {
      numberOfChannels: mixedAudioBuffer.numberOfChannels,
      sampleRate: mixedAudioBuffer.sampleRate,
      quality: audioQuality,
    });
    if (!audioCodec) {
      throw new Error(
        `Cannot export this project as ${formatLabel} with audio: this browser does not support a compatible ${container === 'mp4' ? 'AAC' : 'Opus'} encoder. Try ${container === 'mp4' ? 'WebM or ' : ''}the server MP4 export instead.`,
      );
    }
  } else if (mixedAudioBuffer && typeof AudioEncoder === 'undefined') {
    throw new Error(`Cannot export this project as ${formatLabel} with audio: WebCodecs AudioEncoder is unavailable. Use the server MP4 export instead.`);
  }

  const target = new BufferTarget();
  const output = new Output({ format, target });
  const videoSource = new CanvasSource(canvas, {
    codec,
    quality,
    // Realtime latencyMode prevents 1–2 fps software VP9 stalls while preserving target bitrate
    latencyMode: 'realtime',
    keyFrameInterval: 2,
  });
  output.addVideoTrack(videoSource);

  let audioSource: InstanceType<typeof AudioBufferSource> | null = null;
  if (expectedTrackCount > 0 && (!mixedAudioBuffer || !audioCodec)) {
    throw new Error(`Cannot export this project as ${formatLabel}: active audio tracks could not be included in the output. Use the server MP4 export instead.`);
  }
  if (mixedAudioBuffer && audioCodec) {
    audioSource = new AudioBufferSource({
      codec: audioCodec,
      quality: new Quality({ bitrate: 160_000 }),
    });
    output.addAudioTrack(audioSource);
  }
  assertMotionWebmAudioTrackIntegrity(expectedTrackCount, Boolean(audioSource));

  // Allocate the WebGL renderer only after audio preflight succeeds, and run ALL
  // preparation (SVG preloading, HDRI environment loading, GLTF asset loading) inside
  // the protected try/finally lifecycle so any failure or abort always disposes it.
  const needsThree = projectNeedsThree(project);
  const ownsThree = !options.threeRenderer && needsThree;
  const threeRenderer = options.threeRenderer ?? (ownsThree
    ? new MotionThreeRenderer({
        qualityProfile: 'production',
        localReviewPreview: options.localReviewPreview,
      })
    : null);

  let outputStarted = false;
  try {
    const prepared = await prepareMotionExportResources(project, {
      threeRenderer,
      needsThree,
      imageCache: options.imageCache,
      strictHdri: options.strictHdri,
      svgDecodeTimeoutMs: options.svgDecodeTimeoutMs,
      signal: options.signal,
    });
    warnings.push(...prepared.warnings);
    const { workingImageCache, hdriLoadedSlugs, hdriFallbackUsed, hdriWarnings } = prepared;

    await output.start();
    outputStarted = true;

    let lastYieldMs = performance.now();

    for (let frameIndex = 0; frameIndex < totalFrames; frameIndex += 1) {
      throwIfAborted(options.signal);
      // Recheck every frame so a mid-export WebGL context loss cannot become a placeholder video.
      assertMotionWebmRendererAvailability(projectNeedsThree(project), Boolean(threeRenderer?.isAvailable()));

      const frameTimeMs = (frameIndex / fps) * 1000;

      // Deterministic video layer seeking for parity with preview & server MP4
      if (options.videoCache && options.videoCache.size > 0) {
        const frame = evaluateMotionProjectAtTime(project, frameTimeMs);
        const evalLayers = [
          ...frame.activeScene.layers,
          ...(frame.outgoingScene ? frame.outgoingScene.layers : []),
        ];
        for (const el of evalLayers) {
          if (el.layer.kind !== 'video' || !el.visible) continue;
          const cfg = el.layer.mediaConfig;
          const vid =
            (cfg?.objectKey ? options.videoCache.get(cfg.objectKey) : undefined) ||
            (cfg?.assetId ? options.videoCache.get(cfg.assetId) : undefined) ||
            (cfg?.src ? options.videoCache.get(cfg.src) : undefined);
          if (vid) {
            await seekVideoForOfflineExport(vid, computeVideoLayerTimeSec(el));
          }
        }
      }

      renderMotionFrameToCanvas(ctx, project, frameTimeMs, {
        threeRenderer,
        imageCache: workingImageCache,
        videoCache: options.videoCache,
        showSelectionOverlay: false,
      });

      // Explicit timestamps are based only on the project frame index, never wall time.
      await videoSource.add(frameIndex * frameDurationSec, frameDurationSec);
      throwIfAborted(options.signal);

      const now = performance.now();
      const elapsedMs = now - startedAt;
      const completed = frameIndex + 1;
      const pct = Math.min(95, 4 + Math.round((completed / totalFrames) * 91));
      const fpsMeasured = elapsedMs > 250 ? completed / (elapsedMs / 1000) : null;
      const remainingFrames = totalFrames - completed;
      const etaSeconds =
        completed >= 6 && fpsMeasured && fpsMeasured > 0.1
          ? Math.max(0, Math.ceil(remainingFrames / fpsMeasured))
          : null;

      if (frameIndex === 0 || completed % Math.max(1, Math.floor(fps / 4)) === 0 || completed === totalFrames) {
        options.onProgress?.({
          stage: 'rendering',
          framesCompleted: completed,
          totalFrames,
          percent: pct,
          elapsedMs: Math.round(elapsedMs),
          etaSeconds,
          fpsMeasured: fpsMeasured ? Math.round(fpsMeasured * 10) / 10 : null,
        });
      }

      // Yield back to the browser event loop regularly so UI repaints and Cancel clicks remain instant.
      if (now - lastYieldMs >= 40) {
        await yieldToBrowserFrame();
        lastYieldMs = performance.now();
      }
    }

    throwIfAborted(options.signal);
    videoSource.close();

    if (audioSource && mixedAudioBuffer) {
      options.onProgress?.({
        stage: 'mixing-audio',
        framesCompleted: totalFrames,
        totalFrames,
        percent: 97,
        elapsedMs: Math.round(performance.now() - startedAt),
        etaSeconds: 1,
        fpsMeasured: null,
      });
      await audioSource.add(mixedAudioBuffer);
      audioSource.close();
    }

    options.onProgress?.({
      stage: 'encoding',
      framesCompleted: totalFrames,
      totalFrames,
      percent: 99,
      elapsedMs: Math.round(performance.now() - startedAt),
      etaSeconds: 0,
      fpsMeasured: null,
    });

    await output.finalize();
    const buffer = target.buffer;
    if (!buffer || buffer.byteLength === 0) {
      throw new Error(`The ${formatLabel} encoder completed without producing a video file.`);
    }

    const mimeType = await output.getMimeType();
    options.onProgress?.({
      stage: 'encoding',
      framesCompleted: totalFrames,
      totalFrames,
      percent: 100,
      elapsedMs: Math.round(performance.now() - startedAt),
      etaSeconds: 0,
      fpsMeasured: null,
    });

    return {
      blob: new Blob([buffer], { type: mimeType }),
      durationSec: Math.round(durationSec * 1000) / 1000,
      totalFrames,
      mimeType,
      hasAudio: Boolean(audioSource && mixedAudioBuffer),
      warnings,
      hdriLoadedSlugs,
      hdriFallbackUsed,
      hdriWarnings,
    };
  } catch (error) {
    if (outputStarted && output.state !== 'finalized' && output.state !== 'canceled') {
      await output.cancel().catch(() => undefined);
    }
    throw error;
  } finally {
    if (ownsThree) threeRenderer?.dispose();
  }
}

/**
 * Offline Motion Studio WebM export using explicit frame timestamps + offline mixed Opus audio.
 */
export async function recordMotionProjectToWebm(
  project: MotionProject,
  options: MotionWebmExportOptions,
): Promise<MotionWebmExportResult> {
  return await recordMotionProjectLocalVideo(project, { ...options, container: 'webm' });
}

/**
 * Offline Motion Studio MP4 export (H.264 / AAC) right in the browser via WebCodecs.
 */
export async function recordMotionProjectToMp4(
  project: MotionProject,
  options: MotionWebmExportOptions,
): Promise<MotionWebmExportResult> {
  return await recordMotionProjectLocalVideo(project, { ...options, container: 'mp4' });
}
