import { renderMotionFrameToCanvas } from '../../lib/motion/motionCanvasEngine';
import {
  createMotionLocalReviewPreviewSession,
  type MotionLocalReviewPreviewConfig,
  type MotionLocalReviewPreviewSession,
} from '../../lib/motion/motionReviewPreview';
import {
  MotionThreeRenderer,
  type MotionThreeRendererDiagnostics,
} from '../../lib/motion/motionThreeRenderer';
import {
  computeVideoLayerTimeSec,
  evaluateMotionProjectAtTime,
  type EvaluatedLayer,
} from '../../lib/motion/motionTimeline';
import type { MotionProject } from '../../lib/motion/motionTypes';

interface MotionRenderLoadResult {
  width: number;
  height: number;
  webglAvailable: boolean;
  imagesLoaded: number;
  videosLoaded: number;
  gltfWarnings: string[];
  hdriWarnings: string[];
  loadedHdriSlugs: string[];
  hdriFallbackUsed: boolean;
  mode: 'production' | 'local-review-preview';
  diagnostics: MotionThreeRendererDiagnostics | null;
}

declare global {
  interface Window {
    __MOTION_RENDER_READY__?: boolean;
    __MOTION_RENDER_LOAD__?: (
      project: MotionProject,
      mediaUrlMap: Record<string, string>,
    ) => Promise<MotionRenderLoadResult>;
    /**
     * Non-production QA hook (undefined in compiled production builds).
     * Allows controlled visual inspection of allowlisted `pending` GLTF/HDRI assets
     * without mutating any manifest or creating an approval record.
     */
    __MOTION_RENDER_LOAD_LOCAL_REVIEW_PREVIEW__?: (
      project: MotionProject,
      mediaUrlMap: Record<string, string>,
      previewConfig: MotionLocalReviewPreviewConfig,
    ) => Promise<MotionRenderLoadResult>;
    __MOTION_RENDER_FRAME__?: (timeMs: number, format?: 'jpeg' | 'png') => Promise<string>;
    __MOTION_RENDER_DIAGNOSTICS__?: () => MotionThreeRendererDiagnostics | null;
    __MOTION_RENDER_DISPOSE__?: () => void;
  }
}

function loadImageStrict(url: string, label: string, timeoutMs = 20_000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => {
      reject(new Error(`Timed out loading image asset "${label}".`));
    }, timeoutMs);
    img.onload = () => {
      window.clearTimeout(timer);
      if (img.naturalWidth <= 0) {
        reject(new Error(`Image asset "${label}" decoded with zero dimensions.`));
        return;
      }
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error(`Failed to load image asset "${label}".`));
    };
    img.src = url;
  });
}

function loadVideoStrict(url: string, label: string, timeoutMs = 30_000): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const vid = document.createElement('video');
    vid.crossOrigin = 'anonymous';
    vid.muted = true;
    vid.playsInline = true;
    vid.preload = 'auto';

    const timer = window.setTimeout(() => {
      cleanup();
      reject(new Error(`Timed out loading video asset "${label}".`));
    }, timeoutMs);

    const onReady = () => {
      if (vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
        cleanup();
        resolve(vid);
      }
    };
    const onError = () => {
      cleanup();
      reject(new Error(`Failed to decode video asset "${label}".`));
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      vid.removeEventListener('loadeddata', onReady);
      vid.removeEventListener('canplay', onReady);
      vid.removeEventListener('error', onError);
    };

    vid.addEventListener('loadeddata', onReady);
    vid.addEventListener('canplay', onReady);
    vid.addEventListener('error', onError);
    vid.src = url;
    vid.load();
  });
}

async function seekVideoDeterministic(video: HTMLVideoElement, targetSec: number, timeoutMs = 8_000): Promise<void> {
  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : targetSec + 1;
  const clamped = Math.max(0, Math.min(Math.max(0, duration - 0.004), targetSec));

  if (Math.abs(video.currentTime - clamped) <= 0.002 && video.readyState >= 2) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      // If browser already decoded a usable frame close to target, continue; otherwise fail clearly
      if (video.readyState >= 2) resolve();
      else reject(new Error(`Video seek timed out at ${clamped.toFixed(3)}s.`));
    }, timeoutMs);

    const onSeeked = () => {
      if (video.readyState >= 2) {
        cleanup();
        resolve();
      }
    };
    const onCanPlay = () => {
      if (!video.seeking && video.readyState >= 2) {
        cleanup();
        resolve();
      }
    };
    const onError = () => {
      cleanup();
      reject(new Error(`Video seek failed at ${clamped.toFixed(3)}s.`));
    };
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('seeked', onSeeked);
      video.removeEventListener('canplay', onCanPlay);
      video.removeEventListener('error', onError);
    };

    video.addEventListener('seeked', onSeeked);
    video.addEventListener('canplay', onCanPlay);
    video.addEventListener('error', onError);
    video.currentTime = clamped;
  });
}

