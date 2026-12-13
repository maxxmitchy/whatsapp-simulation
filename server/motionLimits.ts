import type { MotionProject } from '../src/lib/motion/motionTypes';
import { getProjectDurationMs } from '../src/lib/motion/motionTimeline';

export const MAX_SERVER_MOTION_DURATION_MS = 300_000; // 5 minutes hard cap
export const MAX_SERVER_MOTION_FRAMES = 9_000; // e.g. 5 min @ 30fps or 2.5 min @ 60fps
export const MAX_SERVER_MOTION_DIMENSION = 3840; // 4K max width or height
export const MAX_SERVER_MOTION_PIXEL_BUDGET = 1920 * 1080 * 3600; // ~7.46 billion pixels total workload
export const MAX_SERVER_RENDER_TIMEOUT_MS = 15 * 60_000; // 15 minutes total ceiling

export class MotionExportValidationError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: string[];

  constructor(code: string, message: string, status = 422, details?: string[]) {
    super(message);
    this.name = 'MotionExportValidationError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export interface MotionResourceAssessment {
  durationMs: number;
  totalFrames: number;
  width: number;
  height: number;
  fps: number;
  totalPixelWorkload: number;
  expectsAudibleAudio: boolean;
}

/**
 * Enforces hard scalability ceilings on Motion Studio server renders so oversized
 * projects fail fast with actionable 422 errors instead of exhausting Cloud Run RAM/CPU/disk.
 */
export function assessMotionProjectLimits(project: MotionProject): MotionResourceAssessment {
  const durationMs = getProjectDurationMs(project);
  if (!Number.isFinite(durationMs) || durationMs < 200) {
    throw new MotionExportValidationError(
      'MOTION_DURATION_TOO_SHORT',
      'Motion project must be at least 0.2 seconds long.',
      400,
    );
  }
  if (durationMs > MAX_SERVER_MOTION_DURATION_MS) {
    throw new MotionExportValidationError(
      'MOTION_DURATION_EXCEEDS_LIMIT',
      `Server exports support up to ${MAX_SERVER_MOTION_DURATION_MS / 1000} seconds (project is ${(durationMs / 1000).toFixed(1)}s).`,
      422,
    );
  }

  const width = Math.max(320, Math.round(project.width / 2) * 2);
  const height = Math.max(320, Math.round(project.height / 2) * 2);
  if (width > MAX_SERVER_MOTION_DIMENSION || height > MAX_SERVER_MOTION_DIMENSION) {
    throw new MotionExportValidationError(
      'MOTION_RESOLUTION_EXCEEDS_LIMIT',
      `Server exports support up to ${MAX_SERVER_MOTION_DIMENSION}px per side.`,
      422,
    );
  }

  const fps = project.fps;
  const totalFrames = Math.max(1, Math.ceil((durationMs / 1000) * fps));
  if (totalFrames > MAX_SERVER_MOTION_FRAMES) {
    throw new MotionExportValidationError(
      'MOTION_FRAME_COUNT_EXCEEDS_LIMIT',
      `Export requires ${totalFrames} frames, exceeding the ${MAX_SERVER_MOTION_FRAMES}-frame server limit. Lower FPS or shorten duration.`,
      422,
    );
  }

  const totalPixelWorkload = width * height * totalFrames;
  if (totalPixelWorkload > MAX_SERVER_MOTION_PIXEL_BUDGET) {
    throw new MotionExportValidationError(
      'MOTION_WORKLOAD_EXCEEDS_LIMIT',
      `Export pixel workload (${width}×${height} × ${totalFrames} frames) exceeds server memory/time limits. Reduce resolution, FPS, or duration.`,
      422,
    );
  }

  const hasUnmutedAudioTrack = project.audioTracks.some(t => !t.muted && t.volume > 0.01 && Boolean(t.objectKey || t.src || t.assetId));
  const hasUnmutedVideoLayer = project.scenes.some(s =>
    s.layers.some(l => l.visible && l.kind === 'video' && !(l.mediaConfig?.muted ?? false) && (l.mediaConfig?.volume ?? 1) > 0.01),
  );

  return {
    durationMs,
    totalFrames,
    width,
    height,
    fps,
    totalPixelWorkload,
    expectsAudibleAudio: hasUnmutedAudioTrack || hasUnmutedVideoLayer,
  };
}

