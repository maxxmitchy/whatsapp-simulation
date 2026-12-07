export const BROWSER_VIDEO_CAPTURE_FPS = 15;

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
