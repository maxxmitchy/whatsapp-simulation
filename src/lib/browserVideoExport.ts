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

/** Pick the best browser-native WebM codec without assuming VP9 support. */
export function getSupportedBrowserVideoMimeType(
  isTypeSupported: (mimeType: string) => boolean,
): string {
  const candidates = [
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