/**
 * Inspects a MotionProject for features that the lightweight SVG-only fallback
 * renderer CANNOT reproduce faithfully (and therefore require the Chromium WebGL
 * render engine). Prevents silent degradation into placeholder boxes or flat cartoons.
 */
export function detectFeaturesRequiringChromium(project: MotionProject): string[] {
  const reasons = new Set<string>();

  for (const scene of project.scenes) {
    if (
      scene.background.kind === 'chalkboard' ||
      scene.background.kind === 'underwater' ||
      scene.background.kind === 'dusk-city' ||
      scene.background.kind === 'cross-section' ||
      scene.background.kind === 'noir-stage'
    ) {
      reasons.add(`Procedural background "${scene.background.kind}" requires Chromium renderer`);
    }
    if (scene.effects?.colorGrade === 'vibrant' || scene.effects?.colorGrade === 'editorial') {
      reasons.add(`Color grade "${scene.effects.colorGrade}" requires Chromium renderer`);
    }
    if (scene.effects?.textureOverlay && scene.effects.textureOverlay !== 'none') {
      reasons.add(`Texture overlay "${scene.effects.textureOverlay}" requires Chromium renderer`);
    }
    if (
      scene.transition === 'flash-flare' ||
      scene.transition === 'iris-wipe' ||
      scene.transition === 'whip-pan' ||
      scene.transition === 'grid-zoom' ||
      scene.transition === 'match-dissolve'
    ) {
      reasons.add(`Transition "${scene.transition}" requires Chromium renderer`);
    }
    for (const layer of scene.layers) {
      if (!layer.visible) continue;
      if (layer.kind === 'video') {
        reasons.add(`Video clip layer "${layer.name}" requires Chromium/FFmpeg video compositing`);
      }
      if (layer.kind === 'object-3d' || layer.kind === 'map-3d') {
        reasons.add(`Three.js 3D layer "${layer.name}" (${layer.kind}) requires Chromium WebGL renderer`);
      }
      if (
        layer.kind === 'illustration' ||
        layer.kind === 'icon' ||
        layer.kind === 'character' ||
        layer.kind === 'cutaway' ||
        layer.kind === 'gauge' ||
        layer.kind === 'caliper' ||
        layer.kind === 'light-cone' ||
        layer.kind === 'environment' ||
        layer.kind === 'timeline-ribbon'
      ) {
        reasons.add(`Native visual primitive "${layer.name}" (${layer.kind}) requires Chromium renderer`);
      }
      if (layer.kind === 'svg' && layer.svgConfig?.svgMarkup) {
        reasons.add(`Custom inline SVG artwork "${layer.name}" requires Chromium renderer`);
      }
      if (layer.kind === 'evidence-card' && (layer.evidenceConfig?.illustrationPreset || layer.evidenceConfig?.assetSrc)) {
        reasons.add(`Evidence card media "${layer.name}" requires Chromium renderer`);
      }
      if (layer.blendMode && layer.blendMode !== 'source-over') {
        reasons.add(`Blend mode "${layer.blendMode}" on "${layer.name}" requires Chromium renderer`);
      }
      if (layer.blur > 0.5) {
        reasons.add(`Layer blur on "${layer.name}" requires Chromium renderer`);
      }
      if (layer.shadow?.enabled) {
        reasons.add(`Drop shadow on "${layer.name}" requires Chromium renderer`);
      }
    }
  }

  return [...reasons];
}

/**
 * Recommends export-safe canvas dimensions & fps targeting <= 85% of the server MP4
 * pixel budget ceiling so AI-directed productions never sit at 100% of the export cap.
 */