function resolveMediaUrl(
  mediaUrlMap: Record<string, string>,
  candidates: Array<string | undefined>,
): string | undefined {
  for (const key of candidates) {
    if (!key) continue;
    if (mediaUrlMap[key]) return mediaUrlMap[key];
  }
  for (const key of candidates) {
    if (key && key.startsWith('data:')) return key;
  }
  return undefined;
}

/**
 * Mounts the zero-chrome headless Motion Studio rendering surface used by
 * Playwright Chromium server exports (`?view=motion-render`).
 * Uses the EXACT same `renderMotionFrameToCanvas` + `MotionThreeRenderer` engine
 * as the interactive browser preview so exports match preview pixel-for-pixel.
 */
export function mountMotionHeadlessRenderer(container: HTMLElement): void {
  document.documentElement.style.margin = '0';
  document.documentElement.style.padding = '0';
  document.body.style.margin = '0';
  document.body.style.padding = '0';
  document.body.style.background = '#000000';
  document.body.style.overflow = 'hidden';

  container.innerHTML = '';
  const canvas = document.createElement('canvas');
  canvas.id = 'motion-render-canvas';
  canvas.style.display = 'block';
  container.appendChild(canvas);

  let activeProject: MotionProject | null = null;
  let threeRenderer: MotionThreeRenderer | null = null;
  const imageCache = new Map<string, HTMLImageElement>();
  const videoCache = new Map<string, HTMLVideoElement>();

  const disposeResources = () => {
    for (const vid of new Set(videoCache.values())) {
      vid.pause();
      vid.src = '';
    }
    videoCache.clear();
    imageCache.clear();
    threeRenderer?.dispose();
    threeRenderer = null;
    activeProject = null;
  };

  window.__MOTION_RENDER_DISPOSE__ = disposeResources;
  window.__MOTION_RENDER_DIAGNOSTICS__ = () => threeRenderer?.getDiagnostics() ?? null;

  const loadProjectInternal = async (
    project: MotionProject,
    mediaUrlMap: Record<string, string>,
    localReviewPreview: MotionLocalReviewPreviewSession | null,
  ): Promise<MotionRenderLoadResult> => {
    disposeResources();
    activeProject = project;

    const width = Math.max(320, Math.floor(project.width / 2) * 2);
    const height = Math.max(320, Math.floor(project.height / 2) * 2);
    canvas.width = width;
    canvas.height = height;

    let hdriWarnings: string[] = [];
    let loadedHdriSlugs: string[] = [];
    let hdriFallbackUsed = false;

    const needsThree = project.scenes.some(scene =>
      scene.layers.some(layer => layer.visible && (layer.kind === 'map-3d' || layer.kind === 'object-3d')),
    );
    if (needsThree) {
      threeRenderer = new MotionThreeRenderer({
        qualityProfile: 'production',
        localReviewPreview,
      });
      const threeLayers = project.scenes.flatMap(scene =>
        scene.layers.filter(layer => layer.visible && (layer.kind === 'map-3d' || layer.kind === 'object-3d')),
      );
      const envPrep = await threeRenderer.prepareEnvironmentAssets(threeLayers, window.location.origin);
      hdriWarnings = [...envPrep.errors];
      loadedHdriSlugs = [...envPrep.slugs];
      hdriFallbackUsed = envPrep.fallbackUsed;
      const gltfLayers = threeLayers.filter(layer => layer.kind === 'object-3d' && layer.threeConfig?.gltfAsset);
      if (gltfLayers.length > 0) await threeRenderer.prepareGltfAssets(gltfLayers, window.location.origin);
    }

    if (document.fonts?.ready) {
      await document.fonts.ready.catch(() => undefined);
    }

    const assetById = new Map(project.assets.map(a => [a.id, a]));
    const loadedByUrl = new Map<string, HTMLImageElement | HTMLVideoElement>();
    let imagesLoaded = 0;
    let videosLoaded = 0;

    for (const scene of project.scenes) {
      for (const layer of scene.layers) {
        if (!layer.visible) continue;

        if (layer.kind === 'image' || layer.kind === 'svg') {
          const linked = layer.mediaConfig?.assetId ? assetById.get(layer.mediaConfig.assetId) : undefined;
          const inlineSvg = layer.kind === 'svg' ? (layer.svgConfig?.svgMarkup || linked?.svgMarkup) : undefined;
          let url = resolveMediaUrl(mediaUrlMap, [
            layer.mediaConfig?.objectKey,
            linked?.objectKey,
            layer.mediaConfig?.assetId,
            layer.id,
            layer.mediaConfig?.src,
            linked?.dataUrl,
          ]);
          if (!url && inlineSvg) {
            url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(inlineSvg)}`;
          }
          if (!url) {
            throw new Error(`Missing image media source for visible layer "${layer.name}".`);
          }
          let img = loadedByUrl.get(url) as HTMLImageElement | undefined;
          if (!img) {
            img = await loadImageStrict(url, layer.name);
            loadedByUrl.set(url, img);
            imagesLoaded += 1;
          }
          for (const key of [layer.mediaConfig?.objectKey, linked?.objectKey, layer.mediaConfig?.assetId, layer.mediaConfig?.src, layer.id, url]) {
            if (key) imageCache.set(key, img);
          }
        } else if (layer.kind === 'video') {
          const linked = layer.mediaConfig?.assetId ? assetById.get(layer.mediaConfig.assetId) : undefined;
          const url = resolveMediaUrl(mediaUrlMap, [
            layer.mediaConfig?.objectKey,
            linked?.objectKey,
            layer.mediaConfig?.assetId,
            layer.id,
            layer.mediaConfig?.src,
            linked?.dataUrl,
          ]);
          if (!url) {
            throw new Error(`Missing video media source for visible layer "${layer.name}".`);
          }
          let vid = loadedByUrl.get(url) as HTMLVideoElement | undefined;
          if (!vid) {
            vid = await loadVideoStrict(url, layer.name);
            loadedByUrl.set(url, vid);
            videosLoaded += 1;
          }
          for (const key of [layer.mediaConfig?.objectKey, linked?.objectKey, layer.mediaConfig?.assetId, layer.mediaConfig?.src, layer.id, url]) {
            if (key) videoCache.set(key, vid);
          }
        }
      }
    }

    return {
      width,
      height,
      webglAvailable: !needsThree || Boolean(threeRenderer?.isAvailable()),
      imagesLoaded,
      videosLoaded,
      gltfWarnings: threeRenderer?.getGltfLoadErrors() ?? [],
      hdriWarnings,
      loadedHdriSlugs,
      hdriFallbackUsed,
      mode: localReviewPreview ? 'local-review-preview' : 'production',
      diagnostics: threeRenderer?.getDiagnostics() ?? null,
    };
  };

  window.__MOTION_RENDER_LOAD__ = (project, mediaUrlMap) =>
    loadProjectInternal(project, mediaUrlMap, null);

  if (!import.meta.env.PROD) {
    window.__MOTION_RENDER_LOAD_LOCAL_REVIEW_PREVIEW__ = (project, mediaUrlMap, previewConfig) => {
      const session = createMotionLocalReviewPreviewSession(previewConfig);
      return loadProjectInternal(project, mediaUrlMap, session);
    };
  }

  window.__MOTION_RENDER_FRAME__ = async (timeMs: number, format: 'jpeg' | 'png' = 'png') => {
    if (!activeProject) throw new Error('Motion project not loaded in headless renderer.');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable in headless renderer.');

    const frame = evaluateMotionProjectAtTime(activeProject, timeMs);
    const seekLayers: EvaluatedLayer[] = [
      ...frame.activeScene.layers,
      ...(frame.outgoingScene ? frame.outgoingScene.layers : []),
    ];

    for (const evalLayer of seekLayers) {
      if (evalLayer.layer.kind !== 'video' || !evalLayer.visible) continue;
      const cfg = evalLayer.layer.mediaConfig;
      const vid =
        (cfg?.objectKey ? videoCache.get(cfg.objectKey) : undefined) ||
        (cfg?.assetId ? videoCache.get(cfg.assetId) : undefined) ||
        (cfg?.src ? videoCache.get(cfg.src) : undefined) ||
        videoCache.get(evalLayer.layer.id);
      if (!vid) {
        throw new Error(`Video element not loaded for layer "${evalLayer.layer.name}".`);
      }
      const targetSec = computeVideoLayerTimeSec(evalLayer);
      await seekVideoDeterministic(vid, targetSec);
    }

    renderMotionFrameToCanvas(ctx, activeProject, timeMs, {
      threeRenderer,
      imageCache,
      videoCache,
      showSelectionOverlay: false,
    });

    const dataUrl = format === 'jpeg'
      ? canvas.toDataURL('image/jpeg', 0.95)
      : canvas.toDataURL('image/png');
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx < 0) throw new Error(`Canvas frame export returned malformed ${format.toUpperCase()} data.`);
    return dataUrl.slice(commaIdx + 1);
  };

  window.__MOTION_RENDER_READY__ = true;
}
