export const BROWSER_VIDEO_CAPTURE_FPS = 15;

/**
 * Return the CSS viewport used when rasterising a simulated browser subtree.
 * The export renderer must evaluate media queries at the simulated device
 * dimensions rather than the outer editor window dimensions.
 */
export function getHtmlCaptureViewportDimensions(width: number, height: number): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('HTML capture viewport dimensions must be positive numbers.');
  }
  return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
}

export type BrowserVideoSceneDuration = {
  durationMs: number;
};

export type BrowserVideoSceneFrame<T extends BrowserVideoSceneDuration> = {
  scene: T;
  sceneIndex: number;
  sceneStartMs: number;
  sceneElapsedMs: number;
  progress: number;
};

/**
 * Resolve an absolute export timestamp to exactly one ordered project scene.
 * Boundaries belong to the next scene; the exact total duration belongs to
 * the final scene at 100%. This drives capture independently of Preview.
 */
export function getBrowserVideoSceneFrameAtTime<T extends BrowserVideoSceneDuration>(
  scenes: readonly T[],
  elapsedMs: number,
): BrowserVideoSceneFrame<T> {
  if (!scenes.length) throw new Error('Add at least one scene before exporting a video.');
  if (!Number.isFinite(elapsedMs)) throw new Error('Video export time must be a finite number.');

  const totalDurationMs = getBrowserVideoDurationMs(scenes);
  const timestamp = Math.max(0, Math.min(totalDurationMs, elapsedMs));
  let sceneStartMs = 0;

  for (let sceneIndex = 0; sceneIndex < scenes.length; sceneIndex += 1) {
    const scene = scenes[sceneIndex];
    const sceneDurationMs = Math.max(1, Math.round(scene.durationMs));
    const sceneEndMs = sceneStartMs + sceneDurationMs;
    if (timestamp < sceneEndMs || sceneIndex === scenes.length - 1) {
      const sceneElapsedMs = Math.max(0, Math.min(sceneDurationMs, timestamp - sceneStartMs));
      return {
        scene,
        sceneIndex,
        sceneStartMs,
        sceneElapsedMs,
        progress: Math.min(100, sceneElapsedMs / sceneDurationMs * 100),
      };
    }
    sceneStartMs = sceneEndMs;
  }

  throw new Error('Could not resolve the current browser video scene.');
}

/** The export runs the same ordered scenes as the Studio's Preview button. */
export function getBrowserVideoDurationMs(scenes: readonly BrowserVideoSceneDuration[]): number {
  if (!scenes.length) throw new Error('Add at least one scene before exporting a video.');

  return scenes.reduce((total, scene) => {
    if (!Number.isFinite(scene.durationMs) || scene.durationMs < 1) {
      throw new Error('Every scene needs a valid playback duration.');
    }
    return total + Math.max(1, Math.round(scene.durationMs));
  }, 0);
}

/** Pick the best browser-native WebM codec for real-time MediaRecorder throughput. */
export function getSupportedBrowserVideoMimeType(
  isTypeSupported: (mimeType: string) => boolean,
  includeAudio = false,
): string {
  const candidates = includeAudio
    ? [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8,opus',
        'video/webm;codecs=vp8',
        'video/webm',
      ]
    : [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];

  return candidates.find(candidate => {
    try {
      return isTypeSupported(candidate);
    } catch {
      return false;
    }
  }) ?? '';
}

/**
 * Build a stable list of absolute capture timestamps. Every scene receives
 * at least its boundary frame even when its duration is shorter than one
 * frame interval, so no scene can disappear between sampled timestamps.
 */
export function getBrowserVideoFrameTimestamps(
  scenes: readonly BrowserVideoSceneDuration[],
  fps = BROWSER_VIDEO_CAPTURE_FPS,
): number[] {
  const frameIntervalMs = getBrowserVideoFrameIntervalMs(fps);
  const totalDurationMs = getBrowserVideoDurationMs(scenes);
  const timestamps = [0];
  let sceneStartMs = 0;

  scenes.forEach((scene, sceneIndex) => {
    const durationMs = Math.max(1, Math.round(scene.durationMs));
    const frameCount = Math.max(1, Math.ceil(durationMs / frameIntervalMs));
    for (let localFrame = 1; localFrame < frameCount; localFrame += 1) {
      const timestamp = sceneStartMs + localFrame * frameIntervalMs;
      if (timestamp < sceneStartMs + durationMs) timestamps.push(timestamp);
    }
    sceneStartMs += durationMs;
    if (sceneIndex < scenes.length - 1) timestamps.push(sceneStartMs);
  });

  if (timestamps[timestamps.length - 1] !== totalDurationMs) timestamps.push(totalDurationMs);
  return timestamps;
}

export function getBrowserVideoFrameIntervalMs(fps = BROWSER_VIDEO_CAPTURE_FPS): number {
  if (!Number.isFinite(fps) || fps < 1 || fps > 60) {
    throw new Error('Video capture frame rate must be between 1 and 60 FPS.');
  }
  return 1_000 / fps;
}

/**
 * Calculate the eased scroll position for a timed scene playback frame.
 * The result is clamped so delayed animation frames still land at the bottom.
 */
export function getTimedScrollTop(
  scrollHeight: number,
  clientHeight: number,
  elapsedMs: number,
  durationMs: number,
): number {
  if (![scrollHeight, clientHeight, elapsedMs, durationMs].every(Number.isFinite) || durationMs <= 0) return 0;
  const maxScrollTop = Math.max(0, scrollHeight - clientHeight);
  const progress = Math.min(1, Math.max(0, elapsedMs / durationMs));
  const easedProgress = 1 - Math.pow(1 - progress, 2);
  return maxScrollTop * easedProgress;
}