export function computeSafeMotionExportConfig(options: {
  durationSec: number;
  aspectRatio: '16:9' | '9:16' | '1:1' | '4:5' | '21:9';
  fps?: 24 | 25 | 30 | 60;
}): {
  width: number;
  height: number;
  fps: 24 | 25 | 30 | 60;
  budgetUsageRatio: number;
  note?: string;
} {
  const safePixelCeiling = MAX_SERVER_MOTION_PIXEL_BUDGET * 0.85;
  const clampedSec = Math.max(5, Math.min(240, options.durationSec));
  let fps: 24 | 25 | 30 | 60 = options.fps ?? 30;

  const baseDims: Record<'16:9' | '9:16' | '1:1' | '4:5' | '21:9', { hd: [number, number]; fhd: [number, number] }> = {
    '9:16': { hd: [720, 1280], fhd: [1080, 1920] },
    '16:9': { hd: [1280, 720], fhd: [1920, 1080] },
    '1:1': { hd: [720, 720], fhd: [1080, 1080] },
    '4:5': { hd: [720, 900], fhd: [1080, 1350] },
    '21:9': { hd: [1280, 548], fhd: [1920, 822] },
  };

  let [width, height] = baseDims[options.aspectRatio].fhd;
  let note: string | undefined;

  if (width * height * Math.ceil(clampedSec * fps) > safePixelCeiling) {
    [width, height] = baseDims[options.aspectRatio].hd;
    note = `Selected ${width}×${height} @ ${fps}fps to maintain an export safety margin below the server pixel ceiling.`;
  }
  if (width * height * Math.ceil(clampedSec * fps) > safePixelCeiling && fps > 24) {
    fps = 24;
    note = `Adjusted frame rate to 24fps at ${width}×${height} to keep long-form MP4 export comfortably within server limits.`;
  }

  const totalPixels = width * height * Math.ceil(clampedSec * fps);
  return {
    width,
    height,
    fps,
    budgetUsageRatio: Number((totalPixels / MAX_SERVER_MOTION_PIXEL_BUDGET).toFixed(3)),
    note,
  };
}

/**
 * Checks whether a project references browser-local `blob:` URLs without any
 * durable `objectKey` or inline `data:` URL that the server can access.
 */
export function detectUnresolvableBlobAssets(project: MotionProject): string[] {
  const missing: string[] = [];
  const assetById = new Map(project.assets.map(a => [a.id, a]));

  for (const scene of project.scenes) {
    for (const layer of scene.layers) {
      if (!layer.visible) continue;
      if (layer.kind === 'image' || layer.kind === 'svg') {
        const asset = layer.mediaConfig?.assetId ? assetById.get(layer.mediaConfig.assetId) : undefined;
        const hasDurableKey = Boolean(layer.mediaConfig?.objectKey || asset?.objectKey);
        const src = layer.mediaConfig?.src || asset?.dataUrl || '';
        const hasInlineSvg = layer.kind === 'svg' && Boolean(layer.svgConfig?.svgMarkup || asset?.svgMarkup);
        if (!hasDurableKey && !hasInlineSvg && (!src || src.startsWith('blob:'))) {
          missing.push(`Layer "${layer.name}" references a local-only media file not synced to R2.`);
        }
      }
      if (layer.kind === 'video') {
        const asset = layer.mediaConfig?.assetId ? assetById.get(layer.mediaConfig.assetId) : undefined;
        const hasDurableKey = Boolean(layer.mediaConfig?.objectKey || asset?.objectKey);
        const src = layer.mediaConfig?.src || asset?.dataUrl || '';
        if (!hasDurableKey && (!src || src.startsWith('blob:'))) {
          missing.push(`Video layer "${layer.name}" references a local-only video not synced to R2.`);
        }
      }
    }
  }

  for (const track of project.audioTracks) {
    if (track.muted) continue;
    const asset = track.assetId ? assetById.get(track.assetId) : undefined;
    const hasDurableKey = Boolean(track.objectKey || asset?.objectKey);
    const src = track.src || asset?.dataUrl || '';
    if (!hasDurableKey && (!src || src.startsWith('blob:'))) {
      missing.push(`Audio track "${track.name}" references a local-only audio file not synced to R2.`);
    }
  }

  return missing;
}
